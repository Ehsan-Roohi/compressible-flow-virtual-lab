// Restrict the user-facing problem types to the trained canonical domains.
// Numerical bounds and physical admissibility are still checked by inference.
import * as p from './physics.js';
import {aiExampleAllowed,aiNozzleExample} from './ai-examples.js?v=20261216-cone-boundary';
import {nozzleBackPressureInputs,nozzleFlowRegimes,nozzleBackPressureBranches} from './nozzle-back-pressure.js';
import {fannoInletMachModes} from './duct-input.js';
import {tubeModes} from './tube-input.js';
import {neuralNozzleInputs,neuralTubeInputs} from './neural-inputs.js?v=20261217-neural-independent';

const regimes=[nozzleFlowRegimes.internalShock,nozzleFlowRegimes.knownShock];
const pressureInputs=[nozzleBackPressureInputs.ratio,nozzleBackPressureInputs.absolute,nozzleBackPressureInputs.regime];
const supported={
 cone:{bodyGeometry:['Cone']},
 'heat-friction':{},
 rayleigh:{ductProblem:['Single duct']},
 fanno:{ductProblem:['Single duct']},
 wall:{wallShape:['Compression ramp','Expansion corner'],channelSolver:['Shock–Expansion']},
 oblique:{},
 nozzle:{nozzleType:['Converging–diverging'],nozzleSolve:['Specified back pressure'],nozzleView:['Internal flow'],
  nozzleBackPressureInput:pressureInputs,nozzleFlowRegime:regimes,nozzleBackPressureBranch:[nozzleBackPressureBranches.choked]},
 tube:{unsteadyExperiment:['Shock tube'],tubeSolutionMethod:['Nonlinear'],tubeInput:tubeModes},
};
const rayleighModes=['Heat transfer','Heat transfer + Inlet Mach','Heat transfer + Outlet Mach','Outlet Mach','Outlet pressure','Sonic outlet','Inlet Mach + outlet stagnation temperature','Outlet Mach + stagnation temperatures'];
const fannoModes=['Friction length','Outlet Mach',...Object.values(fannoInletMachModes)];
const tubeHidden=new Set(['tubeDomain','pistonDomain','tubeLeftBoundary','tubeRightBoundary','finiteDriverLength','finiteDrivenLength','finiteEndTime','finiteCells','pistonType']);
export const aiInputLabs=Object.keys(supported);
export function restrictAIInputFields(id,fields){
 if(!supported[id])return fields;
 return fields.flatMap(f=>{
  if(id==='tube'&&tubeHidden.has(f.key)||id==='wall'&&['channelSolver','wallSide'].includes(f.key))return [];
  const allow=supported[id][f.key];
  if(!allow||!f.options)return [f];
  const options=f.options.filter(v=>allow.includes(v));
  return options.length?[{...f,options,...(f.selection!==undefined?{selection:options.includes(f.selection)?f.selection:options[0]}:{})}]:[];
 });
}
// Single-option controls communicate a fixed assumption, not a choice.
export function renderFixedAIChoices(root){
 for(const select of root.querySelectorAll('select')){
  if(select.options.length!==1||select.options[0].disabled)continue;
  const value=select.ownerDocument.createElement('span');
  value.id=select.id;
  value.className='fixed-ai-value';
  value.textContent=select.options[0].textContent;
  const label=select.closest('.input-group')?.querySelector('.input-top label');
  if(label){
   const heading=select.ownerDocument.createElement('span');
   heading.className='fixed-ai-label';
   heading.textContent=label.textContent;
   label.replaceWith(heading);
  }
  select.replaceWith(value);
 }
}
export function aiWallGeometryOptions(geometries){return geometries.filter(g=>['Compression ramp','Expansion corner'].includes(g.name));}
export const initialTubeDomain='Before wall reflections';
export function aiNozzleTrainedBand(Ae){
 if(!Number.isFinite(Ae)||Ae<1.5||Ae>5)throw Error('The nozzle model requires 1.5 ≤ Aₑ/Aₜ ≤ 5.');
 const at=S=>{
  const m=p.machFromArea(S,'supersonic',1.4),n=p.normalShock(m,1.4),star=S/p.areaMach(n.M2,1.4);
  const Me=p.machFromArea(Ae/star,'subsonic',1.4);
  return n.p0/p.isentropic(Me,1.4).p0p;
 };
 return {min:at(1+.975*(Ae-1)),max:at(1+.025*(Ae-1))};
}
export function aiNozzleSweepPlan(x){
 try{
  const {min,max}=aiNozzleTrainedBand(x.areaRatio);
  return {enabled:true,min,max,milestones:[{pressure:(min+max)/2,label:'Internal normal shock'}],
   message:'Neural model: pressure sweep restricted to the trained internal-normal-shock interval.'};
 }catch(e){return {enabled:false,min:.001,max:1,milestones:[],message:e.message};}
}
function unsupportedType(id,x){
 if(id==='cone')return x.bodyGeometry!=='Cone'||Math.abs(x.alpha??0)>1e-12;
 if(id==='rayleigh')return (x.ductProblem??'Single duct')!=='Single duct'||!rayleighModes.includes(x.rayleighInput??'Heat transfer + Inlet Mach');
 if(id==='fanno')return (x.ductProblem??'Single duct')!=='Single duct'||!fannoModes.includes(x.fannoInput??'Friction length');
 if(id==='wall')return !['Compression ramp','Expansion corner'].includes(x.wallShape)||!!x.customInteraction;
 if(id==='nozzle')return x.nozzleType!=='Converging–diverging'||x.nozzleSolve!=='Specified back pressure'||!pressureInputs.includes(x.nozzleBackPressureInput)||
  x.nozzleBackPressureInput===nozzleBackPressureInputs.regime&&!regimes.includes(x.nozzleFlowRegime);
 if(id==='tube')return x.unsteadyExperiment!=='Shock tube'||!tubeModes.includes(x.tubeInput??tubeModes[0]);
 return false;
}
function nozzleOutsideBand(x){
 try{
  const {min,max}=aiNozzleTrainedBand(x.areaRatio);
  if(x.nozzleBackPressureInput===nozzleBackPressureInputs.regime){
   if(x.nozzleFlowRegime===nozzleFlowRegimes.knownShock){
    const fraction=(x.nozzleShockAreaRatio-1)/(x.areaRatio-1);return !(fraction>=.025&&fraction<=.975);
   }
   return false;
  }
  const ratio=neuralNozzleInputs(x).pb;
  return !(ratio>=min&&ratio<=max);
 }catch{return true;}
}
function tubeOutsideBand(x){
 try{
  const resolved=neuralTubeInputs({...x,gamma:1.4,R:287,fluid:'Air',driverGas:'Same as driven gas',driverGamma:1.4,driverR:287,tubeSolutionMethod:'Nonlinear'});
  const tr=resolved.T4/resolved.T1;
  if(!(tr>=.5&&tr<=2))return true;
  // Unknown chamber ratio is checked by the learned inversion, not by solving
  // the exact inverse before presenting the neural view.
  const mode=x.tubeInput??'Chamber pressures';
  if(!['Chamber pressures','Initial pressure ratio p₄/p₁'].includes(mode)){
   // Evaluate physical compatibility only at the two training-domain
   // endpoints, without solving for the unknown initial pressure ratio.
   const G=1.4,a1=Math.sqrt(G*287*resolved.T1),a4=Math.sqrt(G*287*resolved.T4),V=x.tubeInitialVelocity??0;
   let target=x.shockRatio;
   if(mode==='Incident shock speed'){
    const M=(x.tubeShockSpeed-V)/a1;if(!(M>1))return true;
    target=1+2*G/(G+1)*(M*M-1);
   }else if(mode==='Induced gas speed'){
    if(!(x.inducedSpeed>V))return true;
    const z=(G+1)*(x.inducedSpeed-V)/(4*a1),M=z+Math.hypot(1,z);
    target=1+2*G/(G+1)*(M*M-1);
   }
   if(!(target>1&&target<300))return true;
   const M=Math.sqrt(1+(G+1)/(2*G)*(target-1)),u=M*a1*(1-1/p.normalShock(M,G).rho);
   const at=q=>2*a4/(G-1)*(1-(target/q)**((G-1)/(2*G)));
   return u<at(1.5)-1e-8||u>at(300)+1e-8;
  }
  const ratio=mode==='Chamber pressures'?resolved.p4/resolved.p1:x.driverRatio;
  return !(ratio>=1.5&&ratio<=300);
 }catch{return true;}
}
const needsNewAIProblem=(id,x,entering)=>unsupportedType(id,x)||(entering&&(id==='nozzle'&&nozzleOutsideBand(x)||id==='tube'&&tubeOutsideBand(x)));
// Fixed but irrelevant choices should not switch the physical inputs of an
// otherwise compatible case. Restore them if the user returns to Analytical.
function fixedOptions(id){
 if(id==='cone')return {bodyGeometry:'Cone'};
 if(id==='wall')return {customInteraction:'',boundaryMode:'Single wall',channelSolver:'Shock–Expansion',wallSide:'Gas above wall'};
 if(id==='nozzle')return {nozzleType:'Converging–diverging',nozzleSolve:'Specified back pressure',nozzleView:'Internal flow',nozzleBackPressureBranch:nozzleBackPressureBranches.choked};
 if(id==='tube')return {unsteadyExperiment:'Shock tube',tubeSolutionMethod:'Nonlinear',tubeDomain:initialTubeDomain,tubeLeftBoundary:'Closed end',tubeRightBoundary:'Closed end'};
 if(id==='rayleigh'||id==='fanno')return {ductProblem:'Single duct'};
 return {};
}
export function normalizeAIInputs(id,x,makeDefaults,{entering=false}={}){
 if(!supported[id])return x;
 const replace=needsNewAIProblem(id,x,entering);
 let output=replace?makeDefaults(id):x;
 if(replace&&id==='cone')output={...output,bodyGeometry:'Cone',M:2,thetaCone:9,p1:7,T1:217,inletPressureType:'Static pressure',temperatureInput:'Static temperature',bookExample:'10-1'};
 if(replace&&id==='wall')output={...output,wallShape:'Compression ramp'};
 if(replace&&id==='nozzle')output={...output,...aiNozzleExample.inputs,bookExample:aiNozzleExample.value};
 if(replace&&id==='tube')output={...output,fluid:'Air',gamma:1.4,R:287,driverGas:'Same as driven gas',driverGamma:1.4,driverR:287,tubeInput:'Chamber pressures',tubeInitialVelocity:0,p1:5,p4:200,T1:298.15,T4:293.15,bookExample:'7–13'};
 output={...output,...fixedOptions(id)};
 if(id==='nozzle'&&!regimes.includes(output.nozzleFlowRegime))output.nozzleFlowRegime=nozzleFlowRegimes.internalShock;
 // A saved linearized comparison is not a separate neural problem.
 if(output.bookExample&&!aiExampleAllowed(id,output.bookExample))output.bookExample='';
 return output;
}
export function createAIInputPolicy(makeDefaults){
 const snapshots=new Map(),activeCases=new Map();
 return {
  sync(id,x,active){
   if(!supported[id])return x;
   if(!active){
    const saved=snapshots.get(id);snapshots.delete(id);activeCases.delete(id);
    return saved?{...x,...saved}:x;
   }
   const entering=!snapshots.has(id);
   if(entering){
    const replace=needsNewAIProblem(id,x,true);
    const keep=replace?{...x}:Object.fromEntries(Object.keys(fixedOptions(id)).filter(k=>Object.hasOwn(x,k)).map(k=>[k,x[k]]));
    snapshots.set(id,keep);
   }
   const value=normalizeAIInputs(id,x,makeDefaults,{entering});
   activeCases.set(id,value);
   return value;
  },
  // Preserve the original analytical case in normal local storage.
  forStorage(id,x){return snapshots.has(id)?{...x,...snapshots.get(id)}:x;},
  activeCase(id){return activeCases.get(id);},
 };
}
