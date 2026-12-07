import test from 'node:test';
import assert from 'node:assert/strict';
import {solveFannoSystem,fannoConditions,fannoSolves,fannoPressurePlan,migrateFannoInputs,fannoSystemMode,changeFannoSystemFrictionInput} from './fanno-system.js';
import {solveDuctSystem,systemDefaults} from './duct-systems.js';
import {calculate,defaults,inputDefinitions} from './labs.js';
import {sceneSVG} from './graphics.js';
import {fannoRatios,normalShock,areaMach,machFromArea} from './physics.js';
import {advancePressure} from './sweep.js';
import {fannoRayleighMode} from './fanno-rayleigh.js';
import {ductData} from './duct-stage-data.js';
import {ductFrictionInputs,heatedFrictionMode} from './heated-friction-duct.js';
const base={...defaults('fanno'),ductProblem:fannoSystemMode,lambda:.2,systemAreaRatio:2,reservoirP0:500,reservoirT0:400};
const run=x=>solveFannoSystem({...base,...x});
const near=(a,b,t=2e-7)=>assert.ok(Math.abs(a-b)<t*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
test('Four landmarks agree with independently implemented existing nozzle/Fanno solvers',()=>{
 for(const gamma of [1.2,1.4,1.667])for(const A of [1.5,2,4]){
  const params={...base,gamma,systemAreaRatio:A,lambda:.02};
  for(const [label,shockCase]of [[fannoConditions[2],'Nozzle throat (limit)'],[fannoConditions[3],'Nozzle exit'],[fannoConditions[4],'Duct exit']]){
   const a=solveFannoSystem({...params,fannoCondition:label}),b=solveDuctSystem('fanno',{...params,ductProblem:'CD nozzle + prescribed shock',shockCase});
   near(a.result.s1.M,b.result.s1.M);near(a.result.s2.M,b.result.s2.M);near(a.result.backPressure,b.result.s2.p);
   if(shockCase==='Nozzle throat (limit)'){assert.equal(a.result.shockX,null);assert.ok(a.result.throatLimit);}
  }
  const free=solveFannoSystem({...params,fannoCondition:fannoConditions[1]});near(fannoRatios(free.result.s1.M,gamma).F-fannoRatios(free.result.s2.M,gamma).F,.02);near(free.result.backPressure,free.result.s2.p);assert.equal(free.result.shockX,null);
 }
});
test('Pressure inversion moves shock continuously from duct exit through nozzle exit to throat',()=>{
 const plan=fannoPressurePlan(base),p=plan.limits;assert.ok(p.noShock<p.ductExit&&p.ductExit<p.nozzleExit&&p.nozzleExit<p.throat);
 let previous=Infinity;
 for(let i=0;i<70;i++){
  const pb=p.ductExit+(p.throat-p.ductExit)*i/70,d=run({fannoCondition:fannoConditions[0],backRatio:pb}),r=d.result;
  assert.ok(r.shockX<=previous+1e-7);previous=r.shockX;near(r.s2.p,r.backPressure);
  assert.ok(d.checks.mass<1e-7);assert.ok(d.checks.energy<1e-10);
  const [pre,post]=['Before shock','After shock'].map(name=>r.stations.find(z=>z.name===name)?.state);
  if(pre){const n=normalShock(pre.M,base.gamma);near(post.M,n.M2);near(post.p/pre.p,n.p);near(post.p0/pre.p0,n.p0);}
 }
 const a=run({fannoCondition:fannoConditions[0],backRatio:p.nozzleExit});near(a.result.shockX,base.nozzleLength);
 const throat=run({fannoCondition:fannoConditions[0],backRatio:p.throat});assert.equal(throat.result.shockX,null);
});
test('Full-system profile conserves mass and energy and preserves exact shock jumps on both sides of the interface',()=>{
 const plan=fannoPressurePlan(base),p=plan.limits;
 for(const backRatio of [(p.ductExit+p.nozzleExit)/2,p.nozzleExit,(p.nozzleExit+p.throat)/2,.99,1,.001]){
  const d=run({fannoCondition:fannoConditions[0],backRatio}),r=d.result;
  assert.ok(d.checks.mass<1e-7);assert.ok(d.checks.energy<1e-10);
  const jumped=r.fullProfile.some((z,i,a)=>i&&Math.abs(z.position-a[i-1].position)<1e-9&&z.state.p>a[i-1].state.p*1.0001);
  assert.equal(jumped,r.shockX!==null);
  const v=sceneSVG(d.scene,d.inputs,.001,'mach');assert.match(v.svg,/data-fanno-system/);assert.doesNotMatch(v.svg,/NaN|undefined|Infinity/);
  assert.ok(r.plots.every(p=>p.chart.xlabel==='Position x (m)'));
 }
});
test('Inverse minimum supply and exit-shock friction preserve the former example capabilities',()=>{
 const old=solveDuctSystem('fanno',{...base,ductProblem:'CD nozzle minimum supply pressure',backPressure:150});
 const min=run({fannoSystemSolve:fannoSolves[1],backPressure:150});near(min.result.supplyPressure,min.rows.find(z=>z.label==='Minimum reservoir pressure').value*1000);near(min.result.s1.p0,old.result.s1.p0);near(min.result.s2.M,1);near(min.result.s2.p,150000);
 const fwd=run({lambda:.15,fannoCondition:fannoConditions[4]}),inverse=run({fannoSystemSolve:fannoSolves[2],backPressure:fwd.result.backPressure/1000});near(inverse.result.lambda,.15);near(inverse.result.s2.p,fwd.result.s2.p);
 assert.throws(()=>run({fannoSystemSolve:fannoSolves[2],backPressure:1}),/must lie between/);
});
test('Long ducts show reachable choking regimes and reject unreachable shock presets',()=>{
 for(const lambda of [.5,1,5]){
  const x={...base,lambda},plan=fannoPressurePlan(x);
  for(const backRatio of [.001,.3,.7,.99,1,...plan.milestones.map(z=>z.pressure)]){
   const d=solveFannoSystem({...x,fannoCondition:fannoConditions[0],backRatio});assert.ok(d.checks.mass<1e-6);assert.ok(d.result.s2.M<=1+1e-7);
  }
  assert.throws(()=>solveFannoSystem({...x,fannoCondition:fannoConditions[1]}),/too long/);
  assert.throws(()=>solveFannoSystem({...x,fannoCondition:fannoConditions[4]}),/not reachable/);
 }
});
test('The Fanno menu includes the two-stage case and still migrates old examples',()=>{
 const options=inputDefinitions('fanno',defaults('fanno')).find(z=>z.key==='ductProblem').options;assert.deepEqual(options,['Single duct',fannoSystemMode,fannoRayleighMode]);
 for(const old of ['Reservoir + nozzle + duct','CD nozzle minimum supply pressure','CD nozzle + exit shock: friction','CD nozzle + prescribed shock','Duct shock location']){
  const x=migrateFannoInputs({...base,ductProblem:old,backPressure:200,M1:2}),fields=inputDefinitions('fanno',x);assert.equal(x.ductProblem,fannoSystemMode);assert.equal(new Set(fields.map(f=>f.key)).size,fields.length);
  assert.ok(calculate('fanno',x).result.fullSystem);
 }
 const ray=inputDefinitions('rayleigh',defaults('rayleigh')).find(z=>z.key==='ductProblem').options;assert.ok(ray.includes('Heat + shock + converging nozzle'));
});
test('Fanning and Darcy controls yield the same physical system',()=>{
 const x={frictionInput:'Length and friction factor',hydraulicDiameter:.05,frictionFactor:.0025,frictionConvention:'Fanning',fannoCondition:fannoConditions[4]},a=run(x),b=run({...x,frictionFactor:.01,frictionConvention:'Darcy'});near(a.result.lambda,.2);near(a.result.backPressure,b.result.backPressure);near(a.result.massFlow,b.result.massFlow);
});
test('Playback crosses each system landmark exactly in both directions at fixed geometry',()=>{
 const plan=fannoPressurePlan(base);
 for(const direction of [1,-1]){
  let value=direction===1?plan.min:plan.max,visited=new Set([value]),done=false;
  for(let i=0;i<200&&!done;i++){const next=advancePressure(value,plan,direction,.017);value=next.pressure;done=next.ended;visited.add(value);const d=run({fannoCondition:fannoConditions[0],backRatio:value});assert.ok(d.checks.mass<1e-6);}
  assert.ok(done);for(const m of plan.milestones)assert.ok(visited.has(m.pressure));
 }
});

test('Operating condition unifies the inverse tasks without a Known data menu',()=>{
 const sonic=migrateFannoInputs({...base,fannoCondition:fannoConditions[5]});
 const fs=inputDefinitions('fanno',sonic);
 assert.ok(!fs.some(f=>f.label==='Known data'||f.key==='fannoSystemSolve'));
 assert.ok(fs.find(f=>f.key==='fannoCondition').options.includes('Sonic at duct exit'));
 assert.deepEqual(fs.find(f=>f.key==='fannoUnknown').options,['Back pressure','Reservoir pressure']);
 assert.ok(!fs.some(f=>['lambda','ductLength','frictionInput'].includes(f.key)));
 assert.ok(fs.some(f=>f.key==='frictionFactor'));
 const d=calculate('fanno',sonic);near(d.result.s2.M,1);assert.equal(d.result.shockX,null);near(d.result.lambda,fannoRatios(d.result.s1.M,sonic.gamma).F);
 const inv={...sonic,fannoUnknown:'Reservoir pressure',backPressure:d.result.backPressure/1000},v=calculate('fanno',inv);near(v.result.supplyPressure,d.result.supplyPressure);near(v.result.lambda,d.result.lambda);
 const fi=inputDefinitions('fanno',inv);assert.ok(!fi.some(f=>f.key==='reservoirP0'));assert.ok(fi.some(f=>f.key==='backPressure'));
 const shock=migrateFannoInputs({...base,lambda:.15,fannoCondition:fannoConditions[4]}),f=calculate('fanno',shock),i=calculate('fanno',{...shock,fannoUnknown:'Friction parameter',backPressure:f.result.backPressure/1000});near(i.result.lambda,.15);
 assert.deepEqual(inputDefinitions('fanno',shock).find(f=>f.key==='fannoUnknown').options,['Back pressure','Reservoir pressure','Friction parameter']);
});
test('Every operating condition reports duct relations and lengths based on the specified geometry or friction factor',()=>{
 const x={ductSection:'Rectangular',ductWidth:.06,ductHeight:.02,frictionConvention:'Darcy',frictionFactor:.02,ductLength:.6,lambda:.1};
 for(const condition of fannoConditions){
  const {result:r}=run({...x,fannoCondition:condition});
  assert.deepEqual(r.fannoRelations.columns,['Inlet','Outlet']);
  assert.deepEqual(r.fannoRelations.rows[0].values,[r.s1.M,r.s2.M]);
  const [required,maximum,remaining]=r.ductLengths.map(row=>row.value);
  const solvedLength=condition===fannoConditions[5];
  near(required,solvedLength?r.lambda*.03/.02:x.ductLength);
  near(maximum,required+remaining);
  near(remaining,fannoRatios(r.s2.M,base.gamma).F*required/r.lambda);
  near(r.geometry.ductLength,required);
  assert.equal(r.referenceTable.columns.at(-1),'Duct outlet');
 }
 const {result:zero}=run({...x,lambda:0,fannoCondition:fannoConditions[1]});
 assert.deepEqual(zero.ductLengths.map(r=>r.label),['Duct length']);
 const plan=fannoPressurePlan({...base,...x});
 const {result:shocked}=run({...x,fannoCondition:fannoConditions[0],backRatio:(plan.limits.nozzleExit+plan.limits.ductExit)/2});
 assert.equal(shocked.shockPart,'duct');
 assert.match(shocked.fannoRelations.note,/outlet branch/);
 near(shocked.ductLengths[2].value,fannoRatios(shocked.s2.M,base.gamma).F*x.ductLength/x.lambda);
 assert.deepEqual(shocked.referenceTable.columns,['Reservoir','Nozzle inlet','Throat','Duct inlet','Duct outlet']);
 assert.ok(!shocked.referenceTable.highlights.some(r=>r.label.includes('Shock position')));
 const {result:idle}=run({...x,fannoCondition:fannoConditions[0],backRatio:1});
 assert.deepEqual(idle.fannoRelations.rows[0].values,[0,0]);
 assert.deepEqual(idle.ductLengths.map(r=>r.label),['Duct length']);
});
test('Former inverse selections migrate once and condition changes reset incompatible unknowns',()=>{
 for(const [mode,condition,unknown]of [[fannoSolves[1],fannoConditions[5],'Reservoir pressure'],[fannoSolves[2],fannoConditions[4],'Friction parameter']]){
  const m=migrateFannoInputs({...base,fannoSystemSolve:mode});assert.equal(m.fannoCondition,condition);assert.equal(m.fannoUnknown,unknown);assert.deepEqual(migrateFannoInputs(m),m);
  const change=migrateFannoInputs({...m,fannoCondition:fannoConditions[0]});assert.equal(change.fannoUnknown,'Shock location / flow regime');assert.equal(change.fannoSystemSolve,fannoSolves[0]);
 }
});

test('Every condition exposes Solve for with only the supported unknowns and secondary nozzle geometry',()=>{
 for(const condition of fannoConditions){
  const x=migrateFannoInputs({...base,fannoCondition:condition}),fields=inputDefinitions('fanno',x),solve=fields.find(f=>f.key==='fannoUnknown');assert.ok(solve,condition);
  assert.deepEqual(solve.options,condition===fannoConditions[0]?['Shock location / flow regime']:condition===fannoConditions[5]?['Back pressure','Reservoir pressure']:['Back pressure','Reservoir pressure','Friction parameter']);
  assert.equal(fields.find(f=>f.key==='nozzleContraction').geometrySetting,true);
  assert.ok(!fields.some(f=>f.key==='nozzleLength'));
  assert.equal(fields.find(f=>f.key==='systemAreaRatio').geometrySetting,undefined);
  if(condition===fannoConditions[0])assert.equal(x.fannoUnknown,'Shock location / flow regime');
 }
});
test('Reservoir pressure and friction inversions recover all four fixed operating conditions',()=>{
 for(const gamma of [1.2,1.4,1.667])for(const condition of fannoConditions.slice(1,5)){
  const x=migrateFannoInputs({...base,gamma,lambda:.05,fannoCondition:condition}),f=calculate('fanno',x),pb=f.result.backPressure/1000;
  const p=calculate('fanno',{...x,fannoUnknown:'Reservoir pressure',backPressure:pb,reservoirP0:123});near(p.result.supplyPressure,f.result.supplyPressure);near(p.result.s2.M,f.result.s2.M);
  const l=calculate('fanno',{...x,fannoUnknown:'Friction parameter',backPressure:pb,lambda:9,frictionInput:'Length and friction factor',hydraulicDiameter:.03,frictionFactor:.001});near(l.result.lambda,.05);near(l.result.backPressure,f.result.backPressure);assert.ok(l.checks.mass<1e-7);
  const pf=inputDefinitions('fanno',{...x,fannoUnknown:'Reservoir pressure'});assert.ok(!pf.some(f=>f.key==='reservoirP0'));assert.ok(pf.some(f=>f.key==='lambda'));assert.ok(pf.some(f=>f.key==='backPressure'));
  const lf=inputDefinitions('fanno',{...x,fannoUnknown:'Friction parameter'});assert.ok(!lf.some(f=>['lambda','frictionInput','ductLength'].includes(f.key)));assert.ok(lf.some(f=>f.key==='reservoirP0'));
  assert.ok(lf.some(f=>f.key==='frictionFactor'));
  assert.ok(l.result.referenceTable.highlights.some(r=>r.label==='Friction length'));
  assert.throws(()=>calculate('fanno',{...x,fannoUnknown:'Friction parameter',backPressure:600}),/must lie between/);
 }
});
test('Nozzle drawing length and inlet area do not alter duct states or pressure thresholds',()=>{
 for(const condition of fannoConditions){
  const x=migrateFannoInputs({...base,fannoCondition:condition,backRatio:.6}),a=calculate('fanno',x),b=calculate('fanno',{...x,nozzleLength:3,nozzleContraction:8});
  for(const key of ['M','p','T','p0','T0','u','rho']){near(a.result.s1[key],b.result.s1[key]);near(a.result.s2[key],b.result.s2[key]);}
  near(a.result.backPressure,b.result.backPressure);near(a.result.lambda,b.result.lambda);near(a.result.massFlow,b.result.massFlow);
  for(const key of Object.keys(a.result.thresholds))if(a.result.thresholds[key]!==null)near(a.result.thresholds[key],b.result.thresholds[key]);
  if(a.result.shockPart==='nozzle')assert.ok(Math.abs(a.result.shockX-b.result.shockX)>.1);
 }
});

test('The usual pressure demo stops at the duct-exit shock and sonic-throat bounds',()=>{
 const plan=fannoPressurePlan(base);near(plan.min,plan.limits.ductExit);near(plan.max,plan.limits.throat);
 assert.ok(plan.min>plan.limits.noShock);assert.ok(plan.max<1);assert.ok(!plan.milestones.some(m=>/No flow|matched supersonic/.test(m.label)));
 for(let i=0;i<=40;i++){const backRatio=plan.min+(plan.max-plan.min)*i/40,d=run({fannoCondition:fannoConditions[0],backRatio});near(d.result.s2.p,d.result.backPressure);assert.equal(d.notice,'');assert.ok(!/external|Unchoked/.test(d.result.regime));}
});
test('Long and degenerate ducts keep only the resolved internal-flow interval',()=>{
 for(const lambda of [.5,1,5,10]){
  const x={...base,lambda},plan=fannoPressurePlan(x);assert.ok(plan.min>0);assert.ok(plan.max<=1);assert.ok(plan.max>=plan.min);
  if(plan.enabled)for(let i=0;i<=12;i++){const backRatio=plan.min+(plan.max-plan.min)*i/12,d=solveFannoSystem({...x,fannoCondition:fannoConditions[0],backRatio});near(d.result.s2.p,d.result.backPressure,1e-6);assert.ok(d.checks.mass<1e-6);}
 }
 const g=base.gamma,lambda=fannoRatios(machFromArea(base.systemAreaRatio,'subsonic',g),g).F,plan=fannoPressurePlan({...base,lambda});assert.equal(plan.enabled,false);assert.match(plan.message,/No finite/);
});
test('Cross-section dimensions determine mass flow and rectangular hydraulic friction',()=>{
 const circular=run({hydraulicDiameter:.04,ductArea:999}),larger=run({hydraulicDiameter:.08,ductArea:1e-9});
 near(larger.result.massFlow,4*circular.result.massFlow);near(larger.result.backPressure,circular.result.backPressure);
 const rectangular=run({ductSection:'Rectangular',ductWidth:.04,ductHeight:.08,ductLength:1,frictionInput:'Length and friction factor',frictionFactor:.002,frictionConvention:'Darcy'});
 near(rectangular.result.lambda,.002/(2*.04*.08/(.04+.08)));assert.ok(rectangular.checks.mass<1e-7);
});

test('Fanno shock states appear separately from station rows and the figure labels only Mach values',()=>{
 const x=migrateFannoInputs({...base,fannoCondition:fannoConditions[4]});
 const d=calculate('fanno',x),r=d.result;
 assert.deepEqual(r.referenceTable.columns,['Reservoir','Nozzle inlet','Throat','Duct inlet','Duct outlet']);
 assert.ok(r.referenceTable.rows.every(row=>row.values.length===r.referenceTable.columns.length));
 assert.equal(d.shockDetails.length,1);
 const [details]=d.shockDetails;
 assert.equal(details.location,'Duct exit');
 const pressure=details.rows.find(row=>row.label==='Static pressure p');
 near(pressure.before,r.shock.before.p/1000);
 near(pressure.after,r.shock.after.p/1000);
 near(pressure.ratio,normalShock(r.shock.before.M,base.gamma).p);
 assert.ok(details.extra.some(row=>row.label==='Shock position in duct'&&row.value===1));
 const {svg}=sceneSVG(d.scene,d.inputs);
 assert.match(svg,/M = 0/);
 assert.match(svg,/M₁ = /);
 assert.match(svg,/M₂ = /);
 assert.doesNotMatch(svg,/[pT][₀₁₂] = |x = | kPa| K<\//);
 assert.equal(calculate('fanno',{...x,fannoCondition:fannoConditions[1]}).shockDetails.length,0);
});

test('Direct friction parameter uses the entered length and ignores the separate coefficient',()=>{
 const x=migrateFannoInputs({...base,fannoCondition:fannoConditions[0],backRatio:.44,lambda:.2,ductLength:1.25});
 const fields=inputDefinitions('fanno',x).map(f=>f.key);
 assert.ok(fields.includes('lambda')&&fields.includes('ductLength'));
 for(const key of ['frictionFactor','frictionConvention'])assert.ok(!fields.includes(key));
 const d=calculate('fanno',x).result;
 const same=calculate('fanno',{...x,frictionFactor:NaN,frictionConvention:'Darcy'}).result;
 near(d.geometry.ductLength,1.25);
 near(d.shockX,same.shockX);
 near(d.s2.M,same.s2.M);
 assert.deepEqual(d.ductLengths,same.ductLengths);
 const dimensional=changeFannoSystemFrictionInput({...x,frictionConvention:'Darcy'},'Length and friction factor');
 near(dimensional.frictionFactor,.008);
 near(calculate('fanno',dimensional).result.shockX,d.shockX);
 near(changeFannoSystemFrictionInput(dimensional,'Dimensionless').lambda,x.lambda);
 const dimensionalFields=inputDefinitions('fanno',dimensional).map(f=>f.key);
 assert.ok(!dimensionalFields.includes('lambda')&&dimensionalFields.includes('frictionFactor')&&dimensionalFields.includes('frictionConvention'));
});

test('Single, staged and heated ducts also keep friction parameter and coefficient inputs separate',()=>{
 for(const id of ['fanno','rayleigh'])for(const [mode,patch,parameter] of [
  ...(id==='fanno'?[['Single duct',{frictionInput:'Dimensionless'},'lambda']]:[]),
  [fannoRayleighMode,{fannoStageData:ductData.friction},'fannoStageValue'],
  [heatedFrictionMode,{heatedFrictionInput:ductFrictionInputs.parameter},'heatedFrictionParameter'],
 ]){
  const fields=inputDefinitions(id,{...defaults(id),ductProblem:mode,...patch}).map(f=>f.key);
  assert.ok(fields.includes(parameter),mode);
  assert.ok(!fields.includes('frictionFactor')&&!fields.includes('frictionConvention'),mode);
 }
});

test('Vacuum back pressure remains zero while the friction-choked duct exit stays at finite pressure',()=>{
 const x=migrateFannoInputs({...base,fannoCondition:fannoConditions[0],systemAreaRatio:2,lambda:.5,backRatio:0});
 assert.equal(inputDefinitions('fanno',x).find(field=>field.key==='backRatio').min,0);
 const d=calculate('fanno',x);
 const plan=fannoPressurePlan(x);
 assert.ok(plan.min>0);
 const atLimit=calculate('fanno',{...x,backRatio:plan.min}).result;
 assert.equal(d.result.backPressure,0);
 near(d.result.s2.p/1000,132.0704469293);
 near(d.result.s2.M,1);
 near(d.result.shockAt,.3115651142);
 near(d.result.shockAt,atLimit.shockAt);
 assert.match(d.result.regime,/friction-choked duct exit/i);
 const higher=calculate('fanno',{...x,backRatio:.36}).result;
 near(higher.s2.p/1000,180);
 near(higher.shockAt,.1469777849);
});
