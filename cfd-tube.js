// CFD of waves in a tube: the unsteady equations in one direction, second order in space and time. The mesh moves: with a
// piston at one end, and with the surface between the two gases of a shock tube, which therefore stays sharp and may
// separate gases with different properties. Lengths in m, times in s, pressures in Pa.
import {normalShock,state} from './physics.js';
import {solveTube,isShockTube} from './tube-input.js?v=20261208-tube-mach-frames';
import {solvePistonShocks,pistonShockJump,pistonExperiment,singlePistonExperiment} from './piston-shocks.js?v=20261212-display-precision';
import {valveExperiment} from './valve-closure.js';
import {sinusoidalExperiment} from './finite-tube.js?v=20261212-display-precision';
import {endSelection,openEnd} from './tube-boundary-preview.js?v=20261201-shock-tube-gases';

// ---- the analytical solution: waves that start at points {x,t} and keep their speeds. `sides` are the states between the
// fronts from left to right; null leaves what the earlier waves have made. It holds until two of these waves meet.
const front=f=>f.head??f.speed,back=f=>f.tail??f.speed;
export function tubeExact({exact},x,t){
 if(!exact||t>exact.until)return null;
 if(exact.sound){const {base:s,amplitude,omega,duration}=exact.sound,late=t-x/s.a,u=late>0&&late<duration?amplitude*Math.sin(omega*late):0;return {...s,u,p:s.p+s.rho*s.a*u,rho:s.rho*(1+u/s.a),M:u/s.a,T:s.T*(1+(s.gamma-1)*u/s.a)};}
 let out=null;
 for(const e of exact.events){
  if(t<=e.t){if(e.t===0)out??=x<e.x?e.sides[0]:e.sides.at(-1);continue;}
  const xi=(x-e.x)/(t-e.t);let k=0,inner=null;
  for(;k<e.fronts.length;k++){const f=e.fronts[k],[a,b]=[Math.min(front(f),back(f)),Math.max(front(f),back(f))];if(xi<a)break;if(xi<b){inner=f;break;}}
  if(inner){const s=inner.of,g=s.gamma,sign=inner.head<inner.tail===inner.left?-1:1,a=(2*s.a+sign*(g-1)*(xi-s.u))/(g+1),u=xi-sign*a;out=gasState(s.rho*(a/s.a)**(2/(g-1)),u,s.p*(a/s.a)**(2*g/(g-1)),s);}
  else if(e.sides[k])out=e.sides[k];
 }
 return out;
}
const gasState=(rho,u,p,{gamma,R})=>{const a=Math.sqrt(gamma*p/rho);return {rho,u,p,a,T:p/(rho*R),M:u/a,gamma,R};};
const given=(p,T,u,g)=>gasState(p/(g.R*T),u,p,g);
// what a closed end does to a stream: a shock that stops it or a fan; `side` is 1 for a wall on the right
function wallWave(s,side,x,t,wall=0){
 const toward=side*(s.u-wall),g=s.gamma;
 if(toward>0){const q=(g+1)*toward/(4*s.a),M=q+Math.hypot(1,q),j=normalShock(M,g),after=given(s.p*j.p,s.T*j.T,wall,s),speed=s.u-side*M*s.a;return {x,t,fronts:[{kind:'shock',speed}],sides:side>0?[null,after]:[after,null]};}
 const a=s.a+(g-1)/2*toward,after=gasState(s.rho*(a/s.a)**(2/(g-1)),wall,s.p*(a/s.a)**(2*g/(g-1)),s),fan={kind:'fan',head:s.u-side*s.a,tail:wall-side*a,of:s,left:side>0};
 return {x,t,fronts:[fan],sides:side>0?[null,after]:[after,null]};
}
const outermost=(e,side)=>{const v=e.fronts.flatMap(f=>[front(f),back(f)]);return side>0?Math.max(...v):Math.min(...v);};
// the time at which a wave of the left one of two starting points meets a wave of the right one
function meeting(a,b){const s=outermost(a,1),w=outermost(b,-1),t=(b.x-a.x-w*b.t+s*a.t)/(s-w);return s>w&&t>Math.max(a.t,b.t)?t:Infinity;}

// ---- the cases of the lab
const still='Walls of the tube: no friction, no heat',closed='closed end',room='open end; the gas outside keeps the pressure and temperature that this end had at the start';
export function tubeCase(raw){
 const g={gamma:raw.gamma??1.4,R:raw.R??287},ms=(raw.finiteEndTime??30)/1000,ends=endSelection(raw),name={unsteady:true,length:'m',notes:[]};
 if(isShockTube(raw)){
  const {inputs:x,driverGas:d,result:q}=solveTube(raw),left=-(x.finiteDriverLength??4),right=x.finiteDrivenLength??6,u0=x.tubeInitialVelocity??0;
  const s4=given(x.p4*1000,x.T4,u0,d),s1=given(x.p1*1000,x.T1,u0,g),s3=gasState(q.rho3,q.u,q.p,d),s2=gasState(q.rho2,q.u,q.p,g);
  const main={x:0,t:0,fronts:[{kind:'fan',head:q.head,tail:q.tail,of:s4,left:true},{kind:'contact',speed:q.contact},{kind:'shock',speed:q.shockSpeed}],sides:[s4,s3,s2,s1],names:['4','3','2','1']},events=[main];let until=Infinity;
  if(ends.right===openEnd)until=q.shockSpeed>0?right/q.shockSpeed:Infinity;
  else if(u0){const e=wallWave(s1,1,right,0);events.push(e);until=meeting(main,e);}
  else{const e={...wallWave(s2,1,right,right/q.shockSpeed),names:[null,'5']};events.push(e);const t=(right-e.fronts[0].speed*e.t)/(q.contact-e.fronts[0].speed);until=t;}
  if(ends.left===openEnd||!u0)until=Math.min(until,q.head<0?left/q.head:Infinity);
  else{const e=wallWave(s4,-1,left,0);events.push(e);until=Math.min(until,meeting(e,main));}
  return {...name,title:'Shock tube',end:ms,tube:{zones:[{...d,from:left,to:0,state:[s4.rho,u0,s4.p]},{...g,from:0,to:right,state:[s1.rho,u0,s1.p]}],left:{type:ends.left===openEnd?'open':'wall'},right:{type:ends.right===openEnd?'open':'wall'}},exact:{events,until},
   setup:['Start: both gases at rest or at the given speed, separated by the diaphragm at x = 0',`Left: ${ends.left===openEnd?room:closed}. Right: ${ends.right===openEnd?room:closed}`,still,'The surface between the gases is followed by the mesh; the gases do not mix'],...(ends.left===openEnd||ends.right===openEnd)&&{notes:['If the surface between the gases reaches an open end, the calculation ends there.']}};
 }
 const s1=given(raw.p1*1000,raw.T1,0,g),length=raw.unsteadyExperiment===valveExperiment?raw.finiteValveLength??6:raw.pistonTubeLength??6,right={type:ends.right===openEnd?'open':'wall'},farther=`Right: ${ends.right===openEnd?room:closed}`;
 const pistonTube=(motion,more)=>({...name,tube:{zones:[{...g,from:0,to:length,state:[s1.rho,0,s1.p]}],left:{type:'piston',...motion},right},...more,setup:[more.start,farther,still,'The mesh moves with the piston']});
 // the first shock runs to the end of the tube and comes back
 const returned=(events,shock,behind)=>{const t=length/shock.speed;if(right.type==='open')return t;const e={...wallWave(behind,1,length,t),names:[null,'']};events.push(e);return t;};
 if(raw.unsteadyExperiment===singlePistonExperiment){
  const w=raw.pistonSpeed1,j=pistonShockJump(state(0,raw.T1,s1.p,g.gamma,g.R),w,g.gamma,g.R),s2=given(j.after.p,j.after.T,w,g),events=[{x:0,t:0,fronts:[{kind:'shock',speed:j.speed}],sides:[s2,s1],names:['2','1']}],t=returned(events,j,s2);
  const e=events[1],until=e?(length-e.fronts[0].speed*e.t)/(w-e.fronts[0].speed):t;if(e)e.names[1]='3';
  return pistonTube({speeds:[[0,w]]},{title:'Piston in a tube',end:Math.min(ms,.97*length/w),exact:{events,until},start:'Left: a piston that starts at once with its speed'});
 }
 if(raw.unsteadyExperiment===pistonExperiment){
  const q=solvePistonShocks(raw),of=(s,u)=>given(s.p,s.T,u,g),[a,b,c]=[s1,of(q.regions[1],raw.pistonSpeed1),of(q.regions[2],raw.pistonSpeed2)];
  const events=[{x:0,t:0,fronts:[{kind:'shock',speed:q.first.speed}],sides:[b,a],names:['2','1']},{x:q.launchX,t:q.delay,fronts:[{kind:'shock',speed:q.second.speed}],sides:[c,null],names:['3',null]}];
  const gap=t=>length-(t<q.delay?raw.pistonSpeed1*t:q.launchX+raw.pistonSpeed2*(t-q.delay)),last=gap(ms)>.03*length?ms:q.delay+(.97*length-q.launchX)/raw.pistonSpeed2;
  return pistonTube({speeds:[[0,raw.pistonSpeed1],[q.delay,raw.pistonSpeed2]]},{title:'Piston with two speeds',end:last,exact:{events,until:Math.min(q.catchTime,length/q.first.speed)},start:'Left: a piston that starts at once with its first speed and changes to the second one'});
 }
 if(raw.unsteadyExperiment===sinusoidalExperiment){
  const motion={amplitude:raw.pistonEpsilon*s1.a,omega:2*Math.PI*raw.pistonFrequency,duration:raw.pistonCycles/raw.pistonFrequency},wave=s1.a/raw.pistonFrequency;
  const problem=pistonTube(motion,{title:'Oscillating piston',end:ms,exact:{sound:{base:s1,...motion},until:length/s1.a},wave,start:'Left: a piston that moves with a sine of its speed for the given number of cycles'});
  if(length/wave>40)problem.notes.push('The tube holds many wavelengths, so even the fine mesh has few cells for each of them and flattens the waves.');
  return problem;
 }
 const speed=raw.valveInletSpeed,moving={...s1,u:speed,M:speed/s1.a},stopped=wallWave(moving,1,length,0),e={...stopped,sides:[moving,stopped.sides[1]],names:['1','2']},open=ends.left===openEnd;
 const met=open?length/-e.fronts[0].speed:length/(speed-e.fronts[0].speed);
 return {...name,title:'Sudden valve closure',end:open?ms:Math.min(ms,.97*length/speed),tube:{zones:[{...g,from:0,to:length,state:[s1.rho,speed,s1.p]}],left:open?{type:'stream'}:{type:'piston',speeds:[[0,speed]]},right:{type:'wall'}},exact:{events:[e],until:met},
  setup:['Start: the gas flows to the right; at t = 0 the valve at the right end closes at once',open?'Left: the stream goes on arriving with its first state':'Left: a piston that goes on with the first speed of the gas, as in the analytical view',still]};
}

// ---- the calculation
const pistonAt=(p,t)=>p.omega?t<p.duration?p.amplitude*Math.sin(p.omega*t):0:p.speeds.findLast(([from])=>from<=t+1e-15)[1];
// pressure on a wall that the gas meets with the speed `toward`
const onWall=(r,p,toward,g)=>{if(toward>0){const A=2/((g+1)*r),q=toward*toward;return p+(q+Math.sqrt(q*q+4*A*q*(p+(g-1)/(g+1)*p)))/(2*A);}return p*Math.max(1e-6,1+(g-1)/2*toward/Math.sqrt(g*p/r))**(2*g/(g-1));};
// pressure and speed of the surface between two gases
function between([r,u,p,g],[R,U,P,G]){
 const f=(q,r,p,g)=>{const a=Math.sqrt(g*p/r);if(q>p){const A=2/((g+1)*r),B=(g-1)/(g+1)*p,s=Math.sqrt(A/(q+B));return [(q-p)*s,s*(1-(q-p)/(2*(q+B)))];}const k=(g-1)/(2*g),y=(q/p)**k;return [2*a/(g-1)*(y-1),y/(q/p)/(r*a)];};
 let q=Math.max(1e-6*Math.min(p,P),(p+P)/2);for(let i=0;i<60;i++){const [a,da]=f(q,r,p,g),[b,db]=f(q,R,P,G),next=Math.max(.05*q,q-(a+b+U-u)/(da+db)),done=Math.abs(next-q)<1e-10*q;q=next;if(done)break;}
 return [q,(u+U+f(q,R,P,G)[0]-f(q,r,p,g)[0])/2];
}
const limited=(a,b)=>a*b>0?2*a*b/(a+b):0; // van Leer's harmonic mean

// The run: yields the state at 121 times, each as {time, x (faces), r, u, p (cells)}. Where the gas is pressed together its
// cells are joined in pairs, so that the time steps stay long; the answer always has the cells of the start. When a
// diaphragm breaks, all waves start at one point. The cells beside it are very small at first and grow with the distance
// that the waves have covered, so that these are resolved from the beginning.
export const tubeCounts=({tube:{zones},wave},level)=>{
 const size=z=>z.to-z.from,all=zones.reduce((s,z)=>s+size(z),0),total=Math.min(6400,Math.max(300,wave?30*all/wave:0)*2**level),share=z=>zones.length>1?.5*size(z)+(z===zones[0]?.5*all:.05*all):size(z),sum=zones.reduce((s,z)=>s+share(z),0);
 return zones.map(z=>Math.max(2,Math.round(total*share(z)/sum/16))*16);
};
// the tube before the run
export function tubeStart({tube:{zones}},counts){
 const n=counts.reduce((a,b)=>a+b,0),x=new Float64Array(n+1),[r,u,p]=[0,1,2].map(()=>new Float64Array(n));let i=0;
 zones.forEach((z,k)=>{for(let j=0;j<counts[k];j++,i++){x[i]=z.from+(z.to-z.from)*j/counts[k];[r[i],u[i],p[i]]=z.state;}});x[n]=zones.at(-1).to;
 return {time:0,x,r,u,p};
}
export function* tubeRun(problem,level=1){
 const {tube:{zones,left,right},end}=problem,size=zones.reduce((s,z)=>s+z.to-z.from,0),first=tubeCounts(problem,level),counts=[...first],joined=zones.map(()=>1);
 let n=counts.reduce((a,b)=>a+b,0),ends=counts.reduce((l,c)=>[...l,l.at(-1)+c],[0]);const all=n,least=.4*size/n;
 const real=k=>new Float64Array(k),x=real(n+1),G=real(n),m=real(n),q=real(n),e=real(n),r=real(n),u=real(n),p=real(n),dr=real(n),du=real(n),dp=real(n),F=real(n+1),Q=real(n+1),E=real(n+1),w=real(n+1),at={x:real(n+1),m:real(n),q:real(n),e:real(n)};
  // Where the faces of a zone lie, as parts of its length from the diaphragm: evenly, or closer together beside it. `spacing`
 // is small for a strong gradation and grows without limit towards an even mesh; `rate` is the speed of the innermost wave.
 const rate=zones.map((z,k)=>{
  if(zones.length<2)return 0;const [ps]=between([...zones[0].state,zones[0].gamma],[...zones[1].state,zones[1].gamma]),[r0,,p0]=z.state,g=z.gamma,shock=ps>p0,h=(g-1)/(g+1);
  return (shock?Math.sqrt((ps+h*p0)*(g+1)*r0/2)/(r0*(ps/p0+h)/(h*ps/p0+1)):Math.sqrt(g*p0/r0)*(ps/p0)**((g-1)/(2*g)))/(z.to-z.from);
 });
 const spacing=(k,t)=>.01+rate[k]*t*(1+10*rate[k]*t),growth=(k,t)=>rate[k]*(1+20*rate[k]*t);
 const place=(f,s)=>s*((1+1/s)**f-1),moved=(f,s)=>(1+1/s)**f*(1-f/(1+s))-1; // and its derivative by the spacing
 zones.forEach((z,k)=>{
  const [a,b]=[ends[k],ends[k+1]],[r0,u0,p0]=z.state,at=f=>zones.length<2?f:k?place(f,spacing(k,0)):1-place(1-f,spacing(k,0));for(let i=a;i<=b;i++)x[i]=z.from+(z.to-z.from)*at((i-a)/(b-a));
  for(let i=a;i<b;i++){const h=x[i+1]-x[i];G[i]=z.gamma;m[i]=r0*h;q[i]=r0*u0*h;e[i]=(p0/(z.gamma-1)+r0*u0*u0/2)*h;}
 });
 const outside=[zones[0],zones.at(-1)].map(({state:[r0,u0,p0],gamma:g})=>({r:r0,u:u0,p:p0,g}));
 // the flux through an open end, `side` 1 on the right: against the pressure outside, or from the gas outside
 const open=(c,side)=>{
  const {r:r0,p:p0,g}=outside[side>0?1:0],a=Math.sqrt(g*p[c]/r[c]),v=side*u[c];let rb=r[c],ub=v,pb=p[c];
  if(v<a){
   pb=p0;const ab=a*(pb/p[c])**((g-1)/(2*g));ub=v+2*(a-ab)/(g-1);rb=g*pb/(ab*ab);
   if(ub<0){const J=v+2*a/(g-1),k=(g-1)/2,a0=Math.sqrt(g*p0/r0),A=k*k+k,B=-2*k*k*J,C=k*k*J*J-a0*a0;ub=Math.max(-a0,(-B-Math.sqrt(Math.max(0,B*B-4*A*C)))/(2*A));const ab=k*(J-ub);rb=r0*(ab/a0)**(2/(g-1));pb=p0*(ab/a0)**(2*g/(g-1));}
  }
  const f=rb*ub;return [side*f,f*ub+pb,side*ub*(g/(g-1)*pb+rb*ub*ub/2)];
 };
 const solve=(k,t)=>{ // primitive values, slopes, mesh speeds and fluxes; the largest wave speed over the cell size
  let fast=0;
  for(let i=0;i<n;i++){const h=x[i+1]-x[i];r[i]=m[i]/h;u[i]=q[i]/m[i];p[i]=(G[i]-1)*(e[i]/h-r[i]*u[i]*u[i]/2);if(!(r[i]>0&&p[i]>0))throw new Error('The calculation did not stay stable.');}
  for(let z=0;z<zones.length;z++)for(let i=ends[z];i<ends[z+1];i++){const inside=i>ends[z]&&i<ends[z+1]-1;dr[i]=inside?limited(r[i]-r[i-1],r[i+1]-r[i])/2:0;du[i]=inside?limited(u[i]-u[i-1],u[i+1]-u[i])/2:0;dp[i]=inside?limited(p[i]-p[i-1],p[i+1]-p[i])/2:0;}
  const speeds=[left.type==='piston'?pistonAt(left,t):0,...ends.slice(1,-1).map(i=>{const [ps,us]=between([r[i-1],u[i-1],p[i-1],G[i-1]],[r[i],u[i],p[i],G[i]]);F[i]=0;Q[i]=ps;E[i]=ps*us;return us;}),0];
  for(let z=0;z<zones.length;z++){
   const s=rate[z]&&spacing(z,t),far=x[ends[z+1]]-x[ends[z]];
   for(let i=ends[z];i<=ends[z+1];i++){
    const f=(i-ends[z])/counts[z];if(!s){w[i]=speeds[z]*(1-f)+speeds[z+1]*f;continue;}
    const c=z?f:1-f,g=place(c,s);w[i]=speeds[1]*(1-g)+(z?far:-far)*moved(c,s)*growth(z,t);
   }
  }
  for(let z=0;z<zones.length;z++)for(let i=ends[z]+1;i<ends[z+1];i++){
   const l=i-1,g=G[i],v=w[i],rL=r[l]+dr[l],uL=u[l]+du[l]-v,pL=p[l]+dp[l],rR=r[i]-dr[i],uR=u[i]-du[i]-v,pR=p[i]-dp[i],aL=Math.sqrt(g*pL/rL),aR=Math.sqrt(g*pR/rR);
   const sL=Math.min(uL-aL,uR-aR),sR=Math.max(uL+aL,uR+aR),sM=(pR-pL+rL*uL*(sL-uL)-rR*uR*(sR-uR))/(rL*(sL-uL)-rR*(sR-uR));let f,c,h;
   const one=(r,u,p,s)=>{const en=p/(g-1)+r*u*u/2;f=r*u;c=f*u+p;h=u*(en+p);if(s!==null){const k=r*(s-u)/(s-sM);f+=s*(k-r);c+=s*(k*sM-r*u);h+=s*(k*(en/r+(sM-u)*(sM+p/(r*(s-u))))-en);}};
   if(sL>=0)one(rL,uL,pL,null);else if(sR<=0)one(rR,uR,pR,null);else if(sM>=0)one(rL,uL,pL,sL);else one(rR,uR,pR,sR);
   F[i]=f;Q[i]=c+v*f;E[i]=h+v*c+v*v/2*f;
  }
  const wall=(c,side,v)=>{const ps=onWall(r[c],p[c],side*(u[c]-v),G[c]);return [0,ps,ps*v];};
  [F[0],Q[0],E[0]]=left.type==='open'?open(0,-1):left.type==='stream'?(({r,u,p,g})=>[r*u,r*u*u+p,u*(g/(g-1)*p+r*u*u/2)])(outside[0]):wall(0,-1,speeds[0]);
  [F[n],Q[n],E[n]]=right.type==='open'?open(n-1,1):wall(n-1,1,0);
  if(!k)for(let i=0;i<n;i++)fast=Math.max(fast,(Math.max(Math.abs(u[i]-w[i]),Math.abs(u[i]-w[i+1]))+Math.sqrt(G[i]*p[i]/r[i]))/(x[i+1]-x[i]));
  return fast;
 };
 const frame=time=>{
  const out={time,x:new Float32Array(all+1),r:new Float32Array(all),u:new Float32Array(all),p:new Float32Array(all)};let k=0;
  zones.forEach((_,z)=>{for(let i=ends[z];i<ends[z+1];i++)for(let j=0;j<joined[z];j++){out.x[k]=x[i]+(x[i+1]-x[i])*j/joined[z];out.r[k]=r[i];out.u[k]=u[i];out.p[k++]=p[i];}});out.x[all]=x[n];return out;
 };
 const join=()=>{
  for(let z=0;z<zones.length;z++)while((!rate[z]||spacing(z,t)>1)&&counts[z]%2===0&&counts[z]>16&&(x[ends[z+1]]-x[ends[z]])/counts[z]<least){
   const a=ends[z],half=counts[z]/2;for(let i=0;i<half;i++){const j=a+2*i;for(const list of [m,q,e])list[a+i]=list[j]+list[j+1];x[a+i]=x[j];}
   for(let i=ends[z+1];i<n;i++){const j=i-half;for(const list of [m,q,e,G,x])list[j]=list[i];}x[n-half]=x[n];n-=half;counts[z]=half;joined[z]*=2;ends=counts.reduce((l,c)=>[...l,l.at(-1)+c],[0]);
  }
 };
 const sum=list=>{let s=0;for(let i=0;i<n;i++)s+=list[i];return s;},mass=sum(m),energy=sum(e),frames=120,events=(left.speeds??[]).map(s=>s[0]).filter(t=>t>0);
 let t=0,steps=0,work=0;solve(0,0);const checks=()=>({mass:sum(m)/mass,energy:(sum(e)-work)/energy});
 yield {n:all,steps,frame:frame(0),frames,checks:checks(),counts:first};
 // one of two gases has nearly left the tube through an open end: the mesh ends there too
 const gone=()=>zones.length>1&&[[left,0],[right,1]].some(([side,z])=>side.type==='open'&&x[ends[z+1]]-x[ends[z]]<.03*(zones[z].to-zones[z].from));let over=false;
 for(let k=1;k<=frames&&!over;k++){
  const stop=end*k/frames;
  while(t<stop*(1-1e-12)&&!(over=gone())){
   const next=events.find(s=>s>t*(1+1e-12)&&s<stop)??stop,dt=Math.min(.45/solve(0,t),next-t);if(++steps>200000)throw new Error('The time steps became too small.');
   const add=(f,time)=>{const s=f*dt;work+=s*(E[0]-E[n]);for(let i=0;i<n;i++){m[i]-=s*(F[i+1]-F[i]);q[i]-=s*(Q[i+1]-Q[i]);e[i]-=s*(E[i+1]-E[i]);}for(let i=0;i<=n;i++)x[i]+=s*w[i];return time;};
   at.x.set(x);at.m.set(m);at.q.set(q);at.e.set(e);const before=work;add(1,t);const first=work-before;
   solve(1,t+dt*(1-1e-9));add(1,t+dt);const second=work-before-first;
   for(let i=0;i<n;i++){m[i]=(at.m[i]+m[i])/2;q[i]=(at.q[i]+q[i])/2;e[i]=(at.e[i]+e[i])/2;}for(let i=0;i<=n;i++)x[i]=(at.x[i]+x[i])/2;work=before+(first+second)/2;t+=dt;
  }
  if(!over)t=stop;join();solve(1,t);yield {n:all,steps,frame:frame(t),frames,checks:checks(),counts:first,done:over||k===frames};
 }
}

// ---- what is read from a frame, and the analytical waves beside it
// one property in every cell: p, T, rho, u, M or p0
const kept=new WeakMap();
export function tubeField({tube:{zones}},frame,counts,name){
 const had=kept.get(frame)??{};if(had[name])return had[name];kept.set(frame,had);
 const {r,u,p}=frame,out=had[name]=new Float64Array(r.length);let i=0;
 zones.forEach(({gamma:g,R},z)=>{for(const end=i+counts[z];i<end;i++){const M=u[i]/Math.sqrt(g*p[i]/r[i]);out[i]=name==='p'?p[i]:name==='T'?p[i]/(r[i]*R):name==='rho'?r[i]:name==='u'?u[i]:name==='M'?M:p[i]*(1+(g-1)/2*M*M)**(g/(g-1));}});
 return out;
}
// the ways of the waves in the x–t plane, as long as the analytical solution holds: {kind,from:[x,t],to:[x,t]}
export function tubeFronts({exact,end,tube:{zones}}){
 if(!exact||exact.sound)return [];
 const stop=Math.min(end,exact.until),left=zones[0].from,right=zones.at(-1).to;
 return exact.events.flatMap(e=>e.fronts.flatMap(w=>(w.kind==='fan'?[w.head,w.tail]:[w.speed]).map(speed=>{
  const t=Math.min(stop,speed>0?e.t+(right-e.x)/speed:speed<0?e.t+(left-e.x)/speed:Infinity);return {kind:w.kind==='contact'?'slip':w.kind,from:[e.x,e.t],to:[e.x+speed*(t-e.t),t]};}))).filter(w=>w.to[1]>w.from[1]+1e-9*stop);
}
// The uniform states between the waves at one time, each with the widest part of the tube where it stands: {name,state,from,to}
export function tubeStates(problem,t,left,right){
 const {exact}=problem;if(!exact||exact.sound||t>exact.until||!(t>0))return [];
 const marks=[left,right,...exact.events.flatMap(e=>t>e.t?e.fronts.flatMap(w=>[e.x+front(w)*(t-e.t),e.x+back(w)*(t-e.t)]):[])].filter(x=>x>=left-1e-9&&x<=right+1e-9).sort((a,b)=>a-b),same=(a,b)=>Math.abs(a.p-b.p)<1e-6*b.p&&Math.abs(a.rho-b.rho)<1e-6*b.rho;
 return exact.events.flatMap(e=>e.sides.flatMap((state,j)=>{
  const name=e.names?.[j];if(!state||!name)return [];
  let from=0,to=0;for(let i=1;i<marks.length;i++){const [a,b]=[marks[i-1],marks[i]];if(b-a>to-from&&same(tubeExact(problem,(a+b)/2,t),state))[from,to]=[a,b];}
  return to-from<.045*(right-left)?[]:[{name,state,from,to}];
 })).sort((a,b)=>a.name.localeCompare(b.name));
}

// ---- comparison with the analytical solution at one time: the uniform regions between its waves, and the shocks
const properties=[['p','Static pressure','kPa',1000],['T','Static temperature','K'],['rho','Density','kg/m³'],['u','Gas speed','m/s'],['M','Mach number','']];
export function tubeCells({tube:{zones}},{x,r,u,p},counts){
 const ends=counts.reduce((l,c)=>[...l,l.at(-1)+c],[0]),zone=i=>zones[ends.findLastIndex(e=>e<=i)];
 return Array.from(r,(rho,i)=>{const z=zone(i);return {x:(x[i]+x[i+1])/2,...gasState(rho,u[i],p[i],z)};});
}
// The frame that is shown first: there the most regions can be compared, each of them as wide as possible.
export function tubeBest(problem,frames){
 const {exact,end}=problem;if(!exact)return frames.length-1;
 let index=Math.max(1,frames.findLastIndex(f=>f.time<=.94*Math.min(end,exact.until))),best=0;if(exact.sound)return index;
 frames.forEach((f,i)=>{
  const left=f.x[0],right=f.x.at(-1),states=f.time>.97*exact.until?[]:tubeStates(problem,f.time,left,right),score=states.length&&states.length+Math.min(...states.map(s=>s.to-s.from))/(right-left);if(score>best)[best,index]=[score,i];
 });
 return index;
}
// the values of one frame beside the analytical ones
export function tubeComparison(problem,f,counts){
 const {exact}=problem;if(!exact)return {groups:[]};
 if(!(f?.time>0)||f.time>exact.until)return {groups:[]};
 const cells=tubeCells(problem,f,counts),t=f.time,groups=[],left=f.x[0],right=f.x.at(-1);
 if(exact.sound){
  const s=exact.sound.base,top=cells.reduce((a,b)=>b.p>a.p?b:a),low=cells.reduce((a,b)=>b.p<a.p?b:a),xs=Array.from({length:600},(_,i)=>left+(right-left)*(i+.5)/600).map(x=>tubeExact(problem,x,t)),peak=Math.max(...xs.map(z=>z.p)),least=Math.min(...xs.map(z=>z.p));
  groups.push({title:'Waves in the tube',rows:[{key:'high',label:'Highest pressure rise',unit:'kPa',cfd:(top.p-s.p)/1000,exact:(peak-s.p)/1000},...least<s.p-1e-9*s.p?[{key:'low',label:'Lowest pressure drop',unit:'kPa',cfd:(low.p-s.p)/1000,exact:(least-s.p)/1000}]:[],{key:'u',label:'Highest gas speed',unit:'m/s',cfd:Math.max(...cells.map(c=>c.u)),exact:Math.max(...xs.map(z=>z.u))}]});
  return {time:t,groups};
 }
 for(const {name,state,from:a,to:b} of tubeStates(problem,t,left,right)){
  const inner=cells.filter(c=>c.x>a+.25*(b-a)&&c.x<b-.25*(b-a));if(inner.length<4)continue;
  groups.push({title:`Region ${name}`,rows:properties.map(([key,label,unit,by=1])=>({key,label,unit,cfd:inner.reduce((s,c)=>s+c[key],0)/inner.length/by,exact:state[key]/by}))});
 }
 const shocks=[];
 for(const e of exact.events)e.fronts.forEach((w,j)=>{
  if(w.kind!=='shock'||Math.abs(w.speed)*(t-e.t)<.08*(right-left))return;const place=e.x+w.speed*(t-e.t),a=tubeExact(problem,place-1e-6*(right-left),t),b=tubeExact(problem,place+1e-6*(right-left),t);if(!a||!b||place<left||place>right)return;
  const level=(a.p+b.p)/2,near=.12*(right-left);let found=null;
  for(let i=1;i<cells.length;i++){const [c,d]=[cells[i-1],cells[i]];if(Math.abs(c.x-place)<near&&(c.p-level)*(d.p-level)<=0&&c.p!==d.p){const at=c.x+(level-c.p)/(d.p-c.p)*(d.x-c.x);if(found===null||Math.abs(at-place)<Math.abs(found-place))found=at;}}
  if(found!==null)shocks.push({key:'speed',label:e===exact.events[0]&&exact.events[0].fronts.length>1?'Speed of the shock':`Speed of the ${e.x>left+1e-9&&w.speed<0?'reflected ':''}shock from x = ${+e.x.toPrecision(3)} m`,unit:'m/s',cfd:(found-e.x)/(t-e.t),exact:w.speed});
 });
 const contact=exact.events[0].fronts.find(w=>w.kind==='contact');if(contact)shocks.push({key:'contact',label:'Speed of the surface between the gases',unit:'m/s',cfd:f.x[counts[0]]/t,exact:contact.speed});
 if(shocks.length)groups.push({title:contact?'Waves':'Shocks',rows:shocks});
 return {time:t,groups};
}
