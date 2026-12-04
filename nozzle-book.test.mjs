import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {calculate, defaults, inputDefinitions} from './labs.js';
import {plotOptions} from './plot-options.js';
import {chartSVG} from './graphics.js';
import {createUnitView} from './unit-system.js';
import {nozzleBookInputs, nozzleBookPlotKey, nozzleExamples, nozzleModeDefaults, nozzleSolveModes, nozzleDesignTargets, nozzlePressureTargets, nozzleSizingInputs} from './nozzle-book.js';
import {nozzleBackPressureInputs, nozzleBackPressureBranches} from './nozzle-back-pressure.js';

function plots(overrides = {}) {
  return plotOptions(calculate('nozzle', {...defaults('nozzle'), ...nozzleBookInputs, ...overrides}));
}

function shockPosition(points) {
  const index = points.findIndex(([x, p], i) =>
    i > 0 && x === points[i - 1][0] && p > points[i - 1][1]
  );
  assert.ok(index > 0, 'the pressure curve contains both states at the shock');
  return points[index][0];
}

test('example 8–4 matches its fixed pressure profile and draws coincident curves once', () => {
  const [comparison] = plots();
  assert.equal(comparison.key, nozzleBookPlotKey);
  assert.equal(comparison.chart.series.length, 1);
  const [book] = comparison.chart.series;
  assert.ok(Math.abs(book.points.at(-1)[1] - 0.5) < 1e-9);
  assert.ok(shockPosition(book.points) < 1);
  const view = chartSVG(comparison.chart);
  assert.equal(view.axis.ymin, 0);
  assert.equal(view.axis.ymax, 1);
  assert.match(comparison.note, /coincide/);
});

test('raising back pressure moves the current shock upstream while the example stays fixed', () => {
  const reference = plots()[0].chart.series[0].points;
  const [live, book] = plots({backRatio: 0.6})[0].chart.series;
  assert.deepEqual(book.points, reference);
  assert.ok(shockPosition(live.points) < shockPosition(book.points));
  assert.ok(Math.abs(live.points.at(-1)[1] - 0.6) < 1e-9);
  const changedGas = plots({fluid: 'Helium (He)', gamma: 1.667, R: 2077, areaRatio: 2, p0: 220})[0];
  assert.deepEqual(changedGas.chart.series[1].points, reference);
});

test('the axial comparison stays available during combined-view playback, apart from external-only and other geometries', () => {
  const combined = plots({nozzleView: 'Nozzle + external waves', backRatio: 0.02});
  assert.equal(combined[0].key, nozzleBookPlotKey);
  assert.equal(combined[0].chart.series[0].points.at(-1)[0], 1);
  assert.ok(combined.some(o => o.key === 'external-M'));
  for (const overrides of [{nozzleView: 'External waves'}, {nozzleType: 'Converging'}, {nozzleType: 'Diverging'}]) {
    assert.ok(!plots(overrides).some(o => o.key === nozzleBookPlotKey));
  }
});

function bookCase(code, overrides={}){
  const x=nozzleModeDefaults(defaults('nozzle'),{bookExample:code});
  return calculate('nozzle',{...x,...overrides});
}
const near=(actual,expected,tolerance)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected}`);

test('Nozzle station properties sit below the visualization and replace repeated sidebar rows',()=>{
  const source=readFileSync(new URL('./app.js',import.meta.url),'utf8');
  const move=value=>source.slice(source.indexOf('function '+value[0]+'('),source.indexOf('function '+value[1]+'('));
  const chart={},results={},relations={nextElementSibling:results},caption={};
  const elements={fieldLabel:{closest:()=>caption},chart:{closest:()=>chart},results,
    flowRelationsPanel:relations,regionTablePanel:{nextElementSibling:chart}};
  caption.after=panel=>{caption.nextElementSibling=panel;panel.nextElementSibling=null;};
  results.before=panel=>{caption.nextElementSibling=null;panel.nextElementSibling=results;};
  const view=createContext({id:'nozzle',$:key=>elements[key],nozzleSolveModes,arrangeCollisionOutput(){}});
  runInContext(move(['arrangePropertyPanels','groupedInputFields'])+move(['resultSidebarRows','nozzleRegimeTable']),view);
  view.arrangePropertyPanels();
  assert.equal(caption.nextElementSibling,relations);
  view.id='normal';
  view.arrangePropertyPanels();
  assert.equal(relations.nextElementSibling,results);

  const labels=data=>view.resultSidebarRows(data).map(row=>row.label);
  const design=bookCase('8-3'),flow=bookCase('8-4'),converging=bookCase('8-1a');
  for(const data of [design,flow,converging]){
    const sidebar=labels(data);
    for(const label of ['Exit Mach','Exit static pressure','Exit temperature','Throat Mach','Inlet Mach'])
      assert.ok(!sidebar.includes(label),label);
    assert.ok(sidebar.includes('Mass flow rate'));
    assert.ok(data.rows.some(row=>row.label==='Exit static pressure'));
  }
  assert.ok(labels(flow).includes('Back pressure'));
  assert.ok(labels(flow).includes('Shock-at-exit threshold'));
  assert.ok(labels(design).includes('Exit area'));
  for(const label of ['Design pressure ratio','Back pressure for perfect expansion','Back pressure at onset of choking'])
    assert.ok(!labels(design).includes(label),label);
});

test('The area-ratio example computes the supersonic exit state from the textbook inputs',()=>{
  const {inputs,result}=bookCase('10-1');
  assert.equal(inputs.nozzleSolve,nozzleSolveModes[2]);
  assert.equal(inputs.nozzleDesignTarget,nozzleDesignTargets[1]);
  assert.equal(inputs.nozzleDesignAreaRatio,10.25);
  assert.equal(inputs.p0,506.625);
  near(inputs.T0*1.8,600,1e-10);
  assert.equal(result.regime,'Ideally expanded');
  assert.equal(result.minimumMach,1);
  near(result.Me,3.95004,1e-5);
  near(result.exitPressure/101325,.03521,1e-5);
  near(result.exitTemperature*1.8,145.611,1e-3);
  const keys=inputDefinitions('nozzle',inputs).map(field=>field.key);
  assert.ok(keys.includes('nozzleDesignAreaRatio'));
  assert.ok(!keys.includes('nozzleDesignMach'));
});

test('Chapter 8 presets reproduce the converging, choked throat and internal-shock examples',()=>{
  assert.deepEqual(nozzleExamples.map(e=>e.value),['10-1','8-1a','8-2a','8-2b','8-2c','8-3','8-4']);
  const a=bookCase('8-1a').result,choked=bookCase('8-1b'),b=choked.result;
  assert.equal(choked.inputs.bookExample,'8-1a');
  assert.equal(b.backRatio,0.4);
  near(a.Me,.7324,.0001);near(a.exitPressure/1000,350,1e-6);
  assert.equal(b.Me,1);near(b.exitPressure/1000,264.14,.01);
  for(const r of [a,b]){
    assert.deepEqual(r.referenceTable.columns,['Inlet','Throat','Exit']);
    for(const {values} of r.referenceTable.rows)assert.equal(values[1],values[2]);
  }
  for(const [code,Me,pe,Te] of [['8-2a',2.63742,57.5152,209.06],['8-2b',.19745,1183.389,496.13]]){
    const {result}=bookCase(code);
    assert.equal(result.minimumMach,1);
    near(result.Me,Me,.00001);near(result.exitPressure/1000,pe,.01);near(result.exitTemperature,Te,.1);
    assert.deepEqual(result.referenceTable.columns,['Inlet','Throat','Exit']);
    assert.equal(result.referenceTable.rows[0].values[0],result.points[0].M);
    assert.equal(result.referenceTable.rows[0].values[1],1);
    near(result.referenceTable.rows[1].values[1],642.391,.002);
    near(result.referenceTable.rows[2].values[1],416.667,.001);
  }
  const shock=bookCase('8-4');
  near(shock.result.AsAt,2.33973,.00001);near(shock.result.Me,.38034,.00001);
  assert.ok(shock.shockDetails.length);
});

test('The chapter inverse cases recalculate from changed known data and expose their solved outputs',()=>{
  const inverse=bookCase('8-2c'),modified=bookCase('8-2c',{nozzleExitPressure:54});
  near(inverse.result.p0/1000,48.727,.002);near(modified.result.exitPressure/1000,54,1e-7);
  near(modified.result.p0/inverse.result.p0,54/47.42,1e-8);
  assert.ok(inverse.rows.some(r=>r.label==='Required reservoir stagnation pressure'));
  const design=bookCase('8-3');
  near(design.result.exitArea,.339481,1e-6);near(design.result.massFlow,110.721,.001);
  near(design.result.exitShock*design.result.p0/1000,185.192,.001);
  near(design.result.onset*design.result.p0/1000,994.887,.001);
  near(design.result.design*design.result.p0/1000,13.1109,.001);
  near(bookCase('8-3',{nozzleDesignMach:3}).result.Me,3,1e-8);
  for(const [code,key,hidden]of [['8-2c','nozzleExitPressure','p0'],['8-3','nozzleDesignMach','areaRatio']]){
    const x=nozzleModeDefaults(defaults('nozzle'),{bookExample:code});
    const fields=inputDefinitions('nozzle',x).map(f=>f.key);
    assert.ok(fields.includes(key));
    assert.ok(!fields.includes(hidden));
    assert.ok(!fields.includes('backRatio'));
  }
});

test('Required reservoir pressure matches the selected regime at the specified back pressure',()=>{
  const cases=[
    ['onset','Sonic throat · subsonic exit',48.726764165],
    ['exitShock','Normal shock at exit',126.130621567],
    ['design','Ideally expanded',1002.564728806],
  ];
  for(const [key,regime,pressure] of cases){
    const target=nozzlePressureTargets[key];
    const {result,inputs}=bookCase('8-2c',{nozzlePressureTarget:target});
    assert.equal(result.regime,regime);
    assert.equal(result.backRatio,result[key]);
    near(result.p0/1000,pressure,1e-8);
    near(result.exitPressure/1000,47.42,1e-8);
    assert.equal(result.minimumMach,1);
    assert.equal(inputs.nozzlePressureTarget,target);
    assert.match(result.referenceTable.note,new RegExp(target));
    if(key==='exitShock'){
      const [before,after]=result.points.filter(point=>point.x===1);
      near(before.P/1000,5.965813381,1e-8);
      near(after.P/1000,47.42,1e-8);
      assert.ok(before.M>1&&after.M<1);
    }
  }
  const input=inputDefinitions('nozzle',nozzleModeDefaults(defaults('nozzle'),{bookExample:'8-2c'}));
  assert.equal(input.find(f=>f.key==='nozzleExitPressure').label,'Back pressure');
  assert.deepEqual(input.find(f=>f.key==='nozzlePressureTarget').options,Object.values(nozzlePressureTargets));
  assert.ok(!inputDefinitions('nozzle',defaults('nozzle')).some(f=>f.key==='nozzlePressureTarget'));
});

test('Absolute back pressure reproduces ratio input and reports the actual solved pressures',()=>{
  const id='nozzle',base={...defaults(id),p0:100,areaRatio:3,nozzleSolve:nozzleSolveModes[0]};
  for(const variant of [
    {nozzlePressureType:'Stagnation pressure',backRatio:.2},
    {nozzlePressureType:'Static pressure',backRatio:.5},
    {nozzleType:'Converging',contractionRatio:2.2,nozzlePressureType:'Static pressure',backRatio:.88},
    {nozzleType:'Diverging',outletCondition:'Specified back pressure',MIn:2,nozzlePressureType:'Static pressure',backRatio:.07},
  ]){
    const inputs={...base,...variant};
    const forward=calculate(id,inputs);
    const absolute={...inputs,nozzleBackPressureInput:nozzleBackPressureInputs.absolute,
      nozzleAbsoluteBackPressure:forward.result.backPressure/1000};
    const data=calculate(id,absolute);
    near(data.result.backRatio,forward.result.backRatio,1e-9);
    near(data.result.p0,forward.result.p0,1e-6);
    near(data.result.backPressure,forward.result.backPressure,1e-6);
    assert.equal(data.result.regime,forward.result.regime);
    const pressureLabel=variant.nozzleType==='Diverging'?'Inlet stagnation pressure':'Reservoir stagnation pressure';
    near(data.rows.find(r=>r.label===pressureLabel).value,data.result.p0/1000,1e-9);
    near(data.rows.find(r=>r.label==='Back pressure').value,absolute.nozzleAbsoluteBackPressure,1e-9);
    const fields=inputDefinitions(id,absolute);
    assert.ok(fields.some(f=>f.key==='nozzleAbsoluteBackPressure'));
    assert.ok(!fields.some(f=>f.key==='backRatio'));
  }
  const outside=calculate(id,{...base,nozzleBackPressureInput:nozzleBackPressureInputs.absolute,nozzleAbsoluteBackPressure:20});
  assert.ok(Math.abs(outside.result.exitPressure-outside.result.backPressure)>1000);
});

test('External nozzle summaries keep exit static pressure next to the specified back pressure',()=>{
  const id='nozzle',base=nozzleModeDefaults(defaults(id),{bookExample:'8-4'});
  for(const nozzleView of ['Internal flow','Nozzle + external waves','External waves']){
    for(const pressureInput of [
      {nozzleBackPressureInput:nozzleBackPressureInputs.ratio,backRatio:.2},
      {nozzleBackPressureInput:nozzleBackPressureInputs.absolute,nozzleAbsoluteBackPressure:20.264},
    ]){
      const {rows,result}=calculate(id,{...base,...pressureInput,nozzleView});
      const back=rows.findIndex(r=>r.label==='Back pressure');
      assert.ok(back>=0);
      const [pb,pe]=rows.slice(back,back+2);
      assert.equal(pe.label,'Exit static pressure');
      assert.equal(pe.unit,'kPa');
      near(pb.value,20.264,1e-10);
      near(pe.value,4.792303442,1e-8);
      near(pe.value,result.referenceTable.rows.find(r=>r.label==='Static pressure (kPa)').values.at(-1),1e-10);
      if(result.external){
        assert.equal(result.external.status,'shock');
        near(rows.find(r=>r.label==='External static pressure').value,pb.value,1e-10);
      }
    }
  }
});

test('Static inlet with absolute back pressure retains both branches when both exist',()=>{
  const id='nozzle',base={...defaults(id),nozzleSolve:nozzleSolveModes[0],nozzlePressureType:'Static pressure',p0:100,areaRatio:3,
    nozzleBackPressureInput:nozzleBackPressureInputs.absolute,nozzleAbsoluteBackPressure:100.89412814271122};
  const {choked,unchoked}=nozzleBackPressureBranches;
  const a=calculate(id,{...base,nozzleBackPressureBranch:choked});
  const b=calculate(id,{...base,nozzleBackPressureBranch:unchoked});
  assert.ok(a.inputs.nozzleBackPressureAmbiguous&&b.inputs.nozzleBackPressureAmbiguous);
  assert.equal(a.result.regime,'Internal normal shock');
  assert.equal(b.result.regime,'Unchoked · subsonic');
  near(a.result.p0/1000,105.401810486,1e-8);
  near(b.result.p0/1000,101.913260750,1e-8);
  for(const {result} of [a,b]){
    near(result.points[0].P/1000,100,1e-8);
    near(result.backPressure/1000,base.nozzleAbsoluteBackPressure,1e-8);
  }
  assert.throws(()=>calculate(id,{...base,nozzleAbsoluteBackPressure:110}),/admit no forward flow/);
  assert.throws(()=>calculate(id,{...base,areaRatio:2.2,nozzleAbsoluteBackPressure:100}),/admit a range of flow rates/);
  const narrow={...base,areaRatio:1.02,gamma:1.1,nozzleBackPressureInput:nozzleBackPressureInputs.ratio};
  const limits=calculate(id,narrow).result;
  for(const [limit,regime] of [['onset','Sonic throat · subsonic exit'],['exitShock','Normal shock at exit']]){
    const {result}=calculate(id,{...narrow,backRatio:limits[limit]});
    const solved=calculate(id,{...narrow,nozzleBackPressureInput:nozzleBackPressureInputs.absolute,
      nozzleAbsoluteBackPressure:result.backPressure/1000});
    assert.equal(solved.result.regime,regime);
    assert.equal(solved.result.backRatio,limits[limit]);
    assert.equal(solved.result.minimumMach,1);
  }
});

test('Nozzle modes select the corresponding chapter defaults',()=>{
  const base=defaults('nozzle');
  for(const [selection,example]of [[{},'8-4'],[{nozzleType:'Converging'},'8-1a'],
    [{nozzleSolve:nozzleSolveModes[1]},'8-2c'],[{nozzleSolve:nozzleSolveModes[2]},'8-3']]){
    assert.equal(nozzleModeDefaults(base,selection).bookExample,example);
  }
  for(const [selection,expectedMach]of [[{sonicBranch:'supersonic'},2.63742],
    [{sonicBranch:'subsonic'},.19745],[{outletCondition:'Specified back pressure'},.38034]]){
    const x=nozzleModeDefaults(base,{nozzleType:'Diverging',...selection});
    assert.equal(x.MIn,1);
    const {result}=calculate('nozzle',x);
    near(result.Me,expectedMach,.00001);
    for(const {values} of result.referenceTable.rows)assert.equal(values[0],values[1]);
  }
});


test('design sizing recovers throat and exit areas from mass flow and each exit target',()=>{
 const gamma=1.4,R=287,p0=500,T0=300,target=.5,mach=2.4;
 const throatArea=target/(p0*1000*Math.sqrt(gamma/(R*T0))*
  (2/(gamma+1))**((gamma+1)/(2*(gamma-1))));
 const areaRatio=((2+(gamma-1)*mach**2)/(gamma+1))**((gamma+1)/(2*(gamma-1)))/mach;
 const backPressure=p0*(1+(gamma-1)*mach**2/2)**(-gamma/(gamma-1));
 const base={...defaults('nozzle'),nozzleSolve:nozzleSolveModes[2],nozzleSizingInput:nozzleSizingInputs[1],
  gamma,R,p0,T0,nozzleTargetMassFlow:target,nozzleDesignMach:mach,nozzleDesignAreaRatio:areaRatio,nozzleDesignBackPressure:backPressure};
 for(const nozzleDesignTarget of nozzleDesignTargets){
  const inputs={...base,nozzleDesignTarget};
  const {result,rows}=calculate('nozzle',inputs);
  near(result.minArea,throatArea,1e-12);
  near(result.exitArea,throatArea*areaRatio,1e-12);
  near(result.Me,mach,1e-9);
  near(result.massFlow,target,1e-10);
  near(result.exitPressure,result.backRatio*result.p0,1e-7);
  assert.ok(rows.some(r=>r.label==='Throat area'));
  const keys=inputDefinitions('nozzle',inputs).map(f=>f.key);
  assert.ok(keys.includes('nozzleTargetMassFlow')&&!keys.includes('minAreaCm2'));
  assert.ok(!keys.includes('nozzlePressureType')&&!keys.includes('nozzleTemperatureType'));
  assert.equal(keys.includes('nozzleDesignAreaRatio'),nozzleDesignTarget===nozzleDesignTargets[1]);
  assert.equal(keys.includes('nozzleDesignMach'),nozzleDesignTarget===nozzleDesignTargets[0]);
  assert.equal(keys.includes('nozzleDesignBackPressure'),nozzleDesignTarget===nozzleDesignTargets[2]);
 }
});

test('back pressure designs a fully expanded nozzle with the specified throat area and stagnation pressure',()=>{
 const base=defaults('nozzle');
 const settings={nozzleSolve:nozzleSolveModes[2],nozzleDesignTarget:nozzleDesignTargets[2]};
 const template=nozzleModeDefaults(base,settings);
 assert.equal(template.nozzleDesignTarget,settings.nozzleDesignTarget);
 const inputs={...template,nozzleDesignBackPressure:13.110919994476024};
 const {result}=calculate('nozzle',inputs);
 assert.equal(result.regime,'Ideally expanded');
 near(result.Me,3.5,1e-10);
 near(result.exitAreaRatio,6.789620535714286,1e-10);
 near(result.exitPressure/1000,inputs.nozzleDesignBackPressure,1e-10);
 const keys=inputDefinitions('nozzle',inputs).map(field=>field.key);
 assert.ok(keys.includes('p0')&&keys.includes('minAreaCm2')&&!keys.includes('nozzlePressureType'));
 assert.throws(()=>calculate('nozzle',{...inputs,nozzleDesignBackPressure:0}),/Design back pressure/);
 assert.throws(()=>calculate('nozzle',{...inputs,nozzleDesignBackPressure:.6*inputs.p0}),/sonic pressure ratio/);
 assert.throws(()=>calculate('nozzle',{...inputs,nozzleDesignBackPressure:1e-9}),/at most 20/);
});

test('supply pressure inverts the forward flow on unchoked and choked branches',()=>{
 const base={...nozzleModeDefaults(defaults('nozzle'),{nozzleSolve:nozzleSolveModes[3]}),
  p0:600,T0:360,minAreaCm2:3,areaRatio:3};
 assert.equal(base.nozzleSolve,nozzleSolveModes[3]);
 const keys=inputDefinitions('nozzle',base).map(f=>f.key);
 for(const key of ['minAreaCm2','areaRatio','nozzleTargetMassFlow','nozzleAbsoluteBackPressure','T0'])assert.ok(keys.includes(key));
 for(const key of ['p0','backRatio','nozzleTemperatureType','nozzlePressureType'])assert.ok(!keys.includes(key));
 const forward={...base,nozzleSolve:nozzleSolveModes[0]};
 const onset=calculate('nozzle',forward).result.onset;
 for(const backRatio of [.999,.99,onset,.65,.1]){
  const known=calculate('nozzle',{...forward,backRatio}).result;
  const recovered=calculate('nozzle',{...base,nozzleTargetMassFlow:known.massFlow,
   nozzleAbsoluteBackPressure:base.p0*backRatio});
  near(recovered.result.p0,base.p0*1000,1e-4);
  near(recovered.result.massFlow,known.massFlow,1e-8);
  near(recovered.result.backRatio,backRatio,1e-10);
  assert.ok(recovered.rows.some(row=>row.label==='Required reservoir stagnation pressure'));
  const difference=recovered.rows.find(row=>row.pressureDifference);
  near(difference.value,base.p0*1000*(1-backRatio),1e-4);
 }
 assert.throws(()=>calculate('nozzle',{...base,nozzleTargetMassFlow:0}),/Target mass flow/);
 assert.throws(()=>calculate('nozzle',{...base,nozzleAbsoluteBackPressure:-5}),/Back pressure/);
});

test('Small target mass flows retain a readable pressure difference in SI and US results',()=>{
 const id='nozzle',inputs={...defaults(id),nozzleSolve:nozzleSolveModes[3],minAreaCm2:500,areaRatio:6.79,T0:333.15,nozzleAbsoluteBackPressure:13.111};
 const us=createUnitView('US');
 for(const [flow,delta] of [[.03,.02847206200996],[.2,1.26543350591626]]){
  const data=calculate(id,{...inputs,nozzleTargetMassFlow:flow});
  const difference=data.rows.find(row=>row.pressureDifference);
  assert.equal(difference.unit,'Pa');
  near(difference.value,delta,1e-11);
  assert.equal(us.row(difference).unit,'psi');
  near(us.row(difference).value,delta/6894.757293168,1e-14);
 }
});
