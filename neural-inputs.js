// Input-only conversions for the supported fixed-air neural laboratory cases.
// They never invoke a solved reference case, a shock-location root or an
// exact tube Riemann solution.
import * as p from './physics.js';
import {tubeDriverGas} from './tube-input.js';
import {normalizeStateInputs} from './state-inputs.js';
const G=1.4,R=287;
const require=(condition,message)=>{if(!condition)throw Error(message);};
export function neuralNozzleInputs(raw){
 const x=raw,Ae=x.areaRatio;
 require(['cd','Converging–diverging'].includes(x.nozzleType)&&x.nozzleSolve==='Specified back pressure','Select a converging–diverging laboratory nozzle and specified back pressure.');
 require(Number.isFinite(Ae)&&Ae>=1.5&&Ae<=5,'The nozzle model requires 1.5 ≤ Aₑ/Aₜ ≤ 5.');
 // The choked upstream inlet area is fixed by the laboratory geometry.
 const inletMach=p.machFromArea(2.2,'subsonic',G),iso=p.isentropic(inletMach,G);
 const p0=x.p0*1000*(x.nozzlePressureType==='Static pressure'?iso.p0p:1),
  T0=x.T0*(x.nozzleTemperatureType==='Static temperature'?iso.T0T:1),minArea=(x.minAreaCm2??6)*1e-4;
 require([p0,T0,minArea].every(v=>Number.isFinite(v)&&v>0),'Inlet pressure, temperature and throat area must be positive.');
 const known=x.nozzleBackPressureInput==='Flow regime'&&x.nozzleFlowRegime==='Internal normal shock · specified section';
 let pb;
 if(x.nozzleBackPressureInput==='Flow regime'){
  require(known||x.nozzleFlowRegime==='Internal normal shock','Only an internal normal shock is supported.');
  if(!known){const lim=p.cdNozzlePressureRatios(Ae,G);pb=(lim.exitShock+lim.onset)/2;}
 }else if(x.nozzleBackPressureInput==='Absolute pressure')pb=x.nozzleAbsoluteBackPressure*1000/p0;
 else {require(!x.nozzleBackPressureInput||x.nozzleBackPressureInput==='Pressure ratio','Choose a supported pressure input.');pb=x.backRatio;}
 if(!known)require(Number.isFinite(pb)&&pb>0&&pb<=1,'Require a positive back-pressure ratio not greater than one.');
 return {Ae,p0,T0,minArea,known,pb};
}
export function neuralTubeInputs(raw){
 require(raw.unsteadyExperiment==='Shock tube'&&raw.tubeSolutionMethod!=='Linearized','Only the nonlinear initial shock-tube Riemann problem is supported.');
 const x=normalizeStateInputs('tube',{...raw,_stateInputsResolved:false,gamma:G,R});
 const driver=tubeDriverGas(x);
 require(Math.abs(driver.gamma-G)<1e-10&&Math.abs(driver.R-R)<1e-10,'The neural model requires equal air properties in both chambers.');
 require([x.p1,x.T1,x.T4].every(v=>Number.isFinite(v)&&v>0),'Positive initial chamber pressure and temperatures are required.');
 require(Number.isFinite(x.tubeInitialVelocity??0),'Initial velocity must be finite.');
 return x;
}
export function neuralInlet(id,raw,M){
 // Normalize dimensional inlet data from the specified or *predicted* Mach.
 // A normalized fallback has static fields/flags already.
 // The ratio-only oblique form omits dimensional inlet fields. Use the
 // same display scales as the wall form, shared by both benchmark paths.
 if(id==='oblique')raw={...raw,T1:raw.T1??300,p1:raw.p1??101};
 return normalizeStateInputs(id,{...raw,_stateInputsResolved:false,...(id==='cone'?{M}:{M1:M}),gamma:G,R});
}
