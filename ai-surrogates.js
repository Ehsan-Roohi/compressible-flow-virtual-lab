// Browser inference for the GasDynamicsSciML canonical, calorically-perfect-gas benchmarks.
// Learned quantities are kept distinct from the analytical reference and reconstructed states.
import * as p from './physics.js';
import {coneModelNames,coneNeuralExperiment} from './cone-ai.js?v=20261218-compare';
import {heatedModelNames,heatedNeuralExperiment} from './heated-friction-ai.js?v=20261231-measures';
import {ductPrediction,cornerPrediction,nozzlePrediction,tubePrediction} from './ai-prediction.js?v=20261215-ai-shared-graphics';
import {compressionModes} from './compression-input.js';
import {fannoInletMachModes} from './duct-input.js';
import {tubeSimilarityProfile} from './tube-input.js';
import {neuralNozzleInputs,neuralTubeInputs,neuralInlet} from './neural-inputs.js?v=20261218-compare';
import {expansionModes} from './expansion-input.js';

export const aiLabs=['rayleigh','fanno','wall','oblique','nozzle','tube','heat-friction','cone'];
export const aiLabKind=id=>id==='wall'?'oblique':id;
const modelFiles={
 cone:coneModelNames,
 'heat-friction':heatedModelNames,
 rayleigh:['rayleigh-sub','rayleigh-sup','rayleigh-forward'],
 fanno:['fanno-sub','fanno-sup','fanno-forward'],
 oblique:['oblique-inverse','oblique-forward'],
 nozzle:['nozzle-inverse'],tube:['tube-inverse'],
};
export const modelNames=id=>id==='wall'?[...modelFiles.oblique,'expansion-inverse']:(modelFiles[aiLabKind(id)]??[]);
export const modelVersion='20261214-sciml-v1';
const loaded=new Map();
export function loadAIModel(name){
 if(!loaded.has(name)){
  const promise=fetch(new URL('./ai-models/'+name+'.json?v='+(name.startsWith('cone-')?'20261216-cone-boundary':modelVersion),import.meta.url))
   .then(r=>{if(!r.ok)throw Error('Model file unavailable: '+name);return r.json();})
   .catch(e=>{loaded.delete(name);throw e;});
  loaded.set(name,promise);
 }
 return loaded.get(name);
}
export async function loadAIModels(id){
 const names=modelNames(id);
 return Object.fromEntries(await Promise.all([...names,'manifest'].map(async name=>[name,await loadAIModel(name)])));
}
const G=1.4, EPS=1e-10;
const between=(n,a,b)=>Number.isFinite(n)&&n>=a-EPS&&n<=b+EPS;
const assert=(yes,message)=>{if(!yes)throw new Error(message);};
const sigmoid=z=>z>=0?1/(1+Math.exp(-z)):Math.exp(z)/(1+Math.exp(z));
export function mlp(model,x){
 assert(x.length===model.inputMean.length&&x.every(Number.isFinite),'Invalid network input.');
 let a=x.map((v,i)=>(v-model.inputMean[i])/model.inputScale[i]);
 for(let k=0;k<model.layers.length;k++){
  const layer=model.layers[k],last=k===model.layers.length-1;
  a=layer.weights.map((row,j)=>{let z=layer.bias[j];for(let i=0;i<row.length;i++)z+=row[i]*a[i];return last?z:Math.tanh(z);});
 }
 return a.map((v,i)=>v*model.outputScale[i]+model.outputMean[i]);
}
const ratios=(kind,M)=>kind==='rayleigh'?p.rayleighRatios(M,G):p.fannoRatios(M,G);
const rayKeys=['T','p','rho','u','T0','p0'],fannoKeys=['T','p','rho','p0','F'];
const ratioLabels={T:'T/T*',p:'p/p*',rho:'ρ/ρ*',u:'u/u*',T0:'T₀/T₀*',p0:'p₀/p₀*',F:'fᴅL*/D'};
export function forwardDuct(kind,M,models){
 assert(between(M,.2,5),'Forward model requires 0.2 ≤ M ≤ 5.');
 const keys=kind==='rayleigh'?rayKeys:fannoKeys,latent=mlp(models[kind+'-forward'],[M,Math.log(M),M*M]);
 return Object.fromEntries(keys.map((key,i)=>[key,Math.exp(latent[i])*(key==='F'?(M-1)**2:1)]));
}
export function inverseDuct(kind,target,branch,models){
 assert(branch==='subsonic'||branch==='supersonic','Select the physical Mach branch.');
 const key=kind==='rayleigh'?'T0':'F',sonic=kind==='rayleigh'?1:0,edge=ratios(kind,branch==='subsonic'?.2:5)[key];
 assert(between(target,Math.min(sonic,edge),Math.max(sonic,edge)),
  'Target lies outside the trained Mach interval (0.2–5) on the selected branch.');
 if(Math.abs(target-sonic)<=1e-13)return 1; // exact sonic boundary, not neural extrapolation
 const sub=branch==='subsonic',feature=Math.sqrt(Math.max(0,kind==='rayleigh'?1-target:target));
 const z=mlp(models[kind+(sub?'-sub':'-sup')],[feature])[0],q=sigmoid(z);
 return sub?.2+.8*q:1+4*q;
}
export function inverseOblique(M,tau,models){
 assert(between(M,1.25,8)&&between(tau,.02,.96),'Inverse shock network requires 1.25 ≤ M ≤ 8 and 0.02 ≤ θ/θmax ≤ 0.96.');
 const mu=Math.asin(1/M),span=Math.PI/2-mu;
 return mlp(models['oblique-inverse'],[M,tau]).map(z=>mu+span*sigmoid(z));
}
export function forwardOblique(M,beta,models){
 assert(between(M,1.2,8),'Direct shock network requires 1.2 ≤ M ≤ 8.');
 const mu=Math.asin(1/M),q=(beta-mu)/(Math.PI/2-mu);
 assert(between(q,0,1),'Wave angle is outside the Mach-wave to normal-shock interval.');
 if(q<=0||q>=1)return 0;
 return q*(1-q)*Math.exp(mlp(models['oblique-forward'],[M,q])[0]);
}
function nozzleAt(Ae,S){
 const m=p.machFromArea(S,'supersonic',G),n=p.normalShock(m,G),star=S/p.areaMach(n.M2,G);
 const Me=p.machFromArea(Ae/star,'subsonic',G);
 return {pb:n.p0/p.isentropic(Me,G).p0p,Me,loss:n.p0,m1:m,m2:n.M2};
}
export function inverseNozzle(Ae,pb,models){
 assert(between(Ae,1.5,5),'The nozzle model was trained for 1.5 ≤ Aₑ/Aₜ ≤ 5.');
 const low=nozzleAt(Ae,1+.975*(Ae-1)).pb,high=nozzleAt(Ae,1+.025*(Ae-1)).pb;
 assert(between(pb,low,high),'Back pressure is outside the trained internal-shock band. Edge and external-wave regimes use the analytical solver.');
 return 1+sigmoid(mlp(models['nozzle-inverse'],[Ae,pb])[0])*(Ae-1);
}
export function inverseTube(p4,t4,models){
 assert(between(p4,1.5,300)&&between(t4,.5,2),'Shock-tube model requires 1.5 ≤ p₄/p₁ ≤ 300 and 0.5 ≤ T₄/T₁ ≤ 2.');
 return 1+sigmoid(mlp(models['tube-inverse'],[Math.log(p4),Math.log(t4)])[0])*(p4-1);
}
// Only the table formatter can see the comparison result after inference.
function tableRows(context,formatRows){
 return {rows:formatRows(context),formatRows};
}
const val=(label,exact,ai,unit='')=>({label,exact,ai,unit});
const series=(name,points,color,dash)=>({name,points,color,...(dash?{dash}:{}),width:2});
const curve=(title,xlabel,ylabel,exact,ai)=>({title,xlabel,ylabel,zeroBaseline:false,series:[series('Analytical reference',exact,'#516879'),series('Neural surrogate',ai,'#168677','6 4')]});
const properties=[['Mach number','M','',1],['Static pressure','p','kPa',1000],['Static temperature','T','K',1],['Density','rho','kg/m³',1],['Flow speed','u','m/s',1],['Stagnation pressure','p0','kPa',1000],['Stagnation temperature','T0','K',1]];
function pairStates(a,b){return properties.map(([label,k,unit,s])=>val(label,a?a[k]/s:null,b[k]/s,unit));}
const fmtBranch=branch=>branch==='subsonic'?'Subsonic':'Supersonic';

// Rayleigh uses the same trained forward and branch-inverse models for all
// single-duct data formulations. The raw UI mode matters: the analytical
// solver normalizes a known-outlet inverse case to "Outlet Mach".
const rayleighInletUnknown=raw=>['Heat transfer + Outlet Mach','Outlet Mach + stagnation temperatures'].includes(raw.rayleighInput);
// Build a duct case directly from raw user inputs, without a reference solve.
export const independentDuctLabs=['rayleigh','fanno'];
export function ductNeuralContext(id,raw,{reference,profile=true,charts=true}={}){
 assert(independentDuctLabs.includes(id),'Choose a supported constant-area duct.');
 assert((raw.ductProblem??'Single duct')==='Single duct','This benchmark covers a single constant-area duct.');
 assert((raw.gamma??G)===G&&(raw.R??287)===287,'The neural models use air: γ = 1.4 and R = 287.');
 const R=287,cp=G*R/(G-1),x={...raw},gas={gamma:G,R,cp};
 const unknown=id==='rayleigh'?rayleighInletUnknown(raw):fannoInletUnknown(raw);
 let inlet;
 if(!unknown){
  let M=raw.M1,T=raw.T1;
  if(raw.velocityInput==='Flow speed'){
   const u=raw.inletSpeed;
   assert(Number.isFinite(u)&&u>0,'Inlet speed must be positive.');
   if(raw.temperatureInput==='Stagnation temperature')T=raw.inletT0-u*u/(2*cp);
   assert(Number.isFinite(T)&&T>0,'Inlet static temperature must be positive.');
   M=u/Math.sqrt(G*R*T);
  }else if(raw.temperatureInput==='Stagnation temperature')T=raw.inletT0/p.isentropic(M,G).T0T;
  assert(between(M,.2,5),'The prescribed Mach number is outside the model range 0.2–5.');
  const P=raw.p1*1000/(raw.inletPressureType==='Stagnation pressure'?p.isentropic(M,G).p0p:1);
  inlet=p.state(M,T,P,G,R);
  x.M1=M;x.T1=T;x.p1=P/1000;
 }
 if(id==='rayleigh'){
  if(x.rayleighInput==='Heat transfer + Inlet Mach'||!x.rayleighInput)x.rayleighInput='Heat transfer';
  if(!unknown&&x.rayleighInput==='Inlet Mach + outlet stagnation temperature'){
   assert(Number.isFinite(x.outletT0)&&x.outletT0>0,'Outlet stagnation temperature must be positive.');
   x.q=cp*(x.outletT0-inlet.T0)/1000;
  }
 }else if(['Friction length',fannoInletMachModes.friction,undefined].includes(x.fannoInput)){
  if(x.frictionInput==='Length and friction factor'){
   const D=x.ductSection==='Rectangular'?2*x.ductWidth*x.ductHeight/(x.ductWidth+x.ductHeight):x.hydraulicDiameter;
   assert(D>0&&x.ductLength>=0&&x.frictionFactor>=0,'Require positive hydraulic diameter, nonnegative length and friction factor.');
   x.lambda=x.frictionFactor*(x.frictionConvention==='Fanning'?4:1)*x.ductLength/D;
  }
  assert(Number.isFinite(x.lambda)&&x.lambda>=0,'Require a nonnegative friction parameter.');
 }
 return {id,inputs:x,gas,inlet,result:reference?.result??{},refInputs:reference?.inputs??{},profile,charts,hasReference:!!reference};
}
const pairedCurve=(d,title,xlabel,ylabel,ref,ai)=>d.charts?{title,xlabel,ylabel,zeroBaseline:false,series:[...(d.hasReference?[series('Analytical reference',ref(),'#516879')]:[]),series('Neural surrogate',ai(),'#168677','6 4')]}:null;
const ductField=(d,kind,a,b,at,ratio,R,note)=>d.profile?ductPrediction(kind,a,b,at,ratio,R,note):{kind:'duct-endpoints',process:kind,stations:[{name:'Inlet',state:a},{name:'Outlet',state:b}]};
const rayleighForwardMode=mode=>['Outlet Mach','Outlet pressure','Sonic outlet'].includes(mode);
const rayForward=(M,models)=>M===1?ratios('rayleigh',1):forwardDuct('rayleigh',M,models);
const branchOf=M=>M<1?'subsonic':M>1?'supersonic':null;
function rayleighPredictedOutlet(s1,M2,models,R){
 const f1=rayForward(s1.M,models),f2=rayForward(M2,models);
 return p.state(M2,s1.T*f2.T/f1.T,s1.p*f2.p/f1.p,G,R);
}
function pressureMachFromSurrogate(s1,p2,models){
 assert(p2>0&&Number.isFinite(p2),'Outlet pressure must be positive.');
 if(Math.abs(p2-s1.p)<=1e-10*Math.max(1,s1.p))return s1.M;
 // The prescribed physical sonic-pressure boundary is exact; no model
 // evaluation is needed to recognize it.
 const critical=s1.p/ratios('rayleigh',s1.M).p;
 if(Math.abs(p2-critical)<=1e-10*Math.max(1,critical))return 1;
 const branch=branchOf(s1.M);assert(branch,'A sonic inlet requires an explicitly valid branch.');
 const physicalEdge=s1.p*ratios('rayleigh',branch==='subsonic'?.2:5).p/ratios('rayleigh',s1.M).p;
 assert(between(p2,Math.min(critical,physicalEdge)-1e-8,Math.max(critical,physicalEdge)+1e-8),'Specified outlet pressure lies outside the trained physical Mach branch.');
 const [lo0,hi0]=branch==='subsonic'?[.2,1]:[1,5];
 const target=p2/s1.p*rayForward(s1.M,models).p;
 // Solve the *learned forward pressure ratio*, not the exact Rayleigh inverse.
 // Search the bounded branch for the crossing. The endpoint constraint at
 // M=1 is exact, but the interior network need not be exactly monotone.
 const residual=M=>rayForward(M,models).p-target;
 const grid=p.linspace(lo0,hi0,180),brackets=[];
 for(let i=0;i<grid.length-1;i++){
  const a=grid[i],b=grid[i+1],fa=residual(a),fb=residual(b);
  if(Math.abs(fa)<1e-13)return a;
  if(fa*fb<0)brackets.push([a,b,fa]);
 }
 if(Math.abs(residual(hi0))<1e-13)return hi0;
 assert(brackets.length===1,'The learned pressure curve does not provide a unique bracketed solution inside the supported Mach branch. Use the analytical reference.');
 let [lo,hi,flo]=brackets[0];
 for(let i=0;i<70;i++){const mid=(lo+hi)/2,f=residual(mid);if(Math.abs(f)<1e-13)return mid;if(f*flo<=0)hi=mid;else{lo=mid;flo=f;}}
 const M=(lo+hi)/2;
 assert(Math.abs(residual(M))<1e-8,'The learned pressure curve cannot match the requested outlet pressure near the sonic boundary.');
 return M;
}
function rayleighInletExperiment(d,models,raw){
 const r=d.result,R=d.gas.R,cp=d.gas.cp,M2=raw.targetMach,T01=raw.inletT0;
 const T02=raw.rayleighInput==='Heat transfer + Outlet Mach'?T01+raw.q*1000/cp:raw.outletT0;
 assert(between(M2,.2,5)&&T01>0&&T02>0,'The known outlet Mach and stagnation temperatures must lie within the supported physical domain (0.2 ≤ M ≤ 5).');
 const branch=branchOf(M2)??(raw.inletBranch==='Supersonic'?'supersonic':'subsonic');
 const Tstar=T02/ratios('rayleigh',M2).T0,theta=T01/Tstar;
 const M1=Math.abs(T02-T01)<=1e-12?M2:inverseDuct('rayleigh',theta,branch,models);
 const T1=T01/p.isentropic(M1,G).T0T;
 // A specified inlet stagnation pressure must be converted using the
 // predicted inlet Mach, never the analytically fitted inlet Mach.
 const p1=raw.p1*1000/(raw.inletPressureType==='Stagnation pressure'?p.isentropic(M1,G).p0p:1);
 const a=p.state(M1,T1,p1,G,R),f1=ratios('rayleigh',M1),f2=ratios('rayleigh',M2);
 const b=p.state(M2,T1*f2.T/f1.T,p1*f2.p/f1.p,G,R);
 const q=(T02-T01)*cp/1000,points=r.longitudinal??p.linspace(0,1,121).map(x=>({x}));
 const predictAt=x=>x===0?M1:x===1?M2:q===0?M2:inverseDuct('rayleigh',(T01+x*(T02-T01))/Tstar,branch,models);
 const correct=q>=0?Math.abs(M1-1)+EPS>=Math.abs(M2-1):Math.abs(M1-1)<=Math.abs(M2-1)+EPS;
 return {title:'Inverse prediction · unknown inlet Mach',task:'Inverse',modelKey:'Rayleigh inverse',
  prediction:correct?ductField(d,'rayleigh',a,b,predictAt,m=>ratios('rayleigh',m),R):{kind:'unavailable',stations:[{name:'Inlet',state:a},{name:'Outlet',state:b}],note:'The predicted flow moves in the wrong direction for the specified heat transfer. No field is reported.'},
  inputs:[val('Known outlet Mach M₂',M2,M2),val('Target T₀₁/T₀*',theta,theta)],
  ...tableRows(d,({result:r})=>{
   return [val('Inlet Mach M₁',r.s1?.M,a.M),val('Inlet static temperature T₁',r.s1?.T,a.T,'K'),val('Inlet static pressure p₁',r.s1?r.s1.p/1000:null,a.p/1000,'kPa'),
   ...pairStates(r.s2,b).map(row=>({...row,label:'Outlet '+row.label.toLowerCase()})),val('Heat transfer',q,(b.T0-a.T0)*cp/1000,'kJ/kg')];
  }),
  residuals:[{label:'Inlet stagnation-temperature ratio closure',value:Math.abs(ratios('rayleigh',M1).T0-theta)},{label:'Heat transfer closure',value:Math.abs((b.T0-a.T0)*cp/1000-q),unit:'kJ/kg'}],
  chart:pairedCurve(d,'Axial Mach distribution','Position x/L','Mach number M',()=>points.map(z=>[z.x,z.state.M]),()=>points.map(z=>[z.x,predictAt(z.x)])),
  warning:!correct?'Predicted inlet and outlet do not follow the physical heating/cooling direction. Prefer the analytical reference.':(Math.abs(M1-1)<.02&&M1!==1?'Near-sonic inversion is sensitive.':''),
  note:'The known outlet Mach and stagnation temperatures determine T₀*. The branch-specific neural inverse predicts the unknown inlet Mach independently of the analytical inlet. Outlet properties are reconstructed with the classical ratios; the heat-transfer closure exposes the finite model error.',
  bounds:'0.2 ≤ M ≤ 5; branch: '+fmtBranch(branch)+'; γ = 1.4.'};
}
function machAlongEndpoints(kind,M1,M2,models,x){
 if(x===0||M1===M2)return M1;if(x===1)return M2;
 const key=kind==='rayleigh'?'T0':'F',f1=ratios(kind,M1)[key],f2=ratios(kind,M2)[key];
 return inverseDuct(kind,f1+x*(f2-f1),branchOf(M1)??branchOf(M2),models);
}
function rayleighKnownOutletExperiment(d,models,mode){
 const x=d.inputs,r=d.result,s1=d.inlet,R=d.gas.R,cp=d.gas.cp;
 const pressureMode=mode==='Outlet pressure',M2=pressureMode?pressureMachFromSurrogate(s1,x.targetPressure*1000,models):mode==='Sonic outlet'?1:x.targetMach;
 assert(between(M2,.2,5),'The outlet Mach number is outside the model range 0.2–5.');
 assert((s1.M-1)*(M2-1)>=-EPS&&!(s1.M===1&&M2!==1),'Shock-free Rayleigh flow requires a defined single Mach branch.');
 const b=rayleighPredictedOutlet(s1,M2,models,R),q=cp*(b.T0-s1.T0)/1000;
 const fn=m=>ratios('rayleigh',m),f1=fn(s1.M),exact=m=>cp*(s1.T*fn(m).T/f1.T*p.isentropic(m,G).T0T-s1.T0)/1000;
 const learned=m=>cp*(rayleighPredictedOutlet(s1,m,models,R).T0-s1.T0)/1000;
 const range=s1.M<=1?[.2,1]:[1,5],ms=p.linspace(...range,180),checks=p.conservation(s1,b,G,R,q*1000);
 const residuals=[{label:'Mass-flux relative residual',value:checks.mass},{label:'Momentum-flux relative residual',value:checks.momentum}];
 if(pressureMode)residuals.unshift({label:'Specified outlet pressure closure',value:Math.abs(b.p/1000-x.targetPressure),unit:'kPa'});
 return {title:pressureMode?'Learned pressure inversion · single duct':'Forward prediction · specified outlet Mach',task:pressureMode?'Numerical inversion of forward network':'Forward',modelKey:'Rayleigh forward',
  prediction:ductField(d,'rayleigh',s1,b,x=>machAlongEndpoints('rayleigh',s1.M,M2,models,x),m=>rayForward(m,models),R,'Hybrid axial reconstruction between the prescribed/predicted endpoints using branch-inverse Mach and learned property ratios. Uniform heat transfer is assumed; endpoint closure is approximate.'),
  inputs:[val('Inlet Mach M₁',s1.M,s1.M),pressureMode?val('Specified outlet pressure p₂',x.targetPressure,x.targetPressure,'kPa'):val('Specified outlet Mach M₂',M2,M2)],
  ...tableRows(d,({result:r})=>{
   return [...(pressureMode?pairStates(r.s2,b):[val('Heat transfer',r.heatAdded,q,'kJ/kg'),...pairStates(r.s2,b)]),...(pressureMode?[val('Heat transfer',r.heatAdded,q,'kJ/kg')]:[])];
  }),
  residuals,
  chart:pairedCurve(d,'Heat transfer versus outlet Mach','Outlet Mach number M₂','Heat transfer q (kJ/kg)',()=>ms.map(m=>[m,exact(m)]),()=>ms.map(m=>[m,learned(m)])),
  note:(pressureMode?'The unknown outlet Mach is found by bracketed numerical inversion of the trained forward pressure-ratio model. ':M2===1?'The prescribed sonic endpoint M₂ = 1 is imposed exactly. ':'Both Mach numbers are prescribed, so no Mach inversion is needed. ')+
   'The direct network supplies pressure and static-temperature ratios; other properties are reconstructed from these and the Mach number. The heat transfer is calculated from the reconstructed stagnation temperatures. The direct model is approximate; mass and momentum residuals are reported.',
  bounds:'0.2 ≤ M ≤ 5; γ = 1.4; one shock-free Mach branch.'};
}

// Bounded numerical inversion of a *learned* manifold. Never use the reference
// solution as a starting guess. Reject absent or ambiguous roots.
function learnedRoot(fn,target,lo,hi,label){
 const grid=p.linspace(lo,hi,180),roots=[],tol=1e-11*Math.max(1,Math.abs(target));
 let a=grid[0],fa=fn(a)-target;
 if(Math.abs(fa)<=tol)roots.push(a);
 for(const b of grid.slice(1)){
  const fb=fn(b)-target;
  if(Math.abs(fb)<=tol)roots.push(b);
  else if(Math.abs(fa)>tol&&fa*fb<0){let l=a,h=b,fl=fa;
   for(let i=0;i<65;i++){const mid=(l+h)/2,fm=fn(mid)-target;if(Math.abs(fm)<=tol){l=h=mid;break;}
    if(fl*fm<=0)h=mid;else{l=mid;fl=fm;}}
   roots.push((l+h)/2);
  }
  a=b;fa=fb;
 }
 assert(roots.length===1,label+' has no unique root within the trained domain. Use the analytical reference.');
 assert(Math.abs(fn(roots[0])-target)<=10*tol,label+' cannot close the specified input.');
 return roots[0];
}
const fannoForward=(M,models)=>M===1?ratios('fanno',1):forwardDuct('fanno',M,models);
const fannoInletUnknown=raw=>Object.values(fannoInletMachModes).includes(raw.fannoInput);
function fannoLengthRows(d,lambda,limit){
 const x=d.inputs,D=x.ductSection==='Rectangular'?2*x.ductWidth*x.ductHeight/(x.ductWidth+x.ductHeight):x.hydraulicDiameter;
 const fd=x.frictionFactor*(x.frictionConvention==='Fanning'?4:1);
 return D>0&&fd>0?[val('Required duct length',d.hasReference?d.refInputs.lambda*D/fd:null,lambda*D/fd,'m'),val('Maximum duct length',d.hasReference?d.result.limit*D/fd:null,limit*D/fd,'m')]:[];
}
function fannoKnownOutletExperiment(d,models,raw){
 const r=d.result,R=d.gas.R,s1=d.inlet,M1=s1.M,M2=raw.targetMach;
 assert(between(M2,.2,5)&&(M1-1)*(M2-1)>=0&&Math.abs(M2-1)<=Math.abs(M1-1)+EPS,'Fanno flow must stay on one learned Mach branch and move toward Mach 1.');
 const fn=m=>ratios('fanno',m),f1=fannoForward(M1,models),f2=fannoForward(M2,models);
 const lambda=f1.F-f2.F;
 assert(lambda>=-EPS,'The learned friction curve gives negative friction; use the analytical reference.');
 const b=p.state(M2,s1.T*f2.T/f1.T,s1.p*f2.p/f1.p,G,R),checks=p.conservation(s1,b,G,R);
 const ms=p.linspace(M1,1,180);
 return {title:'Forward prediction · required friction and duct length',task:'Forward',modelKey:'Fanno forward',
  prediction:ductField(d,'fanno',s1,b,x=>machAlongEndpoints('fanno',M1,M2,models,x),m=>fannoForward(m,models),R,'Hybrid axial reconstruction from the specified endpoints, branch-inverse Mach and learned Fanno property ratios; uniform friction is assumed.'),
  inputs:[val('Inlet Mach M₁',M1,M1),val('Specified outlet Mach M₂',M2,M2)],
  ...tableRows(d,({result:r,refInputs,hasReference})=>{
   return [val('Required friction parameter fᴅL/D',refInputs.lambda??null,Math.max(0,lambda)),val('Maximum friction parameter fᴅL*/D',r.limit,f1.F),...fannoLengthRows({...d,refInputs,hasReference,result:r},Math.max(0,lambda),f1.F),...pairStates(r.s2,b)];
  }),
  residuals:[{label:'Mass-flux relative residual',value:checks.mass},{label:'Stagnation-temperature relative residual',value:checks.energy}],
  chart:pairedCurve(d,'Required friction versus outlet Mach','Outlet Mach number M₂','Friction parameter fᴅL/D',()=>ms.map(m=>[m,fn(M1).F-fn(m).F]),()=>ms.map(m=>[m,f1.F-fannoForward(m,models).F])),
  note:'Both Mach numbers are prescribed. The learned forward Fanno ratios give the required and maximum friction parameters; dimensional lengths use the prescribed hydraulic diameter and Darcy-equivalent friction factor. Other properties use the learned ratios. Exact sonic endpoint imposed.',
  bounds:'0.2 ≤ M ≤ 5; γ = 1.4; one shock-free Mach branch.'};
}
function fannoUnknownInletExperiment(d,models,raw){
 const r=d.result,R=d.gas.R,M2=raw.targetMach,{friction,temperature}=fannoInletMachModes;
 const mode=raw.fannoInput,byFriction=mode===friction,key=mode===temperature?'T':'p';
 const ratio=raw[mode===temperature?'fannoTemperatureRatio':'fannoPressureRatio'];
 assert(between(M2,.2,5),'Known outlet Mach is outside the model range 0.2–5.');
 // When the given outlet is sonic, the ratio itself defines the branch.
 const branch=branchOf(M2)??(byFriction?(raw.inletBranch==='Supersonic'?'supersonic':'subsonic'):
  (ratio<1?'subsonic':'supersonic'));
 const [lo,hi]=branch==='subsonic'?[.2,M2]:[M2,5];
 const fn=m=>ratios('fanno',m),f2=fn(M2),learned2=fannoForward(M2,models);
 const target=byFriction?f2.F+d.inputs.lambda:learned2[key]/ratio;
 const identity=byFriction?d.inputs.lambda===0:ratio===1;
 const M1=identity?M2:byFriction?inverseDuct('fanno',target,branch,models):
  learnedRoot(m=>fannoForward(m,models)[key],target,lo,hi,'The learned inlet '+(key==='T'?'temperature':'pressure')+' ratio');
 assert(Math.abs(M1-1)+EPS>=Math.abs(M2-1)&&(M1-1)*(M2-1)>=0,'Predicted Fanno inlet is not on the physical upstream branch.');
 const f1=byFriction?fn(M1):fannoForward(M1,models),out=byFriction?f2:learned2;
 const T1=raw.inletT0/(raw.inverseTemperatureType==='Static temperature'?1:p.isentropic(M1,G).T0T);
 const p1=raw.p1*1000/(raw.inletPressureType==='Stagnation pressure'?p.isentropic(M1,G).p0p:1);
 const a=p.state(M1,T1,p1,G,R),b=p.state(M2,T1*out.T/f1.T,p1*out.p/f1.p,G,R);
 const lambda=f1.F-out.F,checks=p.conservation(a,b,G,R);
 assert(lambda>=-EPS,'The learned friction curve gives negative friction. Use the analytical reference.');
 const table=tableRows(d,({result:r,refInputs})=>[val('Inlet Mach M₁',r.s1?.M,M1),val('Inlet static temperature T₁',r.s1?.T,a.T,'K'),
  val('Inlet static pressure p₁',r.s1?r.s1.p/1000:null,a.p/1000,'kPa'),val('Static-pressure ratio p₂/p₁',r.s2?r.s2.p/r.s1.p:null,b.p/a.p),
  val('Static-temperature ratio T₂/T₁',r.s2?r.s2.T/r.s1.T:null,b.T/a.T),val('Required friction parameter fᴅL/D',refInputs.lambda??null,Math.max(0,lambda)),
  ...pairStates(r.s2,b).map(row=>({...row,label:'Outlet '+row.label.toLowerCase()}))]);
 const points=r.longitudinal??p.linspace(0,1,121).map(x=>({x}));
 // A profile is a separate inverse evaluation based on the predicted inlet;
 // force the prescribed endpoint and report the input closure separately.
 const at=x=>x===0?M1:x===1?M2:identity?M2:inverseDuct('fanno',fn(M1).F-x*(fn(M1).F-f2.F),branch,models);
 return {title:'Inverse prediction · unknown Fanno inlet Mach',task:byFriction?'Inverse':'Numerical inversion of forward network',
  prediction:ductField(d,'fanno',a,b,at,m=>byFriction?fn(m):fannoForward(m,models),R),
  modelKey:byFriction?'Fanno inverse':'Fanno forward',
  inputs:[val('Known outlet Mach M₂',M2,M2),byFriction?val('Target inlet F(M₁)',target,target):
   val(key==='T'?'Specified T₂/T₁':'Specified p₂/p₁',ratio,ratio)],
  ...table,residuals:[{label:byFriction?'Friction parameter closure':'Specified static '+(key==='T'?'temperature':'pressure')+' ratio closure',
   value:byFriction?Math.abs(lambda-d.inputs.lambda):Math.abs((key==='T'?b.T/a.T:b.p/a.p)-ratio)},
   {label:'Mass-flux relative residual',value:checks.mass},{label:'Stagnation-temperature relative residual',value:checks.energy}],
  chart:pairedCurve(d,'Axial Mach distribution','Position x/L','Mach number M',()=>points.map(z=>[z.x,z.state.M]),()=>points.map(z=>[z.x,at(z.x)])),
  note:(byFriction?'The branch-specific inverse network predicts the inlet Mach from the known outlet Mach and specified friction parameter. Classical ratios reconstruct the remaining state. ':
   'The unknown inlet Mach is obtained by bounded inversion of the learned static '+(key==='T'?'temperature':'pressure')+' ratio on the upstream branch. Learned ratios reconstruct the states and friction. ')+
   'The axial chart uses the predicted inlet and prescribed outlet Mach; the closure residuals expose finite model error.',
  bounds:'0.2 ≤ M ≤ 5; γ = 1.4; '+fmtBranch(branch)+' branch.'};
}

function ductExperiment(d,models,task,property,raw=d.inputs){
 const kind=d.id,x=d.inputs,r=d.result,fn=m=>ratios(kind,m),gamma=d.gas.gamma;
 assert(!r.ductSystem&&!r.inletAdjustment&&(x.ductProblem??'Single duct')==='Single duct' ,
  'This benchmark covers a single constant-area duct; coupled or adjusted-inlet cases remain analytical.');
 const s1=d.inlet,branch=s1?branchOf(s1.M):null;
 const inletUnknown=kind==='rayleigh'?rayleighInletUnknown(raw):fannoInletUnknown(raw);
 const knownMach=inletUnknown?raw.targetMach:s1.M;
 assert(between(knownMach,.2,5),'The prescribed Mach number is outside the model range 0.2–5.');
 const fwdKeys=kind==='rayleigh'?rayKeys:fannoKeys;
 if(task==='forward'){
  const pred=forwardDuct(kind,knownMach,models);
  const key=fwdKeys.includes(property)?property:'p',ms=p.linspace(.2,5,180);
  return {title:'Forward prediction · sonic property ratios',task:'Forward',modelKey:kind==='rayleigh'?'Rayleigh forward':'Fanno forward',
   prediction:{kind:'unavailable',note:'This task predicts sonic-reference ratios at one known Mach only. It does not determine a complete duct solution or a spatial field. Select Duct solution · known data to reconstruct the flow.'},
   inputs:[val(inletUnknown?'Known outlet Mach M₂':'Inlet Mach M₁',knownMach,knownMach)],...tableRows(d,({hasReference})=>{
    const exact=hasReference?fn(knownMach):{};
    return fwdKeys.map(k=>val(ratioLabels[k],exact[k],pred[k]));
   }),
   choices:fwdKeys.map(k=>[k,ratioLabels[k]]),chart:pairedCurve(d,'Property ratio versus Mach','Mach number M',ratioLabels[key],()=>ms.map(m=>[m,fn(m)[key]]),()=>ms.map(m=>[m,forwardDuct(kind,m,models)[key]])),
   note:'Direct network outputs are approximations, not an independently conservative thermodynamic solution. For physically linked outlet properties, select the duct solution.',
   bounds:'0.2 ≤ M ≤ 5; γ = 1.4.'};
 }
 if(d.hasReference)assert(r.s2,'No accepted steady duct outlet for these inputs.');
 if(kind==='rayleigh'){
  if(inletUnknown)return rayleighInletExperiment(d,models,raw);
  if(rayleighForwardMode(x.rayleighInput))return rayleighKnownOutletExperiment(d,models,x.rayleighInput);
  assert(['Heat transfer','Heat transfer + Inlet Mach','Inlet Mach + outlet stagnation temperature'].includes(x.rayleighInput??'Heat transfer'),'Select a supported Rayleigh single-duct input formulation.');
 }else{
  if(inletUnknown)return fannoUnknownInletExperiment(d,models,raw);
  if(raw.fannoInput==='Outlet Mach')return fannoKnownOutletExperiment(d,models,raw);
  assert((x.fannoInput??'Friction length')==='Friction length','Select a supported Fanno single-duct input formulation.');
 }
 const input=kind==='rayleigh'?x.q*1000:x.lambda;
 assert(Number.isFinite(input),'Heat transfer or friction length is not available.');
 assert(branch||Math.abs(input)<EPS,'A sonic inlet requires a defined branch.');
 const f1=fn(s1.M),cp=d.gas.cp;
 const target=frac=>kind==='rayleigh'?(s1.T0+frac*input/cp)/(s1.T0/f1.T0):f1.F-frac*input;
 const at=frac=>{
  if(frac===0||input===0)return s1.M;
  return inverseDuct(kind,target(frac),branch,models);
 };
 const M=at(1),f2=fn(M),s2=p.state(M,s1.T*f2.T/f1.T,s1.p*f2.p/f1.p,gamma,d.gas.R);
 const key=kind==='rayleigh'?'T0':'F',residual=Math.abs(f2[key]-target(1));
 const correct=kind==='fanno'||input>=0?Math.abs(M-1)<=Math.abs(s1.M-1)+EPS:Math.abs(M-1)>=Math.abs(s1.M-1)-EPS;
 const points=r.longitudinal??p.linspace(0,1,121).map(x=>({x}));
 const sonic=M===1,identity=input===0;
 return {title:'Inverse prediction · single duct',task:'Inverse',modelKey:kind==='rayleigh'?'Rayleigh inverse':'Fanno inverse',
  prediction:correct?{...ductField(d,kind,s1,s2,at,fn,d.gas.R),extraRows:kind==='fanno'?[{label:'Reconstructed friction parameter fᴅL/D',ai:f1.F-f2.F,unit:''}]:[]}: {kind:'unavailable',stations:[{name:'Inlet',state:s1},{name:'Outlet',state:s2}],note:'The predicted outlet moves in the wrong physical direction. No field is reported.'},
  inputs:[val('Inlet Mach M₁',s1.M,s1.M),val(kind==='rayleigh'?'Target T₀₂/T₀*':'Remaining fᴅL*/D',target(1),target(1))],
  ...tableRows(d,({result:r})=>{
   return pairStates(r.s2,s2);
  }),residuals:[{label:kind==='rayleigh'?'Stagnation-temperature ratio closure':'Friction parameter closure',value:residual}],
  chart:pairedCurve(d,'Axial Mach distribution','Position x/L','Mach number M',()=>points.map(z=>[z.x,z.state.M]),()=>points.map(z=>[z.x,at(z.x)])),
  warning:!correct?'The predicted outlet moves in the wrong physical direction. Prefer the analytical result.':(!sonic&&Math.abs(M-1)<.02?'Near sonic limit: inverse predictions are sensitive and training samples exclude the immediate sonic neighborhood.':''),
  note:(sonic?'The exact sonic endpoint M = 1 is imposed. ':identity?'The zero-change boundary is exact. ':'The branch-specific network predicts Mach. ')+
   'Other outlet properties are reconstructed from the classical ratios; the displayed closure residual measures the remaining input mismatch.',
  bounds:'0.2 ≤ M ≤ 5; branch: '+(branch?fmtBranch(branch):'Sonic')+'; γ = 1.4.'};
}
function obliqueExperiment(d,models,raw=d.inputs){
 const x=neuralInlet(d.id,raw,raw.M1),r=d.result;
 assert(d.id==='oblique'||raw.wallShape==='Compression ramp'&&(!r||r.simpleCorner&&r.cornerKind==='oblique'),'Only the planar compression ramp is covered by the published oblique-shock networks.');
 const M=x.M1,theta=p.rad(raw.theta),lim=p.shockLimit(M,G),tau=theta/lim.theta;
 const mode=raw.compressionCornerInput??compressionModes.turn;
 assert(Number.isFinite(M)&&M>1,'Inlet Mach must exceed one.');
 if(mode!==compressionModes.turn){
  assert(between(M,1.2,8),'The direct network requires 1.2 ≤ M₁ ≤ 8.');
  const waveAt=b=>forwardOblique(M,b,models);
  const machAt=b=>p.normalShock(Math.max(1,M*Math.sin(b)),G).M2/Math.sin(b-waveAt(b));
  let b,known;
  if(mode===compressionModes.wave){b=p.rad(raw.compressionWaveAngle);known=val('Specified wave angle β',raw.compressionWaveAngle,raw.compressionWaveAngle,'°');}
  else if(mode===compressionModes.pressure){
   const P=raw.compressionPressureRatio;
   assert(between(P,1,p.normalShock(M,G).p),'Specified pressure ratio is outside the compression-shock domain.');
   b=Math.asin(Math.min(1,Math.sqrt(1+(G+1)/(2*G)*(P-1))/M));known=val('Specified pressure ratio p₂/p₁',P,P);
  }else{
   const target=raw.compressionDownstreamMach;
   b=learnedRoot(machAt,target,lim.mu,Math.PI/2,'The learned downstream Mach relation');known=val('Specified downstream Mach M₂',target,target);
  }
  assert(b>=lim.mu-EPS&&b<=Math.PI/2+EPS,'Wave angle lies outside the attached shock interval.');
  const th=waveAt(b),n=p.normalShock(Math.max(1,M*Math.sin(b)),G),M2=machAt(b),bs=p.linspace(lim.mu,Math.PI/2,160);
  assert(th>=0&&th<b,'The direct network gives an inadmissible flow turn.');
  return {title:'Oblique shock · direct learned manifold',task:mode===compressionModes.downstream?'Numerical inversion of forward network':'Forward',
   prediction:cornerPrediction(M,x.T1,x.p1*1000,b,th,n,M2,d.gas.R,x.wallSide==='Gas below wall'),
   modelKey:'Oblique forward',inputs:[val('Upstream Mach M₁',M,M),known],
   ...tableRows(d,({result:r})=>{
   return [val('Flow-turn angle θ',r?p.deg(r.effectiveTurn!==undefined?p.rad(r.effectiveTurn):r.theta):null,p.deg(th),'°'),val('Wave angle β',r?p.deg(r.beta):null,p.deg(b),'°'),
    val('Downstream Mach M₂',r?.M2??null,M2),val('Static-pressure ratio p₂/p₁',r?.p??null,n.p),val('Static-temperature ratio T₂/T₁',r?.T??null,n.T),val('Total-pressure recovery p₀₂/p₀₁',r?.p0??null,n.p0)];
  }),
   residuals:[{label:'Shock deflection closure',value:Math.abs(p.deg(p.turnAngle(M,b,G)-th)),unit:'°'},
    ...(mode===compressionModes.downstream?[{label:'Specified downstream Mach closure',value:Math.abs(M2-raw.compressionDownstreamMach)}]:[])],
   chart:pairedCurve(d,'Direct shock manifold · at fixed inlet Mach','Wave angle β (°)','Flow deflection θ (°)',()=>bs.map(b=>[p.deg(b),p.deg(p.turnAngle(M,b,G))]),()=>bs.map(b=>[p.deg(b),p.deg(waveAt(b))])),
   note:(mode===compressionModes.downstream?'The wave angle is found by numerical inversion of the learned deflection relation and the normal-shock jump for the specified downstream Mach. ':
    'The direct network predicts the flow-turn angle from the supplied wave angle (or wave angle reconstructed from the given pressure ratio). ')+
    'Remaining ratios are reconstructed from the normal-shock relation. The exact deflection closure reports model error.',
   bounds:'1.2 ≤ M₁ ≤ 8; attached planar shock; Mach-wave and normal-shock endpoints imposed; γ = 1.4.'};
 }
 const beta=inverseOblique(M,tau,models);
 const i=x.branch==='strong'?1:0,b=beta[i],n=p.normalShock(Math.max(1,M*Math.sin(b)),G);
 const predTheta=p.turnAngle(M,b,G),M2=n.M2/Math.sin(b-theta);
 const ordered=beta[0]<beta[1]&&beta[0]<=lim.beta+EPS&&beta[1]>=lim.beta-EPS;
 const bs=p.linspace(lim.mu,Math.PI/2,160);
 return {title:'Oblique shock · weak and strong branches',task:'Inverse',modelKey:'Oblique inverse',
  prediction:ordered?cornerPrediction(M,x.T1,x.p1*1000,b,theta,n,M2,d.gas.R,x.wallSide==='Gas below wall'):{kind:'unavailable',note:'Predicted shock branches are not ordered correctly. No neural field is reported.'},
  inputs:[val('Upstream Mach M₁',M,M),val('Normalized turn θ/θmax',tau,tau)],
  ...tableRows(d,({result:r})=>{const exact=r?['weak','strong'].map(b=>p.obliqueShock(M,theta,G,b).beta):null;
   return [val('Weak shock angle β',exact?p.deg(exact[0]):null,p.deg(beta[0]),'°'),val('Strong shock angle β',exact?p.deg(exact[1]):null,p.deg(beta[1]),'°'),
   val('Downstream Mach (selected branch)',r?.M2??null,M2),val('Static-pressure ratio p₂/p₁',r?.p??null,n.p),val('Static-temperature ratio T₂/T₁',r?.T??null,n.T),val('Total-pressure recovery p₀₂/p₀₁',r?.p0??null,n.p0)];
  }),
  residuals:[{label:'Selected shock deflection closure',value:Math.abs(p.deg(predTheta-theta)),unit:'°'}],
  chart:pairedCurve(d,'Direct shock manifold · at fixed inlet Mach','Wave angle β (°)','Flow deflection θ (°)',()=>bs.map(b=>[p.deg(b),p.deg(p.turnAngle(M,b,G))]),()=>bs.map(b=>[p.deg(b),p.deg(forwardOblique(M,b,models))])),
  warning:ordered?'':'Predicted branches do not lie on their expected sides of the detachment maximum. Use the analytical reference.',
  note:'Two bounded angles come from the inverse network. Downstream ratios use normal-shock relations at the predicted angle. The plotted direct manifold is a separately trained network; the deflection residual reports inverse closure.',
  bounds:'1.25 ≤ M₁ ≤ 8; 0.02 ≤ θ/θmax ≤ 0.96; γ = 1.4.'};
}
// Standalone, independently trained (not the published oblique network).
const NUINT=(Math.sqrt(6)-1)*Math.PI/2,NUMAX=p.prandtlMeyer(50,G),EMAX=(NUMAX/NUINT)**(2/3);
export function inverseExpansion(nu,models){
 assert(between(nu,0,NUMAX),'Prandtl–Meyer network requires 1 ≤ M ≤ 50. Use Analytical outside the trained range.');
 if(nu<=0)return 1;if(nu>=NUMAX)return 50;
 const t=(nu/NUINT)**(2/3),edge=Math.log(50*(1-EMAX)),z=mlp(models['expansion-inverse'],[t])[0];
 return Math.exp(t/EMAX*edge+t*(1-t/EMAX)*z)/(1-t);
}
// The learned inverse is monotone; invert that model itself for known Mach.
export function neuralExpansionNu(M,models){
 assert(between(M,1,50),'Prandtl–Meyer network requires 1 ≤ M ≤ 50. Use Analytical outside the trained range.');
 if(M<=1)return 0;if(M>=50)return NUMAX;
 let lo=0,hi=NUMAX;
 for(let i=0;i<54;i++){const mid=(lo+hi)/2;if(inverseExpansion(mid,models)<M)lo=mid;else hi=mid;}
 return (lo+hi)/2;
}
function expansionExperiment(d,models,raw){
 const r=d.result,mode=raw.expansionCornerInput??expansionModes.angle,R=d.gas.R;
 const turn=p.rad(raw.theta),unknownInlet=mode===expansionModes.upstream,knownTurn=[expansionModes.angle,expansionModes.upstream].includes(mode);
 let M1=raw.M1,M2,nu1,nu2;
 if(unknownInlet){
  M2=raw.expansionOutletMach;nu2=neuralExpansionNu(M2,models);
  assert(Number.isFinite(turn)&&turn>=0&&turn<=p.prandtlMeyer(M2,G)+EPS,'Invalid expansion turn for the specified outlet Mach.');
  nu1=Math.max(0,nu2-turn);M1=turn===0?M2:inverseExpansion(nu1,models);
 }else{
  nu1=neuralExpansionNu(M1,models);
  if(mode===expansionModes.angle){
   assert(Number.isFinite(turn)&&turn>=0&&p.prandtlMeyer(M1,G)+turn<=NUMAX+EPS,'The requested outlet Mach exceeds the trained limit of 50. Use Analytical.');
   nu2=Math.min(NUMAX,nu1+turn);M2=turn===0?M1:inverseExpansion(nu2,models);
  }else{
   // The requested pressure ratio fixes Mach algebraically, then the learned
   // angular coordinate is inferred by inverting the trained Mach network.
   if(mode===expansionModes.pressure)M2=p.expansionFromPressureRatio(M1,raw.expansionPressureRatio,G).M2;
   else {assert(mode===expansionModes.downstream,'Choose a supported expansion input mode.');M2=raw.expansionOutletMach;}
   assert(M2>=M1,'An expansion requires M₂ ≥ M₁.');
   nu2=neuralExpansionNu(M2,models);
  }
 }
 const theta=knownTurn?turn:nu2-nu1;
 assert(M1>=1&&M1<=20+EPS&&M2>=M1&&M2<=50+EPS,'The predicted Mach values are outside the trained expansion domain.');
 const x=neuralInlet(d.id,raw,M1),a=p.state(M1,x.T1,x.p1*1000,G,R);
 const atMach=m=>{const t=p.isentropic(M1,G).T0T/p.isentropic(m,G).T0T;return p.state(m,a.T*t,a.p*t**(G/(G-1)),G,R);};
 const b=atMach(M2);
 const atFraction=f=>{if(f<=0)return a;if(f>=1)return b;return atMach(inverseExpansion(nu1+(nu2-nu1)*f,models));};
 const samples=p.linspace(0,1,97).map(x=>({x,omega:x*theta,state:atFraction(x)}));
 const ra=r?.regions?.[1],rb=r?.regions?.[2],refTurn=r?p.rad(r.effectiveTurn):null;
 const inputRows=[val(unknownInlet?'Specified outlet Mach M₂':'Specified inlet Mach M₁',unknownInlet?M2:M1,unknownInlet?M2:M1),
  knownTurn?val('Specified turn angle θ',raw.theta,raw.theta,'°'):mode===expansionModes.pressure?val('Specified pressure ratio p₂/p₁',raw.expansionPressureRatio,raw.expansionPressureRatio):val('Specified downstream Mach M₂',M2,M2)];
 if(knownTurn)inputRows.push(val(unknownInlet?'Target Prandtl–Meyer angle ν₁':'Target Prandtl–Meyer angle ν₂',p.deg(unknownInlet?nu1:nu2),p.deg(unknownInlet?nu1:nu2),'°'));
 const sign=raw.wallSide==='Gas below wall'?-1:1;
 const table=tableRows(d,({result:r})=>{
  const ra=r?.regions?.[1],rb=r?.regions?.[2];
 const ratios=[val('Static-pressure ratio p₂/p₁',r?.p??null,b.p/a.p),val('Static-temperature ratio T₂/T₁',r?.T??null,b.T/a.T),val('Density ratio ρ₂/ρ₁',r?.rho??null,b.rho/a.rho),val('Speed ratio u₂/u₁',r?rb.u/ra.u:null,b.u/a.u),val('Total-pressure ratio p₀₂/p₀₁',1,b.p0/a.p0)];
 return [val('Flow-turn magnitude θ',r?.effectiveTurn??null,p.deg(theta),'°'),val('Inlet Mach M₁',ra?.M??null,a.M),val('Downstream Mach M₂',rb?.M??null,b.M),
  val('Leading ray · to inlet direction',r?sign*r.mu1:null,sign*p.deg(Math.asin(1/M1)),'°'),
  val('Trailing ray · to inlet direction',r?sign*(r.mu2-r.effectiveTurn):null,sign*p.deg(Math.asin(1/M2)-theta),'°'),
  ...ratios,...pairStates(rb,b).filter(z=>z.label!=='Mach number').map(z=>({...z,label:'Outlet '+z.label.toLowerCase()}))];
 });
 const refSamples=r&&d.charts?p.linspace(0,1,97).map(x=>{const e=p.expansion(ra.M,refTurn*x,G);return {x,omega:x*refTurn,state:p.state(e.M2,ra.T*e.T,ra.p*e.p,G,R)};}):[];
 const prediction={kind:'expansion',theta,mirror:raw.wallSide==='Gas below wall',stations:[{name:'1',state:a},{name:'2',state:b}],samples,atFraction,
  note:'Centered fan reconstructed from the trained Prandtl–Meyer inverse and isentropic ratios.'};
 const closure=Math.abs(p.deg(p.prandtlMeyer(M2,G)-p.prandtlMeyer(M1,G)-theta));
 return {title:'Centered Prandtl–Meyer expansion',task:knownTurn?'Inverse':'Numerical inversion of neural model',modelKey:'Expansion inverse',
  prediction,inputs:inputRows,...table,residuals:[{label:'Prandtl–Meyer turn closure',value:closure,unit:'°'}],
  chart:pairedCurve(d,'Flow direction vs static pressure ratio','p₂/p₁','Flow direction θ (°)',()=>refSamples.map(z=>[z.state.p/ra.p,-p.deg(z.omega)]),()=>samples.map(z=>[z.state.p/a.p,-p.deg(z.omega)])),
  refSamples,note:knownTurn?'The trained inverse predicts the unknown Mach; isentropic relations reconstruct the other properties.':'Both Mach numbers are specified or algebraically determined from the pressure ratio; the turn is inferred by inverting the trained Mach relation.',
  bounds:'1 ≤ M₁, M₂ ≤ 50 (laboratory inlet limit 20); γ = 1.4; single centered expansion.'};
}
function nozzleExperiment(d,models,raw=d.inputs){
 const r=d.result;
 assert(!r||r.nozzleType==='cd'&&r.regime==='Internal normal shock',
  'Select a converging–diverging laboratory nozzle, specified back pressure, and an internal normal shock. Other regimes and design cases remain analytical.');
 const input=neuralNozzleInputs(raw),{Ae,known,p0,T0,minArea}=input;
 let pb,S;
 if(known){
  S=raw.nozzleShockAreaRatio;
  assert(between(Ae,1.5,5)&&between((S-1)/(Ae-1),.025,.975),'The specified shock section is outside the trained interior band.');
  const lo=nozzleAt(Ae,1+.975*(Ae-1)).pb,hi=nozzleAt(Ae,1+.025*(Ae-1)).pb;
  pb=learnedRoot(q=>inverseNozzle(Ae,q,models),S,lo,hi,'The learned back-pressure ratio');
 }else{pb=input.pb;S=inverseNozzle(Ae,pb,models);}
 const a=p.nozzle({nozzleType:'cd',areaRatio:Ae,shockAreaRatio:S,p0,T0,minArea,gamma:G,R:d.gas.R});
 const sections=known&&d.charts?p.linspace(1+.025*(Ae-1),1+.975*(Ae-1),160):[];
 const manifold=sections.map(s=>[s,nozzleAt(Ae,s).pb]);
 return {title:known?'C–D nozzle · back pressure from known shock section':'C–D nozzle · internal shock localization',task:known?'Numerical inversion of neural model':'Inverse',modelKey:'Nozzle inverse',
  prediction:nozzlePrediction(a,d.gas.R),
  inputs:[val('Exit-to-throat area Aₑ/Aₜ',Ae,Ae),known?val('Specified shock section Aₛ/Aₜ',S,S):val('Back-pressure ratio pᵦ/p₀',pb,pb)],
  ...tableRows(d,({result:r})=>{
   return [...(known?[val('Back-pressure ratio pᵦ/p₀',r?.backRatio??null,pb),val('Back pressure',r?r.backPressure/1000:null,pb*p0/1000,'kPa')]:[]),val('Shock section Aₛ/Aₜ',r?.AsAt??null,S),val('Shock position xₛ/L',r?.shockX??null,a.shockX),val('Exit Mach',r?.Me??null,a.Me),val('Total-pressure recovery p₀₂/p₀₁',r?.p02p01??null,a.p02p01),val('Exit static pressure',r?r.exitPressure/1000:null,a.exitPressure/1000,'kPa')];
  }),
  residuals:[...(known?[{label:'Specified shock-section closure',value:Math.abs(inverseNozzle(Ae,pb,models)-S)}]:[]),{label:'Back-pressure ratio closure',value:Math.abs(a.backRatio-pb)}],
  chart:known?pairedCurve(d,'Internal-shock pressure manifold','Shock section Aₛ/Aₜ','Back-pressure ratio pᵦ/p₀',()=>manifold,()=>manifold.map(([,q])=>[inverseNozzle(Ae,q,models),q])):pairedCurve(d,'Axial pressure profile','Position x/L','Static pressure p/p₀',()=>r.points.map(z=>[z.x,z.p]),()=>a.points.map(z=>[z.x,z.p])),
  note:(known?'The specified shock section is inverted numerically through the learned pressure-to-section relation to predict back pressure. ':'Only the shock section is learned. ')+'The idealized quasi-one-dimensional laboratory relations reconstruct the profiles. The pressure closure reports the model mismatch.',
  bounds:'1.5 ≤ Aₑ/Aₜ ≤ 5; trained shock section lies between 2.5% and 97.5% of the area interval; γ = 1.4.'};
}
function tubeExperiment(d,models,raw=d.inputs){
 const x=neuralTubeInputs(raw),r=d.result,ref=r?.incident??r,driver=r?.driverGas??d.gas;
 assert(x.unsteadyExperiment==='Shock tube'&&x.tubeSolutionMethod!=='Linearized'&&(!ref||ref.p2p1>1),'Only the nonlinear initial shock-tube Riemann problem is supported.');
 assert(Math.abs(driver.gamma-G)<EPS&&Math.abs(driver.R-d.gas.R)<EPS,
  'The benchmark assumes equal gas properties (γ = 1.4, same R).');
 const R=d.gas.R,a1=Math.sqrt(G*R*x.T1),a4=Math.sqrt(G*R*x.T4),tr=x.T4/x.T1,V=raw.tubeInitialVelocity??0;
 const mode=raw.tubeInput??'Chamber pressures',inverse=!['Chamber pressures','Initial pressure ratio p₄/p₁'].includes(mode);
 let target,pr;
 if(inverse){
  if(mode==='Shock pressure ratio p₂/p₁')target=raw.shockRatio;
  else if(mode==='Incident shock speed'){const Ms=(raw.tubeShockSpeed-V)/a1;assert(Ms>1,'The shock-relative Mach must exceed one.');target=1+2*G/(G+1)*(Ms*Ms-1);}
  else if(mode==='Induced gas speed'){const q=(G+1)*(raw.inducedSpeed-V)/(4*a1),Ms=q+Math.hypot(1,q);target=1+2*G/(G+1)*(Ms*Ms-1);}
  else throw Error('Select a supported shock-tube input mode.');
  pr=learnedRoot(q=>inverseTube(q,tr,models),target,1.5,300,'The required initial chamber-pressure ratio');
 }else pr=mode==='Initial pressure ratio p₄/p₁'?raw.driverRatio:x.p4/x.p1;
 const P=inverseTube(pr,tr,models),Ms=Math.sqrt(1+(G+1)/(2*G)*(P-1)),n=p.normalShock(Ms,G);
 const pressure=x.p1*1000*P,T2=x.T1*n.T,T3=x.T4*(P/pr)**((G-1)/G),u2=Ms*a1*(1-1/n.rho)+V,u3=2*a4/(G-1)*(1-(P/pr)**((G-1)/(2*G)))+V;
 const ai={p:pressure,p2p1:P,Ms,shockSpeed:Ms*a1+V,u:u2,T2,T3,rho2:pressure/(R*T2),rho3:pressure/(R*T3),a1,a4,head:V-a4,tail:u3-Math.sqrt(G*R*T3),contact:u2,initialVelocity:V};
 const aiInputs={...x,p4:pr*x.p1};
 const sample=(state,kind)=>{
  const read=tubeSimilarityProfile(state===ai?aiInputs:d.refInputs,state,driver),left=Math.min(ref?.head??ai.head,ai.head)-.12*a4,right=Math.max(ref?.shockSpeed??ai.shockSpeed,ai.shockSpeed)+.12*a1;
  const xs=[...p.linspace(left,right,180),...['head','tail','contact','shockSpeed'].flatMap(k=>[state[k]-1e-6,state[k]+1e-6])].sort((a,b)=>a-b);
  return xs.map(q=>[q,kind==='temperature'?read(q).T:read(q).p/(1000*x.p1)]);
 };
 return {title:'Shock tube · initial waves only',task:'Inverse',modelKey:'Shock tube implicit',
  prediction:tubePrediction(ai,aiInputs,u3,R),
  inputs:[inverse?val('Specified incident shock pressure ratio p₂/p₁',target,target):val('Initial pressure ratio p₄/p₁',pr,pr),val('Temperature ratio T₄/T₁',tr,tr)],
  ...tableRows(d,({result:r,refInputs})=>{const ref=r?.incident??r;
   return [...(inverse?[val('Required initial pressure ratio p₄/p₁',r?refInputs.p4/refInputs.p1:null,pr),val('Required driver pressure p₄',r?refInputs.p4:null,aiInputs.p4,'kPa')]:[]),val('Incident shock pressure ratio p₂/p₁',ref?.p2p1??null,P),val('Incident shock Mach',ref?.Ms??null,Ms),val('Shock speed',ref?.shockSpeed??null,ai.shockSpeed,'m/s'),val('Gas speed behind incident shock',ref?.u??null,u2,'m/s'),val('Gas speed behind expansion',ref?.u??null,u3,'m/s'),val('Post-shock temperature T₂',ref?.T2??null,T2,'K'),val('Expanded-driver temperature T₃',ref?.T3??null,T3,'K'),val('Contact pressure',ref?ref.p/1000:null,pressure/1000,'kPa')];
  }),
  residuals:[...(inverse?[{label:'Specified shock pressure-ratio closure',value:Math.abs(P-target)}]:[]),{label:'Contact velocity mismatch',value:Math.abs(u2-u3),unit:'m/s'}],
  chart:pairedCurve(d,'Initial pressure similarity profile · before reflections','Similarity coordinate x/t (m/s)','Static pressure p/p₁',()=>sample(ref,'pressure'),()=>sample(ai,'pressure')),
  note:(inverse?'The prescribed shock strength determines the target pressure ratio. The required driver pressure is found by numerically inverting the learned shock-tube relation, independently of the analytical driver pressure. ':'The pressure ratio is learned. ')+
   'Initial wave states and trajectories are reconstructed analytically. A common initial velocity is a Galilean translation of the stationary-gas prediction. Contact compatibility is reported; no reflected or piston waves are predicted by AI.',
  bounds:'1.5 ≤ p₄/p₁ ≤ 300; 0.5 ≤ T₄/T₁ ≤ 2; equal gas properties, γ = 1.4; common initial velocity.'};
}
function buildDuctExperiment(id,raw,models,{task='inverse',property='p',reference,profile=true,charts=false}={}){
 const d=ductNeuralContext(id,raw,{reference,profile,charts});
 const exp=ductExperiment(d,models,task,property,raw);
 assert(exp.rows.every(row=>Number.isFinite(row.ai)),'Nonfinite surrogate output; use the reference solver.');
 return {...exp,metrics:models.manifest?.metrics?.[exp.modelKey]};
}
function buildExperiment(id,raw,models,{task='inverse',property='p',reference,profile=true,charts=true}={}){
 assert(aiLabs.includes(id),'Choose a supported neural experiment.');
 assert(Math.abs((raw.gamma??G)-G)<EPS&&Math.abs((raw.R??287)-287)<EPS,'The neural models use constant γ = 1.4 and R = 287.');
 if(independentDuctLabs.includes(id))return buildDuctExperiment(id,raw,models,{task,property,reference,profile,charts});
 const d={id,inputs:raw,gas:{gamma:G,R:287,cp:1004.5},result:reference?.result,refInputs:reference?.inputs,hasReference:!!reference,charts};
 let exp;
 if(id==='cone')exp=coneNeuralExperiment({...d,inputs:neuralInlet(id,raw,raw.M)},models,mlp);
 else if(id==='heat-friction')exp=heatedNeuralExperiment(d,models,mlp);
 else if(id==='wall'&&raw.wallShape==='Expansion corner')exp=expansionExperiment(d,models,raw);
 else if(['wall','oblique'].includes(id))exp=obliqueExperiment(d,models,raw);
 else if(id==='nozzle')exp=nozzleExperiment(d,models,raw);
 else exp=tubeExperiment(d,models,raw);
 assert(exp.rows.every(row=>Number.isFinite(row.ai)&&(!reference||Number.isFinite(row.exact))),'Nonfinite surrogate output; use the reference solver.');
 return {...exp,metrics:exp.metrics??(exp.modelKey==='Expansion inverse'?models['expansion-inverse']?.metrics:models.manifest?.metrics?.[exp.modelKey])};
}
export function independentDuctExperiment(id,raw,models,options){
 const {formatRows,...exp}=buildDuctExperiment(id,raw,models,options);
 return exp;
}
export function independentExperiment(id,raw,models,options){
 const {formatRows,...exp}=buildExperiment(id,raw,models,options);
 return exp;
}
// Browser comparison has no paired charts. Keep all neural data, including
// the field and residuals, from the standalone run. Join only exact values.
export function compareExperiment(id,raw,models,reference,{task='inverse',property='p'}={}){
 const {formatRows,...exp}=buildExperiment(id,raw,models,{task,property,charts:false});
 assert(reference?.id===id&&reference.result,'Missing matching reference solution.');
 const r=reference.result;
 if(independentDuctLabs.includes(id)){
  assert(!r.ductSystem&&!r.inletAdjustment&&(task==='forward'||r.s2),'No accepted steady duct outlet for these inputs.');
 }
 if(id==='nozzle')assert(r.nozzleType==='cd'&&r.regime==='Internal normal shock','Reference has no internal normal shock.');
 if(id==='wall'&&raw.wallShape==='Compression ramp')assert(r.simpleCorner&&r.cornerKind==='oblique','Expected a planar compression ramp.');
 if(id==='tube')assert((r.incident??r).p2p1>1,'Expected an incident shock.');
 const paired=formatRows({result:r,refInputs:reference.inputs,hasReference:true});
 assert(paired.length===exp.rows.length,'Reference table size mismatch.');
 const rows=exp.rows.map((row,i)=>{
  const other=paired[i];
  assert(row.label===other.label&&row.unit===other.unit&&Number.isFinite(other.exact),'Invalid reference value for '+row.label);
  return {...row,exact:other.exact};
 });
 return {...exp,rows};
}
export function aiExperiment(d,models,{task='inverse',property='p',rawInputs,charts=true}={}){
 assert(d&&aiLabs.includes(d.id),'Choose a supported analytical experiment.');
 assert(Math.abs(d.gas.gamma-G)<EPS,'The published benchmark uses constant γ = 1.4. Other gases remain available via the analytical solver.');
 const raw=rawInputs??{...d.inputs,velocityInput:'Mach number',temperatureInput:'Static temperature',inletPressureType:'Static pressure',frictionInput:'Dimensionless'};
 // Preserve legacy calls with resolved wave angles. The browser always
 // supplies the original case inputs, including known-data selection.
 if(rawInputs&&!charts)return compareExperiment(d.id,raw,models,d,{task,property});
 return independentExperiment(d.id,raw,models,{task,property,reference:d,charts});
}
