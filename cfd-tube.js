// CFD of waves in a tube: the cases of the lab with their analytical solutions, and the comparison of both. The calculation
// itself is in cfd-tube-run.js. Lengths in m, times in s, pressures in Pa.
import {normalShock,state} from './physics.js';
import {solveTube,isShockTube} from './tube-input.js?v=20261208-tube-mach-frames';
import {solvePistonShocks,pistonShockJump,pistonExperiment,singlePistonExperiment} from './piston-shocks.js?v=20261212-display-precision';
import {valveExperiment} from './valve-closure.js';
import {sinusoidalExperiment} from './finite-tube.js?v=20261212-display-precision';
import {endSelection,openEnd} from './tube-boundary-preview.js?v=20261201-shock-tube-gases';
export {tubeRun,tubeStart,tubeCounts,suggestedCells,tubeMethod,stagesOf} from './cfd-tube-run.js?v=20261231-compare';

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
export const follows='The surface between the gases is followed by the mesh; the gases do not mix',leaves='If the surface between the gases reaches an open end, the calculation ends there.'; // not with fixed cells
const still='Walls of the tube: no friction, no heat',closed='closed end',room='open end; the gas outside keeps the pressure and temperature that this end had at the start';
export function tubeCase(raw){
 const g={gamma:raw.gamma??1.4,R:raw.R??287},ms=(raw.finiteEndTime??30)/1000,ends=endSelection(raw),strong=[['speed.0','Speed of the shock'],['2.p','Static pressure behind the shock']],name={unsteady:true,length:'m',notes:[],main:strong};
 if(isShockTube(raw)){
  const {inputs:x,driverGas:d,result:q}=solveTube(raw),left=-(x.finiteDriverLength??4),right=x.finiteDrivenLength??6,u0=x.tubeInitialVelocity??0;
  const s4=given(x.p4*1000,x.T4,u0,d),s1=given(x.p1*1000,x.T1,u0,g),s3=gasState(q.rho3,q.u,q.p,d),s2=gasState(q.rho2,q.u,q.p,g);
  const main={x:0,t:0,fronts:[{kind:'fan',head:q.head,tail:q.tail,of:s4,left:true},{kind:'contact',speed:q.contact},{kind:'shock',speed:q.shockSpeed}],sides:[s4,s3,s2,s1],names:['4','3','2','1']},events=[main];let until=Infinity;
  if(ends.right===openEnd)until=q.shockSpeed>0?right/q.shockSpeed:Infinity;
  else if(u0){const e=wallWave(s1,1,right,0);events.push(e);until=meeting(main,e);}
  else{const e={...wallWave(s2,1,right,right/q.shockSpeed),names:[null,'5']};events.push(e);const t=(right-e.fronts[0].speed*e.t)/(q.contact-e.fronts[0].speed);until=t;}
  if(ends.left===openEnd||!u0)until=Math.min(until,q.head<0?left/q.head:Infinity);
  else{const e=wallWave(s4,-1,left,0);events.push(e);until=Math.min(until,meeting(e,main));}
  return {...name,main:[...strong,['contact','Speed of the surface between the gases']],title:'Shock tube',end:ms,tube:{zones:[{...d,from:left,to:0,state:[s4.rho,u0,s4.p]},{...g,from:0,to:right,state:[s1.rho,u0,s1.p]}],left:{type:ends.left===openEnd?'open':'wall'},right:{type:ends.right===openEnd?'open':'wall'}},exact:{events,until},
   setup:['Start: both gases at rest or at the given speed, separated by the diaphragm at x = 0',`Left: ${ends.left===openEnd?room:closed}. Right: ${ends.right===openEnd?room:closed}`,still,follows],...(ends.left===openEnd||ends.right===openEnd)&&{notes:[leaves]}};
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
  const problem=pistonTube(motion,{main:[['high'],['u']],title:'Oscillating piston',end:ms,exact:{sound:{base:s1,...motion},until:length/s1.a},wave,start:'Left: a piston that moves with a sine of its speed for the given number of cycles'});
  if(length/wave>40)problem.notes.push('The tube holds many wavelengths. The suggested mesh has few cells for each of them and flattens the waves; more cells help.');
  return problem;
 }
 const speed=raw.valveInletSpeed,moving={...s1,u:speed,M:speed/s1.a},stopped=wallWave(moving,1,length,0),e={...stopped,sides:[moving,stopped.sides[1]],names:['1','2']},open=ends.left===openEnd;
 const met=open?length/-e.fronts[0].speed:length/(speed-e.fronts[0].speed);
 return {...name,title:'Sudden valve closure',end:open?ms:Math.min(ms,.97*length/speed),tube:{zones:[{...g,from:0,to:length,state:[s1.rho,speed,s1.p]}],left:open?{type:'stream'}:{type:'piston',speeds:[[0,speed]]},right:{type:'wall'}},exact:{events:[e],until:met},
  setup:['Start: the gas flows to the right; at t = 0 the valve at the right end closes at once',open?'Left: the stream goes on arriving with its first state':'Left: a piston that goes on with the first speed of the gas, as in the analytical view',still]};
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
  groups.push({title:'Waves in the tube',rows:[{id:'high',key:'high',label:'Highest pressure rise',unit:'kPa',cfd:(top.p-s.p)/1000,exact:(peak-s.p)/1000},...least<s.p-1e-9*s.p?[{id:'low',key:'low',label:'Lowest pressure drop',unit:'kPa',cfd:(low.p-s.p)/1000,exact:(least-s.p)/1000}]:[],{id:'u',key:'u',label:'Highest gas speed',unit:'m/s',cfd:Math.max(...cells.map(c=>c.u)),exact:Math.max(...xs.map(z=>z.u))}]});
  return {time:t,groups};
 }
 for(const {name,state,from:a,to:b} of tubeStates(problem,t,left,right)){
  const inner=cells.filter(c=>c.x>a+.25*(b-a)&&c.x<b-.25*(b-a));if(inner.length<4)continue;
  groups.push({title:`Region ${name}`,rows:properties.map(([key,label,unit,by=1])=>({id:`${name}.${key}`,key,label,unit,cfd:inner.reduce((s,c)=>s+c[key],0)/inner.length/by,exact:state[key]/by}))});
 }
 const shocks=[];
 for(const e of exact.events)e.fronts.forEach((w,j)=>{
  if(w.kind!=='shock'||Math.abs(w.speed)*(t-e.t)<.08*(right-left))return;const place=e.x+w.speed*(t-e.t),a=tubeExact(problem,place-1e-6*(right-left),t),b=tubeExact(problem,place+1e-6*(right-left),t);if(!a||!b||place<left||place>right)return;
  const level=(a.p+b.p)/2,near=.12*(right-left);let found=null;
  for(let i=1;i<cells.length;i++){const [c,d]=[cells[i-1],cells[i]];if(Math.abs(c.x-place)<near&&(c.p-level)*(d.p-level)<=0&&c.p!==d.p){const at=c.x+(level-c.p)/(d.p-c.p)*(d.x-c.x);if(found===null||Math.abs(at-place)<Math.abs(found-place))found=at;}}
  if(found!==null)shocks.push({id:`speed.${shocks.length}`,key:'speed',label:e===exact.events[0]&&exact.events[0].fronts.length>1?'Speed of the shock':`Speed of the ${e.x>left+1e-9&&w.speed<0?'reflected ':''}shock from x = ${+e.x.toPrecision(3)} m`,unit:'m/s',cfd:(found-e.x)/(t-e.t),exact:w.speed});
 });
 const first=exact.events[0],k=first.fronts.findIndex(w=>w.kind==='contact'),contact=first.fronts[k];
 if(contact){
  let at=null;if(counts.length>1)at=f.x[counts[0]];
  else{ // on a mesh that does not follow the surface: where the density passes the mean of both sides
   const [a,b]=[first.sides[k].rho,first.sides[k+1].rho],level=(a+b)/2,place=contact.speed*t;
   if(Math.abs(a-b)>.05*level)for(let i=1;i<cells.length;i++){const [c,d]=[cells[i-1],cells[i]];if(Math.abs(c.x-place)<.12*(right-left)&&(c.rho-level)*(d.rho-level)<=0&&c.rho!==d.rho&&(c.rho-d.rho)*(a-b)>0){const x=c.x+(level-c.rho)/(d.rho-c.rho)*(d.x-c.x);if(at===null||Math.abs(x-place)<Math.abs(at-place))at=x;}}
  }
  if(at!==null)shocks.push({id:'contact',key:'contact',label:'Speed of the surface between the gases',unit:'m/s',cfd:at/t,exact:contact.speed});
 }
 if(shocks.length)groups.push({title:contact?'Waves':'Shocks',rows:shocks});
 return {time:t,groups};
}
