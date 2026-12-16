// Reproducible full-model comparisons for the remaining neural laboratories.
// Native fields use their physical adaptive or fixed grid; no plotting/UI
// work or precomputed case is passed to either computation.
import * as p from './physics.js';
import {cone} from './cone.js';
import {compressionFromInputs,compressionModes} from './compression-input.js';
import {expansionFromInputs} from './expansion-input.js';
import {solveTube} from './tube-input.js';
import {solveHeatedFrictionDuct} from './heated-friction-duct.js?v=20261217-neural-independent';
import {neuralInlet,neuralNozzleInputs,neuralTubeInputs} from './neural-inputs.js?v=20261217-neural-independent';
import {independentExperiment} from './ai-surrogates.js?v=20261217-neural-independent';
import {cornerPrediction,tubePrediction,nozzlePrediction} from './ai-prediction.js?v=20261215-ai-shared-graphics';
import {aiNozzleTrainedBand} from './ai-inputs.js?v=20261217-neural-independent';
const G=1.4,R=287,CP=G*R/(G-1);
const require=(ok,msg)=>{if(!ok)throw Error(msg);};
const state=(M,T,P)=>p.state(M,T,P,G,R);
const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
const seedDefault=20261216;
export function flowBatchKind(id,x={}){
 return id==='wall'||id==='oblique'?(x.wallShape==='Expansion corner'?'expansion':'compression'):id;
}
export const flowBatchNames={compression:'Planar compression',expansion:'Centered expansion','heat-friction':'Heat and friction',tube:'Initial shock tube',nozzle:'Internal-shock nozzle',cone:'Axisymmetric cone'};
export const flowBatchNotes={
 compression:'Both shock branches · varied inlet Mach and prescribed turn within the attached training band · two uniform states.',
 expansion:'Varied inlet Mach and prescribed turn · 97 matching fan fractions.',
 'heat-friction':'Both continuous Mach branches and both heating laws · moderate heat and friction · full axial profiles.',
 tube:'Varied chamber pressure and temperature ratios · initial waves only · region 2 and wave properties.',
 nozzle:'Varied area and back-pressure ratios inside the trained internal-shock band · complete quasi-1D profiles.',
 cone:'Varied freestream Mach and cone half-angle · weak attached axisymmetric field · adaptive numerical integration (can take minutes).'
};
const labels={M:'Mach number',p:'Static pressure (Pa)',T:'Static temperature (K)',rho:'Density (kg/m³)',u:'Flow speed (m/s)',p0:'Stagnation pressure (Pa)',T0:'Stagnation temperature (K)',beta:'Shock angle (deg)',theta:'Flow turn (deg)',shockSpeed:'Incident wave speed (m/s)',pressureRatio:'Incident pressure ratio',driverTemperature:'Expanded driver temperature (K)',shockSection:'Shock section area ratio',recovery:'Stagnation pressure recovery',heat:'Net heat transfer (kJ/kg)'};
const stateKeys=['M','p','T','rho','u','p0','T0'];
const atState=(s,extra={})=>({...Object.fromEntries(stateKeys.map(k=>[k,s[k]])),...extra});
function pack(kind,pr,raw,extra={}){
 require(pr?.kind!=='unavailable'&&pr?.stations?.length,'No admissible neural/reference field.');
 const a=pr.stations[0].state,b=pr.stations.at(-1).state;
 let metrics,closure,closureLabel;
 if(kind==='compression'){
  metrics=atState(b,{beta:p.deg(pr.beta),theta:p.deg(pr.theta)});
  closure=Math.abs(p.deg(p.turnAngle(a.M,pr.beta,G)-pr.theta));closureLabel='Shock-turn closure (deg)';
 }else if(kind==='expansion'){
  metrics=atState(b,{theta:p.deg(pr.theta)});
  closure=Math.abs(p.deg(p.prandtlMeyer(b.M,G)-p.prandtlMeyer(a.M,G)-pr.theta));closureLabel='Prandtl–Meyer closure (deg)';
 }else if(kind==='heat-friction'){
  metrics=atState(b,{heat:pr.heatAdded});
  const points=pr.samples,lambda=pr.frictionLength,flux=s=>s.p+s.rho*s.u*s.u,dyn=s=>s.rho*s.u*s.u;
  let drag=0,error=0;
  for(let i=1;i<points.length;i++){
   const [v,w]=[points[i-1],points[i]];
   drag+=lambda/4*(dyn(v.state)+dyn(w.state))*(w.x-v.x);
   error=Math.max(error,Math.abs(flux(w.state)-flux(a)+drag)/flux(a));
  }
  closure=error;closureLabel='Maximum relative momentum closure (native grid)';
 }else if(kind==='tube'){
  const [s1,s2,s3]=pr.stations.map(z=>z.state);
  metrics=atState(s2,{shockSpeed:pr.waves.at(-1).x,pressureRatio:s2.p/s1.p,driverTemperature:s3.T});
  closure=Math.abs(s2.u-s3.u);closureLabel='Contact velocity mismatch (m/s)';
 }else if(kind==='nozzle'){
  metrics=atState(b,{shockSection:pr.nozzle.AsAt,recovery:pr.nozzle.p02p01});
  const ni=neuralNozzleInputs(raw);
  closure=ni.known?Math.abs(pr.nozzle.AsAt-raw.nozzleShockAreaRatio):Math.abs(pr.nozzle.backRatio-ni.pb);
  closureLabel=ni.known?'Specified shock-section closure':'Absolute back-pressure ratio closure';
 }else{
  metrics=atState(b,{beta:p.deg(pr.scene.beta)});
  const post=pr.stations[1].state,be=pr.scene.beta,turn=p.turnAngle(a.M,be,G);
  // Both profiles impose shock jump conditions; report a common normalized
  // normal mass-flux residual, not a false comparison of discretized ODE norms.
  const f1=a.rho*a.u*Math.sin(be),f2=post.rho*post.u*Math.sin(be-turn);
  closure=Math.abs(f1-f2)/Math.max(1e-12,Math.abs(f1));closureLabel='Relative mass flux across shock';
 }
 require(Object.values(metrics).every(Number.isFinite)&&Number.isFinite(closure),'Nonfinite computed quantities.');
 return {metrics,closure,closureLabel,field:pr,...extra};
}
export function referenceFlow(id,raw){
 const kind=flowBatchKind(id,raw);let pr;
 if(kind==='compression'){
  const x=neuralInlet(id,raw,raw.M1),r=compressionFromInputs(x,G);
  // Inverse network returns both shock angles; calculate both reference roots
  // too, rather than giving the classical path a smaller requested task.
  if((raw.compressionCornerInput??compressionModes.turn)===compressionModes.turn){
   const other=p.obliqueShock(x.M1,p.rad(x.theta),G,x.branch==='strong'?'weak':'strong');
   require(Number.isFinite(other.beta),'No second attached branch.');
  }
  pr=cornerPrediction(x.M1,x.T1,x.p1*1000,r.beta,r.theta,r,r.M2,R,false);
 }else if(kind==='expansion'){
  const {M1,result:r}=expansionFromInputs(raw,G),theta=r.nu2-r.nu1,x=neuralInlet(id,raw,M1);
  const a=state(M1,x.T1,x.p1*1000),b=state(r.M2,a.T*r.T,a.p*r.p);
  const samples=p.linspace(0,1,97).map(f=>{if(f===0)return {x:f,state:a};if(f===1)return {x:f,state:b};
   const q=p.expansion(M1,theta*f,G);return {x:f,state:state(q.M2,a.T*q.T,a.p*q.p)};});
  pr={kind:'expansion',theta,stations:[{state:a},{state:b}],samples};
 }else if(kind==='heat-friction'){
  const {result:r}=solveHeatedFrictionDuct(id,raw,{computeOnly:true});
  require(r.status==='ok'&&r.s2,'Numerical duct does not reach a continuous outlet.');
  pr={kind:'duct',stations:r.stations,samples:r.longitudinal,heatAdded:r.heatAdded,frictionLength:r.frictionLength};
 }else if(kind==='tube'){
  const x=neuralTubeInputs(raw),sol=solveTube(x);
  pr=tubePrediction(sol.result,sol.inputs,sol.result.u,R);
 }else if(kind==='nozzle'){
  const ni=neuralNozzleInputs(raw);
  const r=p.nozzle({nozzleType:'cd',areaRatio:ni.Ae,backRatio:ni.pb,shockAreaRatio:ni.known?raw.nozzleShockAreaRatio:undefined,p0:ni.p0,T0:ni.T0,minArea:ni.minArea,gamma:G,R});
  require(r.regime==='Internal normal shock','Only the trained internal-shock regime is supported.');
  pr=nozzlePrediction(r,R);
 }else if(kind==='cone'){
  const x=neuralInlet('cone',raw,raw.M),r=cone({M:x.M,thetaCone:x.thetaCone,gamma:G,alpha:0});
  const a=state(x.M,x.T1,x.p1*1000),asState=z=>state(z.M,x.T1*z.T,x.p1*1000*z.p);
  const samples=r.history.map(z=>({x:p.deg(z.theta),state:asState(z)}));
  pr={kind:'cone',scene:r,stations:[{state:a},{state:samples[0].state},{state:samples.at(-1).state}],samples};
 }else throw Error('No independent full-model reference is available.');
 return pack(kind,pr,raw);
}
export function neuralFlow(id,raw,models){
 const kind=flowBatchKind(id,raw),exp=independentExperiment(id,raw,models,{charts:false});
 return pack(kind,exp.prediction,raw,kind==='cone'?{odeResidual:Math.max(exp.prediction.radialResidual,exp.prediction.angularResidual)}:{});
}
export function generateFlowCases(id,raw,count,seed=seedDefault){
 const kind=flowBatchKind(id,raw);
 require(flowBatchNames[kind]&&[100,1000,10000].includes(count),'Choose a supported batch size.');
 // A ten-thousand-case Taylor–Maccoll run can take many minutes; keep
 // cancellation responsive and allow 1000 varied cases.
 require(kind!=='cone'||count!==10000,'Choose 100 or 1000 cone cases.');
 let st=seed>>>0;const rng=()=>{st=(Math.imul(st,1664525)+1013904223)>>>0;return st/4294967296;};
 return Array.from({length:count},(_,i)=>{
  const T1=240+200*rng(),p1=70+120*rng(),base={fluid:'Air',gamma:G,R,T1,p1,temperatureInput:'Static temperature',inletPressureType:'Static pressure'};
  if(kind==='compression'){
   const M1=1.5+5.9*rng(),theta=p.deg(p.shockLimit(M1,G).theta)*(.08+.79*rng());
   return {...base,M1,theta,wallShape:'Compression ramp',compressionCornerInput:'Turn angle',branch:i%2?'strong':'weak',wallSide:'Gas above wall'};
  }
  if(kind==='expansion'){
   const M1=1.3+6.2*rng(),theta=p.deg(p.prandtlMeyer(12,G)-p.prandtlMeyer(M1,G))*(.06+.72*rng());
   return {...base,M1,theta,wallShape:'Expansion corner',expansionCornerInput:'Turn angle',wallSide:'Gas above wall'};
  }
  if(kind==='heat-friction'){
   const M1=i%2===0?.36+.39*rng():1.45+2.35*rng(),T0=T1*p.isentropic(M1,G).T0T;
   const F=p.fannoRatios(M1,G).F,H=1/p.rayleighRatios(M1,G).T0-1,budget=.08+.30*rng(),share=.25+.50*rng(),lambda=F*budget*share,heat=H*budget*(1-share),wall=i%4>=2;
   const q=CP*T0*heat/1000;
   return {...base,M1,heatedDuctModel:wall?'Constant wall temperature':'Uniform heat flux',heatedFluxInput:'Total heat per unit mass',heatedTotalHeat:q,heatedFrictionInput:'Friction parameter',heatedFrictionParameter:lambda,heatedWallInput:'Wall temperature ratio',heatedWallRatio:1+heat/(-Math.expm1(-lambda/2))};
  }
  if(kind==='tube'){
   const ratio=2+270*rng(),tr=.6+1.25*rng();
   return {...base,unsteadyExperiment:'Shock tube',tubeSolutionMethod:'Nonlinear',tubeDomain:'Before wall reflections',tubeInput:'Chamber pressures',tubeInitialVelocity:0,p4:p1*ratio,T4:T1*tr,driverGas:'Same as driven gas'};
  }
  if(kind==='nozzle'){
   const areaRatio=1.6+3.25*rng(),{min,max}=aiNozzleTrainedBand(areaRatio);
   return {fluid:'Air',gamma:G,R,nozzleType:'Converging–diverging',nozzleSolve:'Specified back pressure',nozzleBackPressureInput:'Pressure ratio',nozzlePressureType:'Stagnation pressure',nozzleTemperatureType:'Stagnation temperature',areaRatio,backRatio:min+(max-min)*(.08+.84*rng()),p0:250+450*rng(),T0:250+300*rng(),minAreaCm2:6,nozzleView:'Internal flow'};
  }
  return {...base,bodyGeometry:'Cone',alpha:0,M:1.85+2.1*rng(),thetaCone:7.2+12.5*rng()};
 });
}
const rel=(a,b)=>Math.abs(a-b)/Math.max(Math.abs(a),1e-12);
export async function runFlowBatch(id,raw,models,{count=1000,seed=seedDefault,clock=()=>performance.now(),yieldControl=wait,onProgress=()=>{},cancelled=()=>false}={}){
 const kind=flowBatchKind(id,raw),cases=generateFlowCases(id,raw,count,seed),rows=[],errors={};
 const reference=x=>referenceFlow(id,x),neural=x=>neuralFlow(id,x,models);
 // Warm the two kernels without a timed reference-derived input.
 for(const x of cases.slice(0,2))for(const f of [reference,neural])try{f(x);}catch{}
 let classicalMs=0,neuralMs=0,classicalAccepted=0,neuralAccepted=0,comparable=0,maxClassicalClosure=0,maxNeuralClosure=0,maxOde=0,closureLabel='';
 const chunk=kind==='cone'?1:kind==='nozzle'?4:12;
 for(let start=0;start<count;start+=chunk){
  await yieldControl();if(cancelled())throw Error('Batch cancelled.');
  const group=cases.slice(start,start+chunk),a=[],b=[];
  const timed=(fn,out)=>{const t=clock();for(const x of group){try{out.push({value:fn(x)});}catch(e){out.push({error:e.message});}}return Math.max(0,clock()-t);};
  if((start/chunk)%2){neuralMs+=timed(neural,b);classicalMs+=timed(reference,a);}
  else{classicalMs+=timed(reference,a);neuralMs+=timed(neural,b);}
  group.forEach((x,i)=>{
   const ar=a[i],nr=b[i],row={case:start+i+1,...x,referenceError:ar.error??'',neuralError:nr.error??''};
   if(ar.value)classicalAccepted++;
   if(nr.value)neuralAccepted++;
   if(ar.value&&nr.value){
    comparable++;
    for(const k of Object.keys(ar.value.metrics)){
     const va=ar.value.metrics[k],vb=nr.value.metrics[k],e=rel(va,vb),acc=errors[k]??={sum:0,max:0};
     acc.sum+=e;acc.max=Math.max(acc.max,e);row[k+'_reference']=va;row[k+'_neural']=vb;
    }
    row.referenceClosure=ar.value.closure;row.neuralClosure=nr.value.closure;
    maxClassicalClosure=Math.max(maxClassicalClosure,row.referenceClosure);maxNeuralClosure=Math.max(maxNeuralClosure,row.neuralClosure);
    closureLabel=ar.value.closureLabel;
    if(Number.isFinite(nr.value.odeResidual)){row.neuralOdeResidual=nr.value.odeResidual;maxOde=Math.max(maxOde,nr.value.odeResidual);}
   }
   rows.push(row);
  });
  onProgress(Math.min(start+chunk,count),count);
 }
 return {id,kind,count,seed,classicalMs,neuralMs,classicalAccepted,neuralAccepted,comparable,profile:false,scope:'Full model solution',
  speedup:comparable===count&&classicalMs>0&&neuralMs>0?classicalMs/neuralMs:null,
  error:Object.fromEntries(Object.entries(errors).map(([k,e])=>[k,{mean:e.sum/comparable,max:e.max}])),
  labels,closureLabel:closureLabel||'Model-specific closure',maxClassicalClosure:comparable?maxClassicalClosure:null,maxNeuralClosure:comparable?maxNeuralClosure:null,
  odeResidual:kind==='cone'&&comparable?maxOde:null,rows};
}
export function flowBatchCSV(report){
 const keys=[...new Set(report.rows.flatMap(r=>Object.keys(r)))],cell=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 return [['seed','model','scope','reference_total_ms','neural_total_ms',...keys],...report.rows.map(r=>[report.seed,report.kind,report.scope,report.classicalMs,report.neuralMs,...keys.map(k=>r[k])])].map(row=>row.map(cell).join(',')).join('\r\n');
}
