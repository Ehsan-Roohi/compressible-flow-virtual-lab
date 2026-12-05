import test from 'node:test';import assert from 'node:assert/strict';
import {createUnitView} from './unit-system.js';
import {calculate,defaults} from './labs.js';import {sceneSVG} from './graphics.js';import {airfoilTables,airfoilWaveChanges,airfoilWaveDetails} from './airfoil-tables.js';import {plotOptions} from './plot-options.js';
test('Diamond figure and state table retain textbook region numbers without charts',()=>{
 const d=calculate('airfoil',{...defaults('airfoil'),alpha:4}),svg=sceneSVG(d.scene,d.inputs).svg;
 assert.deepEqual([...svg.matchAll(/data-airfoil-region="([^"]+)"/g)].map(m=>m[1]).sort(),['1','2','3','4','5','6']);
 const html=airfoilTables(d.result,String);for(const n of ['1','2','3','4','5'])assert.ok(html.includes(`scope="row">${n}</th>`));assert.ok(html.includes('6 (upper)')&&html.includes('6 (lower)'));
 assert.deepEqual(plotOptions(d),[]);
 const shocks=[...d.result.nonlinear.waves,...d.result.trailingEdge.waves].filter(w=>w.kind==='Oblique shock');
 for(const w of shocks){assert.ok(svg.includes(`data-shock-angle="${w.id}"`));const value=Number((w.beta*180/Math.PI).toPrecision(4));assert.ok(svg.includes(`= ${value}°`));}
});

test('Front-panel flow arrows stay wholly inside regions 2 and 4',async()=>{
 const {airfoilFieldSampler}=await import('./airfoil-field.js');
 for(const alpha of [-4,0,4]){
  const d=calculate('airfoil',{...defaults('airfoil'),alpha,geometryInput:'Angles',diamondFrontAngle:10,diamondRearAngle:10});
  const sample=airfoilFieldSampler(d.result).sample,svg=sceneSVG(d.scene,d.inputs,0,'pressure').svg;
  const arrows=[...svg.matchAll(/data-flow-region="([24])" data-flow-x="([^"]+)" data-flow-y="([^"]+)" data-flow-dx="([^"]+)" data-flow-dy="([^"]+)"/g)];
  assert.equal(arrows.length,2);
  for(const [,region,x,y,dx,dy]of arrows)for(const t of [-15,0,15]){
   const state=sample((Number(x)+t*Number(dx)-84)/350,(150-Number(y)-t*Number(dy))/350);
   assert.equal(state?.region,region,`alpha=${alpha}, region=${region}, arrow offset=${t}`);
  }
 }
});

test('Flat plate uses regions 1–5 consistently in the figure, tables and contour probe',async()=>{
 const {airfoilFieldSampler}=await import('./airfoil-field.js');
 for(const alpha of [-6,6]){
  const d=calculate('airfoil',{...defaults('airfoil'),airfoilShape:'Flat plate',alpha});
  const svg=sceneSVG(d.scene,d.inputs).svg,html=airfoilTables(d.result,String),sample=airfoilFieldSampler(d.result).sample;
  assert.deepEqual([...svg.matchAll(/data-airfoil-region="([^"]+)"/g)].map(m=>m[1]).sort(),['1','2','3','4','5']);
  const regionNumbers=markup=>[...(markup.match(/<table aria-label="Flow properties by region">.*?<\/table>/)?.[0]??'')
   .matchAll(/scope="row">(\d+)<\/th>/g)].map(m=>m[1]);
  assert.deepEqual(regionNumbers(html),['1','2','3','4','5']);
  assert.doesNotMatch(html,/Flow angle|Trailing-edge flow properties|Flow properties by surface region/);
  const comparison=calculate('airfoil',{...d.inputs,airfoilMethod:'Compare both'}).result;
  assert.deepEqual(regionNumbers(airfoilTables(comparison,String,{coefficientsOnly:true})),['1','2','3','4','5']);
  const unresolved={...d.result,trailingEdge:{status:'unsupported',reason:'No matched state'}};
  assert.deepEqual(regionNumbers(airfoilTables(unresolved,String)),['1','2','3']);
  assert.equal(sample(-.1,0).region,'1');assert.equal(sample(.5,.02).region,'2');assert.equal(sample(.5,-.02).region,'3');
  const y=Math.tan(d.result.trailingEdge.phi)*.1;
  assert.equal(sample(1.1,y+.002).region,'4');assert.equal(sample(1.1,y-.002).region,'5');
  assert.ok(!svg.includes('>TE-U+</text>')&&!svg.includes('>TE-L+</text>'));
 }
});

test('Diamond sidebar reports before, after and the downstream-to-upstream property ratios',()=>{
 const x={...defaults('airfoil'),airfoilShape:'Diamond',alpha:4},r=calculate('airfoil',x).result;
 const waves=airfoilWaveChanges(r);
 assert.deepEqual(waves.map(w=>[w.from,w.to]),[['1','2'],['2','3'],['1','4'],['4','5'],['3','6 (upper)'],['5','6 (lower)']]);
 const pressure=waves[0].rows.find(z=>z.property==='Static pressure (p₂/p₁) (kPa)');
 assert.equal(pressure.before,r.freestream.p/1000);
 assert.equal(pressure.after,r.nonlinear.waves[0].after.p/1000);
 assert.equal(pressure.ratio,pressure.after/pressure.before);
 assert.equal(createUnitView('US').exportData(pressure).ratio,pressure.ratio);
 assert.equal(createUnitView('US').exportData(pressure).property,'Static pressure (p₂/p₁) (psia)');
 assert.ok(waves.every(w=>w.rows.find(z=>z.property==='Flow angle (°)').ratio===null));
 const details=airfoilWaveDetails(waves,String);
 assert.equal((details.match(/<details /g)??[]).length,6);
 assert.match(details,/>After \/ before</);
 assert.doesNotMatch(details,/>Δ</);
 assert.match(details,/Flow angle \(°\)<\/th><td>[^<]+<\/td><td>[^<]+<\/td><td>—<\/td>/);
 const linear=calculate('airfoil',{...x,airfoilMethod:'Linearized theory'}).result;
 assert.deepEqual(airfoilWaveChanges(linear),[]);
});

test('Airfoil comparison results can show just the aerodynamic coefficients',()=>{
 const d=calculate('airfoil',{...defaults('airfoil'),airfoilShape:'Diamond',airfoilMethod:'Compare both'});
 const html=airfoilTables(d.result,String,{coefficientsOnly:true});
 assert.equal((html.match(/<table /g)??[]).length,1);
 assert.match(html,/Aerodynamic coefficient comparison/);
 assert.match(html,/Shock–Expansion/);
 assert.match(html,/Linearized/);
 assert.match(html,/SE − linear/);
 for(const n of [2,3,4,5])assert.ok(html.includes(`C<sub>p</sub> · Region ${n}`));
 assert.doesNotMatch(html,/<details|Trailing-edge matching|Surface pressures/);
 const unsupported={...d.result,nonlinear:{status:'unsupported',reason:'No attached shock'}};
 assert.match(airfoilTables(unsupported,String,{coefficientsOnly:true}),/Shock–Expansion[\s\S]+—/);
});


test('Wave details follow the panel sequence on flat plates and custom airfoils',()=>{
 const base={...defaults('airfoil'),airfoilMethod:'Shock–Expansion',alpha:4};
 const flat=calculate('airfoil',{...base,airfoilShape:'Flat plate'}).result;
 const flatWaves=airfoilWaveChanges(flat);
 assert.deepEqual(flatWaves.map(w=>[w.from,w.to]),[['1','2'],['1','3'],['2','4'],['3','5']]);
 const solvedWaves=[...flat.nonlinear.waves,...flat.trailingEdge.waves];
 for(const [i,wave] of flatWaves.entries()){
  const {before,after}=solvedWaves[i];
  const ratios=wave.rows.map(row=>row.ratio);
  const expected=['M','p','T','rho','u','p0','T0'].map(key=>after[key]/before[key]);
  assert.equal(ratios.length,expected.length);
  ratios.forEach((value,j)=>assert.ok(Math.abs(value-expected[j])<1e-12));
 }
 const flatDetails=airfoilWaveDetails(flatWaves,String);
 assert.match(flatDetails,/Downstream \/ upstream/);
 assert.match(flatDetails,/Shock angle β/);
 assert.doesNotMatch(flatDetails,/Flow angle|>Before<|>After<|>Δ</);
 const custom=calculate('airfoil',{...base,airfoilShape:'Custom panels',geometryInput:'Coordinates'}).result;
 const waves=airfoilWaveChanges(custom);
 assert.ok(waves.some(w=>w.from==='U1'&&w.to==='U2'));
 assert.ok(waves.some(w=>w.from==='U3'&&w.to==='TE-U+'));
});

test('Forces use each method’s coefficients and chord times span',()=>{
 const d=calculate('airfoil',{...defaults('airfoil'),airfoilShape:'Diamond',airfoilMethod:'Compare both',
  alpha:4,bookAirfoilChord:2,airfoilSpan:3});
 const r=d.result;
 assert.equal(r.forces.referenceArea,6);
 for(const method of r.models){
  const load=r.forces[method],z=r[method];
  assert.equal(load.lift,r.q*6*z.CL);
  assert.equal(load.waveDrag,r.q*6*z.CD);
  assert.equal(load.liftPerSpan,r.q*2*z.CL);
 }
 assert.ok(d.rows.some(row=>row.label==='Shock–Expansion · lift'&&row.value===r.forces.nonlinear.lift/1000));
 assert.match(airfoilTables(r,String,{coefficientsOnly:true}),/Wave drag \(kN\)/);
});
