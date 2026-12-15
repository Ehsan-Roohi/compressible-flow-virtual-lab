import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chapters,defaults,inputDefinitions} from './labs.js';
import {guideAnchor,guideHref,neuralGuideAnchors} from './guide-routing.js';
import {calculatorModes} from './appendix-calculator.js';
import {fannoRayleighMode} from './fanno-rayleigh.js';
import {fannoSystemMode,fannoConditions,fannoSolveOptions} from './fanno-system.js';
import {nozzleSolveModes,nozzlePressureTargets,nozzleDesignTargets,nozzleSizingInputs} from './nozzle-book.js';
import {nozzleFlowRegimes} from './nozzle-back-pressure.js';
import {nozzleMocStarts,nozzleMocMethods,nozzleMocTargets} from './nozzle-moc.js';
import {chapter6BookExamples} from './chapter6-book.js';
import {multiRampMode} from './multi-ramp-inlet.js';
import {spikeInletMode} from './spike-inlet.js';
import {wallCornerReflectionMode} from './wall-corner-reflection.js';

const html=readFileSync(new URL('./guide.html',import.meta.url),'utf8');
const directory=html.slice(html.indexOf('id="guide-contents"'),html.indexOf('id="guide-technical-reference"'));
const text=directory.replace(/<[^>]*>/g,' ').replaceAll('&amp;','&').replaceAll('&lt;','<').replaceAll('&gt;','>').replace(/\s+/g,' ');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
const anchor=(id,x={},mode='analytical')=>{
 const resolved=guideAnchor(id,x,mode);
 assert.ok(ids.includes(resolved),id+' '+resolved);
 assert.equal(guideHref(id,x,mode),'./guide.html#'+resolved);
 return resolved;
};
const check=(id,x,expected)=>assert.equal(anchor(id,{...defaults(id),...x}),expected);
const options=(id,x,key)=>{
 const f=inputDefinitions(id,{...defaults(id),...x}).find(f=>f.key===key);
 assert.ok(f?.options?.length,id+' '+key);
 // The task directory must name every visible choice, not silently omit modes.
 for(const v of f.options){
  const label=f.optionLabels?.[v]??v;
  assert.ok(text.includes(label),id+' '+key+': missing '+label);
 }
};

test('User guide has unique, valid internal links and all laboratories have contextual entries',()=>{
 assert.ok(ids.length===new Set(ids).size,'duplicate guide anchor');
 for(const m of html.matchAll(/\bhref="#([^"]+)"/g))assert.ok(ids.includes(m[1]),'missing link '+m[1]);
 for(const chapter of chapters)for(const id of chapter[3])anchor(id,defaults(id));
 for(const [id,a] of Object.entries(neuralGuideAnchors))assert.equal(anchor(id,defaults(id),'neural'),a);
 assert.equal(anchor('wall',{wallShape:'Expansion corner'},'compare'),'scientific-ml-expansion');
 for(const [k,mode] of Object.entries(calculatorModes))check('foundations',{calculatorMode:mode},'guide-calculator-'+k);
 for(const mode of ['Isentropic Flow','Normal Shock','Fanno Flow','Rayleigh Flow','Prandtl–Meyer'])options('foundations',{calculatorMode:mode},'calculatorKnownInput');
 options('foundations',{calculatorMode:calculatorModes.oblique},'calculatorObliqueGiven');
 options('foundations',{calculatorMode:calculatorModes.conical},'calculatorConeGiven');
});
test('Duct task directory covers both individual and coupled input modes',()=>{
 options('rayleigh',{},'rayleighInput');options('rayleigh',{ductProblem:'Reservoir-fed duct'},'ductSolve');
 options('fanno',{},'fannoInput');
 options('fanno',{ductProblem:fannoSystemMode},'fannoCondition');
 for(const c of fannoConditions)for(const u of fannoSolveOptions(c))options('fanno',{ductProblem:fannoSystemMode,fannoCondition:c,fannoUnknown:u},'fannoUnknown');
 for(const id of ['rayleigh','fanno']){
  options(id,{ductProblem:fannoRayleighMode},'ductStageOrder');
  options(id,{ductProblem:fannoRayleighMode},'fannoRayleighOutlet');
  check(id,{ductProblem:fannoRayleighMode},'guide-two-ducts');
 }
 check('rayleigh',{ductProblem:'Reservoir-fed duct'},'guide-rayleigh-reservoir');
 check('rayleigh',{ductProblem:'Heat + shock + converging nozzle'},'guide-rayleigh-shock');
 check('fanno',{ductProblem:fannoSystemMode},'guide-fanno-system');
 check('heat-friction',{heatedDuctModel:'Constant wall temperature'},'guide-heat-friction-wall');
 check('heat-friction',{heatedDuctModel:'Uniform heat flux'},'guide-heat-friction-flux');
 options('heat-friction',{},'heatedDuctModel');
});
test('Wave, unsteady, nozzle, airfoil and body submenus resolve to practical input/output guidance',()=>{
 options('wall',{},'compressionCornerInput');options('wall',{wallShape:'Expansion corner'},'expansionCornerInput');
 for(const e of chapter6BookExamples)anchor(e.lab,e.inputs);
 check('wall',{wallShape:'Expansion corner'},'guide-wave-expansion');
 check('wall',{wallShape:'Custom wall',boundaryMode:'Channel',channelHeightInput:'Number of shock reflections'},'guide-wave-reflection-height');
 check('wall',{wallShape:'Custom wall',boundaryMode:'Channel',channelHeightInput:wallCornerReflectionMode},'guide-wave-wall-corner');
 check('wall',{wallShape:'Custom wall',customInteraction:multiRampMode,inletTerminal:spikeInletMode},'guide-wave-spike');
 options('tube',{},'unsteadyExperiment');options('tube',{},'tubeInput');options('tube',{},'tubeSolutionMethod');options('tube',{},'tubeDomain');
 for(const [mode,key] of [['Shock tube','shock'],['Single-stage piston','piston-single'],['Two-stage piston','piston-two'],['Sinusoidal piston','piston-sine'],['Sudden valve closure','valve']])
  check('tube',{unsteadyExperiment:mode},'guide-tube-'+key);
 options('nozzle',{},'nozzleType');options('nozzle',{},'nozzleSolve');
 options('nozzle',{nozzleType:'Converging–diverging',nozzleSolve:nozzleSolveModes[0],nozzleBackPressureInput:'Flow regime'},'nozzleFlowRegime');
 for(const v of Object.values(nozzleFlowRegimes))check('nozzle',{nozzleSolve:nozzleSolveModes[0],nozzleBackPressureInput:'Flow regime',nozzleFlowRegime:v},'guide-nozzle-regimes');
 for(const v of Object.values(nozzlePressureTargets))check('nozzle',{nozzleSolve:nozzleSolveModes[1],nozzlePressureTarget:v},'guide-nozzle-reservoir');
 for(const v of nozzleDesignTargets)for(const z of nozzleSizingInputs)check('nozzle',{nozzleSolve:nozzleSolveModes[2],nozzleDesignTarget:v,nozzleSizingInput:z},'guide-nozzle-design');
 for(const v of Object.values(nozzleMocStarts))for(const method of Object.values(nozzleMocMethods))for(const target of Object.values(nozzleMocTargets))
  check('nozzle-design',{nozzleMocStart:v,nozzleMocMethod:method,nozzleMocTarget:target},'guide-nozzle-moc');
 options('airfoil',{},'airfoilShape');options('airfoil',{},'airfoilMethod');options('airfoil',{},'airfoilFieldMode');
 options('critical-mach',{},'compressibilityCorrection');options('cone',{},'bodyGeometry');
 for(const [shape,key] of [['Flat plate','flat'],['Connected flat plates','connected'],['Diamond','diamond'],['Asymmetric double wedge','asymmetric'],['Custom panels','custom']])check('airfoil',{airfoilShape:shape},'guide-airfoil-'+key);
 check('cone',{bodyGeometry:'Wedge',nearbyWall:'Above wedge'},'guide-wedge-wall');
 check('cone',{bodyGeometry:'Cone'},'guide-cone');
 check('cone',{bodyGeometry:'Compare both'},'guide-body-compare');
});
test('Both form updates and neural-view updates route the guide using current selected inputs',()=>{
 const app=readFileSync(new URL('./app.js',import.meta.url),'utf8');
 const panel=readFileSync(new URL('./ai-panel.js',import.meta.url),'utf8');
 assert.match(app,/modelGuideLink'\)\.href=guideHref\(id,inputs,aiView\.mode\(id\)\)/);
 assert.match(panel,/guide\.href=guideHref\(id,getGuideInputs\?\.\(\)\?\?getRawInputs\?\.\(\)\?\?\{\},mode\(id\)\)/);
});
