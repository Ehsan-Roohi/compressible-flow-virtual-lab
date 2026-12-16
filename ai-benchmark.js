// Compute-only browser benchmark for accepted educational comparison cases.
// Never reload weights, render a figure, or change the active inputs/results.
import {calculate} from './labs.js?v=20261215-expansion-neural';
import {aiExperiment,forwardDuct,independentDuctExperiment,mlp} from './ai-surrogates.js?v=20261216-independent-duct';
import {rayleighRatios,fannoRatios} from './physics.js';
import {referenceDuct,neuralDuct} from './duct-benchmark.js?v=20261216-independent-duct';
import {benchmarkCone} from './cone-ai.js?v=20261216-cone-boundary';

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
 // Retain the existing cone kernel benchmark; its attachment-boundary search
 // is intentionally excluded, as before.
 if(id==='cone'){
  await pause();if(cancelled())throw Error('Case changed.');
  return {...benchmarkCone(d.inputs,models,mlp),referenceLabel:'Numerical',scope:'Local cone kernels only: attachment-limit search, loading and rendering excluded.'};
 }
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
 // Match the actual accepted reference and neural/hybrid evaluation paths.
 // The neural experiment is supplied the existing reference case, exactly as
 // in Compare Methods: it is not an end-to-end independent solver timing.
 const raw=structuredClone(rawInputs),referenceInputs=structuredClone(rawInputs);
 return {...await measureComparison(()=>calculate(id,referenceInputs),()=>aiExperiment(d,models,{task,property,rawInputs:raw}),{cancelled}),
  referenceLabel:id==='heat-friction'?'Numerical':'Analytical',
  scope:'Computation paths include solution/profile preparation; neural/hybrid evaluation uses the precomputed reference. Loading and rendering excluded; not an end-to-end speedup.'};
}
