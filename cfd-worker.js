// Runs the CFD solver beside the page: {start:{run,problem,level}} begins a run and ends the one before, {stop:true} ends
// it early. The answers tell how far the run is; from time to time, and at the end of every mesh, they carry the field.
import {cfdRun} from './cfd-solver.js?v=20261231-cfd';
import {criticalRun} from './cfd-naca.js?v=20261231-cfd';
import {tubeRun} from './cfd-tube.js?v=20261231-cfd';

const channel=new MessageChannel(),rest=()=>new Promise(resolve=>{channel.port1.onmessage=resolve;channel.port2.postMessage(0);});
let active=0,stopped=false;
self.onmessage=async({data})=>{
 if(data.stop){stopped=true;return;}
 const {run,problem,level}=data.start,began=performance.now(),seconds=()=>(performance.now()-began)/1000;active=run;stopped=false;let paused=began;
 // other messages are read between two steps; says whether the run goes on
 const go=async()=>{paused=performance.now();await rest();return active===run&&!stopped;};
 try{
  if(problem.unsteady){ // every frame of the waves in a tube is sent
   for(const {n:cells,steps,frame,frames,checks,counts,done=false} of tubeRun(problem,level)){
    self.postMessage({run,level,cells,steps,frame,frames,checks,counts,done,seconds:seconds()},[frame.x,frame.r,frame.u,frame.p].map(list=>list.buffer));
    if(!done&&performance.now()-paused>60&&!await go()){if(active===run)self.postMessage({run,level,cells,steps,frames,checks,counts,done:true,stopped,seconds:seconds()});return;}
   }
   return;
  }
  let last=null,sent=0;const {free}=problem.mesh;
  const report=done=>{
   const {solver,history,level,iteration,total,error,balance,settled,drift,search}=last,field=[solver.r,solver.u,solver.v,solver.p,solver.wallPressure].map(list=>Float32Array.from(list));
   const {nj,Y}=solver.mesh.parts[free?.band??0],edge=free&&Float64Array.from({length:solver.mesh.ni+1},(_,i)=>Y[i*(nj+1)+nj]); // where the free edge of a jet lies
   self.postMessage({run,level,iteration,total,error,balance,settled,drift,search,edge,done,stopped,cells:solver.n,seconds:seconds(),history:history.slice(sent),field},field.map(list=>list.buffer));sent=history.length;
  };
  for(last of (problem.search?criticalRun:cfdRun)(problem,level,{every:5})){
   if(last.done)return report(true);
   if(last.settled||performance.now()-paused>200){report(false);if(!await go())break;}
  }
  if(active===run)report(true);
 }catch(error){if(active===run)self.postMessage({run,failed:error.message});}
};
