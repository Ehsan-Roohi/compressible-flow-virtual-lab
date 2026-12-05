import {isentropic,rayleigh,rayleighRatios,state} from './physics.js?v=20261110-rayleigh-audit';
import {gas} from './numerics.js';

const openHeatLimit = 1e7; // kJ/kg, also used for the subsonic inverse input.
const allowsInletAdjustment = (mode, M) =>
 M > 1 && ['Heat transfer', 'Heat transfer + Inlet Mach'].includes(mode ?? 'Heat transfer');

export function solveRayleighInlet(x) {
 const fixed = rayleigh(x);
 if (fixed.status !== 'heat-limit' || !allowsInletAdjustment(x.rayleighInput, fixed.s1.M)) return fixed;

 const {gamma = 1.4, R = 287, q} = x;
 const {cp} = gas(gamma, R);
 const inletT0 = fixed.s1.T0;
 const outletT0 = inletT0 + q / cp;
 // On the subsonic branch, 1 − T₀/T₀* = [(1 − M²)/(1 + γM²)]².
 const deficit = Math.sqrt((q / cp) / outletT0);
 const M1 = Math.sqrt((inletT0 / outletT0) / ((1 + deficit) * (1 + gamma * deficit)));
 const inlet = isentropic(M1, gamma);
 // The pressure input sets the scale of the adjusted states.
 const p1 = x.inletPressureType === 'Stagnation pressure' ? fixed.s1.p0 / inlet.p0p : fixed.s1.p;
 const adjusted = rayleigh({...x, M1, T1: inletT0 / inlet.T0T, p1});
 return {...adjusted, inletAdjustment: {initialState: fixed.s1, heatLimit: fixed.qmax}};
}
export function rayleighHeatFromInput(x){const mode=x.rayleighInput??'Heat transfer';if(mode==='Heat transfer')return x.q*1000;const g=x.gamma??1.4,R=x.R??287,s=state(x.M1,x.T1,x.p1*1000,g,R);if(mode==='Inlet Mach + outlet stagnation temperature'){if(!(Number.isFinite(x.outletT0)&&x.outletT0>0))throw Error('Outlet stagnation temperature must be positive.');return g*R/(g-1)*(x.outletT0-s.T0);}let M;if(mode==='Sonic outlet')M=1;else if(mode==='Outlet Mach')M=x.targetMach;else {if(!(x.targetPressure>0))throw Error('Outlet pressure must be positive.');const m2=(x.p1/x.targetPressure*(1+g*x.M1*x.M1)-1)/g;if(!(m2>0))throw Error('Outlet pressure gives no positive outlet Mach.');M=Math.sqrt(m2);}if(!(Number.isFinite(M)&&M>0))throw Error('Outlet Mach must be positive.');if((x.M1-1)*(M-1)<-1e-10)throw Error('The requested outlet crosses the sonic state. Shock-free Rayleigh flow must remain on the inlet branch.');if(Math.abs(x.M1-1)<1e-10&&Math.abs(M-1)>1e-10)throw Error('For a sonic inlet, select a slightly subsonic or supersonic inlet to define the cooling branch.');return g*R/(g-1)*s.T0*(rayleighRatios(M,g).T0/rayleighRatios(x.M1,g).T0-1);}
export function rayleighInverseSupersonic({targetMach,inletBranch}){
 return targetMach>1||targetMach===1&&inletBranch==='Supersonic';
}
// Use the prescribed outlet and inlet total temperature in inverse mode.
export function rayleighHeatBounds(x){
 const g=x.gamma??1.4,R=x.R??287,cp=g*R/(g-1);
 let min,max,inputMax;
 if(x.rayleighInput==='Heat transfer + Outlet Mach'){
  const M=x.targetMach,T0=x.inletT0;
  if(!(M>0&&T0>0))return null;
  const f=rayleighRatios(M,g).T0;
  min=cp*T0*(f-1)/1000;if(M!==1)min+=Math.max(1e-9,Math.abs(min)*1e-9);
  if(rayleighInverseSupersonic(x)){
   max=cp*T0*(f/(1-1/(g*g))-1)/1000;
   max-=Math.max(1e-9,Math.abs(max)*1e-9);
  }else max=openHeatLimit;
 }else{
  let M=x.M1,T=x.T1;
  if(x.velocityInput==='Flow speed'){
   if(x.temperatureInput==='Stagnation temperature')T=x.inletT0-x.inletSpeed*x.inletSpeed/(2*cp);
   if(!(T>0))return null;
   M=x.inletSpeed/Math.sqrt(g*R*T);
  }else if(x.temperatureInput==='Stagnation temperature')T=x.inletT0/(1+(g-1)*M*M/2);
  if(!(M>0&&T>0))return null;
  const T0=T*(1+(g-1)*M*M/2),star=T0/rayleighRatios(M,g).T0;
  max=Math.max(0,cp*(star-T0)/1000);
  if(allowsInletAdjustment(x.rayleighInput,M))inputMax=Math.max(max,openHeatLimit);
  min=cp*((M>1?1-1/(g*g):0)*star-T0)/1000;
  min+=Math.max(1e-9,Math.abs(min)*1e-9);
  if(M===1)min=max=0;
 }
 return Number.isFinite(min)&&Number.isFinite(max)&&min<=max?{min,max,inputMax:inputMax??max}:null;
}
