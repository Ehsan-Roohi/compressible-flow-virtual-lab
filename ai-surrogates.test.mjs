import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {calculate,defaults,inputDefinitions} from './labs.js';
import {chapter6BookExamples} from './chapter6-book.js';
import {aiExampleAllowed,aiNozzleExample,aiNozzleExamples,aiNozzleFlowRegimeExample,aiWallExamples,aiExpansionExamples,aiRayleighBenchmark,aiFannoBenchmark} from './ai-examples.js';
import {fannoExamples} from './fanno-examples.js';
import {rayleighBookInputs} from './rayleigh-book.js';
import {nozzleExamples,nozzleModeDefaults} from './nozzle-book.js';
import {nozzleFlowRegimes} from './nozzle-back-pressure.js';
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
 assert.throws(()=>aiExperiment(run('wall',chapter6BookExamples.find(e=>e.number===4).inputs),load('wall')),/compression ramp/);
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

test('Rayleigh single duct supports known inlet, unknown inlet, prescribed outlet Mach and pressure using the same networks',()=>{
 const models=load('rayleigh'),base={ductProblem:'Single duct',p1:100,T1:300,M1:.5};
 const specs=[
  [{rayleighInput:'Heat transfer + Inlet Mach',q:100},'Inverse prediction · single duct'],
  [{rayleighInput:'Inlet Mach + outlet stagnation temperature',outletT0:400},'Inverse prediction · single duct'],
  [{rayleighInput:'Heat transfer + Outlet Mach',targetMach:.93,inletT0:373.15,q:200.9},'Inverse prediction · unknown inlet Mach'],
  [{rayleighInput:'Outlet Mach + stagnation temperatures',targetMach:.93,inletT0:373.15,outletT0:573.15},'Inverse prediction · unknown inlet Mach'],
  [{rayleighInput:'Outlet Mach',M1:1.5,targetMach:3},'Forward prediction · specified outlet Mach'],
  [{rayleighInput:'Outlet Mach',targetMach:1},'Forward prediction · specified outlet Mach'],
  [{rayleighInput:'Outlet pressure',targetPressure:80},'Learned pressure inversion · single duct'],
  [{rayleighInput:'Outlet pressure',targetPressure:100},'Learned pressure inversion · single duct'],
 ];
 for(const [spec,title] of specs){
  const raw={...defaults('rayleigh'),...base,...spec},d=calculate('rayleigh',raw),a=aiExperiment(d,models,{rawInputs:raw});
  assert.equal(a.title,title);
  assert.ok(a.residuals.every(r=>Number.isFinite(r.value)&&r.value>=0));
  const mach=a.rows.find(r=>/^(Outlet mach number|Mach number|Inlet Mach M₁)$/.test(r.label));
  assert.ok(mach&&Math.abs(mach.ai-mach.exact)<.01,JSON.stringify(mach));
  assert.doesNotMatch(chartSVG(a.chart).svg,/NaN|undefined|Infinity/);
  if(spec.rayleighInput==='Outlet pressure')assert.ok(a.residuals[0].value<1e-6);
  if(spec.targetMach===1)assert.equal(mach.ai,1);
  if(title.includes('unknown inlet')){
   const changed={...d,result:{...d.result,s1:{...d.result.s1,M:.6}}};
   const independent=aiExperiment(changed,models,{rawInputs:raw});
   assert.equal(independent.rows[0].ai,a.rows[0].ai);
   assert.equal(aiExperiment(d,models,{rawInputs:raw,task:'forward'}).inputs[0].exact,raw.targetMach);
  }
 }
});

test('Curated AI examples preserve original IDs and have supported neural predictions',()=>{
 const listed=[
  ['rayleigh',aiRayleighBenchmark.value,aiRayleighBenchmark.inputs],
  ['fanno',aiFannoBenchmark.value,aiFannoBenchmark.inputs],
  ['rayleigh','4–1',rayleighBookInputs],
  ['rayleigh','4–2',{rayleighInput:'Outlet Mach',M1:1.5,targetMach:3,p1:68.95,T1:300}],
  ['rayleigh','4–3',{rayleighInput:'Heat transfer + Outlet Mach',targetMach:.93,inletT0:373.15,q:200.9,p1:101}],
  ['rayleigh','4–5',{rayleighInput:'Heat transfer + Inlet Mach',velocityInput:'Flow speed',inletSpeed:122.5,T1:222.2,p1:68.95,q:116.3}],
  ['rayleigh','4–8',{rayleighInput:'Outlet pressure',M1:.5,p1:100,T1:300,targetPressure:80}],
  ...fannoExamples.filter(e=>[1,2,7].includes(e.number)).map(e=>['fanno','5–'+e.number,e.inputs]),
  ...chapter6BookExamples.filter(e=>[1,2,3,6].includes(e.number)).map(e=>[e.lab,e.value,e.inputs]),
  ...aiNozzleExamples.map(e=>['nozzle',e.value,e.inputs]),
  ...aiWallExamples.map(e=>['wall',e.value,e.inputs]),
  ...aiExpansionExamples.map(e=>['wall',e.value,e.inputs]),
  ['tube','moving-normal-shock-speed',{unsteadyExperiment:'Shock tube',tubeInput:'Incident shock speed',tubeShockSpeed:600,p1:101.3,T1:293.15,T4:293.15,finiteEndTime:8}],
  ['tube','7–13',{unsteadyExperiment:'Shock tube',tubeInput:'Chamber pressures',tubeDomain:'Finite tube · closed ends',p4:200,p1:5,T4:293.15,T1:298.15,finiteDriverLength:4,finiteDrivenLength:6}],
 ];
 for(const [id,value,preset] of listed){
  assert.ok(aiExampleAllowed(id,value),value);
  const raw={...defaults(id),...preset};
  const pred=aiExperiment(calculate(id,raw),load(id),{rawInputs:raw});
  assert.ok(pred.rows.length>=5,value);
 }
 for(const e of nozzleExamples)assert.equal(aiExampleAllowed('nozzle',e.value),false);
 for(const e of fannoExamples.filter(e=>![1,2,7].includes(e.number)))assert.equal(aiExampleAllowed('fanno','5–'+e.number),false);
 for(const e of chapter6BookExamples.slice(3).filter(e=>e.number!==6))assert.equal(aiExampleAllowed(e.lab,e.value),false);
 for(const e of ['4–4','4–7','R2 · Specified back pressure','R3 · Heat + outlet Mach','R4 · Outlet Mach + outlet pressure'])assert.equal(aiExampleAllowed('rayleigh',e),false);
 for(const e of ['7–1','7–2','7–3','7–4','7–7','7–10','tube-helium-air'])assert.equal(aiExampleAllowed('tube',e),false);
});


test('Analytical nozzle Example 2 retains its design default and provides a neural internal-shock variant',()=>{
 const example=nozzleModeDefaults(defaults('nozzle'),{bookExample:'10-2'});
 const raw={...defaults('nozzle'),...aiNozzleFlowRegimeExample.inputs};
 assert.equal(example.nozzleFlowRegime,nozzleFlowRegimes.design);
 assert.equal(raw.nozzleFlowRegime,nozzleFlowRegimes.internalShock);
 for(const key of ['areaRatio','p0','T0','minAreaCm2','gamma','R','nozzleType','nozzleBackPressureInput'])
  assert.equal(raw[key],example[key],key);
 assert.ok(aiExampleAllowed('nozzle',aiNozzleFlowRegimeExample.value));
 assert.equal(aiExampleAllowed('nozzle','10-2'),false);
 const d=calculate('nozzle',raw);
 assert.equal(d.result.regime,'Internal normal shock');
 const result=aiExperiment(d,load('nozzle'),{rawInputs:raw});
 assert.ok(result.rows.every(r=>Number.isFinite(r.ai)));
});

test('Fanno new data modes predict unknowns without reusing the analytically solved inlet',()=>{
 const cases=[fannoExamples[1].inputs,fannoExamples[6].inputs,
  {fannoInput:'Outlet Mach + friction length',targetMach:1,inletBranch:'Supersonic',lambda:.15,frictionInput:'Dimensionless'},
  {fannoInput:'Outlet Mach + pressure ratio',targetMach:.8,fannoPressureRatio:.6},
  {fannoInput:'Outlet Mach',M1:.5,targetMach:1}];
 for(const preset of cases){
  const raw={...defaults('fanno'),...preset},d=calculate('fanno',raw),models=load('fanno'),a=aiExperiment(d,models,{rawInputs:raw});
  const first=a.rows[0];assert.ok(Math.abs(first.ai-first.exact)<.04*Math.max(1,Math.abs(first.exact)));
  assert.doesNotMatch(chartSVG(a.chart).svg,/NaN|undefined|Infinity/);
  if(preset.fannoInput.includes(' + ')){
   const changed={...d,result:{...d.result,s1:{...d.result.s1,M:4.5,T:123,p:22000}}};
   assert.equal(aiExperiment(changed,models,{rawInputs:raw}).rows[0].ai,first.ai);
   assert.equal(aiExperiment(d,models,{rawInputs:raw,task:'forward'}).inputs[0].exact,raw.targetMach);
  }
  assert.ok(a.residuals.every(r=>Number.isFinite(r.value)&&r.value>=0));
 }
});
test('New compression-corner known data modes preserve the exact reference and learned outputs',()=>{
 const models=load('wall');
 for(const e of aiWallExamples){
  const raw={...defaults('wall'),...e.inputs},d=calculate('wall',raw),a=aiExperiment(d,models,{rawInputs:raw});
  assert.equal(d.result.simpleCorner,true);
  assert.ok(Math.abs(a.rows[0].ai-a.rows[0].exact)<.1);
  assert.doesNotMatch(chartSVG(a.chart).svg,/NaN|undefined|Infinity/);
  assert.equal(inputDefinitions('wall',raw).some(f=>f.key==='theta'),false);
  const changed={...d,result:{...d.result,effectiveTurn:2,beta:1,M2:1}};
  assert.equal(aiExperiment(changed,models,{rawInputs:raw}).rows[0].ai,a.rows[0].ai);
 }
 for(const shape of ['Expansion corner','Custom wall']){
  assert.equal(inputDefinitions('wall',{...defaults('wall'),wallShape:shape}).some(f=>f.key==='compressionCornerInput'),false);
 }
 const raw={...defaults('wall'),wallShape:'Compression ramp',M1:3,compressionCornerInput:'Wave angle',compressionWaveAngle:90};
 const d=calculate('wall',raw),a=aiExperiment(d,models,{rawInputs:raw});
 near(a.rows[0].ai,0);near(d.result.effectiveTurn,0);assert.equal(d.result.branch,'strong');
});
test('Known internal shock section is inverted independently using the trained pressure relation',()=>{
 const raw={...defaults('nozzle'),...aiNozzleExamples[1].inputs},d=calculate('nozzle',raw),models=load('nozzle');
 const a=aiExperiment(d,models,{rawInputs:raw});
 assert.ok(Math.abs(a.rows[0].ai-a.rows[0].exact)<.001);
 assert.ok(a.residuals[0].value<1e-8);
 assert.equal(aiExperiment({...d,result:{...d.result,backRatio:.7}},models,{rawInputs:raw}).rows[0].ai,a.rows[0].ai);
 assert.doesNotMatch(chartSVG(a.chart).svg,/NaN|undefined|Infinity/);
});
test('Shock tube inverse inputs infer the driver pressure and honor the learned range',()=>{
 const models=load('tube');
 for(const preset of [
  {tubeInput:'Incident shock speed',tubeShockSpeed:600,p1:101.3,T1:293.15,T4:293.15},
  {tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:3,p1:100,T1:300,T4:300},
  {tubeInput:'Induced gas speed',inducedSpeed:200,tubeInitialVelocity:50,p1:101,T1:300,T4:300},
 ]){
  const raw={...defaults('tube'),...preset},d=calculate('tube',raw),a=aiExperiment(d,models,{rawInputs:raw});
  assert.ok(Math.abs(a.rows[0].ai/a.rows[0].exact-1)<.015);
  assert.ok(a.residuals[0].value<1e-8);
  assert.equal(aiExperiment({...d,inputs:{...d.inputs,p4:d.inputs.p4*1.2}},models,{rawInputs:raw}).rows[0].ai,a.rows[0].ai);
  assert.doesNotMatch(chartSVG(a.chart).svg,/NaN|undefined|Infinity/);
 }
 const raw={...defaults('tube'),tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10,p1:100,T1:300,T4:300};
 assert.throws(()=>aiExperiment(calculate('tube',raw),models,{rawInputs:raw}),/trained domain/);
});


test('Compare Methods hides redundant reference cards without changing other views',async()=>{
 const {createAIView}=await import('./ai-panel.js');
 const oldDocument=globalThis.document;
 const listeners=new Map(),buttons=['analytical','neural','compare'].map(method=>({
  dataset:{aiMethod:method},classList:{toggle(){}},setAttribute(){},addEventListener(_,callback){listeners.set(method,callback);}
 }));
 const tabs={querySelectorAll:()=>buttons},node=()=>({hidden:false,replaceChildren(){}}),panel=node(),summary=node();
 const state=node(),example=node(),output=node(),inputPanel=node();
 output.insertBefore=(child,before)=>{assert.equal(before,state);child.parentElement=output;};
 example.parentElement=output;
 const elements={aiMethodTabs:tabs,aiPanel:panel,aiSummary:summary,aiStatePanel:state,examplesPanel:example,outputColumn:output,aiInputPanel:inputPanel};
 let lab='fanno';
 globalThis.document={body:{dataset:{}},getElementById:id=>elements[id]??null};
 try{
  const view=createAIView({getLab:()=>lab,getCurrent:()=>null,unitView:{},loadPreset(){}});
  view.updateTabs();
  assert.equal(document.body.dataset.aiView,'analytical');
  assert.equal(example.parentElement,output);assert.equal(inputPanel.hidden,true);
  listeners.get('compare')();
  assert.equal(document.body.dataset.aiView,'compare');assert.equal(panel.hidden,false);
  assert.equal(example.parentElement,output);
  assert.equal(inputPanel.hidden,false);assert.match(inputPanel.innerHTML,/id="aiTask"/);assert.doesNotMatch(panel.innerHTML,/id="aiTask"/);
  listeners.get('neural')();
  assert.equal(document.body.dataset.aiView,'neural');
  assert.equal(example.parentElement,output);
  assert.equal(inputPanel.hidden,false);assert.match(inputPanel.innerHTML,/id="aiTask"/);
  listeners.get('compare')();
  lab='normal';view.updateTabs();assert.equal(document.body.dataset.aiView,'analytical');
  assert.equal(example.parentElement,output);
  lab='fanno';view.updateTabs();assert.equal(document.body.dataset.aiView,'compare');
  assert.equal(example.parentElement,output);
  listeners.get('analytical')();assert.equal(document.body.dataset.aiView,'analytical');
  assert.equal(example.parentElement,output);assert.equal(inputPanel.hidden,true);
 }finally{if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;}
 const css=fs.readFileSync(new URL('./ai-panel.css',import.meta.url),'utf8');
 assert.doesNotMatch(css,/body\[data-ai-view="compare"\] \.work-grid>\.output-column\{display:none!important\}/);
 assert.doesNotMatch(css,/grid-template-areas:"controls visual"/);
 const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/<section id="aiInputPanel"[^>]*><\/section><form id="inputs"><\/form><\/section>/);
 assert.match(html,/<div class="visual-column"><section id="aiPanel"[^>]*>/);
 assert.match(html,/<aside class="output-column"[^>]*><section id="calculatorTablePanel"[^>]*><\/section><section id="examplesPanel"/);
 const source=fs.readFileSync(new URL('./ai-panel.js',import.meta.url),'utf8');
 assert.doesNotMatch(source,/Computed state · comparison|title\(exp.title\)|arrangeExamples\(/);
 assert.match(source,/panel.hidden=!panel.innerHTML/);
 const app=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 assert.match(app,/if\(fixedAIGasView\)fields=restrictAIInputFields\(id,fields\).filter\(f=>!\(f.key==='ductProblem'/);
 assert.match(css,/body\[data-ai-view="compare"\] #flowChartPanel,\s*body\[data-ai-view="compare"\] #surfacePlotToggle,\s*body\[data-ai-view="compare"\] #pinnedChartCard\{display:none!important\}/);
});


test('Neural and comparison views fix air at gamma 1.4, then restore analytical gas preferences',async()=>{
 const {createAIGasPolicy,aiGasKeys,aiGasSummary}=await import('./ai-gas.js');
 const policy=createAIGasPolicy(),helium={fluid:'Helium (He)',gamma:1.667,R:2076.9,M1:2};
 for(const id of ['rayleigh','fanno','wall','oblique','nozzle','tube']){
  const raw={...helium,...(id==='tube'?{driverGas:'Custom gas',driverGamma:1.5,driverR:500}:{})};
  const ai=policy.sync(id,raw,true);
  assert.equal(ai.gamma,1.4);assert.equal(ai.R,287);assert.equal(ai.fluid,'Air');
  if(id==='tube'){assert.equal(ai.driverGas,'Same as driven gas');assert.equal(ai.driverGamma,1.4);assert.equal(ai.driverR,287);}
  const updated=policy.sync(id,{...ai,M1:3,fluid:'Nitrogen (N₂)'},true);
  assert.equal(updated.fluid,'Air');assert.equal(updated.M1,3);
  assert.deepEqual(policy.forStorage(id,updated),{...raw,M1:3});
  assert.deepEqual(policy.sync(id,updated,false),{...raw,M1:3});
  assert.equal(aiGasSummary(createUnitView('SI')),'γ = 1.4 · R = 287 J/(kg·K)');
  assert.match(aiGasSummary(createUnitView('US')),/γ = 1.4 · R = 0[.]068[0-9]+ Btu[/]\(lbm·°R\)/);
 }
 assert.equal(policy.sync('normal',helium,false),helium);
 assert.deepEqual(aiGasKeys,['fluid','gamma','R','driverGas','driverGamma','driverR']);
 const app=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 assert.match(app,/filter\(f=>!fixedAIGasView\|\|!aiGasKeys.includes\(f.key\)\)/);
 assert.doesNotMatch(app,/aiGasReadout/);
 assert.match(app,/summary.textContent=aiGasSummary\(unitView\)/);
 const panel=fs.readFileSync(new URL('./ai-panel.js',import.meta.url),'utf8');
 assert.match(panel,/Computed state · Neural \/ hybrid'\)\+'<p class="ai-note">'\+esc\(aiGasSummary\(unitView\)\)/);
});

test('Neural fields, station states and selected contour values use learned/reconstructed results in every compatible example',async()=>{
 const {renderNeuralField,neuralProperties}=await import('./ai-field.js');
 const cases=[
  ['rayleigh',rayleighBookInputs,'duct'],
  ['rayleigh',{rayleighInput:'Outlet pressure',M1:.5,p1:100,T1:300,targetPressure:80},'duct'],
  ...fannoExamples.filter(e=>[1,2,7].includes(e.number)).map(e=>['fanno',e.inputs,'duct']),
  ...chapter6BookExamples.slice(0,3).map(e=>[e.lab,e.inputs,'corner']),
  ...aiWallExamples.map(e=>['wall',e.inputs,'corner']),
  ...aiNozzleExamples.map(e=>['nozzle',e.inputs,'nozzle']),
  ['tube',{unsteadyExperiment:'Shock tube',tubeInput:'Chamber pressures',p4:200,p1:5,T4:293.15,T1:298.15},'tube'],
 ];
 for(const [id,preset,kind] of cases){
  const raw={...defaults(id),...preset},d=calculate(id,raw),a=aiExperiment(d,load(id),{rawInputs:raw}),p=a.prediction;
  assert.equal(p.kind,kind,p.note);
  assert.ok(p.stations.length>=2);
  for(const z of p.stations)for(const k of ['M','p','T','rho','u','p0','T0'])assert.ok(Number.isFinite(z.state[k]),id+' '+z.name+' '+k);
  for(const unit of ['SI','US'])for(const key of Object.keys(neuralProperties)){
   const f=renderNeuralField(p,key,createUnitView(unit));
   assert.ok(f&&f.min<=f.max,id+' '+key);
   assert.equal(typeof f.probe,"function");
   assert.match(f.svg,/font-family="Gas Lab Serif/);
   const probePoint=kind==="duct"?[400,160]:kind==="nozzle"?[320,150]:kind==="corner"?[100,140]:[320,140];
   assert.ok(Number.isFinite(f.probe(...probePoint)),id+" "+key);
   assert.doesNotMatch(f.svg.replace(/<style>[\s\S]*?<\/style>/g,''),/NaN|Infinity|undefined/);
   assert.match(f.svg,new RegExp('data-neural-contour="'+kind+'"'));
  }
  if(kind==='duct'){
   const s=p.stations.at(-1).state;
   assert.equal(p.samples[0].state,p.stations[0].state);
   assert.equal(p.samples.at(-1).state,s);
   const m=a.rows.find(z=>/^(Mach number|Outlet mach number)$/i.test(z.label));
   if(m)near(s.M,m.ai);
  }
  if(kind==='corner')near(p.stations[1].state.M,a.rows.find(z=>z.label.startsWith('Downstream Mach')).ai);
  if(kind==='nozzle'){
   near(p.stations.at(-1).state.M,a.rows.find(z=>z.label==='Exit Mach').ai);
   near(p.shockX,a.rows.find(z=>z.label==='Shock position xₛ/L').ai);
   assert.ok(p.stations.some(z=>z.name==='Before shock')&&p.stations.some(z=>z.name==='After shock'));
  }
  if(kind==='tube'){
   near(p.stations[1].state.u,a.rows.find(z=>z.label==='Gas speed behind incident shock').ai);
   near(p.stations[2].state.u,a.rows.find(z=>z.label==='Gas speed behind expansion').ai);
   assert.match(p.note,/before any wall interaction/);
  }
 }
 for(const id of ['rayleigh','fanno']){
  const a=aiExperiment(run(id),load(id),{task:'forward'});
  assert.equal(a.prediction.kind,'unavailable');
  assert.equal(renderNeuralField(a.prediction,'pressure',createUnitView('SI')),null);
 }
});

test('Predicted unknown inlet and outlet states do not copy modified analytical reference states',()=>{
 for(const [id,preset] of [['fanno',fannoExamples[6].inputs],['rayleigh',rayleighBookInputs]]){
  const raw={...defaults(id),...preset},d=calculate(id,raw),models=load(id),a=aiExperiment(d,models,{rawInputs:raw});
  const s=id==='fanno'?'s1':'s2';
  const modified={...d,result:{...d.result,[s]:{...d.result[s],M:.99,p:123,T:456}}};
  const b=aiExperiment(modified,models,{rawInputs:raw});
  assert.deepEqual(b.prediction.stations,a.prediction.stations);
 }
});

test('Neural property charts remain selectable; comparison has no charts',async()=>{
 const {showAIPlot}=await import('./ai-panel.js');
 const panel=fs.readFileSync(new URL('./ai-panel.js',import.meta.url),'utf8');
 for(const id of ['rayleigh','fanno','wall','oblique','nozzle','tube']){
  assert.equal(showAIPlot(id,'neural'),true);
  assert.equal(showAIPlot(id,'compare'),false);
  assert.equal(showAIPlot(id,'analytical'),false);
 }
 assert.match(panel,/renderBottomPlots\(id,d,exp,models,compare\)/);
 assert.doesNotMatch(panel,/aiBenchmarkCase|Load AI benchmark case/);
 const css=fs.readFileSync(new URL('./ai-panel.css',import.meta.url),'utf8');
 assert.match(css,/body\[data-ai-view="compare"\] #aiPlotPanel\{display:none!important\}/);
 assert.match(panel,/id="aiPlotX"/);
 assert.match(panel,/id="aiPlotY"/);
 const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');
 assert.ok(html.indexOf('id="aiPlotPanel"')>html.indexOf('id="regionTablePanel"'));
 assert.ok(html.indexOf('id="aiPlotPanel"')<html.indexOf('class="output-column"'));
});

test('Comparable neural and analytical plotted quantities share real units and independently computed series',async()=>{
 const {aiPlotFamilies,aiPlotChart}=await import('./ai-plots.js');
 const cases=[
  ['rayleigh',rayleighBookInputs],
  ['rayleigh',{rayleighInput:'Outlet pressure',M1:.5,p1:100,T1:300,targetPressure:80}],
  ...fannoExamples.filter(e=>[1,2,7].includes(e.number)).map(e=>['fanno',e.inputs]),
  ...chapter6BookExamples.slice(0,3).map(e=>[e.lab,e.inputs]),
  ...aiWallExamples.map(e=>['wall',e.inputs]),
  ...aiNozzleExamples.map(e=>['nozzle',e.inputs]),
  ['tube',{unsteadyExperiment:'Shock tube',tubeInput:'Chamber pressures',p4:200,p1:5,T4:293.15,T1:298.15}],
 ];
 for(const [id,preset] of cases){
  const raw={...defaults(id),...preset},d=calculate(id,raw),models=load(id),exp=aiExperiment(d,models,{rawInputs:raw});
  const families=aiPlotFamilies(d,exp,models);
  assert.ok(families.length,id);
  for(const f of families){
   for(const key of Object.keys(f.axes)){
    const x=key===f.defaultX?f.defaultY:f.defaultX,y=key;
    const c=aiPlotChart(f,x,y,true),n=aiPlotChart(f,x,y,false);
    assert.ok(c?.series.length===2&&n?.series.length===1,id+' '+f.key+' '+x+' '+y);
    assert.deepEqual(c.series[1].points,n.series[0].points);
    assert.ok(c.series.every(s=>s.points.length>1&&s.points.every(z=>z.every(Number.isFinite))));
   }
   const c=aiPlotChart(f,f.defaultX,f.defaultY,true);
   assert.doesNotMatch(chartSVG(createUnitView('US').plot({chart:c}).chart).svg.replace(/<style>[\s\S]*?<\/style>/g,''),/NaN|undefined|Infinity/);
  }
 }
});

test('Rayleigh concise output notes identify the actual learned quantities and link to its guide',async()=>{
 const {rayleighOutputNote,rayleighGuideAnchor}=await import('./ai-panel.js');
 const models=load('rayleigh');
 const cases=[
  [{rayleighInput:'Heat transfer + Inlet Mach',M1:3,q:300},/Only Mach is predicted/],
  [{rayleighInput:'Heat transfer + Inlet Mach',M1:3,q:0},/endpoint Mach is imposed exactly/],
  [{rayleighInput:'Outlet Mach',M1:1.5,targetMach:3},/Both Mach numbers are prescribed.*pressure and temperature ratios/],
  [{rayleighInput:'Outlet pressure',M1:.5,targetPressure:80,p1:100,T1:300},/inverting the learned pressure relation/],
 ];
 for(const [preset,pattern] of cases){
  const raw={...defaults('rayleigh'),...preset},d=calculate('rayleigh',raw);
  assert.match(rayleighOutputNote(aiExperiment(d,models,{rawInputs:raw})),pattern);
 }
 const d=run('rayleigh');assert.match(rayleighOutputNote(aiExperiment(d,models,{task:'forward'})),/Mach is prescribed.*sonic-reference ratios/);
 assert.equal(rayleighGuideAnchor,'./guide.html#scientific-ml-rayleigh');
 const guide=fs.readFileSync(new URL('./guide.html',import.meta.url),'utf8');
 const section=guide.split('<section id="scientific-ml-rayleigh">')[1].split('</section>')[0];
 for(const term of ['Uniform heat transfer per unit duct length','Both Mach numbers specified','independent blind test grid','Bounded outputs alone','GasDynBench','closure residual'])assert.ok(section.includes(term),term);
 const panel=fs.readFileSync(new URL('./ai-panel.js',import.meta.url),'utf8');
 assert.match(panel,/const compactDuctView=id=>\['rayleigh','fanno'\]\.includes\(id\)/);
 assert.match(panel,/compact\?'':'<p class="ai-note">Shared inputs/);
 assert.match(panel,/compact\?'':'<p class="ai-note">'\+esc\(exp.note\)/);
 assert.match(panel,/id==='rayleigh'\?'Uniform heat transfer per unit duct length\.'/);
});

test('Fanno compact view keeps correct task-specific provenance and detailed guide',async()=>{
 const {fannoOutputNote,fannoGuideAnchor}=await import('./ai-panel.js');
 const models=load('fanno');
 const cases=[
  [aiFannoBenchmark.inputs,/Only Mach is predicted/],
  [{...aiFannoBenchmark.inputs,lambda:0},/endpoint Mach is imposed exactly/],
  [{...aiFannoBenchmark.inputs,lambda:fannoRatios(2,1.4).F},/endpoint Mach is imposed exactly/],
  [fannoExamples[1].inputs,/Both Mach numbers are prescribed.*Fanno property ratios and friction/],
  [fannoExamples[6].inputs,/Inlet Mach is inferred by inverting the learned temperature or pressure ratio/],
  [{fannoInput:'Outlet Mach + pressure ratio',targetMach:.8,fannoPressureRatio:.6},/Inlet Mach is inferred by inverting/],
  [{fannoInput:'Outlet Mach + friction length',targetMach:1,inletBranch:'Supersonic',lambda:.15,frictionInput:'Dimensionless'},/Only Mach is predicted/],
 ];
 for(const [preset,pattern] of cases){
  const raw={...defaults('fanno'),...preset},d=calculate('fanno',raw),exp=aiExperiment(d,models,{rawInputs:raw});
  assert.match(fannoOutputNote(exp),pattern);
 }
 const d=run('fanno');assert.match(fannoOutputNote(aiExperiment(d,models,{task:'forward'})),/Mach is prescribed.*sonic-reference ratios and the friction parameter/);
 assert.equal(fannoGuideAnchor,'./guide.html#scientific-ml-fanno');
 const guide=fs.readFileSync(new URL('./guide.html',import.meta.url),'utf8');
 const section=guide.split('<section id="scientific-ml-fanno">')[1].split('</section>')[0];
 for(const term of ['Uniform friction parameter per unit duct length','Both Mach numbers specified','independent blind test grid','Bounded outputs alone','GasDynBench','closure residual','static-temperature or pressure ratio','without additional plots','0.2 ≤ M ≤ 5'])assert.ok(section.includes(term),term);
 const panel=fs.readFileSync(new URL('./ai-panel.js',import.meta.url),'utf8');
 assert.match(panel,/compactView=compactNeuralView\(id\),compact=compare\|\|compactView/);
 assert.equal((await import('./guide-routing.js')).guideHref('fanno',{},'neural'),fannoGuideAnchor);
 assert.match(panel,/id==='fanno'\?'Uniform friction parameter per unit duct length\.'/);
 assert.match(panel,/compactNeuralView\(id\)\?'':'<p class="ai-note">Prescribed conditions/);
 assert.match(panel,/compactView\?'':'<p class="ai-note">Norms are over the blind test grid/);
});

test('Oblique compact view describes actual angular predictions and links to its guide',async()=>{
 const {obliqueOutputNote,obliqueGuideAnchor}=await import('./ai-panel.js');
 const models=load('wall');
 const cases=[
  [{wallShape:'Compression ramp',compressionCornerInput:'Turn angle',M1:3,theta:20,branch:'weak'},/inverse network predicts weak and strong shock angles/],
  [{wallShape:'Compression ramp',compressionCornerInput:'Turn angle',M1:3,theta:20,branch:'strong'},/inverse network predicts weak and strong shock angles/],
  [aiWallExamples[0].inputs,/direct network predicts the flow-turn angle/],
  [aiWallExamples[1].inputs,/direct network predicts the flow-turn angle/],
  [aiWallExamples[2].inputs,/Wave angle is inferred by inverting/],
  [{wallShape:'Compression ramp',compressionCornerInput:'Wave angle',compressionWaveAngle:90,M1:3},/endpoint is imposed exactly/],
 ];
 for(const [preset,pattern] of cases){
  const raw={...defaults('wall'),...preset},d=calculate('wall',raw),exp=aiExperiment(d,models,{rawInputs:raw});
  assert.match(obliqueOutputNote(exp),pattern);
 }
 assert.equal(obliqueGuideAnchor,'./guide.html#scientific-ml-oblique');
 const guide=fs.readFileSync(new URL('./guide.html',import.meta.url),'utf8');
 const section=guide.split('<section id="scientific-ml-oblique">')[1].split('</section>')[0];
 for(const term of ['θ/θ','weak and strong shock angles','1.2 ≤ M₁ ≤ 8','static pressure ratio','downstream Mach','independent blind test grid','GasDynBench','deflection closure','above the wall','without plots'])assert.ok(section.includes(term),term);
 const panel=fs.readFileSync(new URL('./ai-panel.js',import.meta.url),'utf8');
 assert.match(panel,/const compactNeuralView=id=>compactDuctView\(id\)\|\|obliqueView\(id\)/);
 assert.equal((await import('./guide-routing.js')).guideHref('wall',{wallShape:'Expansion corner'},'neural'),'./guide.html#scientific-ml-expansion');
 assert.match(panel,/obliqueView\(id\)\?'Uniform upstream and downstream regions of a planar wave\.'/);
});

test('Wall neural geometry is fixed; all physical known-data controls and analytical orientation remain available',async()=>{
 const {createAIInputPolicy,restrictAIInputFields}=await import('./ai-inputs.js');
 const original={...defaults('wall'),wallShape:'Compression ramp',compressionCornerInput:'Turn angle',M1:3,theta:20,branch:'strong',wallSide:'Gas below wall'};
 const policy=createAIInputPolicy(defaults),neural=policy.sync('wall',original,true);
 assert.equal(neural.wallSide,'Gas above wall');assert.equal(neural.theta,20);assert.equal(neural.branch,'strong');
 for(const [mode,key] of [['Turn angle','theta'],['Wave angle','compressionWaveAngle'],['Static pressure ratio','compressionPressureRatio'],['Downstream Mach','compressionDownstreamMach']]){
  const x={...neural,compressionCornerInput:mode};
  const fields=restrictAIInputFields('wall',inputDefinitions('wall',x));
  assert.ok(fields.some(f=>f.key===key),mode);
  assert.ok(fields.every(f=>!['wallSide','channelSolver'].includes(f.key)),mode);
 }
 const restored=policy.sync('wall',{...neural,theta:16},false);
 assert.equal(restored.wallSide,'Gas below wall');assert.equal(restored.theta,16);
 assert.ok(inputDefinitions('wall',restored).some(f=>f.key==='wallSide'));
 const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 assert.match(source,/if\(labs\[id\]\.chapter!==6\)return ''/);
 assert.match(source,/const groups=\['wall','tube'\]\.includes\(id\)&&aiView.mode\(id\)!=='analytical'\?\[\]:geometryInputKeys/);
});

test('Shock-tube compact presentation retains actual prediction provenance and links to dedicated guide',async()=>{
 const {tubeOutputNote,tubeGuideAnchor}=await import('./ai-panel.js');
 const models=load('tube');
 const cases=[
  [{tubeInput:'Chamber pressures',p4:200,p1:5,T4:293.15,T1:298.15},/Only the incident shock pressure ratio is predicted/],
  [{tubeInput:'Initial pressure ratio p₄/p₁',driverRatio:40,p1:5,T4:293.15,T1:298.15},/Only the incident shock pressure ratio is predicted/],
  [{tubeInput:'Incident shock speed',tubeShockSpeed:600,p1:101.3,T1:293.15,T4:293.15},/Driver pressure is inferred by inverting/],
  [{tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:3,p1:100,T1:300,T4:300},/Driver pressure is inferred by inverting/],
  [{tubeInput:'Induced gas speed',inducedSpeed:200,tubeInitialVelocity:50,p1:101,T1:300,T4:300},/Driver pressure is inferred by inverting/],
 ];
 for(const [preset,pattern] of cases){
  const raw={...defaults('tube'),...preset},d=calculate('tube',raw),exp=aiExperiment(d,models,{rawInputs:raw});
  assert.match(tubeOutputNote(exp),pattern);
 }
 assert.equal(tubeGuideAnchor,'./guide.html#scientific-ml-tube');
 const guide=fs.readFileSync(new URL('./guide.html',import.meta.url),'utf8');
 const section=guide.split('<section id="scientific-ml-tube">')[1].split('</section>')[0];
 for(const term of ['1.5 ≤ p₄/p₁ ≤ 300','0.5 ≤ T₄/T₁ ≤ 2','Known incident shock pressure ratio','Known incident shock speed or induced gas speed','Galilean translation','contact-velocity mismatch','before any wall interaction','independent blind test grid','not the worst pointwise relative error','Bounded neural outputs do not guarantee all conservation identities','GasDynBench'])assert.ok(section.includes(term),term);
 const panel=fs.readFileSync(new URL('./ai-panel.js',import.meta.url),'utf8');
 assert.match(panel,/const compactNeuralView=id=>compactDuctView\(id\)\|\|obliqueView\(id\)\|\|id==='tube'/);
 assert.equal((await import('./guide-routing.js')).guideHref('tube',{},'neural'),tubeGuideAnchor);
 assert.match(panel,/id==='tube'\?'Initial-wave similarity field \(x\/t\), before any wall interaction\.'/);
 assert.match(panel,/id==='tube'\?tubeOutputNote\(exp\)/);
});

test('Nozzle compact presentation retains shock-section provenance and dedicated model assumptions',async()=>{
 const {nozzleOutputNote,nozzleGuideAnchor}=await import('./ai-panel.js');
 const models=load('nozzle');
 for(const [preset,pattern] of [
  [aiNozzleExamples[0].inputs,/Only the shock section is predicted/],
  [aiNozzleExamples[1].inputs,/Back-pressure ratio is inferred by inverting the learned shock-section relation/],
 ]){
  const raw={...defaults('nozzle'),...preset},d=calculate('nozzle',raw),exp=aiExperiment(d,models,{rawInputs:raw});
  assert.match(nozzleOutputNote(exp),pattern);
 }
 assert.equal(nozzleGuideAnchor,'./guide.html#scientific-ml-nozzle');
 const guide=fs.readFileSync(new URL('./guide.html',import.meta.url),'utf8');
 const section=guide.split('<section id="scientific-ml-nozzle">')[1].split('</section>')[0];
 for(const term of ['1.5 ≤ Aₑ/Aₜ ≤ 5','2.5%–97.5%','area, not axial position','Known back pressure','Known internal shock section','back-pressure ratio closure','specified shock-section closure','independent blind test grid','Bounded outputs do not guarantee all conservation identities','GasDynBench'])assert.ok(section.includes(term),term);
 const panel=fs.readFileSync(new URL('./ai-panel.js',import.meta.url),'utf8');
 assert.match(panel,/const compactNeuralView=id=>compactDuctView\(id\)\|\|obliqueView\(id\)\|\|id==='tube'\|\|id==='nozzle'/);
 assert.equal((await import('./guide-routing.js')).guideHref('nozzle',{},'neural'),nozzleGuideAnchor);
 assert.match(panel,/id==='nozzle'\?'Quasi-one-dimensional field with an internal normal shock\.'/);
 assert.match(panel,/id==='nozzle'\?nozzleOutputNote\(exp\)/);
});

test('Fixed AI choices become text, while genuine alternatives remain interactive',async()=>{
 const {renderFixedAIChoices}=await import('./ai-inputs.js');
 const createSelect=(id,options)=>{
  const label={textContent:'Problem',replaceWith(value){this.replacement=value;}};
  const ownerDocument={createElement:tagName=>({tagName})};
  return {id,options:options.map(textContent=>({textContent})),ownerDocument,label,
   closest:()=>({querySelector:()=>label}),replaceWith(value){this.replacement=value;}};
 };
 const fixed=[
  createSelect('value-ductProblem',['Single duct']),
  createSelect('waveGeometrySelect',['Compression ramp']),
  createSelect('value-nozzleType',['Converging–diverging']),
  createSelect('value-unsteadyExperiment',['Shock tube']),
 ];
 const multi=createSelect('value-branch',['weak','strong']),empty=createSelect('value-empty',[]);
 renderFixedAIChoices({querySelectorAll:()=>[...fixed,multi,empty]});
 for(const select of fixed){
  assert.equal(select.replacement.tagName,'span');
  assert.equal(select.replacement.id,select.id);
  assert.equal(select.replacement.className,'fixed-ai-value');
  assert.equal(select.replacement.textContent,select.options[0].textContent);
  assert.equal(select.label.replacement.textContent,'Problem');
 }
 assert.equal(multi.replacement,undefined);assert.equal(empty.replacement,undefined);
 const app=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 assert.match(app,/if\(fixedAIGasView\)renderFixedAIChoices/);
 assert.match(app,/if\(n\?\.classList.contains\('fixed-ai-value'\)\)continue/);
});

test('AI mode removes only unsupported categorical problem choices',async()=>{
 const {restrictAIInputFields,normalizeAIInputs,aiWallGeometryOptions,initialTubeDomain,aiNozzleSweepPlan}=await import('./ai-inputs.js');
 const {chapter6WallGeometries}=await import('./chapter6-book.js');
 const choices=(id,x,key)=>restrictAIInputFields(id,inputDefinitions(id,x)).find(f=>f.key===key)?.options;
 for(const id of ['rayleigh','fanno']){
  const base=defaults(id);
  assert.equal(choices(id,base,'ductProblem').length,1);
  assert.deepEqual(choices(id,base,'ductProblem'),['Single duct']);
  assert.ok(inputDefinitions(id,base).find(f=>f.key==='ductProblem').options.length>1);
 }
 const wall=normalizeAIInputs('wall',{...defaults('wall'),wallShape:'Custom wall'},defaults);
 assert.equal(wall.wallShape,'Compression ramp');
 assert.deepEqual(aiWallGeometryOptions(chapter6WallGeometries).map(g=>g.name),['Compression ramp','Expansion corner']);
 assert.equal(choices('wall',wall,'channelSolver'),undefined);
 assert.equal(choices('wall',wall,'wallSide'),undefined);
 assert.equal(wall.wallSide,'Gas above wall');
 assert.ok(inputDefinitions('wall',wall).some(f=>f.key==='theta'));
 assert.equal(choices('wall',wall,'compressionCornerInput').length,4);
 assert.deepEqual(choices('wall',wall,'branch'),['weak','strong']);
 const nozzle=normalizeAIInputs('nozzle',{...defaults('nozzle'),nozzleType:'Converging'},defaults,{entering:true});
 assert.deepEqual(choices('nozzle',nozzle,'nozzleType'),['Converging–diverging']);
 assert.deepEqual(choices('nozzle',nozzle,'nozzleSolve'),['Specified back pressure']);
 assert.deepEqual(choices('nozzle',nozzle,'nozzleView'),['Internal flow']);
 assert.deepEqual(choices('nozzle',nozzle,'nozzleBackPressureInput'),['Pressure ratio','Absolute pressure','Flow regime']);
 assert.deepEqual(choices('nozzle',{...nozzle,nozzleBackPressureInput:'Flow regime'},'nozzleFlowRegime'),['Internal normal shock','Internal normal shock · specified section']);
 assert.deepEqual(choices('nozzle',{...nozzle,nozzleBackPressureInput:'Absolute pressure',nozzlePressureType:'Static pressure'},'nozzleBackPressureBranch'),['Choked flow']);
 for(const Ae of [1.5,2,3,5]){
  const plan=aiNozzleSweepPlan({...nozzle,areaRatio:Ae});
  assert.ok(plan.enabled&&plan.min<plan.max);
  for(const pb of [plan.min,(plan.min+plan.max)/2,plan.max])assert.ok(inverseNozzle(Ae,pb,load('nozzle'))>1);
  assert.throws(()=>inverseNozzle(Ae,plan.min-1e-5,load('nozzle')),/outside/);
  assert.throws(()=>inverseNozzle(Ae,plan.max+1e-5,load('nozzle')),/outside/);
  assert.ok(plan.milestones.every(x=>x.label==='Internal normal shock'));
 }
 const tube=normalizeAIInputs('tube',{...defaults('tube'),unsteadyExperiment:'Two-stage piston'},defaults);
 assert.equal(tube.tubeDomain,initialTubeDomain);
 assert.deepEqual(choices('tube',tube,'unsteadyExperiment'),['Shock tube']);
 assert.deepEqual(choices('tube',tube,'tubeSolutionMethod'),['Nonlinear']);
 assert.equal(choices('tube',tube,'tubeInput').length,5);
 const fields=restrictAIInputFields('tube',inputDefinitions('tube',tube));
 assert.ok(fields.every(f=>!/^finite|Boundary$/.test(f.key)&&f.key!=='tubeDomain'));
 const exact=calculate('tube',tube);
 assert.equal(!!exact.result.finiteTube,false);
 assert.ok(aiExperiment(exact,load('tube'),{rawInputs:tube}).prediction.kind==='tube');
});

test('Entering an AI view safely switches incompatible saved cases without losing analytical settings',async()=>{
 const {createAIInputPolicy,normalizeAIInputs}=await import('./ai-inputs.js');
 const cases=[
  ['rayleigh',{ductProblem:'Reservoir-fed duct'}],['fanno',{ductProblem:'Nozzle + Fanno duct'}],
  ['wall',{wallShape:'Custom wall'}],['nozzle',{nozzleType:'Diverging'}],['tube',{unsteadyExperiment:'Single-stage piston'}]
 ];
 for(const [id,preset] of cases){
  const policy=createAIInputPolicy(defaults),original={...defaults(id),...preset};
  const ai=policy.sync(id,original,true);
  const d=calculate(id,ai);assert.ok(aiExperiment(d,load(id),{rawInputs:ai}).rows.length>0,id);
  assert.deepEqual(policy.forStorage(id,ai),{...ai,...original});
  assert.deepEqual(policy.sync(id,ai,false),{...ai,...original});
 }
 const p=createAIInputPolicy(defaults),tube={...defaults('tube'),tubeDomain:'Finite tube · closed ends',tubeSolutionMethod:'Linearized'};
 const fixed=p.sync('tube',tube,true);
 const edited=p.sync('tube',{...fixed,p1:7},true);
 const restored=p.sync('tube',edited,false);
 assert.equal(restored.p1,7);assert.equal(restored.tubeDomain,tube.tubeDomain);assert.equal(restored.tubeSolutionMethod,tube.tubeSolutionMethod);
 const raw={...defaults('nozzle'),nozzleType:'Converging–diverging',nozzleSolve:'Specified back pressure',nozzleBackPressureInput:'Pressure ratio',areaRatio:3,backRatio:.6,nozzleFlowRegime:'Supersonic exit · perfectly expanded'};
 const n=normalizeAIInputs('nozzle',raw,defaults,{entering:true});
 assert.equal(n.nozzleFlowRegime,'Internal normal shock');
 const regime=normalizeAIInputs('nozzle',{...n,nozzleBackPressureInput:'Flow regime'},defaults);
 assert.equal(regime.nozzleBackPressureInput,'Flow regime');
 assert.ok(aiExperiment(calculate('nozzle',regime),load('nozzle'),{rawInputs:regime}).rows.length>0);
});

test('An out-of-training default shock tube opens a supported initial-wave example, preserving the analytical input',async()=>{
 const {createAIInputPolicy}=await import('./ai-inputs.js');
 const original={...defaults('tube'),tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10,T1:300,T4:300,tubeDomain:'Finite tube · closed ends'};
 const policy=createAIInputPolicy(defaults),ai=policy.sync('tube',original,true);
 assert.equal(ai.bookExample,'7–13');assert.equal(ai.tubeInput,'Chamber pressures');
 assert.equal(aiExperiment(calculate('tube',ai),load('tube'),{rawInputs:ai}).prediction.kind,'tube');
 // Explicit edits in the AI tab are validated, not silently replaced.
 const edited=policy.sync('tube',{...ai,tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10},true);
 assert.equal(edited.tubeInput,'Shock pressure ratio p₂/p₁');assert.equal(edited.shockRatio,10);
 assert.equal(policy.sync('tube',edited,false).tubeDomain,original.tubeDomain);
 assert.equal(policy.forStorage('tube',original).shockRatio,10);
});

test('Comparison omits common prescribed values, but preserves distinct predictions and inferred inputs',async()=>{
 const {comparisonRows}=await import('./ai-comparison.js');
 const models=load('rayleigh');
 const raw={...defaults('rayleigh'),rayleighInput:'Outlet Mach',M1:1.5,targetMach:3};
 const d=calculate('rayleigh',raw),exp=aiExperiment(d,models,{rawInputs:raw}),rows=comparisonRows(d,exp);
 assert.ok(!rows.some(r=>r.label==='Mach number'));
 assert.ok(rows.some(r=>r.label==='Heat transfer'));
 assert.ok(rows.some(r=>r.label==='Static pressure'));
 const fi={...defaults('fanno'),...fannoExamples[6].inputs};
 const f=calculate('fanno',fi),pred=aiExperiment(f,load('fanno'),{rawInputs:fi}),fr=comparisonRows(f,pred);
 assert.ok(fr.some(r=>r.label==='Inlet Mach M₁'&&r.exact!==r.ai));
 assert.ok(!fr.some(r=>/^Inlet static pressure/.test(r.label)&&r.exact===r.ai));
 assert.ok(!fr.some(r=>/^Outlet mach number$/i.test(r.label)));
 const css=fs.readFileSync(new URL('./ai-panel.css',import.meta.url),'utf8');
 assert.match(css,/body\[data-ai-view="compare"\] #regionTablePanel/);
 assert.match(css,/body\[data-ai-view="compare"\] #aiSummary\{display:none!important\}/);
 const panel=fs.readFileSync(new URL('./ai-panel.js',import.meta.url),'utf8');
 assert.match(panel,/if\(compare\)renderComparisonDetails\(id,d,exp,models,rawInputs,tasks.get\(id\)\);/);
 assert.match(panel,/if\(compare\)return;\s*const primary=exp.modelKey==='Expansion inverse'/);
 assert.ok(fs.readFileSync(new URL('./index.html',import.meta.url),'utf8').indexOf('id="aiRegionPanel"')>fs.readFileSync(new URL('./index.html',import.meta.url),'utf8').indexOf('id="regionTablePanel"'));
});

test('Neural-only and analytical charts use the same solid stroke and the native plot interaction',async()=>{
 const {aiPlotFamilies,aiPlotChart}=await import('./ai-plots.js');
 const {colors,chartSVG}=await import('./graphics.js');
 const d=run('rayleigh'),models=load('rayleigh'),exp=aiExperiment(d,models),f=aiPlotFamilies(d,exp,models)[0];
 const n=aiPlotChart(f,'x','pressure',false),c=aiPlotChart(f,'x','pressure',true);
 assert.equal(n.series[0].dash,undefined);assert.equal(n.series[0].color,colors[0]);
 assert.equal(c.series[0].color,colors[0]);assert.equal(c.series[1].dash,'6 4');
 assert.equal(n.markers[0].name,'Inlet');assert.equal(n.markers[1].name,'Outlet');
 assert.deepEqual(n.series[0].points,c.series[1].points);
 assert.match(chartSVG(n).svg,/viewBox="0 0 640 266"/);
 const style=fs.readFileSync(new URL('./style.css',import.meta.url),'utf8');
 assert.match(style,/:is\(#chart,#aiBottomChart\)\{padding-inline:6px\}/);
 assert.match(style,/:is\(#plotXAxisLabel,#plotYAxisLabel,#aiPlotXLabel,#aiPlotYLabel\)/);
 const app=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 assert.match(app,/bindChartProbe:\(axis,root,data,box\)=>bindProbe\(axis,root,data,'ai-plot-',box\)/);
});

test('Chapter layout keeps examples and numerical results in their usual output column',async()=>{
 const {runInNewContext}=await import('node:vm');
 class Node{
  constructor(){this.children=[];this.parentElement=null;}
  get firstElementChild(){return this.children[0];}
  get previousElementSibling(){return this.parentElement?.children[this.parentElement.children.indexOf(this)-1];}
  get nextElementSibling(){return this.parentElement?.children[this.parentElement.children.indexOf(this)+1];}
  detach(){if(this.parentElement)this.parentElement.children.splice(this.parentElement.children.indexOf(this),1);}
  append(n){n.detach();n.parentElement=this;this.children.push(n);}
  prepend(n){n.detach();n.parentElement=this;this.children.unshift(n);}
  after(n){n.detach();n.parentElement=this.parentElement;this.parentElement.children.splice(this.parentElement.children.indexOf(this)+1,0,n);}
  before(n){n.detach();n.parentElement=this.parentElement;this.parentElement.children.splice(this.parentElement.children.indexOf(this),0,n);}
 }
 const nodes=Object.fromEntries(['grid','controls','visual','output','examples','aiState','aiSummary','results','calculatorTable','sceneCard','scene','chartCard','sweep','shortcuts','sweepDetails','table','host'].map(k=>[k,new Node()]));
 const {grid,controls,visual,output,examples,host,aiState,aiSummary,results,calculatorTable,sceneCard,scene,chartCard,sweep,shortcuts,table}=nodes;
 grid.append(controls);grid.append(visual);grid.append(output);
 for(const n of [calculatorTable,examples,aiState,aiSummary,results])output.append(n);
 visual.append(sceneCard);visual.append(table);visual.append(chartCard);sceneCard.append(scene);sceneCard.append(shortcuts);sceneCard.append(sweep);
 const s=fs.readFileSync(new URL('./chapter-layout.js',import.meta.url),'utf8');
 const update=s.slice(s.indexOf('function updateLayout()'),s.indexOf("phone.addEventListener('change'"));
 for(const [lab,mobile] of [['rayleigh',false],['rayleigh',true],['nozzle',false],['nozzle',true],['fanno',false]]){
  runInNewContext(update+'\nupdateLayout();',{...nodes,phone:{matches:mobile},lab,document:{activeElement:null},restoreChapterControls(){},closeMenu(){},byId:()=>table});
  assert.equal(examples.parentElement,output);
  for(const n of [calculatorTable,aiState,aiSummary,results])assert.equal(n.parentElement,output);
 }
});


test('Neural task choices use regular weight and model-input notes are smaller',()=>{
 const css=fs.readFileSync(new URL('./ai-panel.css',import.meta.url),'utf8');
 assert.match(css,/#aiInputPanel \.ai-controls select,#aiInputPanel \.ai-controls option\{font-weight:400\}/);
 assert.match(css,/#aiInputPanel \.ai-model-input\{font-size:\.82rem;line-height:1\.45\}/);
});


test('Unsteady AI keeps the fixed shock-tube name in its inputs and boundary help is analytical-only',async()=>{
 const {restrictAIInputFields,normalizeAIInputs}=await import('./ai-inputs.js');
 const raw=normalizeAIInputs('tube',defaults('tube'),defaults);
 const fields=restrictAIInputFields('tube',inputDefinitions('tube',raw));
 assert.deepEqual(fields.find(f=>f.key==='unsteadyExperiment').options,['Shock tube']);
 assert.ok(!fields.some(f=>['tubeLeftBoundary','tubeRightBoundary'].includes(f.key)));
 const source=fs.readFileSync(new URL('./app.js',import.meta.url),'utf8');
 assert.match(source,/const groups=\['wall','tube'\]\.includes\(id\)&&aiView.mode\(id\)!=='analytical'\?\[\]:geometryInputKeys/);
 assert.match(source,/if\(!fixedAIGasView\)for\(const key of tubeEndKeys\)/);
 assert.match(source,/control.title=hint;\s*control.setAttribute\('aria-description',hint\);/);
 assert.doesNotMatch(source,/hint.textContent='Open end:/);
});
