import {
  deg, rad, state, normalShock, rayleighRatios, fannoRatios, obliqueShock,
  shockLimit, turnAngle, isentropicRelations, linspace, areaMach, isentropic, prandtlMeyer,
} from './physics.js';
import {cone,coneFromShock} from './cone.js';
import {coneAttachmentLimit} from './cone-limits.js';
import {bisect,requireValue} from './numerics.js';
import {conicalRelations,sonicRelations} from './reference-relations.js?v=20261119-cone-limit-help';

export const calculatorModes = {
  isentropic: 'Isentropic Flow',
  normal: 'Normal Shock',
  rayleigh: 'Rayleigh Flow',
  fanno: 'Fanno Flow',
  oblique: 'Oblique Shock (θ–β–M)',
  expansion: 'Prandtl–Meyer',
  conical: 'Conical Flow',
};

export const shockCalculatorLabs = {
  [calculatorModes.normal]: {href:'#normal',label:'Normal Shock'},
  [calculatorModes.oblique]: {href:'#wall?example=6-2',label:'Supersonic Wave Lab · Compression Ramp'},
  [calculatorModes.conical]: {href:'#cone',label:'Wedge & Cone Lab'},
};

const modesByMach = {
  [calculatorModes.isentropic]: {min:0,max:50},
  [calculatorModes.normal]: {min:1,max:50},
  [calculatorModes.rayleigh]: {min:.000001,max:50},
  [calculatorModes.fanno]: {min:.000001,max:50},
  [calculatorModes.oblique]: {min:1.000001,max:50},
  [calculatorModes.expansion]: {min:1,max:50},
  [calculatorModes.conical]: {min:1.01,max:10},
};
export const calculatorMachRange = mode => modesByMach[mode] ?? modesByMach[calculatorModes.isentropic];

const pitotRatio=(shock,g)=>shock.p*isentropic(shock.M2,g).p0p;
const machBranches=['Subsonic','Supersonic'];
const sonicSplit={mach:()=>1,labels:machBranches};
const rayleighThermalSplit={
  mach:g=>1/Math.sqrt(g),
  labels:['Below peak-temperature Mach','Above peak-temperature Mach'],
};
const entropyLabel='Entropy rise to sonic state (s* − s)/R';
const reciprocalPitotLabel='Reciprocal Pitot pressure ratio p₁/p₀₂';
const shockInput=(label,property)=>({label,ratio:(m,g)=>normalShock(m,g)[property]});
const ductInput=(label,kind,property,split)=>({
  label,ratio:(m,g)=>sonicRelations(kind,m,g)[property],split,
});
const ductRatios=(kind,temperatureSplit)=>({
  [kind+'StaticTemperature']:ductInput('Static temperature ratio T/T*',kind,'T',temperatureSplit),
  [kind+'Pressure']:ductInput('Static pressure ratio p/p*',kind,'p'),
  [kind+'TotalPressure']:ductInput('Stagnation pressure ratio p₀/p₀*',kind,'p0',sonicSplit),
  [kind+'Speed']:ductInput('Speed ratio u/u*',kind,'u'),
  [kind+'Entropy']:ductInput(entropyLabel,kind,'entropyToStar',sonicSplit),
});
const inverseInputs={
  subsonicPitot:{label:'Pitot pressure ratio p₀/p',ratio:(m,g)=>isentropic(m,g).p0p,maxMach:1,defaultMach:.5},
  area:{label:'Area ratio A/A*',ratio:(m,g)=>m===0?Infinity:m===1?1:areaMach(m,g),split:sonicSplit},
  pressure:{label:'Static pressure ratio p/p₀',ratio:(m,g)=>1/isentropic(m,g).p0p},
  temperature:{label:'Static temperature ratio T/T₀',ratio:(m,g)=>1/isentropic(m,g).T0T},
  density:{label:'Density ratio ρ/ρ₀',ratio:(m,g)=>1/isentropic(m,g).rho0rho},
  machAngle:{label:'Mach angle μ',unit:'°',minMach:1,ratio:m=>deg(Math.asin(1/m))},
  turn:{label:'Prandtl–Meyer angle ν',unit:'°',minMach:1,ratio:(m,g)=>deg(prandtlMeyer(m,g))},
  downstreamMach:shockInput('Downstream Mach number M₂','M2'),
  shockPressure:shockInput('Static pressure ratio p₂/p₁','p'),
  shockDensity:shockInput('Density ratio ρ₂/ρ₁','rho'),
  shockTemperature:shockInput('Static temperature ratio T₂/T₁','T'),
  shockTotalPressure:shockInput('Stagnation pressure ratio p₀₂/p₀₁','p0'),
  pitot:{label:'Pitot pressure ratio p₀₂/p₁',ratio:(m,g)=>pitotRatio(normalShock(m,g),g)},
  reciprocalPitot:{label:reciprocalPitotLabel,ratio:(m,g)=>1/pitotRatio(normalShock(m,g),g)},
  friction:{label:'Friction parameter to sonic state fᴅL*/D',ratio:(m,g)=>m===1?0:fannoRatios(m,g).F,split:sonicSplit},
  rayleighTemperature:{label:'Stagnation temperature ratio T₀/T₀*',ratio:(m,g)=>m===1?1:rayleighRatios(m,g).T0,split:sonicSplit},
  ...ductRatios('fanno'),
  ...ductRatios('rayleigh',rayleighThermalSplit),
};
const inverseKeysByMode={
  [calculatorModes.isentropic]:['temperature','pressure','subsonicPitot','density','area','machAngle','turn'],
  [calculatorModes.normal]:['downstreamMach','shockPressure','shockDensity','shockTemperature','shockTotalPressure','pitot','reciprocalPitot'],
  [calculatorModes.fanno]:['fannoStaticTemperature','fannoPressure','fannoTotalPressure','fannoSpeed','friction','fannoEntropy'],
  [calculatorModes.rayleigh]:['rayleighTemperature','rayleighStaticTemperature','rayleighPressure','rayleighTotalPressure','rayleighSpeed','rayleighEntropy'],
  [calculatorModes.expansion]:['turn'],
};
export const calculatorKnownDefaults=[
  {key:'calculatorKnownInput',label:'Known input',value:'mach'},
  {key:'calculatorKnownValue',value:2,slider:false},
  {key:'calculatorMachBranch',label:'Mach branch',value:'Supersonic',options:machBranches},
];
const knownKeys=mode=>inverseKeysByMode[mode??calculatorModes.isentropic]??[];
const knownKey=x=>knownKeys(x.calculatorMode).includes(x.calculatorKnownInput)?x.calculatorKnownInput:'mach';

export function restoreCalculatorPitotInputs(x){
  const {calculatorPitotPressure:pitot,calculatorPitotStaticPressure:staticPressure}=x;
  if(knownKey(x)!=='subsonicPitot'||!Number.isFinite(pitot)||!Number.isFinite(staticPressure)||staticPressure<=0)return x;
  return {...x,calculatorKnownValue:pitot/staticPressure,p1:staticPressure,inletPressureType:'Static pressure'};
}

export function calculatorKnownFields(x){
  const keys=knownKeys(x.calculatorMode);
  if(!keys.length)return [];
  const selected=knownKey(x),rule=inverseInputs[selected];
  const [selector,value,branch]=calculatorKnownDefaults;
  const machLabel=x.calculatorMode===calculatorModes.normal?'Upstream Mach number M₁':'Mach number M';
  return [
    {...selector,options:['mach',...keys],selection:selected,
      optionLabels:{mach:machLabel,...Object.fromEntries(keys.map(key=>[key,inverseInputs[key].label]))}},
    ...(rule?[{...value,label:rule.label,unit:rule.unit??'',min:0},
      ...(rule.split?[{...branch,options:rule.split.labels,
        selection:rule.split.labels.includes(x.calculatorMachBranch)?x.calculatorMachBranch:rule.split.labels[1]}]:[])]:[]),
  ];
}

function inverseMachRange(mode,rule){
  const {min,max}=calculatorMachRange(mode);
  return {min:rule.minMach??min,max:rule.maxMach??max};
}

function inverseIntervals(x,rule,g){
  const {min,max}=inverseMachRange(x.calculatorMode,rule);
  const split=rule.split?.mach(g);
  const intervals=rule.split?[[min,split,rule.split.labels[0]],[split,max,rule.split.labels[1]]]:[[min,max]];
  return intervals.map(([lo,hi,branch])=>{
    const a=rule.ratio(lo,g),b=rule.ratio(hi,g);
    return {lo,hi,branch,min:Math.min(a,b),max:Math.max(a,b)};
  });
}

const sameEndpoint=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&
  Math.abs(a-b)<=4*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
const containsRatio=({min,max},value)=>Number.isFinite(value)&&
  (value>=min||sameEndpoint(value,min))&&(value<=max||sameEndpoint(value,max));

export function calculatorHasMachChoice(x){
  const rule=inverseInputs[knownKey(x)],g=x.gamma??1.4,value=x.calculatorKnownValue;
  if(!rule?.split||!Number.isFinite(g)||g<=1||sameEndpoint(value,rule.ratio(rule.split.mach(g),g)))return false;
  return inverseIntervals(x,rule,g).every(interval=>containsRatio(interval,value));
}

export function resolveCalculatorMach(x){
  const obliqueRatio=x.calculatorMode===calculatorModes.oblique&&obliqueRatioKeys.get(x.calculatorObliqueGiven);
  if(obliqueRatio){
    const beta=x.calculatorObliqueBeta;
    requireValue(Number.isFinite(beta)&&beta>0&&beta<=90,'Shock angle β must be greater than 0° and at most 90°.');
    const normalMach=resolveCalculatorMach({...x,calculatorMode:calculatorModes.normal,
      calculatorKnownInput:obliqueRatio,calculatorKnownValue:x.calculatorObliqueRatio});
    const M=normalMach/Math.sin(rad(beta));
    const {min,max}=calculatorMachRange(calculatorModes.oblique);
    requireValue(containsRatio({min,max},M),
      `The selected ratio and shock angle must give an upstream Mach number between ${min} and ${max}.`);
    return Math.max(min,Math.min(max,M));
  }
  const key=knownKey(x),rule=inverseInputs[key];
  if(!rule)return x.M;
  const value=x.calculatorKnownValue,g=x.gamma??1.4;
  const intervals=inverseIntervals(x,rule,g);
  const choices=intervals.filter(interval=>containsRatio(interval,value));
  if(!choices.length){
    const min=Math.min(...intervals.map(interval=>interval.min));
    const max=Math.max(...intervals.map(interval=>interval.max));
    const format=n=>Number(n.toPrecision(9));
    const range=max===Infinity?`at least ${format(min)}`:
      `between ${format(min)} and ${format(max)}${rule.unit??''} for the supported Mach range`;
    const guidance=key==='subsonicPitot'&&value>max?' For supersonic Pitot measurements, use Normal Shock.':'';
    throw Error(`${rule.label} must be finite and ${range}.${guidance}`);
  }
  const split=rule.split?.mach(g);
  if(rule.split&&sameEndpoint(value,rule.ratio(split,g)))return split;
  const {lo,hi,branch,min,max}=choices.find(interval=>interval.branch===x.calculatorMachBranch)??choices.at(-1);
  if(key==='area'&&branch==='Subsonic'){
    // Solve for M × (A/A*) on [0, 1] to retain accuracy for large area ratios.
    const scaled=bisect(m=>m-(2*isentropic(m/value,g).T0T/(g+1))**((g+1)/(2*(g-1))),0,1,{ftol:0}).value;
    return scaled/value;
  }
  const target=Math.max(min,Math.min(max,value));
  return bisect(m=>rule.ratio(m,g)-target,lo,hi,{ftol:0}).value;
}

export function changeCalculatorKnownInput(x,selection){
  const next={...x,calculatorKnownInput:selection};
  let M=x.M;
  try{M=resolveCalculatorMach(x);}catch{/* Keep the last direct entry when an inverse value is invalid. */}
  if(Number.isFinite(M))next.M=M;
  const rule=inverseInputs[knownKey(next)];
  if(rule){
    const {min,max}=inverseMachRange(x.calculatorMode,rule),g=x.gamma??1.4;
    const validMach=Number.isFinite(M)&&M>=min&&M<=max&&!(selection==='area'&&M===0);
    const reference=validMach?M:(rule.defaultMach??2);
    const value=rule.ratio(reference,g);
    next.calculatorKnownValue=value;
    const split=rule.split?.mach(g);
    if(rule.split&&reference!==split)next.calculatorMachBranch=rule.split.labels[reference<split?0:1];
  }
  return next;
}

export const obliqueInputs={
  weak:'Turn angle (weak shock)',strong:'Turn angle (strong shock)',
  wave:'Wave angle',normalMach:'Upstream normal Mach number M₁ₙ',downstreamMach:inverseInputs.downstreamMach.label,
  pressure:inverseInputs.shockPressure.label,density:inverseInputs.shockDensity.label,temperature:inverseInputs.shockTemperature.label,
};
const obliqueRatioKeys=new Map([
  [obliqueInputs.pressure,'shockPressure'],[obliqueInputs.density,'shockDensity'],[obliqueInputs.temperature,'shockTemperature'],
]);
const obliqueRatioInput={key:'calculatorObliqueRatio',label:obliqueInputs.pressure,value:1.75,min:1,unit:'',slider:false};
export function calculatorObliqueRatioField(x){
  const rule=inverseInputs[obliqueRatioKeys.get(x.calculatorObliqueGiven)];
  return rule?{...obliqueRatioInput,label:rule.label}:null;
}
export {obliqueRatioInput};

export function changeCalculatorObliqueGiven(x,selection){
  const next={...x,calculatorObliqueGiven:selection};
  const usesResolvedState=given=>given===obliqueInputs.downstreamMach||obliqueRatioKeys.has(given);
  if(!usesResolvedState(selection)&&!usesResolvedState(x.calculatorObliqueGiven))return next;

  const g=x.gamma??1.4;
  let M,jump;
  try{
    M=resolveCalculatorMach(x);
    jump=obliqueJumpFromInput(M,g,x,shockLimit(M,g)).jump;
  }catch{/* An invalid or detached state cannot seed the equivalent input. */}
  const ratioKey=obliqueRatioKeys.get(selection);
  if(selection===obliqueInputs.downstreamMach){
    const range=calculatorMachRange(calculatorModes.oblique);
    next.M=containsRatio(range,M)?M:2;
    next.calculatorObliqueDownstreamMach=jump?.M2??next.M;
  }else if(ratioKey){
    const beta=jump?.beta??rad(40);
    next.calculatorObliqueBeta=deg(beta);
    const normalMach=Math.max(1,(jump?M:2)*Math.sin(beta));
    next.calculatorObliqueRatio=inverseInputs[ratioKey].ratio(normalMach,Number.isFinite(g)&&g>1?g:1.4);
  }else if(jump){
    next.M=M;
    next.calculatorObliqueBeta=deg(jump.beta);
    next.calculatorObliqueNormalMach=Math.max(1,M*Math.sin(jump.beta));
    next.calculatorTurn=deg(jump.theta);
  }
  return next;
}
export const conicalInputs={cone:'Cone half-angle',wave:'Wave angle',surfaceMach:'Surface Mach number M꜀'};

const row = (label, value, unit = '') => ({label,value,unit});
const section = (title, rows) => ({title,rows});
const specifiedStateLabel = 'Specified flow state';
const firstStateLabels = {
  [calculatorModes.normal]: 'Before shock',
  [calculatorModes.oblique]: 'Before shock',
  [calculatorModes.conical]: 'Freestream',
};

function stateComparison(inlet,outlet,outletLabel,title=''){
  const properties=[
    ['Mach number','M',''],['Static pressure','p','kPa',1000],
    ['Static temperature','T','K'],['Density','rho','kg/m³'],
    ['Flow speed','u','m/s'],['Speed of sound','a','m/s'],
    ['Stagnation pressure','p0','kPa',1000],['Stagnation temperature','T0','K'],
  ];
  const rows=properties.map(([label,key,unit,scale=1])=>({
    label,unit,inlet:inlet[key]/scale,outlet:outlet?outlet[key]/scale:null,
  }));
  return {title,outletLabel,rows};
}

function calculatorOutput(calculatorSections,calculatorComparisons,mode){
  const calculatorStateLabel=firstStateLabels[mode]??specifiedStateLabel;
  const rows=calculatorSections.flatMap(({title,rows})=>rows.map(r=>({...r,label:`${title} · ${r.label}`})));
  const stateRows=(table,key,title)=>table.rows.filter(r=>r[key]!==null)
    .map(r=>row(`${title} · ${r.label}`,r[key],r.unit));
  rows.push(...stateRows(calculatorComparisons[0],'inlet',calculatorStateLabel));
  for(const table of calculatorComparisons)
    rows.push(...stateRows(table,'outlet',table.title||table.outletLabel));
  return {rows,calculatorSections,calculatorComparisons,calculatorStateLabel};
}

function stagnationComparison(inlet,g,R){
  return stateComparison(inlet,state(0,inlet.T0,inlet.p0,g,R),'Stagnation reference');
}

function stagnationRatios(r){
  return [row('Static pressure ratio p/p₀',r.pP0),row('Density ratio ρ/ρ₀',r.rhoRho0),row('Static temperature ratio T/T₀',r.TT0)];
}

function expansionAngles(r){
  return [row('Mach angle μ',r.machAngle,'°'),row('Prandtl–Meyer angle ν',r.pmAngle,'°')];
}

export function isentropicCalculatorOutput(inlet,g,R){
  const r=inlet.relations;
  const stagnation=[row('p/p₀',r.pP0),row('ρ/ρ₀',r.rhoRho0),row('T/T₀',r.TT0)];
  const sonic=[row('p/p*',r.pPstar),row('ρ/ρ*',r.rhoRhostar),row('T/T*',r.TTstar),
    {...row('A/A*',r.areaRatio),display:r.areaUnbounded?'∞':null}];
  const angles=expansionAngles(r);
  const sections=[
    section('Stagnation ratios',stagnation),section('Sonic ratios',sonic),section('Angles',angles),
  ];
  const sonicFactors=isentropic(1,g);
  const sonicState=state(1,inlet.T0/sonicFactors.T0T,inlet.p0/sonicFactors.p0p,g,R);
  const calculatorComparisons=[
    stagnationComparison(inlet,g,R),
    stateComparison(inlet,sonicState,'Sonic reference'),
  ];
  const ratios=[row('Mach number M',r.M),...angles,...stagnation,...sonic];
  const rows=[
    row('Stagnation temperature',inlet.T0,'K'),row('Stagnation pressure',inlet.p0/1000,'kPa'),
    row('Speed of sound',inlet.a,'m/s'),row('Velocity',inlet.u,'m/s'),row('Density',inlet.rho,'kg/m³'),
    ...ratios.map(r=>({...r,panel:'isentropic'})),
    row('Static pressure',inlet.p/1000,'kPa'),row('Static temperature',inlet.T,'K'),
    ...calculatorComparisons.flatMap(({outletLabel,rows})=>
      rows.map(r=>row(`${outletLabel} · ${r.label}`,r.outlet,r.unit))),
  ];
  return {rows,calculatorSections:sections,calculatorComparisons,calculatorStateLabel:specifiedStateLabel};
}
function shockRows(s){
  return [
    row('Static pressure ratio p₂/p₁',s.p),row('Density ratio ρ₂/ρ₁',s.rho),
    row('Static temperature ratio T₂/T₁',s.T),row('Stagnation pressure ratio p₀₂/p₀₁',s.p0),
  ];
}

const shockPlotProperties=[
  ['p','Static pressure ratio p₂/p₁','p₂/p₁'],
  ['rho','Density ratio ρ₂/ρ₁','ρ₂/ρ₁'],
  ['T','Static temperature ratio T₂/T₁','T₂/T₁'],
  ['p0','Stagnation pressure ratio p₀₂/p₀₁','p₀₂/p₀₁'],
  ['M2','Downstream Mach number M₂','M₂'],
];
const obliquePlotProperties=[
  ['beta','Shock angle β','β (°)'],...shockPlotProperties,
  ['M1n','Upstream normal Mach number M₁ₙ','M₁ₙ'],
  ['M2n','Downstream normal Mach number M₂ₙ','M₂ₙ'],
];
const obliqueBranches=[['Weak shock','weak'],['Strong shock','strong']];

function machPlots(mode,m,evaluate,properties){
  const {min,max}=calculatorMachRange(mode);
  const xlabel=mode===calculatorModes.normal?'M₁':'Mach number M';
  const lower=mode===calculatorModes.rayleigh||mode===calculatorModes.fanno ? .05 : min;
  const xs=Array.from(new Set([...linspace(Math.max(min,lower),
    Math.min(max,Math.max(4,m*1.15)),101),m,1])).filter(x=>x>=min&&x<=max).sort((a,b)=>a-b);
  const samples=xs.map(x=>[x,evaluate(x)]);
  return properties.map(([key,label,ylabel])=>({
    key:`appendix-${mode}-${key}`,label,chart:{title:label,xlabel,ylabel,
      series:[{name:label,points:samples.map(([x,values])=>[x,values[key]])}]},
  }));
}

function obliqueShockPlots(M,g,limit){
  const samples=[['Weak shock',limit.mu],['Strong shock',Math.PI/2]].map(([name,from])=>{
    const angles=linspace(from,limit.beta,101);
    angles[angles.length-1]=limit.beta;
    return {name,states:angles.map((beta,index)=>{
      const theta=index===0?0:index===angles.length-1?limit.theta:turnAngle(M,beta,g);
      const M1n=Math.max(1,M*Math.sin(beta));
      const jump=normalShock(M1n,g);
      return {theta:deg(theta),beta:deg(beta),...jump,M1n,M2n:jump.M2,M2:jump.M2/Math.sin(beta-theta)};
    })};
  });
  return obliquePlotProperties
    .map(([key,label,ylabel])=>({
      key:'appendix-oblique-'+key,label,chart:{title:label,xlabel:'Flow deflection angle θ (°)',ylabel,
        series:samples.map(({name,states})=>({name,points:states.map(s=>[s.theta,s[key]])}))},
    }));
}

function obliqueMachPlots(M,g,theta){
  const {min,max}=calculatorMachRange(calculatorModes.oblique);
  const margin=m=>shockLimit(m,g).theta-theta;
  if(margin(max)<=0)return [];
  const lower=margin(min)>=0?min:bisect(margin,min,max).value;
  const start=lower===min?min:lower+Math.min(1e-6,(max-lower)/10);
  const upper=Math.min(max,Math.max(5,M*1.15,lower*1.2));
  const mach=Array.from(new Set([...linspace(start,upper,101),...(M>=start?[M]:[])]))
    .sort((a,b)=>a-b);
  const samples=obliqueBranches.map(([name,branch])=>({
    name,values:mach.map(m=>{
      const shock=obliqueShock(m,theta,g,branch);
      const M1n=Math.max(1,m*Math.sin(shock.beta));
      return {...shock,beta:deg(shock.beta),M1n,M2n:shock.M2*Math.sin(shock.beta-theta)};
    }),
  }));
  return obliquePlotProperties.map(([key,label,ylabel])=>({
    key:'oblique-mach-sweep-'+key,label,
    note:`Weak and strong attached shock solutions at fixed flow deflection θ = ${Number(deg(theta).toFixed(4))}°.`,
    chart:{title:label,xlabel:'Upstream Mach number M₁',ylabel,zeroBaseline:false,
      series:samples.map(({name,values})=>({name,points:mach.map((m,i)=>[m,values[i][key]])}))},
  }));
}

function obliqueJumpAtBeta(M,g,beta,limit){
  const machWave=beta===limit.mu;
  const theta=machWave||beta===Math.PI/2?0:Math.max(0,turnAngle(M,beta,g));
  const jump=normalShock(machWave?1:Math.max(1,M*Math.sin(beta)),g);
  return {...jump,beta,theta,M2:machWave?M:jump.M2/Math.sin(beta-theta),
    branch:beta<=limit.beta?'weak':'strong'};
}

function obliqueJumpFromInput(M,g,x,limit){
  const known=x.calculatorObliqueGiven??obliqueInputs.weak;
  if(known===obliqueInputs.weak||known===obliqueInputs.strong){
    const theta=x.calculatorTurn??10;
    requireValue(Number.isFinite(theta)&&theta>=0&&theta<=90,'Deflection angle must be between 0° and 90°.');
    if(rad(theta)>limit.theta+1e-12)return {theta:rad(theta),jump:null};
    const branch=known===obliqueInputs.strong?'strong':'weak';
    return {theta:rad(theta),jump:obliqueShock(M,rad(theta),g,branch)};
  }
  let beta;
  if(known===obliqueInputs.downstreamMach){
    const min=normalShock(M,g).M2,max=M;
    const target=x.calculatorObliqueDownstreamMach;
    requireValue(containsRatio({min,max},target),
      `Downstream Mach number M₂ must be between ${Number(min.toPrecision(9))} and ${max} for the specified upstream Mach number.`);
    // At fixed M₁, stronger compression at increasing β decreases M₂.
    beta=sameEndpoint(target,min)?Math.PI/2:sameEndpoint(target,max)?limit.mu:
      bisect(angle=>obliqueJumpAtBeta(M,g,angle,limit).M2-target,limit.mu,Math.PI/2,{ftol:0}).value;
  }else if(known===obliqueInputs.normalMach){
    const n=x.calculatorObliqueNormalMach;
    requireValue(Number.isFinite(n)&&n>=1&&n<=M,'Upstream normal Mach number must be between 1 and the inlet Mach number.');
    beta=Math.asin(n/M);
  }else{
    const wave=x.calculatorObliqueBeta;
    requireValue(Number.isFinite(wave)&&wave>=deg(limit.mu)-1e-10&&wave<=90,
      'The wave angle must lie between the inlet Mach angle and 90°.');
    beta=Math.max(limit.mu,rad(wave));
  }
  const jump=obliqueJumpAtBeta(M,g,beta,limit);
  return {theta:jump.theta,jump};
}

function shockCalculator(inlet,g,R,oblique){
  const result={status:'ok',s1:inlet};
  const {M}=inlet;
  const sections=[];
  let plots,jump;
  if(oblique){
    const limit=shockLimit(M,g);
    plots=obliqueShockPlots(M,g,limit);
    const solved=obliqueJumpFromInput(M,g,oblique,limit);
    result.upstreamMachPlots=obliqueMachPlots(M,g,solved.theta);
    jump=solved.jump;
    sections.push(section('Flow deflection',[
      row('Flow deflection angle θ',deg(solved.theta),'°'),row('Maximum attached deflection θmax',deg(limit.theta),'°'),
    ]));
    if(!jump){
      result.status='detached';
      return {result,sections,comparisons:[stateComparison(inlet,null,'After shock')],plots,
        notice:'The specified deflection exceeds the limit for an attached oblique shock.'};
    }
  }else{
    jump=normalShock(M,g);
    plots=machPlots(calculatorModes.normal,M,m=>normalShock(m,g),
      shockPlotProperties.map(([key,label,ylabel])=>[key,key==='M2'?ylabel:label,ylabel]));
  }
  const title=oblique?(jump.branch==='weak'?'Weak shock':'Strong shock'):'';
  const downstream=state(jump.M2,inlet.T*jump.T,inlet.p*jump.p,g,R);
  sections.push(section(title||'Shock ratios',[
    ...(oblique?[row('Shock angle β',deg(jump.beta),'°')]:[]),...shockRows(jump),
    ...(!oblique?[row('Downstream Mach number M₂',jump.M2),
      row('Pitot pressure ratio p₀₂/p₁',pitotRatio(jump,g)),
      row(reciprocalPitotLabel,1/pitotRatio(jump,g))]:[]),
  ]));
  const comparison=stateComparison(inlet,downstream,'After shock',title);
  if(oblique){
    comparison.rows.splice(1,0,{
      label:'Mach number normal to shock',unit:'',
      inlet:Math.max(1,M*Math.sin(jump.beta)),outlet:downstream.M*Math.sin(jump.beta-jump.theta),
    });
  }
  return {result:{...result,s2:downstream},sections,comparisons:[comparison],plots};
}

function ductCalculator(mode,inlet,g,R){
  const isRayleigh=mode===calculatorModes.rayleigh;
  const kind=isRayleigh?'rayleigh':'fanno';
  const {M,T,p}=inlet,r=sonicRelations(kind,M,g),sonic=state(1,T/r.T,p/r.p,g,R);
  const ratios=[
    row('Static pressure ratio p/p*',r.p),row('Static temperature ratio T/T*',r.T),
    row('Stagnation pressure ratio p₀/p₀*',r.p0),
    ...(isRayleigh?[row('Stagnation temperature ratio T₀/T₀*',r.T0),row('Inverse density ratio ρ*/ρ',1/r.rho),row('Speed ratio u/u*',r.u)]
      :[row('Density ratio ρ/ρ*',r.rho),row('Speed ratio u/u*',r.u),row('Friction parameter to sonic state fᴅL*/D',Math.max(0,r.F))]),
    row(entropyLabel,r.entropyToStar),
  ];
  const sections=[section('Ratios to the sonic reference',ratios)];
  const plots=machPlots(mode,M,m=>{
    const ratios=sonicRelations(kind,m,g);
    return {...ratios,inverseDensity:1/ratios.rho,F:Math.max(0,ratios.F??0)};
  },[
    ['p','Static pressure ratio p/p*','p/p*'],['T','Static temperature ratio T/T*','T/T*'],
    ['p0','Stagnation pressure ratio p₀/p₀*','p₀/p₀*'],
    ...(isRayleigh?[
      ['T0','Stagnation temperature ratio T₀/T₀*','T₀/T₀*'],
      ['inverseDensity','Inverse density ratio ρ*/ρ','ρ*/ρ'],
      ['u','Speed ratio u/u*','u/u*'],
    ]:[
      ['rho','Density ratio ρ/ρ*','ρ/ρ*'],['u','Speed ratio u/u*','u/u*'],
      ['F','Friction parameter to sonic state fᴅL*/D','fᴅL*/D'],
    ]),
    ['entropyToStar',entropyLabel,'(s* − s)/R'],
  ]);
  return {result:{status:'ok',s1:inlet,sonic,ratios:r},sections,
    comparisons:[stateComparison(inlet,sonic,'Sonic reference')],plots};
}

function prandtlMeyerCalculator(inlet,g,R){
  const {M}=inlet,r=isentropicRelations(M,g);
  const sections=[
    section('Ratios to stagnation conditions',stagnationRatios(r)),
    section('Expansion angles',expansionAngles(r)),
  ];
  const plots=machPlots(calculatorModes.expansion,M,m=>isentropicRelations(m,g),[
    ['pmAngle','Prandtl–Meyer angle ν','ν (°)'],['machAngle','Mach angle μ','μ (°)'],
    ['pP0','Static pressure ratio p/p₀','p/p₀'],['rhoRho0','Density ratio ρ/ρ₀','ρ/ρ₀'],
    ['TT0','Static temperature ratio T/T₀','T/T₀'],
  ]);
  return {result:{status:'ok',s1:inlet,relations:r},sections,
    comparisons:[stagnationComparison(inlet,g,R)],plots};
}

function coneFromInput(M,g,x){
  const known=x.calculatorConeGiven??conicalInputs.cone;
  const integrate=beta=>coneFromShock(M,beta,g,{step:.001,tolerance:1e-11});
  const mu=Math.asin(1/M);
  if(known===conicalInputs.wave){
    const wave=x.calculatorConeBeta;
    requireValue(Number.isFinite(wave)&&wave>deg(mu)&&wave<90,
      'The conical wave angle must be greater than the inlet Mach angle and below 90°.');
    return integrate(rad(wave));
  }
  if(known===conicalInputs.surfaceMach){
    const target=x.calculatorConeSurfaceMach;
    requireValue(Number.isFinite(target)&&target>0&&target<M,
      'Surface Mach number must be positive and below the inlet Mach number.');
    const limit=coneAttachmentLimit(M,g),edge=integrate(limit.betaAtLimit);
    requireValue(target>=edge.surface.M-1e-9,
      `For the weak attached branch, surface Mach number must be at least ${Number(edge.surface.M.toPrecision(9))}.`,'cone-unresolved');
    const residual=beta=>beta===mu?M-target:integrate(beta).surface.M-target;
    return integrate(bisect(residual,mu,limit.betaAtLimit,{ftol:1e-9,xtol:1e-11}).value);
  }
  return cone({M,thetaCone:x.calculatorConeAngle??20,gamma:g});
}

function conicalProfilePlots(solution,inlet,relations){
  const {coneAngle,waveAngle,p02p01}=relations;
  const profile=solution.history.map(s=>{
    const aRatio=Math.sqrt(s.T);
    return {...s,aRatio,uRatio:s.M/inlet.M*aRatio,p0:p02p01,T0:1,
      deflection:deg(s.theta+Math.atan2(s.vt,s.vr))};
  });
  const properties=[
    ['M','Local Mach number M','M'],
    ['p','Static pressure ratio p/p₁','p/p₁'],
    ['T','Static temperature ratio T/T₁','T/T₁'],
    ['rho','Density ratio ρ/ρ₁','ρ/ρ₁'],
    ['p0','Stagnation pressure ratio p₀/p₀₁','p₀/p₀₁'],
    ['T0','Stagnation temperature ratio T₀/T₀₁','T₀/T₀₁'],
    ['uRatio','Flow speed ratio u/u₁','u/u₁'],
    ['aRatio','Speed of sound ratio a/a₁','a/a₁'],
    ['deflection','Local flow angle from cone axis δ','δ (°)'],
  ];
  return properties.map(([key,label,ylabel])=>{
    const points=profile.map(s=>[deg(s.theta),s[key]]);
    const firstValue=points[0][1];
    return {
      key:'appendix-conical-'+key,label,
      note:`The profile starts just behind the shock (β = ${waveAngle.toFixed(3)}°) on the left and ends at the cone surface (θ꜀ = ${coneAngle.toFixed(3)}°) on the right.`,
      chart:{title:label,xlabel:'Polar angle from cone axis θ (°)',ylabel,zeroBaseline:false,invertXAxis:true,
        ...(key==='p0'||key==='T0'?{yRange:[firstValue*.98,firstValue*1.02]}:{}),
        series:[{name:'Behind shock',points}]},
    };
  });
}

const conicalSweepProperties=[
  ['waveAngle','Shock angle β','β (°)'],
  ['shockTurn','Flow deflection across shock δ','δ (°)'],
  ['postShockMach','Mach number behind shock M₂','M₂'],
  ['surfaceMach','Surface Mach number M꜀','M꜀'],
  ['p2p1','Static pressure ratio behind shock p₂/p₁','p₂/p₁'],
  ['T2T1','Static temperature ratio behind shock T₂/T₁','T₂/T₁'],
  ['rho2rho1','Density ratio behind shock ρ₂/ρ₁','ρ₂/ρ₁'],
  ['p02p01','Stagnation pressure ratio behind shock p₀₂/p₀₁','p₀₂/p₀₁'],
  ['pcp1','Surface static pressure ratio p꜀/p₁','p꜀/p₁'],
  ['TcT1','Surface static temperature ratio T꜀/T₁','T꜀/T₁'],
  ['rhocRho1','Surface density ratio ρ꜀/ρ₁','ρ꜀/ρ₁'],
  ['p0cp01','Surface stagnation pressure ratio p₀꜀/p₀₁','p₀꜀/p₀₁'],
  ['u2u1','Flow speed ratio behind shock u₂/u₁','u₂/u₁'],
  ['ucu1','Surface flow speed ratio u꜀/u₁','u꜀/u₁'],
  ['a2a1','Speed of sound ratio behind shock a₂/a₁','a₂/a₁'],
  ['aca1','Surface speed of sound ratio a꜀/a₁','a꜀/a₁'],
];

function conicalSweepState(solution,M,g){
  const r=conicalRelations(solution,M,g);
  const a2a1=Math.sqrt(r.T2T1),aca1=Math.sqrt(r.TcT1);
  return {...r,a2a1,aca1,u2u1:r.postShockMach/M*a2a1,ucu1:r.surfaceMach/M*aca1};
}

function conicalSweepPlots(prefix,xlabel,note,segments){
  if(!segments.length)return [];
  return conicalSweepProperties.map(([key,label,ylabel])=>({
    key:prefix+key,label,note,
    chart:{title:label,xlabel,ylabel,zeroBaseline:false,
      series:segments.map(samples=>({name:label,points:samples.map(([x,r])=>[x,r[key]])}))},
  }));
}

export function conicalMachPlots(thetaCone,g){
  const {min,max}=calculatorMachRange(calculatorModes.conical);
  const attachmentMargin=M=>coneAttachmentLimit(M,g).thetaMax-rad(thetaCone);
  if(attachmentMargin(max)<=0)return [];
  const lower=attachmentMargin(min)>=0?min:bisect(attachmentMargin,min,max,{xtol:2e-8,ftol:2e-9}).value;
  const start=lower===min?min:lower+Math.min(.001,(max-lower)/10);
  const segments=[];
  let segment=[];
  for(const M of linspace(start,max,37)){
    let solved=null;
    try{
      solved=cone({M,thetaCone,gamma:g});
    }catch(error){
      if(error.code!=='cone-unresolved')throw error;
      const {betaAtLimit}=coneAttachmentLimit(M,g);
      const mu=Math.asin(1/M),target=rad(thetaCone);
      try{
        const residual=beta=>beta===mu?-target:coneFromShock(M,beta,g).thetaCone-target;
        const beta=bisect(residual,mu,betaAtLimit,{xtol:1e-13,ftol:2e-9}).value;
        solved=coneFromShock(M,beta,g);
      }catch(error){
        if(!['cone-singularity','nonconverged','unbracketed'].includes(error.code))throw error;
      }
    }
    if(solved)segment.push([M,conicalSweepState(solved,M,g)]);
    else{
      if(segment.length>1)segments.push(segment);
      segment=[];
    }
  }
  if(segment.length>1)segments.push(segment);
  return conicalSweepPlots('cone-sweep-','Freestream Mach number M₁',
    `Weak attached shocks for a fixed cone half-angle of ${Number(thetaCone.toFixed(3))}° and γ = ${g}.`,segments);
}

export function conicalAnglePlots(M,g){
  const mu=Math.asin(1/M),{betaAtLimit}=coneAttachmentLimit(M,g);
  // Integrate along the weak branch, using the cone half-angle at the wall event.
  const samples=linspace(.01,1,65).map(fraction=>{
    const beta=mu+(betaAtLimit-mu)*fraction**2;
    const solution=coneFromShock(M,beta,g,{step:.001,tolerance:1e-11});
    return [solution.thetaConeDeg,conicalSweepState(solution,M,g)];
  });
  // At zero cone angle the attached shock degenerates to a Mach wave.
  samples.unshift([0,{
    waveAngle:deg(mu),shockTurn:0,postShockMach:M,surfaceMach:M,
    p2p1:1,T2T1:1,rho2rho1:1,p02p01:1,pcp1:1,TcT1:1,rhocRho1:1,p0cp01:1,
    u2u1:1,ucu1:1,a2a1:1,aca1:1,
  }]);
  return conicalSweepPlots('cone-angle-sweep-','Cone half-angle θ꜀ (°)',
    `Weak attached shocks at fixed freestream Mach number M₁ = ${M} and γ = ${g}.`,[samples]);
}

function conicalCalculator(inlet,g,R,x){
  let solved;
  try{
    solved=coneFromInput(inlet.M,g,x);
  }catch(error){
    if(!['cone-unresolved','cone-limit-unresolved','cone-singularity','nonconverged'].includes(error.code))throw error;
    return {result:{status:'unsupported',s1:inlet},
      sections:[],
      comparisons:[stateComparison(inlet,null,'Behind shock'),stateComparison(inlet,null,'Cone surface')],plots:[],
      notice:error.message};
  }
  const r=conicalRelations(solved,inlet.M,g);
  const sections=[
    section('Cone and shock angles',[row('Cone half-angle θ꜀',r.coneAngle,'°'),
      row('Shock angle β',r.waveAngle,'°'),row('Flow deflection across shock δ',r.shockTurn,'°')]),
    section('Immediately behind shock',[
      ...shockRows({p:r.p2p1,rho:r.rho2rho1,T:r.T2T1,p0:r.p02p01}),
      row('Mach number M₂',r.postShockMach),
    ]),
    section('Cone surface',[
      row('Static pressure ratio p꜀/p₁',r.pcp1),row('Density ratio ρ꜀/ρ₁',r.rhocRho1),
      row('Static temperature ratio T꜀/T₁',r.TcT1),row('Stagnation pressure ratio p₀꜀/p₀₁',r.p0cp01),
      row('Surface Mach number M꜀',r.surfaceMach),
    ]),
  ];
  const post=state(r.postShockMach,inlet.T*r.T2T1,inlet.p*r.p2p1,g,R);
  const surface=state(r.surfaceMach,inlet.T*r.TcT1,inlet.p*r.pcp1,g,R);
  const comparisons=[
    stateComparison(inlet,post,'Behind shock','Immediately behind shock'),
    stateComparison(inlet,surface,'Cone surface','Cone surface'),
  ];
  const plots=conicalProfilePlots(solved,inlet,r);
  return {result:{status:'ok',s1:inlet,s2:post,surface,relations:r},sections,comparisons,plots};
}

export function calculateAppendix(x,gas){
  const mode=x.calculatorMode,range=calculatorMachRange(mode);
  const {gamma:g,R}=gas,{M,T1,p1}=x;
  if(!Number.isFinite(M)||M<range.min||M>range.max)
    throw Error(`Enter an inlet Mach number between ${range.min} and ${range.max} for ${mode}.`);
  const inlet=state(M,T1,p1*1000,g,R);
  const calculated=mode===calculatorModes.normal?shockCalculator(inlet,g,R):
    mode===calculatorModes.oblique?shockCalculator(inlet,g,R,x):
    mode===calculatorModes.expansion?prandtlMeyerCalculator(inlet,g,R):
    mode===calculatorModes.conical?conicalCalculator(inlet,g,R,x):
    ductCalculator(mode,inlet,g,R);
  const {sections,comparisons,plots,result}=calculated;
  const {rows,...output}=calculatorOutput(sections,comparisons,mode);
  return {id:'foundations',inputs:x,gas,rows,checks:{},shockDetails:[],scene:null,
    notice:calculated.notice,chart:plots[0]?.chart,
    model:`${mode} · calorically perfect ideal gas`,result:{...result,...output,calculatorPlots:plots}};
}
