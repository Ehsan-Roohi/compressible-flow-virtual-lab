// Display-ready neural/hybrid states. The fields are reconstructed from the
// learned solution, never from the analytical reference's solved state.
import * as p from './physics.js';
const G=1.4;
const state=(M,T,P,R)=>p.state(M,T,P,G,R);
export function ductPrediction(kind,a,b,at,ratio,R,note){
 const f1=ratio(a.M);
 const stations=[{name:'Inlet',state:a},{name:'Outlet',state:b}];
 let samples;try{samples=p.linspace(0,1,121).map(x=>{
  if(x===0)return {x,state:a};if(x===1)return {x,state:b};
  const M=at(x),f=ratio(M);
  return {x,state:state(M,a.T*f.T/f1.T,a.p*f.p/f1.p,R)};
 });}catch(error){return {kind:'unavailable',stations,note:'An admissible interior neural profile could not be reconstructed: '+error.message+'. Endpoint predictions remain available.'};}
 return {kind:'duct',process:kind,samples,stations,
  note:note??'One-dimensional hybrid reconstruction from the predicted Mach distribution and gas-dynamic ratios. No independent CFD field.'};
}
export function cornerPrediction(M,T,P,beta,theta,n,M2,R,mirror){
 const a=state(M,T,P,R),b=state(M2,T*n.T,P*n.p,R);
 return {kind:'corner',beta,theta,mirror,stations:[{name:'1',state:a},{name:'2',state:b}],
  note:'Uniform regions separated by the predicted planar attached shock. The supplied or predicted ramp angle is used; the shock-turn closure is reported separately.'};
}
export function nozzlePrediction(a,R){
 const samples=a.points.map(z=>({x:z.x,h:z.h,state:state(z.M,z.T,z.P,R)}));
 const shockSamples=samples.filter(z=>Math.abs(z.x-a.shockX)<1e-9);
 const throat=samples.reduce((best,z)=>z.h<best.h?z:best,samples[0]);
 return {kind:'nozzle',nozzle:a,samples,shockX:a.shockX,throatX:throat.x,extraRows:[{label:'Mass flow rate',ai:a.massFlow,unit:'kg/s'}],
  stations:[{name:'Inlet',state:samples[0].state},{name:'Throat',state:throat.state},
   ...(shockSamples.length>=2?[{name:'Before shock',state:shockSamples[0].state},{name:'After shock',state:shockSamples.at(-1).state}]:[]),
   {name:'Exit',state:samples.at(-1).state}],
  note:'Idealized quasi-one-dimensional field reconstructed using the predicted internal shock section. The reconstructed outlet pressure may differ from the prescribed or inferred back pressure; the pressure closure reports that mismatch.'};
}
const movingState=(u,T,P,R)=>({...state(Math.abs(u)/Math.sqrt(G*R*T),T,P,R),u});
export function tubePrediction(ai,x,u3,R){
 const V=ai.initialVelocity,head=ai.head,tail=ai.tail,contact=ai.contact,shock=ai.shockSpeed;
 const a=movingState(V,x.T1,x.p1*1000,R),b=movingState(ai.u,ai.T2,ai.p,R),
  c=movingState(u3,ai.T3,ai.p,R),d=movingState(V,x.T4,x.p4*1000,R);
 const left=head-.15*ai.a4,right=shock+.15*ai.a1;
 if(!(left<head&&head<=tail&&tail<=contact&&contact<=shock&&shock<right)){
  return {kind:'unavailable',stations:[{name:'1',state:a},{name:'2',state:b},{name:'3',state:c},{name:'4',state:d}],
   note:'Initial wave speeds do not form an ordered field for this prediction. No contour is reported; check the contact compatibility residual.'};
 }
 const sampleAt=xi=>{
  if(xi<head)return d;
  if(xi<tail){const sound=(2*ai.a4+(G-1)*(V-xi))/(G+1),ratio=sound/ai.a4;
   return movingState(xi+sound,x.T4*ratio**2,x.p4*1000*ratio**(2*G/(G-1)),R);}
  if(xi<contact)return c;
  if(xi<shock)return b;
  return a;
 };
 const xs=[left,...p.linspace(head,tail,81),contact,shock,right];
 // Midpoint samples distinguish the two uniform states on either side of a
 // contact. Each band owns its state; interpolation never spans a shock.
 const samples=xs.slice(0,-1).filter((q,i)=>xs[i+1]>q).map(q=>{
  const j=xs.lastIndexOf(q),end=xs[j+1];
  return {x:q,end,state:sampleAt((q+end)/2)};
 });
 return {kind:'tube',samples,left,right,waves:[{x:head,name:'Head'},{x:tail,name:'Tail'},{x:contact,name:'Contact'},{x:shock,name:'Shock'}],
  stations:[{name:'1',state:a},{name:'2',state:b},{name:'3',state:c},{name:'4',state:d}],
  note:'Initial-wave similarity field (x/t), before any wall interaction. Regions 2 and 3 retain their respective predicted gas velocities; the contact-velocity mismatch is reported. Reflected waves, piston motion and finite-tube evolution are not predicted.'};
}
