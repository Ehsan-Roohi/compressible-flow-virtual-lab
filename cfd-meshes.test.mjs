import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {cfdCase} from './cfd-cases.js';
import {restless,steadyTable} from './cfd-charts.js';
import {mainRows} from './cfd-results.js';
import {namesOf} from './cfd-runs.js';
import {fieldsOf,methodFacts,prepare,schemeText,stopRules,threeMeshes} from './cfd-settings.js';
import {cfdRun} from './cfd-solver.js';
import {criticalRun} from './cfd-naca.js';

// Three meshes of one case with one scheme and one rule for the end of a run, and the line that tells the scheme.
const problemOf=(lab,x={})=>{const inputs={...defaults(lab),...x};let data=null;try{data=calculate(lab,inputs);}catch{} return cfdCase(lab,inputs,data);};
const finish=run=>{let last;for(last of run);return last;};
const labs=[['wall'],['collision'],['airfoil'],['cone'],['nozzle-design'],['nozzle'],['nozzle',{nozzleView:'External waves'}],['normal'],['rayleigh'],['fanno'],['heat-friction'],['critical-mach'],['tube'],['tube',{unsteadyExperiment:'Single-stage piston'}]];

test('three meshes are offered for every case: half as many cells in every direction, the chosen numbers, and twice as many',()=>{
 for(const [lab,x] of labs){
  const problem=problemOf(lab,x),{names,rows}=threeMeshes(problem),{usual}=prepare(problem),name=problem.title,keys=names.map(n=>n.key);assert.deepEqual(rows.map(r=>r.title),['Coarse','Medium','Fine'],name);
  assert.deepEqual(keys,fieldsOf(problem,prepare(problem))[0].fields.filter(f=>!f.choices).map(f=>f.key),name);assert.deepEqual(Object.values(rows[1].numbers),keys.map(k=>String(usual[k])),name);
  for(const key of keys)for(const [i,by] of [[0,.5],[2,2]])assert.ok(Math.abs(rows[i].numbers[key]-by*usual[key])<=1,`${name} ${key} ${rows[i].numbers[key]}`);
  const made=rows.map(r=>prepare(problem,r.numbers));assert.ok(made.every(m=>!Object.keys(m.wrong).length),name);assert.ok(made[0].cells<made[1].cells&&made[1].cells<made[2].cells,name);
  // the method and everything that ends a run are the same
  for(const m of made){assert.deepEqual(m.problem.method,made[1].problem.method,name);for(const key of ['limit','tight','cfl','start','end'])assert.deepEqual(m.problem[key],problem[key],`${name} ${key}`);assert.equal(m.value.steps,made[1].value.steps,name);}
  const list=namesOf(made.map(set=>({set,problem:set.problem})));assert.ok(new Set(list).size===3&&list.every(n=>/^[\d × ]+ cells$/.test(n)),`${name}: ${list}`);
 }
});

test('the meshes follow the numbers in the form, stay inside the limits and survive a wrong entry',()=>{
 const ramp=problemOf('wall'),numbers=own=>threeMeshes(ramp,own).rows.map(r=>`${r.numbers.along}x${r.numbers.across}`);
 assert.deepEqual(numbers({along:'60',across:'30'}),['30x15','60x30','120x60']);assert.deepEqual(numbers({along:'61',across:'30',flux:'roe'}),['31x15','61x30','122x60']);
 assert.deepEqual(numbers({along:'400',across:'300'}),['100x75','200x150','400x300'],'no finer mesh is possible');assert.deepEqual(numbers({along:'12',across:'6'}),['12x6','24x12','48x24'],'no coarser one either');
 assert.deepEqual(numbers({along:'many',across:'30'}),numbers({}));const ring=threeMeshes(problemOf('critical-mach'),{along:'50',across:'21'}).rows.map(r=>r.numbers);assert.ok(ring.every(n=>n.along%2===0));assert.deepEqual(ring.map(n=>n.along),['26','50','100']);
 const tube=threeMeshes(problemOf('tube'),{cells:'30',grid:'equal'});assert.deepEqual(tube.names.map(n=>n.label),['Cells along the tube']);assert.deepEqual(tube.rows.map(r=>r.numbers.cells),['30','60','120']);
});

test('finer meshes come closer to the shock angle of a ramp, and a run ends when the mass error is small enough too',()=>{
 const ramp=problemOf('wall',{M1:2.5,theta:20}),run=own=>{const set=prepare(ramp,own),last=finish(cfdRun(set.problem,set.level)),{mesh,r,u,v,p,wallPressure}=last.solver;return {...last,...mainRows(ramp.main,steadyTable(set.problem,{mesh,r,u,v,p,wallPressure,balance:last.balance}))[0]};};
 const usual=run({along:'60',across:'40'}),three=['30x20','60x40','120x80'].map(n=>{const [along,across]=n.split('x');return run({along,across,stop:'1e-6'});}),far=three.map(r=>Math.abs(r.cfd-r.exact));
 assert.ok(usual.settled&&usual.error>1e-6,String(usual.error));for(const r of three)assert.ok(r.settled&&r.error<1e-6&&!restless(r),`${r.error}`);assert.ok(far[0]>1.4*far[1]&&far[1]>1.4*far[2]&&far[2]<.05,String(far));
 assert.ok(Math.abs(usual.cfd-three[1].cfd)<.002,`${usual.cfd} ${three[1].cfd}`); // the usual rule is enough here
 const short=run({along:'60',across:'40',stop:'1e-6',steps:'60'});assert.ok(!short.settled&&!short.stalled&&short.iteration===60&&short.error>1e-6,`${short.iteration} ${short.error}`);
});

test('the search for a critical Mach number and a normal shock take the rule as well',()=>{
 const naca=prepare(problemOf('critical-mach'),{along:'64',across:'20',stop:'1e-4'}),last=finish(criticalRun(naca.problem,naca.level));assert.ok(last.settled&&last.error<1e-4,`${last.error}`);assert.ok(Math.abs(last.search.highest-1)<.0015);
 const duct=prepare(problemOf('normal'),{along:'60',stop:'1e-6'}),end=finish(cfdRun(duct.problem,duct.level));assert.ok(end.settled&&end.error<1e-6,`${end.error}`);
});

test('one line tells the scheme, and what is chosen for the end of a run stands in it',()=>{
 for(const [lab,x] of labs){
  const problem=problemOf(lab,x),line=own=>schemeText(prepare(problem,own).problem),usual=line();assert.match(usual,/^HLLC · MUSCL, van (Albada|Leer) · (Implicit|Explicit), ?.*Courant number [\d.]+$|^HLLC · MUSCL, van Albada · Implicit \(LU-SGS\), Courant number [\d.]+$/,problem.title);
  for(const own of [{flux:'roe'},{rebuild:'weno5-z'},{time:'ssprk3'},{courant:'.3'}]){const text=line(own);assert.ok(text!==usual&&!/undefined|null|NaN/.test(text),`${problem.title}: ${text}`);}
  const facts=methodFacts(prepare(problem,{stop:'1e-5'}).problem).map(f=>f[0]);assert.equal(facts.includes('End of a run'),!problem.unsteady,problem.title);
  const all=fieldsOf(problem,prepare(problem));assert.deepEqual(all.map(g=>g.title),['Mesh','Active scheme']);assert.ok(all[0].fields.every(f=>!f.more)&&all[1].fields.every(f=>f.more),problem.title);assert.equal(all[1].fields.some(f=>f.key==='stop'),!problem.unsteady);
 }
 for(const [key,{words}] of Object.entries(stopRules).slice(1))assert.equal(key,`1e-${[...words.replace('10⁻','')].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c)).join('')}`);
 const ramp=problemOf('wall');assert.ok(schemeText(prepare(ramp,{stop:'1e-5'}).problem).endsWith('Mass error below 10⁻⁵'));assert.equal(prepare(ramp,{stop:'often'}).value.stop,'rest');
 assert.deepEqual(namesOf([{},{stop:'1e-4'},{stop:'1e-6'}].map(own=>{const set=prepare(ramp,own);return {set,problem:set.problem};})),['ends at rest','mass error below 10⁻⁴','mass error below 10⁻⁶']);
});
