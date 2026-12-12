import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate, defaults, inputDefinitions} from './labs.js';
import {calculatorModes, shockCalculatorLabs, obliqueInputs, conicalInputs, conicalMachPlots, conicalAnglePlots,
  calculatorHasMachChoice, changeCalculatorKnownInput, changeCalculatorObliqueGiven, restoreCalculatorPitotInputs} from './appendix-calculator.js';
import {calculatorXAxisOptions,calculatorPlotsOnAxis,calculatorAxisFamily,parameterAxis,obliqueMachAxis,coneAngleAxis,coneFreestreamAxis} from './calculator-plot-axes.js';
import {makeCaseLink,readCaseLink,restoreCaseInputs} from './case-link.js';
import {chartSVG} from './graphics.js';
import {plotOptions} from './plot-options.js';

const run = (calculatorMode, patch={}) => calculate('foundations',{...defaults('foundations'),calculatorMode,...patch});
const near = (actual,expected,tolerance=1e-6) => assert.ok(Math.abs(actual-expected)<=tolerance,`${actual} != ${expected}`);

test('all appendix calculators accept a Mach number, pressure, temperature and editable gamma',()=>{
  for(const mode of Object.values(calculatorModes)){
    const d=run(mode,{p1:137.9,T1:277.78,M:2});
    const fields=inputDefinitions('foundations',d.inputs);
    assert.ok(fields.some(f=>f.key==='calculatorMode'));
    assert.ok(fields.some(f=>f.key==='gamma'&&!f.readOnly));
    for(const key of ['M','p1','T1'])assert.ok(fields.some(f=>f.key===key),mode);
    assert.equal(fields.some(f=>f.key==='calculatorTurn'),mode===calculatorModes.oblique);
    assert.equal(fields.some(f=>f.key==='calculatorConeAngle'),mode===calculatorModes.conical);
    const inlet=d.result.s1??d.result;
    near(inlet.p,137900);
    near(inlet.T,277.78);
    assert.equal(d.scene,null,mode);
    const plots=plotOptions(d);
    assert.ok(plots.length>1,mode);
    assert.equal(new Set(plots.map(p=>p.key)).size,plots.length,mode);
    for(const {chart} of plots){
      const svg=chartSVG(chart).svg;
      assert.match(svg,/<svg/);
      assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
    }
    if(Object.hasOwn(shockCalculatorLabs,mode))assert.ok(shockCalculatorLabs[mode].href);
  }
});

test('the appendix ratios retain the book conventions and derive correct dimensional states',()=>{
  const iso=run(calculatorModes.isentropic);
  near(iso.result.relations.areaRatio,1.6875);
  assert.ok(!iso.rows.some(r=>/F\/F|P×A/.test(r.label)));
  const normal=run(calculatorModes.normal,{M:2,p1:101,T1:300}).result;
  near(normal.s2.M,.57735026919);
  near(normal.s2.p,454500);
  near(normal.s2.T,506.25);
  const normalPlot=plotOptions(run(calculatorModes.normal,{M:2}))[0].chart;
  near(normalPlot.series[0].points.find(([m])=>m===2)[1],4.5);
  for(const mode of [calculatorModes.rayleigh,calculatorModes.fanno]){
    const d=run(mode,{M:.5,p1:101,T1:300});
    near(d.result.sonic.M,1);
    near(d.result.s1.T/d.result.sonic.T,d.result.ratios.T);
    near(d.result.s1.p0/d.result.sonic.p0,d.result.ratios.p0);
    const row=d.rows.find(r=>r.label.includes(mode===calculatorModes.rayleigh?'ρ*/ρ':'ρ/ρ*'));
    near(row.value,mode===calculatorModes.rayleigh?4/9:1.870828693386971);
  }
  const pm=run(calculatorModes.expansion);
  near(pm.result.relations.pmAngle,26.3797608);
  near(pm.result.relations.machAngle,30);
});

const given=(calculatorKnownInput,calculatorKnownValue,calculatorMachBranch='Supersonic')=>
  ({calculatorKnownInput,calculatorKnownValue,calculatorMachBranch});

test('isentropic calculator inverts area on both branches and pressure and temperature ratios uniquely',()=>{
  const mode=calculatorModes.isentropic;
  near(run(mode,given('area',2,'Subsonic')).inputs.M,.30590383419);
  near(run(mode,given('area',2)).inputs.M,2.19719812165);
  near(run(mode,given('area',1)).inputs.M,1);
  for(const [key,value] of [['pressure',1/1.8**3.5],['temperature',1/1.8]]){
    const solved=run(mode,{...given(key,value),p1:400,T1:540,
      inletPressureType:'Stagnation pressure',temperatureInput:'Stagnation temperature'});
    near(solved.inputs.M,2);
    near(solved.result.T,300);
    near(solved.result.p,400000/1.8**3.5);
    near(solved.result.p0,400000);
    near(solved.result.T0,540);
  }
  near(run(mode,given('pressure',1)).inputs.M,0);
  assert.throws(()=>run(mode,given('area',.9)),/at least 1/);
  assert.throws(()=>run(mode,given('temperature',1.01)),/supported Mach range/);
});

test('subsonic Pitot mode uses a dimensionless ratio and retains the reference pressure',()=>{
  const base=defaults('foundations');
  const ratio=1.05**3.5,staticPressure=95,pitotPressure=staticPressure*ratio;
  const x={...base,...given('subsonicPitot',ratio),p1:staticPressure};
  const solved=calculate('foundations',x);
  near(solved.inputs.M,.5);
  near(solved.result.p,95000);
  near(solved.result.p0,1000*pitotPressure);
  const fields=inputDefinitions('foundations',x);
  const keys=fields.map(f=>f.key);
  const ratioField=fields.find(f=>f.key==='calculatorKnownValue');
  assert.equal(fields.find(f=>f.key==='calculatorKnownInput').optionLabels.subsonicPitot,'Pitot pressure ratio p₀/p');
  assert.equal(ratioField.unit,'');
  for(const key of ['calculatorPitotPressure','calculatorPitotStaticPressure','calculatorMachBranch','M'])assert.ok(!keys.includes(key));
  const direct=changeCalculatorKnownInput(x,'mach');
  near(direct.M,.5);
  near(direct.p1,staticPressure);
  near(changeCalculatorKnownInput(direct,'subsonicPitot').calculatorKnownValue,ratio);
  near(changeCalculatorKnownInput({...direct,M:2},'subsonicPitot').calculatorKnownValue,ratio);
  const legacy={...base,calculatorKnownInput:'subsonicPitot',calculatorPitotPressure:pitotPressure,
    calculatorPitotStaticPressure:staticPressure,inletPressureType:'Stagnation pressure',p1:400};
  for(const inputs of [x,legacy]){
    const link=makeCaseLink('https://example.com/','foundations',inputs,'US');
    const token=new URLSearchParams(new URL(link).hash.split('?')[1]).get('case');
    const restored=restoreCaseInputs(base,restoreCalculatorPitotInputs(readCaseLink(token).inputs));
    near(calculate('foundations',restored).result.p0,1000*pitotPressure);
  }
  const givenTotal=calculate('foundations',{...x,p1:pitotPressure,inletPressureType:'Stagnation pressure'});
  near(givenTotal.result.p,95000);
});

test('subsonic Pitot ratio honors the selected gamma and stops at the sonic pressure ratio',()=>{
  const at=(ratio,gamma=1.4)=>run(calculatorModes.isentropic,{...given('subsonicPitot',ratio),gamma});
  near(at(1).inputs.M,0);
  near(at(1.2**3.5).inputs.M,1);
  near(at((1+.8**2/3)**2.5,5/3).inputs.M,.8);
  assert.throws(()=>at(.99),/between 1 and/);
  assert.throws(()=>at(2),/supported Mach range.*Normal Shock/);
  assert.throws(()=>at(NaN),/must be finite/);
});

test('normal shock inverts an independently computed Pitot pressure ratio and reports both new results',()=>{
  const mode=calculatorModes.normal,pitot=4.8**3.5*(2/9)**2.5;
  const solved=run(mode,given('pitot',pitot));
  near(solved.inputs.M,2);
  near(solved.result.s2.p0/solved.result.s1.p,pitot);
  const rows=solved.result.calculatorSections[0].rows;
  near(rows.find(r=>r.label==='Pitot pressure ratio p₀₂/p₁').value,pitot);
  near(rows.find(r=>r.label==='Downstream Mach number M₂').value,1/Math.sqrt(3));
  near(run(mode,given('pitot',1.2**3.5)).inputs.M,1);
  assert.throws(()=>run(mode,given('pitot',1.8)),/Pitot pressure ratio.*supported Mach range/);
});

test('Fanno and Rayleigh invert the two Mach branches and collapse to a single branch at the limits',()=>{
  const fanno=calculatorModes.fanno,rayleigh=calculatorModes.rayleigh;
  const fannoTarget=(1-4)/5.6+(6/7)*Math.log(8/3);
  near(run(fanno,given('friction',fannoTarget)).inputs.M,2);
  near(run(fanno,given('friction',fannoTarget,'Subsonic')).inputs.M,.657257993,1e-6);
  near(run(fanno,given('friction',0)).inputs.M,1);
  const lowFanno=run(fanno,given('friction',2)).inputs;
  assert.ok(lowFanno.M<1);
  assert.equal(calculatorHasMachChoice(lowFanno),false);
  assert.equal(calculatorHasMachChoice(run(fanno,given('friction',.3)).inputs),true);
  const rayleighTarget=4.8*4*1.8/6.6**2;
  near(run(rayleigh,given('rayleighTemperature',rayleighTarget)).inputs.M,2);
  near(run(rayleigh,given('rayleighTemperature',rayleighTarget,'Subsonic')).inputs.M,1/Math.sqrt(3));
  near(run(rayleigh,given('rayleighTemperature',1)).inputs.M,1);
  const lowRayleigh=run(rayleigh,given('rayleighTemperature',.2)).inputs;
  assert.ok(lowRayleigh.M<1);
  assert.equal(calculatorHasMachChoice(lowRayleigh),false);
  assert.equal(calculatorHasMachChoice(run(rayleigh,given('rayleighTemperature',1)).inputs),false);
  assert.throws(()=>run(rayleigh,given('rayleighTemperature',1.01)),/supported Mach range/);
});

test('Prandtl–Meyer angle inversion honors the selected gas and sonic and angle limits',()=>{
  const mode=calculatorModes.expansion;
  near(run(mode,given('turn',26.379760813416457)).inputs.M,2);
  near(run(mode,given('turn',0)).inputs.M,1);
  const g=5/3,k=Math.sqrt((g+1)/(g-1));
  const angle=(k*Math.atan(Math.sqrt(8)/k)-Math.atan(Math.sqrt(8)))*180/Math.PI;
  near(run(mode,{...given('turn',angle),gamma:g}).inputs.M,3);
  assert.throws(()=>run(mode,given('turn',180)),/supported Mach range/);
});

test('calculator known-input changes preserve the flow state and inverse fields survive shared links',()=>{
  const defaultsForCalculator=defaults('foundations');
  const x=changeCalculatorKnownInput({...defaultsForCalculator,M:.4},'area');
  assert.equal(x.calculatorMachBranch,'Subsonic');
  const keys=inputDefinitions('foundations',x).map(f=>f.key);
  assert.ok(keys.includes('calculatorKnownValue')&&keys.includes('calculatorMachBranch')&&!keys.includes('M'));
  near(changeCalculatorKnownInput(x,'mach').M,.4);
  const link=makeCaseLink('https://example.com/','foundations',x,'SI');
  const token=new URLSearchParams(new URL(link).hash.split('?')[1]).get('case');
  const restored=restoreCaseInputs(defaultsForCalculator,readCaseLink(token).inputs);
  near(calculate('foundations',restored).inputs.M,.4);
});

test('additional isentropic inputs resolve density, Mach angle and Prandtl–Meyer angle',()=>{
  const mode=calculatorModes.isentropic;
  for(const [key,value] of [['density',1/1.8**2.5],['machAngle',30],['turn',26.379760813416457]]){
    near(run(mode,given(key,value)).inputs.M,2);
  }
  near(run(mode,given('machAngle',90)).inputs.M,1);
  near(run(mode,given('turn',0)).inputs.M,1);
  assert.throws(()=>run(mode,given('machAngle',91)),/supported Mach range/);
  const seeded=changeCalculatorKnownInput({...defaults('foundations'),M:.5},'machAngle');
  near(run(mode,seeded).inputs.M,2);
});

test('normal shock accepts the Mach number and all ratios from its reference table',()=>{
  const mode=calculatorModes.normal,pitot=4.8**3.5*(2/9)**2.5;
  for(const [key,value] of [
    ['downstreamMach',1/Math.sqrt(3)],['shockPressure',4.5],['shockDensity',8/3],
    ['shockTemperature',27/16],['shockTotalPressure',pitot/1.8**3.5],['reciprocalPitot',1/pitot],
  ]){
    near(run(mode,given(key,value)).inputs.M,2);
  }
  assert.throws(()=>run(mode,given('downstreamMach',1.01)),/Downstream Mach.*supported Mach range/);
});

test('Fanno and Rayleigh invert the reference ratios and entropy on the appropriate Mach branch',()=>{
  const T0=1.8;
  const cases=[
    [calculatorModes.fanno,'fanno',2/3,Math.sqrt(2/3)/2,2*Math.sqrt(2/3),1.6875],
    [calculatorModes.rayleigh,'rayleigh',64/121,4/11,16/11,(4/11)*(T0/1.2)**3.5],
  ];
  for(const [mode,key,t,p,u,p0] of cases){
    const entropy=Math.log(p)-3.5*Math.log(t);
    for(const [input,value] of [['Pressure',p],['Speed',u],['TotalPressure',p0],['Entropy',entropy]]){
      near(run(mode,given(key+input,value)).inputs.M,2);
    }
    const d=run(mode,{M:2});
    near(d.result.ratios.entropyToStar,entropy);
    assert.ok(plotOptions(d).some(p=>p.chart.ylabel==='(s* − s)/R'));
    for(const [input,value] of [['TotalPressure',1.1],['Entropy',entropy]]){
      const solved=run(mode,given(key+input,value,'Subsonic'));
      assert.ok(solved.inputs.M<1&&calculatorHasMachChoice(solved.inputs));
      near(input==='TotalPressure'?solved.result.ratios.p0:solved.result.ratios.entropyToStar,value);
    }
    near(run(mode,given(key+'Entropy',0)).inputs.M,1);
    near(run(mode,given(key+'StaticTemperature',t)).inputs.M,2);
    if(key==='rayleigh')assert.equal(calculatorHasMachChoice(run(mode,given(key+'TotalPressure',p0)).inputs),false);
  }
});

test('Rayleigh static temperature branches are separated by the temperature peak, not by Mach one',()=>{
  const mode=calculatorModes.rayleigh,key='rayleighStaticTemperature',peak=1/Math.sqrt(1.4);
  const low=run(mode,given(key,1.01,'Below peak-temperature Mach'));
  const high=run(mode,given(key,1.01,'Above peak-temperature Mach'));
  assert.ok(low.inputs.M<peak&&high.inputs.M>peak&&high.inputs.M<1);
  assert.ok(calculatorHasMachChoice(low.inputs));
  near(low.result.ratios.T,1.01);
  near(high.result.ratios.T,1.01);
  const atPeak=run(mode,given(key,2.4**2/(4*1.4)));
  near(atPeak.inputs.M,peak);
  assert.equal(calculatorHasMachChoice(atPeak.inputs),false);
  assert.throws(()=>run(mode,given(key,1.03)),/supported Mach range/);
  const seed=changeCalculatorKnownInput({...defaults('foundations'),calculatorMode:mode,M:.9},key);
  assert.equal(seed.calculatorMachBranch,'Above peak-temperature Mach');
  near(run(mode,seed).inputs.M,.9);
});

test('oblique calculator selects a branch and recovers it from wave angle or normal Mach number',()=>{
  for(const [known,title,beta] of [[obliqueInputs.weak,'Weak shock',39.3139318],[obliqueInputs.strong,'Strong shock',83.7000804]]){
    const attached=run(calculatorModes.oblique,{M:2,calculatorTurn:10,calculatorObliqueGiven:known});
    const [table]=attached.result.calculatorComparisons;
    assert.equal(table.title,title);
    const actualBeta=attached.rows.find(r=>r.label.endsWith('Shock angle β')).value;
    near(actualBeta,beta,1e-5);
    const normalMach=table.rows[1],angle=actualBeta*Math.PI/180;
    assert.equal(normalMach.label,'Mach number normal to shock');
    near(normalMach.inlet,2*Math.sin(angle));
    const squared=normalMach.inlet**2;
    near(normalMach.outlet,Math.sqrt((1+.2*squared)/(1.4*squared-.2)));
    for(const patch of [
      {calculatorObliqueGiven:obliqueInputs.wave,calculatorObliqueBeta:actualBeta},
      {calculatorObliqueGiven:obliqueInputs.normalMach,calculatorObliqueNormalMach:normalMach.inlet},
    ]){
      const inverse=run(calculatorModes.oblique,{M:2,...patch});
      assert.equal(inverse.result.calculatorComparisons[0].title,title);
      near(inverse.result.calculatorSections[0].rows[0].value,10);
      near(inverse.result.s2.M,attached.result.s2.M);
    }
  }
});

test('oblique calculator recovers the shock from the specified upstream and downstream Mach numbers',()=>{
  const mode=calculatorModes.oblique;
  for(const [known,title] of [[obliqueInputs.weak,'Weak shock'],[obliqueInputs.strong,'Strong shock']]){
    const original=run(mode,{M:2.5,gamma:1.3,calculatorTurn:12,calculatorObliqueGiven:known});
    const inverse=changeCalculatorObliqueGiven(original.inputs,obliqueInputs.downstreamMach);
    near(inverse.calculatorObliqueDownstreamMach,original.result.s2.M);
    const solved=calculate('foundations',inverse);
    assert.equal(solved.result.calculatorComparisons[0].title,title);
    near(solved.result.s1.M,original.result.s1.M);
    near(solved.result.s2.M,original.result.s2.M,1e-10);
    near(solved.result.calculatorSections[0].rows[0].value,12);
    near(solved.result.calculatorSections[1].rows[0].value,original.result.calculatorSections[1].rows[0].value);
    const angular=changeCalculatorObliqueGiven(inverse,obliqueInputs.wave);
    near(calculate('foundations',angular).result.s2.M,original.result.s2.M,1e-10);
  }

  const machInputs=M2=>({M:2,calculatorObliqueGiven:obliqueInputs.downstreamMach,calculatorObliqueDownstreamMach:M2});
  const fixedM=M2=>run(mode,machInputs(M2));
  const normalLimit=Math.sqrt(1.8/5.4);
  near(fixedM(normalLimit).result.calculatorSections[1].rows[0].value,90);
  near(fixedM(2).result.calculatorSections[1].rows[0].value,30);
  near(fixedM(1).result.s2.M,1,1e-10);
  for(const value of [0,.5,2.1,NaN])assert.throws(()=>fixedM(value),/Downstream Mach number M₂ must be between/);

  const base=defaults('foundations');
  const link=makeCaseLink('https://example.com/','foundations',{...base,calculatorMode:mode,...machInputs(1.5)},'SI');
  const token=new URLSearchParams(new URL(link).hash.split('?')[1]).get('case');
  const restored=restoreCaseInputs(base,readCaseLink(token).inputs);
  near(calculate('foundations',restored).result.s2.M,1.5,1e-10);
});

test('oblique calculator recovers the upstream Mach from each shock ratio and the wave angle',()=>{
  const base={...defaults('foundations'),calculatorMode:calculatorModes.oblique};
  for(const [known,ratio] of [[obliqueInputs.pressure,13/6],[obliqueInputs.density,12/7],[obliqueInputs.temperature,91/72]]){
    const x={...base,M:3,calculatorObliqueGiven:known,calculatorObliqueBeta:45,calculatorObliqueRatio:ratio,
      inletPressureType:'Stagnation pressure',p1:400,temperatureInput:'Stagnation temperature',T1:540};
    const d=calculate('foundations',x);
    near(d.result.s1.M,2);
    near(d.result.s1.p,400000/1.8**3.5);
    near(d.result.s1.T,300);
    near(d.result.calculatorComparisons[0].rows[1].inlet,Math.sqrt(2));
    near(d.result.calculatorSections[1].rows.find(r=>r.label===known).value,ratio);
    near(d.result.calculatorSections[0].rows[0].value,14.74356284,1e-5);
    const fields=inputDefinitions('foundations',x);
    assert.ok(!fields.some(f=>f.key==='M'||f.key==='calculatorTurn'));
    assert.equal(fields.find(f=>f.key==='calculatorObliqueRatio').label,known);
    assert.ok(fields.some(f=>f.key==='calculatorObliqueBeta'));
    const direct=changeCalculatorObliqueGiven(x,obliqueInputs.wave);
    near(direct.M,2);
    near(direct.calculatorObliqueBeta,45);
    near(changeCalculatorObliqueGiven(direct,known).calculatorObliqueRatio,ratio);
  }
  const link=makeCaseLink('https://example.com/','foundations',{...base,calculatorObliqueGiven:obliqueInputs.density,
    calculatorObliqueBeta:45,calculatorObliqueRatio:12/7},'SI');
  const token=new URLSearchParams(new URL(link).hash.split('?')[1]).get('case');
  const restored=restoreCaseInputs(base,readCaseLink(token).inputs);
  near(calculate('foundations',restored).result.s1.M,2);
});

test('oblique ratio inputs preserve a strong shock and reject incompatible ratios and wave angles',()=>{
  const base={...defaults('foundations'),calculatorMode:calculatorModes.oblique,
    calculatorObliqueGiven:obliqueInputs.strong,calculatorTurn:10,M:2};
  const strong=changeCalculatorObliqueGiven(base,obliqueInputs.pressure);
  const d=calculate('foundations',strong);
  assert.equal(d.result.calculatorComparisons[0].title,'Strong shock');
  near(d.result.s1.M,2);
  near(d.result.calculatorSections[0].rows[0].value,10);
  near(calculate('foundations',{...strong,calculatorObliqueBeta:45,calculatorObliqueRatio:1}).result.s1.M,Math.sqrt(2));
  for (const [patch,error] of [
    [{calculatorObliqueRatio:.99},/Static pressure ratio.*supported Mach range/],
    [{calculatorObliqueGiven:obliqueInputs.density,calculatorObliqueRatio:6.1},/Density ratio.*supported Mach range/],
    [{calculatorObliqueBeta:0},/Shock angle/],
    [{calculatorObliqueBeta:90,calculatorObliqueRatio:1},/upstream Mach number between/],
    [{calculatorObliqueBeta:.1},/upstream Mach number between/],
  ])assert.throws(()=>calculate('foundations',{...strong,...patch}),error);
});

test('oblique calculator reports the attached-shock limit and rejects invalid inverse inputs',()=>{
  const detached=run(calculatorModes.oblique,{M:2,calculatorTurn:30});
  assert.equal(detached.result.status,'detached');
  assert.match(detached.notice,/exceeds the limit/);
  assert.equal(detached.result.calculatorSections.length,1);
  assert.ok(detached.result.calculatorComparisons[0].rows.every(r=>r.outlet===null));
  const [weak,strong]=plotOptions(detached)[0].chart.series;
  assert.equal(weak.name,'Weak shock');
  assert.equal(strong.name,'Strong shock');
  assert.deepEqual(weak.points.at(-1),strong.points.at(-1));
  near(weak.points.at(-1)[0],detached.result.calculatorSections[0].rows[1].value);
  assert.throws(()=>run(calculatorModes.normal,{M:.5}),/Mach number between/);
  assert.throws(()=>run(calculatorModes.oblique,{M:2,calculatorObliqueGiven:obliqueInputs.wave,calculatorObliqueBeta:20}),/inlet Mach angle/);
  assert.throws(()=>run(calculatorModes.oblique,{M:2,calculatorObliqueGiven:obliqueInputs.normalMach,calculatorObliqueNormalMach:2.1}),/inlet Mach number/);
});

test('all calculator modes report ratios separately from distinctly labeled flow states',()=>{
  const labels={
    [calculatorModes.isentropic]: ['Specified flow state','Stagnation reference','Sonic reference'],
    [calculatorModes.normal]: ['Before shock','After shock'],
    [calculatorModes.rayleigh]: ['Specified flow state','Sonic reference'],
    [calculatorModes.fanno]: ['Specified flow state','Sonic reference'],
    [calculatorModes.oblique]: ['Before shock','After shock'],
    [calculatorModes.expansion]: ['Specified flow state','Stagnation reference'],
    [calculatorModes.conical]: ['Freestream','Behind shock','Cone surface'],
  };
  for(const mode of Object.values(calculatorModes)){
    const d=run(mode,{M:2,p1:101,T1:300,calculatorTurn:10});
    const {calculatorSections,calculatorComparisons,calculatorStateLabel}=d.result;
    assert.deepEqual([calculatorStateLabel,...calculatorComparisons.map(c=>c.outletLabel)],labels[mode],mode);
    assert.ok(calculatorSections.flatMap(s=>s.rows).some(r=>r.label.includes('/')),mode);
    assert.ok(calculatorSections.flatMap(s=>s.rows).every(r=>!r.unit||r.unit==='°'),mode);
    const oblique=mode===calculatorModes.oblique;
    for(const comparison of calculatorComparisons){
      assert.equal(comparison.rows.length,oblique?9:8,mode);
      const values=Object.fromEntries(comparison.rows.map(r=>[r.label,r]));
      near(values['Mach number'].inlet,2);
      near(values['Static pressure'].inlet,101);
      near(values['Static temperature'].inlet,300);
      assert.ok(comparison.rows.every(r=>Number.isFinite(r.outlet)),mode);
      if(comparison.outletLabel==='Sonic reference')near(values['Mach number'].outlet,1);
      if(comparison.outletLabel==='Stagnation reference'){
        near(values['Mach number'].outlet,0);
        near(values['Static pressure'].outlet,values['Stagnation pressure'].inlet);
        near(values['Static temperature'].outlet,values['Stagnation temperature'].inlet);
      }
    }
  }
});

test('the isentropic sonic column and export share the specified stagnation state',()=>{
  for(const M of [0,1,1.5]){
    const d=run(calculatorModes.isentropic,{M,T1:250,p1:100});
    const [stagnation,sonic]=d.result.calculatorComparisons;
    const values=Object.fromEntries(sonic.rows.map(r=>[r.label,r.outlet]));
    const atRest=Object.fromEntries(stagnation.rows.map(r=>[r.label,r.outlet]));
    near(values['Stagnation pressure'],atRest['Static pressure']);
    near(values['Stagnation temperature'],atRest['Static temperature']);
    near(values['Static pressure']/atRest['Static pressure'],1.2**-3.5);
    near(values['Static temperature']/atRest['Static temperature'],1/1.2);
    near(values.Density/atRest.Density,1.2**-2.5);
    near(values['Flow speed'],values['Speed of sound']);
    for(const {label,unit,outlet} of sonic.rows){
      assert.deepEqual(d.rows.find(r=>r.label===`Sonic reference · ${label}`),
        {label:`Sonic reference · ${label}`,value:outlet,unit});
    }
  }
});

test('Rayleigh velocity ratio agrees with the dimensional inlet and sonic speeds',()=>{
  const d=run(calculatorModes.rayleigh,{M:.5});
  const expected=4/9;
  near(d.result.s1.u/d.result.sonic.u,expected);
  near(d.rows.find(r=>r.label.endsWith('u/u*')).value,expected);
  const chart=plotOptions(d).find(o=>o.chart.ylabel==='u/u*').chart;
  near(chart.series[0].points.find(([m])=>m===.5)[1],expected);
});

test('conical flow distinguishes the shock and wall states and reports unsupported inputs',()=>{
  const d=run(calculatorModes.conical,{M:5,calculatorConeAngle:20});
  const {relations:r,s1,s2,surface}=d.result;
  near(r.coneAngle,20);
  assert.ok(r.shockTurn<r.coneAngle&&r.coneAngle<r.waveAngle);
  assert.ok(surface.M<s2.M&&surface.p>s2.p);
  near(s2.p0/s1.p0,r.p02p01);
  near(surface.p0/s1.p0,r.p0cp01);
  near(r.p0cp01,r.p02p01);
  const expectedProfiles={
    M:[s2.M,surface.M],
    p:[s2.p/s1.p,surface.p/s1.p],
    T:[s2.T/s1.T,surface.T/s1.T],
    rho:[s2.rho/s1.rho,surface.rho/s1.rho],
    p0:[s2.p0/s1.p0,surface.p0/s1.p0],
    T0:[1,1],
    uRatio:[s2.u/s1.u,surface.u/s1.u],
    aRatio:[s2.a/s1.a,surface.a/s1.a],
    deflection:[r.shockTurn,r.coneAngle],
  };
  const plots=plotOptions(d);
  assert.deepEqual(plots.map(p=>p.key),Object.keys(expectedProfiles).map(key=>'appendix-conical-'+key));
  for(const {key,chart} of plots){
    const property=key.replace('appendix-conical-','');
    const [downstream,wall]=expectedProfiles[property];
    assert.equal(chart.series.length,1);
    const [{points}]=chart.series;
    const {axis}=chartSVG(chart);
    near(axis.xmin,r.waveAngle);
    near(axis.xmax,r.coneAngle);
    near(points[0][0],r.waveAngle);
    near(points[0][1],downstream);
    near(points.at(-1)[0],r.coneAngle);
    near(points.at(-1)[1],wall);
    assert.ok(points.every(([theta],i)=>i===0||theta<points[i-1][0]));
    if(property==='p0'||property==='T0')assert.ok(points.every(([,y])=>y===points[0][1]));
  }
  for(const patch of [
    {calculatorConeGiven:conicalInputs.wave,calculatorConeBeta:r.waveAngle},
    {calculatorConeGiven:conicalInputs.surfaceMach,calculatorConeSurfaceMach:r.surfaceMach},
  ]){
    const inverse=run(calculatorModes.conical,{M:5,...patch}).result.relations;
    near(inverse.coneAngle,20);
    near(inverse.waveAngle,r.waveAngle);
    near(inverse.pcp1,r.pcp1);
  }
  const unresolved=run(calculatorModes.conical,{M:2,calculatorConeAngle:69});
  assert.equal(unresolved.result.status,'unsupported');
  assert.deepEqual(plotOptions(unresolved),[]);
});

test('shock input menus show only the numeric field relevant to the selected relation',()=>{
  for(const [mode,key,choices] of [
    [calculatorModes.oblique,'calculatorObliqueGiven',[
      [obliqueInputs.weak,'calculatorTurn'],[obliqueInputs.strong,'calculatorTurn'],
      [obliqueInputs.wave,'calculatorObliqueBeta'],[obliqueInputs.normalMach,'calculatorObliqueNormalMach'],
      [obliqueInputs.downstreamMach,'calculatorObliqueDownstreamMach'],
    ]],
    [calculatorModes.conical,'calculatorConeGiven',[
      [conicalInputs.cone,'calculatorConeAngle'],[conicalInputs.wave,'calculatorConeBeta'],
      [conicalInputs.surfaceMach,'calculatorConeSurfaceMach'],
    ]],
  ]){
    for(const [selection,expected] of choices){
      const fields=inputDefinitions('foundations',{...defaults('foundations'),calculatorMode:mode,[key]:selection});
      assert.deepEqual(fields.filter(f=>f.key.startsWith('calculator')).map(f=>f.key),['calculatorMode',key,expected]);
    }
  }
});

test('conical known input and its active numeric field follow inlet Mach in the input column',()=>{
  for(const [given,key] of [[conicalInputs.cone,'calculatorConeAngle'],[conicalInputs.wave,'calculatorConeBeta'],[conicalInputs.surfaceMach,'calculatorConeSurfaceMach']]){
    const fields=inputDefinitions('foundations',{...defaults('foundations'),calculatorMode:calculatorModes.conical,calculatorConeGiven:given});
    const keys=fields.map(f=>f.key);
    assert.deepEqual(keys.slice(keys.indexOf('M'),keys.indexOf('inletPressureType')),['M','calculatorConeGiven',key]);
    assert.ok(fields.find(f=>f.key==='calculatorConeGiven').stationInput);
    assert.ok(fields.find(f=>f.key===key).stationInput);
  }
});

test('each calculator can plot its compatible properties against a selected horizontal axis',()=>{
  const defaultXAxis={
    [calculatorModes.isentropic]:'Mach number M',
    [calculatorModes.normal]:'M₁',
    [calculatorModes.rayleigh]:'Mach number M',
    [calculatorModes.fanno]:'Mach number M',
    [calculatorModes.oblique]:'Flow deflection angle θ (°)',
    [calculatorModes.expansion]:'Mach number M',
    [calculatorModes.conical]:'Polar angle from cone axis θ (°)',
  };
  for(const mode of Object.values(calculatorModes)){
    const plots=plotOptions(run(mode,{M:2}));
    const axes=calculatorXAxisOptions(plots);
    assert.deepEqual(axes[0],{key:parameterAxis,label:defaultXAxis[mode]});
    assert.ok(plots.every(({chart})=>chart.xlabel===defaultXAxis[mode]),mode);
    assert.ok(axes.length>2,mode);
    assert.equal(calculatorPlotsOnAxis(plots,parameterAxis),plots);
    for(const {key,label} of axes.slice(1)){
      assert.equal(label,plots.find(plot=>plot.key===key).label);
      const choices=calculatorPlotsOnAxis(plots,key);
      const parameter=choices.find(p=>p.key===parameterAxis);
      assert.equal(parameter?.label,defaultXAxis[mode]);
      assert.equal(parameter?.chart.ylabel,defaultXAxis[mode]);
      assert.ok(choices.every(p=>p.key!==key));
      for(const {chart} of choices)assert.doesNotMatch(chartSVG(chart).svg,/NaN|Infinity|undefined/);
    }
  }
  const normal=plotOptions(run(calculatorModes.normal,{M:2}));
  assert.equal(normal.find(p=>p.key.endsWith('-M2')).label,'M₂');
  assert.equal(calculatorXAxisOptions(normal).find(p=>p.key.endsWith('-M2')).label,'M₂');
  const oblique=plotOptions(run(calculatorModes.oblique,{M:2}));
  assert.equal(oblique.find(p=>p.key==='appendix-oblique-beta').label,'Shock angle β');
  assert.equal(calculatorPlotsOnAxis(oblique,'appendix-oblique-M1n').find(p=>p.key==='appendix-oblique-beta').label,'Shock angle β');
  const normals=calculatorPlotsOnAxis(oblique,'appendix-oblique-beta').find(p=>p.key==='appendix-oblique-M1n');
  assert.deepEqual(normals.chart.series.map(s=>s.name),['Weak shock','Strong shock']);
  for(const s of normals.chart.series)for(const [beta,M1n] of s.points)near(M1n,2*Math.sin(beta*Math.PI/180));
  const cone=plotOptions(run(calculatorModes.conical,{M:4.08}));
  assert.equal(cone.find(p=>p.key==='appendix-conical-M').label,'Local Mach number M');
  const pressure=calculatorPlotsOnAxis(cone,'appendix-conical-M').find(p=>p.key==='appendix-conical-p');
  const {axis}=chartSVG(pressure.chart);
  assert.ok(axis.xmin>axis.xmax);
  assert.ok(calculatorXAxisOptions(cone).every(x=>!['appendix-conical-p0','appendix-conical-T0'].includes(x.key)));
});

test('the conical freestream Mach sweep solves weak attached cases at a fixed cone angle',()=>{
  const plots=conicalMachPlots(20,1.4);
  assert.equal(calculatorXAxisOptions(plots)[0].label,'Freestream Mach number M₁');
  const beta=plots.find(p=>p.key==='cone-sweep-waveAngle').chart.series[0].points;
  const surfacePressure=plots.find(p=>p.key==='cone-sweep-pcp1').chart.series[0].points;
  assert.ok(beta[0][0]>1.2&&beta.at(-1)[0]===10);
  const [M,waveAngle]=beta[12];
  const {relations}=run(calculatorModes.conical,{M,calculatorConeAngle:20}).result;
  near(waveAngle,relations.waveAngle);
  near(surfacePressure[12][1],relations.pcp1);
  near(plots.find(p=>p.key==='cone-sweep-ucu1').chart.series[0].points[12][1],
    relations.surfaceMach/M*Math.sqrt(relations.TcT1));
  near(plots.find(p=>p.key==='cone-sweep-p02p01').chart.series[0].points[12][1],relations.p02p01);
  assert.deepEqual(conicalMachPlots(65,1.4),[]);
});

test('oblique upstream Mach plots vary M₁ at fixed deflection and preserve both shock branches',()=>{
  const d=run(calculatorModes.oblique,{M:2,calculatorTurn:10});
  const plots=d.result.upstreamMachPlots;
  assert.equal(calculatorXAxisOptions(plots)[0].label,'Upstream Mach number M₁');
  const beta=plots.find(p=>p.key.endsWith('-beta'));
  const normal=plots.find(p=>p.key.endsWith('-M1n'));
  assert.deepEqual(beta.chart.series.map(s=>s.name),['Weak shock','Strong shock']);
  for(const [i,series] of beta.chart.series.entries()){
    assert.ok(series.points[0][0]>1);
    for(const [j,[M,angle]] of series.points.entries())
      near(normal.chart.series[i].points[j][1],M*Math.sin(angle*Math.PI/180));
  }
  near(beta.chart.series[0].points.find(([m])=>m===2)[1],39.3139318);
  const inverse=calculatorPlotsOnAxis(plots,beta.key).find(p=>p.key===parameterAxis);
  assert.equal(inverse.chart.ylabel,'Upstream Mach number M₁');
});

test('the cone half-angle sweep uses Taylor–Maccoll wall angles at fixed freestream Mach',()=>{
  const M=2,gamma=1.4,plots=conicalAnglePlots(M,gamma);
  assert.equal(calculatorXAxisOptions(plots)[0].label,'Cone half-angle θ꜀ (°)');
  const beta=plots.find(p=>p.key.endsWith('-waveAngle')).chart.series[0].points;
  const surface=plots.find(p=>p.key.endsWith('-surfaceMach')).chart.series[0].points;
  assert.deepEqual(surface[0],[0,M]);
  assert.ok(beta.every(([angle],i)=>i===0||angle>beta[i-1][0]));
  const [theta,betaValue]=beta[30];
  const {relations}=run(calculatorModes.conical,{M,calculatorConeAngle:theta}).result;
  near(betaValue,relations.waveAngle);
  near(surface[30][1],relations.surfaceMach);
  for(const [key,family] of [[obliqueMachAxis,'oblique-mach'],[coneAngleAxis,'cone-angle'],
    [coneFreestreamAxis,'cone-mach'],['cone-angle-sweep-waveAngle','cone-angle']]){
    assert.equal(calculatorAxisFamily(key),family);
  }
});

test('shared calculator links round-trip both chart axes and accept legacy links',()=>{
  const read=(...axes)=>{
    const url=new URL(makeCaseLink('https://example.test/lab','foundations',{M:2},'SI',...axes));
    return readCaseLink(new URLSearchParams(url.hash.split('?')[1]).get('case'));
  };
  assert.equal(read('appendix-conical-p','appendix-conical-M').plotX,'appendix-conical-M');
  assert.deepEqual(read('iso-pP0'),{inputs:{M:2},units:'SI',plot:'iso-pP0'});
});
