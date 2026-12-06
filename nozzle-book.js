import {areaMach,cdNozzlePressureRatios,isentropic,machFromArea} from './physics.js?v=20261129-nozzle-pressure-target';
import {gas,positive,requireValue} from './numerics.js';
import {nozzleBackPressureInputs,nozzleFlowRegimes,nozzleUsesFlowRegime,nozzleUsesKnownShock} from './nozzle-back-pressure.js?v=20261206-converging-inlet-mach';

export const nozzleSolveModes = [
  'Specified back pressure', 'Required reservoir pressure', 'Design exit Mach'
];
const formerMassFlowMode='Supply pressure for target mass flow';
export const nozzleDesignTargets = ['Exit Mach number', 'Exit-to-throat area ratio', 'Exit pressure ratio'];
export const nozzleSizingInputs = ['Throat area', 'Target mass flow'];
export const nozzlePressureTargets = {
  onset: 'Onset of choking · subsonic exit',
  exitShock: 'Normal shock at exit',
  design: 'Perfectly expanded',
  massFlow: 'Target mass flow',
};

export function normalizeNozzleSolveMode(inputs){
  if(inputs.nozzleSolve===formerMassFlowMode)
    inputs={...inputs,nozzleSolve:nozzleSolveModes[1],nozzlePressureTarget:nozzlePressureTargets.massFlow};
  if(inputs.nozzleType!=='Converging'||inputs.nozzleBackPressureInput===undefined)return inputs;
  // Older converging cases identified the outlet mode by the prescribed quantity.
  const outletCondition=inputs.nozzleBackPressureInput===nozzleBackPressureInputs.inletMach?
    'Matched isentropic':'Specified back pressure';
  return inputs.outletCondition===outletCondition?inputs:{...inputs,outletCondition};
}

const nozzlePresetDefaults = {
  fluid: 'Air',
  gamma: 1.4,
  R: 287,
  nozzleType: 'Converging–diverging',
  nozzleView: 'Internal flow',
  areaRatio: 3,
  backRatio: 0.5,
  p0: 101.32, // The lab input is in kPa.
  nozzlePressureType: 'Stagnation pressure',
  nozzleTemperatureType: 'Stagnation temperature',
  plotProperty: 'Pressure'
};

const converging = {nozzleType:'Converging',outletCondition:'Specified back pressure',
  nozzleBackPressureInput:nozzleBackPressureInputs.ratio,p0:500,T0:400,minAreaCm2:6};
const cd = {areaRatio:3,p0:1216,T0:500,minAreaCm2:6};
const pressureRatio = (M,gamma=1.4) => 1/isentropic(M,gamma).p0p;
const subsonicRatio = (areaRatio,gamma=1.4) => cdNozzlePressureRatios(areaRatio,gamma).onset;
const rocketNozzleExample = {
  value:'5-3', label:'Hydrogen–oxygen rocket nozzle',
  inputs:{nozzleSolve:nozzleSolveModes[2],nozzleDesignTarget:nozzleDesignTargets[2],
    nozzleSizingInput:nozzleSizingInputs[0],fluid:'Custom gas',gamma:1.22,R:8314.46261815324/16,
    p0:25*101.325,T0:3517,minAreaCm2:4000,nozzleDesignPressureRatio:0.01174/25},
  note:'For γ = 1.22, a molar mass of 16 kg/kmol, p₀ = 25 atm, T₀ = 3517 K, pₑ = 0.01174 atm and Aₜ = 0.4 m², find the exit Mach number and speed, mass flow rate and exit area. The gas is calorically perfect and the nozzle flow is isentropic.',
};

const convergingIsentropicExample = {
  value:'3-4', label:'Isentropic flow in a converging nozzle',
  inputs:{nozzleType:'Converging',outletCondition:'Matched isentropic',contractionRatio:50/40,minAreaCm2:40,
    nozzleBackPressureInput:nozzleBackPressureInputs.inletMach,
    nozzlePressureType:'Static pressure',p0:100,nozzleTemperatureType:'Static temperature',T0:300,
    MIn:100/Math.sqrt(nozzlePresetDefaults.gamma*nozzlePresetDefaults.R*300)},
  note:'Air enters at p₁ = 100 kPa, T₁ = 300 K and V₁ = 100 m/s. The inlet and exit areas are 50 cm² and 40 cm². The inlet Mach number is calculated from V₁ and T₁. Find the exit Mach number, static pressure and static temperature.',
};

export const nozzleExamples = [
  {value:'10-1', label:'Design from exit-to-throat area ratio',
    inputs:{nozzleSolve:nozzleSolveModes[2],nozzleDesignTarget:nozzleDesignTargets[1],
      nozzleDesignAreaRatio:10.25,nozzleSizingInput:nozzleSizingInputs[0],p0:5*101.325,T0:600/1.8},
    note:'Find the supersonic exit Mach number, static pressure and static temperature for Aₑ/Aₜ = 10.25, p₀ = 5 atm and T₀ = 600 °R. The throat area is a reference value.'},
  {value:'10-2', label:'Converging–diverging nozzle · flow regimes',
    inputs:{areaRatio:2,p0:101.325,T0:288,nozzleBackPressureInput:nozzleBackPressureInputs.regime,nozzleFlowRegime:nozzleFlowRegimes.design},
    note:'Use Flow regime to compare the two isentropic cases or inspect a normal shock at the exit or inside the nozzle.'},
  {value:'8-1a', label:'Converging nozzle', inputs:{...converging,backRatio:350/500},
    note:'With a 500 kPa reservoir, compare 350 kPa back pressure (pᵦ/p₀ = 0.70, unchoked) with 200 kPa (pᵦ/p₀ = 0.40, choked). Use the pressure sweep or enter the ratio to compare exit Mach and pressure.'},
  {value:'8-2a', label:'Perfectly expanded', inputs:{...cd,backRatio:pressureRatio(machFromArea(3))},
    note:'Find the throat and exit states for a perfectly expanded C–D nozzle. The throat area is a reference value because only the area ratio is specified.'},
  {value:'8-2b', label:'Sonic throat, subsonic exit', inputs:{...cd,backRatio:subsonicRatio(3)},
    note:'Find the throat and subsonic exit states at the onset of choking.'},
  {value:'8-2c', label:'Required reservoir pressure', inputs:{...cd,nozzleSolve:nozzleSolveModes[1],nozzlePressureTarget:nozzlePressureTargets.onset,nozzleExitPressure:47.42},
    note:'Find the reservoir pressure for a sonic throat and a 47.42 kPa subsonic exit.'},
  {value:'8-3', label:'Design for Mach 3.5', inputs:{nozzleSolve:nozzleSolveModes[2],nozzleDesignMach:3.5,p0:1000,T0:333.15,minAreaCm2:500},
    note:'Find exit area, design mass flow and the back-pressure ranges for internal shock, overexpanded flow and underexpanded flow.'},
  rocketNozzleExample,
  {value:'subsonic-exit-pressure', label:'Subsonic nozzle with specified exit pressure',
    inputs:{...cd,areaRatio:2,p0:101.325,T0:288,backRatio:0.95,nozzleBackPressureInput:nozzleBackPressureInputs.ratio},
    note:'For Aₑ/Aₜ = 2, p₀ = 1 atm and pₑ = 0.95 atm, find the Mach numbers at the throat and exit. The reservoir temperature and throat area are reference values.'},
  convergingIsentropicExample,
];

export function nozzleModeDefaults(base,selection={}){
  selection=normalizeNozzleSolveMode(selection);
  const {nozzleType='Converging–diverging',nozzleSolve=nozzleSolveModes[0],outletCondition='Matched isentropic',sonicBranch='supersonic'}=selection;
  const massFlow=nozzleSolve===nozzleSolveModes[1]&&selection.nozzlePressureTarget===nozzlePressureTargets.massFlow;
  const pressureDesign=nozzleSolve===nozzleSolveModes[2]&&selection.nozzleDesignTarget===nozzleDesignTargets[2];
  const chokedPreset=selection.bookExample==='8-1b';
  const bookExample=chokedPreset?'8-1a':selection.bookExample;
  const example=nozzleExamples.find(e=>e.value===bookExample);
  const specifiedDiverging=nozzleType==='Diverging'&&outletCondition==='Specified back pressure';
  const fallback=nozzleType==='Converging'?(outletCondition==='Specified back pressure'?'8-1a':convergingIsentropicExample.value):
    nozzleType==='Diverging'?
    (specifiedDiverging?null:sonicBranch==='subsonic'?'8-2b':'8-2a'):
    nozzleSolve===nozzleSolveModes[1]?(massFlow?null:'8-2c'):
    nozzleSolve===nozzleSolveModes[2]?(pressureDesign?rocketNozzleExample.value:'8-3'):'8-2a';
  const choice=example??nozzleExamples.find(e=>e.value===fallback);
  const inputs={...base,...nozzlePresetDefaults,nozzleSolve:nozzleSolveModes[0],...choice?.inputs,bookExample:choice?.value??''};
  if(!example&&nozzleType==='Converging–diverging'&&massFlow){
    return {...inputs,nozzleSolve,nozzlePressureTarget:nozzlePressureTargets.massFlow,bookExample:''};
  }
  if(!example&&nozzleType==='Converging–diverging'&&nozzleSolve===nozzleSolveModes[2]&&!pressureDesign&&
     (selection.nozzleDesignTarget===nozzleDesignTargets[1]||selection.nozzleSizingInput===nozzleSizingInputs[1])){
    return {...inputs,nozzleDesignTarget:selection.nozzleDesignTarget??base.nozzleDesignTarget,
      nozzleSizingInput:selection.nozzleSizingInput??base.nozzleSizingInput,bookExample:''};
  }
  if(chokedPreset)inputs.backRatio=200/500;
  if(!example&&nozzleType==='Diverging'){
    return {...inputs,nozzleType,MIn:1,sonicBranch:specifiedDiverging?'supersonic':sonicBranch,outletCondition,bookExample:''};
  }
  return inputs;
}

// The sonic mass flux is linear in stagnation pressure for a fixed gas and T₀.
function sonicMassFluxPerPressure(T0,gamma,R){
  gas(gamma,R);
  positive(T0,'Stagnation temperature');
  const sonic=isentropic(1,gamma);
  return Math.sqrt(gamma*sonic.T0T/(R*T0))/sonic.p0p;
}

export function resolveNozzleCase(raw){
  const x=normalizeNozzleSolveMode(raw);
  if(x.nozzleType!=='Converging–diverging')return x;
  if(nozzleUsesKnownShock(x))return x;
  const {gamma:g=1.4,R=287,T0=400}=x;
  if(nozzleUsesFlowRegime(x)){
    const selection=x.nozzleFlowRegime??nozzleFlowRegimes.design;
    const regime=Object.keys(nozzleFlowRegimes).find(key=>nozzleFlowRegimes[key]===selection);
    requireValue(regime,'Choose a nozzle flow regime.');
    const limits=cdNozzlePressureRatios(x.areaRatio,g);
    const backRatio=regime==='internalShock'?(limits.exitShock+limits.onset)/2:limits[regime];
    return {...x,nozzleFlowRegime:selection,backRatio};
  }
  if(x.nozzleSolve===nozzleSolveModes[1]&&x.nozzlePressureTarget!==nozzlePressureTargets.massFlow){
    positive(x.nozzleExitPressure,'Back pressure');
    requireValue(Number.isFinite(x.areaRatio)&&x.areaRatio>1,'Require exit-to-throat area ratio greater than 1.');
    const nozzlePressureTarget=x.nozzlePressureTarget??nozzlePressureTargets.onset;
    const condition=Object.keys(nozzlePressureTargets).find(key=>nozzlePressureTargets[key]===nozzlePressureTarget);
    requireValue(condition,'Choose a target condition for the nozzle.');
    const backRatio=cdNozzlePressureRatios(x.areaRatio,g)[condition];
    return {...x,nozzlePressureTarget,backRatio,p0:x.nozzleExitPressure/backRatio,nozzlePressureType:'Stagnation pressure'};
  }
  if(x.nozzleSolve===nozzleSolveModes[2]){
    const byArea=x.nozzleDesignTarget===nozzleDesignTargets[1];
    const byPressure=x.nozzleDesignTarget===nozzleDesignTargets[2];
    let exitMach=x.nozzleDesignMach;
    if(byArea)exitMach=machFromArea(x.nozzleDesignAreaRatio,'supersonic',g);
    if(byPressure){
      const ratio=x.nozzleDesignPressureRatio;
      const sonicRatio=pressureRatio(1,g);
      requireValue(Number.isFinite(ratio)&&ratio>0&&ratio<sonicRatio,
        `For a supersonic exit, enter 0 < pₑ/p₀ < ${Number(sonicRatio.toPrecision(8))} (the sonic pressure ratio).`);
      exitMach=Math.sqrt(2*Math.expm1(-Math.log(ratio)*(g-1)/g)/(g-1));
    }
    requireValue(Number.isFinite(exitMach)&&exitMach>1&&exitMach<=20+(byArea||byPressure?1e-10:0),
      'The design exit Mach number must be greater than 1 and at most 20.');
    const mach=Math.min(20,exitMach);
    const areaRatio=byArea?x.nozzleDesignAreaRatio:areaMach(mach,g);
    const design={...x,nozzleDesignMach:mach,areaRatio,backRatio:pressureRatio(mach,g)};
    if(byPressure){
      requireValue(areaRatio>1,'The exit pressure ratio is too close to the sonic limit. Enter a lower ratio.');
      const matched=cdNozzlePressureRatios(areaRatio,g);
      requireValue(matched.MeSup>1,'The exit pressure ratio is too close to the sonic limit. Enter a lower ratio.');
      design.backRatio=matched.design;
    }
    if(x.nozzleSizingInput!==nozzleSizingInputs[1])return design;
    positive(x.p0,'Stagnation pressure');
    positive(x.nozzleTargetMassFlow,'Target mass flow');
    const area=x.nozzleTargetMassFlow/(x.p0*1000*sonicMassFluxPerPressure(T0,g,R));
    return {...design,minAreaCm2:area*1e4,nozzlePressureType:'Stagnation pressure',
      nozzleTemperatureType:'Stagnation temperature'};
  }
  if(x.nozzleSolve===nozzleSolveModes[1]){
    positive(x.nozzleTargetMassFlow,'Target mass flow');
    positive(x.nozzleAbsoluteBackPressure,'Back pressure');
    positive(x.minAreaCm2,'Throat area');
    requireValue(Number.isFinite(x.areaRatio)&&x.areaRatio>1,'Require exit-to-throat area ratio greater than 1.');
    const throatArea=x.minAreaCm2*1e-4,exitArea=throatArea*x.areaRatio;
    const pb=x.nozzleAbsoluteBackPressure*1000;
    const chokedPressure=x.nozzleTargetMassFlow/(throatArea*sonicMassFluxPerPressure(T0,g,R));
    const onset=subsonicRatio(x.areaRatio,g);
    let p0=chokedPressure,pressureDifference=p0-pb;
    if(pb/chokedPressure>onset){
      // For the unchoked branch pₑ = pᵦ. Continuity gives
      // ṁ/(Aₑ pᵦ) sqrt(R T₀/γ) = Mₑ sqrt(1 + (γ−1) Mₑ²/2).
      const massParameter=x.nozzleTargetMassFlow*Math.sqrt(R*T0/g)/(exitArea*pb);
      const square=massParameter**2;
      const exitMach=Math.sqrt(2*square/(1+Math.sqrt(1+2*(g-1)*square)));
      p0=pb*isentropic(exitMach,g).p0p;
      // Resolve a small pressure rise before it is added to the much larger back pressure.
      pressureDifference=pb*Math.expm1(g/(g-1)*Math.log1p((g-1)*exitMach**2/2));
    }
    const backRatio=pb/p0;
    requireValue(Number.isFinite(p0)&&backRatio>0&&backRatio<1,
      'The requested mass flow is outside the pressure resolution of this model.');
    return {...x,backRatio,p0:p0/1000,nozzleSupplyPressureDifference:pressureDifference,nozzlePressureType:'Stagnation pressure',
      nozzleTemperatureType:'Stagnation temperature'};
  }
  return x;
}
