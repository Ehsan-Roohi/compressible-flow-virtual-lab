import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {calculate,defaults,labs} from './labs.js';
import {plotOptions,ductPlotSetups,experimentPlotSetups} from './plot-options.js';
import {chartSVG} from './graphics.js';
import {experimentXAxisOptions,experimentPlotsOnAxis,plotCoordinateAxis} from './experiment-plot-axes.js';
import {finiteTubeMode} from './finite-tube.js';
import {createUnitView} from './unit-system.js';
import {regularReflectionExample,trackingPreset} from './wave-tracker.js';
import {channelTrackingPlots} from './channel-plots.js';
import {deg} from './physics.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)));
test('Every registered experiment offers distinct finite selectable plots with units',()=>{
 for(const id of Object.keys(labs)){
  const x=defaults(id),options=plotOptions(calculate(id,x));
  if(id==='airfoil')assert.equal(options.length,0,id);
  else if(['collision','critical-mach'].includes(id))assert.equal(options.length,1,id);
  else assert.ok(options.length>1,id);
  assert.equal(new Set(options.map(o=>o.key)).size,options.length);
  for(const o of options){assert.ok(o.chart.xlabel);assert.ok(o.chart.ylabel);assert.ok(o.chart.series.some(s=>s.points.length));assert.ok(!/NaN|Infinity|undefined/.test(chartSVG(o.chart).svg),id+' '+o.key);}
 }
});
test('main experiments expose native and compatible alternative axes',()=>{
 for(const id of Object.keys(labs).filter(id=>id!=='foundations')){
  const options=plotOptions(calculate(id,defaults(id)),undefined,{includeSurfacePlots:true});
  const axes=experimentXAxisOptions(options);
  assert.ok(axes.length>1,id);
  assert.ok(axes.some(o=>o.key===plotCoordinateAxis(options[0])),id);
  for(const {key} of axes){
   const choices=experimentPlotsOnAxis(options,key);
   assert.ok(choices.length,id+' '+key);
   for(const {chart} of choices)
    assert.doesNotMatch(chartSVG(chart).svg,/NaN|Infinity|undefined/,id+' '+key);
  }
 }
});
test('Single-duct views distinguish case profiles from sonic-reference curves',()=>{
 for(const id of ['rayleigh','fanno']){
  const data=calculate(id,{...defaults(id),fluid:'Custom gas',gamma:1.3});
  const [profile,relations,entropy]=ductPlotSetups(plotOptions(data));
  assert.deepEqual([profile.key,relations.key,entropy.key],['profile','relations','entropy']);
  const note=profile.plots[0].conditions;
  assert.match(note,/Fixed case · Duct inlet M₁ = [\d.]+, T₁ = [\d.]+ K, p₁ = [\d.]+ kPa · γ = 1.3/);
  assert.match(note,id==='rayleigh'?/q = [-\d.]+ kJ\/kg/:/fᴅL\/D = [\d.]+/);
  if(id==='rayleigh')assert.doesNotMatch(note,/fᴅ/);
  for(const plot of relations.plots){
   assert.match(plot.conditions,/Local Mach varies at fixed γ = 1.3/);
   assert.ok(plot.chart.series[0].points.some(([m])=>m===1));
  }
  assert.equal(entropy.plots.length,1);
  assert.match(entropy.plots[0].conditions,/Flow path for the selected case/);
  if(id==='rayleigh'){
   const heat=relations.plots.find(p=>p.key==='rayleigh-heat');
   const inlet=heat.chart.markers.find(p=>p.name==='Inlet');
   near(inlet.x,data.result.s1.M);
   near(inlet.y,0);
  }
 }
});
test('Connected duct chart families keep each solver catalog intact',()=>{
 const data=calculate('rayleigh',{...defaults('rayleigh'),ductProblem:'Reservoir-fed duct',ductSolve:'Sonic outlet'});
 const keys=data.result.plots.map(plot=>plot.key);
 for(let i=0;i<2;i++){
  const setups=ductPlotSetups(plotOptions(data));
  assert.deepEqual(setups.map(s=>s.key),['profile','entropy']);
  assert.equal(setups[1].plots.length,1);
 }
 assert.deepEqual(data.result.plots.map(plot=>plot.key),keys);
});
test('nozzle cross plots pair the matching sides of a normal shock',()=>{
 const plots=plotOptions(calculate('nozzle',defaults('nozzle')));
 const p=plots.find(o=>o.key==='nozzle-p').chart.series[0].points;
 const m=plots.find(o=>o.key==='nozzle-M').chart.series[0].points;
 const paired=experimentPlotsOnAxis(plots,'quantity:nozzle-M').find(o=>o.key==='nozzle-p');
 assert.ok(paired);
 const states=paired.chart.series[0].points;
 const i=m.findIndex(([position,value],i)=>i&&position===m[i-1][0]&&value!==m[i-1][1]);
 assert.ok(i>0);
 assert.deepEqual(states.slice(i-1,i+1),[[m[i-1][1],p[i-1][1]],[m[i][1],p[i][1]]]);
 assert.ok(!experimentPlotsOnAxis(plots,'quantity:nozzle-M').some(o=>o.key==='nozzle-book-pressure'));
});
test('The regular reflection example offers only the pressure–deflection diagram',()=>{
 const inputs={...defaults('wall'),...trackingPreset(regularReflectionExample),bookExample:regularReflectionExample};
 const plots=plotOptions(calculate('wall',inputs));
 assert.deepEqual(plots.map(plot=>plot.key),['pressure-turning']);
 assert.equal(plots[0].chart.xlabel,'Flow direction θ (°)');
 assert.match(plots[0].chart.ylabel,/^p\/p/);
 assert.deepEqual(experimentPlotSetups(plots),[]);
});
test('Custom wall offers the pressure–deflection diagram across layouts and methods',()=>{
 const single={...defaults('wall'),wallShape:'Custom wall',wallSegments:[{angle:-5,length:1}]};
 const channel={...single,...trackingPreset('fans')};
 const straight={...channel,wallSegments:[{angle:0,length:4}],upperWallSegments:[{angle:0,length:4}]};
 for(const inputs of [single,{...single,channelSolver:'Method of characteristics'},channel,
  {...channel,channelSolver:'Method of characteristics'},{...channel,channelSolver:'Compare both'},straight]){
  const plots=plotOptions(calculate('wall',inputs));
  assert.deepEqual(plots.map(plot=>plot.key),['pressure-turning']);
  assert.equal(plots[0].chart.xlabel,'Flow direction θ (°)');
  assert.match(plots[0].chart.ylabel,/^p\/p/);
  assert.deepEqual(experimentPlotSetups(plots),[]);
  assert.match(chartSVG(plots[0].chart).svg,/<svg/);
 }
});
test('Tracked channels plot shock jumps at their actual centreline crossing locations',()=>{
 const inputs={...defaults('wall'),...trackingPreset('regular-reflection'),trackingStation:.5};
 const d=calculate('wall',inputs);
 const [axial,section,shocks]=experimentPlotSetups(channelTrackingPlots(d.result,inputs.trackingStation));
 assert.deepEqual([axial.key,section.key,shocks.key],['channel-axial','channel-section','channel-shocks']);
 const mach=axial.plots.find(o=>o.key==='channel-axial-M');
 const centre=mach.chart.series.find(s=>s.name==='Channel centreline').points;
 const [incident,reflected]=d.result.tracking.events;
 const halfwaySlope=Math.tan(incident.after.theta)/2;
 const firstCross=.5*inputs.channelHeight/(Math.tan(incident.waves[0].beta)-halfwaySlope);
 const secondSlope=Math.tan(reflected.before.theta-reflected.waves[0].beta);
 const secondCross=(.5*inputs.channelHeight-secondSlope*reflected.x)/(halfwaySlope-secondSlope);
 near(centre[1][0],firstCross/d.result.geometry.end);
 near(centre[3][0],secondCross/d.result.geometry.end);
 assert.deepEqual(centre.map(p=>p[1]),[inputs.M1,inputs.M1,incident.after.M,incident.after.M,reflected.after.M,reflected.after.M]);
 const pressure=experimentPlotsOnAxis(axial.plots,'quantity:channel-axial-M').find(o=>o.key==='channel-axial-p');
 assert.deepEqual(pressure.chart.series[0].points.slice(1,3),[
  [inputs.M1,d.result.s1.p/1000],[incident.after.M,incident.after.p/1000],
 ]);
 const transverse=section.plots[0].chart.series[0].points;
 assert.equal(transverse[0][0],0);
 assert.equal(transverse.at(-1)[0],1);
 assert.equal(transverse[1][0],transverse[2][0]);
 assert.deepEqual(transverse.map(p=>p[1]),[incident.after.M,incident.after.M,inputs.M1,inputs.M1]);
 const stagnationTemperature=section.plots.find(o=>o.key==='channel-section-T0');
 assert.ok(stagnationTemperature.chart.series[0].points.every(([,value])=>value===d.result.s1.T0));
 assert.ok(!experimentXAxisOptions(section.plots).some(axis=>axis.key==='quantity:channel-section-T0'));
 const beta=shocks.plots.find(o=>o.key==='channel-shocks-beta').chart.series[0].points;
 const phi=shocks.plots.find(o=>o.key==='channel-shocks-phi').chart.series[0].points;
 assert.deepEqual(beta.slice(1),[[2,deg(reflected.waves[0].beta)]]);
 assert.equal(phi[0][0],2);
 near(phi[0][1],beta[1][1]-deg(incident.after.theta));
 const shockPressure=experimentPlotsOnAxis(shocks.plots,'quantity:channel-shocks-beta')
  .find(o=>o.key==='channel-shocks-pressure');
 assert.ok(shockPressure.chart.scatter);
 near(shockPressure.chart.series[0].points[1][1],reflected.after.p/reflected.before.p);
});
test('Tracked section charts stop at the last accepted station and omit unavailable shock plots',()=>{
 const inputs={...defaults('wall'),...trackingPreset('shock-fan'),wallSegments:[{angle:5,length:6}],
  upperWallSegments:[{angle:5,length:6}],trackingStation:1};
 const d=calculate('wall',inputs);
 assert.equal(d.result.status,'partial');
 const [axial,transverse]=experimentPlotSetups(channelTrackingPlots(d.result,inputs.trackingStation));
 const extent=d.result.tracking.endX/d.result.geometry.end;
 for(const series of axial.plots[0].chart.series)near(series.points.at(-1)[0],extent);
 assert.equal(transverse.plots[0].conditions,`Section at x/L = ${Number(extent.toPrecision(5))}.`);
 const straight=calculate('wall',{...inputs,wallSegments:[{angle:0,length:6}],upperWallSegments:[{angle:0,length:6}]});
 assert.ok(!experimentPlotSetups(channelTrackingPlots(straight.result,inputs.trackingStation)).some(s=>s.key==='channel-shocks'));
});
test('airfoil cross plots align the same model and surface',()=>{
 const inputs={...defaults('airfoil'),airfoilMethod:'Compare both'};
 const plots=plotOptions(calculate('airfoil',inputs),undefined,{includeSurfacePlots:true});
 const pressure=experimentPlotsOnAxis(plots,'quantity:airfoil-Cp').find(o=>o.key==='airfoil-p');
 assert.deepEqual(pressure.chart.series.map(s=>s.sampleBranch),['nonlinear-Upper','nonlinear-Lower']);
 const cp=plots.find(o=>o.key==='airfoil-Cp').chart.series;
 for(const series of pressure.chart.series)
  near(series.points[0][0],cp.find(s=>s.sampleBranch===series.sampleBranch).points[0][1]);
});
test('wedge surface plots are optional and use the solved face properties',()=>{
 const d=calculate('cone',{...defaults('cone'),bodyGeometry:'Wedge',wedgeAlpha:4});
 assert.deepEqual(plotOptions(d),[]);
 const plots=plotOptions(d,undefined,{includeSurfacePlots:true});
 const choices=experimentPlotsOnAxis(plots,'quantity:body-M');
 const {series}=choices.find(o=>o.key==='body-p').chart;
 assert.equal(series.length,2);
 for(const [i,s] of series.entries())assert.deepEqual(s.points[0],
  [d.result.wedge.faces[i].surface.M,d.result.wedge.faces[i].surface.p]);
});
test('transposed unsteady maps keep aligned wave paths, units and time cursor',()=>{
 const inputs={...defaults('tube'),tubeDomain:finiteTubeMode,finiteEndTime:2};
 const plots=plotOptions(calculate('tube',inputs));
 const original=plots.find(o=>o.key==='finite-map-pressure');
 const axis=experimentXAxisOptions(plots).find(o=>o.key.startsWith('map:'));
 const choices=experimentPlotsOnAxis(plots,axis.key);
 assert.deepEqual(choices.map(o=>o.key),['finite-map-pressure','finite-map-density']);
 const {chart}=choices[0];
 assert.deepEqual(chart.series[0].points[0],original.chart.series[0].points[0].slice().reverse());
 assert.equal(chart.heatmap.transposed,true);
 const view=createUnitView('US').plot(choices[0]).chart;
 assert.match(view.ylabel,/ft/);
 near(view.heatmap.right,chart.heatmap.right/.3048);
 near(view.heatmap.end,chart.heatmap.end);
 const {svg}=chartSVG(view);
 assert.match(svg,/transform="matrix\(0 -1 -1 0 0 0\)"/);
 assert.match(svg,/id="finiteTimeCursor" x1="100" x2="100" y1="15"/);
 assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
});
test('All isentropic table ratios and angles are available and agree with the selected state',()=>{
 const x=defaults('foundations'),d=calculate('foundations',x),options=plotOptions(d);assert.ok(options.some(o=>o.key==='iso-pP0'));
 for(const key of ['pP0','rhoRho0','TT0','pPstar','rhoRhostar','TTstar','areaRatio','machAngle','pmAngle']){const o=options.find(o=>o.key==='iso-'+key);assert.ok(o,key);const p=o.chart.series[0].points.find(([m])=>m===x.M);near(p[1],d.result.relations[key]);}
 const sub=plotOptions(calculate('foundations',{...x,M:.2}));assert.ok(sub.find(o=>o.key==='iso-mu')===undefined);for(const o of sub.filter(o=>/machAngle|pmAngle/.test(o.key)))assert.ok(o.chart.series[0].points.every(([m])=>m>=1));
});
test('Nozzle property charts preserve both sides of a shock and use dimensional units',()=>{
 const x=defaults('nozzle'),d=calculate('nozzle',x),options=plotOptions(d);const m=options.find(o=>o.key==='nozzle-M').chart.series[0].points;assert.ok(m.some((p,i)=>i&&p[0]===m[i-1][0]&&p[1]!==m[i-1][1]));
 const density=options.find(o=>o.key==='nozzle-rho');assert.equal(density.chart.ylabel,'ρ (kg/m³)');near(density.chart.series[0].points.at(-1)[1],d.result.points.at(-1).rho);
 for(const view of ['External waves','Nozzle + external waves']){const data=calculate('nozzle',{...x,nozzleView:view,backRatio:.05});for(const o of plotOptions(data))assert.ok(!/NaN|Infinity|undefined/.test(chartSVG(o.chart).svg));}
});
test('Shock-tube profiles recover driver and driven states, contact pressure and laboratory velocity',()=>{
 const x=defaults('tube'),d=calculate('tube',x),plots=plotOptions(d,.001);const prop=k=>plots.find(o=>o.key==='tube-profile-'+k).chart.series[0].points;
 near(prop('p')[0][1],x.p4);near(prop('p').at(-1)[1],x.p1);near(prop('u')[0][1],0);near(prop('u').at(-1)[1],0);
 const contact=d.result.contact*.001,pair=prop('p').filter(([z])=>Math.abs(z-contact)<2e-9);assert.equal(pair.length,2);pair.forEach(([,v])=>near(v,d.result.p/1000));
 const hot=prop('T').filter(([z])=>Math.abs(z-contact)<2e-9);near(hot[0][1],d.result.T3);near(hot[1][1],d.result.T2);
});
test('Result panels are placed in the output column and plot controls remain in the chart area',()=>{
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');const start=html.indexOf('<aside class="output-column"'),end=html.indexOf('</aside>',start),column=html.slice(start,end);
 for(const id of ['isentropicPanel','balancePanel','shockResults','results'])assert.ok(column.includes(`id="${id}"`),id);
 assert.ok(!column.includes('id="chart"'));assert.ok(html.includes('id="plotQuantity"'));
});

test('Cone profiles span the integrated surface-to-shock layer and preserve stagnation properties',()=>{
 const x={...defaults('cone'),M:2,thetaCone:9},d=calculate('cone',x),options=plotOptions(d),r=d.result;
 assert.equal(options[0].key,'cone-M');
 for(const key of ['M','p','T','rho','u','vr','vt','turn','p0','T0']){
  const o=options.find(z=>z.key==='cone-'+key);assert.ok(o,key);const points=o.chart.series[0].points;
  assert.ok(Math.abs(points[0][0]-x.thetaCone)<1e-6);assert.ok(Math.abs(points.at(-1)[0]-r.beta*180/Math.PI)<1e-10);
  assert.ok(points.every((p,i)=>!i||p[0]>=points[i-1][0]));assert.equal(o.chart.markers[0].name,'Cone surface');assert.equal(o.chart.markers[1].name,'Shock · downstream');
 }
 const get=k=>options.find(o=>o.key==='cone-'+k).chart.series[0].points;
 assert.ok(Math.abs(get('M')[0][1]-r.surface.M)<1e-10);assert.ok(Math.abs(get('M').at(-1)[1]-r.Mpost)<1e-10);
 for(const [,v] of get('T0'))assert.ok(Math.abs(v-1)<1e-9);
 const recovery=get('p0')[0][1];near(recovery,1);for(const [,v] of get('p0'))assert.ok(Math.abs(v-recovery)<1e-9);
 assert.ok(!options.some(o=>o.key==='cone-a'));for(const key of ['p','T','rho','u','vr','vt','p0','T0'])near(get(key).at(-1)[1],1);
});
