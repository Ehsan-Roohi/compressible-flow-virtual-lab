// Compute-only browser benchmark for accepted educational comparison cases.
// Never reload weights, render a figure, or change the active inputs/results.
import {referenceFlow,neuralFlow,flowBatchKind} from './flow-benchmark.js?v=20261217-neural-independent';
import {forwardDuct,independentDuctExperiment} from './ai-surrogates.js?v=20261217-neural-independent';
import {rayleighRatios,fannoRatios} from './physics.js';
import {referenceDuct,neuralDuct} from './duct-benchmark.js?v=20261217-neural-independent';

const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
const pause=()=>new Promise(resolve=>setTimeout(resolve,0));
const clock=()=>performance.now();

// Batch sub-millisecond evaluations to reduce browser timer quantization.
// Each path gets its own batch size, with results divided by invocation count.
export async function measureComparison(reference,neural,{repeats=5,now=clock,wait=pause,minBatchMs=8,maxBatch=256,cancelled=()=>false}={}){
 const measure=(fn,n)=>{const start=now();for(let i=0;i<n;i++)fn();return Math.max(0,now()-start);};
 const size=fn=>{
  fn(); // Warm up outside the measurements.
  let n=1;while(n<maxBatch&&measure(fn,n)<minBatchMs)n=Math.min(maxBatch,n*2);
  return n;
 };
 await wait();
 if(cancelled())throw Error('Case changed.');
 const refBatch=size(reference);await wait();if(cancelled())throw Error('Case changed.');
 const aiBatch=size(neural),ref=[],net=[];
 for(let i=0;i<repeats;i++){
  for(const [fn,n,arr] of i%2?[[neural,aiBatch,net],[reference,refBatch,ref]]:[[reference,refBatch,ref],[neural,aiBatch,net]]){
   await wait();if(cancelled())throw Error('Case changed.');
   arr.push(measure(fn,n)/n);
  }
 }
 const numericalMs=median(ref),neuralMs=median(net);
 return {numericalMs,neuralMs,speedup:numericalMs>0&&neuralMs>0?numericalMs/neuralMs:null,repeats,refBatch,aiBatch};
}

export async function benchmarkComparison(d,models,{task='inverse',property='p',rawInputs=d.inputs,cancelled=()=>false}={}){
 const id=d.id;
 if(['rayleigh','fanno'].includes(id)&&task==='forward'){
  // The sonic-ratio task predicts ratios at a single prescribed Mach,
  // not a complete duct. Measure the same task in both methods.
  const M=independentDuctExperiment(id,rawInputs,models,{task,property,profile:false}).inputs[0].exact;
  const exact=id==='rayleigh'?rayleighRatios:fannoRatios;
  return {...await measureComparison(()=>exact(M,d.gas.gamma),()=>forwardDuct(id,M,models),{cancelled}),
   referenceLabel:'Analytical',scope:'Single known-Mach sonic-ratio evaluation; no duct solve, chart sampling, loading or rendering.'};
 }
 // Duct comparison runs both endpoint/121-section paths from the raw inputs.
 if(['rayleigh','fanno'].includes(id)){
  const raw=structuredClone(rawInputs);
  return {...await measureComparison(()=>referenceDuct(id,raw,{profile:true}),()=>neuralDuct(id,raw,models,{profile:true}),{cancelled}),
   referenceLabel:'Analytical',scope:'Independent raw-input solves with inlet/outlet states and 121 axial points in both methods. Loading, chart preparation and rendering excluded.'};
 }
 const raw=structuredClone(rawInputs),kind=flowBatchKind(id,raw);
 return {...await measureComparison(()=>referenceFlow(id,raw),()=>neuralFlow(id,raw,models),{cancelled,maxBatch:kind==='cone'?1:256}),
  referenceLabel:['heat-friction','cone'].includes(id)?'Numerical':'Analytical',
  scope:'Independent raw-input full-model computations. Native field grids; loading, chart preparation, rendering'+(kind==='cone'?', and attachment-limit search':'')+' excluded.'};
}
