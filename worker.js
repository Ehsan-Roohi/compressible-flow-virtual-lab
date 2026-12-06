import {calculate} from './labs.js?v=20261206-nozzle-design-pressure-ratio';
import {conicalMachPlots,conicalAnglePlots} from './appendix-calculator.js?v=20261205-calculator-sonic-reference';
import {readPublishedPressure} from './critical-mach-pressure.js?v=20261201-panel-symmetric-minimum';

// Coalesce queued slider changes and discard superseded online lookups.
let solveTimer, latestRequest;
self.onmessage=({data})=>{
 if(data.coneSweep){
  const {coneSweep,thetaCone,mach,gamma}=data;
  try{
   const plots=mach===undefined?conicalMachPlots(thetaCone,gamma):conicalAnglePlots(mach,gamma);
   self.postMessage({coneSweep,plots});
  }
  catch(error){self.postMessage({coneSweep,error:error.message});}
  return;
 }
 clearTimeout(solveTimer);
 latestRequest=data.request;
 solveTimer=setTimeout(async()=>{
  try{
   const published=data.id==='critical-mach'?await readPublishedPressure(data.inputs):null;
   if(data.request!==latestRequest)return;
   self.postMessage({request:data.request,ok:true,data:calculate(data.id,data.inputs,published)});
  }catch(e){
   if(data.request===latestRequest)self.postMessage({request:data.request,ok:false,error:e.message,code:e.code??'solver-error'});
  }
 },15);
};

