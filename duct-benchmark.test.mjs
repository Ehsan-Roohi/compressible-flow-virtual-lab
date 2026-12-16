import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {defaults,calculate} from './labs.js';
import {modelNames,independentDuctExperiment,aiExperiment} from './ai-surrogates.js';
import {aiPlotFamilies,aiPlotChart} from './ai-plots.js';
import {generateDuctCases,referenceDuct,neuralDuct,runDuctBatch,batchCSV} from './duct-benchmark.js';
import {fannoExamples} from './fanno-examples.js';
const load=id=>Object.fromEntries([...modelNames(id),'manifest'].map(n=>[n,JSON.parse(fs.readFileSync(new URL('./ai-models/'+n+'.json',import.meta.url)))]));
const cases=[
 ['rayleigh',{M1:3,q:300}],['rayleigh',{M1:.5,q:100,inletPressureType:'Stagnation pressure',temperatureInput:'Stagnation temperature',inletT0:350}],
 ['rayleigh',{rayleighInput:'Heat transfer + Outlet Mach',targetMach:.93,inletT0:373.15,q:200.9}],
 ['rayleigh',{rayleighInput:'Outlet Mach',M1:1.5,targetMach:3}],['rayleigh',{rayleighInput:'Outlet pressure',M1:.5,p1:100,targetPressure:80}],
 ['rayleigh',{rayleighInput:'Heat transfer + Inlet Mach',velocityInput:'Flow speed',inletSpeed:122.5,T1:222.2,p1:68.95,q:116.3}],
 ['fanno',{M1:2,lambda:.15}],['fanno',fannoExamples[1].inputs],['fanno',fannoExamples[6].inputs],
 ['fanno',{fannoInput:'Outlet Mach + friction length',targetMach:1,inletBranch:'Supersonic',lambda:.15,frictionInput:'Dimensionless'}],
 ['fanno',{M1:2,frictionInput:'Length and friction factor',ductLength:1,hydraulicDiameter:.2,frictionFactor:.02,frictionConvention:'Darcy'}],
];
test('Independent duct inference requires no reference result and matches comparison predictions in every supported formulation',()=>{
 for(const [id,preset] of cases){
  const raw={...defaults(id),...preset},m=load(id),n=independentDuctExperiment(id,raw,m);
  const d=calculate(id,raw),c=aiExperiment(d,m,{rawInputs:raw});
  assert.deepEqual(n.prediction.stations,c.prediction.stations,id);
  assert.deepEqual(n.prediction.samples,c.prediction.samples,id);
  // A corrupt reference inlet/outlet must not propagate into either prediction.
  const bad={...d,result:{...d.result,s1:{...d.result.s1,M:4.567,T:1,p:9},s2:{...d.result.s2,M:4.123,T:2,p:8}}};
  const changed=aiExperiment(bad,m,{rawInputs:raw,charts:false});
  assert.deepEqual(n.prediction.stations,changed.prediction.stations,id);
  const f=aiPlotFamilies({id,inputs:raw,result:{},neuralOnly:true},n,m);
  assert.ok(f.length>=2);
  for(const family of f){assert.equal(family.reference.length,0);assert.ok(aiPlotChart(family,family.defaultX,family.defaultY,false)?.series.length===1);}
  const ref=referenceDuct(id,raw),net=neuralDuct(id,raw,m);
  assert.equal(ref.samples.length,121);assert.equal(net.samples.length,121);
  for(const k of ['M','T','p'])assert.ok(Math.abs(ref.stations[1].state[k]-d.result.s2[k])<1e-7*Math.max(1,d.result.s2[k]),id+' '+k);
 }
});
test('Independent duct domain checks still reject invalid cases',()=>{
 assert.throws(()=>independentDuctExperiment('rayleigh',{...defaults('rayleigh'),M1:3,q:9999},load('rayleigh')),/outside/);
 assert.throws(()=>independentDuctExperiment('fanno',{...defaults('fanno'),lambda:100},load('fanno')),/outside/);
});
test('Deterministic batch generation, matching resolutions, accepted count, finite errors and CSV',async()=>{
 for(const id of ['rayleigh','fanno']){
  assert.deepEqual(generateDuctCases(id,100),generateDuctCases(id,100));
  assert.equal(generateDuctCases(id,100).filter(x=>x.M1<1).length,50);
  const m=load(id);
  for(const profile of [false,true]){
   const result=await runDuctBatch(id,m,{count:100,profile,yieldControl:async()=>{}});
   assert.equal(result.comparable,100);assert.ok(result.classicalMs>0&&result.neuralMs>0);
   assert.ok(result.error.M.mean<.02);assert.ok(result.maxClassicalClosure<1e-8);
   assert.ok(Number.isFinite(result.maxNeuralClosure));
   if(profile)assert.ok(result.fieldMachMax<.05);
   assert.equal(batchCSV(result).split('\r\n').length,101);
  }
  await assert.rejects(runDuctBatch(id,m,{count:100,cancelled:()=>true,yieldControl:async()=>{}}),/cancelled/);
 }
});
test('Neural-only duct view bypasses the classical calculation worker',()=>{
 const app=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 assert.match(app,/if\(aiView\.mode\(id\)==='neural'&&\['rayleigh','fanno'\]\.includes\(id\)\)\{[\s\S]*?aiView\.render\(\);\s*return;\s*\}[\s\S]*?worker\.postMessage/);
});
