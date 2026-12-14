import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {calculate, defaults, inputDefinitions} from './labs.js';
import {rayleighBookInputs} from './rayleigh-book.js';
import {aiExampleAllowed,aiRayleighBenchmark} from './ai-examples.js';
import {normalizeAIInputs,restrictAIInputFields} from './ai-inputs.js';
import {reservoirExamples} from './reservoir-examples.js';
import {fannoRayleighPreset,fannoRayleighExample,rayleighFannoPreset,rayleighFannoExample} from './fanno-rayleigh.js';
import {heatedFrictionPreset,heatedFrictionExample} from './heated-friction-duct.js';

test('Subsonic outlet-pressure example is the mode default, solves correctly and is selectable', () => {
 const source = readFileSync(new URL('./app.js', import.meta.url), 'utf8');
 const elements = new Map(['examplesPanel', 'exampleSelect'].map(key => [key, {}]));
 const context = vm.createContext({
  aiView:{mode:()=>'analytical'},aiExampleAllowed,aiRayleighBenchmark,normalizeAIInputs,restrictAIInputFields,experimentDefaults:defaults,
  $: key => elements.get(key), inputDefinitions, structuredClone,
  id: 'rayleigh', inputs: {}, updateExampleSelection: undefined,
  rayleighBookInputs, reservoirExamples, fannoRayleighPreset, fannoRayleighExample,
  rayleighFannoPreset, rayleighFannoExample, heatedFrictionPreset, heatedFrictionExample,
  request: 0, timer: 0, sweepFinished: false, sweepPositioned: false,
  unitView: {text: String}, frictionHTML: String,
  clearTimeout() {}, stopSweep() {}, renderInputs() {}, solve() {}
 });
 vm.runInContext(source.slice(source.indexOf('const rayleighBookExamples='), source.indexOf('const tubeExamples=')), context);
 context.defaults = (id, selection) => context.rayleighModeDefaults(defaults(id), selection);
 vm.runInContext(source.slice(source.indexOf('function renderExamples(){'), source.indexOf('function knownRayleighData')), context);
 const selection = {ductProblem: 'Single duct', rayleighInput: 'Outlet pressure'};
 const preset = context.defaults('rayleigh', selection);
 const check = input => {
  assert.equal(input.bookExample, '4–8');
  assert.equal(input.rayleighInput, 'Outlet pressure');
  assert.equal(input.fluid, 'Air');
  assert.equal(input.M1, .5);
  assert.equal(input.p1, 100);
  assert.equal(input.T1, 300);
  assert.equal(input.targetPressure, 80);
  const {result} = calculate('rayleigh', input);
  assert.equal(result.status, 'ok');
  assert.ok(Math.abs(result.s2.M - .7007648882) < 1e-9);
  assert.ok(Math.abs(result.s2.p / 1000 - 80) < 1e-6);
  assert.ok(Math.abs(result.s2.T - 377.142857) < 1e-6);
  assert.ok(Math.abs(result.heatAdded - 99.63) < 1e-6);
 };
 check(preset);
 context.inputs = preset;
 context.renderExamples();
 const menu = elements.get('examplesPanel').innerHTML;
 assert.match(menu, /<option value="4–8" selected>Example 10 · Subsonic heating · Outlet pressure<\/option>/);
 assert.match(menu, /Example 9 · Outlet Mach and pressure/);
 assert.match(menu, /Example 11 · Fanno \+ Rayleigh<\/option>/);
 assert.match(menu, /Example 12 · Rayleigh → Fanno · Known heat and friction<\/option>/);
 elements.get('exampleSelect').onchange({target: {value: '4–8'}});
 check(context.inputs);
 assert.equal(context.defaults('rayleigh', {...selection, rayleighInput:'Outlet Mach'}).M1, 1.5);
 for(const mode of ['neural','compare']){
  context.aiView.mode=()=>mode;
  context.renderExamples();
  const filtered=elements.get('examplesPanel').innerHTML;
  assert.match(filtered,/AI-compatible examples/);
  assert.deepEqual([...filtered.matchAll(/<option[^>]*>Example (\d+) ·/g)].map(m=>Number(m[1])),[1,2,3,5,10]);
  assert.match(filtered,/<option value="4–8" selected>Example 10/);
  assert.match(filtered,/<option value="ai-rayleigh-heating" >AI Example 1 · Subsonic heating · Known heat transfer/);
  assert.doesNotMatch(filtered,/Fanno \+ Rayleigh|Reservoir back pressure/);
 }
 // The former separate benchmark is an actual selectable example.
 elements.get('exampleSelect').onchange({target:{value:aiRayleighBenchmark.value}});
 assert.equal(context.inputs.bookExample,aiRayleighBenchmark.value);
 assert.equal(context.inputs.q,100);
 assert.equal(context.inputs.M1,.5);
 assert.equal(calculate('rayleigh',context.inputs).result.status,'ok');
 context.inputs=preset;
 context.aiView.mode=()=>'analytical';
 context.renderExamples();
 assert.equal(elements.get('examplesPanel').innerHTML,menu);
});
