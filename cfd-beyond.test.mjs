import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {fannoRatios,normalShock,obliqueShock,isentropic} from './physics.js';
import {cfdCase} from './cfd-cases.js';
import {cfdRun,chokedText} from './cfd-solver.js';
import {sectionProfile} from './cfd-results.js';
import {steadyTable} from './cfd-charts.js';

// Flows for which the lab has no analytical solution, and flows that are hard to reach. What is known of them from the exact
// relations is checked: stagnation pressures behind shocks, choked mass flows, the place of a shock, sums over the passage.
function run(lab,x={},level=0){
 const inputs={...defaults(lab),...x};let data=null,margin,problem,last;try{data=calculate(lab,inputs);}catch{}
 for(let i=0;;i++){ // a passage that would choke gets more room, as in the page
  problem=cfdCase(lab,inputs,data,margin);
  try{for(last of cfdRun(problem,level));break;}catch(e){if(e.message!==chokedText||!problem.again||i>5)throw e;margin=problem.again;}
 }
 const {mesh,r,u,v,p,wallPressure}=last.solver,field={mesh,r,u,v,p,wallPressure,balance:last.balance},g=problem.gamma;
 assert.ok(last.settled,'not settled');assert.ok(Math.abs(last.balance.out/last.balance.in-1)<3e-3,`mass ${last.balance.out/last.balance.in}`);
 const rows=steadyTable(problem,field).flatMap(t=>t.rows.map(row=>({...row,name:`${t.title}, ${row.label}`}))),value=name=>{const row=rows.find(r=>r.name.includes(name));assert.ok(row,name);return row.cfd;};
 const mach=c=>Math.hypot(u[c],v[c])/Math.sqrt(g*p[c]/r[c]),total=c=>g*p[c]*isentropic(mach(c),g).p0p; // over the pressure of the stream
 return {problem,field,last,rows,value,mach,total,wall:Math.max(...wallPressure.filter((_,e)=>!mesh.patch[e]))*g,cells:Array.from({length:mesh.cells},(_,c)=>c)};
}
const near=(value,wanted,percent,what='')=>assert.ok(Math.abs(value/wanted-1)<percent/100,`${what} ${value} instead of ${wanted}`);

test('a detached shock in front of a ramp and of a wedge stands where Moeckel puts it, and the gas at the corner comes to rest',()=>{
 for(const [lab,x,M,name,far] of [['wall',{wallShape:'Compression ramp',M1:2,theta:44},2,'Distance in front of the corner',1.028],['wall',{wallShape:'Compression ramp',M1:3,theta:44},3,'Distance in front of the corner',.34],['cone',{bodyGeometry:'Wedge',M:3,thetaCone:45},3,'Distance in front of the tip',.36]]){
  const c=run(lab,x),stop=normalShock(M,c.problem.gamma).p*isentropic(normalShock(M,c.problem.gamma).M2,c.problem.gamma).p0p;
  near(c.value(name),far,13,`${lab} M ${M}: distance`);near(c.wall,stop,3,`${lab} M ${M}: highest pressure`);
 }
});

test('a corner on a wall of several segments, and shocks that merge into one that cannot be attached',()=>{
 const corner=run('wall',{wallShape:'Custom wall',boundaryMode:'Single wall',M1:2.5,wallSegments:[{angle:10,length:.6},{angle:42,length:.4}]});
 // the gas at the second corner comes to rest behind one normal shock, or behind the shock of the first corner and a normal one
 const first=obliqueShock(2.5,Math.PI/18),stop=[normalShock(2.5).p0,first.p0*normalShock(first.M2).p0].map(p0=>p0*isentropic(2.5).p0p);
 assert.ok(corner.wall>.97*stop[0]&&corner.wall<1.01*stop[1],`${corner.wall} between ${stop}`);assert.match(corner.problem.notes.join(' '),/larger than an attached shock allows/);
 const same={interactionType:'Same-direction shocks',alpha:0,geometryMode:'Custom geometry',cornerSpacing:1,channelHeight:1},merged=run('collision',{...same,M1:3,thetaUpper:15,thetaLower:25});
 assert.match(merged.problem.notes.join(' '),/shocks from the corners merge/);assert.ok(merged.cells.some(c=>merged.mach(c)<.6));near(merged.value('Region 1, Mach number'),3,.1);
});

test('where a shock cannot be reflected regularly from a wall, a normal shock stands on the wall',()=>{
 const M=2,c=run('cone',{bodyGeometry:'Wedge',M,wallDistance:1,thetaCone:15,nearbyWall:'Below wedge'}),{mesh}=c.field,part=mesh.parts[0],row=Array.from({length:part.to-part.from},(_,i)=>part.start[part.from+i]),k=row.findIndex(cell=>c.mach(cell)<1);
 assert.ok(k>5);near(c.total(row[k-6])/isentropic(M).p0p,1,.1,'in front of the shock');near(c.total(row[k+3])/isentropic(M).p0p,normalShock(M).p0,2,'stagnation pressure behind it');
 near(Math.max(...row.slice(k,k+8).map(cell=>c.field.p[cell]))*c.problem.gamma,normalShock(M).p,4,'pressure behind it');
});

test('a wedge with a detached shock beside a wall',()=>{
 const c=run('cone',{bodyGeometry:'Wedge',M:2,wallDistance:1,thetaCone:25,nearbyWall:'Below wedge'}),n=normalShock(2),{mesh}=c.field;
 near(Math.max(...c.field.wallPressure.filter((_,e)=>!mesh.patch[e]&&Math.abs(mesh.cx[mesh.ec[e]])<.05))*c.problem.gamma,n.p*isentropic(n.M2).p0p,7,'pressure at the tip'); // the first cell there is too high by 6.4, 5.3 and 3.8 % on the three meshes
});

test('a passage that would choke is made shorter until the stream gets through',()=>{
 const c=run('wall',{wallShape:'Ramjet inlet — Regular shock reflection',M1:2,theta:25});assert.match(c.problem.notes.join(' '),/end before the passage would choke/);assert.ok(c.cells.some(k=>c.mach(k)<1));near(Math.max(...c.cells.map(k=>c.mach(k))),2,1);
});

test('an inlet with two different sides agrees on both of them',()=>{
 const c=run('wall',{wallShape:'Custom wall',customInteraction:'Ramjet inlet · multiple ramps',inletFlowSide:'Both sides',inletLowerDefinition:'Independent lower side',inletSolutionVersion:2,M1:2.5,upperWallSegments:[{angle:7,length:.5},{angle:15,length:.5}],inletLowerSegments:[{angle:8,length:1}]},1);
 const both=c.rows.filter(r=>Number.isFinite(r.exact)&&/Region|Shock/.test(r.name));assert.ok(both.some(r=>/Region U/.test(r.name))&&both.some(r=>/Region L/.test(r.name)));
 for(const r of both)assert.ok(r.unit==='°'?Math.abs(r.cfd-r.exact)<1:Math.abs(r.cfd/r.exact-1)<.05,`${r.name}: ${r.cfd} instead of ${r.exact}`);
});

test('a long duct lets through what its friction allows, also with a hot wall',()=>{
 for(const lambda of [2,20,300]){const c=run('fanno',{M1:.6,lambda});let a=1e-4,b=.999;for(let i=0;i<60;i++){const m=(a+b)/2;if(fannoRatios(m).F>lambda)a=m;else b=m;}near(c.value('Inlet, Mach number'),a,.6,`friction ${lambda}: inlet Mach number`);}
});

test('in a supersonic duct that is too long a shock stands where the friction puts it',()=>{
 const g=1.4,M1=2,lambda=.4,F=M=>fannoRatios(M,g).F,left=M=>F(M1)-F(M)+F(normalShock(M,g).M2)-lambda;let a=1.0001,b=M1;for(let i=0;i<60;i++){const m=(a+b)/2;if(left(m)>0)b=m;else a=m;}
 const place=(F(M1)-F(a))/lambda,c=run('fanno',{M1,lambda},1),along=sectionProfile(c.field,c.problem),k=along.findIndex(([,s])=>s.M<1);
 assert.ok(k>0);assert.ok(Math.abs(along[k][0]-place)<.02,`shock at ${along[k][0]} instead of ${place}`);near(along[k-3][1].M,a,1.5,'Mach number in front of the shock');near(c.value('Outlet, Mach number'),1,1.5);
});

test('normal shocks from the weakest to very strong ones',()=>{
 for(const [M1,gamma] of [[1.001,1.4],[1.5,1.2],[8,1.4],[20,1.4],[50,1.4],[10,1.1]]){
  const c=run('normal',{M1,fluid:'Custom gas',gamma,R:287});
  for(const r of c.rows)if(Number.isFinite(r.exact)&&r.key!=='width')near(r.cfd,r.exact,r.name.includes('Stagnation pressure')?2:.8,`M ${M1}, γ ${gamma}: ${r.name}`);
 }
});

test('a slow stream in a widening nozzle keeps its stagnation pressure everywhere, also on the axis',()=>{
 const c=run('nozzle',{nozzleType:'Diverging'},1),first=c.total(0);
 for(const k of c.cells)near(c.total(k),first,1.5,'stagnation pressure');
});

test('a comparison of two methods is calculated for the wall of the first one',()=>{
 const inputs={...defaults('nozzle-design')},key=Object.keys(inputs).find(k=>/both/i.test(String(inputs[k]))||/method/i.test(k));assert.ok(key);
 const c=run('nozzle-design',{[key]:'Compare both'});assert.ok(c.value('Mach number')>1);assert.match(c.problem.notes.join(' '),/method\./);
});
