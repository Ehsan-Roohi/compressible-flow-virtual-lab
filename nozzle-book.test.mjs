import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,runInContext} from 'node:vm';
import {calculate, defaults, inputDefinitions} from './labs.js';
import {plotOptions} from './plot-options.js';
import {createUnitView} from './unit-system.js';
import {nozzleExamples, nozzleModeDefaults, nozzleSolveModes, nozzleDesignTargets, nozzlePressureTargets, nozzleSizingInputs, normalizeNozzleSolveMode} from './nozzle-book.js';
import {nozzleBackPressureInputs, nozzleBackPressureBranches, nozzleFlowRegimes} from './nozzle-back-pressure.js';

function flowCase(overrides = {}) {
  const x = nozzleModeDefaults(defaults('nozzle'), {bookExample:'8-2a'});
  return calculate('nozzle', {...x, p0:101.32, T0:400, backRatio:0.5, ...overrides});
}

function shockPosition(points) {
  const index = points.findIndex(([x, p], i) =>
    i > 0 && x === points[i - 1][0] && p > points[i - 1][1]
  );
  assert.ok(index > 0, 'the pressure curve contains both states at the shock');
  return points[index][0];
}

test('Nozzle plots show the current axial pressure profile without a reference shock case', () => {
  const profile = data => plotOptions(data).find(plot => plot.key === 'nozzle-p');
  const current = flowCase(), higherPressure = flowCase({backRatio:0.6});
  assert.equal(profile(current).chart.series.length, 1);
  assert.equal(profile(higherPressure).chart.series.length, 1);
  const a = profile(current).chart.series[0].points;
  const b = profile(higherPressure).chart.series[0].points;
  assert.ok(shockPosition(b) < shockPosition(a));
  near(a.at(-1)[1], current.result.backPressure / 1000, 1e-8);
  near(b.at(-1)[1], higherPressure.result.backPressure / 1000, 1e-8);
  for (const nozzleView of ['Internal flow', 'Nozzle + external waves', 'External waves']) {
    const options = plotOptions(flowCase({nozzleView, backRatio:.02}));
    assert.ok(!options.some(o => o.key === 'nozzle-book-pressure'));
    assert.equal(options.some(o => o.key === 'nozzle-p'), nozzleView !== 'External waves');
    assert.equal(options.some(o => o.key === 'external-M'), nozzleView !== 'Internal flow');
  }
});

function bookCase(code, overrides={}){
  const x=nozzleModeDefaults(defaults('nozzle'),{bookExample:code});
  return calculate('nozzle',{...x,...overrides});
}
const near=(actual,expected,tolerance)=>assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} differs from ${expected}`);

test('Nozzle station properties and design back-pressure regimes are shown separately from the sidebar',()=>{
  const source=readFileSync(new URL('./app.js',import.meta.url),'utf8');
  const move=value=>source.slice(source.indexOf('function '+value[0]+'('),source.indexOf('function '+value[1]+'('));
  const chart={},results={},relations={nextElementSibling:results},caption={};
  const elements={fieldLabel:{closest:()=>caption},chart:{closest:()=>chart},results,
    flowRelationsPanel:relations,regionTablePanel:{nextElementSibling:chart}};
  caption.after=panel=>{caption.nextElementSibling=panel;panel.nextElementSibling=null;};
  results.before=panel=>{caption.nextElementSibling=null;panel.nextElementSibling=results;};
  const unitView=createUnitView();
  const view=createContext({id:'nozzle',$:key=>elements[key],nozzleSolveModes,unitView,arrangeCollisionOutput(){}});
  runInContext(move(['arrangePropertyPanels','groupedInputFields'])+move(['resultSidebarRows','renderRegionTable']),view);
  view.arrangePropertyPanels();
  assert.equal(caption.nextElementSibling,relations);
  view.id='normal';
  view.arrangePropertyPanels();
  assert.equal(relations.nextElementSibling,results);

  const labels=data=>view.resultSidebarRows(data).map(row=>row.label);
  const design=bookCase('8-3'),flow=flowCase(),converging=bookCase('8-1a');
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

  const {result}=bookCase('8-3',{nozzleDesignMach:1.75,p0:5000});
  const supersonicRow=()=>view.nozzleRegimeTable(result).match(/<tr><th scope="row">Supersonic exit[^<]*<\/th>.*?<\/tr>/)?.[0]?.replace(/<span data-exact-value="[^"]*">|<\/span>/g,'');
  assert.ok(supersonicRow()?.includes('0 &lt; p<sub>b</sub>/p<sub>0</sub> &lt; 0.639775'));
  assert.ok(supersonicRow()?.includes('0 &lt; p<sub>b</sub> &lt; 3198.88'));
  unitView.setSystem('US');
  const upper=Number(unitView.value(result.exitShock*result.p0/1000,'kPa').toPrecision(6));
  assert.ok(supersonicRow()?.includes(`0 &lt; p<sub>b</sub> &lt; ${upper}</td>`));
});

test('Nozzle station table reports the local stagnation pressure and common stagnation temperature',()=>{
  const unshocked=bookCase('8-3').result,shocked=flowCase().result;
  assert.ok(shocked.p02p01<1);
  for (const result of [unshocked,shocked]) {
    const {rows}=result.referenceTable;
    const pressure=rows.find(row=>row.label==='Stagnation pressure (kPa)').values;
    const temperature=rows.find(row=>row.label==='Stagnation temperature (K)').values;
    near(pressure[0],result.p0/1000,1e-8);
    near(pressure[1],result.p0/1000,1e-8);
    near(pressure[2],result.p02p01*result.p0/1000,1e-8);
    assert.deepEqual(temperature,[result.T0,result.T0,result.T0]);
  }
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

test('Example 10–2 switches nozzle regimes without a pressure input',()=>{
  const {inputs,result}=bookCase('10-2',{backRatio:.7});
  assert.equal(inputs.nozzleBackPressureInput,nozzleBackPressureInputs.regime);
  assert.equal(inputs.nozzleFlowRegime,nozzleFlowRegimes.design);
  assert.deepEqual([inputs.areaRatio,inputs.p0,inputs.T0],[2,101.325,288]);
  assert.equal(result.regime,'Ideally expanded');
  near(result.Me,2.19719812,1e-8);
  near(result.backPressure/1000,9.51772533,1e-8);
  const subsonic=bookCase('10-2',{nozzleFlowRegime:nozzleFlowRegimes.onset,backRatio:.7}).result;
  assert.equal(subsonic.regime,'Sonic throat · subsonic exit');
  assert.equal(result.minimumMach,1);
  assert.equal(subsonic.minimumMach,1);
  near(subsonic.Me,.305903834,1e-8);
  near(subsonic.backPressure/1000,94.95799056,1e-8);
  const atExit=bookCase('10-2',{nozzleFlowRegime:nozzleFlowRegimes.exitShock}).result;
  assert.equal(atExit.regime,'Normal shock at exit');
  assert.equal(atExit.shockX,1);
  assert.equal(atExit.backRatio,atExit.exitShock);
  const [before,after]=atExit.points.filter(point=>point.x===1);
  assert.ok(before.M>1&&after.M<1);
  near(after.P,atExit.backPressure,1e-7);
  const internal=bookCase('10-2',{nozzleFlowRegime:nozzleFlowRegimes.internalShock}).result;
  assert.equal(internal.regime,'Internal normal shock');
  assert.ok(internal.shockX>0&&internal.shockX<1);
  assert.equal(internal.backRatio,(internal.exitShock+internal.onset)/2);
  assert.match(internal.referenceTable.note,/midpoint/);
  assert.equal(bookCase('10-2',{areaRatio:3}).result.Me,bookCase('8-2a').result.Me);
  const fields=inputDefinitions('nozzle',inputs);
  assert.deepEqual(fields.find(f=>f.key==='nozzleFlowRegime').options,Object.values(nozzleFlowRegimes));
  assert.ok(!fields.some(f=>['backRatio','nozzleAbsoluteBackPressure'].includes(f.key)));
  const converging=inputDefinitions('nozzle',{...inputs,nozzleType:'Converging'});
  assert.ok(!converging.some(f=>f.key==='nozzleFlowRegime'));
  assert.ok(!converging.find(f=>f.key==='nozzleBackPressureInput').options.includes(nozzleBackPressureInputs.regime));
});

test('a specified shock section in the flow regime menu determines the exit pressure',()=>{
  const inputs={...nozzleModeDefaults(defaults('nozzle'),{bookExample:'10-2'}),areaRatio:3,
    nozzleFlowRegime:nozzleFlowRegimes.knownShock,nozzleShockAreaRatio:2};
  const fields=inputDefinitions('nozzle',inputs);
  assert.ok(fields.find(f=>f.key==='nozzleFlowRegime').options.includes(nozzleFlowRegimes.knownShock));
  assert.equal(fields.find(f=>f.key==='nozzleShockAreaRatio').max,3);
  assert.ok(!fields.some(f=>['backRatio','nozzleAbsoluteBackPressure'].includes(f.key)));
  const run=At=>calculate('nozzle',{...inputs,nozzleShockAreaRatio:At});
  const {result,rows}=run(2);
  assert.equal(result.AsAt,2);
  assert.equal(result.regime,'Internal normal shock');
  near(result.Me,0.32650195,1e-8);
  near(result.exitPressure/result.p0,0.584612585,1e-9);
  assert.ok(rows.some(r=>r.label==='Exit-to-reservoir pressure ratio'&&r.unit==='pₑ/p₀'));
  near(result.exitPressure/result.p0,result.backRatio,1e-10);
  for(const [section,pressure,regime] of [[1,result.onset,nozzleFlowRegimes.onset],
    [3,result.exitShock,nozzleFlowRegimes.exitShock]]){
    const solved=run(section).result;
    assert.equal(solved.backRatio,pressure);
    assert.equal(solved.regime,regime);
  }
  assert.equal(run(1.00001).result.AsAt,1.00001);
  for(const section of [0.99,3.01,NaN])assert.throws(()=>run(section),/specified shock section/);
  const byPressure={...inputs,nozzleBackPressureInput:nozzleBackPressureInputs.ratio,backRatio:result.backRatio};
  assert.ok(!inputDefinitions('nozzle',byPressure).some(f=>f.key==='nozzleShockAreaRatio'));
  near(calculate('nozzle',byPressure).result.AsAt,2,1e-9);
});

test('Chapter 8 presets list the remaining examples and reproduce the converging and choked throat cases',()=>{
  assert.deepEqual(nozzleExamples.map(e=>e.value),['10-1','10-2','8-1a','8-2a','8-2b','8-2c','8-3','5-3','subsonic-exit-pressure','3-4']);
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
});

test('specified subsonic exit pressure gives the throat and exit Mach numbers',()=>{
  const {inputs,result}=bookCase('subsonic-exit-pressure');
  assert.equal(inputs.nozzleSolve,nozzleSolveModes[0]);
  assert.equal(inputs.nozzleBackPressureInput,nozzleBackPressureInputs.ratio);
  assert.equal(result.exitAreaRatio,2);
  assert.equal(result.p0,101325);
  assert.equal(result.regime,'Unchoked · subsonic');
  near(result.exitPressure/result.p0,0.95,1e-10);
  near(result.minimumMach,0.67603052,1e-8);
  near(result.Me,0.27169046,1e-8);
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

test('The converging nozzle defaults to the isentropic example with specified inlet speed',()=>{
  const base=defaults('nozzle');
  const input=nozzleModeDefaults(base,{nozzleType:'Converging'});
  assert.equal(input.bookExample,'3-4');
  assert.deepEqual(input,nozzleModeDefaults(base,{bookExample:'3-4'}));
  assert.deepEqual(input,nozzleModeDefaults(base,{nozzleType:'Converging',outletCondition:'Matched isentropic'}));
  assert.equal(input.nozzleBackPressureInput,nozzleBackPressureInputs.inletMach);
  assert.equal(input.nozzlePressureType,'Static pressure');
  assert.equal(input.nozzleTemperatureType,'Static temperature');
  const {result}=calculate('nozzle',input);
  const inlet=result.points[0];
  near(inlet.area*1e4,50,1e-10);
  near(result.exitArea*1e4,40,1e-10);
  near(inlet.T,300,1e-10);
  near(inlet.P/1000,100,1e-10);
  near(inlet.u,100,1e-8);
  assert.equal(result.choked,false);
  near(result.Me,.371929586987,1e-9);
  near(result.exitPressure/1000,96.278867583,1e-8);
  near(result.exitTemperature,296.76714495,1e-8);
});

test('A converging nozzle can solve from inlet Mach while retaining its back-pressure inputs',()=>{
  const id='nozzle',base={...defaults(id),nozzleType:'Converging',contractionRatio:2,p0:500,T0:400};
  const known={...base,nozzleBackPressureInput:nozzleBackPressureInputs.inletMach};
  const fields=inputDefinitions(id,known);
  const outlet=fields.find(f=>f.key==='outletCondition');
  assert.deepEqual(outlet.options,['Matched isentropic','Specified back pressure']);
  assert.equal(outlet.selection,'Matched isentropic');
  assert.ok(fields.some(f=>f.key==='MIn'));
  assert.ok(!fields.some(f=>['nozzleBackPressureInput','backRatio','nozzleAbsoluteBackPressure'].includes(f.key)));
  const pressure=nozzleModeDefaults(base,{nozzleType:'Converging',outletCondition:'Specified back pressure'});
  assert.equal(pressure.bookExample,'8-1a');
  const pressureFields=inputDefinitions(id,pressure);
  assert.equal(pressureFields.find(f=>f.key==='outletCondition').selection,'Specified back pressure');
  assert.deepEqual(pressureFields.find(f=>f.key==='nozzleBackPressureInput').options,
    [nozzleBackPressureInputs.ratio,nozzleBackPressureInputs.absolute]);
  assert.ok(pressureFields.some(f=>f.key==='backRatio'));
  assert.ok(!pressureFields.some(f=>f.key==='MIn'));
  const legacyPressure={...pressure,outletCondition:'Matched isentropic'};
  assert.equal(inputDefinitions(id,legacyPressure).find(f=>f.key==='outletCondition').selection,'Specified back pressure');
  assert.equal(normalizeNozzleSolveMode(legacyPressure).outletCondition,'Specified back pressure');
  near(calculate(id,legacyPressure).result.backPressure/1000,350,1e-8);
  for(const nozzleType of ['Converging–diverging','Diverging']){
    const other=inputDefinitions(id,{...base,nozzleType,outletCondition:'Specified back pressure'});
    assert.ok(!other.find(f=>f.key==='nozzleBackPressureInput').options.includes(nozzleBackPressureInputs.inletMach));
  }

  const d=calculate(id,{...known,MIn:.25});
  near(d.result.points[0].M,.25,1e-12);
  near(d.result.Me,.589157504664,1e-10);
  near(d.result.backPressure/1000,395.32026823,1e-8);
  near(d.result.backPressure,d.result.exitPressure,1e-8);
  assert.ok(d.result.massResidual<1e-10);
  const fromPressure=calculate(id,{...base,backRatio:d.result.backRatio});
  near(fromPressure.result.points[0].M,.25,1e-12);
  near(fromPressure.result.massFlow,d.result.massFlow,1e-10);
  const inlet=d.result.points[0];
  const fromStatic=calculate(id,{...known,MIn:.25,nozzlePressureType:'Static pressure',p0:inlet.P/1000,
    nozzleTemperatureType:'Static temperature',T0:inlet.T});
  near(fromStatic.result.p0,500000,1e-7);
  near(fromStatic.result.T0,400,1e-10);

  const low=calculate(id,{...known,MIn:1e-10}).result;
  near(low.Me,2e-10,1e-22);
  assert.ok(low.massResidual<1e-10);
  assert.equal(calculate(id,{...known,MIn:0}).result.massFlow,0);

  const MIn=d.result.inletMachLimit;
  near(MIn,.305903834189,1e-12);
  const choked=calculate(id,{...known,MIn,nozzleView:'External waves'});
  assert.equal(choked.result.Me,1);
  assert.equal(choked.result.backPressure,null);
  assert.equal(choked.result.backRatio,null);
  assert.equal(choked.scene.kind,'nozzle');
  assert.match(choked.notice,/Back pressure may be at or below the choking limit/);
  near(choked.rows.find(r=>r.label==='Maximum back pressure for choked flow').value,264.140893859,1e-8);
  assert.ok(!choked.rows.some(r=>r.label==='Back pressure'));
  for(const invalid of [-.1,.4,NaN])assert.throws(()=>calculate(id,{...known,MIn:invalid}),/Mach.*finite|Inlet Mach number must be between/);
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
  const id='nozzle';
  for(const nozzleView of ['Internal flow','Nozzle + external waves','External waves']){
    for(const pressureInput of [
      {nozzleBackPressureInput:nozzleBackPressureInputs.ratio,backRatio:.2},
      {nozzleBackPressureInput:nozzleBackPressureInputs.absolute,nozzleAbsoluteBackPressure:20.264},
    ]){
      const {rows,result}=flowCase({...pressureInput,nozzleView});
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

test('External nozzle summaries reference the inlet stagnation state for pressure, temperature and density',()=>{
  const base={...defaults('nozzle'),nozzleSolve:nozzleSolveModes[2],nozzleDesignMach:2.5,
    nozzlePressureType:'Static pressure',nozzleTemperatureType:'Static temperature',p0:101,T0:300};
  const get=(data,label)=>data.rows.find(row=>row.label===label);
  for (const nozzleView of ['Nozzle + external waves','External waves']) {
    const design=calculate('nozzle',{...base,nozzleView});
    const shock=flowCase({nozzleView,backRatio:0.2});
    assert.equal(design.result.external.status,'matched');
    assert.equal(shock.result.external.status,'shock');
    for (const data of [design,shock]) {
      const {p0,T0,R,external:{outlet}}=data.result;
      const pressure=get(data,'External static pressure ratio');
      const temperature=get(data,'External static temperature ratio');
      const density=get(data,'External density ratio');
      assert.equal(pressure.unit,'p/p₀, inlet');
      assert.equal(temperature.unit,'T/T₀, inlet');
      assert.equal(density.unit,'ρ/ρ₀, inlet');
      near(pressure.value,outlet.p/p0,1e-12);
      near(temperature.value,outlet.T/T0,1e-12);
      near(density.value,pressure.value/temperature.value,1e-12);
      near(get(data,'External density').value,outlet.rho,1e-12);
      assert.equal(createUnitView('US').row(pressure).value,pressure.value);
      assert.equal(createUnitView('US').row(temperature).value,temperature.value);
      assert.equal(createUnitView('US').row(density).value,density.value);
    }
    assert.ok(shock.result.external.outlet.p0<shock.result.p0);
  }
  assert.equal(get(calculate('nozzle',{...base,nozzleView:'Internal flow'}),'External density ratio'),undefined);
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
  for(const [selection,example]of [[{},'8-2a'],[{nozzleType:'Converging'},'3-4'],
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
 const pressureRatio=(1+(gamma-1)*mach**2/2)**(-gamma/(gamma-1));
 const base={...defaults('nozzle'),nozzleSolve:nozzleSolveModes[2],nozzleSizingInput:nozzleSizingInputs[1],
  gamma,R,p0,T0,nozzleTargetMassFlow:target,nozzleDesignMach:mach,
  nozzleDesignAreaRatio:areaRatio,nozzleDesignPressureRatio:pressureRatio};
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
  assert.equal(keys.includes('nozzleDesignPressureRatio'),nozzleDesignTarget===nozzleDesignTargets[2]);
  assert.ok(!keys.includes('areaRatio'));
 }
});

test('pressure-ratio design selects the matched supersonic exit without a known area ratio',()=>{
 const mode={nozzleSolve:nozzleSolveModes[2],nozzleDesignTarget:nozzleDesignTargets[2]};
 const base={...nozzleModeDefaults(defaults('nozzle'),mode),fluid:'Air',gamma:1.4,R:287};
 assert.equal(base.nozzleDesignTarget,mode.nozzleDesignTarget);
 const inputs={...base,p0:500,T0:300,nozzleDesignPressureRatio:2.25**-3.5,
  nozzleDesignAreaRatio:undefined,areaRatio:undefined,nozzleDesignMach:undefined};
 const {result}=calculate('nozzle',inputs);
 near(result.Me,2.5,1e-9);
 near(result.exitAreaRatio,2.63671875,1e-9);
 near(result.exitPressure/result.p0,inputs.nozzleDesignPressureRatio,1e-10);
 assert.equal(result.regime,'Ideally expanded');
 const nearSonic=calculate('nozzle',{...inputs,nozzleDesignPressureRatio:(1+.2*1.0001**2)**-3.5}).result;
 assert.ok(nearSonic.Me>1);
 assert.equal(nearSonic.regime,'Ideally expanded');
 for(const ratio of [0,.62,1,NaN]){
  assert.throws(()=>calculate('nozzle',{...inputs,nozzleDesignPressureRatio:ratio}),/supersonic exit/);
 }
 assert.throws(()=>calculate('nozzle',{...inputs,nozzleDesignPressureRatio:1e-9}),/at most 20/);
});

test('the hydrogen–oxygen rocket example is the default for exit pressure ratio design',()=>{
 const base=defaults('nozzle');
 const x=nozzleModeDefaults(base,{nozzleSolve:nozzleSolveModes[2],nozzleDesignTarget:nozzleDesignTargets[2]});
 assert.equal(x.bookExample,'5-3');
 assert.deepEqual(x,nozzleModeDefaults(base,{bookExample:'5-3'}));
 assert.equal(x.fluid,'Custom gas');
 assert.equal(x.gamma,1.22);
 assert.equal(x.T0,3517);
 assert.equal(x.nozzleDesignPressureRatio,0.01174/25);
 const fields=inputDefinitions('nozzle',x);
 assert.ok(fields.find(f=>f.key==='T0').max>=x.T0);
 assert.ok(fields.some(f=>f.key==='minAreaCm2')&&!fields.some(f=>f.key==='areaRatio'||f.key==='nozzleDesignAreaRatio'));
 const {result}=calculate('nozzle',x);
 near(result.Me,5.20727,1e-5);
 near(result.exitPressure/101325,0.01174,1e-8);
 near(result.massFlow,488.9655,1e-3);
 near(result.exitArea,48.4124,1e-4);
 near(result.referenceTable.rows.find(r=>r.label==='Flow speed (m/s)').values.at(-1),3896.2183,1e-3);
});

test('supply pressure inverts the forward flow on unchoked and choked branches',()=>{
 const settings={nozzleSolve:nozzleSolveModes[1],nozzlePressureTarget:nozzlePressureTargets.massFlow};
 const base={...nozzleModeDefaults(defaults('nozzle'),settings),
  p0:600,T0:360,minAreaCm2:3,areaRatio:3};
 assert.equal(base.nozzleSolve,settings.nozzleSolve);
 assert.equal(base.nozzlePressureTarget,settings.nozzlePressureTarget);
 const fields=inputDefinitions('nozzle',base);
 assert.equal(fields.find(f=>f.key==='nozzleSolve').options.length,3);
 assert.ok(fields.find(f=>f.key==='nozzlePressureTarget').options.includes(settings.nozzlePressureTarget));
 const keys=fields.map(f=>f.key);
 for(const key of ['minAreaCm2','areaRatio','nozzleTargetMassFlow','nozzleAbsoluteBackPressure','T0'])assert.ok(keys.includes(key));
 for(const key of ['p0','backRatio','nozzleExitPressure','nozzleTemperatureType','nozzlePressureType'])assert.ok(!keys.includes(key));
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
 const id='nozzle',inputs={...defaults(id),nozzleSolve:nozzleSolveModes[1],nozzlePressureTarget:nozzlePressureTargets.massFlow,
  minAreaCm2:500,areaRatio:6.79,T0:333.15,nozzleAbsoluteBackPressure:13.111};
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

test('Old mass-flow supply cases map to the shared reservoir-pressure mode',()=>{
 const legacy={...defaults('nozzle'),nozzleSolve:'Supply pressure for target mass flow',
  nozzlePressureTarget:nozzlePressureTargets.onset,nozzleAbsoluteBackPressure:13.111,nozzleTargetMassFlow:110.72,
  minAreaCm2:500,areaRatio:6.789620535714286,T0:333.15};
 const migrated=normalizeNozzleSolveMode(legacy);
 assert.deepEqual(migrated,{...legacy,nozzleSolve:nozzleSolveModes[1],nozzlePressureTarget:nozzlePressureTargets.massFlow});
 assert.equal(nozzleModeDefaults(defaults('nozzle'),legacy).nozzlePressureTarget,nozzlePressureTargets.massFlow);
 assert.deepEqual(calculate('nozzle',legacy),calculate('nozzle',migrated));
 near(calculate('nozzle',legacy).result.p0/1000,1000,.05);
});
