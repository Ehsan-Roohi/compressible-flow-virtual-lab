import {deg} from './physics.js';
import {trackingProfile} from './wave-tracker.js?v=20261203-regular-reflection-default';
import {reflectedShockAngleToWall} from './wave-tracker-tables.js?v=20261203-regular-reflection-default';

const flowProperties=[
 ['M','Mach number','M',s=>s.M],
 ['p','Static pressure','p (kPa)',s=>s.p/1000],
 ['T','Static temperature','T (K)',s=>s.T],
 ['rho','Density','ρ (kg/m³)',s=>s.rho],
 ['u','Flow speed','u (m/s)',s=>s.u],
 ['a','Speed of sound','a (m/s)',s=>s.a],
 ['theta','Flow direction','θ (°)',s=>deg(s.theta)],
 ['p0','Stagnation pressure','p₀ (kPa)',s=>s.p0/1000],
 ['T0','Stagnation temperature','T₀ (K)',(_s,inlet)=>inlet.T0],
 ['p-ratio','Static pressure ratio','p/p₁',(s,inlet)=>s.p/inlet.p],
 ['T-ratio','Static temperature ratio','T/T₁',(s,inlet)=>s.T/inlet.T],
 ['rho-ratio','Density ratio','ρ/ρ₁',(s,inlet)=>s.rho/inlet.rho],
 ['p0-ratio','Stagnation pressure recovery','p₀/p₀₁',(s,inlet)=>s.p0/inlet.p0],
 ['entropy','Entropy rise from inlet','Δs/R',(s,inlet)=>-Math.log(s.p0/inlet.p0)],
];

// Each band is bounded by two straight fronts within a slab. Intersect them
// with the line halfway between the walls and keep both states at every jump.
function centerlineBands(slab){
 const {left,right,bottoms,tops,states}=slab;
 const center=ys=>(ys[0]+ys.at(-1))/2;
 const a=center(bottoms),b=center(tops);
 const crossing=(start,end)=>start/(start-end);
 const bands=[];
 for(const [i,state] of states.entries()){
  const sides=[[a-bottoms[i],b-tops[i]],[bottoms[i+1]-a,tops[i+1]-b]];
  if(sides[1].every(distance=>distance===0))continue;
  let start=0,end=1;
  for(const [atLeft,atRight] of sides){
   if(atLeft<0&&atRight<0){end=0;break;}
   if(atLeft<0)start=Math.max(start,crossing(atLeft,atRight));
   else if(atRight<0)end=Math.min(end,crossing(atLeft,atRight));
  }
  if(end>start)bands.push({start:left+start*(right-left),end:left+end*(right-left),state});
 }
 return bands.sort((a,b)=>a.start-b.start);
}

function stepSamples(bands){
 const merged=[];
 for(const band of bands){
  const last=merged.at(-1);
  if(last?.state===band.state&&Math.abs(last.end-band.start)<1e-10)last.end=band.end;
  else merged.push({...band});
 }
 return merged.flatMap(({start,end,state})=>[[start,state],[end,state]]);
}

function flowPlots(setup,xlabel,branches,properties,r,{conditions,note}){
 return properties.map(([key,label,ylabel,value])=>({
  key:setup+'-'+key,label,plotSetup:setup,sampleFamily:setup,conditions,note,
  chart:{title:label,xlabel,ylabel,zeroBaseline:false,series:branches.map(({name,samples})=>({
   name,sampleBranch:name,points:samples.map(([x,state,position])=>[x,value(state,r.s1,position)]),
  }))},
 }));
}

function axialPlots(r){
 const {slabs,endX}=r.tracking, length=r.geometry.end;
 if(!slabs.length)return [];
 const wallBands=index=>slabs.map(({left,right,states})=>({start:left,end:right,state:states.at(index)}));
 const branches=[
  ['Channel centreline',slabs.flatMap(centerlineBands)],
  ['Lower wall',wallBands(0)],
  ['Upper wall',wallBands(-1)],
 ].map(([name,bands])=>({name,samples:stepSamples(bands).map(([x,s])=>[x/length,s,x])}));
 const limit=Number((endX/length).toPrecision(5));
 return flowPlots('channel-axial','Axial position x/L',branches,[
  ...flowProperties,['x','Axial distance','x (m)',(_s,_inlet,x)=>x],
 ],r,{note:r.status==='partial'? `Computed field through x/L = ${limit}.`:undefined});
}

function transversePlots(r,fraction){
 const p=trackingProfile(r,fraction);
 if(!p)return [];
 const bottom=p.ys[0],height=p.ys.at(-1)-bottom;
 const samples=p.states.flatMap((s,i)=>p.ys[i+1]>p.ys[i]?
  p.ys.slice(i,i+2).map(y=>[(y-bottom)/height,s,y]):[]);
 return flowPlots('channel-section','Relative height (y − yₗ)/h',[
  {name:'Section profile',samples},
 ],[...flowProperties,['y','Height above datum','y (m)',(_s,_inlet,y)=>y]],r,{
  conditions:`Section at x/L = ${Number((p.x/r.geometry.end).toPrecision(5))}.`,
  note:'Relative height is 0 at the lower wall and 1 at the upper wall.',
 });
}

function shockPlots(r){
 const shocks=r.tracking.events.flatMap(event=>event.waves
  .filter(w=>w.kind==='Oblique shock').map(w=>({event,w})));
 if(!shocks.length)return [];
 const turn=w=>Math.abs(w.after.theta-w.before.theta);
 const ratio=field=>({w})=>w.after[field]/w.before[field];
 const properties=[
  ['beta','Shock angle to upstream flow','β (°)',({w})=>deg(w.beta)],
  ['turn','Flow deflection magnitude','|Δθ| (°)',({w})=>deg(turn(w))],
  ['Mn1','Upstream normal Mach number','M₁ₙ',({w})=>w.before.M*Math.sin(w.beta)],
  ['Mn2','Downstream normal Mach number','M₂ₙ',({w})=>w.after.M*Math.sin(w.beta-turn(w))],
  ['pressure','Static pressure ratio','p₂/p₁',ratio('p')],
  ['temperature','Static temperature ratio','T₂/T₁',ratio('T')],
  ['density','Density ratio','ρ₂/ρ₁',ratio('rho')],
  ['recovery','Stagnation pressure recovery','p₀₂/p₀₁',ratio('p0')],
  ['entropy','Entropy rise across shock','Δs/R',({w})=>-Math.log(w.after.p0/w.before.p0)],
  ['x','Shock origin','xₛ/L',({event})=>event.x/r.geometry.end],
  ['phi','Reflected shock angle to wall','Φ (°)',({event})=>reflectedShockAngleToWall(event)],
 ];
 return properties.flatMap(([key,label,ylabel,value])=>{
  const points=shocks.map((s,i)=>[i+1,value(s)]).filter(([,y])=>Number.isFinite(y));
  if(!points.length)return [];
  return [{
   key:'channel-shocks-'+key,label,plotSetup:'channel-shocks',sampleFamily:'channel-shocks',
   note:'Shocks are numbered in the order they form. Ratios use the local states on either side of each shock.',
   chart:{title:label,xlabel:'Shock number',ylabel,zeroBaseline:false,scatter:true,
    series:[{name:'Oblique shocks',points}]},
  }];
 });
}

export function channelTrackingPlots(r,fraction=1){
 return [...axialPlots(r),...transversePlots(r,fraction),...shockPlots(r)];
}
