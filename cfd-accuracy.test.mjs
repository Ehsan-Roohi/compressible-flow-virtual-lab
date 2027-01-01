import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {chapter6BookExamples,regularObliqueReflectionExamples} from './chapter6-book.js';
import {trackingPreset,regularReflectionExample} from './wave-tracker.js';
import {cfdCase} from './cfd-cases.js';
import {cfdRun} from './cfd-solver.js';
import {steadyTable} from './cfd-charts.js';

// The calculation on the medium mesh beside the analytical solution of the lab. Largest difference allowed, in percent, and
// for angles in degrees. The mean values of a curved nozzle differ a little from the one-dimensional solution. In the exit of a
// designed nozzle every single cell counts, up to the wall, and the design itself is not exact there.
const book=(lab,i)=>chapter6BookExamples.filter(e=>e.lab===lab)[i].inputs;
const cases=[
 ['compression ramp','wall',book('wall',1),.4,.2],['expansion corner','wall',{wallShape:'Expansion corner'},.2,.2],
 ['reflection of a shock','wall',regularObliqueReflectionExamples.wall.inputs,.3,.3],['regular reflection, tracked','wall',trackingPreset(regularReflectionExample),.6,.3],
 ['crossing shocks','collision',{},.6,.5],['airfoil','airfoil',{},.7,.5],['wedge with a wall below','cone',{...regularObliqueReflectionExamples.cone.inputs,nearbyWall:'Below wedge'},.7,.5],
 ['cone','cone',{},.4,.2],['minimum-length nozzle','nozzle-design',{},.4,.3],['normal shock','normal',{},.3,.2],
 ['heat','rayleigh',{},.02,1],['friction','fanno',{},.02,1],['heat and friction','heat-friction',{},.02,1],['nozzle with a shock','nozzle',{},1.2,1],
 ['jet below the pressure outside','nozzle',{nozzleView:'External waves',backRatio:.1067},.5,.4],['jet above the pressure outside','nozzle',{nozzleView:'External waves',backRatio:.02},.5,.4],
];
for(const [name,lab,x,most,angle] of cases)test(`${name}: agrees with the analytical solution`,()=>{
 const inputs={...defaults(lab),...x},problem=cfdCase(lab,inputs,calculate(lab,inputs));let last;for(last of cfdRun(problem,1));
 assert.ok(last.settled,'not settled');const {in:into,out}=last.balance;assert.ok(Math.abs(into/out-1)<2e-3,`mass ${into/out}`);
 const {mesh,r,u,v,p,wallPressure}=last.solver,rows=steadyTable(problem,{mesh,r,u,v,p,wallPressure,balance:last.balance}).flatMap(g=>g.rows.map(row=>({...row,name:`${g.title}, ${row.label}`}))).filter(r=>Number.isFinite(r.exact)&&r.key!=='width'&&!/linearized/.test(r.name)); // the width of a shock comes from the mesh
 assert.ok(rows.length>2,'nothing to compare');
 for(const {name,key,unit,cfd,exact,of} of rows){const single=key==='exit',off=unit==='°'?Math.abs(cfd-exact):100*Math.abs(cfd-exact)/(of??Math.max(Math.abs(exact),.02));assert.ok(off<(unit==='°'?single?.4:angle:single?1.1:most),`${name}: ${cfd} instead of ${exact}`);}
});
