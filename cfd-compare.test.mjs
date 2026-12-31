import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {cfdCase} from './cfd-cases.js';
import {cfdRun} from './cfd-solver.js';
import {tubeRun} from './cfd-tube.js';
import {largestDifference,steadyTable,tubeDistance,tubeWaves} from './cfd-charts.js';
import {fieldsOf,prepare} from './cfd-settings.js';
import {added,curveColours,frameAt,freeSlot,namesOf,slotFor} from './cfd-runs.js';
import {formatNumericText} from './display-precision.js';
import {createUnitView} from './unit-system.js';

const caseOf=(lab,more={})=>{const inputs={...defaults(lab),...more};return cfdCase(lab,inputs,calculate(lab,inputs));};
const ramp=caseOf('wall'),tube=caseOf('tube'),duct=caseOf('fanno');
const made=(problem,own={})=>{const set=prepare(problem,own);return {set,problem:set.problem};};
const options=(problem,key)=>fieldsOf(problem,prepare(problem)).flatMap(g=>g.fields).find(f=>f.key===key).choices.flatMap(g=>g[1]);

test('every scheme has a short name of its own, which no other format of numbers and no other units change',()=>{
 const us=createUnitView('US');
 for(const problem of [ramp,tube,duct])for(const key of ['flux','rebuild','time']){
  const runs=options(problem,key).map(([value])=>made(problem,{[key]:value})),names=namesOf(runs);assert.ok(runs.length>2&&new Set(names).size===names.length,names.join(', '));
  for(const name of [...names,...namesOf(runs,{always:['flux','rebuild'],never:['mesh','grid']})]){
   assert.ok(name.length>2&&name.length<64&&!/undefined|NaN/.test(name),name);assert.equal(us.text(name,4),name);assert.equal(formatNumericText(name,v=>String(Number(v.toPrecision(4)))),name);
  }
 }
});

test('names tell only what differs, and no two are equal',()=>{
 const named=(problem,list,rule)=>namesOf(list.map(own=>made(problem,own)),rule);
 assert.deepEqual(named(ramp,[{},{flux:'roe'}]),['HLLC','Roe, with entropy fix']);
 assert.deepEqual(named(ramp,[{},{flux:'roe'}],{always:['flux','rebuild']}),['HLLC · MUSCL, van Albada','Roe, with entropy fix · MUSCL, van Albada']);
 assert.deepEqual(named(tube,[{},{courant:'0.2'}]),['Courant 0.45','Courant 0.2']);
 assert.deepEqual(named(tube,[{},{cells:'800'},{cells:'800',grid:'equal'}]).map(n=>/cells · (moving|fixed) mesh$/.test(n)),[true,true,true]);
 assert.deepEqual(named(ramp,[{along:'90',across:'30'},{along:'90',across:'31'}]),['90 × 30 cells','90 × 31 cells']);
 assert.deepEqual(named(ramp,[{flux:'jst'},{}]),['JST','HLLC']);assert.deepEqual(named(ramp,[{flux:'jst'},{},{rebuild:'teno5'}]),['JST','HLLC · MUSCL, van Albada','HLLC · TENO5'],'a central scheme has no reconstruction');
 assert.deepEqual(named(ramp,[{},{},{flux:'ausm-plus'},{}]),['HLLC','HLLC (2)','AUSM⁺','HLLC (3)']);
 assert.deepEqual(named(ramp,[{flux:'slau2'}]),['SLAU2']);assert.deepEqual(namesOf([]),[]);
});

test('a run keeps its colour, and the ninth curve takes the place of the oldest one',()=>{
 let runs=[];const run=(key,several)=>{const slot=slotFor(runs,key,several);runs=added(runs,{key,slot,result:{cells:10}});return slot;};
 assert.deepEqual([...'abc'].map(k=>run(k)),[0,1,2]);assert.equal(run('b'),1,'again');assert.equal(runs.length,3);
 runs[1].slot=-1;assert.equal(freeSlot(runs),1);assert.equal(run('d'),1);assert.equal(run('b'),3,'its colour has gone to another run');
 assert.deepEqual([...'efgh'].map(k=>run(k)),[4,5,6,7]);assert.equal(freeSlot(runs),-1);
 assert.equal(run('i',true),-1,'several schemes: a ninth one stays in the list only');assert.equal(run('j'),0);assert.equal(runs.find(r=>r.key==='a').slot,-1);
 assert.equal(new Set(runs.map(r=>r.slot).filter(s=>s>=0)).size,8);assert.equal(new Set(curveColours).size,8);
});

test('old runs without a curve go first when the memory is full, and never the new one',()=>{
 const run=(key,slot)=>({key,slot,result:{cells:1000},frames:Array(120)}),size=16*1000*120,three=[run('a',0),run('b',-1),run('c',1)];
 assert.deepEqual(added(three,run('d',2),4*size).map(r=>r.key),['a','b','c','d']);assert.deepEqual(added(three,run('d',2),3*size).map(r=>r.key),['a','c','d']);assert.deepEqual(added(three,run('d',2),2*size).map(r=>r.key),['c','d']);assert.deepEqual(added(three,run('d',2),1).map(r=>r.key),['d']);
 assert.deepEqual(added([...three,{key:'e',slot:-1}],run('b',4)).map(r=>r.key+r.slot),['a0','b4','c1','e-1'],'a repeated run stays at its place, one without a result needs no memory');
});

test('the state of a tube at a time is the last one that is not later',()=>{
 const frames=[0,.1,.2,.30000000000000004].map(time=>({time}));for(const [time,i] of [[0,0],[.05,0],[.1,1],[.3,3],[.29,2],[9,3]])assert.equal(frameAt(frames,time),frames[i],String(time));
});

test('the differences in the list are those of the validation tables',()=>{
 // shock tube, 400 fixed cells and SSPRK3, density at 80 % of the time of the analytical solution
 for(const [own,percent] of [[{},.16],[{flux:'roe'},.13],[{rebuild:'first'},.97],[{rebuild:'weno5-z'},.12]]){
  const {problem,level}=prepare(tube,{cells:'400',grid:'equal',time:'ssprk3',...own});let last;for(last of tubeRun({...problem,end:.8*tube.exact.until},level,{frames:1}));
  const far=tubeDistance(tube,last.frame,last.counts,'density');assert.ok(Math.abs(far-percent)<.0051,`${JSON.stringify(own)}: ${far}`);
  assert.ok(Number.isNaN(tubeDistance(tube,{...last.frame,time:0},last.counts,'density'))&&Number.isNaN(tubeDistance(tube,{...last.frame,time:1.01*tube.exact.until},last.counts,'density')),'no number without an analytical state');
 }
 const {problem,level}=prepare(caseOf('wall',{M1:2.5,theta:25}));let last;for(last of cfdRun(problem,level,{every:10}));const {mesh,r,u,v,p,wallPressure}=last.solver,groups=steadyTable(problem,{mesh,r,u,v,p,wallPressure,balance:last.balance}),far=largestDifference(groups);
 assert.ok(far>.05&&far<.6,String(far));assert.ok(groups.flatMap(g=>g.rows).filter(r=>r.exact&&r.key!=='angle').every(r=>100*Math.abs(r.cfd/r.exact-1)<=far+1e-12));assert.ok(Number.isNaN(largestDifference([{rows:[{key:'M',cfd:2},{key:'angle',cfd:30,exact:29}]}])));
});

test('the waves of a tube can be enlarged where they are',()=>{
 const waves=tubeWaves(tube),until=tube.exact.until,[x0,x1]=[tube.tube.zones[0].from,tube.tube.zones.at(-1).to];
 assert.deepEqual(waves.map(w=>w.label).slice(0,3).sort(),['Expansion fan','Shock','Surface between the gases']);assert.equal(new Set(waves.map(w=>w.label)).size,waves.length);assert.equal(new Set(waves.map(w=>w.id)).size,waves.length);
 for(const w of waves){assert.equal(w.at(0),null);assert.equal(w.at(1.001*until),null);for(const f of [.2,.5,.9]){const at=w.at(f*until);if(at)assert.ok(at[0]<=at[1]&&at[1]>x0&&at[0]<x1,w.label);}}
 const shock=waves.find(w=>w.label==='Shock'),[a]=shock.at(.3*until),[b]=shock.at(.31*until);assert.ok(b>a,'the shock moves');
});
