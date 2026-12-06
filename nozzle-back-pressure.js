import {areaMach,isentropic,machFromArea,nozzle} from './physics.js?v=20261129-absolute-back-pressure';
import {bisect,positive,requireValue} from './numerics.js';

export const nozzleBackPressureInputs={ratio:'Pressure ratio',absolute:'Absolute pressure',regime:'Flow regime',inletMach:'Inlet Mach number'};
export const nozzleFlowRegimes={
 design:'Supersonic exit · perfectly expanded',
 exitShock:'Normal shock at exit',
 internalShock:'Internal normal shock',
 knownShock:'Internal normal shock · specified section',
 onset:'Sonic throat · subsonic exit',
};
export const nozzleBackPressureBranches={choked:'Choked flow',unchoked:'Unchoked or no flow'};

export function nozzleHasSpecifiedBackPressure({nozzleType,nozzleSolve,outletCondition}){
 if(nozzleType==='Diverging')return outletCondition==='Specified back pressure';
 return nozzleType==='Converging'||(nozzleSolve??'Specified back pressure')==='Specified back pressure';
}

export function nozzleUsesAbsoluteBackPressure(x){
 return nozzleHasSpecifiedBackPressure(x)&&x.nozzleBackPressureInput===nozzleBackPressureInputs.absolute;
}

export function nozzleUsesInletMach(x){
 return x.nozzleType==='Converging'&&x.nozzleBackPressureInput===nozzleBackPressureInputs.inletMach;
}

export function nozzleUsesFlowRegime(x){
 return x.nozzleType==='Converging–diverging'&&nozzleHasSpecifiedBackPressure(x)&&x.nozzleBackPressureInput===nozzleBackPressureInputs.regime;
}

export function nozzleUsesKnownShock(x){
 return nozzleUsesFlowRegime(x)&&x.nozzleFlowRegime===nozzleFlowRegimes.knownShock;
}

const same=(a,b)=>Number.isFinite(b)&&Math.abs(a-b)<=64*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
function snapRatio(ratio,reference){
 return [1,reference.onset,reference.exitShock,reference.inletShock,reference.design]
  .find(limit=>same(ratio,limit))??ratio;
}

export function absoluteNozzleBackPressure(x){
 const {gamma=1.4,p0:inletPressure,nozzleAbsoluteBackPressure:backPressure}=x;
 positive(inletPressure,'Inlet pressure');
 positive(backPressure,'Back pressure');
 const reference=nozzle({...x,p0:100000,T0:400,minArea:.0006,backRatio:1,outletCondition:'Matched isentropic'});
 const staticInlet=x.nozzlePressureType==='Static pressure';
 if(!staticInlet||reference.nozzleType==='diverging'){
  const stagnationPressure=staticInlet?inletPressure*isentropic(reference.inletMach,gamma).p0p:inletPressure;
  return {backRatio:snapRatio(backPressure/stagnationPressure,reference)};
 }

 const inletArea=reference.points[0].A;
 const inletToExitArea=inletArea/reference.exitAreaRatio;
 const onset=reference.onset;
 // On the unchoked branch, pₑ = pᵦ and the exit Mach follows from pᵦ/p₀.
 // The common critical area sets the corresponding inlet Mach.
 const inletTotalToStatic=ratio=>{
  if(ratio===1)return 1;
  const exitMach=Math.sqrt(2/(gamma-1)*(ratio**(-(gamma-1)/gamma)-1));
  const inletMach=machFromArea(Math.max(1,inletToExitArea*areaMach(exitMach,gamma)),'subsonic',gamma);
  return isentropic(inletMach,gamma).p0p;
 };
 const onsetTotalRatio=isentropic(machFromArea(inletArea,'subsonic',gamma),gamma).p0p;
 const onsetPressureRatio=onset*onsetTotalRatio;
 const target=backPressure/inletPressure;
 const {choked,unchoked}=nozzleBackPressureBranches;
 requireValue(!(same(inletToExitArea,1)&&same(target,1)),
  'Equal inlet and exit areas at equal static pressures admit a range of flow rates. Use the pressure ratio to select a flow state.');
 if(same(target,onsetPressureRatio))return {backRatio:onset,nozzleBackPressureBranch:choked};

 const candidates=[];
 // Once choked, the inlet Mach and its stagnation pressure are fixed by Aᵢ/Aₜ.
 if(target<onsetPressureRatio)candidates.push({ratio:snapRatio(target/onsetTotalRatio,reference),branch:choked});
 const canBeUnchoked=target>Math.min(1,onsetPressureRatio)&&target<Math.max(1,onsetPressureRatio);
 if(canBeUnchoked||same(target,1)){
  const ratio=same(target,1)?1:bisect(r=>r*inletTotalToStatic(r)-target,onset,1,{ftol:2*Number.EPSILON}).value;
  candidates.push({ratio,branch:unchoked});
 }
 requireValue(candidates.length,
  'This back pressure and inlet static pressure admit no forward flow state for the specified nozzle geometry.');
 const choice=candidates.find(candidate=>candidate.branch===x.nozzleBackPressureBranch)??candidates[0];
 return {backRatio:choice.ratio,nozzleBackPressureBranch:choice.branch,nozzleBackPressureAmbiguous:candidates.length>1};
}
