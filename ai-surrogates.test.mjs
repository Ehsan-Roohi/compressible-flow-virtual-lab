import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculate,defaults} from './labs.js';
import {chapter6BookExamples} from './chapter6-book.js';
import {aiExperiment,modelNames,inverseDuct,inverseOblique,inverseNozzle,inverseTube,forwardDuct,forwardOblique} from './ai-surrogates.js';
import {shockLimit,rayleighRatios,fannoRatios} from './physics.js';
import {chartSVG} from './graphics.js';
import {createUnitView} from './unit-system.js';
const load=id=>Object.fromEntries([...modelNames(id),'manifest'].map(n=>[n,JSON.parse(fs.readFileSync(new URL('./ai-models/'+n+'.json',import.meta.url)))]));
const near=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),`${a} != ${b}`);
const run=(id,x={})=>calculate(id,{...defaults(id),...x});
test('Browser inference reproduces independently calculated Python neural outputs for each exported benchmark',()=>{
 for(const [id,key] of [['rayleigh','Rayleigh inverse'],['fanno','Fanno inverse'],['oblique','Oblique inverse'],['nozzle','Nozzle inverse'],['tube','Shock tube implicit']]){
  const m=load(id),v=m.manifest.verification[key];
  for(let i=0;i<v.x.length;i++){
   const [a,b]=v.x[i],y=v.y[i],branch=b<.5?'subsonic':'supersonic';
   if(id==='oblique'){const pred=inverseOblique(a,b,m);pred.forEach((z,j)=>near(z,y[j]));}
   else near(id==='rayleigh'?inverseDuct(id,a,branch,m):id==='fanno'?inverseDuct(id,a*a,branch,m):id==='nozzle'?inverseNozzle(a,b,m):inverseTube(Math.exp(a),Math.exp(b),m),y);
  }
 }
});
test('Both duct branches and exact sonic limits stay admissible; forward ratios have physically constrained friction',()=>{
 for(const kind of ['rayleigh','fanno']){
  const m=load(kind),fk=kind==='rayleigh'?rayleighRatios:fannoRatios,key=kind==='rayleigh'?'T0':'F';
  for(const [M,branch] of [[.4,'subsonic'],[3,'supersonic']]){
   const y=inverseDuct(kind,fk(M)[key],branch,m);
   assert.ok(Math.abs(y-M)<.02);
   assert.ok(M<1?y<1:y>1);
  }
  for(const b of ['subsonic','supersonic'])assert.equal(inverseDuct(kind,kind==='rayleigh'?1:0,b,m),1);
  for(const M of [.2,.999,1,1.001,5]){
   const values=forwardDuct(kind,M,m);assert.ok(Object.values(values).every(v=>v>=0&&Number.isFinite(v)));
   if(kind==='fanno'&&M===1)assert.equal(values.F,0);
  }
  assert.throws(()=>forwardDuct(kind,6,m),/0.2/);
 }
 const models=load('oblique'),M=3,lim=shockLimit(M);
 assert.equal(forwardOblique(M,lim.mu,models),0);
 assert.equal(forwardOblique(M,Math.PI/2,models),0);
});
test('Every supported integrated lab produces independent comparison rows, closure residuals and finite charts',()=>{
 const cases=[['rayleigh',{}],['fanno',{}],['wall',chapter6BookExamples[1].inputs],
  ['nozzle',{areaRatio:3,backRatio:.6}],['tube',{tubeDomain:'Finite tube · closed ends',tubeInput:'Chamber pressures'}]];
 for(const [id,x] of cases){
  const d=run(id,x),before=JSON.stringify(d.result),m=load(id),a=aiExperiment(d,m);
  assert.ok(a.rows.length>=5,id);assert.ok(a.rows.some(r=>r.ai!==r.exact),id);
  assert.ok(a.residuals.every(r=>Number.isFinite(r.value)&&r.value>=0));
  assert.ok(a.metrics.rel_l2<.01);
  assert.ok(a.chart.series[0].points.length>100);
  assert.doesNotMatch(chartSVG(a.chart).svg,/NaN|undefined|Infinity/);
  assert.doesNotMatch(chartSVG(createUnitView('US').plot({chart:a.chart}).chart).svg,/NaN|undefined|Infinity/);
  assert.equal(JSON.stringify(d.result),before,'Reference state must not be mutated.');
  if(id==='rayleigh'||id==='fanno')assert.ok(aiExperiment(d,m,{task:'forward'}).rows.length>=5);
 }
});
test('AI rejects unsupported gases, regime and geometry instead of extrapolating',()=>{
 assert.throws(()=>aiExperiment(run('rayleigh',{fluid:'Helium (He)',gamma:1.667,R:2076.9}),load('rayleigh')),/γ = 1.4/);
 assert.throws(()=>aiExperiment(run('wall',chapter6BookExamples.find(e=>e.number===6).inputs),load('wall')),/compression ramp/);
 assert.throws(()=>aiExperiment(run('nozzle',{areaRatio:3,backRatio:.1}),load('nozzle')),/internal normal shock/);
 assert.throws(()=>inverseNozzle(6,.5,load('nozzle')),/1.5/);
 assert.throws(()=>inverseTube(301,1,load('tube')),/300/);
 assert.throws(()=>inverseOblique(3,.99,load('oblique')),/0.96/);
 assert.throws(()=>inverseDuct('fanno',100,'supersonic',load('fanno')),/outside/);
});
test('AI modes and validation card are integrated independently of the existing analytical result lifecycle',()=>{
 const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8'),app=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 for(const m of ['analytical','neural','compare'])assert.match(html,new RegExp('data-ai-method="'+m+'"'));
 for(const id of ['aiMethodTabs','aiPanel','aiSummary'])assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(app,/current=null;aiView\.render\(\)/);
 assert.match(app,/updatePlotChoices\(\);renderCompare\(\);aiView\.render\(\)/);
});
