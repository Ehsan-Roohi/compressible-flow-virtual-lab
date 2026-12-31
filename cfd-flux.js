// The flux through a face between two states of an ideal gas, by the schemes from which the user of the CFD view chooses.
// They are the schemes of the CFD-II shock tube project of Ehsan Roohi (courses/cfd-2/modern-python in the repository
// Ehsan-Roohi/Ehsan-Roohi), written for one face at a time. Every function takes the list
//   q = [density, normal speed, tangential speed, pressure on the left, the same four on the right, γ,
//        the largest wave speed of the whole field, a reference Mach number]
// and writes the flux of mass, normal momentum, tangential momentum and energy into f. The last two entries of q are
// needed by the global Lax–Friedrichs flux and by the AUSM⁺-up fluxes only.

const {sqrt,abs,max,min,sign}=Math;
const clear=f=>{f[0]=f[1]=f[2]=f[3]=0;};
// adds the flux of one state, times `part`
const add=(g,r,u,v,p,part,f)=>{const m=part*r*u;f[0]+=m;f[1]+=m*u+part*p;f[2]+=m*v;f[3]+=m*(g/(g-1)*p/r+.5*(u*u+v*v));};
// adds the difference of the conserved values, right minus left, times `part`
const jump=(q,part,f)=>{const rl=q[0],ul=q[1],vl=q[2],rr=q[4],ur=q[5],vr=q[6];f[0]+=part*(rr-rl);f[1]+=part*(rr*ur-rl*ul);f[2]+=part*(rr*vr-rl*vl);f[3]+=part*((q[7]-q[3])/(q[8]-1)+.5*(rr*(ur*ur+vr*vr)-rl*(ul*ul+vl*vl)));};
const left=(q,part,f)=>add(q[8],q[0],q[1],q[2],q[3],part,f),right=(q,part,f)=>add(q[8],q[4],q[5],q[6],q[7],part,f);

// ---- the exact solution of the Riemann problem, at the place of the face
// the change of speed through a wave that ends at the pressure y, from a side with density r, pressure p and sound speed a
const across=(y,r,p,a,g)=>y>p?(y-p)*sqrt(2/((g+1)*r)/(y+(g-1)/(g+1)*p)):2*a/(g-1)*((y/p)**((g-1)/(2*g))-1);
const slope=(y,r,p,a,g)=>{if(y>p){const b=(g-1)/(g+1)*p;return sqrt(2/((g+1)*r)/(y+b))*(1-.5*(y-p)/(y+b));}return (y/p)**(-(g+1)/(2*g))/(r*a);};
export function godunov(q,f){
 const rl=q[0],ul=q[1],pl=q[3],rr=q[4],ur=q[5],pr=q[7],g=q[8],k=(g-1)/2,al=sqrt(g*pl/rl),ar=sqrt(g*pr/rr);clear(f);
 if(ur-ul>=(al+ar)/k){ // the two gases part and leave a vacuum
  if(ul-al>=0)left(q,1,f);
  else if(ul+al/k>0){const a=2/(g+1)*(al+k*ul),t=(a/al)**(1/k);add(g,rl*t,a,q[2],pl*t*(a/al)**2,1,f);}
  else if(ur+ar<=0)right(q,1,f);
  else if(ur-ar/k<0){const a=2/(g+1)*(ar-k*ur),t=(a/ar)**(1/k);add(g,rr*t,-a,q[6],pr*t*(a/ar)**2,1,f);}
  return;
 }
 // the pressure between the waves: Newton steps that start from the solution with two fans, which lies below it
 const z=k/g;let y=max(1e-12*min(pl,pr),((al+ar-k*(ur-ul))/(al/pl**z+ar/pr**z))**(1/z));
 for(let i=0;i<40;i++){const next=max(1e-3*y,y-(across(y,rl,pl,al,g)+across(y,rr,pr,ar,g)+ur-ul)/(slope(y,rl,pl,al,g)+slope(y,rr,pr,ar,g))),done=abs(next-y)<1e-14*y;y=next;if(done)break;}
 const us=.5*(ul+ur+across(y,rr,pr,ar,g)-across(y,rl,pl,al,g)),on=us>=0,s=on?1:-1,r=on?rl:rr,u=on?ul:-ur,p=on?pl:pr,a=on?al:ar,w=s*us,x=y/p;
 let r0=r,u0=u,p0=p; // the gas at the face comes from this side; its speeds count towards the other side
 if(y>p){if(u-a*sqrt((g+1)/(2*g)*x+z)<0){r0=r*(x+(g-1)/(g+1))/((g-1)/(g+1)*x+1);u0=w;p0=y;}}
 else if(u-a<0){if(w-a*x**z<=0){r0=r*x**(1/g);u0=w;p0=y;}else{const b=2/(g+1)*(a+k*u),t=(b/a)**(1/k);r0=r*t;u0=b;p0=p*t*(b/a)**2;}}
 add(g,r0,s*u0,on?q[2]:q[6],p0,1,f);
}

// ---- schemes that split the jump between the states into waves
function roeOf(q,f,smooth){
 const rl=q[0],ul=q[1],vl=q[2],pl=q[3],rr=q[4],ur=q[5],vr=q[6],pr=q[7],g=q[8],wl=sqrt(rl),wr=sqrt(rr),w=1/(wl+wr),k=g/(g-1),u=(wl*ul+wr*ur)*w,v=(wl*vl+wr*vr)*w;
 const h=(wl*(k*pl/rl+.5*(ul*ul+vl*vl))+wr*(k*pr/rr+.5*(ur*ur+vr*vr)))*w,c2=max(1e-14*h,(g-1)*(h-.5*(u*u+v*v))),c=sqrt(c2),r=wl*wr,dp=pr-pl,du=ur-ul,d=smooth*c;
 // the speeds of the sound waves do not fall to zero (Harten); without this an expansion can turn into a shock
 let x=abs(u-c),y=abs(u+c);if(x<d)x=.5*(x*x/d+d);if(y<d)y=.5*(y*y/d+d);
 const a1=x*(dp-r*c*du)/(2*c2),a4=y*(dp+r*c*du)/(2*c2),a2=abs(u)*(rr-rl-dp/c2),a3=abs(u)*r*(vr-vl);
 clear(f);left(q,.5,f);right(q,.5,f);
 f[0]-=.5*(a1+a2+a4);f[1]-=.5*(a1*(u-c)+a2*u+a4*(u+c));f[2]-=.5*((a1+a2+a4)*v+a3);f[3]-=.5*(a1*(h-u*c)+a4*(h+u*c)+a2*.5*(u*u+v*v)+a3*v);
}
export const roe=(q,f)=>roeOf(q,f,.1),roePlain=(q,f)=>roeOf(q,f,0);
export function hll(q,f){
 const g=q[8],al=sqrt(g*q[3]/q[0]),ar=sqrt(g*q[7]/q[4]),sl=min(q[1]-al,q[5]-ar,0),sr=max(q[1]+al,q[5]+ar,0),d=1/(sr-sl);
 clear(f);left(q,sr*d,f);right(q,-sl*d,f);jump(q,sl*sr*d,f);
}
export function hllc(q,f){
 const rl=q[0],ul=q[1],pl=q[3],rr=q[4],ur=q[5],pr=q[7],g=q[8],al=sqrt(g*pl/rl),ar=sqrt(g*pr/rr),sl=min(ul-al,ur-ar),sr=max(ul+al,ur+ar);clear(f);
 if(sl>=0){left(q,1,f);return;}if(sr<=0){right(q,1,f);return;}
 const ml=rl*(sl-ul),mr=rr*(sr-ur),sm=(pr-pl+ml*ul-mr*ur)/(ml-mr),x=sm-ul,y=sm-ur;
 // where the states between the waves are not possible ones, the two outer waves have to do
 if(!(sm>sl&&sm<sr&&pl/((g-1)*rl)+.5*x*x+x*pl/ml>0&&pr/((g-1)*rr)+.5*y*y+y*pr/mr>0)){hll(q,f);return;}
 const on=sm>=0,s=on?sl:sr,m=on?ml:mr,u=on?ul:ur,v=on?q[2]:q[6],p=on?pl:pr,r=m/(s-sm),ps=p+m*(sm-u),e=p/(g-1)+.5*(on?rl:rr)*(u*u+v*v);
 f[0]=r*sm;f[1]=f[0]*sm+ps;f[2]=f[0]*v;f[3]=sm*(((s-u)*e-p*u+ps*sm)/(s-sm)+ps);
}

// ---- the mean flux with a damping that follows the largest wave speed
const fastest=q=>max(abs(q[1])+sqrt(q[8]*q[3]/q[0]),abs(q[5])+sqrt(q[8]*q[7]/q[4]));
const damped=(q,f,speed)=>{clear(f);left(q,.5,f);right(q,.5,f);jump(q,-.5*speed,f);};
export const rusanov=(q,f)=>damped(q,f,fastest(q)),globalLF=(q,f)=>damped(q,f,q[9]);
// the central flux of Chandrashekar, which keeps the entropy, with the same damping; its means are logarithmic
const logMean=(a,b)=>{const z=(b-a)/(a+b);return .5*(a+b)*(abs(z)<1e-4?1-z*z/3-4*z**4/45:z/Math.atanh(z));};
export function entropyLF(q,f){
 const rl=q[0],ul=q[1],vl=q[2],rr=q[4],ur=q[5],vr=q[6],bl=rl/(2*q[3]),br=rr/(2*q[7]),u=.5*(ul+ur),v=.5*(vl+vr),m=logMean(rl,rr)*u,n=u*m+.5*(rl+rr)/(bl+br);
 f[0]=m;f[1]=n;f[2]=v*m;f[3]=(1/(2*(q[8]-1)*logMean(bl,br))-.25*(ul*ul+vl*vl+ur*ur+vr*vr))*m+v*v*m+u*n;
 jump(q,-.5*fastest(q),f);
}

// ---- schemes that split the flux of each state into a part that runs to the right (s = 1) and one that runs to the left
function vanLeerPart(g,r,u,v,p,s,f){
 const c=sqrt(g*p/r),m=u/c;if(s*m>=1){add(g,r,u,v,p,1,f);return;}if(s*m<=-1)return;
 const flow=s*r*c*.25*(m+s)**2,n=((g-1)*u+s*2*c)/g;f[0]+=flow;f[1]+=flow*n;f[2]+=flow*v;f[3]+=flow*(n*n*g*g/(2*(g*g-1))+.5*v*v);
}
export function vanLeer(q,f){clear(f);vanLeerPart(q[8],q[0],q[1],q[2],q[3],1,f);vanLeerPart(q[8],q[4],q[5],q[6],q[7],-1,f);}
function stegerWarmingPart(g,r,u,v,p,s,f){
 const a=sqrt(g*p/r),h=g/(g-1)*p/r+.5*(u*u+v*v),k=r/(4*g),x=k*(u-a+s*abs(u-a)),y=k*(u+a+s*abs(u+a)),z=2*k*(g-1)*(u+s*abs(u));
 f[0]+=x+y+z;f[1]+=x*(u-a)+y*(u+a)+z*u;f[2]+=(x+y+z)*v;f[3]+=x*(h-u*a)+y*(h+u*a)+z*.5*(u*u+v*v);
}
export function stegerWarming(q,f){clear(f);stegerWarmingPart(q[8],q[0],q[1],q[2],q[3],1,f);stegerWarmingPart(q[8],q[4],q[5],q[6],q[7],-1,f);}

// ---- the AUSM family: the gas that passes the face carries its speed and enthalpy, the pressure acts by itself
const machPart=(m,s,b)=>abs(m)>=1?.5*(m+s*abs(m)):s*(.25*(m+s)**2+b*(m*m-1)**2);
const pressurePart=(m,s,a)=>abs(m)>=1?.5*(1+s*sign(m)):.25*(m+s)**2*(2-s*m)+s*a*m*(m*m-1)**2;
const carry=(q,f,flow,p)=>{const k=flow>=0?0:4,u=q[k+1],v=q[k+2];f[0]=flow;f[1]=flow*u+p;f[2]=flow*v;f[3]=flow*(q[8]/(q[8]-1)*q[k+3]/q[k]+.5*(u*u+v*v));};
export function ausm(q,f){
 const g=q[8],cl=sqrt(g*q[3]/q[0]),cr=sqrt(g*q[7]/q[4]),ml=q[1]/cl,mr=q[5]/cr,m=machPart(ml,1,0)+machPart(mr,-1,0);
 carry(q,f,m*(m>=0?q[0]*cl:q[4]*cr),pressurePart(ml,1,0)*q[3]+pressurePart(mr,-1,0)*q[7]);
}
function ausmPlusOf(q,f,kind){
 const rl=q[0],ul=q[1],vl=q[2],pl=q[3],rr=q[4],ur=q[5],vr=q[6],pr=q[7],g=q[8];
 // one speed of sound for the face, from the critical ones of both sides
 const k=2*(g-1)/(g+1),al=sqrt(k*(g/(g-1)*pl/rl+.5*(ul*ul+vl*vl))),ar=sqrt(k*(g/(g-1)*pr/rr+.5*(ur*ur+vr*vr))),a=min(al*al/max(al,ul),ar*ar/max(ar,-ur));
 const ml=ul/a,mr=ur/a,m2=.5*(ml*ml+mr*mr),r=.5*(rl+rr);let fa=1;if(kind){const m0=sqrt(min(1,max(m2,q[10]*q[10])));fa=m0*(2-m0);}
 const alpha=3/16*(5*fa*fa-4),x=pressurePart(ml,1,alpha),y=pressurePart(mr,-1,alpha);let m=machPart(ml,1,1/8)+machPart(mr,-1,1/8),p=x*pl+y*pr;
 if(kind)m-=.25/fa*max(0,1-m2)*(pr-pl)/(r*a*a);
 if(kind===1)p-=1.5*fa*x*y*r*a*(ur-ul);
 if(kind===2)p=.5*(pl+pr)+.5*(x-y)*(pl-pr)+sqrt(.5*(ul*ul+vl*vl+ur*ur+vr*vr))*(x+y-1)*r*a;
 carry(q,f,a*m*(m>=0?rl:rr),p);
}
// In slow flow the pressure term in the mass flux of the -up schemes acts like a wave that is faster than sound: its speed
// over that of sound at the Mach number m. The time steps have to follow it.
const upWave=(m,ref)=>{const m0=min(1,max(abs(m),ref));return .5/(m0*(2-m0))*max(0,1-m*m);};
export const ausmPlus=(q,f)=>ausmPlusOf(q,f,0),ausmUp=(q,f)=>ausmPlusOf(q,f,1),ausmUp2=(q,f)=>ausmPlusOf(q,f,2);
export function slau2(q,f){
 const rl=q[0],ul=q[1],vl=q[2],pl=q[3],rr=q[4],ur=q[5],vr=q[6],pr=q[7],g=q[8],a=.5*(sqrt(g*pl/rl)+sqrt(g*pr/rr)),ml=ul/a,mr=ur/a,speed=sqrt(.5*(ul*ul+vl*vl+ur*ur+vr*vr)),chi=(1-min(1,speed/a))**2,b=-max(-1,min(0,ml))*max(0,min(1,mr));
 const both=(rl*abs(ul)+rr*abs(ur))/(rl+rr),x=pressurePart(ml,1,0),y=pressurePart(mr,-1,0);
 carry(q,f,.5*(rl*(ul+(1-b)*both+b*abs(ul))+rr*(ur-(1-b)*both-b*abs(ur))-chi*(pr-pl)/a),.5*(pl+pr)+.5*(x-y)*(pl-pr)+speed*(x+y-1)*.5*(rl+rr)*a);
}

// ---- Jameson, Schmidt and Turkel: the flux of the mean state and an artificial viscosity from the cells around the face.
// w holds density, normal speed, tangential speed and pressure of four cells in a row, then γ and the larger one of the
// pressure sensors of the cells at the face. κ₂ is 1/2; `least` is κ₄, 1/50 in the shock tube project.
export const pressureSensor=(a,b,c)=>abs(a-2*b+c)/(abs(a)+2*abs(b)+abs(c)+1e-30);
export function jstFlux(w,f,least=.02){
 const g=w[16],r1=w[4],u1=w[5],v1=w[6],p1=w[7],r2=w[8],u2=w[9],v2=w[10],p2=w[11],second=.5*w[17],fourth=max(0,least-second),speed=max(abs(u1)+sqrt(g*p1/r1),abs(u2)+sqrt(g*p2/r2));
 const energy=k=>w[k+3]/(g-1)+.5*w[k]*(w[k+1]*w[k+1]+w[k+2]*w[k+2]),e0=energy(0),e1=energy(4),e2=energy(8),e3=energy(12);
 const damping=(a,b,c,d)=>speed*(second*(c-b)-fourth*(d-3*c+3*b-a));
 const r=.5*(r1+r2),u=.5*(r1*u1+r2*u2)/r,v=.5*(r1*v1+r2*v2)/r,e=.5*(e1+e2),p=(g-1)*(e-.5*r*(u*u+v*v));
 f[0]=r*u-damping(w[0],r1,r2,w[12]);f[1]=r*u*u+p-damping(w[0]*w[1],r1*u1,r2*u2,w[12]*w[13]);f[2]=r*u*v-damping(w[0]*w[2],r1*v1,r2*v2,w[12]*w[14]);f[3]=u*(e+p)-damping(e0,e1,e2,e3);
}

// ---- the list for the user; `sharp` marks fluxes that keep contacts and slip lines sharp
export const fluxes={
 hllc:{label:'HLLC',of:hllc,sharp:true,hint:'Three waves between two cells: two sound waves and the contact.'},
 godunov:{label:'Godunov (exact Riemann solver)',of:godunov,sharp:true,hint:'Solves the Riemann problem at every face exactly. The most work per step.'},
 roe:{label:'Roe, with entropy fix',of:roe,sharp:true,hint:'Splits the jump into the waves of a linearized problem. The fix keeps expansions free of false shocks.'},
 'roe-nc':{label:'Roe, without entropy fix',of:roePlain,sharp:true,hint:'For comparison: where an expansion passes the speed of sound a false shock can appear.'},
 hlle:{label:'HLL (HLLE)',of:hll,hint:'Two waves only. Robust, but contacts and slip lines become wide.'},
 rusanov:{label:'Rusanov (local Lax–Friedrichs)',of:rusanov,hint:'Mean flux with the damping of the fastest wave at the face. Simple and robust, but it smears.'},
 'global-lf':{label:'Global Lax–Friedrichs',of:globalLF,hint:'The fastest wave of the whole field sets the damping at every face. It smears the most.'},
 vanleer:{label:'Van Leer flux splitting',of:vanLeer,hint:'Splits the flux by the Mach number, smooth at the speed of sound. Contacts become wide.'},
 'steger-warming':{label:'Steger–Warming flux splitting',of:stegerWarming,hint:'Splits the flux by the signs of the wave speeds. A small step can appear where the flow is sonic.'},
 ausm:{label:'AUSM',of:ausm,sharp:true,hint:'The passing gas and the pressure are treated apart. The first scheme of its family.'},
 'ausm-plus':{label:'AUSM⁺',of:ausmPlus,sharp:true,hint:'AUSM with one speed of sound at the face and smoother splittings.'},
 'ausm-up':{label:'AUSM⁺-up',of:ausmUp,sharp:true,wave:upWave,hint:'AUSM⁺ with corrections for slow flow in the mass flux and in the pressure.'},
 'ausm-up2':{label:'AUSM⁺-up2',of:ausmUp2,sharp:true,wave:upWave,hint:'As AUSM⁺-up, with another damping of the pressure for strong shocks.'},
 slau2:{label:'SLAU2',of:slau2,sharp:true,hint:'An AUSM scheme for all speeds, without a parameter to choose.'},
 'ec-lf':{label:'Entropy conserving + Lax–Friedrichs',of:entropyLF,hint:'A central flux that keeps the entropy, with the damping of the Rusanov flux.'},
 jst:{label:'JST (central, artificial viscosity)',central:true,hint:'Jameson, Schmidt and Turkel: central differences and an artificial viscosity that a pressure sensor controls. It uses no reconstruction.'},
};
