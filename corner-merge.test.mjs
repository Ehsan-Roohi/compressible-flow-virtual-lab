import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';
import {calculate,defaults,inputDefinitions,chapters} from './labs.js';import {obliqueShock,normalShock,expansion,expansionTurnLimit,prandtlMeyer,deg,rad} from './physics.js';import {sceneSVG} from './graphics.js';import {plotOptions} from './plot-options.js';import {calloutSlot} from './region-labels.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(a),Math.abs(b)));
test('Chapter 6 exposes only geometry and interaction, with both corner calculators inside geometry',()=>{
 assert.deepEqual(chapters.find(c=>c[0]===6)[3],['wall','collision']);
 for(const wallShape of ['Compression ramp','Expansion corner']){const x={...defaults('wall'),wallShape},fields=inputDefinitions('wall',x).map(f=>f.key);assert.ok(fields.includes('theta')&&fields.includes('cornerView'));assert.equal(fields.includes('branch'),wallShape==='Compression ramp');assert.ok(!fields.includes('wallSegments')&&!fields.includes('boundaryMode'));}
});
test('Merged corners preserve weak/strong shock, PM relations and dimensional region states',()=>{
 for(const branch of ['weak','strong']){const x={...defaults('wall'),theta:15,branch},d=calculate('wall',x),ref=obliqueShock(x.M1,rad(15),x.gamma,branch);near(d.result.M2,ref.M2);near(d.result.regions[2].p/d.result.s1.p,ref.p);assert.equal(d.shockDetails.length,1);near(d.result.regions[2].T0,d.result.s1.T0);}
 const x={...defaults('wall'),wallShape:'Expansion corner',M1:1,theta:15},d=calculate('wall',x);near(d.result.M2,expansion(1,rad(15)).M2);near(d.result.regions[2].p0,d.result.s1.p0);
});
test('The expansion corner accepts Mach and static pressure ratio and draws the implied turn',()=>{
 const x={...defaults('wall'),wallShape:'Expansion corner',expansionCornerInput:'Static pressure ratio',
  M1:2.5,expansionPressureRatio:.5,p1:68.947573,theta:20};
 const fields=inputDefinitions('wall',x).map(f=>f.key);
 assert.ok(fields.includes('M1')&&fields.includes('expansionCornerInput')&&fields.includes('expansionPressureRatio'));
 assert.ok(!fields.includes('theta'));
 for(const wallSide of ['Gas above wall','Gas below wall']){
  const d=calculate('wall',{...x,wallSide});
  near(d.result.M2,2.95193218245);
  near(d.result.effectiveTurn,9.69775992253);
  near(d.result.regions[2].p,d.result.regions[1].p/2);
  near(d.result.regions[2].p0,d.result.regions[1].p0);
  near(d.result.geometry.panels[0].theta,rad(d.result.effectiveTurn)*(wallSide==='Gas above wall'?-1:1));
  near(d.scene.theta,rad(d.result.effectiveTurn));
  assert.ok(!/NaN|undefined|Infinity/.test(sceneSVG(d.scene,d.inputs).svg));
 }
 const matched=calculate('wall',{...x,expansionPressureRatio:1});
 near(matched.result.M2,x.M1);
 near(matched.result.effectiveTurn,0);
 for(const expansionPressureRatio of [0,-.1,1.01,NaN]){
  assert.throws(()=>calculate('wall',{...x,expansionPressureRatio}),/pressure ratio p₂\/p₁/);
 }
 const compression={...x,wallShape:'Compression ramp'};
 assert.ok(!inputDefinitions('wall',compression).some(f=>f.key==='expansionCornerInput'));
 near(calculate('wall',compression).result.effectiveTurn,x.theta);
});
test('Compression ramp reports shock-normal Mach on both sides and dimensional downstream properties in the summary',()=>{
 for(const branch of ['weak','strong'])for(const wallSide of ['Gas above wall','Gas below wall']){
  const d=calculate('wall',{...defaults('wall'),M1:2.8,p1:101.325,T1:300,theta:30,branch,wallSide});
  const {1:before,2:after}=d.result.regions;
  near(before.normalMach,before.M*Math.sin(d.result.beta));
  near(after.normalMach,normalShock(before.normalMach).M2);
  const summaries=Object.fromEntries(d.rows.filter(r=>!r.panel).map(r=>[r.label,r.value]));
  assert.ok(!Object.hasOwn(summaries,'Downstream Mach'));
  near(summaries['Downstream density'],after.rho);
  near(summaries['Downstream stagnation pressure'],after.p0/1000);
  near(summaries['Downstream stagnation temperature'],after.T0);
  near(summaries['Entropy rise Δs'],d.shockDetails[0].extra.find(r=>r.label==='Entropy rise Δs').value);
  assert.deepEqual(d.rows.filter(r=>r.label.endsWith('Mach normal to shock')).map(r=>r.value),
   [before.normalMach,after.normalMach]);
 }
});
test('All five contours, schematic view, flow arrows and dimensional/ratio plots survive the merge',()=>{
 for(const wallShape of ['Compression ramp','Expansion corner'])for(const wallSide of ['Gas above wall','Gas below wall']){const x={...defaults('wall'),wallShape,wallSide,theta:10},d=calculate('wall',x);assert.ok(d.result.regions[2].theta*(wallShape==='Compression ramp'?1:-1)*(wallSide==='Gas above wall'?1:-1)>0);
 for(const q of ['pressure','mach','temperature','density','speed']){const v=sceneSVG(d.scene,x,0,q);assert.equal(v.field.quantity,q);assert.ok(!/NaN|undefined|Infinity/.test(v.svg));assert.ok(v.svg.includes('data-stream-arrow'));}
 assert.equal(sceneSVG(d.scene,{...x,cornerView:'Textbook schematic'}).field,null);const ps=plotOptions(d);assert.equal(ps.some(z=>z.key==='wave-dimensional-p'),wallShape==='Compression ramp');assert.ok(ps.some(z=>z.key==='wave-p'));}
});
test('Callout placement terminates for crowded label positions and the reported tall-channel freeze',()=>{
 const used=[280,312],x=calloutSlot(300,used);assert.ok(Number.isFinite(x)&&x>=48&&x<=530);assert.ok(used.every(v=>Math.abs(v-x)>=32));
 const script="import {calculate,defaults} from './labs.js';import {sceneSVG} from './graphics.js';const x={...defaults('collision'),interactionType:'Same-direction shocks',channelHeight:11.55,cornerSpacing:1.44};const d=calculate('collision',x);console.log(sceneSVG(d.scene,x).svg.length);";
 const child=spawnSync(process.execPath,['--input-type=module','-e',script],{cwd:new URL('.',import.meta.url),timeout:2000,encoding:'utf8'});assert.equal(child.error,undefined,child.error?.message);assert.equal(child.status,0,child.stderr);assert.ok(Number(child.stdout.trim())>0);
});

test('Expansion retains its seven plots without formula captions and displays both Mach angles without white region circles',()=>{
 for(const wallSide of ['Gas above wall','Gas below wall']){
  const x={...defaults('wall'),wallShape:'Expansion corner',wallSide,M1:2,theta:15},d=calculate('wall',x),plots=plotOptions(d),svg=sceneSVG(d.scene,x).svg;
  near(d.result.mu1,30);near(Math.sin(d.result.mu2*Math.PI/180),1/d.result.M2);
  assert.deepEqual(plots.map(p=>p.key),['overview','wave-p','wave-T','wave-rho','wave-p0','wave-speed','pressure-turning']);
  assert.ok(plots.every(p=>!p.formula));
  const inverse=calculate('wall',{...x,expansionCornerInput:'Static pressure ratio',expansionPressureRatio:.5});
  assert.deepEqual(plotOptions(inverse).map(p=>p.key),plots.map(p=>p.key));
  assert.ok(plotOptions(inverse).every(p=>!p.formula));
  assert.ok(svg.includes('μ₁ = 30')&&svg.includes('μ₂ = 22.63'));assert.ok(!svg.includes('<circle'));
 }
});

test('Wide independent expansions obey the gas-dependent infinite-Mach limit',()=>{
 const x={...defaults('wall'),wallShape:'Expansion corner',M1:2};
 const field=inputDefinitions('wall',x).find(f=>f.key==='theta');
 near(field.max,104.0743160370696);
 near(inputDefinitions('wall',{...x,M1:3}).find(f=>f.key==='theta').max,deg(expansionTurnLimit(3,x.gamma)));
 for(const theta of [75,80,90,95,104,field.max-1e-7]){
  const d=calculate('wall',{...x,theta});
  near(deg(prandtlMeyer(d.result.M2,x.gamma)-prandtlMeyer(x.M1,x.gamma)),theta);
  near(d.result.regions[2].T0,d.result.regions[1].T0);
  near(d.result.regions[2].p0,d.result.regions[1].p0);
  near(d.result.geometry.panels[0].b.x,Math.cos(rad(theta)));
  near(d.rows.find(r=>r.label==='Maximum expansion turn (M₂ → ∞)').value,field.max);
  const inverse=calculate('wall',{...x,expansionCornerInput:'Static pressure ratio',expansionPressureRatio:d.result.p});
  near(inverse.result.effectiveTurn,theta);
  assert.ok(plotOptions(inverse).length>0);
 }
 const nearVacuum=calculate('wall',{...x,expansionCornerInput:'Static pressure ratio',expansionPressureRatio:1e-120});
 assert.ok(nearVacuum.result.M2>1e10);
 assert.ok(plotOptions(nearVacuum).length>0);
 assert.throws(()=>calculate('wall',{...x,theta:105}),/infinite-Mach expansion limit/);
 for(const channelSolver of ['Method of characteristics','Compare both']){
  const d=calculate('wall',{...x,theta:95,channelSolver});
  assert.equal(d.result.simpleCorner,true);
  assert.match(d.notice,/spatial characteristic solver.*analytical Prandtl–Meyer/);
 }
 const wider={...x,fluid:'Custom gas',gamma:1.1,theta:190};
 const d=calculate('wall',wider);
 assert.ok(d.result.M2>2);
 assert.equal(d.result.geometry,null);
 assert.match(d.notice,/single convex wall/);
 assert.equal(sceneSVG(d.scene,d.inputs).field,null);
});
