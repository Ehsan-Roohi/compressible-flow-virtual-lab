import test from 'node:test';import assert from 'node:assert/strict';
import {solveWedge,solveBodyLab,changeWedgeInput,wedgeKnownInputs,wedgePressureSolutions} from './wedge-cone.js';import {rad,deg,obliqueShock,isentropic} from './physics.js';
import {wedgeGeometry} from './wedge-graphics.js';
import {calculate,defaults,inputDefinitions} from './labs.js';import {sceneSVG} from './graphics.js';import {plotOptions} from './plot-options.js';import {probeWedge,probeBody} from './body-probe.js';import {coneGeometry} from './cone-probe.js';
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,`${a} != ${b}`);
test('Independent NASA NPARC 15-degree wedge at Mach 2.5, zero and nonzero incidence',()=>{
 // https://www.grc.nasa.gov/www/wind/valid/wedge/wedge.html, Table 2 (rounded).
 for(const x of [{thetaCone:15,wedgeAlpha:0},{thetaCone:20,wedgeAlpha:5}]){const f=solveWedge({M:2.5,...x}).faces[0];near(deg(f.beta),36.94490,2e-5);near(f.surface.M,1.873526,2e-6);near(f.surface.p,2.467500,2e-6);near(f.surface.T,1.321958,2e-6);near(f.surface.rho,1.866549,2e-6);}
});
test('Wedge inverse input modes recover the NASA reference and use that Mach for dimensional properties',()=>{
 const x={...defaults('cone'),bodyGeometry:'Wedge',thetaCone:15,M:4,
  inletPressureType:'Stagnation pressure',p1:400,temperatureInput:'Stagnation temperature',T1:600};
 for(const [wedgeKnownInput,key,value] of [
  [wedgeKnownInputs.angle,'wedgeShockBeta',36.9449],
  [wedgeKnownInputs.pressure,'wedgeShockPressureRatio',2.4675],
 ]){
  const inputs={...x,wedgeKnownInput,[key]:value};
  const d=calculate('cone',inputs),M=d.result.wedge.M,iso=isentropic(M);
  near(M,2.5,2e-6);
  near(d.result.freestream.T,600/iso.T0T);
  near(d.result.freestream.p,400000/iso.p0p);
  assert.ok(d.rows.some(r=>r.label.includes('Recovered freestream Mach')&&r.value===M));
  const keys=inputDefinitions('cone',inputs).map(f=>f.key);
  assert.ok(keys.includes(key)&&keys.includes('wedgeShockFace')&&!keys.includes('M'));
 }
});
test('Wedge inverse supports both pressure solutions, incidence and an attached strong shock',()=>{
 const x={...defaults('cone'),bodyGeometry:'Wedge',thetaCone:15,M:3,wedgeAlpha:5,wedgeShockFace:'Lower'};
 const direct=solveWedge(x).faces[1],byPressure=changeWedgeInput(x,wedgeKnownInputs.pressure);
 const results=wedgePressureSolutions.map(wedgePressureSolution=>
  calculate('cone',{...byPressure,wedgePressureSolution}).result.wedge);
 near(results[0].M,3);
 assert.ok(results[1].faces[1].beta>results[0].faces[1].beta);
 assert.ok(results[1].M<results[0].M);
 for(const r of results)near(r.faces[1].surface.p,direct.surface.p);
 const strong=obliqueShock(3,rad(20),1.4,'strong');
 const byAngle={...x,wedgeKnownInput:wedgeKnownInputs.angle,wedgeShockBeta:deg(strong.beta)};
 const r=calculate('cone',byAngle).result.wedge;
 near(r.M,3);near(r.faces[1].surface.M,strong.M2);
 near(changeWedgeInput(byAngle,wedgeKnownInputs.mach).M,3);
});
test('Wedge inverse keeps endpoint Mach values and explains incompatible measurements',()=>{
 const x={...defaults('cone'),bodyGeometry:'Wedge',thetaCone:15,M:10};
 near(calculate('cone',changeWedgeInput(x,wedgeKnownInputs.angle)).result.wedge.M,10);
 assert.throws(()=>calculate('cone',{...x,wedgeKnownInput:wedgeKnownInputs.angle,wedgeShockBeta:10}),/greater than/);
 assert.throws(()=>calculate('cone',{...x,wedgeKnownInput:wedgeKnownInputs.pressure,wedgeShockPressureRatio:1.05}),/too low/);
 assert.throws(()=>calculate('cone',{...x,wedgeKnownInput:wedgeKnownInputs.angle,wedgeAlpha:20}),/into compression/);
 assert.ok(inputDefinitions('cone',{...x,bodyGeometry:'Compare both',wedgeKnownInput:wedgeKnownInputs.angle}).some(f=>f.key==='M'));
});
test('Incidence mirrors upper/lower states and preserves total temperature and EOS',()=>{
 const a=solveWedge({M:3,thetaCone:10,wedgeAlpha:4}),b=solveWedge({M:3,thetaCone:10,wedgeAlpha:-4});
 for(let i=0;i<2;i++){const f=a.faces[i],g=b.faces[1-i];for(const k of ['M','p','T','rho','p0','u'])near(f.surface[k],g.surface[k]);near(f.turn,-g.turn);near(f.surface.T*(1+.2*f.surface.M**2),1+.2*9);near(f.surface.p,f.surface.T*f.surface.rho);}
 near(a.faces[0].turn,rad(6));near(a.faces[1].turn,rad(-14));
});
test('At incidence exceeding half-angle, a face expands; at equality it has no wave',()=>{
 const a=solveWedge({M:3,thetaCone:5,wedgeAlpha:8});assert.equal(a.faces[0].kind,'Expansion fan');assert.ok(a.faces[0].surface.p<1);assert.ok(a.faces[0].surface.M>3);near(a.faces[0].surface.p0,1);assert.equal(a.faces[1].kind,'Oblique shock');assert.equal(solveWedge({M:3,thetaCone:5,wedgeAlpha:5}).faces[0].kind,'No wave');
});
test('Detached face is omitted while the other face remains valid',()=>{const a=solveWedge({M:2,thetaCone:20,wedgeAlpha:10});assert.equal(a.status,'partial');assert.equal(a.faces[1].status,'detached');assert.equal(a.faces[1].surface,undefined);assert.ok(a.faces[0].surface);});
test('Wedge table identifies each wave and reports normal Mach on both sides of each resolved shock',()=>{
 const x={...defaults('cone'),bodyGeometry:'Wedge',M:5,thetaCone:15,wedgeAlpha:0,nearbyWall:'None',p1:7,T1:217};
 const {result:{bodyTable,wedge},shockDetails}=calculate('cone',x);
 const values=(table,label)=>table.rows.find(row=>row.label===label).values;
 const before='Normal Mach before shock M₁ₙ',after='Normal Mach after shock M₂ₙ';
 assert.deepEqual(bodyTable.columns,['Upper · Oblique shock','Lower · Oblique shock']);
 assert.ok(bodyTable.rows.every(r=>!r.label.includes('Surface')));
 for(const [i,f] of wedge.faces.entries()){
  near(values(bodyTable,before)[i],x.M*Math.sin(f.beta));
  near(values(bodyTable,after)[i],f.surface.M*Math.sin(f.beta-Math.abs(f.turn)));
  near(values(bodyTable,'Static pressure')[i],7*f.surface.p);
  near(shockDetails[i].rows.find(r=>r.label==='Static pressure p').ratio,f.surface.p);
 }
 for(const [args,kind,column] of [[{M:3,thetaCone:5,wedgeAlpha:8},'Expansion fan',0],
   [{M:3,thetaCone:5,wedgeAlpha:5},'No wave',0],[{M:2,thetaCone:20,wedgeAlpha:10},'Detached shock',1]]){
  const t=calculate('cone',{...x,...args}).result.bodyTable;
  assert.equal(t.columns[column],`${column?'Lower':'Upper'} · ${kind}`);
  assert.equal(values(t,before)[column],null);
  assert.equal(values(t,after)[column],null);
 }
});
test('Comparison retains axial cone and incidence wedge as distinct physical models',()=>{
 const x={...defaults('cone'),M:2.5,thetaCone:10,bodyGeometry:'Compare both',wedgeAlpha:5},r=solveBodyLab(x),d=calculate('cone',x);assert.equal(r.cone.status,'ok');assert.ok(r.reason.includes('different incidence'));assert.ok(r.cone.beta<r.wedge.faces[1].beta);assert.equal(d.result.bodyTable.columns.length,3);assert.equal(plotOptions(d).filter(p=>p.key!=='pressure-turning').length,6);assert.ok(plotOptions(d).some(p=>p.key==='pressure-turning'));assert.ok(!d.result.referenceTable);const v=sceneSVG(d.scene,x);assert.match(v.svg,/Wedge · α = 5°/);assert.match(v.svg,/Cone · α = 0°/);assert.doesNotMatch(v.svg,/NaN|Infinity/);
 const c=coneGeometry(r.cone),z=r.cone.history[10],q=probeBody(d.scene,x,640+c.x+c.length*.5,30+c.y-c.length*.5*Math.tan(z.theta));near(q.M,z.M);
});
test('Default cone retains original reference plots and hides wedge incidence',()=>{let x=defaults('cone');assert.equal(x.bodyGeometry,'Cone');assert.ok(!inputDefinitions('cone',x).some(f=>f.key==='wedgeAlpha'));const d=calculate('cone',x);assert.ok(d.result.history&&d.result.referenceTable);assert.equal(plotOptions(d).filter(p=>p.key!=='pressure-turning').length,10);assert.ok(plotOptions(d).some(p=>p.key==='pressure-turning'));x.bodyGeometry='Wedge';assert.ok(inputDefinitions('cone',x).some(f=>f.key==='wedgeAlpha'));});
test('Wedge contour probe respects each face and expansion fan and excludes solid',()=>{
 for(const alpha of [0,12,-12]){const w=solveWedge({M:3,thetaCone:10,wedgeAlpha:alpha}),{x,y}=wedgeGeometry(w),dx=80;assert.equal(probeWedge(w,x+dx,y),null);for(const f of w.faces){const angle=f.wall+f.sign*.01,z=probeWedge(w,x+dx,y-dx*Math.tan(angle));assert.ok(z);near(z.M,f.surface.M);if(f.kind==='Expansion fan'){const head=w.alpha+f.sign*Math.asin(1/w.M),tail=f.wall+f.sign*Math.asin(1/f.surface.M),a=(head+tail)/2,p=probeWedge(w,x+dx,y-dx*Math.tan(a));assert.ok(p.M>w.M&&p.M<f.surface.M);}}}
});

test('Accepted gas layers reach the view edge without a false freestream strip',()=>{
 const w=solveWedge({M:2.6443,thetaCone:10.1,wedgeAlpha:-20}),g=wedgeGeometry(w);
 for(const f of w.faces){const angle=f.wall+f.sign*.02;for(const dx of [380,460]){const z=probeWedge(w,g.x+dx,g.y-dx*Math.tan(angle));assert.ok(z);near(z.M,f.surface.M);near(z.p,f.surface.p);}}
 const x={...defaults('cone'),bodyGeometry:'Wedge',M:2.6443,thetaCone:10.1,wedgeAlpha:-20},d=calculate('cone',x),v=sceneSVG(d.scene,x);assert.ok(v.svg.includes('640,'));assert.doesNotMatch(v.svg,/NaN|Infinity/);
});

test('Freestream pressure view shows the complete wedge and its vertical base',()=>{
 for(const thetaCone of [1,15,35]){
  const x={...defaults('cone'),bodyGeometry:'Wedge',M:5,thetaCone,nearbyWall:'None'};
  const d=calculate('cone',x),w=d.result.wedge,g=wedgeGeometry(w);
  const {svg}=sceneSVG(d.scene,x);
  const match=svg.match(/<polygon points="([^"]+)" fill="#d7d9d5"/);
  assert.ok(match);
  const [tip,upper,lower]=match[1].split(' ').map(point=>point.split(',').map(Number));
  assert.deepEqual(tip,[g.x,g.y]);
  assert.equal(upper[0],lower[0]);
  assert.ok(upper[0]<g.right);
  assert.ok(upper[1]>32&&lower[1]<268);
  near((lower[1]-upper[1])/2,(g.baseX-g.x)*Math.tan(rad(thetaCone)));
  assert.equal(probeWedge(w,g.baseX+10,g.y),null);
 }
});
