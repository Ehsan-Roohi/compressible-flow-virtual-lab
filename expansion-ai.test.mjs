import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {defaults,calculate,inputDefinitions} from './labs.js';
import {aiExperiment,inverseExpansion,neuralExpansionNu} from './ai-surrogates.js';
import {renderNeuralField,neuralProperties} from './ai-field.js';
import {aiPlotFamilies,aiPlotChart} from './ai-plots.js';
import {createUnitView} from './unit-system.js';
import {aiExampleAllowed} from './ai-examples.js';
import {createAIInputPolicy} from './ai-inputs.js';
import {comparisonRows} from './ai-comparison.js';
import {prandtlMeyer,expansion,deg,rad} from './physics.js';
const model=JSON.parse(fs.readFileSync(new URL('./ai-models/expansion-inverse.json',import.meta.url)));
const models={'expansion-inverse':model};
const raw=overrides=>({...defaults('wall'),wallShape:'Expansion corner',M1:2,theta:20,T1:300,p1:100,expansionOutletMach:3,...overrides});
const near=(a,b,tol)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' != '+b);
test('Trained expansion inverse matches Python validation predictions, is monotone and has physical endpoints',()=>{
 for(const [i,nu] of model.verification.nu.entries())near(inverseExpansion(nu,models),model.verification.mach[i],1e-11);
 let prev=0;
 for(let i=0;i<=5000;i++){
  const m=1+49*i/5000,nn=inverseExpansion(prandtlMeyer(m),models);
  near(nn,m,2e-5);assert.ok(nn>prev);prev=nn;
 }
 assert.equal(inverseExpansion(0,models),1);
 assert.equal(inverseExpansion(prandtlMeyer(50),models),50);
 assert.throws(()=>inverseExpansion(prandtlMeyer(51),models),/50/);
 for(const m of [1,1.0001,2,3,20,50])near(inverseExpansion(neuralExpansionNu(m,models),models),m,1e-11);
});
test('All four data modes, independent prediction, paired results and learned fan fields',()=>{
 for(const mode of ['Turn angle','Static pressure ratio','Downstream Mach','Outlet Mach + turn angle']){
  const x=raw({expansionCornerInput:mode,expansionPressureRatio:.5}),d=calculate('wall',x);
  const e=aiExperiment(d,models,{rawInputs:x});
  const [a,b]=e.prediction.stations.map(z=>z.state);
  near(a.M,d.result.s1.M,5e-5);near(b.M,d.result.M2,5e-5);
  near(a.p0,b.p0,1e-10);near(a.T0,b.T0,1e-10);
  assert.ok(e.residuals[0].value<.003);
  assert.equal(e.prediction.kind,'expansion');
  assert.equal(e.metrics,model.metrics);
  const altered={...d,result:{...d.result,regions:{1:{...d.result.regions[1],M:7},2:{...d.result.regions[2],M:8}},M2:8}};
  const other=aiExperiment(altered,models,{rawInputs:x});
  assert.deepEqual(other.prediction.stations,e.prediction.stations);
  for(const s of ['SI','US'])for(const k of Object.keys(neuralProperties)){
   const f=renderNeuralField(e.prediction,k,createUnitView(s));
   assert.match(f.svg,/data-neural-contour="expansion"/);
   assert.doesNotMatch(f.svg,/NaN|Infinity|undefined/);assert.ok(Number.isFinite(f.probe(120,100)));
  }
  const plots=aiPlotFamilies(d,e,models);assert.equal(plots.length,1);
  assert.ok(aiPlotChart(plots[0],'pressureRatio','theta',false).series[0].points.length>1);
  const comparison=comparisonRows(d,e);
  if(mode==='Outlet Mach + turn angle')assert.ok(comparison.some(r=>r.label==='Inlet Mach M₁'));
  if(mode==='Turn angle')assert.ok(comparison.some(r=>r.label==='Downstream Mach M₂'));
  const keys=inputDefinitions('wall',x).map(z=>z.key);
  assert.equal(keys.includes('M1'),mode!=='Outlet Mach + turn angle');
  assert.equal(keys.includes('expansionOutletMach'),['Downstream Mach','Outlet Mach + turn angle'].includes(mode));
 }
});
test('Zero turn, large physical angle and trained limits remain distinct',()=>{
 for(const x of [raw({theta:0}),raw({theta:80}),raw({M1:1,theta:30}),raw({expansionCornerInput:'Downstream Mach',expansionOutletMach:50})]){
  const r=calculate('wall',x),e=aiExperiment(r,models,{rawInputs:x});
  assert.ok(e.prediction.stations[1].state.M>=e.prediction.stations[0].state.M);
  assert.ok(e.prediction.stations[1].state.M<=50);
  if(x.theta===0)assert.equal(e.prediction.stations[1].state.M,x.M1);
 }
 const outside=raw({expansionCornerInput:'Static pressure ratio',expansionPressureRatio:1e-9});
 assert.ok(calculate('wall',outside).result.M2>50);
 assert.throws(()=>aiExperiment(calculate('wall',outside),models,{rawInputs:outside}),/50/);
 assert.throws(()=>calculate('wall',raw({expansionCornerInput:'Outlet Mach + turn angle',theta:90})),/exceeds/);
 const policy=createAIInputPolicy(defaults);
 const original=raw({bookExample:'6–6'}),neural=policy.sync('wall',original,true);
 assert.equal(neural.wallShape,'Expansion corner');
 assert.ok(aiExampleAllowed('wall','6–6'));
});
