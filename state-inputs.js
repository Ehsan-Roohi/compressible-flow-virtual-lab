import {valveExperiment} from './valve-closure.js';
import {isentropic,nozzle} from './physics.js?v=20261129-absolute-back-pressure';
import {absoluteNozzleBackPressure,nozzleUsesAbsoluteBackPressure} from './nozzle-back-pressure.js?v=20261129-absolute-back-pressure';
import {isShockTube,tubeDriverGas} from './tube-input.js?v=20261201-shock-tube-gases';
const total=type=>String(type).startsWith('Stagnation');
export const stateInputDefaults={nozzlePressureType:'Stagnation pressure',nozzleTemperatureType:'Stagnation temperature',driverPressureType:'Static pressure',driverTemperatureType:'Static temperature',supplyTemperatureType:'Stagnation temperature',inverseTemperatureType:'Stagnation temperature',outletTemperatureType:'Stagnation temperature',outletPressureType:'Static pressure'};
const reference=x=>x.ductSolve==='Upstream reference + sonic outlet'||x.ductProblem==='Upstream adjustment to sonic outlet';
// Each selector belongs to one section and one dimensional quantity. Ratios keep
// their explicit numerator/denominator definitions.
export function stateInputFields(id,x,fields){
 const existing=new Set(fields.map(f=>f.key)),out=[];
 for(const f of fields){let typeKey,kind,base=f.label,def;
  if(f.stagnationOnly){out.push(f);continue;}
  if(f.key==='p1'&&!reference(x)){typeKey='inletPressureType';kind='pressure';def='Static pressure';}
  if(f.key==='T1'&&!reference(x)){typeKey='temperatureInput';kind='temperature';def='Static temperature';}
  if(f.key==='p4'){typeKey='driverPressureType';kind='pressure';def='Static pressure';}
  if(f.key==='T4'){typeKey='driverTemperatureType';kind='temperature';def='Static temperature';}
  if(f.key==='p0'){typeKey='nozzlePressureType';kind='pressure';def='Stagnation pressure';base='Inlet pressure';}
  if(f.key==='T0'){typeKey='nozzleTemperatureType';kind='temperature';def='Stagnation temperature';base='Inlet temperature';}
  if(f.key==='reservoirP0'){typeKey='reservoirPressureType';kind='pressure';def='Stagnation pressure';base=x.ductProblem==='Duct shock location'?'Duct inlet pressure':'Supply reference pressure';}
  if(f.key==='reservoirT0'){typeKey='supplyTemperatureType';kind='temperature';def='Stagnation temperature';base=x.ductProblem==='Duct shock location'?'Duct inlet temperature':'Supply reference temperature';}
  if(f.key==='inletT0'&&id==='fanno'&&!reference(x)&&!existing.has('temperatureInput')){typeKey='inverseTemperatureType';kind='temperature';def='Stagnation temperature';base='Inlet temperature';}
  if(f.key==='outletT0'){typeKey='outletTemperatureType';kind='temperature';def='Stagnation temperature';base='Outlet temperature';}
  if(f.key==='backPressure'&&(x.ductProblem==='Heat + shock + converging nozzle'||x.ductSolve==='Outlet Mach + outlet pressure'||x.ductProblem==='CD nozzle minimum supply pressure')){typeKey='outletPressureType';kind='pressure';def='Static pressure';base=id==='rayleigh'&&x.ductProblem==='Heat + shock + converging nozzle'?'Sonic nozzle exit pressure':'Outlet pressure';}
  if(!typeKey){out.push(f);continue;}
  const value=x[typeKey]??def;
  if(!existing.has(typeKey)){out.push({key:typeKey,label:base.replace(/\b(static|stagnation)\s*/ig,'').trim()+' type',value:def,options:[`Static ${kind}`,`Stagnation ${kind}`]});existing.add(typeKey);}
  // Existing forward duct controls deliberately use inletT0 instead of T1.
  out.push({...f,label:base.replace(/\b(static|stagnation)\s*/ig,'').replace(new RegExp(kind,'i'),`${total(value)?'stagnation':'static'} ${kind}`)});
 }
 if(id==='rayleigh'&&x.ductProblem==='Reservoir-fed duct'&&existing.has('reservoirP0')&&(x.reservoirPressureType==='Static pressure'||x.supplyTemperatureType==='Static temperature')&&!existing.has('supplyReferenceMach')){
  const k=out.findIndex(f=>f.key==='reservoirT0');out.splice(k,0,{key:'supplyReferenceMach',label:'Supply reference Mach',value:.4,min:.000001,max:id==='rayleigh'&&x.ductProblem==='Reservoir-fed duct'?.999999:50,step:.01,unit:'Mref'});
 }
 return out;
}
export function normalizeStateInputs(id,raw){
 if(raw._stateInputsResolved)return raw;
 let x={...raw,_stateInputsResolved:true};const g=x.gamma??1.4;
 if(['rayleigh','fanno'].includes(id))return x; // Mach may still be unknown; handled with duct equations.
 if(id==='nozzle'){
  if(nozzleUsesAbsoluteBackPressure(x))Object.assign(x,absoluteNozzleBackPressure(x));
  const M=x.nozzleType==='Diverging'?x.MIn:nozzle({...x,p0:100000,T0:400,minArea:.0006}).points[0].M;
  const iso=isentropic(M,g);
  if(x.nozzlePressureType==='Static pressure')x.p0*=iso.p0p;
  if(x.nozzleTemperatureType==='Static temperature')x.T0*=iso.T0T;
  x.nozzlePressureType='Stagnation pressure';x.nozzleTemperatureType='Stagnation temperature';return x;
 }
 if(id==='tube'&&x.unsteadyExperiment===valveExperiment){
  const R=x.R??287;
  if(total(x.temperatureInput))x.T1-=(g-1)*x.valveInletSpeed**2/(2*g*R);
  if(total(x.inletPressureType)&&x.T1>0)x.p1/=isentropic(x.valveInletSpeed/Math.sqrt(g*R*x.T1),g).p0p;
  x.inletPressureType='Static pressure';x.temperatureInput='Static temperature';
  return x;
 }
 if(id==='tube'&&isShockTube(x)){
  const R=x.R??287, u=x.tubeInitialVelocity??0;
  if(u!==0){
   const kineticTemperature=(g-1)*u*u/(2*g*R);
   if(total(x.temperatureInput))x.T1-=kineticTemperature;
   if(total(x.inletPressureType)&&x.T1>0)x.p1/=isentropic(Math.abs(u)/Math.sqrt(g*R*x.T1),g).p0p;
   if(total(x.driverTemperatureType)||total(x.driverPressureType)){
    const driver=tubeDriverGas(x);
    if(total(x.driverTemperatureType))x.T4-=u*u/(2*driver.cp);
    if(total(x.driverPressureType)&&x.T4>0)x.p4/=isentropic(Math.abs(u)/Math.sqrt(driver.gamma*driver.R*x.T4),driver.gamma).p0p;
   }
  }
  x.driverPressureType='Static pressure';x.driverTemperatureType='Static temperature';
  x.inletPressureType='Static pressure';x.temperatureInput='Static temperature';
  return x;
 }
 const M=id==='tube'?0:['foundations','airfoil','cone','linear'].includes(id)?x.M:x.M1;
 if(Number.isFinite(M)){
  const iso=isentropic(M,g);
  if(total(x.inletPressureType))x.p1/=iso.p0p;
  if(total(x.temperatureInput))x.T1/=iso.T0T;
 }
 x.inletPressureType='Static pressure';x.temperatureInput='Static temperature';
 return x;
}
