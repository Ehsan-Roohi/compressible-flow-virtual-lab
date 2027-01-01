// Stable, contextual links into the consolidated laboratory user guide.
// Route by the actual experiment and currently selected data/geometry, not by
// an example name that may be cleared after the user edits an input.
import {calculatorModes} from './appendix-calculator.js';
import {fannoRayleighMode} from './fanno-rayleigh.js?v=20261231-measures';
import {fannoSystemMode} from './fanno-system.js';
import {nozzleSolveModes} from './nozzle-book.js';
import {multiRampMode} from './multi-ramp-inlet.js?v=20261231-measures';
import {spikeInletMode} from './spike-inlet.js?v=20261231-measures';
import {ramjetMode} from './ramjet-inlet.js';
import {shockFanMode} from './shock-fan-example.js?v=20261231-measures';
import {wallCornerReflectionMode} from './wall-corner-reflection.js';

export const neuralGuideAnchors={
 cone:'scientific-ml-cone',
 'heat-friction':'scientific-ml-heat-friction',
 rayleigh:'scientific-ml-rayleigh',fanno:'scientific-ml-fanno',wall:'scientific-ml-oblique',
 oblique:'scientific-ml-oblique',tube:'scientific-ml-tube',nozzle:'scientific-ml-nozzle',
};
const calculatorAnchors=Object.fromEntries(Object.entries(calculatorModes).map(([k,v])=>[v,'guide-calculator-'+k]));
const pistonAnchors={'Shock tube':'guide-tube-shock','Single-stage piston':'guide-tube-piston-single',
 'Two-stage piston':'guide-tube-piston-two','Sinusoidal piston':'guide-tube-piston-sine','Sudden valve closure':'guide-tube-valve'};
const airfoilAnchors={'Flat plate':'guide-airfoil-flat','Connected flat plates':'guide-airfoil-connected',
 'Bent flat plate':'guide-airfoil-connected','Diamond':'guide-airfoil-diamond','Asymmetric double wedge':'guide-airfoil-asymmetric',
 'Custom panels':'guide-airfoil-custom'};

export function guideAnchor(id,x={},mode='analytical'){
 if(mode!=='analytical'&&neuralGuideAnchors[id]){
  return id==='wall'&&x.wallShape==='Expansion corner'?'scientific-ml-expansion':neuralGuideAnchors[id];
 }
 switch(id){
 case 'foundations':return calculatorAnchors[x.calculatorMode]??'guide-calculator';
 case 'balances':return 'guide-balances';
 case 'normal':return 'guide-normal';
 case 'rayleigh':
  if(x.ductProblem===fannoRayleighMode)return 'guide-two-ducts';
  if(['Reservoir-fed duct','Upstream adjustment to sonic outlet'].includes(x.ductProblem))return 'guide-rayleigh-reservoir';
  if(x.ductProblem==='Heat + shock + converging nozzle')return 'guide-rayleigh-shock';
  return 'guide-rayleigh-single';
 case 'fanno':
  if(x.ductProblem===fannoRayleighMode)return 'guide-two-ducts';
  return x.ductProblem===fannoSystemMode?'guide-fanno-system':'guide-fanno-single';
 case 'heat-friction':return x.heatedDuctModel==='Uniform heat flux'?'guide-heat-friction-flux':'guide-heat-friction-wall';
 case 'wall':
  if(x.wallShape==='Expansion corner')return 'guide-wave-expansion';
  if(x.wallShape===ramjetMode)return 'guide-wave-inlet';
  if(x.wallShape===shockFanMode)return 'guide-wave-shock-fan';
  if(x.customInteraction===multiRampMode)return x.inletTerminal===spikeInletMode?'guide-wave-spike':'guide-wave-multiple';
  if(x.wallShape==='Custom wall'){
   if(x.channelHeightInput===wallCornerReflectionMode&&x.boundaryMode==='Channel')return 'guide-wave-wall-corner';
   if(x.boundaryMode==='Channel'&&x.channelHeightInput==='Number of shock reflections')return 'guide-wave-reflection-height';
   // Examples 4/5 select existing custom wall geometries.
   const example=String(x.bookExample??'').replace(/[–−]/g,'-');
   if(['6-4','6-5'].includes(example))return 'guide-wave-interactions';
   return x.boundaryMode==='Channel'?'guide-wave-channel':'guide-wave-custom';
  }
  return 'guide-wave-compression';
 case 'collision':return 'guide-wave-interactions';
 case 'oblique':return 'guide-wave-compression';
 case 'expansion':return 'guide-wave-expansion';
 case 'tube':return pistonAnchors[x.unsteadyExperiment]??'guide-tube-shock';
 case 'nozzle':
  if(x.nozzleType==='Converging')return 'guide-nozzle-converging';
  if(x.nozzleType==='Diverging')return 'guide-nozzle-diverging';
  if(x.nozzleSolve===nozzleSolveModes[1])return 'guide-nozzle-reservoir';
  if(x.nozzleSolve===nozzleSolveModes[2])return 'guide-nozzle-design';
  return x.nozzleBackPressureInput==='Flow regime'?'guide-nozzle-regimes':'guide-nozzle-cd';
 case 'nozzle-design':return 'guide-nozzle-moc';
 case 'airfoil':return airfoilAnchors[x.airfoilShape]??'guide-airfoil';
 case 'linear':return 'guide-airfoil-methods';
 case 'critical-mach':return 'guide-critical-mach';
 case 'cone':
  if(x.bodyGeometry==='Compare both')return 'guide-body-compare';
  if(x.bodyGeometry==='Wedge'){
   if(x.nearbyWall&&x.nearbyWall!=='None')return 'guide-wedge-wall';
   if(x.wedgeBaseModel==='Corner expansions')return 'guide-wedge-base';
   return 'guide-wedge';
  }
  return 'guide-cone';
 default:return 'guide-contents';
 }
}

export const guideHref=(id,x,mode)=>'./guide.html#'+guideAnchor(id,x,mode);
