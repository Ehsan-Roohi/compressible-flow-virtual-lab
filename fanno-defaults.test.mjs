import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults,inputDefinitions} from './labs.js';
import {fannoModeDefaults,fannoModeSelection} from './fanno-defaults.js';
import {fannoConditions,fannoPressurePlan,fannoSolveOptions,fannoSystemMode,fannoUnknowns,migrateFannoInputs} from './fanno-system.js';
import {fannoExample} from './fanno-examples.js';
import {plotOptions} from './plot-options.js';

const base=defaults('fanno');
const preset=selection=>fannoModeDefaults(base,selection);
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<=t,`${a} != ${b}`);
const system=(condition,unknown)=>({ductProblem:fannoSystemMode,fannoCondition:fannoConditions[condition],fannoUnknown:fannoUnknowns[unknown]});

test('Every Fanno mode and solve-for choice has a valid state in both friction conventions',()=>{
 const modes=['Friction length','Outlet Mach','Outlet Mach + friction length'].map(fannoInput=>({fannoInput}));
 for(const fannoCondition of fannoConditions)for(const fannoUnknown of fannoSolveOptions(fannoCondition)){
  modes.push({ductProblem:fannoSystemMode,fannoCondition,fannoUnknown});
 }
 for(const mode of modes){
  const nominal=calculate('fanno',preset(mode)).result;
  for(const frictionInput of ['Dimensionless','Length and friction factor'])for(const frictionConvention of ['Fanning','Darcy']){
   const {result}=calculate('fanno',preset({...mode,frictionInput,frictionConvention}));
   assert.ok(result.s1?.M>0&&result.s2?.M>0,JSON.stringify(mode));
   near(result.s2.M,nominal.s2.M);
   near(result.s2.p,nominal.s2.p,1e-3);
  }
 }
});

test('Fanno defaults reuse book inputs and recover the relevant book results',()=>{
 const first=preset();
 for(const [key,value] of Object.entries(fannoExample(1).inputs))assert.equal(first[key],value,key);
 const second=calculate('fanno',preset({fannoInput:'Outlet Mach + friction length'})).result;
 near(second.s1.M,2.5);near(second.s2.M,1.5);
 const third=calculate('fanno',preset(system(1,1))).result;
 near(third.supplyPressure/1000,4871.6966,.001);
 near(third.backPressure/1000,101.35);
 const fourth=calculate('fanno',preset(system(4,2))).result;
 near(fourth.lambda,.172343);
 [1004.8267,328.6415,260.4449].forEach((pressure,i)=>{
  const {result}=calculate('fanno',preset(system(i+2,0)));
  near(result.backPressure/1000,pressure,.001);
 });
 const sixth=preset(system(0,3)),plan=fannoPressurePlan(migrateFannoInputs(sixth));
 assert.ok(sixth.backRatio>=plan.min&&sixth.backRatio<=plan.max);
 const location=calculate('fanno',sixth).result;
 near(location.backPressure/1000,50.66);
 assert.equal(location.shockPart,'duct');
 for(const unknown of [0,1])near(calculate('fanno',preset(system(5,unknown))).result.s2.M,1);
});

test('Entering the temperature-ratio and matched supersonic exit modes selects their corresponding examples',()=>{
 const single=preset(fannoModeSelection(preset(),'fannoInput','Outlet Mach + temperature ratio'));
 assert.equal(single.bookExample,'5–7');
 for(const [key,value] of Object.entries(fannoExample(7).inputs))assert.equal(single[key],value,key);
 const nozzle=preset(fannoModeSelection(preset(system(4,0)),'fannoCondition',fannoConditions[1]));
 assert.equal(nozzle.bookExample,'5–3');
 for(const [key,value] of Object.entries(fannoExample(3).inputs))assert.equal(nozzle[key],value,key);
 const forward=preset(fannoModeSelection(nozzle,'fannoUnknown','Back pressure'));
 assert.equal(forward.fannoUnknown,'Back pressure');
 assert.equal(forward.bookExample,'');
});

test('Changing Fanno modes discards incompatible inputs and keeps Example 5 across its cases',()=>{
 const previous={...preset(system(2,0)),bookExample:'5–5',lambda:9};
 const next=preset(fannoModeSelection(previous,'fannoCondition',fannoConditions[3]));
 assert.equal(next.lambda,.3);
 assert.equal(next.bookExample,'5–5');
 const result=calculate('fanno',next);
 const options=plotOptions(result);
 assert.deepEqual(options.slice(0,-1).map(({ductSetup,conditions,...plot})=>plot),result.result.plots);
 assert.equal(options.at(-1).key,'duct-temperature-entropy');
 const inverse=preset(fannoModeSelection(next,'fannoUnknown',fannoUnknowns[1]));
 assert.equal(inverse.bookExample,'');
 near(calculate('fanno',inverse).result.supplyPressure/1000,1034.2);
 const single=preset(fannoModeSelection(inverse,'ductProblem','Single duct'));
 assert.equal(single.ductProblem,'Single duct');
 assert.equal(single.M1,.6);
});

test('Inverse pressure and temperature ratios recover the Fanno inlet on both branches and at a sonic outlet',()=>{
 const modes=[
  ['Outlet Mach + temperature ratio','fannoTemperatureRatio','T'],
  ['Outlet Mach + pressure ratio','fannoPressureRatio','p'],
 ];
 for(const [fannoInput,key,property] of modes){
  const start=preset({fannoInput});
  assert.ok(Object.hasOwn(base,key),'Saved ratios must be discoverable when opening the lab.');
  const result=calculate('fanno',start).result;
  near(result.s1.M,property==='T'?.384902585:2.5);
  const fields=inputDefinitions('fanno',start).map(f=>f.key);
  assert.ok(fields.includes('targetMach')&&fields.includes(key));
  assert.ok(!fields.includes('M1')&&!fields.includes('lambda')&&!fields.includes('frictionFactor'));
  for(const [inlet,outlet] of [[.3,.7],[2.5,1.5],[.4,1],[3,1],[.8,.8],[1,1]]){
   const known=calculate('fanno',{...base,fannoInput:'Outlet Mach',M1:inlet,targetMach:outlet}).result;
   const ratio=known.s2[property]/known.s1[property];
   const inverse=calculate('fanno',{...start,targetMach:outlet,[key]:ratio,lambda:999,frictionInput:'Length and friction factor'});
   near(inverse.result.s1.M,inlet);
   near(inverse.result.s2.M,outlet);
   near(inverse.result.s2[property]/inverse.result.s1[property],ratio);
   assert.ok(inverse.inputs.lambda>=0);
  }
  assert.throws(()=>calculate('fanno',{...start,targetMach:.7,[key]:1.1}),/ratio.*incompatible/);
  assert.throws(()=>calculate('fanno',{...start,[key]:0}),/ratio.*positive/);
 }
});
