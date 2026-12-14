// Known-data formulations for the elementary planar compression corner.
import * as p from './physics.js';
import {bisect,requireValue} from './numerics.js';
export const compressionModes={turn:'Turn angle',wave:'Wave angle',pressure:'Static pressure ratio',downstream:'Downstream Mach'};
export function compressionAtBeta(M,beta,g,theta=p.turnAngle(M,beta,g)){
 const limits=p.shockLimit(M,g);
 requireValue(beta>=limits.mu-1e-12&&beta<=Math.PI/2+1e-12,'Wave angle must lie between the Mach angle and 90°.');
 const n=p.normalShock(Math.max(1,M*Math.sin(beta)),g);
 return {...n,beta,theta,M2:n.M2/Math.sin(beta-theta),thetaMax:limits.theta,branch:beta<=limits.beta?'weak':'strong'};
}
export function compressionFromInputs(x,g=x.gamma??1.4){
 const M=x.M1,mode=x.compressionCornerInput??compressionModes.turn;
 if(mode===compressionModes.turn)return p.obliqueShock(M,p.rad(x.theta),g,x.branch);
 const lim=p.shockLimit(M,g);let beta;
 if(mode===compressionModes.wave)beta=p.rad(x.compressionWaveAngle);
 else if(mode===compressionModes.pressure){
  const ratio=x.compressionPressureRatio;
  requireValue(Number.isFinite(ratio)&&ratio>=1&&ratio<=p.normalShock(M,g).p+1e-12,'Pressure ratio must lie between 1 and the normal-shock pressure ratio.');
  beta=Math.asin(Math.min(1,Math.sqrt(1+(g+1)/(2*g)*(ratio-1))/M));
 }else if(mode===compressionModes.downstream){
  const target=x.compressionDownstreamMach,min=p.normalShock(M,g).M2;
  requireValue(Number.isFinite(target)&&target>=min&&target<=M,'Downstream Mach must be between the normal-shock Mach and the upstream Mach.');
  beta=target===min?Math.PI/2:target===M?lim.mu:bisect(b=>{
   const n=p.normalShock(Math.max(1,M*Math.sin(b)),g);
   return n.M2/Math.sin(b-p.turnAngle(M,b,g))-target;
  },lim.mu,Math.PI/2).value;
 }else throw Error('Select a compression-corner input mode.');
 if(Math.abs(beta-lim.mu)<1e-12)beta=lim.mu;
 const theta=beta===lim.mu||beta===Math.PI/2?0:Math.max(0,p.turnAngle(M,beta,g));
 return compressionAtBeta(M,beta,g,theta);
}
