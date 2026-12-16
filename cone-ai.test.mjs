import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculate,defaults,inputDefinitions} from './labs.js';
import {cone} from './cone.js';
import {normalShock} from './physics.js';
import {aiExperiment,aiLabs,modelNames,mlp} from './ai-surrogates.js';
import {coneNeuralProfile,coneTrainingBounds,benchmarkCone} from './cone-ai.js';
import {renderNeuralField} from './ai-field.js';
import {coneGeometry} from './cone-probe.js';
import {aiPlotFamilies,aiPlotChart} from './ai-plots.js';
import {createUnitView} from './unit-system.js';
import {createAIInputPolicy,restrictAIInputFields} from './ai-inputs.js';
import {aiExampleAllowed,coneAIExample} from './ai-examples.js';
const models=Object.fromEntries(modelNames('cone').map(n=>[n,JSON.parse(readFileSync(new URL('./ai-models/'+n+'.json',import.meta.url),'utf8'))]));
const base={...defaults('cone'),bodyGeometry:'Cone',M:2,thetaCone:9,p1:7,T1:217};
test('Cone neural model uses independently trained angle/field weights and rejects extrapolation',()=>{
 assert.ok(aiLabs.includes('cone'));assert.equal(modelNames('cone').length,2);
 assert.ok(models['cone-field'].metrics.max_pointwise_relative<.001);
 for(const x of [{M:1.7},{M:4.1},{thetaCone:6.9},{thetaCone:21},{bodyGeometry:'Wedge'},{alpha:2}])
  assert.throws(()=>coneNeuralProfile({...base,...x},models,mlp));
});
test('Neural polar velocity and shock angle agree with adaptive Taylor–Maccoll over the trained domain',()=>{
 for(const M of [1.8,2,2.8,4])for(const thetaCone of [7,9,13,20]){
  const ref=cone({M,thetaCone}),n=coneNeuralProfile({...base,M,thetaCone},models,mlp),s=n.scene;
  assert.ok(Math.abs(s.beta/ref.beta-1)<.0001);assert.notEqual(s.beta,ref.beta);
  for(const p of s.history){
   const f=(s.beta-p.theta)/(s.beta-s.thetaCone);
   const a=ref.beta+(ref.thetaCone-ref.beta)*f;
   let j=0;while(j<ref.history.length-2&&ref.history[j+1].theta>a)j++;
   const [l,r]=ref.history.slice(j,j+2),t=(l.theta-a)/(l.theta-r.theta),m=l.M+t*(r.M-l.M);
   assert.ok(Math.abs(p.M/m-1)<.0015,`M=${M} theta=${thetaCone} position=${f} discrepancy=${p.M/m-1}`);
  }
  assert.equal(s.surface.vt,0);
  const jump=normalShock(M*Math.sin(s.beta),1.4);assert.ok(Math.abs(s.history[0].p/jump.p-1)<1e-12);assert.ok(Math.abs(s.history[0].T/jump.T-1)<1e-12);assert.ok(n.radialResidual<.02&&n.angularResidual<.02);
 }
});
test('Neural contour, probe, plots and comparison contain predicted states',()=>{
 for(const x of [base,{...base,...coneAIExample.inputs}]){
  const d=calculate('cone',x),exp=aiExperiment(d,models),pr=exp.prediction;
  assert.ok(pr.scene.history.length===121);assert.notEqual(pr.scene.surface.M,d.result.surface.M);
  const g=coneGeometry(pr.scene),a=(pr.scene.beta+pr.scene.thetaCone)/2;
  for(const key of ['pressure','mach','temperature','density']){
   const f=renderNeuralField(pr,key,createUnitView('SI'),x);
   assert.match(f.svg,/data-neural-contour="cone"/);assert.ok(Number.isFinite(f.probe(g.x+40,g.y+40*Math.tan(a))));
   assert.equal(f.probe(g.x+40,g.y),null);
  }
  const families=aiPlotFamilies(d,exp,models);
  assert.ok(families.length);assert.equal(aiPlotChart(families[0],'theta','M',false).series[0].points.length,121);
  assert.ok(exp.shockMetrics);assert.ok(exp.rows.length>8);
 }
});
test('Only compatible cone examples and geometry remain in AI views; wedge case is restored',()=>{
 assert.ok(aiExampleAllowed('cone','10-1'));assert.ok(aiExampleAllowed('cone',coneAIExample.value));
 assert.equal(aiExampleAllowed('cone','wedge-drag'),false);
 const p=createAIInputPolicy(defaults),w={...base,bodyGeometry:'Wedge',M:5};
 const q=p.sync('cone',w,true);assert.equal(q.bodyGeometry,'Cone');assert.equal(q.M,2);
 const f=restrictAIInputFields('cone',inputDefinitions('cone',q));assert.deepEqual(f.find(z=>z.key==='bodyGeometry').options,['Cone']);
 assert.deepEqual(p.sync('cone',q,false),w);
});

test('Cone comparison benchmark measures each kernel and reports a finite local timing ratio',()=>{const t=benchmarkCone(base,models,mlp,{repeats:3});assert.ok(t.numericalMs>0&&t.neuralMs>0&&t.speedup>0);assert.equal(t.repeats,3);});
