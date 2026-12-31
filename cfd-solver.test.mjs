import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {normalShock} from './physics.js';
import {buildMesh,cellCount} from './cfd-mesh.js';
import {balance,cfdRun,chokedText,eulerSolver} from './cfd-solver.js';
import {cfdCase} from './cfd-cases.js';

const problemOf=(lab,x={})=>{const inputs={...defaults(lab),...x};let data=null;try{data=calculate(lab,inputs);}catch{}return cfdCase(lab,inputs,data);};
const finish=(problem,level)=>{let last;for(last of cfdRun(problem,level));return last;};
const straight=(cells,rows,lower,upper)=>({columns:[{cells}],bands:[{cells:rows,lower:[lower],upper:[upper]}]});

test('every cell of a mesh is closed and has a positive area, on all three meshes',()=>{
 const cases=[['wall'],['wall',{wallShape:'Expansion corner'}],['airfoil'],['cone'],['cone',{bodyGeometry:'Wedge'}],['nozzle',{nozzleView:'Nozzle + external waves'}],['nozzle-design'],['normal'],['critical-mach'],['rayleigh']];
 for(const [lab,x] of cases)for(const level of [0,1,2]){
  const problem=problemOf(lab,x),mesh=buildMesh(problem.mesh,level),sum=[0,1].map(()=>new Float64Array(mesh.cells)),name=`${problem.title}, mesh ${level}`;
  assert.equal(mesh.cells,cellCount(problem.mesh,level),name);
  for(let f=0;f<mesh.faces;f++)[mesh.nx,mesh.ny].forEach((n,k)=>{sum[k][mesh.a[f]]+=n[f]*mesh.area[f];sum[k][mesh.b[f]]-=n[f]*mesh.area[f];});
  for(let e=0;e<mesh.edges;e++)[mesh.ex,mesh.ey].forEach((n,k)=>{sum[k][mesh.ec[e]]+=n[e]*mesh.earea[e];});
  if(mesh.axisymmetric)for(let c=0;c<mesh.cells;c++)sum[1][c]-=mesh.plane[c]; // the pressure on the sides of a slice of a ring
  if(!mesh.sections)for(let c=0;c<mesh.cells;c++){const size=Math.sqrt(mesh.plane[c]);assert.ok(Math.hypot(sum[0][c],sum[1][c])<1e-9*Math.max(1,size),`${name}: cell ${c} is open`);}
  assert.ok(mesh.volume.every(v=>v>0)&&mesh.plane.every(v=>v>0),`${name}: a cell without area`);
 }
});

test('a uniform stream stays uniform on slanted cells',()=>{
 const mesh=buildMesh(straight(10,6,[[0,0],[2,0]],[[.5,1],[2.8,1]]),1),stream=[1,2.2,0,1/1.4],solver=eulerSolver(mesh,{gamma:1.4,patches:{inlet:{type:'fixed',state:stream},outlet:{type:'open'}}});
 solver.set(stream);for(let i=0;i<20;i++)solver.step(10);
 for(let c=0;c<mesh.cells;c++)[solver.r,solver.u,solver.v,solver.p].forEach((list,k)=>assert.ok(Math.abs(list[c]-stream[k])<1e-11));
});

test('in a smooth flow without shocks the error of the stagnation pressure falls with the square of the cell size',()=>{
 const x=Array.from({length:577},(_,i)=>i/192),bump=x.map(x=>[x,x>1&&x<2?.05*(1-Math.cos(2*Math.PI*(x-1))):0]),p0=(1+.2*.4**2)**3.5/1.4,r0=(1+.2*.4**2)**2.5;
 const problem={gamma:1.4,mesh:straight(36,12,bump,x.map(x=>[x,1])),patches:{inlet:{type:'total',p0,r0},outlet:{type:'pressure',p:1/1.4}},start:[1,.4,0,1/1.4],limit:3000};
 const errors=[0,1,2].map(level=>{const {solver:{mesh,r,u,v,p}}=finish(problem,level);let sum=0,area=0;for(let c=0;c<mesh.cells;c++){const M2=(u[c]**2+v[c]**2)*r[c]/(1.4*p[c]);sum+=mesh.plane[c]*Math.abs(p[c]*(1+.2*M2)**3.5/p0-1);area+=mesh.plane[c];}return sum/area;});
 assert.ok(errors[0]<2e-3&&errors[0]/errors[1]>3&&errors[1]/errors[2]>3,errors.join());
});

test('a standing normal shock has the jump of the exact relations and lets the same mass flow through',()=>{
 for(const M1 of [1.1,2,5]){
  const last=finish(problemOf('normal',{M1}),0),{mesh,r,u,p}=last.solver,part=mesh.parts[0],c=part.start[mesh.ni-4]+(part.nj>>1),n=normalShock(M1,1.4);
  assert.ok(last.settled&&Math.abs(p[c]*1.4/n.p-1)<.004&&Math.abs(u[c]/Math.sqrt(1.4*p[c]/r[c])/n.M2-1)<.004,`M = ${M1}`);
  const {in:into,out}=balance(last.solver);assert.ok(Math.abs(into/out-1)<1e-3);
 }
});

test('a stream that cannot pass a narrow passage is reported as choked',()=>{
 const problem={gamma:1.4,mesh:straight(30,8,[[0,0],[1,0],[2,.45],[3,.45]],[[0,1],[3,1]]),patches:{inlet:{type:'fixed',state:[1,1.5,0,1/1.4]},outlet:{type:'open'}},start:[1,1.5,0,1/1.4],limit:3000};
 assert.throws(()=>finish(problem,0),new RegExp(chokedText.slice(0,30)));
});

test('a run tells how far it is, and the finer meshes start from the coarser ones',()=>{
 const levels=new Set();let before=0,last;
 for(last of cfdRun(problemOf('wall'),1,{every:5})){levels.add(last.level);assert.ok(last.total>before&&last.error>=0);before=last.total;}
 assert.deepEqual([...levels],[0,1]);assert.equal(last.history.length,last.total);assert.ok(last.done&&last.settled&&last.error<1e-5);
});
