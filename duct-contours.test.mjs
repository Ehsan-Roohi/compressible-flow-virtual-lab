import {formatFigure} from './display-precision.js';
import test from 'node:test';import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';import {sceneSVG} from './graphics.js';import {plotOptions} from './plot-options.js';import {fannoRatios,conservation} from './physics.js';import {rayleighDistributionNote} from './duct-contours.js';
const near=(a,b,t=2e-8)=>assert.ok(Math.abs(a-b)<t*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
const run=(id,x={})=>calculate(id,{...defaults(id),...x});
test('Rayleigh contour samples follow uniform cumulative heat, conserve mass and momentum and recover endpoints',()=>{
 for(const M of [.4,2])for(const q of [-20,30]){const d=run('rayleigh',{M1:M,q}),r=d.result,a=r.s1,cp=d.gas.cp;assert.equal(r.longitudinal[0].state,a);assert.equal(r.longitudinal.at(-1).state,r.s2);for(const z of r.longitudinal){near(cp*(z.state.T0-a.T0),q*1000*z.x);const e=conservation(a,z.state,1.4,287,q*1000*z.x);for(const v of Object.values(e))assert.ok(v<2e-8);}}
});
test('Fanno contour samples use cumulative friction length and fixed stagnation temperature',()=>{
 for(const M of [.4,2]){const d=run('fanno',{M1:M,lambda:.1}),r=d.result;for(const z of r.longitudinal){near(fannoRatios(r.s1.M).F-fannoRatios(z.state.M).F,.1*z.x);near(z.state.T0,r.s1.T0);near(z.state.rho*z.state.u,r.s1.rho*r.s1.u);}}
});
test('Duct contours show the correct properties beside their marked inlet and outlet sections',()=>{
 for(const id of ['rayleigh','fanno']){
  const d=run(id);
  for(const q of ['pressure','mach','temperature','density','speed']){
   const view=sceneSVG(d.scene,d.inputs,.001,q);
   assert.equal(view.field.quantity,q);
   assert.match(view.svg,/data-duct-contour=/);
   assert.ok(view.field.min<=view.field.max);
   assert.doesNotMatch(view.svg,/NaN|Infinity|undefined/);
   assert.ok(view.svg.includes(id==='rayleigh'?rayleighDistributionNote:'Constant friction factor'));
   for(const [station,index,expectedX,state] of [['inlet','₁',65,d.result.s1],['outlet','₂',735,d.result.s2]]){
    assert.ok(view.svg.includes(`data-${id}-station-line="${station}" d="M${expectedX} `));
    const group=view.svg.split(`data-duct-station="${station}"`)[1].split('</g>')[0];
    const labels=[...group.matchAll(/<text[^>]*x="(\d+)" y="(\d+)"[^>]*>([^<]+)<\/text>/g)];
    assert.equal(labels.length,3);
    const [x1,y1]=labels[0].slice(1,3).map(Number);
    const values=[state.M,state.p/1000,state.T];
    for(const [i,[,x,y,text]] of labels.entries()){
     assert.equal(Number(x),x1);
     assert.equal(Number(y),y1+i*17);
     assert.ok(text.startsWith(`${['M','p','T'][i]}${index} = `));
     assert.equal(text.split(' = ')[1].split(' ')[0],formatFigure(values[i]));
    }
    assert.ok(Math.abs(x1-expectedX)<=8);
   }
  }
 }
});
test('Longitudinal charts retain inlet/outlet markers and do not replace Mach-property curves',()=>{
 const d=run('rayleigh'),options=plotOptions(d),axial=options.find(o=>o.key==='rayleigh-axial-pressure');assert.equal(axial.note,rayleighDistributionNote);assert.match(axial.chart.xlabel,/x\/L/);assert.deepEqual(axial.chart.markers.map(m=>m.x),[0,1]);near(axial.chart.series[0].points.at(-1)[1],d.result.s2.p/1000);assert.ok(options.some(o=>o.chart.xlabel==='Mach number M'));
});
test('Connected heat/shock/nozzle and Fanno shocks preserve discontinuities in the contour stops',()=>{
 for(const [id,x]of [['rayleigh',{ductProblem:'Heat + shock + converging nozzle',systemInletType:'Static duct inlet',M1:1.6,T1:200,p1:56,backPressure:120}],['fanno',{ductProblem:'CD nozzle + prescribed shock',lambda:.15,shockCase:'Duct exit'}]]){const d=run(id,x),r=d.result;assert.ok(r.longitudinal.some((z,i,a)=>i&&z.x===a[i-1].x&&z.state.p!==a[i-1].state.p));const view=sceneSVG(d.scene,d.inputs);assert.match(view.svg,/Normal shock/);assert.ok(view.svg.includes(`offset="${100*r.shockAt}%"`));assert.doesNotMatch(view.svg,/NaN|undefined/);}
});
test('Exceeded choking limit does not invent a longitudinal field',()=>{const d=run('rayleigh',{q:1000});assert.equal(d.result.s2,null);assert.equal(d.result.longitudinal,undefined);assert.doesNotMatch(sceneSVG(d.scene,d.inputs).svg,/data-duct-contour=/);});

test('System diagrams place entry nozzles before the friction duct and the Rayleigh exit nozzle after its shock',()=>{
 for(const shockCase of ['Nozzle throat (limit)','Nozzle exit','Duct exit']){
  const d=run('fanno',{ductProblem:'CD nozzle + prescribed shock',shockCase,lambda:.1}),v=sceneSVG(d.scene,d.inputs);
  assert.match(v.svg,/C–D nozzle/);assert.match(v.svg,/Reservoir/);
  assert.match(v.svg,/M120 105L185 135L270 105/);assert.match(v.svg,/M270 105H735/);
  if(shockCase==='Nozzle throat (limit)')assert.doesNotMatch(v.svg,/data-shock/);
  else assert.ok(v.svg.includes(`data-shock="true" d="M${shockCase==='Nozzle exit'?270:735} 105V215"`));
 }
 const d=run('rayleigh',{ductProblem:'Heat + shock + converging nozzle',systemInletType:'Static duct inlet',M1:1.6,T1:200,p1:56,backPressure:120}),v=sceneSVG(d.scene,d.inputs);
 assert.match(v.svg,/data-shock="true" d="M500 105V215"/);assert.match(v.svg,/M65 105H540/);assert.match(v.svg,/id="exitContour"/);
 assert.match(v.svg,/Nozzle outlet/);assert.doesNotMatch(v.svg,/NaN|undefined|Infinity/);
});

test('Duct and corner fields use blue-to-red rainbow scales that match their legends',async()=>{
 const {ductPalette}=await import('./duct-contours.js');const {cornerPalette}=await import('./corner-graphics.js');assert.deepEqual(ductPalette,cornerPalette);assert.equal(ductPalette.length,7);assert.equal(ductPalette[0],'#2536c7');assert.equal(ductPalette.at(-1),'#ee2727');
 for(const id of ['rayleigh','fanno']){const d=run(id),v=sceneSVG(d.scene,d.inputs,.001,'pressure');assert.deepEqual(v.field.palette,ductPalette);assert.ok(v.svg.includes(ductPalette[0]));assert.ok(v.svg.includes(ductPalette.at(-1)));}
});

test('Rayleigh hover probe reports only the selected contour property inside the fluid', () => {
 const d=run('rayleigh',{ductProblem:'Single duct',rayleighInput:'Outlet pressure',M1:.5,p1:100,T1:300,targetPressure:80});
 for(const [quantity,get] of Object.entries({pressure:s=>s.p/1000,mach:s=>s.M,temperature:s=>s.T,density:s=>s.rho,speed:s=>s.u})){
  const view=sceneSVG(d.scene,d.inputs,.001,quantity);
  assert.equal(view.probeValueOnly,true);
  for(const index of [0,60,120]){
   const point=d.result.longitudinal[index],px=65+670*point.x;
   near(view.probe(px,130).value,get(point.state));
   near(view.probe(px,185).value,get(point.state));
   assert.deepEqual(Object.keys(view.probe(px,160)),['value']);
  }
  assert.equal(view.probe(64,160),null);
  assert.equal(view.probe(736,160),null);
  assert.equal(view.probe(400,104),null);
  assert.equal(view.probe(400,216),null);
  const a=d.result.longitudinal[60],b=d.result.longitudinal[61];
  near(view.probe(65+670*(a.x+b.x)/2,160).value,(get(a.state)+get(b.state))/2);
 }
 const fanno=run('fanno');
 assert.equal(sceneSVG(fanno.scene,fanno.inputs).probe,undefined);
});

test('Rayleigh reservoir and heat-shock-nozzle probes respect flow geometry and the shock jump', () => {
 const reservoir=run('rayleigh',{ductProblem:'Reservoir-fed duct',ductSolve:'Specified back pressure',reservoirP0:750,reservoirT0:300,backPressure:300,q:250});
 const rv=sceneSVG(reservoir.scene,reservoir.inputs,.001,'pressure');
 assert.equal(rv.probe(127,160),null);
 near(rv.probe(270,160).value,reservoir.result.s1.p/1000);
 near(rv.probe(735,160).value,reservoir.result.s2.p/1000);
 const d=run('rayleigh',{ductProblem:'Heat + shock + converging nozzle',systemInletType:'Static duct inlet',M1:1.6,T1:200,p1:56,backPressure:120});
 const [pre,post]=d.result.stations.slice(1,3).map(z=>z.state);
 const v=sceneSVG(d.scene,d.inputs,.001,'pressure');
 near(v.probe(500-1e-7,160).value,pre.p/1000);
 near(v.probe(500,160).value,post.p/1000);
 near(v.probe(520,160).value,post.p/1000);
 near(v.probe(540,160).value,post.p/1000);
 near(v.probe(735,160).value,d.result.s2.p/1000);
 assert.equal(v.probe(735,108),null);
});

test('Rayleigh shared duct models expose the same selected-property probe',async()=>{
 const {fannoRayleighPreset}=await import('./fanno-rayleigh.js');
 const {heatedFrictionPreset}=await import('./heated-friction-duct.js');
 for(const preset of [fannoRayleighPreset,heatedFrictionPreset]){
  const d=run('rayleigh',preset),v=sceneSVG(d.scene,d.inputs,.001,'temperature');
  const middle=d.result.longitudinal.find(z=>z.x===.5);
  near(v.probe(400,160).value,middle.state.T);
  assert.equal(v.probe(400,230),null);
  const fanno=run('fanno',preset);
  assert.equal(sceneSVG(fanno.scene,fanno.inputs).probe,undefined);
 }
});
