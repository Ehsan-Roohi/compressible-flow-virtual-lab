// The fluxes between the cells of a steady flow with the schemes that the user has chosen: every flux of cfd-flux.js with
// every reconstruction of cfd-rebuild.js, or the central scheme JST. The mesh is taken as lines of cells along the flow and
// across it; on each line the reconstruction is that of one direction. Beyond a boundary the last values go on along a line.
// On meshes with cells of unlike size all of them are of second order at most, but with very different errors.
import {fluxes,hll,jstFlux,pressureSensor,rusanov} from './cfd-flux.js?v=20261231-compare';
import {rebuilds} from './cfd-rebuild.js?v=20261231-compare';

// The suggested method of a steady flow; it has a program of its own in cfd-solver.js, which is faster.
export const steadyMethod={flux:'hllc',rebuild:'muscl-vanalbada',values:'primitive',shocks:'damped',time:'implicit'};
export const isUsual=method=>['flux','rebuild','values','shocks'].every(k=>(method?.[k]??steadyMethod[k])===steadyMethod[k]);
// Inside a very strong shock the reconstruction is weakened, which keeps the shock from moving to and fro. `jump` is the
// largest jump of the pressure to a neighbour, over the sum of both.
export const calm=jump=>jump<.25?1:Math.max(0,1.5-2*jump);

const {abs,max,min,sqrt}=Math,smooth=1e-3; // squares of differences below this part of the scale count as smooth
const minmod=(a,b)=>a*b>0?(abs(a)<abs(b)?a:b):0;
// van Albada's slope with that threshold: a steady calculation comes to rest with it
const vanAlbada=(w,out)=>{const c=w[3],a=c-w[2],b=w[4]-c,ab=a*b,e=w[7],s=((ab>0?ab:0)+e)*(a+b)/(a*a+b*b+2*e);out[0]=c-.5*s;out[1]=c+.5*s;out[2]=c;};

// Gives the function that adds the fluxes of all inner faces to the sums R of the cells. `lists` are the arrays of the solver.
export function schemeOf(mesh,g,{flux,rebuild,values,shocks},mach,{r,u,v,p,jump,R:[R0,R1,R2,R3],wave,speed}){
 const {cells:n,faces,a:A,b:B,aa:AA,bb:BB,nx:NX,ny:NY,area:S,way}=mesh,{of:fluxOf,central,sharp,wave:upWave}=fluxes[flux],rule=rebuilds[rebuild],reach=central?0:rule.reach,of=rebuild==='muscl-vanalbada'?vanAlbada:rule.of,kind=rule.waves?2:values==='conserved'?1:0,damped=shocks!=='alone',wide=flux==='slau2'||flux==='ausm-up2'?1.5:0; // the pressure of these two is damped with the whole speed of the gas
 const next=new Int32Array(2*n).fill(-1),before=next.slice(),L=new Float64Array(4*faces),Q=L.slice(),q=new Float64Array(11),f=new Float64Array(4),h=f.slice(),J=new Float64Array(18),g1=g-1;q[8]=J[16]=g;q[10]=max(.1,min(1,mach||.1));
 for(let k=0;k<faces;k++){next[2*A[k]+way[k]]=k;before[2*B[k]+way[k]]=k;}
 // the three cells before and behind every cell in both directions, whether all that are needed exist, and the direction
 const row=reach?new Int32Array(14*n).fill(-1):null,whole=new Uint8Array(2*n),ax=new Float64Array(reach?2*n:0),ay=ax.slice(),far=max(2,reach);
 if(reach)for(let s=0;s<2*n;s++){
  const w=s%2,at=7*s+3;let j=s>>1;row[at]=j;if(next[s]<0&&before[s]<0)continue;
  for(let k=1;k<4;k++){const e=next[2*j+w];if(e<0)break;row[at+k]=j=B[e];}j=s>>1;for(let k=1;k<4;k++){const e=before[2*j+w];if(e<0)break;row[at-k]=j=A[e];}
  whole[s]=row[at-reach]>=0&&row[at+reach]>=0?2:1;let x=0,y=0;for(const e of [next[s],before[s]])if(e>=0){x+=NX[e]*S[e];y+=NY[e]*S[e];}const l=Math.hypot(x,y)||1;ax[s]=x/l;ay[s]=y/l;
 }
 const W=[0,1,2,3].map(()=>new Float64Array(10)),C=W.map(w=>w.slice()),O=W.map(()=>new Float64Array(3)),[Wr,Wu,Wv,Wp]=W,[C0,C1,C2,C3]=C,[O0,O1,O2,O3]=O;for(const w of [...W,...C])w[9]=1e-3;
 const lines=[1/mesh.ni**2,1/mesh.parts.reduce((s,part)=>s+part.nj,0)**2];
 // values beyond the ends of a line: the slope of the last cells goes on, held back where these do not agree
 function beyond(at){
  for(let way=-1;way<2;way+=2){
   let e=3;while(e!==3+way*reach&&row[at+e+way]>=0)e+=way;if(e===3+way*reach)continue;
   const i=e-way,k=i-way,one=row[at+i]>=0,two=one&&row[at+k]>=0;
   for(let m=0;m<4;m++){const X=W[m],slope=one?(two?minmod(X[e]-X[i],X[i]-X[k]):X[e]-X[i]):0;for(let s=1;e+s*way>=3-reach&&e+s*way<=3+reach;s++){const x=X[e]+s*slope;X[e+s*way]=m%3?x:max(.2*X[e],x);}}
  }
 }
 // the values of cell c at one of its faces: moved towards the mean where this keeps density and pressure positive
 function put(list,k,c,r1,u1,v1,p1,part){
  const r0=r[c],p0=p[c];if(r1<.1*r0)part=min(part,.9*r0/(r0-r1));if(p1<.1*p0)part=min(part,.9*p0/(p0-p1));
  list[k]=r0+part*(r1-r0);list[k+1]=u[c]+part*(u1-u[c]);list[k+2]=v[c]+part*(v1-v[c]);list[k+3]=p0+part*(p1-p0);
 }
 function build(second){
  if(!reach||!second){for(let k=0;k<faces;k++){const a=A[k],b=B[k],m=4*k;L[m]=r[a];L[m+1]=u[a];L[m+2]=v[a];L[m+3]=p[a];Q[m]=r[b];Q[m+1]=u[b];Q[m+2]=v[b];Q[m+3]=p[b];}return;}
  for(let s=0;s<2*n;s++){
   if(!whole[s])continue;
   const c=s>>1,at=7*s,r0=r[c],p0=p[c],c2=g*p0/r0,part=second*(damped?calm(jump[c]):1),line=lines[s%2];
   for(let k=3-far;k<=3+far;k++){const j=row[at+k];if(j>=0){Wr[k]=r[j];Wu[k]=u[j];Wv[k]=v[j];Wp[k]=p[j];}}
   if(whole[s]<2)beyond(at);
   let l0,l1,l2,l3,r1,r2,r3,r4; // at the face before the cell and at the one behind it
   if(!kind){
    Wr[7]=smooth*r0*r0;Wu[7]=Wv[7]=smooth*c2;Wp[7]=smooth*p0*p0;Wr[8]=Wu[8]=Wv[8]=Wp[8]=line;
    of(Wr,O0);of(Wu,O1);of(Wv,O2);of(Wp,O3);l0=O0[0];l1=O1[0];l2=O2[0];l3=O3[0];r1=O0[1];r2=O1[1];r3=O2[1];r4=O3[1];
   }else if(kind===1){
    for(let k=3-reach;k<=3+reach;k++){const d=Wr[k],x=Wu[k],y=Wv[k];C0[k]=d;C1[k]=d*x;C2[k]=d*y;C3[k]=Wp[k]/g1+.5*d*(x*x+y*y);}
    C0[7]=smooth*r0*r0;C1[7]=C2[7]=smooth*r0*r0*c2;C3[7]=smooth*(p0/g1)**2;C0[8]=C1[8]=C2[8]=C3[8]=line;
    of(C0,O0);of(C1,O1);of(C2,O2);of(C3,O3);
    const e0=C3[3],back=side=>{const d=O0[side];return d<.1*r0?.9*r0/(r0-d):1;},a=back(0),b=back(1),mix=(t,x,y)=>x+t*(y-x);
    l0=mix(a,r0,O0[0]);l1=mix(a,C1[3],O1[0])/l0;l2=mix(a,C2[3],O2[0])/l0;l3=g1*(mix(a,e0,O3[0])-.5*l0*(l1*l1+l2*l2));
    r1=mix(b,r0,O0[1]);r2=mix(b,C1[3],O1[1])/r1;r3=mix(b,C2[3],O2[1])/r1;r4=g1*(mix(b,e0,O3[1])-.5*r1*(r2*r2+r3*r3));
   }else{ // the two sound waves, the entropy and the speed along the face, for small changes of the state of this cell
    const x=ax[s],y=ay[s],c0=sqrt(c2),z=r0*c0,w=.5/c2;
    for(let k=3-reach;k<=3+reach;k++){const pk=Wp[k],m=z*(Wu[k]*x+Wv[k]*y);C0[k]=w*(pk-m);C1[k]=Wr[k]-2*w*pk;C2[k]=Wv[k]*x-Wu[k]*y;C3[k]=w*(pk+m);}
    C0[7]=C1[7]=C3[7]=smooth*r0*r0;C2[7]=smooth*c2;C0[8]=C1[8]=C2[8]=C3[8]=line;
    of(C0,O0);of(C1,O1);of(C2,O2);of(C3,O3);
    let a=O0[0],d=O3[0],m=c0*(d-a)/r0,t=O2[0];l0=O1[0]+a+d;l1=m*x-t*y;l2=m*y+t*x;l3=c2*(a+d);
    a=O0[1];d=O3[1];m=c0*(d-a)/r0;t=O2[1];r1=O1[1]+a+d;r2=m*x-t*y;r3=m*y+t*x;r4=c2*(a+d);
   }
   if(before[s]>=0)put(Q,4*before[s],c,l0,l1,l2,l3,part);if(next[s]>=0)put(L,4*next[s],c,r1,r2,r3,r4,part);
  }
 }
 // four cells in a row for the central scheme; a missing one lies on the line through the last two
 function inner(k,nx,ny){
  const a=A[k],b=B[k],one=(m,c)=>{J[m]=r[c];J[m+1]=u[c]*nx+v[c]*ny;J[m+2]=v[c]*nx-u[c]*ny;J[m+3]=p[c];},on=(m,x,y)=>{for(let i=0;i<4;i++)J[m+i]=i%3?2*J[x+i]-J[y+i]:max(.2*J[x+i],2*J[x+i]-J[y+i]);};
  one(4,a);one(8,b);if(AA[k]>=0)one(0,AA[k]);else on(0,4,8);if(BB[k]>=0)one(12,BB[k]);else on(12,8,4);
  const w=way[k];if(damped)J[17]=max(sensor[2*a+w],sensor[2*b+w],AA[k]>=0?sensor[2*AA[k]+w]:0,BB[k]>=0?sensor[2*BB[k]+w]:0);else J[17]=max(pressureSensor(J[3],J[7],J[11]),pressureSensor(J[7],J[11],J[15]));jstFlux(J,f,damped?1/32:.02);
 }
 // JST with its usual coefficients for steady flow: κ₄ = 1/32, and every face takes the largest sensor of the four cells
 // around it. With those of the tubes, which can be chosen too, some oblique shocks swing for ever.
 const sensor=central?new Float64Array(2*n):null;
 return (second,strong)=>{
  if(!central||!second)build(second);
  else for(let s=0;s<2*n;s++){const x=before[s],y=next[s];sensor[s]=x>=0&&y>=0?pressureSensor(p[A[x]],p[s>>1],p[B[y]]):0;}const fallback=central?rusanov:fluxOf;let top=0;
  if(flux==='global-lf'){for(let k=0;k<faces;k++){const m=4*k,nx=NX[k],ny=NY[k];top=max(top,abs(L[m+1]*nx+L[m+2]*ny)+sqrt(g*L[m+3]/L[m]),abs(Q[m+1]*nx+Q[m+2]*ny)+sqrt(g*Q[m+3]/Q[m]));}q[9]=top;}
  for(let k=0;k<faces;k++){
   const a=A[k],b=B[k],nx=NX[k],ny=NY[k],s=S[k],m=4*k;
   if(central&&second)inner(k,nx,ny);
   else{
    q[0]=L[m];q[1]=L[m+1]*nx+L[m+2]*ny;q[2]=L[m+2]*nx-L[m+1]*ny;q[3]=L[m+3];q[4]=Q[m];q[5]=Q[m+1]*nx+Q[m+2]*ny;q[6]=Q[m+2]*nx-Q[m+1]*ny;q[7]=Q[m+3];fallback(q,f);
    if(strong&&sharp&&damped){ // the HLL flux beside a shock that runs along this line of cells, and in very strong shocks
     const most=max(jump[a],jump[b]),side=max(most-4*abs(p[b]-p[a])/(p[a]+p[b])-.2,1.25*(most-.8));
     if(side>0){const mix=min(1,4*side);hll(q,h);for(let i=0;i<4;i++)f[i]+=mix*(h[i]-f[i]);}
    }
   }
   const f0=f[0]*s,f1=(f[1]*nx-f[2]*ny)*s,f2=(f[1]*ny+f[2]*nx)*s,f3=f[3]*s;
   R0[a]+=f0;R1[a]+=f1;R2[a]+=f2;R3[a]+=f3;R0[b]-=f0;R1[b]-=f1;R2[b]-=f2;R3[b]-=f3;
   const una=abs(u[a]*nx+v[a]*ny),unb=abs(u[b]*nx+v[b]*ny),ca=sqrt(g*p[a]/r[a]),cb=sqrt(g*p[b]/r[b]),fast=s*max(top,una+ca,unb+cb,upWave?max(una+ca*upWave(una/ca,q[10]),unb+cb*upWave(unb/cb,q[10])):0,wide&&wide*sqrt(max(u[a]*u[a]+v[a]*v[a],u[b]*u[b]+v[b]*v[b])));wave[k]=fast;speed[a]+=.5*fast;speed[b]+=.5*fast;
  }
 };
}
