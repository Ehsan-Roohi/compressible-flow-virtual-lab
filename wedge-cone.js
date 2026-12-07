import {solveWedgeWall,wedgeWallPlots} from './wedge-wall.js?v=20261114-pressure-turning';
import {normalShock,obliqueShock,expansion,shockLimit,isentropic,rad,deg,state} from './physics.js';
import {requireValue,finite,PhysicsError} from './numerics.js';
import {cone} from './cone.js';
import {coneLimits} from './cone-limits.js';

export const wedgeBaseModels={freestream:'Freestream pressure',expansion:'Corner expansions'};
export const wedgeBaseExpansionEnabled=x=>x.bodyGeometry==='Wedge'&&
 (!x.nearbyWall||x.nearbyWall==='None')&&x.wedgeBaseModel===wedgeBaseModels.expansion;

export const wedgeKnownInputs={mach:'Freestream Mach number',angle:'Shock angle β',pressure:'Static pressure ratio'};
export const wedgeShockFaces=['Upper','Lower'];
export const wedgePressureSolutions=['Smaller shock angle','Larger shock angle'];

export function resolveWedgeInput(x){
 const {wedgeKnownInput:known,wedgeShockFace:side='Upper',thetaCone,wedgeAlpha=0,gamma=1.4}=x;
 if(known!==wedgeKnownInputs.angle&&known!==wedgeKnownInputs.pressure)return null;
 const turn=rad(thetaCone+(side==='Lower'?wedgeAlpha:-wedgeAlpha));
 requireValue(wedgeShockFaces.includes(side)&&finite(turn,gamma)&&gamma>1,
  'Choose a shock face and enter a valid wedge angle and gas.');
 requireValue(turn>0&&turn<Math.PI/2,
  `The ${side.toLowerCase()} face must turn the incident flow into compression. Check the wedge half-angle and incidence, or select the other face.`);
 const tangent=Math.tan(turn);
 let beta,M;
 if(known===wedgeKnownInputs.angle){
  beta=rad(x.wedgeShockBeta);
  requireValue(finite(beta)&&beta>turn&&beta<Math.PI/2,
   'Shock angle β must be greater than the selected face’s flow turn and less than 90°.');
  const cotangent=Math.cos(beta)/Math.sin(beta);
  // Solve the θ–β–M relation for M² at fixed turn and shock angle.
  const coefficient=Math.sin(2*beta)-tangent*(gamma+Math.cos(2*beta));
  requireValue(coefficient>0,'This shock angle and face turn give no finite attached oblique-shock solution.');
  M=Math.sqrt(2*(tangent+cotangent)/coefficient);
 }else{
  const ratio=x.wedgeShockPressureRatio;
  requireValue(finite(ratio)&&ratio>1,'Enter a static pressure ratio greater than 1 for a compression shock.');
  const normalMach=Math.sqrt(1+(ratio-1)*(gamma+1)/(2*gamma));
  const density=normalShock(normalMach,gamma).rho;
  // Tangential speed is conserved, so tan(β − θ) = tan(β)/(ρ₂/ρ₁).
  const sum=(density-1)/tangent,discriminant=sum**2-4*density;
  requireValue(discriminant>=-32*Number.EPSILON*Math.max(1,sum**2),
   'The static pressure ratio is too low for the selected face turn. Increase the ratio or reduce the turn.');
  const larger=(sum+Math.sqrt(Math.max(0,discriminant)))/2;
  beta=Math.atan(x.wedgePressureSolution===wedgePressureSolutions[1]?larger:density/larger);
  M=normalMach/Math.sin(beta);
 }
 return {M,beta,side};
}

export function changeWedgeInput(x,known){
 const next={...x,wedgeKnownInput:known};
 try{
  const shock=resolveWedgeInput(x),M=shock?.M??x.M;
  const {faces}=solveWedge({...x,M},shock);
  const shocks=faces.filter(face=>face.kind==='Oblique shock');
  const face=shocks.find(f=>f.side===(x.wedgeShockFace??'Upper'))??shocks[0];
  next.M=M;
  if(face){
   next.wedgeShockFace=face.side;
   next.wedgeShockBeta=deg(face.beta);
   next.wedgeShockPressureRatio=face.surface.p;
   next.wedgePressureSolution=wedgePressureSolutions[Number(Math.tan(face.beta)>Math.sqrt(face.surface.rho))];
  }
 }catch{ /* Keep the last editable values when the current measurements are incomplete. */ }
 return next;
}

export function solveWedge({M=2,thetaCone=10,wedgeAlpha=0,gamma=1.4}={},shock=null){
 requireValue(finite(M,thetaCone,wedgeAlpha,gamma)&&M>1&&thetaCone>0&&thetaCone<70&&Math.abs(wedgeAlpha)<45,'Require M > 1, 0 < half-angle < 70°, and |α| < 45°.');
 const theta=rad(thetaCone),alpha=rad(wedgeAlpha),limit=shockLimit(M,gamma),faces=['Upper','Lower'].map((side,i)=>{
  const sign=i?-1:1,wall=sign*theta,turn=wall-alpha,compression=sign*turn,base={side,sign,wall,turn,compression};
  if(compression>limit.theta+1e-12)return {...base,status:'detached',kind:'Detached shock',reason:`${side} side exceeds the attached-shock turn limit (${deg(limit.theta).toFixed(3)}°).`};
  try{
   const kind=Math.abs(compression)<1e-12?'No wave':compression>0?'Oblique shock':'Expansion fan';
   let w;
   if(kind==='Oblique shock'&&shock&&(shock.side===side||alpha===0)){
    const jump=normalShock(M*Math.sin(shock.beta),gamma);
    w={...jump,beta:shock.beta,M2:jump.M2/Math.sin(shock.beta-compression)};
   }else if(kind==='Oblique shock')w=obliqueShock(M,compression,gamma);
   else if(kind==='Expansion fan')w=expansion(M,-compression,gamma);
   else w={M2:M,p:1,T:1,rho:1,p0:1};
   const surface={M:w.M2,p:w.p,T:w.T,rho:w.rho,p0:w.p0,u:w.M2/M*Math.sqrt(w.T),theta:wall};
   return {...base,status:'ok',kind,beta:w.beta??null,wave:w,surface};
  }catch(e){return {...base,status:'unsupported',kind:'Model limit',reason:e.message};}
 });
 const factor=2/(gamma*M*M);for(const f of faces)f.Cp=f.status==='ok'?factor*(f.surface.p-1):null;
 const [Cpu,Cpl]=faces.map(f=>f.Cp),complete=faces.every(f=>f.status==='ok');
 const Cx=complete?(Cpu+Cpl)*Math.tan(theta):null,Cy=complete?Cpl-Cpu:null;
 const aerodynamics={status:complete?'ok':'unavailable',Cpu,Cpl,Cx,Cy,CD:complete?Cx*Math.cos(alpha)+Cy*Math.sin(alpha):null,CL:complete?Cy*Math.cos(alpha)-Cx*Math.sin(alpha):null,referenceArea:'Axial reference length × unit span',pressureReference:'Freestream static pressure',scope:'Inclined-face excess-pressure loads only; base-pressure correction and skin friction excluded'};
 return {M,gamma,theta,alpha,faces,aerodynamics,thetaMax:limit.theta,status:faces.every(f=>f.status==='ok')?'ok':faces.some(f=>f.status==='ok')?'partial':'detached'};
}
function solveWedgeBase(wedge,separationAngle){
 const {M,gamma,theta,faces,aerodynamics}=wedge;
 const face=faces[0],post=face.surface;
 const unavailable=reason=>({status:'unsupported',reason});
 if(!post||post.M<=1)return unavailable('Base-corner expansion requires an attached shock and supersonic flow behind it.');
 if(!finite(separationAngle)||separationAngle<0||separationAngle>45)return unavailable('Enter a wake streamline angle from 0° to 45°.');
 const separation=rad(separationAngle),turn=theta+separation;
 if(theta+Math.asin(1/post.M)>=Math.PI/2)return unavailable('The expansion head points upstream. The local base-corner model requires downstream-directed waves.');
 try{
  const samples=Array.from({length:33},(_,i)=>{
   const delta=turn*i/32,heading=theta-delta,z=delta?expansion(post.M,delta,gamma):{M2:post.M,p:1,T:1,rho:1};
   return {M:z.M2,p:post.p*z.p,T:post.T*z.T,rho:post.rho*z.rho,p0:post.p0,
    u:z.M2/M*Math.sqrt(post.T*z.T),theta:heading,ray:heading+Math.asin(1/z.M2)};
  });
  const after=samples.at(-1),pressureRatio=(1+after.p)/2;
  const dragIncrement=4*(1-pressureRatio)*Math.tan(theta)/(gamma*M*M);
  return {status:'ok',separation,turn,samples,after,pressureRatio,dragIncrement,CD:aerodynamics.CD+dragIncrement};
 }catch(e){if(!(e instanceof PhysicsError))throw e;return unavailable(e.message);}
}
const bodyProperties=[['M','Mach number','',s=>s.M],['p','Pressure ratio','p/p∞',s=>s.p],['T','Temperature ratio','T/T∞',s=>s.T],['rho','Density ratio','ρ/ρ∞',s=>s.rho],['p0','Stagnation-pressure recovery','p₀/p₀∞',s=>s.p0],['u','Speed ratio','u/u∞',s=>s.u]];

const dimensionalBodyProperties=[
 ['Mach number','',s=>s.M],
 ['Static pressure','kPa',s=>s.p/1000],
 ['Static temperature','K',s=>s.T],
 ['Density','kg/m³',s=>s.rho],
 ['Flow speed','m/s',s=>s.u],
 ['Stagnation pressure','kPa',s=>s.p0/1000],
 ['Stagnation temperature','K',s=>s.T0],
];

export function dimensionalWedgeState(relative,freestream,gamma,R){
 return state(relative.M,relative.T*freestream.T,relative.p*freestream.p,gamma,R);
}

function bodyFlowTable(columns,directionLabel,gamma,freestream,R){
 const normalMach=columns.map(({beta,upstreamMach})=>{
  if(beta==null)return null;
  const before=Math.max(1,upstreamMach*Math.sin(beta));
  return {before,after:normalShock(before,gamma).M2};
 });
 const states=columns.map(({state:z})=>z&&freestream?dimensionalWedgeState(z,freestream,gamma,R):z);
 const properties=freestream?dimensionalBodyProperties:bodyProperties.map(([,label,unit,get])=>[label,unit,get]);
 return {
  columns:columns.map(c=>c.name),
  rows:[
   {label:'Wave angle β to incident flow',unit:'°',values:columns.map(c=>c.beta==null?null:deg(c.beta))},
   {label:directionLabel,unit:'°',values:columns.map(c=>c.turn==null?null:deg(c.turn))},
   {label:'Normal Mach before shock M₁ₙ',unit:'',values:normalMach.map(m=>m?.before??null)},
   {label:'Normal Mach after shock M₂ₙ',unit:'',values:normalMach.map(m=>m?.after??null)},
   ...properties.map(([label,unit,get])=>({label,unit,values:states.map(z=>z?get(z):null)})),
  ],
 };
}
export function solveBodyLab(x,shock,bodyInlet){
 const mode=x.bodyGeometry??'Cone',withBase=wedgeBaseExpansionEnabled(x);
 const wedge=mode==='Cone'?null:solveWedge(withBase?{...x,wedgeAlpha:0}:x,shock);
 const R=x.R??287;
 const freestream=mode==='Wedge'?(bodyInlet??state(wedge.M,x.T1??300,(x.p1??101.325)*1000,wedge.gamma,R)):null;
 const table=(columns,label)=>bodyFlowTable(columns,label,wedge.gamma,freestream,R);
 if(withBase)wedge.baseExpansion=solveWedgeBase(wedge,x.wedgeWakeAngle??15);
 let c=null,reason='';
 if(mode==='Compare both'){
  try{const limits=coneLimits(x.M,x.thetaCone,x.gamma);c=rad(x.thetaCone)>limits.thetaMax+2e-8?{status:'detached',limits}:{...cone({...x,alpha:0,betaLimit:limits.betaAtLimit}),limits};}catch(e){c={status:'unsupported',reason:e.message};}
  if(x.wedgeAlpha)reason='Wedge uses the selected incidence; the axisymmetric cone uses α = 0°. These are different incidence conditions.';
 }
 const warnings=wedge.faces.filter(f=>f.reason).map(f=>f.reason);if(c&&c.status!=='ok')warnings.push(c.reason??'Cone: detached shock; no attached Taylor–Maccoll field.');
 if(withBase)warnings.push(wedge.baseExpansion.reason??'Base pressure uses pᵦ = (p₁ + p₃)/2. The separated wake is schematic.');
 const r={bodyLab:true,bodyComparison:mode==='Compare both',wedge,cone:c,status:wedge.status,reason:[reason,...warnings].filter(Boolean).join(' ')||null};
 if(withBase&&wedge.status==='ok'&&wedge.baseExpansion.status!=='ok')r.status='partial';
 if(c){const accepted=wedge.faces.filter(f=>f.surface).length+(c.status==='ok'?1:0);r.status=accepted===3?'ok':accepted?'partial':'unsupported';}
 const columns=wedge.faces.map(f=>({
  name:`${f.side} · ${f.kind}`,state:f.surface,beta:f.beta,turn:f.turn,upstreamMach:wedge.M,
 }));
 if(c){
  const accepted=c.status==='ok';
  columns.unshift({
   name:accepted?'Cone · α = 0°':c.status==='detached'?'Cone · Detached shock':'Cone · Model limit',
   state:accepted?{...c.surface,p0:c.history[0].p*isentropic(c.Mpost,wedge.gamma).p0p/isentropic(wedge.M,wedge.gamma).p0p,
    u:c.surface.M/wedge.M*Math.sqrt(c.surface.T)}:null,
   beta:c.beta,turn:c.thetaCone,upstreamMach:wedge.M,
  });
 }
 if(mode==='Wedge'&&x.nearbyWall&&x.nearbyWall!=='None'){
  r.wallReflection=solveWedgeWall(x,wedge);
  const q=r.wallReflection,z=q.regions;
  const regions=[
   {name:'Region 2 · wall-side shock',state:z[2],beta:q.face.beta,upstreamMach:z[1].M},
   {name:'Region 3 · reflected shock',state:z[3],beta:q.shock.beta,upstreamMach:z[2].M},
   {name:'Region 4 · opposite-side shock',state:z[4],beta:q.other.beta,upstreamMach:z[1].M},
  ];
  if(q.both)regions.push({name:'Region 5 · upper reflection',state:z[5],beta:q.upperReflection.shock.beta,upstreamMach:z[4].M});
  r.bodyTable=table(regions.map(region=>({...region,turn:region.state.theta})),'Flow direction');
 }else if(withBase){
  const face=wedge.faces[0];
  const regions=[
   {name:'Region 2 · after shock',state:face.surface,beta:face.beta,upstreamMach:wedge.M,turn:face.wall},
   {name:'Region 3 · after expansion',state:wedge.baseExpansion.after,turn:wedge.baseExpansion.after?.theta},
  ];
  r.bodyTable=table(regions,'Flow direction · upper side');
 }else{
  r.bodyTable=table(columns,'Signed flow turn from inlet');
 }
 return r;
}
export function bodyPlots(r){
 if(r.wallReflection)return wedgeWallPlots(r);
 if(!r.bodyLab)return [];
 const c=r.cone,base=r.wedge.baseExpansion;
 if(base?.status==='ok')return bodyProperties.map(([key,label,unit,get])=>({
  key:'body-'+key,label,chart:{title:label,xlabel:'Flow turn through expansion (°)',ylabel:unit||'M',zeroBaseline:false,
   series:[{name:'Base-corner expansion',points:base.samples.map(z=>[deg(r.wedge.theta-z.theta),get(z)])}]},
 }));
 return bodyProperties.map(([key,label,unit,get])=>({key:'body-'+key,label,note:'Normalized angular coordinate from the body to the wave. The wedge curves represent uniform flow next to each face.',chart:{title:label,xlabel:'Body → wave · normalized angular coordinate η',ylabel:unit||'M',zeroBaseline:false,series:[...(c?.history?[{name:'Cone · α = 0°',points:c.history.slice().reverse().map(z=>[(z.theta-c.thetaCone)/(c.beta-c.thetaCone),get({...z,p0:c.history[0].p*isentropic(c.Mpost,r.wedge.gamma).p0p/isentropic(r.wedge.M,r.wedge.gamma).p0p,u:z.M/r.wedge.M*Math.sqrt(z.T)})])}]:[]),...r.wedge.faces.filter(f=>f.surface).map((f,i)=>({name:`Wedge ${f.side.toLowerCase()} · uniform`,dash:i?'6 3':'',points:[[0,get(f.surface)],[1,get(f.surface)]]}))]}}));
}
