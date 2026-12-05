import {solveWedgeWall,wedgeWallPlots} from './wedge-wall.js?v=20261114-pressure-turning';
import {normalShock,obliqueShock,expansion,shockLimit,isentropic,rad,deg} from './physics.js';
import {requireValue,finite} from './numerics.js';
import {cone} from './cone.js';
import {coneLimits} from './cone-limits.js';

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
const bodyProperties=[['M','Mach number','',s=>s.M],['p','Pressure ratio','p/p∞',s=>s.p],['T','Temperature ratio','T/T∞',s=>s.T],['rho','Density ratio','ρ/ρ∞',s=>s.rho],['p0','Stagnation-pressure recovery','p₀/p₀∞',s=>s.p0],['u','Speed ratio','u/u∞',s=>s.u]];

function bodyFlowTable(columns,directionLabel,gamma){
 const normalMach=columns.map(({beta,upstreamMach})=>{
  if(beta==null)return null;
  const before=Math.max(1,upstreamMach*Math.sin(beta));
  return {before,after:normalShock(before,gamma).M2};
 });
 return {
  columns:columns.map(c=>c.name),
  rows:[
   {label:'Wave angle β to incident flow',unit:'°',values:columns.map(c=>c.beta==null?null:deg(c.beta))},
   {label:directionLabel,unit:'°',values:columns.map(c=>c.turn==null?null:deg(c.turn))},
   {label:'Normal Mach before shock M₁ₙ',unit:'',values:normalMach.map(m=>m?.before??null)},
   {label:'Normal Mach after shock M₂ₙ',unit:'',values:normalMach.map(m=>m?.after??null)},
   ...bodyProperties.map(([,label,unit,get])=>({label,unit,values:columns.map(c=>c.state?get(c.state):null)})),
  ],
 };
}
export function solveBodyLab(x,shock){
 const mode=x.bodyGeometry??'Cone',wedge=mode==='Cone'?null:solveWedge(x,shock);let c=null,reason='';
 if(mode==='Compare both'){
  try{const limits=coneLimits(x.M,x.thetaCone,x.gamma);c=rad(x.thetaCone)>limits.thetaMax+2e-8?{status:'detached',limits}:{...cone({...x,alpha:0,betaLimit:limits.betaAtLimit}),limits};}catch(e){c={status:'unsupported',reason:e.message};}
  if(x.wedgeAlpha)reason='Wedge uses the selected incidence; the axisymmetric cone uses α = 0°. These are different incidence conditions.';
 }
 const warnings=wedge.faces.filter(f=>f.reason).map(f=>f.reason);if(c&&c.status!=='ok')warnings.push(c.reason??'Cone: detached shock; no attached Taylor–Maccoll field.');
 const r={bodyLab:true,bodyComparison:mode==='Compare both',wedge,cone:c,status:wedge.status,reason:[reason,...warnings].filter(Boolean).join(' ')||null};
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
   {name:'Region 1 · freestream',state:z[1]},
   {name:'Region 2 · wall-side shock',state:z[2],beta:q.face.beta,upstreamMach:z[1].M},
   {name:'Region 3 · reflected shock',state:z[3],beta:q.shock.beta,upstreamMach:z[2].M},
   {name:'Region 4 · opposite-side shock',state:z[4],beta:q.other.beta,upstreamMach:z[1].M},
  ];
  if(q.both)regions.push({name:'Region 5 · upper reflection',state:z[5],beta:q.upperReflection.shock.beta,upstreamMach:z[4].M});
  r.bodyTable=bodyFlowTable(regions.map(region=>({...region,turn:region.state.theta})),'Flow direction',wedge.gamma);
 }else{
  r.bodyTable=bodyFlowTable(columns,'Signed flow turn from inlet',wedge.gamma);
 }
 return r;
}
export function bodyPlots(r){
 if(r.wallReflection)return wedgeWallPlots(r);if(!r.bodyLab)return [];const c=r.cone;
 return bodyProperties.map(([key,label,unit,get])=>({key:'body-'+key,label,note:'Normalized angular coordinate from the body to the wave. The wedge curves represent uniform flow next to each face.',chart:{title:label,xlabel:'Body → wave · normalized angular coordinate η',ylabel:unit||'M',zeroBaseline:false,series:[...(c?.history?[{name:'Cone · α = 0°',points:c.history.slice().reverse().map(z=>[(z.theta-c.thetaCone)/(c.beta-c.thetaCone),get({...z,p0:c.history[0].p*isentropic(c.Mpost,r.wedge.gamma).p0p/isentropic(r.wedge.M,r.wedge.gamma).p0p,u:z.M/r.wedge.M*Math.sqrt(z.T)})])}]:[]),...r.wedge.faces.filter(f=>f.surface).map((f,i)=>({name:`Wedge ${f.side.toLowerCase()} · uniform`,dash:i?'6 3':'',points:[[0,get(f.surface)],[1,get(f.surface)]]}))]}}));
}
