import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {solveTube} from './tube-input.js';
import {openEnd} from './tube-boundary-preview.js';
import {cfdCase} from './cfd-cases.js';
import {tubeBest,tubeComparison,tubeExact,tubeFronts,tubeRun,tubeStates} from './cfd-tube.js';

const problemOf=x=>{const inputs={...defaults('tube'),...x};return cfdCase('tube',inputs,calculate('tube',inputs));};
const run=(problem,level)=>{const frames=[];let last;for(last of tubeRun(problem,level))frames.push(last.frame);return {frames,last};};
// the largest difference in percent in the uniform regions, and of the speeds of the waves
const worst=(problem,level)=>{
 const {frames,last}=run(problem,level),{groups}=tubeComparison(problem,frames[tubeBest(problem,frames)],last.counts),off=pick=>Math.max(0,...groups.filter(pick).flatMap(g=>g.rows).map(r=>Math.abs(r.cfd-r.exact)/Math.max(Math.abs(r.exact),{'m/s':1,'':.01}[r.unit]??0)));
 assert.ok(groups.length>1,problem.title);assert.equal(frames.length,121);
 return {last,states:100*off(g=>g.title.startsWith('Region')),waves:100*off(g=>/Waves|Shocks/.test(g.title))};
};

test('the exact solution of the shock tube has the states of the lab between its waves',()=>{
 const problem=problemOf({}),{result:q}=solveTube({...defaults('tube')}),t=.4*Math.min(problem.exact.until,problem.end),at=xi=>tubeExact(problem,xi*t,t);
 assert.ok(Math.abs(at((q.contact+q.shockSpeed)/2).p/q.p-1)<1e-12&&Math.abs(at((q.contact+q.shockSpeed)/2).rho/q.rho2-1)<1e-12);
 assert.ok(Math.abs(at((q.contact+q.tail)/2).rho/q.rho3-1)<1e-12);assert.ok(Math.abs(at(q.head*1.01).u)<1e-12);
 const inFan=at((q.head+q.tail)/2);assert.ok(inFan.p>q.p&&inFan.u>0&&inFan.u<q.u);
 assert.deepEqual(tubeStates(problem,t,problem.tube.zones[0].from,problem.tube.zones[1].to).map(s=>s.name),['1','2','3','4']);assert.equal(tubeFronts(problem).filter(w=>w.kind==='shock').length>=1,true);
});

test('shock tubes, pistons and a closed valve agree with the exact waves; mass and energy are kept',()=>{
 for(const [name,x] of [['default',{}],['strong',{tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10,p1:100,T1:300,T4:300}],['helium on air',{driverGas:'Helium (He)',T4:300,T1:300,finiteDriverLength:8,finiteDrivenLength:4}],
  ['moving gas',{tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10,tubeInitialVelocity:-200,p1:100,T1:300,T4:300}],['piston',{unsteadyExperiment:'Single-stage piston',pistonSpeed1:150,finiteEndTime:10}],['two speeds',{unsteadyExperiment:'Two-stage piston',pistonSpeed1:25,pistonSpeed2:50,pistonDelay:5,finiteEndTime:15}],['valve',{unsteadyExperiment:'Sudden valve closure',valveInletSpeed:60}]]){
  const {last,states,waves}=worst(problemOf(x),1);assert.ok(states<.5&&waves<.4,`${name}: ${states} ${waves}`);
  assert.ok(Math.abs(last.checks.mass-1)<1e-9&&Math.abs(last.checks.energy-1)<1e-9,`${name}: mass ${last.checks.mass}, energy ${last.checks.energy}`);
 }
});

test('the error falls with the number of cells',()=>{
 const problem=problemOf({}),[a,b]=[0,1].map(level=>worst(problem,level).states);assert.ok(b<.65*a,`${a} ${b}`);
});

test('an open end keeps the pressure outside',()=>{
 const problem=problemOf({tubeRightBoundary:openEnd,finiteEndTime:40}),{frames,last}=run(problem,0),outside=problem.tube.zones[1].state[2],[,air]=problem.tube.zones;assert.equal(problem.tube.right.type,'open');
 assert.ok(frames.every(f=>f.p.every(p=>p>0)&&f.r.every(r=>r>0)));
 // the run ends when the surface between the gases has come to the open end
 assert.ok(last.done&&last.frame.time<problem.end&&air.to-last.frame.x[last.counts[0]]<.05*(air.to-air.from));
 // while the gas leaves slower than sound, its pressure at the end is the one outside
 const {gamma:g}=problem.tube.zones[1],slow=frames.filter(f=>f.time>.6*problem.end&&f.u.at(-1)>0&&f.u.at(-1)<.8*Math.sqrt(g*f.p.at(-1)/f.r.at(-1)));for(const f of slow)assert.ok(Math.abs(f.p.at(-1)/outside-1)<.05);
});
