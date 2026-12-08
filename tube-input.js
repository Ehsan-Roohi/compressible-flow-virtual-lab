import {normalShock,shockTube} from './physics.js';
import {gas,positive,requireValue} from './numerics.js';
import {gasInfo,gasInputFields,gasNames,selectGas} from './gas-properties.js';

const sameAsDriven='Same as driven gas';
export const tubeGasDefaults={driverGas:sameAsDriven,driverGamma:1.4,driverR:287};
export const isShockTube=x=>!['Single-stage piston','Two-stage piston','Sinusoidal piston','Sudden valve closure'].includes(x.unsteadyExperiment);

export function tubeDriverGas(x){
 const name=x.driverGas??sameAsDriven;
 if(name===sameAsDriven)return gasInfo(x);
 return gasInfo(selectGas({gamma:x.driverGamma??1.4,R:x.driverR??287},name));
}

export function tubeGasFields(x){
 const [driven,gamma,R]=gasInputFields(x);
 return [
  {...driven,label:'Driven gas'},
  {...gamma,label:'Driven specific heat ratio'},
  {...R,label:'Driven specific gas constant'},
  {key:'driverGas',label:'Driver gas',value:sameAsDriven,options:[sameAsDriven,...gasNames]},
  ...(x.driverGas==='Custom gas'?[
   {...gamma,key:'driverGamma',label:'Driver specific heat ratio',readOnly:false},
   {...R,key:'driverR',label:'Driver specific gas constant',readOnly:false}
  ]:[])
 ];
}

export const tubeShockSpeedMode='Incident shock speed';
export const tubeModes=['Chamber pressures','Initial pressure ratio p₄/p₁','Shock pressure ratio p₂/p₁','Induced gas speed',tubeShockSpeedMode];
export const tubeFields=[
 {key:'tubeInput',label:'Known data',value:tubeModes[0],options:tubeModes},
 {key:'tubeInitialVelocity',label:'Initial gas velocity · both chambers',value:0,min:-3000,max:3000,step:1,unit:'m/s',help:'Signed velocity in the laboratory frame. Positive is toward the driven chamber; negative is toward the driver.'},
 {key:'driverRatio',label:'Initial driver-to-driven pressure ratio',value:40,min:1.000001,max:1e8,step:.1,unit:'p₄/p₁',help:'Initial chamber pressures before diaphragm rupture; this is not the shock pressure ratio.'},
 {key:'shockRatio',label:'Pressure ratio across the incident shock',value:10,min:1.000001,max:10000,step:.1,unit:'p₂/p₁',help:'Post-shock pressure divided by initial driven pressure. The required driver pressure depends on the driver gas and temperature.'},
 {key:'tubeShockSpeed',label:'Incident shock speed · laboratory frame',value:600,min:-3000,max:10000,step:1,unit:'m/s'},
 {key:'inducedSpeed',label:'Gas velocity behind the shock · laboratory frame',value:150,min:-3000,max:10000,step:1,unit:'m/s',help:'Signed downstream gas velocity. It must exceed the initial gas velocity to produce this compression shock.'}
];

export function resolveTubeInputs(raw){
 const x={...raw},mode=x.tubeInput??tubeModes[0],g=x.gamma??1.4,R=x.R??287;
 gas(g,R);positive(x.p1,'Driven pressure');positive(x.T1,'Driven temperature');positive(x.T4,'Driver temperature');
 const driver=tubeDriverGas(x);
 x.tubeInitialVelocity??=0;
 requireValue(Number.isFinite(x.tubeInitialVelocity),'Initial gas velocity must be finite.');
 requireValue(tubeModes.includes(mode),'Choose a supported shock-tube input mode.');
 if(mode===tubeModes[1]){
  requireValue(Number.isFinite(x.driverRatio)&&x.driverRatio>1,'Require initial pressure ratio p₄/p₁ > 1.');
  x.p4=x.p1*x.driverRatio;
 }else if(mode!==tubeModes[0]){
  if(mode===tubeModes[3]||mode===tubeShockSpeedMode){
   const a1=Math.sqrt(g*R*x.T1);
   let Ms;
   if(mode===tubeShockSpeedMode){
    Ms=(x.tubeShockSpeed-x.tubeInitialVelocity)/a1;
    requireValue(Number.isFinite(Ms)&&Ms>1,'The incident shock speed relative to the upstream gas must exceed the local speed of sound.');
   }else{
    const velocityRise=x.inducedSpeed-x.tubeInitialVelocity;
    positive(velocityRise,'Induced gas speed minus initial gas velocity');
    const q=(g+1)*velocityRise/(4*a1);
    Ms=q+Math.hypot(1,q);
   }
   x.shockRatio=1+2*g/(g+1)*(Ms*Ms-1);
  }
  const r=x.shockRatio;
  requireValue(Number.isFinite(r)&&r>1,'Require shock pressure ratio p₂/p₁ > 1.');
  const Ms=Math.sqrt(1+(g+1)/(2*g)*(r-1)),n=normalShock(Ms,g);
  const u=Ms*Math.sqrt(g*R*x.T1)*(1-1/n.rho),a4=Math.sqrt(driver.gamma*driver.R*x.T4);
  const expansionFactor=1-(driver.gamma-1)*u/(2*a4);
  requireValue(expansionFactor>0,'This shock exceeds the expansion velocity available from the driver gas. Increase the driver temperature or reduce the requested shock ratio / induced gas speed.');
  x.p4=x.p1*r/expansionFactor**(2*driver.gamma/(driver.gamma-1));
 }
 requireValue(Number.isFinite(x.p4)&&x.p4>x.p1,'Require finite driver pressure p₄ > p₁.');
 return x;
}

export function solveTube(raw){
 const inputs=resolveTubeInputs(raw),g=inputs.gamma??1.4,R=inputs.R??287;
 const driverGas=tubeDriverGas(inputs);
 const result=shockTube({...inputs,p1:inputs.p1*1000,p4:inputs.p4*1000,gamma1:g,gamma4:driverGas.gamma,R1:R,R4:driverGas.R});
 const initialVelocity=inputs.tubeInitialVelocity;
 const relativeShockSpeed=result.shockSpeed;
 // A common initial velocity translates the Riemann solution; wave-relative jumps and thermodynamic states are unchanged.
 return {inputs,driverGas,result:{...result,initialVelocity,relativeShockSpeed,
  head:result.head+initialVelocity,tail:result.tail+initialVelocity,
  contact:result.contact+initialVelocity,u:result.u+initialVelocity,
  shockSpeed:relativeShockSpeed+initialVelocity}};
}

export function postShockMachRows(label,upstreamVelocity,downstreamVelocity,downstreamSoundSpeed){
 return [
  [`${label} · laboratory`,Math.abs(downstreamVelocity)/downstreamSoundSpeed],
  [`${label} · relative to upstream gas`,Math.abs(downstreamVelocity-upstreamVelocity)/downstreamSoundSpeed]
 ];
}

export function tubeExpansionSound(incident,gamma,xi){
 return (2*incident.a4+(gamma-1)*(incident.initialVelocity-xi))/(gamma+1);
}

export function tubeSimilarityProfile(x,incident,driver){
 const pressure4=x.p4*1000,pressure1=x.p1*1000,initialVelocity=incident.initialVelocity;
 const g1=x.gamma??1.4,R1=x.R??287,g4=driver.gamma,R4=driver.R;
 const state=(p,rho,u,gamma,R)=>({p,rho,u,T:p/(rho*R),M:Math.abs(u)/Math.sqrt(gamma*p/rho),gamma,R});
 const initialDriver=state(pressure4,pressure4/(R4*x.T4),initialVelocity,g4,R4);
 const initialDriven=state(pressure1,pressure1/(R1*x.T1),initialVelocity,g1,R1);
 const expanded=state(incident.p,incident.rho3,incident.u,g4,R4);
 const shocked=state(incident.p,incident.rho2,incident.u,g1,R1);
 return xi=>{
  if(xi<incident.head)return initialDriver;
  if(xi<incident.tail){
   const sound=tubeExpansionSound(incident,g4,xi),ratio=sound/incident.a4;
   return state(pressure4*ratio**(2*g4/(g4-1)),initialDriver.rho*ratio**(2/(g4-1)),xi+sound,g4,R4);
  }
  if(xi<incident.contact)return expanded;
  return xi<incident.shockSpeed?shocked:initialDriven;
 };
}
