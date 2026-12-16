import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {calculate,defaults} from './labs.js';
import {independentExperiment,aiExperiment,modelNames,aiLabs} from './ai-surrogates.js';
import {aiPlotFamilies,aiPlotChart} from './ai-plots.js';
import {renderNeuralField} from './ai-field.js';
import {createUnitView} from './unit-system.js';
import {aiNozzleExamples,aiExpansionExamples,aiWallExamples,heatedAIExamples,coneAIExample} from './ai-examples.js';
import {generateFlowCases,runFlowBatch,flowBatchCSV,referenceFlow,neuralFlow} from './flow-benchmark.js';
const load=id=>Object.fromEntries([...modelNames(id),'manifest'].map(n=>[n,JSON.parse(fs.readFileSync(new URL('./ai-models/'+n+'.json',import.meta.url)))]));
const cases=[
 ['wall',{wallShape:'Compression ramp',M1:3,theta:20,branch:'weak'}],['wall',{wallShape:'Compression ramp',M1:3,theta:20,branch:'strong'}],
 ['wall',{wallShape:'Expansion corner',M1:2,theta:20}],...aiWallExamples.map(e=>['wall',e.inputs]),...aiExpansionExamples.map(e=>['wall',e.inputs]),
 ...aiNozzleExamples.map(e=>['nozzle',e.inputs]),['nozzle',{...aiNozzleExamples[0].inputs,nozzleBackPressureInput:'Absolute pressure',nozzleAbsoluteBackPressure:300}],
 ['nozzle',{...aiNozzleExamples[0].inputs,nozzlePressureType:'Static pressure',nozzleTemperatureType:'Static temperature'}],
 ...heatedAIExamples.map(e=>['heat-friction',e.inputs]),['cone',coneAIExample.inputs],
 ['tube',{tubeDomain:'Before wall reflections',tubeInput:'Chamber pressures'}],['tube',{tubeInput:'Initial pressure ratio p₄/p₁',driverRatio:40}],['tube',{tubeInput:'Incident shock speed',tubeShockSpeed:600}],['tube',{tubeInput:'Induced gas speed',inducedSpeed:350}],
];
test('All remaining standalone neural routes yield the same predictions as Compare Methods, valid charts and contours',()=>{
 for(const [id,preset] of cases){
  const raw={...defaults(id),...preset},models=load(id),n=independentExperiment(id,raw,models),ref=calculate(id,raw),c=aiExperiment(ref,models,{rawInputs:raw});
  assert.deepEqual(n.prediction.stations,c.prediction.stations,id+JSON.stringify(preset));
  assert.deepEqual(n.prediction.samples,c.prediction.samples,id);
  assert.ok(n.rows.every(r=>Number.isFinite(r.ai)));
  const families=aiPlotFamilies({id,inputs:raw,result:{},neuralOnly:true},n,models);
  assert.ok(families.length,id);
  for(const f of families){assert.equal(f.reference.length,0);assert.ok(aiPlotChart(f,f.defaultX,f.defaultY,false));}
  const field=renderNeuralField(n.prediction,'pressure',createUnitView('SI'),raw);
  assert.ok(field&&Number.isFinite(field.min)&&Number.isFinite(field.max),id);
  const rr=referenceFlow(id,raw),nn=neuralFlow(id,raw,models);
  assert.ok(Number.isFinite(rr.metrics.M)&&Number.isFinite(nn.metrics.M));
 }
});
test('All remaining batches are deterministic, finite, accepted and export their paired metrics',async()=>{
 for(const [id,raw] of [['wall',{wallShape:'Compression ramp'}],['wall',{wallShape:'Expansion corner'}],['heat-friction',{}],['tube',{}],['nozzle',{}],['cone',{}]]){
  assert.deepEqual(generateFlowCases(id,raw,100),generateFlowCases(id,raw,100));
  const r=await runFlowBatch(id,raw,load(id),{count:100,yieldControl:async()=>{}});
  assert.equal(r.comparable,100,r.kind);assert.ok(r.error.M.mean<.02,r.kind);
  assert.ok(r.classicalMs>0&&r.neuralMs>0&&Number.isFinite(r.maxNeuralClosure));
  assert.equal(flowBatchCSV(r).split('\r\n').length,101);
  await assert.rejects(runFlowBatch(id,raw,load(id),{count:100,cancelled:()=>true,yieldControl:async()=>{}}),/cancelled/);
 }
});
test('Every AI mode uses the independent route, and unsupported cases fail without a reference',()=>{
 const app=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 assert.match(app,/if\(aiView\.mode\(id\)==='neural'&&aiLabs\.includes\(id\)\)/);
 assert.equal(aiLabs.length,8);
 assert.throws(()=>independentExperiment('cone',{...defaults('cone'),bodyGeometry:'Cone',M:6},load('cone')),/range/);
 assert.throws(()=>independentExperiment('wall',{...defaults('wall'),wallShape:'Custom wall'},load('wall')),/compression ramp/);
 assert.throws(()=>independentExperiment('nozzle',{...defaults('nozzle'),areaRatio:3,backRatio:.1},load('nozzle')),/internal-shock/);
});
test('Unknown expansion inlet uses each method’s solved Mach to convert prescribed stagnation data',()=>{
 const raw={...defaults('wall'),wallShape:'Expansion corner',expansionCornerInput:'Outlet Mach + turn angle',expansionOutletMach:3,theta:20,M1:6,p1:500,T1:400,inletPressureType:'Stagnation pressure',temperatureInput:'Stagnation temperature'};
 const m=load('wall'),d=calculate('wall',raw),n=independentExperiment('wall',raw,m);
 for(const s of [d.result.regions[1],n.prediction.stations[0].state]){
  assert.ok(Math.abs(s.p0-500000)<1e-6);assert.ok(Math.abs(s.T0-400)<1e-8);
 }
});

test('Comparison finishes inference before reading the reference and preserves standalone results',()=>{
 for(const [id,preset] of [...cases,['oblique',{M1:3,theta:20}],['rayleigh',{M1:3,q:300}],['fanno',{M1:2,lambda:.15}]]){
  const raw={...defaults(id),...preset},models=load(id),ref=calculate(id,raw);
  const standalone=independentExperiment(id,raw,models,{charts:false});
  let accessed=false,started=false;
  const guardedModels=new Proxy(models,{get(target,key){
   assert.equal(accessed,false,id+' evaluated a model after reading the reference');
   started=true;
   return target[key];
  }});
  const guardedRef={...ref,get result(){
   assert.ok(started,id+' read a reference before inference');
   accessed=true;
   return ref.result;
  }};
  const compared=aiExperiment(guardedRef,guardedModels,{rawInputs:raw,charts:false});
  assert.ok(accessed);
  assert.deepEqual(compared.rows.map(r=>r.ai),standalone.rows.map(r=>r.ai));
  assert.deepEqual(compared.residuals,standalone.residuals);
  assert.deepEqual(compared.prediction.stations,standalone.prediction.stations);
  assert.deepEqual(compared.rows,aiExperiment(ref,models,{rawInputs:raw}).rows);
 }
});
