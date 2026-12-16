import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculate,defaults} from './labs.js';
import {modelNames,aiExperiment} from './ai-surrogates.js';
import {aiRayleighBenchmark,aiFannoBenchmark,aiNozzleExample,aiExpansionExamples,heatedAIExamples,coneAIExample} from './ai-examples.js';
import {chapter6BookExamples} from './chapter6-book.js';
import {benchmarkComparison,measureComparison} from './ai-benchmark.js';
const load=id=>Object.fromEntries([...modelNames(id),'manifest'].map(n=>[n,JSON.parse(fs.readFileSync(new URL('./ai-models/'+n+'.json',import.meta.url)))]));
test('Batched measurements normalize by calls and report median ratio and low-resolution null',async()=>{
 let t=0,refCalls=0,aiCalls=0;
 const b=await measureComparison(()=>{refCalls++;t+=.02;},()=>{aiCalls++;t+=.07;},{now:()=>t,wait:async()=>{},minBatchMs:1,maxBatch:256});
 assert.ok(Math.abs(b.numericalMs-.02)<1e-10);
 assert.ok(Math.abs(b.neuralMs-.07)<1e-10);
 assert.ok(Math.abs(b.speedup-.02/.07)<1e-10);
 assert.equal(b.repeats,5);assert.ok(b.refBatch>b.aiBatch);assert.ok(refCalls>0&&aiCalls>0);
 const z=await measureComparison(()=>{},()=>{},{now:()=>0,wait:async()=>{},maxBatch:2});assert.equal(z.speedup,null);
 await assert.rejects(measureComparison(()=>{},()=>{},{wait:async()=>{},cancelled:()=>true}),/Case changed/);
});
test('All supported comparison sections return local per-evaluation timings without altering accepted inputs',async()=>{
 const cases=[
  ['rayleigh',aiRayleighBenchmark.inputs],['fanno',aiFannoBenchmark.inputs],
  ['heat-friction',heatedAIExamples[0].inputs],['wall',chapter6BookExamples[1].inputs],
  ['wall',aiExpansionExamples[0].inputs],['nozzle',aiNozzleExample.inputs],
  ['tube',{tubeDomain:'Before wall reflections',tubeInput:'Chamber pressures'}],
  ['cone',coneAIExample.inputs],
 ];
 for(const [id,x] of cases){
  const inputs={...defaults(id),...x},d=calculate(id,structuredClone(inputs)),m=load(id);
  const before=JSON.stringify([inputs,d]);
  aiExperiment(d,m,{rawInputs:inputs});
  const b=await benchmarkComparison(d,m,{rawInputs:inputs});
  assert.ok(b.numericalMs>0&&b.neuralMs>0&&Number.isFinite(b.speedup),id);
  assert.equal(b.repeats,5);assert.ok(b.scope.includes('excluded'),id);
  assert.equal(JSON.stringify([inputs,d]),before,id);
 }
});
test('Forward sonic-ratio calculations compare the same one-Mach task',async()=>{
 for(const [id,x] of [['rayleigh',aiRayleighBenchmark.inputs],['fanno',aiFannoBenchmark.inputs]]){
  const inputs={...defaults(id),...x},d=calculate(id,structuredClone(inputs)),m=load(id);
  const b=await benchmarkComparison(d,m,{task:'forward',rawInputs:inputs});
  assert.match(b.scope,/Single known-Mach sonic-ratio/);assert.ok(b.numericalMs>0&&b.neuralMs>0);
 }
});
