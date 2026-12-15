import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculate,defaults} from './labs.js';
import {aiExperiment,aiLabs,modelNames,mlp} from './ai-surrogates.js';
import {heatedNeuralProfile,heatedNetworkInputs} from './heated-friction-ai.js';
import {heatedAIExamples,aiExampleAllowed} from './ai-examples.js';
import {renderNeuralField} from './ai-field.js';
import {aiPlotFamilies,aiPlotChart} from './ai-plots.js';
import {createUnitView} from './unit-system.js';
import {guideAnchor} from './guide-routing.js';
import {fannoRatios,rayleighRatios} from './physics.js';
const id='heat-friction',models=Object.fromEntries(modelNames(id).map(n=>[n,JSON.parse(readFileSync(new URL('./ai-models/'+n+'.json',import.meta.url)))]));
const cfg=x=>({...defaults(id),...x});
test('All four trained networks, curated cases, independent neural contours and profiles',()=>{
 assert.ok(aiLabs.includes(id));assert.equal(modelNames(id).length,4);
 for(const e of [{value:'shapiro-8-9',inputs:{}},...heatedAIExamples]){
  assert.ok(aiExampleAllowed(id,e.value));
  const d=calculate(id,cfg(e.inputs)),exp=aiExperiment(d,models),pr=exp.prediction;
  assert.equal(pr.samples.length,121);assert.ok(exp.metrics.max_pointwise_relative<.001);
  // Blind weights, never replace learned outlet data with reference.
  assert.notEqual(pr.stations.at(-1).state.M,d.result.s2.M);
  assert.ok(Math.abs(pr.stations.at(-1).state.M/d.result.s2.M-1)<.001);
  for(const field of ['pressure','mach','temperature','density','speed','stagnationPressure','stagnationTemperature']){
   const f=renderNeuralField(pr,field,createUnitView('SI'),d.inputs);
   assert.match(f.svg,/data-neural-contour="duct"/);assert.ok(Number.isFinite(f.probe(400,150)));
   assert.ok(f.min<=f.max);
  }
  const plots=aiPlotFamilies(d,exp,models);
  assert.equal(plots.length,2);assert.equal(aiPlotChart(plots[0],'x','mach',false).series[0].points.length,121);
 }
 assert.equal(guideAnchor(id,{},'neural'),'scientific-ml-heat-friction');
});
test('Independent adaptive JS solver agrees on both branches, heating laws and interior stations',()=>{
 for(const M of [.3,.42,.6,.8,1.3,1.65,2.8,4])for(const wall of [false,true])for(const t of [.05,.25,.55])for(const mix of [.1,.5,.9]){
  const lam=t*mix*fannoRatios(M,1.4).F,heat=t*(1-mix)*(1/rayleighRatios(M,1.4).T0-1);
  const x=cfg({M1:M,heatedDuctModel:wall?'Constant wall temperature':'Uniform heat flux',
   heatedFrictionInput:'Friction parameter',heatedFrictionParameter:lam,heatedWallInput:'Wall temperature ratio',
   heatedWallRatio:1+heat/(-Math.expm1(-lam/2)),heatedFluxInput:'Total heat per unit mass',
   temperatureInput:'Stagnation temperature',T1:400,heatedTotalHeat:heat*1004.5*400/1000});
  const d=calculate(id,x),n=heatedNeuralProfile(x,models,mlp);
  assert.equal(d.result.status,'ok');
  for(const i of [0,30,60,90,120]){
   const m=n.samples[i].state.M,r=d.result.longitudinal[Math.round(i*200/120)].state.M;
   assert.ok(Math.abs(m/r-1)<.001, M+' '+wall+' '+t+' '+mix+' '+m+' '+r);
  }
  assert.ok(n.momentumResidual<.001);assert.ok(n.massResidual<1e-12);assert.ok(n.energyResidual<1e-12);
 }
});
test('Unsupported inputs are rejected; zero-change imposed, equivalent dimensional data preserved',()=>{
 for(const x of [{M1:.9},{M1:5},{heatedWallRatio:.5},{heatedFrictionInput:'Friction parameter',heatedFrictionParameter:4},
  {heatedDuctModel:'Uniform heat flux',heatedTotalHeat:-1}])assert.throws(()=>heatedNetworkInputs(cfg(x)));
 for(const M of [.5,2]){const x=cfg({M1:M,heatedDuctModel:'Uniform heat flux',heatedFrictionInput:'Friction parameter',heatedFrictionParameter:0,heatedTotalHeat:0});const n=heatedNeuralProfile(x,models,mlp);assert.equal(n.b.M,M);assert.equal(n.heatAdded,0);}
 const a=cfg(heatedAIExamples[0].inputs),b={...a,heatedFluxInput:'Heat per unit mass per length',heatedHeatRate:25/2,ductLength:2,hydraulicDiameter:.1,heatedFrictionInput:'Length and friction factor',frictionConvention:'Darcy',frictionFactor:.1*.1/2};
 assert.ok(Math.abs(heatedNeuralProfile(a,models,mlp).b.M-heatedNeuralProfile(b,models,mlp).b.M)<1e-12);
});
