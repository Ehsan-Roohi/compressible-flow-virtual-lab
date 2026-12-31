// The calculation of waves in a tube: the unsteady Euler equations in one direction with the schemes that the user has
// chosen: finite volumes with any flux of cfd-flux.js and any reconstruction of cfd-rebuild.js, the central scheme JST, or
// discontinuous Galerkin with polynomials up to the second degree. The values that are reconstructed are density, speed and
// pressure, or density, momentum and energy as in the CFD-II shock tube project, or the waves of the flow. The ends of the
// tube repeat the last cell, and a time step that would make density or pressure negative is repeated with half the length.
//
// The mesh may move: with a piston at one end, and with the surface between two gases, which then stays sharp. On a fixed
// mesh with one row of equal cells the surface passes through the cells like every other wave. Every face has its own
// speed; the flux is found in the frame of the moving face.
import {fluxes,jstFlux,pressureSensor} from './cfd-flux.js?v=20261231-compare';
import {rebuilds} from './cfd-rebuild.js?v=20261231-compare';

// Stages of the time steps: the part of the start that is kept, the part of the step before, the time of the stage.
export const stagesOf={euler:[[0,1,0]],heun:[[0,1,0],[1/2,1/2,1]],ssprk3:[[0,1,0],[3/4,1/4,1],[1/3,2/3,1/2]]};
export const tubeMethod={flux:'hllc',rebuild:'muscl-vanleer',values:'primitive',time:'heun',courant:.45};
const layersOf=z=>z.layers??[{from:z.from,to:z.to,state:z.state}];

// How many cells each gas gets. `cells` is the number that the user has chosen, `level` the size of the suggested meshes.
// The numbers can be halved some times, because cells are joined where a gas is pressed together.
export const tubeCounts=({tube:{zones},wave,cells},level=1)=>{
 const size=z=>z.to-z.from,all=zones.reduce((s,z)=>s+size(z),0),share=z=>zones.length>1?.5*size(z)+(z===zones[0]?.5*all:.05*all):size(z),sum=zones.reduce((s,z)=>s+share(z),0);
 if(cells){
  if(zones.length<2)return [cells];
  const by=2**Math.max(0,Math.floor(Math.log2(cells/40))),second=Math.min(cells-4,Math.max(4,Math.round(cells*share(zones[1])/sum/by)*by));return [cells-second,second];
 }
 const total=suggestedCells({tube:{zones},wave},level);return zones.map(z=>Math.max(2,Math.round(total*share(z)/sum/16))*16);
};
export const suggestedCells=({tube:{zones},wave},level=1)=>Math.min(6400,Math.max(300,wave?30*(zones.at(-1).to-zones[0].from)/wave:0)*2**level);
// the tube before the run
export function tubeStart({tube:{zones}},counts){
 const n=counts.reduce((a,b)=>a+b,0),x=new Float64Array(n+1),[r,u,p]=[0,1,2].map(()=>new Float64Array(n));let i=0;
 zones.forEach((z,k)=>{for(let j=0;j<counts[k];j++,i++){x[i]=z.from+(z.to-z.from)*j/counts[k];const mid=x[i]+.5*(z.to-z.from)/counts[k];[r[i],u[i],p[i]]=(layersOf(z).findLast(l=>l.from<=mid)??layersOf(z)[0]).state;}});x[n]=zones.at(-1).to;
 return {time:0,x,r,u,p};
}

const pistonAt=(p,t)=>p.omega?t<p.duration?p.amplitude*Math.sin(p.omega*t):0:p.speeds.findLast(([from])=>from<=t+1e-15)[1];
// pressure on a wall that the gas meets with the speed `toward`
const onWall=(r,p,toward,g)=>{if(toward>0){const A=2/((g+1)*r),q=toward*toward;return p+(q+Math.sqrt(q*q+4*A*q*(p+(g-1)/(g+1)*p)))/(2*A);}return p*Math.max(1e-6,1+(g-1)/2*toward/Math.sqrt(g*p/r))**(2*g/(g-1));};
// pressure and speed of the surface between two gases
function between([r,u,p,g],[R,U,P,G]){
 const f=(q,r,p,g)=>{const a=Math.sqrt(g*p/r);if(q>p){const A=2/((g+1)*r),B=(g-1)/(g+1)*p,s=Math.sqrt(A/(q+B));return [(q-p)*s,s*(1-(q-p)/(2*(q+B)))];}const k=(g-1)/(2*g),y=(q/p)**k;return [2*a/(g-1)*(y-1),y/(q/p)/(r*a)];};
 let q=Math.max(1e-6*Math.min(p,P),(p+P)/2);for(let i=0;i<60;i++){const [a,da]=f(q,r,p,g),[b,db]=f(q,R,P,G),next=Math.max(.05*q,q-(a+b+U-u)/(da+db)),done=Math.abs(next-q)<1e-10*q;q=next;if(done)break;}
 return [q,(u+U+f(q,R,P,G)[0]-f(q,r,p,g)[0])/2];
}
// Gauss points and weights for the integrals of the Galerkin scheme over a cell from −1 to 1
const gauss={3:[[-Math.sqrt(.6),5/9],[0,8/9],[Math.sqrt(.6),5/9]],4:[-1,-1,1,1].map((s,i)=>{const o=i===0||i===3,x=Math.sqrt(3/7+(o?1:-1)*2/7*Math.sqrt(1.2));return [s*x,(18+(o?-1:1)*Math.sqrt(30))/36];})};
const least=1e-12;

// The run: yields the state at 121 times, each as {time, x (faces), r, u, p (cells)}. Where the gas is pressed together its
// cells are joined in pairs, so that the time steps stay long; the answer always has the cells of the start. When a
// diaphragm breaks, all waves start at one point. The cells beside it are very small at first and grow with the distance
// that the waves have covered, so that these are resolved from the beginning.
export function* tubeRun(problem,level=1,{frames=120,pulse=0}={}){
 const {tube:{zones,left,right},end}=problem,{flux,rebuild,values,time,courant}={...tubeMethod,...problem.method},plan=stagesOf[time],size=zones.at(-1).to-zones[0].from,first=tubeCounts(problem,level),counts=[...first],joined=zones.map(()=>1);
 const degree=/^dg\d/.test(rebuild)?+rebuild[2]:-1,K=Math.max(0,degree)+1,V=3*K,way=rebuilds[rebuild],direct=!way?.waves&&values==='primitive',{of:fluxOf,central,wave:upWave}=fluxes[flux];
 // the calculation has its own units: the length of the tube, the highest density and the highest pressure of the start
 const states=zones.flatMap(z=>layersOf(z).map(l=>l.state)),rho=Math.max(...states.map(s=>s[0])),top=Math.max(...states.map(s=>s[2])),fast=Math.sqrt(top/rho),unit=size/fast,own=([r,u,p])=>[r/rho,u/fast,p/top];
 let n=counts.reduce((a,b)=>a+b,0),ends=counts.reduce((l,c)=>[...l,l.at(-1)+c],[0]);const all=n,small=.4/n;
 const real=k=>new Float64Array(k),x=real(n+1),x0=real(n+1),w=real(n+1),Q=real(V*n),Q0=real(V*n),D=real(V*n),r=real(n),u=real(n),p=real(n),m=real(n),e=real(n),L=real(3*n+3),S=real(3*n+3),F=real(3*n+3);
 const q=real(11),f=real(4),W=[real(10),real(10),real(10)],out=[real(3),real(3),real(3)],J=real(18);q[10]=.1;for(const list of W)list[9]=1e-3;
 // Where the faces of a zone lie, as parts of its length from the diaphragm: evenly, or closer together beside it. `spacing`
 // is small for a strong gradation and grows without limit towards an even mesh; `rate` is the speed of the innermost wave.
 const rate=zones.map((z,k)=>{
  if(zones.length<2)return 0;const [a,b]=zones.map(z=>own(z.state)),[ps]=between([...a,zones[0].gamma],[...b,zones[1].gamma]),[r0,,p0]=k?b:a,g=z.gamma,shock=ps>p0,h=(g-1)/(g+1);
  return (shock?Math.sqrt((ps+h*p0)*(g+1)*r0/2)/(r0*(ps/p0+h)/(h*ps/p0+1)):Math.sqrt(g*p0/r0)*(ps/p0)**((g-1)/(2*g)))*size/(z.to-z.from);
 });
 const spacing=(k,t)=>.01+rate[k]*t*(1+10*rate[k]*t),growth=(k,t)=>rate[k]*(1+20*rate[k]*t);
 const place=(f,s)=>s*((1+1/s)**f-1),moved=(f,s)=>(1+1/s)**f*(1-f/(1+s))-1; // and its derivative by the spacing
 zones.forEach((z,k)=>{
  const [a,b]=[ends[k],ends[k+1]],g=z.gamma,at=f=>zones.length<2?f:k?place(f,spacing(k,0)):1-place(1-f,spacing(k,0));for(let i=a;i<=b;i++)x[i]=(z.from+(z.to-z.from)*at((i-a)/(b-a)))/size;
  for(let i=a;i<b;i++)for(const l of layersOf(z)){const h=Math.min(x[i+1],l.to/size)-Math.max(x[i],l.from/size);if(h>0){const [r0,u0,p0]=own(l.state);Q[V*i]+=r0*h;Q[V*i+1]+=r0*u0*h;Q[V*i+2]+=(p0/(g-1)+r0*u0*u0/2)*h;}}
 });
 const outside=[[zones[0],0],[zones.at(-1),-1]].map(([z,k])=>{const [r0,u0,p0]=own(layersOf(z).at(k).state);return {r:r0,u:u0,p:p0,g:z.gamma};});

 // density, speed, pressure, momentum and energy from the means; false if a cell has none of its own any more
 const means=()=>{
  for(let z=0;z<zones.length;z++)for(let i=ends[z],k=V*i,g=zones[z].gamma;i<ends[z+1];i++,k+=V){
   const h=x[i+1]-x[i];if(!(h>0))return false;const a=Q[k]/h,b=Q[k+1]/h,c=Q[k+2]/h,y=(g-1)*(c-.5*b*b/a);if(!(a>least&&y>least))return false;r[i]=a;m[i]=b;e[i]=c;u[i]=b/a;p[i]=y;
  }
  return true;
 };
 // the largest part of the way from the mean of cell i to the points (r, m, e)… in `list` on which the gas is a possible one
 const allowed=(i,g,list)=>{
  const fine=t=>{for(let k=0;k<list.length;k+=3){const a=r[i]+t*(list[k]-r[i]),b=m[i]+t*(list[k+1]-m[i]),c=e[i]+t*(list[k+2]-e[i]);if(!(a>least&&(g-1)*(c-.5*b*b/a)>least))return false;}return true;};
  if(fine(1))return 1;let low=0,high=1;for(let k=0;k<36;k++){const t=(low+high)/2;if(fine(t))low=t;else high=t;}return .999*low;
 };
 const put=(list,k,g,a,b,c)=>{list[k]=a;list[k+1]=b/a;list[k+2]=(g-1)*(c-.5*b*b/a);};
 const three=real(9); // values at points of one cell

 // ---- finite volumes: the values on both sides of every face, L on its left and S on its right
 const rows=(a,b,g)=>{
  if(central||!way.reach){for(let i=a;i<b;i++){L[3*i+3]=S[3*i]=r[i];L[3*i+4]=S[3*i+1]=u[i];L[3*i+5]=S[3*i+2]=p[i];}return;}
  const {of,reach,waves}=way,[A,B,C]=W,[X,Y,Z]=out;let most=0;for(let i=a;i<b;i++)if(r[i]>most)most=r[i];
  A[7]=C[7]=1e-12*Math.max(most/(2*g),1e-3)**2;B[7]=1e-12*Math.max(most*(g-1)/g,1e-3)**2;A[8]=B[8]=C[8]=1/(b-a)**2;
  if(direct){
   for(let i=a;i<b;i++){
    for(let k=-reach;k<=reach;k++){const j=i+k<a?a:i+k>=b?b-1:i+k;A[k+3]=r[j];B[k+3]=u[j];C[k+3]=p[j];}
    of(A,X);of(B,Y);of(C,Z);const s=3*i,y=s+3,r0=r[i],p0=p[i];let t=1;
    for(const [list,mean] of [[X,r0],[Z,p0]]){const low=Math.min(list[0],list[1]);if(!(low>least))t=Math.min(t,.999*mean/(mean-low));}
    if(t<1){const v=u[i];S[s]=r0+t*(X[0]-r0);S[s+1]=v+t*(Y[0]-v);S[s+2]=p0+t*(Z[0]-p0);L[y]=r0+t*(X[1]-r0);L[y+1]=v+t*(Y[1]-v);L[y+2]=p0+t*(Z[1]-p0);}
    else{S[s]=X[0];S[s+1]=Y[0];S[s+2]=Z[0];L[y]=X[1];L[y+1]=Y[1];L[y+2]=Z[1];}
   }
   return;
  }
  for(let i=a;i<b;i++){
   const v=u[i],c2=g*p[i]/r[i],c=Math.sqrt(c2);
   for(let k=-reach;k<=reach;k++){
    const j=i+k<a?a:i+k>=b?b-1:i+k;
    if(waves){const o=r[j],y=(g-1)*(e[j]-v*m[j]+.5*v*v*o),d=c*(m[j]-v*o);A[k+3]=(y-d)/(2*c2);B[k+3]=o-y/c2;C[k+3]=(y+d)/(2*c2);} // the two sound waves and the entropy
    else{A[k+3]=r[j];B[k+3]=m[j];C[k+3]=e[j];}
   }
   of(A,X);of(B,Y);of(C,Z);
   for(let k=0;k<3;k++){
    const s=X[k],o=Y[k],y=Z[k],at=3*k;
    if(waves){const h=c2/(g-1)+.5*v*v;three[at]=s+o+y;three[at+1]=s*(v-c)+o*v+y*(v+c);three[at+2]=s*(h-v*c)+.5*o*v*v+y*(h+v*c);}else{three[at]=s;three[at+1]=o;three[at+2]=y;}
   }
   const t=allowed(i,g,three);if(t<1)for(let k=0;k<9;k+=3){three[k]=r[i]+t*(three[k]-r[i]);three[k+1]=m[i]+t*(three[k+1]-m[i]);three[k+2]=e[i]+t*(three[k+2]-e[i]);}
   put(S,3*i,g,three[0],three[1],three[2]);put(L,3*i+3,g,three[3],three[4],three[5]);
  }
 };

 // ---- discontinuous Galerkin: the modes of a cell are its Legendre coefficients times its size
 const points=gauss[Math.max(3,degree+2)],shape=(k,s)=>k===0?1:k===1?s:1.5*s*s-.5,slopeOf=(k,s)=>k===0?0:k===1?1:3*s,samples=[-1,...points.map(g=>g[0]),1],many=real(3*samples.length);
 const value=(k,h,s,list,at)=>{for(let v=0;v<3;v++){let a=0;for(let j=0;j<K;j++)a+=Q[k+3*j+v]*shape(j,s);list[at+v]=a/h;}};
 // the slopes are held between those of the means, wave by wave; then the values at all points of the scheme stay possible ones
 const limit=()=>{
  for(let z=0;z<zones.length;z++)for(let i=ends[z],g=zones[z].gamma;i<ends[z+1];i++){
   const a=Math.max(ends[z],i-1),b=Math.min(ends[z+1]-1,i+1),k=V*i,h=x[i+1]-x[i],v=u[i],c2=g*p[i]/r[i],c=Math.sqrt(c2),[A,B,C]=out;
   const split=(o,y,s,at)=>{const w=(g-1)*(s-v*y+.5*v*v*o),d=c*(y-v*o);A[at]=(w-d)/(2*c2);B[at]=o-w/c2;C[at]=(w+d)/(2*c2);};
   split(Q[k+3]/h,Q[k+4]/h,Q[k+5]/h,0);split(r[i]-r[a],m[i]-m[a],e[i]-e[a],1);split(r[b]-r[i],m[b]-m[i],e[b]-e[i],2);let changed=false;
   for(const list of out){const [s,y,o]=list,t=s*y>0&&s*o>0?Math.sign(s)*Math.min(Math.abs(s),Math.abs(y),Math.abs(o)):0;if(Math.abs(t-s)>1e-12)changed=true;list[0]=t;}
   if(changed){const s=A[0],o=B[0],y=C[0],l=c2/(g-1)+.5*v*v;Q[k+3]=h*(s+o+y);Q[k+4]=h*(s*(v-c)+o*v+y*(v+c));Q[k+5]=h*(s*(l-v*c)+.5*o*v*v+y*(l+v*c));for(let j=6;j<V;j++)Q[k+j]=0;}
   samples.forEach((s,j)=>value(k,h,s,many,3*j));const t=allowed(i,g,many);if(t<1)for(let j=3;j<V;j++)Q[k+j]*=t;
  }
 };

 // the flux through an open end, `side` 1 on the right: against the pressure outside, or from the gas outside
 const open=([rc,uc,pc],side)=>{
  const {r:r0,p:p0,g}=outside[side>0?1:0],a=Math.sqrt(g*pc/rc),v=side*uc;let rb=rc,ub=v,pb=pc;
  if(v<a){
   pb=p0;const ab=a*(pb/pc)**((g-1)/(2*g));ub=v+2*(a-ab)/(g-1);rb=g*pb/(ab*ab);
   if(ub<0){const J=v+2*a/(g-1),k=(g-1)/2,a0=Math.sqrt(g*p0/r0),A=k*k+k,B=-2*k*k*J,C=k*k*J*J-a0*a0;ub=Math.max(-a0,(-B-Math.sqrt(Math.max(0,B*B-4*A*C)))/(2*A));const ab=k*(J-ub);rb=r0*(ab/a0)**(2/(g-1));pb=p0*(ab/a0)**(2*g/(g-1));}
  }
  const f=rb*ub;return [side*f,f*ub+pb,side*ub*(g/(g-1)*pb+rb*ub*ub/2)];
 };
 const face=(list,i)=>[list[3*i],list[3*i+1],list[3*i+2]];
 // The rates of all cells and faces at one time. Gives the largest wave speed over the cell size.
 const rates=t=>{
  for(let z=0;z<zones.length;z++){
   const g=zones[z].gamma;if(degree<0){rows(ends[z],ends[z+1],g);continue;}
   for(let i=ends[z];i<ends[z+1];i++){const h=x[i+1]-x[i];value(V*i,h,-1,three,0);value(V*i,h,1,three,3);put(S,3*i,g,three[0],three[1],three[2]);put(L,3*i+3,g,three[3],three[4],three[5]);}
  }
  const speeds=[left.type==='piston'?pistonAt(left,t*unit)/fast:0,...ends.slice(1,-1).map((i,z)=>{const [ps,us]=between([...face(L,i),zones[z].gamma],[...face(S,i),zones[z+1].gamma]);F[3*i]=0;F[3*i+1]=ps;F[3*i+2]=ps*us;return us;}),0];
  for(let z=0;z<zones.length;z++){
   const s=rate[z]&&spacing(z,t),far=x[ends[z+1]]-x[ends[z]];
   for(let i=ends[z];i<=ends[z+1];i++){
    const f=(i-ends[z])/counts[z];if(!s){w[i]=speeds[z]*(1-f)+speeds[z+1]*f;continue;}
    const c=z?f:1-f,g=place(c,s);w[i]=speeds[1]*(1-g)+(z?far:-far)*moved(c,s)*growth(z,t);
   }
  }
  if(flux==='global-lf'){let most=0;for(let z=0;z<zones.length;z++)for(let i=ends[z]+1,g=zones[z].gamma;i<ends[z+1];i++){const k=3*i;most=Math.max(most,Math.abs(L[k+1]-w[i])+Math.sqrt(g*L[k+2]/L[k]),Math.abs(S[k+1]-w[i])+Math.sqrt(g*S[k+2]/S[k]));}q[9]=most;}
  for(let z=0;z<zones.length;z++){
   const a=ends[z],b=ends[z+1]-1;q[8]=J[16]=zones[z].gamma;
   for(let i=a+1;i<=b;i++){
    const k=3*i,v=w[i];
    if(central){
     const at=j=>j<a?a:j>b?b:j,sensor=j=>pressureSensor(p[at(j-1)],p[j],p[at(j+1)]);
     for(let j=0;j<4;j++){const c=at(i-2+j);J[4*j]=r[c];J[4*j+1]=u[c]-v;J[4*j+3]=p[c];}J[17]=Math.max(sensor(i-1),sensor(i));jstFlux(J,f);
    }else{q[0]=L[k];q[1]=L[k+1]-v;q[3]=L[k+2];q[4]=S[k];q[5]=S[k+1]-v;q[7]=S[k+2];fluxOf(q,f);}
    F[k]=f[0];F[k+1]=f[1]+v*f[0];F[k+2]=f[3]+v*f[1]+v*v/2*f[0];
   }
  }
  const wall=([r,u,p],side,v,g)=>{const ps=onWall(r,p,side*(u-v),g);return [0,ps,ps*v];},start=face(S,0),last=face(L,n);
  const pass=([r,u,p],g)=>[r*u,r*u*u+p,u*(g/(g-1)*p+r*u*u/2)],{r:r0,u:u0,p:p0,g:g0}=outside[0]; // the gas goes through as it is
  F.set(left.type==='open'?open(start,-1):left.type==='stream'?pass([r0,u0,p0],g0):left.type==='free'?pass(start,g0):wall(start,-1,speeds[0],g0),0);
  F.set(right.type==='open'?open(last,1):right.type==='free'?pass(last,outside[1].g):wall(last,1,0,outside[1].g),3*n);
  let most=0;
  for(let z=0;z<zones.length;z++)for(let i=ends[z],g=zones[z].gamma;i<ends[z+1];i++){
   const k=V*i,h=x[i+1]-x[i],a=3*i;for(let v=0;v<3;v++)D[k+v]=F[a+v]-F[a+3+v];
   const flow=Math.max(Math.abs(u[i]-w[i]),Math.abs(u[i]-w[i+1])),sound=Math.sqrt(g*p[i]/r[i]);let c=flow+sound;if(upWave)c=Math.max(c,(flow+upWave(flow/sound,q[10])*sound)*courant/.7); // its Courant number stays below 0.7
   if(degree>0){
    for(let j=1;j<K;j++)for(let v=0;v<3;v++)D[k+3*j+v]=-(2*j+1)*(F[a+3+v]-(j%2?-1:1)*F[a+v]);
    for(let o=0;o<samples.length;o++){
     value(k,h,samples[o],three,0);const s=samples[o],d=three[0],y=three[1]/d,q=(g-1)*(three[2]-.5*three[1]*y),v=.5*(w[i]*(1-s)+w[i+1]*(1+s));c=Math.max(c,Math.abs(y-v)+Math.sqrt(g*q/d));
     if(o&&o<samples.length-1)for(let j=1;j<K;j++){const by=(2*j+1)*points[o-1][1]*slopeOf(j,s),z=y-v;D[k+3*j]+=by*d*z;D[k+3*j+1]+=by*(three[1]*z+q);D[k+3*j+2]+=by*(three[2]*z+q*y);}
    }
   }
   if(c/h>most)most=c/h;
  }
  return most;
 };
 // One time step from the time t, whose rates are known. Gives the energy that came in through the ends, or null if a cell
 // would have got a negative density or pressure.
 const advance=(t,dt)=>{
  x0.set(x);Q0.set(Q);let came=0;
  for(let s=0;s<plan.length;s++){
   const [keep,part,at]=plan[s],by=part*dt;if(s)rates(t+Math.min(at,1-1e-9)*dt);
   came=part*(came+dt*(F[2]-F[3*n+2]));for(let i=0;i<=n;i++)x[i]=keep*x0[i]+part*x[i]+by*w[i];for(let k=0;k<V*n;k++)Q[k]=keep*Q0[k]+part*Q[k]+by*D[k];
   if(!means())return null;if(degree>0)limit();
  }
  return came;
 };

 const frame=time=>{
  const o={time,x:new Float32Array(all+1),r:new Float32Array(all),u:new Float32Array(all),p:new Float32Array(all)};let k=0;
  zones.forEach((_,z)=>{for(let i=ends[z];i<ends[z+1];i++)for(let j=0;j<joined[z];j++){o.x[k]=size*(x[i]+(x[i+1]-x[i])*j/joined[z]);o.r[k]=rho*r[i];o.u[k]=fast*u[i];o.p[k++]=top*p[i];}});o.x[all]=size*x[n];return o;
 };
 const join=()=>{
  for(let z=0;z<zones.length;z++)while((!rate[z]||spacing(z,t)>1)&&counts[z]%2===0&&counts[z]>16&&(x[ends[z+1]]-x[ends[z]])/counts[z]<small){
   const a=ends[z],half=counts[z]/2;
   for(let i=0;i<half;i++){
    const j=a+2*i,k=V*(a+i),c=V*j,d=c+V;x[a+i]=x[j];
    for(let v=0;v<3;v++){ // the polynomial over both cells that is nearest to those in the two cells
     const a0=Q[c+v],b0=Q[d+v],a1=K>1?Q[c+3+v]:0,b1=K>1?Q[d+3+v]:0,a2=K>2?Q[c+6+v]:0,b2=K>2?Q[d+6+v]:0;
     Q[k+v]=a0+b0;if(K>1)Q[k+3+v]=1.5*(b0-a0+(a1+b1)/3);if(K>2)Q[k+6+v]=2.5*((b1-a1)/2+(a2+b2)/10);
    }
   }
   for(let i=ends[z+1];i<n;i++){x[i-half]=x[i];Q.copyWithin(V*(i-half),V*i,V*i+V);}x[n-half]=x[n];n-=half;counts[z]=half;joined[z]*=2;ends=counts.reduce((l,c)=>[...l,l.at(-1)+c],[0]);
  }
 };
 const sum=v=>{let s=0;for(let i=0;i<n;i++)s+=Q[V*i+v];return s;},stop=end/unit,events=(left.speeds??[]).map(s=>s[0]/unit).filter(t=>t>0);
 let t=0,steps=0,halved=0,work=0,beat=0;means();const mass=sum(0),energy=sum(2),checks=()=>({mass:sum(0)/mass,energy:(sum(2)-work)/energy});
 const answer=(time,more)=>({n:all,steps,halved,frame:frame(time),frames,checks:checks(),counts:first,...more});
 yield answer(0);
 // one of two gases has nearly left the tube through an open end: the mesh ends there too
 const gone=()=>zones.length>1&&[[left,0],[right,1]].some(([side,z])=>side.type==='open'&&x[ends[z+1]]-x[ends[z]]<.03*(zones[z].to-zones[z].from)/size);let over=false;
 for(let k=1;k<=frames&&!over;k++){
  const until=stop*k/frames;
  while(t<until*(1-1e-12)&&!(over=gone())){
   const next=events.find(s=>s>t*(1+1e-12)&&s<until)??until;let dt=Math.min(courant/(2*Math.max(0,degree)+1)/rates(t),next-t),came=advance(t,dt);
   for(let tries=0;came===null&&tries<14;tries++){x.set(x0);Q.set(Q0);means();halved++;dt/=2;rates(t);came=advance(t,dt);}
   if(came===null)throw new Error('With this scheme density or pressure became negative, also with much shorter time steps.');
   if(++steps>1e6||!(dt>1e-13*stop))throw new Error('The time steps became too small.');
   work+=came;t+=dt;if(pulse&&(beat+=all)>=pulse){beat=0;yield {steps};} // a sign of life between two frames
  }
  if(!over)t=until;join();means();if(degree>0)limit();yield answer(over?t*unit:end*k/frames,{done:over||k===frames});
 }
}
