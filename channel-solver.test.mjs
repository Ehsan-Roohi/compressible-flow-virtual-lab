import test from 'node:test';import assert from 'node:assert/strict';
import {channelSolverName,solveShockExpansionChannel} from './channel-solver.js';
import {channelHeightModes,countShockReflections} from './channel-height.js';
import {geometryInputKeys} from './compact-geometry.js';
import {makeCaseLink,readCaseLink,restoreCaseInputs} from './case-link.js';
import {defaults,calculate,inputDefinitions,trackingShockDetails} from './labs.js';import {chapter6Example} from './regular-channel.js';
import {wallCornerReflectionMode,wallCornerReflectionPreset} from './wall-corner-reflection.js';
import {regularReflectionExample,trackingPreset} from './wave-tracker.js';
import {reflectedShockAngleToWall,selectTrackingEvent,trackingExportRows,trackingInspectionHTML} from './wave-tracker-tables.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)));
test('Channel selection exposes exactly two methods and migrates both former methods',()=>{
 const x={...defaults('wall'),...trackingPreset('reflection')},f=inputDefinitions('wall',x).find(z=>z.key==='channelSolver');assert.deepEqual(f.options,['Shock–Expansion','Method of characteristics','Compare both']);assert.equal(f.value,'Shock–Expansion');
 for(const name of ['Automatic shock–expansion','Attached-wave tracking','Local shock–expansion','Shock–Expansion']){assert.equal(channelSolverName(name),'Shock–Expansion');const d=calculate('wall',{...x,channelSolver:name});assert.equal(d.result.channelMethod,'Shock–Expansion');assert.equal(d.result.tracking.events.length,4);}
 assert.equal(channelSolverName('Method of characteristics'),'Method of characteristics');
});
test('Book presets select the unified solver and preserve the direct first match and manuscript region names',()=>{
 for(const [n,phi]of [[4,9.544888168687],[5,20.142663212302]]){const x={...defaults('wall'),...chapter6Example(n)},r=solveShockExpansionChannel(x),e=r.tracking.events.find(e=>e.bookCase);assert.equal(x.channelSolver,'Shock–Expansion');assert.equal(e.approximate,false);near(e.theta*180/Math.PI,phi);selectTrackingEvent(r,e.index);assert.equal(Object.keys(r.regions).length,5);assert.ok(r.regions[n===4?'Region 4′':'Region 5']);assert.match(trackingInspectionHTML(r,String),/Direct shock–expansion relations/);assert.ok(r.tracking.events.some(e=>e.type==='Wall reflection'));}
});
test('Fan approximation is marked at the affected event and propagates to later dependent states',()=>{
 const r=solveShockExpansionChannel(trackingPreset('shock-fan')),es=r.tracking.events;
 assert.ok(es.slice(0,2).every(e=>e.approximate===false));const e=es.find(e=>e.match);assert.equal(e.approximate,true);assert.equal(e.match.a.after.approximate,true);assert.equal(e.match.b.after.approximate,true);selectTrackingEvent(r,e.index);assert.match(trackingInspectionHTML(r,String),/Approximate fan-front/);assert.ok(es.filter(e=>e.type==='Wall reflection').every(e=>e.approximate));
 const pure=solveShockExpansionChannel(trackingPreset('reflection'));assert.equal(pure.tracking.hasFanApproximation,false);assert.ok(pure.tracking.events.every(e=>!e.approximate));
});
test('Mach 3.6 sea-level reflection preset solves the incident wave and one reflected shock',()=>{
 const x={...defaults('wall'),...trackingPreset(regularReflectionExample),bookExample:regularReflectionExample};
 const result=calculate('wall',x).result;
 const [incident,reflected]=result.tracking.events;
 assert.equal(result.status,'ok');
 assert.deepEqual(result.tracking.events.map(e=>e.type),['Wall corner','Wall reflection']);
 assert.equal(result.selectedTrackingEvent,reflected.index);
 assert.equal(reflected.side,'upper');
 near(result.s1.M,3.6);
 near(result.s1.p/1000,101.325);
 near(result.s1.T,288.15);
 near(incident.waves[0].beta*180/Math.PI,23.898912505);
 near(reflectedShockAngleToWall(reflected),17.5120470699);
 near(reflected.after.M,2.49035543904);
 near(reflected.after.p/1000,480.19005521);
 near(reflected.after.T,461.991962208);
 near(reflected.after.theta,0);
 assert.equal(reflectedShockAngleToWall(incident),null);
 assert.deepEqual(result.regions,{'Region 1':result.s1,'Region 2':incident.after,'Region 3':reflected.after});
 const shocks=trackingShockDetails(result,{all:true});
 assert.deepEqual(shocks.map(s=>s.title),['Incident shock · 1 → 2','Reflected shock · 2 → 3']);
 for(const [index,shock]of shocks.entries()){
  const wave=result.tracking.events[index].waves[0];
  const ratio=label=>shock.rows.find(r=>r.label===label).ratio;
  near(ratio('Static pressure p'),wave.after.p/wave.before.p);
  near(ratio('Static temperature T'),wave.after.T/wave.before.T);
  near(ratio('Density ρ'),wave.after.rho/wave.before.rho);
  near(ratio('Stagnation pressure p₀'),wave.after.p0/wave.before.p0);
  near(shock.extra.find(row=>row.label==='Shock angle β to upstream flow').value,wave.beta*180/Math.PI);
 }
 near(shocks[1].extra.find(row=>row.label==='Reflected shock angle Φ to wall').value,17.5120470699);
 selectTrackingEvent(result,incident.index);
 assert.equal(trackingShockDetails(result,{all:true}).length,2);
 assert.equal(trackingShockDetails(result).length,1);
});
test('MOC keeps its own isentropic method and controls',()=>{
 const x={...defaults('wall'),...trackingPreset('fans'),channelSolver:'Method of characteristics',mocResolution:31},d=calculate('wall',x);assert.ok(d.result.moc);assert.ok(!d.result.tracking);const fields=inputDefinitions('wall',x);assert.ok(fields.some(f=>f.key==='mocResolution'));assert.ok(!fields.some(f=>f.key==='trackingStep'));
});

const heightCase={...defaults('wall'),...trackingPreset('reflection'),
 wallSegments:[{angle:10,length:1}],upperWallSegments:[{angle:0,length:3}]};
const reflections=(d,label)=>d.rows.find(r=>r.panel==='channel-height'&&r.label===label)?.value;

test('Channel height inputs switch between direct height and reflection count',()=>{
 const direct=inputDefinitions('wall',heightCase);
 assert.ok(direct.some(f=>f.key==='channelHeightInput'));
 assert.ok(direct.some(f=>f.key==='channelHeight'));
 assert.ok(!direct.some(f=>f.key==='targetShockReflections'));
 const x={...heightCase,channelHeightInput:channelHeightModes.reflections};
 const inverse=inputDefinitions('wall',x);
 assert.ok(inverse.some(f=>f.key==='targetShockReflections'));
 assert.ok(!inverse.some(f=>f.key==='channelHeight'));
 assert.ok(geometryInputKeys('wall',inverse).includes('targetShockReflections'));
 for(const patch of [{channelSolver:'Method of characteristics'},{boundaryMode:'Single wall'},{wallShape:'Compression ramp'}]){
  const keys=inputDefinitions('wall',{...x,...patch}).map(f=>f.key);
  assert.ok(!keys.includes('channelHeightInput')&&!keys.includes('targetShockReflections'));
 }
});

test('Direct channel height counts shock impacts at walls separately from other wave events',()=>{
 for(const [height,count] of [[.3,2],[.4,1],[.45,1],[.55,0]]){
  const d=calculate('wall',{...heightCase,channelHeight:height});
  assert.equal(d.result.status,'ok');
  assert.equal(reflections(d,'Shock reflections before exit'),count);
 }
 const limit=calculate('wall',{...heightCase,channelHeight:.24});
 assert.equal(limit.result.status,'partial');
 assert.equal(reflections(limit,'Shock reflections in solved length'),3);
 assert.equal(reflections(limit,'Shock reflections before exit'),undefined);
 const fan=calculate('wall',{...defaults('wall'),...trackingPreset('fans')});
 assert.ok(fan.result.tracking.events.some(e=>e.type==='Wall reflection'));
 assert.equal(countShockReflections(fan.result.tracking),0);
 assert.deepEqual(trackingShockDetails(fan.result,{all:true}),[]);
});

test('Target shock reflections yield verified inlet heights and estimated ranges through the exit',()=>{
 for(const targetShockReflections of [0,1,2,3]){
  const x={...heightCase,channelHeight:.4,channelHeightInput:channelHeightModes.reflections,targetShockReflections};
  const link=makeCaseLink('https://example.com/','wall',x,'SI');
  const token=new URLSearchParams(new URL(link).hash.split('?')[1]).get('case');
  const restored=restoreCaseInputs(defaults('wall'),readCaseLink(token).inputs);
  const d=calculate('wall',restored);
  const {height,ranges}=d.result.channelHeightDesign;
  near(d.inputs.channelHeight,height);
  near(d.result.geometry.height,height);
  assert.equal(d.result.status,'ok');
  assert.equal(reflections(d,'Shock reflections before exit'),targetShockReflections);
  assert.ok(ranges.some(r=>r.min<=height&&height<=r.max));
  if(targetShockReflections===1)near(height,.4);
  for(const {min,max} of ranges)for(const h of [min,max]){
   const atHeight=solveShockExpansionChannel({...x,channelHeight:h});
   assert.equal(atHeight.status,'ok');
   assert.equal(countShockReflections(atHeight.tracking),targetShockReflections);
  }
 }
 const x={...heightCase,channelHeightInput:channelHeightModes.reflections,targetShockReflections:2};
 const compared=calculate('wall',{...x,channelSolver:'Compare both',mocResolution:31});
 near(compared.result.comparison.se.geometry.height,compared.result.channelHeightDesign.height);
 assert.equal(reflections(compared,'Shock reflections before exit'),2);
 for(const target of [-1,1.5,1601])assert.throws(()=>calculate('wall',{...x,targetShockReflections:target}),/whole number/);
 assert.throws(()=>calculate('wall',{...x,wallSegments:[{angle:0,length:1}]}),/No height.*sampled range/);
});

test('Corner reflection takes angles only and resolves coincident shock impact and upper wall turn',()=>{
 const x={...defaults('wall'),...wallCornerReflectionPreset};
 const fields=inputDefinitions('wall',x);
 assert.ok(fields.find(f=>f.key==='channelHeightInput').options.includes(wallCornerReflectionMode));
 assert.ok(fields.some(f=>f.key==='wallCornerRampAngle')&&fields.some(f=>f.key==='wallCornerUpperAngle'));
 assert.ok(!fields.some(f=>['channelHeight','wallSegments','upperWallSegments'].includes(f.key)));
 assert.ok(!inputDefinitions('wall',heightCase).some(f=>f.key.startsWith('wallCorner')));
 const {result:r}=calculate('wall',x);
 const [incident,reflected]=r.tracking.events;
 assert.equal(r.status,'ok');
 assert.deepEqual(r.tracking.events.map(e=>e.type),['Wall corner','Wall reflection']);
 assert.equal(r.selectedTrackingEvent,reflected.index);
 assert.equal(r.normalizedCoordinates,true);
 near(reflected.x,1.6499969459);
 near(reflected.y,1);
 near(reflected.after.M,1.283854129);
 near(reflected.after.p/1000,1002.120957);
 near(reflected.after.T,631.74221);
 near(reflected.after.theta*180/Math.PI,-10);
 assert.deepEqual(r.regions,{'Region 1':r.s1,'Region 2':incident.after,'Region 3':reflected.after});
 assert.ok(r.tracking.maxMassResidual<1e-10);
 assert.equal(trackingExportRows(r).find(row=>row.label==='E2 · Wall reflection · x/H').unit,'');
 assert.match(trackingShockDetails(r,{all:true})[1].location,/x\/H = 1\.65 · y\/H = 1/);

 const straight=calculate('wall',{...x,wallCornerUpperAngle:0}).result;
 near(straight.regions['Region 3'].theta,0);
 near(straight.tracking.events[1].x,reflected.x);
 const nearDetachment=calculate('wall',{...x,wallCornerUpperAngle:13.5}).result;
 assert.equal(nearDetachment.status,'partial');
 assert.ok(nearDetachment.regions['Region 3'].M<1);
 near(nearDetachment.tracking.endX,nearDetachment.tracking.events.at(-1).x);
 assert.match(nearDetachment.reason,/subsonic.*stops at the reflection/);
 assert.throws(()=>calculate('wall',{...x,wallCornerUpperAngle:14}),/Regular reflection is no longer possible/);
});
