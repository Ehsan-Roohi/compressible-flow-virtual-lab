// Shared data formulations for the isolated centered expansion.
import * as p from './physics.js';
import {requireValue,bisect} from './numerics.js';
export const expansionModes={angle:'Turn angle',pressure:'Static pressure ratio',downstream:'Downstream Mach',upstream:'Outlet Mach + turn angle'};
export function expansionFromInputs(x,g=x.gamma??1.4){
 const mode=x.expansionCornerInput??expansionModes.angle;
 if(mode===expansionModes.pressure)return {M1:x.M1,result:p.expansionFromPressureRatio(x.M1,x.expansionPressureRatio,g)};
 if(mode===expansionModes.angle)return {M1:x.M1,result:p.expansion(x.M1,p.rad(x.theta),g)};
 const M2=x.expansionOutletMach;
 requireValue(Number.isFinite(M2)&&M2>=1,'Prescribed outlet Mach must be at least 1.');
 let M1=x.M1;
 const nu2=p.prandtlMeyer(M2,g);
 if(mode===expansionModes.upstream){
  requireValue(Number.isFinite(x.theta)&&x.theta>=0,'Expansion turn must be nonnegative.');
  const target=nu2-p.rad(x.theta);
  requireValue(target>=-1e-12,'The specified turn exceeds the Prandtl–Meyer angle at the outlet Mach.');
  M1=x.theta===0?M2:target<=0?1:bisect(m=>p.prandtlMeyer(m,g)-target,1,M2).value;
  requireValue(M1<=20,'Inferred inlet Mach exceeds the laboratory inlet limit of 20.');
 }else requireValue(mode===expansionModes.downstream,'Choose a supported expansion input mode.');
 requireValue(M2>=M1,'Outlet Mach must be at least the inlet Mach in a centered expansion.');
 const nu1=p.prandtlMeyer(M1,g),T=p.isentropic(M1,g).T0T/p.isentropic(M2,g).T0T;
 return {M1,result:{M2,T,p:T**(g/(g-1)),rho:T**(1/(g-1)),p0:1,nu1,nu2,residual:mode===expansionModes.upstream?nu2-nu1-p.rad(x.theta):0}};
}
