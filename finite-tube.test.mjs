import {frictionHTML} from './diagram-typography.js';
import {createUnitView} from './unit-system.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {calculate,defaults,inputDefinitions} from './labs.js';
import {chartSVG,sceneSVG,finiteTubeFlowView} from './graphics.js';
import {plotOptions} from './plot-options.js';
import {finiteTubeDrawing,finiteTubeFrame,finiteTubeMode,tubeCellCenter} from './finite-tube.js';
import {solveTubeContact,tubeContactState} from './tube-contact.js';
import {simulateMixedTube} from './tube-multigas.js';
import {tubeShockSpeedMode} from './tube-input.js';
import {groupTubeResults} from './tube-result-groups.js';

const near=(actual,expected,tolerance)=>assert.ok(Math.abs(actual-expected)<tolerance,`${actual} vs ${expected}`);
const base={...defaults('tube'),tubeDomain:finiteTubeMode};

test('The finite shock tube reports downstream gas Mach in both frames for moving inflow',()=>{
 const d=calculate('tube',{...base,tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10,
  tubeInitialVelocity:-900,T1:300,T4:300,finiteCells:160,finiteEndTime:1});
 const {gamma,R,incident}=d.result;
 const sound=Math.sqrt(gamma*R*incident.T2);
 const {rows}=groupTubeResults(d.rows).sidebar.find(group=>group.title==='Gas behind the incident shock');
 assert.ok(incident.u<0);
 near(rows.find(r=>r.label==='Mach behind incident shock · laboratory').value,Math.abs(incident.u)/sound,1e-12);
 near(rows.find(r=>r.label==='Mach behind incident shock · relative to upstream gas').value,
  Math.abs(incident.u-incident.initialVelocity)/sound,1e-12);
});

test('Both shock-tube domains group the signed expansion-front speeds in the expansion fan results',()=>{
 const setup={...base,driverGas:'Helium (He)',T4:300,tubeInitialVelocity:-50,finiteCells:160,finiteEndTime:4};
 for(const tubeDomain of [finiteTubeMode,'Before wall reflections']){
  const d=calculate('tube',{...setup,tubeDomain});
  const incident=d.result.incident??d.result;
  const {gamma,R}=d.result.driverGas;
  const fan=groupTubeResults(d.rows).sidebar.find(group=>group.title==='Expansion fan');
  const speeds=fan.rows.filter(row=>row.label.endsWith('speed · laboratory'));
  assert.deepEqual(speeds.map(row=>[row.label,row.unit]),[
   ['Expansion head speed · laboratory','m/s'],['Expansion tail speed · laboratory','m/s']
  ]);
  near(speeds[0].value,setup.tubeInitialVelocity-Math.sqrt(gamma*R*setup.T4),1e-8);
  near(speeds[1].value,incident.u-Math.sqrt(gamma*R*incident.T3),1e-8);
 }
});

test('Unsteady examples report laboratory stagnation enthalpy changes and a spatial change profile',()=>{
 const changes=d=>d.rows.filter(r=>r.label.includes('Δh₀'));
 const setup={...base,finiteCells:160,T4:300,T1:300};
 const d=calculate('tube',{...setup,tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10});
 const {incident,reflected,cp}=d.result;
 const incidentChange=changes(d).find(r=>r.label.startsWith('Incident'));
 const reflectedChange=changes(d).find(r=>r.label.startsWith('First reflected'));
 near(incidentChange.value,incident.shockSpeed*incident.u/1000,1e-8);
 near(reflectedChange.value,reflected.speed*incident.u/1000,1e-8);
 const expansion=changes(d).find(r=>r.label.startsWith('Expansion'));
 near(expansion.value,(cp*(incident.T3-d.inputs.T4)+incident.u**2/2)/1000,1e-8);
 assert.ok(!d.rows.some(r=>/Δs|Δh(?!₀)/.test(r.label)));
 for(const [settings,waves] of [
  [{unsteadyExperiment:'Single-stage piston',pistonSpeed1:150},1],
  [{unsteadyExperiment:'Two-stage piston',pistonDomain:'Before shock catch-up'},2],
  [{unsteadyExperiment:'Two-stage piston',pistonDomain:'Finite tube · closed far end',pistonDelay:.001},2],
  [{unsteadyExperiment:'Sudden valve closure',tubeDomain:'Before wall reflections'},1],
  [{unsteadyExperiment:'Sudden valve closure'},1],
 ]){
  const solved=calculate('tube',{...setup,finiteEndTime:8,...settings});
  assert.equal(changes(solved).length,waves,settings.unsteadyExperiment);
  assert.ok(changes(solved).every(r=>r.value>0&&r.unit==='kJ/kg'));
 }
 const sine=calculate('tube',{...setup,unsteadyExperiment:'Sinusoidal piston',finiteEndTime:10});
 assert.equal(changes(sine).length,2);
 assert.ok(changes(sine).every(r=>r.value>0));
 const profile=(solved,t,key='tube-profile-enthalpy')=>plotOptions(solved,t).find(o=>o.key===key);
 const points=(solved,t,key)=>profile(solved,t,key).chart.series[0].points;
 const time=.006;
 const absolute=points(sine,time,'tube-profile-h0');
 assert.equal(profile(sine,time).chart.ylabel,'Δh₀ (kJ/kg)');
 points(sine,time).forEach(([x,change],i)=>{
  assert.equal(x,absolute[i][0]);
  near(change,absolute[i][1]-sine.result.cp*sine.inputs.T1/1000,1e-8);
 });
 const mixed=calculate('tube',{...setup,driverGas:'Helium (He)',T4:350,finiteDriverLength:8,finiteDrivenLength:4,tubeInitialVelocity:20});
 assert.match(profile(mixed,0).note,/initial laboratory-frame stagnation enthalpy of each gas/);
 assert.ok(points(mixed,0).every(([,change])=>Math.abs(change)<1e-10));
 const analytical=calculate('tube',{...setup,tubeInitialVelocity:-25,tubeDomain:'Before wall reflections',tubeSolutionMethod:'Compare both'});
 const comparison=analytical.result.tubeComparison.rows.filter(r=>r.label.includes('Δh₀'));
 assert.equal(comparison.length,2);
 const u0=analytical.inputs.tubeInitialVelocity,{u,T2,T3}=analytical.result;
 near(comparison[0].nonlinear,(cp*(T3-analytical.inputs.T4)+(u**2-u0**2)/2)/1000,1e-8);
 near(comparison[1].nonlinear,(cp*(T2-analytical.inputs.T1)+(u**2-u0**2)/2)/1000,1e-8);
 const acoustic=calculate('tube',{...setup,tubeInitialVelocity:u0,tubeSolutionMethod:'Linearized'});
 const initialDensity=acoustic.inputs.p1*1000/(acoustic.gas.R*acoustic.inputs.T1);
 const {pressure,velocity}=acoustic.result.acoustic;
 near(changes(acoustic)[1].value,((pressure-acoustic.inputs.p1*1000)/initialDensity+u0*(velocity-u0))/1000,1e-8);
});

test('The first mixed-gas wall reflection traces region 5 to the material contact',()=>{
 const inputs={...base,tubeLeftBoundary:'Open end',driverGas:'Helium (He)',T1:300,T4:300,finiteDriverLength:8,finiteDrivenLength:4};
 const d=calculate('tube',{...inputs,finiteEndTime:4.8}),r=d.result;
 assert.ok(r.analyticalReflection);
 assert.equal(r.contactInteraction,null);
 near(r.end,0.0048,1e-12);
 near(r.contactTime,0.00484128881805297,1e-10);
 const incident=r.chart.series.find(s=>s.name==='Incident shock');
 const reflected=r.chart.series.find(s=>s.name==='Reflected shock');
 const contact=r.chart.series.find(s=>s.name==='Contact surface');
 near(incident.points.at(-1)[0],reflected.points[0][0],1e-10);
 near(incident.points.at(-1)[1],reflected.points[0][1],1e-10);
 assert.ok(reflected.points.at(-1)[0]>contact.points.at(-1)[0]);
 near(reflected.points.at(-1)[1],contact.points.at(-1)[1],1e-10);
 const time=(r.wallTime+r.end)/2;
 const before=finiteTubeFrame(r,r.wallTime*.9),after=finiteTubeFrame(r,time);
 near(before.pressure.at(-1),inputs.p1*1000,1e-7);
 near(after.pressure.at(-1),241066.1758393373,1e-5);
 near(after.density.at(-1),r.reflected.p/(r.R*r.reflected.T),1e-9);
 assert.equal(after.velocity.at(-1),0);
 const pressure=plotOptions(d,time).find(o=>o.key==='finite-map-pressure');
 assert.match(pressure.chart.title,/first reflection/);
 assert.match(pressure.note,/region 5/);
 assert.match(finiteTubeDrawing(r,time).svg,/data-reflected-shock/);
 assert.match(finiteTubeDrawing(r,time).svg,/data-region-5/);
 assert.doesNotMatch(finiteTubeDrawing(r,r.wallTime*.9).svg,/data-region-5/);
 const open=calculate('tube',{...inputs,tubeRightBoundary:'Open end'}).result;
 assert.equal(open.analyticalReflection,null);
 near(open.end,r.wallTime,1e-12);
 const earlierEnd=calculate('tube',{...inputs,finiteEndTime:3}).result;
 assert.equal(earlierEnd.analyticalReflection,null);
 near(earlierEnd.end,.003,1e-12);
 const earlierDriverArrival=calculate('tube',{...inputs,finiteDriverLength:4.5}).result;
 assert.ok(earlierDriverArrival.analyticalReflection);
 near(earlierDriverArrival.end,earlierDriverArrival.driverWallTime,1e-12);
});

test('Helium–air contact impact produces a helium shock, air expansion and matching pressure and velocity',()=>{
 const d=calculate('tube',{...base,tubeLeftBoundary:'Open end',driverGas:'Helium (He)',T1:300,T4:300,finiteDriverLength:8,finiteDrivenLength:4});
 const r=d.result,event=r.contactInteraction;
 assert.equal(event.left.type,'Shock');
 assert.equal(event.right.type,'Expansion fan');
 near(event.p,214669.8692748206,1e-6);
 near(event.u,-60.90888026289866,1e-8);
 near(event.x,3.621668369109177,1e-9);
 near(event.start,0.00484128881805297,1e-11);
 near(r.end,0.005351579445042887,1e-11);
 const values=Object.fromEntries(r.chart.series.map(series=>[series.name,series.points]));
 near(values['Reflected shock'].at(-1)[0],event.x,1e-10);
 near(values['Contact surface'].at(-1)[0],event.x,1e-10);
 for(const name of ['Contact after interaction','Driver-side shock after contact','Driven-side expansion head after contact','Driven-side expansion tail after contact']){
  near(values[name][0][0],event.x,1e-10);
  near(values[name][0][1],event.start*1000,1e-10);
 }
 near(values['Driven-side expansion head after contact'].at(-1)[0],r.right,1e-10);
 const {before,after,head}=event.left;
 const contactRows=groupTubeResults(d.rows).sidebar.find(group=>group.title==='Shock–contact interaction').rows;
 const afterSound=Math.sqrt(before.gamma*after.p/after.rho);
 near(contactRows.find(r=>r.label.endsWith('Mach behind shock · laboratory')).value,Math.abs(after.u)/afterSound,1e-12);
 near(contactRows.find(r=>r.label.endsWith('Mach behind shock · relative to upstream gas')).value,
  Math.abs(after.u-before.u)/afterSound,1e-12);
 near(before.rho*(before.u-head),after.rho*(after.u-head),1e-8);
 near(before.p+before.rho*(before.u-head)**2,after.p+after.rho*(after.u-head)**2,1e-6);
 const fan=event.right,inner=tubeContactState(event,fan.tail);
 near(inner.p,event.p,1e-8);
 near(inner.u,event.u,1e-8);
 const outer=tubeContactState(event,fan.head);
 near(outer.p,fan.before.p,1e-8);
 near(outer.u,fan.before.u,1e-8);
 const mirror=solveTubeContact({...fan.before,u:-fan.before.u},{...before,u:-before.u});
 assert.equal(mirror.left.type,'Expansion fan');
 assert.equal(mirror.right.type,'Shock');
 near(mirror.p,event.p,1e-7);
 near(mirror.u,-event.u,1e-8);
 assert.match(finiteTubeDrawing(r,r.end).svg,/data-contact-shock="driver"/);
 assert.match(plotOptions(d,r.end).find(o=>o.key==='finite-map-pressure').chart.title,/shock–contact interaction/);
});

test('Closed helium–air tube runs beyond the analytical events and conserves each gas mass and total energy',()=>{
 const inputs={...base,driverGas:'Helium (He)',T1:300,T4:300,finiteDriverLength:8,finiteDrivenLength:4,finiteEndTime:30};
 const d=calculate('tube',inputs),r=d.result;
 assert.ok(r.mixedNumerical);
 near(r.end,.03,1e-12);
 near(r.referenceEnd,.005351579445042887,1e-11);
 assert.ok(r.steps>0);
 for(const key of ['mass','driverMass','drivenMass','energy'])assert.ok(d.checks[key]<1e-10,key);
 const first=finiteTubeFrame(r,.003),last=r.frames.at(-1);
 near(first.contact,r.incident.contact*first.time,.05);
 near(last.contact,3.0,.03);
 assert.ok(Math.abs(last.pressure.at(-1)-finiteTubeFrame(r,.015).pressure.at(-1))>5e4);
 const expectedTemperature=last.pressure[r.driverCells-1]/(last.density[r.driverCells-1]*r.driverGas.R);
 const plots=plotOptions(d,r.end);
 const point=plots.find(o=>o.key==='tube-profile-T').chart.series[0].points[r.driverCells-1];
 near(point[0],tubeCellCenter(r,last,r.driverCells-1),1e-10);
 near(point[1],expectedTemperature,1e-8);
 const map=plots.find(o=>o.key==='finite-map-pressure');
 near(map.chart.heatmap.end,30,1e-10);
 assert.match(map.chart.title,/two-gas wave reflections/);
 const contact=map.chart.series.find(s=>s.name==='Material contact · numerical');
 assert.deepEqual(contact.points.at(-1),[last.contact,30]);
 assert.match(finiteTubeDrawing(r,r.end).svg,/data-contact-surface/);
 assert.doesNotMatch(finiteTubeDrawing(r,r.end).svg,/NaN|Infinity/);
});

test('A stationary two-gas contact with uniform pressure remains in equilibrium',()=>{
 const d=simulateMixedTube({...base,p4:100,p1:100,T4:300,T1:300,finiteCells:160},-2.5,4,.008,
  {gamma:1.667,R:2076.9},{gamma:1.4,R:287});
 const last=d.frames.at(-1);
 near(last.contact,0,1e-10);
 for(let i=0;i<last.pressure.length;i++){
  near(last.pressure[i],100000,1e-6);
  near(last.velocity[i],0,1e-8);
 }
 near(last.density[0],1e5/(2076.9*300),1e-10);
 near(last.density.at(-1),1e5/(287*300),1e-10);
});

test('Example 7–12 gives the reflected-shock table and wall/contact trajectories',()=>{
 const d=calculate('tube',{...base,tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10,p1:100,T1:300,T4:300});
 const {reflected,wallTime,contactTime,incident,gamma,R}=d.result;
 near(reflected.mach,2.09165,1e-5);
 near(reflected.pressureRatio,4.9375,1e-8);
 near(reflected.T,1387.588,.001);
 const {rows}=groupTubeResults(d.rows).sidebar.find(group=>group.title==='Reflected shock');
 const pressureIndex=rows.findIndex(row=>row.unit==='p₅/p₂');
 assert.ok(pressureIndex>=0);
 assert.equal(rows[pressureIndex+1].unit,'T₅/T₂');
 near(rows[pressureIndex+1].value,1.76339285714,1e-8);
 near(rows[pressureIndex+1].value,reflected.T/d.result.incident.T2,1e-10);
 assert.equal(rows.find(row=>row.label==='Mach behind reflected shock · laboratory').value,0);
 near(rows.find(row=>row.label==='Mach behind reflected shock · relative to upstream gas').value,
  Math.abs(incident.u)/Math.sqrt(gamma*R*reflected.T),1e-12);
 const line=d.chart.series.find(s=>s.name==='Reflected shock');
 assert.deepEqual(line.points[0],[6,wallTime*1000]);
 near(line.points[1][0],d.result.incident.u*contactTime,1e-10);
 assert.ok(d.rows.filter(r=>r.label.includes('shock · Δh₀')).length===2);
});

test('Example 7–13 reproduces the first-wave solution and evolves the flow after reflections from both ends',()=>{
 const d=calculate('tube',base),r=d.result;
 near(r.incident.p2p1,4.7386213857,1e-8);
 near(r.wallTime,.0084541513,1e-9);
 near(r.contactTime,.0111911116,1e-9);
 assert.ok(d.rows.every(row=>!/sample/i.test(row.label)));
 assert.ok(r.driverWallTime>r.contactTime);
 const initial=finiteTubeFrame(r,0),pre=finiteTubeFrame(r,.0065),reflection=finiteTubeFrame(r,.0105),end=finiteTubeFrame(r,r.end);
 near(initial.pressure[0],200000,1e-6);
 near(pre.pressure.at(-1),5000,10);
 near(reflection.pressure.at(-1),r.reflected.p,500);
 assert.ok(end.pressure.at(-1)>1.5*r.reflected.p);
 assert.ok(end.pressure[0]<initial.pressure[0]/2);
 assert.equal(end.time,.03);
 assert.ok(r.frames.every(f=>f.pressure.every(p=>Number.isFinite(p)&&p>0)&&f.density.every(z=>Number.isFinite(z)&&z>0)));
 assert.ok(r.checks.mass<1e-10&&r.checks.energy<1e-10);
 assert.doesNotMatch(finiteTubeDrawing(r,.004).svg,/data-reflected-expansion/);
 const reflectedScene=finiteTubeDrawing(r,.015).svg;
 assert.match(reflectedScene,/data-reflected-expansion/);
 assert.match(reflectedScene,/data-expansion-boundaries/);
 const plots=plotOptions(d,.02),map=plots.find(p=>p.key==='finite-map-pressure');
 assert.ok(plots.every(p=>!/sample/i.test(p.key)));
 assert.ok(plots.some(p=>p.key==='tube-profile-h0'));
 const view=chartSVG(map.chart);
 assert.doesNotMatch(view.svg,/NaN|Infinity|undefined/);
 assert.match(view.svg,/id="finiteTimeCursor"/);
 for(const dash of ['8 4','1 4','6 3 1 3'])assert.ok(view.legend.includes(`stroke-dasharray="${dash}"`));
 assert.match(finiteTubeDrawing(r,.02).svg,/Driven wall/);
});

test('finite geometry is conditional and simulation duration and geometry are validated',()=>{
 const keys=x=>inputDefinitions('tube',x).map(f=>f.key);
 assert.ok(keys(base).includes('finiteEndTime'));
 assert.ok(keys(base).includes('tubeInitialVelocity'));
 assert.ok(!keys(defaults('tube')).includes('finiteEndTime'));
 assert.ok(!keys({...base,unsteadyExperiment:'Two-stage piston'}).includes('tubeDomain'));
 assert.ok(keys(base).every(key=>!/sample/i.test(key)));
 assert.throws(()=>calculate('tube',{...base,finiteEndTime:101}),/100 ms/);
 const short=calculate('tube',{...base,finiteEndTime:2});
 assert.equal(short.result.frames.at(-1).time,.002);
 assert.equal(short.chart.series.find(s=>s.name==='Reflected shock').points.length,0);
});

test('contours interpolate the full grid and render one high-resolution raster with time increasing upward',async()=>{
 const {contourColor,contourPixels}=await import('./contour-raster.js');
 const data=new Uint8ClampedArray(3*3*4);
 contourPixels([[0,0],[1,1]],3,3,data);
 assert.deepEqual([...data.slice(0,4)],[...contourColor(1),255]);
 assert.deepEqual([...data.slice(-4)],[...contourColor(0),255]);
 const middle=[...data.slice(16,19)];
 contourColor(.5).forEach((value,i)=>assert.ok(Math.abs(value-middle[i])<=1));
 const moving=new Uint8ClampedArray(4*2*4);
 contourPixels([[0,0],[1,1]],4,2,moving,[0,.5]);
 assert.deepEqual([moving[3],moving[7],moving[11],moving[15]],[0,0,255,255]);
 const d=calculate('tube',{...base,finiteEndTime:2});
 const options=plotOptions(d,.001),chart=options.find(p=>p.key==='finite-map-pressure').chart;
 assert.equal(chart.heatmap.rows[0].length,base.finiteCells);
 assert.equal(plotOptions(d,.002).find(p=>p.key==='finite-map-pressure').chart.heatmap,chart.heatmap);
 let renders=0;
 const original=globalThis.document;
 globalThis.document={createElement:()=>{
  const canvas={getContext:()=>({
   createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
   putImageData:()=>renders++
  }),toDataURL:()=>`data:image/png;base64,${canvas.width}x${canvas.height}`};
  return canvas;
 }};
 try{
  const svg=chartSVG(chart).svg;
  assert.match(svg,/<image href="data:image\/png;base64,1080x440"/);
  assert.doesNotMatch(svg,/contourRow/);
  chartSVG(chart);
  assert.equal(renders,1);
 }finally{
  if(original===undefined)delete globalThis.document;else globalThis.document=original;
 }
});

test('closed two-stage piston tracks its moving boundary and reflects waves from both ends',()=>{
 const inputs={...defaults('tube'),unsteadyExperiment:'Two-stage piston',pistonDomain:'Finite tube · closed far end',
  pistonTubeLength:6,pistonDelay:.001,p1:100,T1:300,finiteEndTime:60,finiteCells:300};
 const d=calculate('tube',inputs),r=d.result;
 assert.ok(r.finiteTube&&r.movingPiston);
 assert.equal(finiteTubeFrame(r,0).left,0);
 near(r.frames.at(-1).left,2.975,1e-10);
 assert.ok(r.pistonWork>0&&r.checks.energy<1e-10&&r.checks.mass<1e-10);
 near(finiteTubeFrame(r,.014).pressure.at(-1),100000,500);
 assert.ok(finiteTubeFrame(r,.026).pressure.at(-1)>140000);
 assert.ok(finiteTubeFrame(r,.04).pressure[0]>160000);
 assert.ok(r.frames.at(-1).pressure.at(-1)>250000);
 const options=plotOptions(d,.06);
 assert.ok(options.some(o=>o.key==='piston-wall-pressure'));
 assert.ok(options.find(o=>o.key==='tube-profile-p').chart.series[0].points[0][0]>2.975);
 const map=options.find(o=>o.key==='finite-map-pressure').chart;
 near(map.heatmap.leftFractions.at(-1),2.975/6,1e-10);
 assert.match(finiteTubeDrawing(r,.06).svg,/Fixed wall/);
 const preview=finiteTubeDrawing(r,.004).svg;
 assert.match(preview,/data-launch-shock="1"/);
 assert.match(preview,/data-launch-shock="2"/);
 near(r.initialShocks.mergeTime,.01225042,1e-8);
 assert.doesNotMatch(finiteTubeDrawing(r,.02).svg,/data-launch-shock="2"/);
 const fields=inputDefinitions('tube',inputs).map(f=>f.key);
 assert.ok(fields.includes('pistonTubeLength')&&fields.includes('finiteEndTime')&&!fields.includes('p4'));
 assert.ok(!inputDefinitions('tube',{...inputs,pistonDomain:'Before shock catch-up'}).some(f=>f.key==='pistonTubeLength'));
 const early=calculate('tube',{...inputs,pistonTubeLength:.5,pistonDelay:1}).result;
 assert.ok(early.stoppedAtGap);
 near(early.frames.at(-1).left,.45,1e-10);
 near(early.end,.018,1e-12);
 assert.throws(()=>calculate('tube',{...inputs,pistonTubeLength:0}),/length/);
});

test('finite tube uses the original 50 expansion bands before the first wall reflection',()=>{
 for(const values of [base,{...base,tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10,p1:100,T1:300,T4:300}]){
  const finite=calculate('tube',values);
  const analytical=calculate('tube',{...values,tubeDomain:'Before wall reflections'});
  const original=sceneSVG(analytical.scene,analytical.inputs,.001,'pressure').svg;
  const before=finiteTubeFlowView(finite.result,finite.inputs,.004).svg;
  const after=finiteTubeFlowView(finite.result,finite.inputs,.03).svg;
  assert.equal((original.match(/data-expansion-band/g)??[]).length,50);
  assert.equal((before.match(/data-expansion-band/g)??[]).length,50);
  assert.doesNotMatch(before,/data-expansion-characteristics/);
  assert.equal((before.match(/data-expansion-boundaries/g)??[]).length,1);
  assert.doesNotMatch(after,/data-expansion-band/);
  assert.match(after,/id="finitePressure"/);
  for(const svg of [before,after]){
   assert.match(svg,/viewBox="0 0 640 250"/);
   assert.match(svg,/M40 92H600V197H40Z/);
  }
 }
});

test('closed Example 7–7 retains its moving-gas reference and simulates the wall response',()=>{
 const d=calculate('tube',{...base,tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10,tubeInitialVelocity:-200,p1:100,T1:300,T4:300});
 const r=d.result;
 near(r.incident.shockSpeed,824.9,.001);
 near(r.incident.u,556.07377,.001);
 assert.ok(r.frames[0].velocity.every(u=>u===-200));
 assert.ok(Math.abs(r.frames.at(-1).velocity[0]+200)>50);
 assert.ok(r.checks.mass<1e-10&&r.checks.energy<1e-10);
 assert.equal(r.reflected,null);
});

test('closing the valve retains Example 7–4 shock values and reflects the wave at the upstream piston',()=>{
 const d=calculate('tube',{...base,unsteadyExperiment:'Sudden valve closure',valveInletSpeed:60,p1:101,T1:300});
 const r=d.result;
 assert.ok(r.closedValve&&r.finiteTube);
 near(r.valveSpeed,325.05014,1e-5);
 assert.ok(r.frames[0].velocity.every(u=>Math.abs(u-60)<1e-10));
 assert.ok(r.frames.at(-1).pressure[0]>150000);
 assert.ok(r.checks.mass<1e-10&&r.checks.energy<1e-10);
 assert.match(finiteTubeDrawing(r,.004).svg,/Closed valve/);
});

test('closed Example 7–3 preserves the helium merger result and reaches the wall later',()=>{
 const d=calculate('tube',{...base,unsteadyExperiment:'Two-stage piston',pistonDomain:'Finite tube · closed far end',
  gamma:1.667,R:2077,p1:100,T1:300,pistonDelay:1,pistonTubeLength:40000,finiteCells:1200,finiteEndTime:90000});
 const r=d.result;
 near(r.initialShocks.mergeTime,31.325464,1e-6);
 near(d.rows.find(row=>row.label==='Launch shocks merge · analytical position').value,32452.402,.001);
 assert.equal(r.frames.at(-1).time,90);
 near(finiteTubeFrame(r,30).pressure.at(-1),100000,1);
 assert.ok(r.frames.at(-1).pressure.at(-1)>110000);
 assert.ok(r.checks.mass<1e-10&&r.checks.energy<1e-10);
});

test('Example 7–2 uses a moving piston and generates one shock in stationary air',()=>{
 const d=calculate('tube',{...base,unsteadyExperiment:'Single-stage piston',
  pistonSpeed1:150,T1:298,p1:100,pistonTubeLength:6,finiteEndTime:10});
 const r=d.result;
 assert.ok(r.singleStagePiston&&r.movingPiston);
 near(r.initialShocks.firstSpeed,447.542165,1e-6);
 near(r.frames.at(-1).left,1.5,1e-9);
 assert.ok(r.checks.mass<1e-10&&r.checks.energy<1e-10);
 const svg=finiteTubeDrawing(r,.004).svg;
 assert.match(svg,/data-launch-shock="1"/);
 assert.doesNotMatch(svg,/data-launch-shock="2"|data-contact-surface/);
 const keys=inputDefinitions('tube',d.inputs).map(f=>f.key);
 assert.ok(keys.includes('pistonSpeed1')&&keys.includes('T1'));
 assert.ok(!keys.includes('pistonSpeed2')&&!keys.includes('tubeInput'));
});

test('every browser example opens the closed model and the separate demo is gone',()=>{
 const source=readFileSync(new URL('./app.js',import.meta.url),'utf8');
 const elements=new Map();
 const context=vm.createContext({aiView:{mode:()=>'analytical'},frictionHTML,setCoefficientText:(el,text)=>{el.textContent=text;},unitView:createUnitView(),id:'tube',inputDefinitions,structuredClone,updateExampleSelection:undefined,experimentDefaults:defaults,inputs:{},plotSelection:{},profileTimeFraction:1,experimentXSelections:new Map(),sinusoidalExperiment:'Sinusoidal piston',finiteTubeMode,closedPistonMode:'Finite tube · closed far end',
  tubeShockSpeedMode,valveExperiment:'Sudden valve closure',request:0,sweepFinished:false,sweepPositioned:false,timer:undefined,clearTimeout(){},
  $:key=>{if(!elements.has(key))elements.set(key,{});return elements.get(key);},
  stopAnimation(){},stopSweep(){},renderInputs(){},solve(){}});
 context.addDataExport=()=>{};
 vm.runInContext(source.slice(source.indexOf('const tubeExamples='),source.indexOf('const $=')),context);
 vm.runInContext(source.slice(source.indexOf('function renderExamples(){'),source.indexOf('function knownRayleighData')),context);
 const initial=vm.runInContext("defaults('tube')",context);
 assert.equal(initial.bookExample,'7–1');
 assert.equal(initial.T1,300);
 assert.equal(initial.shockRatio,10);
 const a=calculate('tube',initial).result.incident,b=calculate('tube',{...initial,T1:400}).result.incident;
 near(b.shockSpeed/a.shockSpeed,Math.sqrt(400/300),1e-9);
 for(const [type,code,fraction,plot] of [
  ['Single-stage piston','7–2',.133],['Two-stage piston','7–3',.067],
  ['Sinusoidal piston','7–10',.1875,'tube-profile-sine-u'],['Sudden valve closure','7–4',.133],
  ['Shock tube','7–1',.133]
 ]){
  context.inputs.T1=400;
  context.profileTimeFraction=1;
  context.experimentXSelections.set('tube','previous-axis');
  vm.runInContext(`openTubeExperiment(${JSON.stringify(type)})`,context);
  assert.equal(context.inputs.bookExample,code);
  assert.equal(context.inputs.unsteadyExperiment,type);
  assert.notEqual(context.inputs.T1,400);
  assert.equal(context.profileTimeFraction,fraction);
  assert.equal(context.plotSelection.tube,plot);
  assert.equal(context.experimentXSelections.has('tube'),false);
  context.renderExamples();
  assert.ok(elements.get('examplesPanel').innerHTML.includes(`value="${code}" selected`));
  const preset=JSON.stringify(context.inputs);
  elements.get('exampleSelect').onchange({target:{value:code}});
  assert.equal(JSON.stringify(context.inputs),preset);
 }
 context.renderExamples();
 assert.doesNotMatch(elements.get('examplesPanel').innerHTML,/closed-piston-demo|7–12|sinusoidal-ten-cycles/);
 for(const code of ['7–1','7–2','7–3','7–4','7–7','7–10','7–13','tube-helium-air','moving-normal-shock-speed']){
  assert.ok(elements.get('examplesPanel').innerHTML.includes(`value="${code}"`));
  elements.get('exampleSelect').onchange({target:{value:code}});
  assert.equal(context.inputs.tubeDomain,finiteTubeMode);
  const solved=calculate('tube',context.inputs);
  assert.equal(solved.result.finiteTube,true);
  assert.ok(solved.rows.some(r=>r.label.includes('Δh₀')&&Number.isFinite(r.value)),code);
  if(code==='7–13')assert.equal(solved.inputs.p4,200);
  if(code==='moving-normal-shock-speed'){
   const {result}=solved;
   const value=label=>solved.rows.find(row=>row.label===label)?.value;
   assert.equal(solved.inputs.tubeInput,tubeShockSpeedMode);
   assert.ok(result.end<Math.min(result.wallTime,result.driverWallTime));
   near(value('Incident shock speed'),600,1e-7);
   near(value('Gas velocity behind incident shock'),336.40601389,1e-7);
   near(value('Pressure behind incident shock'),344.32595114,1e-7);
   near(value('Temperature behind incident shock'),437.75836759,1e-7);
  }
  if(code==='tube-helium-air'){
   const {result}=solved;
   assert.equal(solved.gas.name,'Air');
   assert.equal(result.driverGas.name,'Helium (He)');
   assert.ok(result.mixedNumerical);
   assert.ok(result.analyticalReflection);
   assert.ok(result.contactInteraction);
   const shock=result.contactInteraction.left;
   const driverChange=solved.rows.find(r=>r.label.endsWith('driver-side shock · Δh₀'));
   near(driverChange.value,shock.head*(shock.after.u-shock.before.u)/1000,1e-8);
   const drivenChange=solved.rows.find(r=>r.label.endsWith('driven-side expansion · Δh₀'));
   assert.ok(drivenChange.value<0);
   near(result.end,.03,1e-12);
   assert.ok(result.wallTime<result.contactTime&&result.contactTime<result.driverWallTime);
   near(result.reflected.p/1000,241.0661758393373,1e-6);
  }
 }
});
