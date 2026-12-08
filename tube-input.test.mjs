import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults,inputDefinitions} from './labs.js';
import {resolveTubeInputs,tubeModes,tubeShockSpeedMode} from './tube-input.js';
import {plotOptions} from './plot-options.js';
import {sceneSVG} from './graphics.js';
import {finiteTubeMode} from './finite-tube.js';
import {makeCaseLink,readCaseLink,restoreCaseInputs} from './case-link.js';
const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
test('Example 7–1 reproduces independent moving-shock results and resolved plots',()=>{
 const d=calculate('tube',{...defaults('tube'),tubeInput:tubeModes[2],shockRatio:10,p1:100,T1:300,T4:300});
 near(d.result.Ms,2.9519969028245465);near(d.result.shockSpeed,1024.8999951214753);
 near(d.result.u,756.0737668928915);near(d.result.T2/300,2.622950819672131);
 near(d.result.p2p1,10);near(d.result.residual,0);
 assert.ok(d.inputs.p4>1000);assert.equal(d.scene.p4,d.inputs.p4);
 const pressure=plotOptions(d,.001).find(o=>o.key==='tube-profile-p');
 near(pressure.chart.series[0].points[0][1],d.inputs.p4);
 assert.ok(!sceneSVG(d.scene,d.inputs,.001,'pressure').svg.includes('NaN'));
});
test('all input modes give the same solution, including non-air gas',()=>{
 for(const [gamma,R] of [[1.4,287],[1.667,2076.9]]){
  const x={...defaults('tube'),gamma,R,T4:500},d=calculate('tube',x);
  for(const extra of [{tubeInput:tubeModes[1],driverRatio:x.p4/x.p1},{tubeInput:tubeModes[2],shockRatio:d.result.p2p1},
    {tubeInput:tubeModes[3],inducedSpeed:d.result.u},{tubeInput:tubeShockSpeedMode,tubeShockSpeed:d.result.shockSpeed}]){
   const z=calculate('tube',{...x,...extra});near(z.inputs.p4,x.p4,1e-6);near(z.result.u,d.result.u,1e-6);
  }
 }
});
test('conditional pressure fields preserve original input mode',()=>{
 for(const [i,visible,hidden] of [[0,'p4',['shockRatio','driverRatio','inducedSpeed']],[1,'driverRatio',['p4','shockRatio','inducedSpeed']],[2,'shockRatio',['p4','driverRatio','inducedSpeed']],[3,'inducedSpeed',['p4','driverRatio','shockRatio']]]){
  const keys=inputDefinitions('tube',{...defaults('tube'),tubeInput:tubeModes[i]}).map(f=>f.key);
  assert.ok(keys.includes(visible));for(const k of hidden)assert.ok(!keys.includes(k));
 }
 near(calculate('tube',defaults('tube')).result.p2p1,4.738621385708);
});
test('A prescribed laboratory shock speed uses the speed relative to the upstream gas',()=>{
 const x={...defaults('tube'),tubeInput:tubeShockSpeedMode,tubeShockSpeed:600,p1:101.3,T1:293.15,T4:293.15};
 const still=calculate('tube',x).result;
 const moving=calculate('tube',{...x,tubeShockSpeed:700,tubeInitialVelocity:100}).result;
 near(still.shockSpeed,600);near(still.u,336.40601389);
 near(moving.shockSpeed,700);near(moving.u,still.u+100);
 near(moving.p,still.p);near(moving.T2,still.T2);
 const fields=inputDefinitions('tube',x).map(f=>f.key);
 assert.ok(fields.includes('tubeShockSpeed')&&fields.includes('p1'));
 assert.ok(!fields.some(key=>['shockRatio','inducedSpeed','p4'].includes(key)));
 assert.ok(!inputDefinitions('tube',defaults('tube')).some(f=>f.key==='tubeShockSpeed'));
 for(const tubeShockSpeed of [400,100,NaN])assert.throws(
  ()=>resolveTubeInputs({...x,tubeShockSpeed,tubeInitialVelocity:100}),/must exceed the local speed of sound/);
});

test('reject nonphysical ratios and unattainable driver expansion',()=>{
 for(const value of [1,0,NaN,Infinity])for(const [mode,key] of [[tubeModes[1],'driverRatio'],[tubeModes[2],'shockRatio']])
  assert.throws(()=>resolveTubeInputs({...defaults('tube'),tubeInput:mode,[key]:value}),/ratio/);
 assert.throws(()=>resolveTubeInputs({...defaults('tube'),tubeInput:tubeModes[2],shockRatio:1000,T4:100}),/Increase the driver temperature/);
});

test('Example 7–2: given induced speed, reference choices and exact Celsius conversion',()=>{
 const x={...defaults('tube'),tubeInput:tubeModes[3],inducedSpeed:150,p1:100,T1:298,T4:298};
 const d=calculate('tube',x);
 near(d.result.shockSpeed,447.5421653455715);near(d.result.u,150);near(d.result.Ms,1.2933642742484381);
 near(calculate('tube',{...x,T1:298.15}).result.shockSpeed,447.6264391792084);
 const z=calculate('tube',{...x,p1:50,T4:500});near(z.result.shockSpeed,d.result.shockSpeed);near(z.result.u,d.result.u);
 for(const value of [0,-150,NaN,Infinity])assert.throws(()=>resolveTubeInputs({...x,inducedSpeed:value}),/Induced gas speed/);
 assert.throws(()=>resolveTubeInputs({...x,inducedSpeed:10000}),/Increase the driver temperature/);
});

test('Example 7–7 translates wave trajectories and reports laboratory velocities and enthalpy',()=>{
 const x={...defaults('tube'),tubeInput:tubeModes[2],shockRatio:10,p1:100,T1:300,T4:300};
 const still=calculate('tube',x);
 const moving=calculate('tube',{...x,tubeInitialVelocity:-200});
 const r=moving.result;
 near(r.shockSpeed,824.8999951214753);
 near(r.u,556.0737668928915);
 for(const key of ['head','tail','contact'])near(r[key],still.result[key]-200);
 for(const key of ['Ms','T2','T3','p','p2p1'])near(r[key],still.result[key]);
 near(r.relativeShockSpeed,still.result.shockSpeed);
 const h=moving.rows.find(row=>row.label.includes('Δh₀'));
 near(h.value,r.shockSpeed*(r.u-r.initialVelocity)/1000);
 const mach=moving.rows.find(row=>row.label==='Gas Mach behind shock · laboratory');
 near(mach.value,Math.abs(r.u)/Math.sqrt(x.gamma*x.R*r.T2));
 const upstreamMach=d=>d.rows.find(row=>row.label==='Gas Mach behind shock · relative to upstream gas').value;
 near(upstreamMach(moving),Math.abs(r.u-r.initialVelocity)/Math.sqrt(x.gamma*x.R*r.T2));
 near(upstreamMach(moving),upstreamMach(still));
 const plots=plotOptions(moving,.001);
 const velocity=plots.find(o=>o.key==='tube-profile-u').chart.series[0].points;
 near(velocity[0][1],-200);near(velocity.at(-1)[1],-200);
 assert.ok(!sceneSVG(moving.scene,moving.inputs,.001,'pressure').svg.includes('NaN'));
 const inverse=calculate('tube',{...x,tubeInput:tubeModes[3],tubeInitialVelocity:-200,inducedSpeed:r.u});
 near(inverse.result.p2p1,r.p2p1);
 const reversed=calculate('tube',{...x,tubeInput:tubeModes[3],tubeInitialVelocity:-1500,inducedSpeed:-900});
 assert.ok(reversed.result.shockSpeed<0);
 assert.ok(plotOptions(reversed,.001).some(o=>o.key==='tube-profile-p0'));
});

test('Helium driver and air driven chamber agree with an independent pressure-root calculation in all four input modes',()=>{
 const inputs={...defaults('tube'),driverGas:'Helium (He)',p1:5,p4:200,T1:300,T4:300};
 const {result}=calculate('tube',inputs);
 near(result.p,49150.6622094701,1e-6);
 near(result.shockSpeed,1016.3017681262245);
 near(result.T2,778.3106211631479);
 near(result.T3,171.0991611780533);
 for(const given of [
  {tubeInput:tubeModes[1],driverRatio:40},
  {tubeInput:tubeModes[2],shockRatio:49150.6622094701/5000},
  {tubeInput:tubeModes[3],inducedSpeed:748.0793865475684}
 ]){
  const {inputs:resolved,result:other}=calculate('tube',{...inputs,...given});
  near(resolved.p4,200);
  near(other.p,result.p,1e-6);
 }
});

test('Mixed-gas finite view uses gas-specific initial states and stops at first wall arrival',()=>{
 const inputs={...defaults('tube'),tubeDomain:finiteTubeMode,tubeLeftBoundary:'Open end',driverGas:'Helium (He)',T1:300,T4:300};
 const d=calculate('tube',inputs),r=d.result;
 assert.ok(r.analyticalPreview);
 near(r.end,inputs.finiteDriverLength/1019.1455686014633);
 near(r.frames[0].density[0],200000/(2076.9*300));
 near(r.frames[0].density.at(-1),5000/(287*300));
 near(r.reflected.p,241066.1758393373,1e-5);
 const profiles=plotOptions(d,r.end/2);
 const sound=profiles.find(o=>o.key==='tube-profile-a').chart.series[0].points;
 near(sound[0][1],1019.1455686014633);
 near(sound.at(-1)[1],Math.sqrt(1.4*287*300));
 assert.ok(r.chart.series.every(s=>s.name!=='Reflected shock'));
 const open=calculate('tube',{...inputs,tubeRightBoundary:'Open end'});
 assert.equal(open.result.reflected,null);
 near(open.result.end,r.end);
});

test('Custom driver properties are editable, shareable and used by the acoustic comparison',()=>{
 const base=defaults('tube'),inputs={...base,driverGas:'Custom gas',driverGamma:1.55,driverR:500,p4:5.01};
 const fields=inputDefinitions('tube',inputs);
 assert.ok(fields.some(f=>f.key==='driverGamma'&&!f.readOnly));
 assert.ok(fields.some(f=>f.key==='driverR'&&!f.readOnly));
 const url=new URL(makeCaseLink('https://example.test/','tube',inputs,'SI'));
 const data=readCaseLink(new URLSearchParams(url.hash.split('?')[1]).get('case'));
 const restored=restoreCaseInputs(base,data.inputs,fields);
 assert.equal(restored.driverGas,'Custom gas');
 assert.equal(restored.driverR,500);
 const d=calculate('tube',{...restored,tubeSolutionMethod:'Linearized'});
 near(d.result.acoustic.leftSpeed,-Math.sqrt(1.55*500*inputs.T4));
 near(d.result.acoustic.rightSpeed,Math.sqrt(1.4*287*inputs.T1));
 assert.match(d.result.acoustic.note,/impedance/);
});
