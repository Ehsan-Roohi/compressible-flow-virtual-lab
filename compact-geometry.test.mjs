import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {calculatorModes, conicalInputs} from './appendix-calculator.js';
import {geometryInputKeys} from './compact-geometry.js';
import {automaticPressure} from './critical-mach-pressure.js';
import {fannoSystemMode} from './fanno-system.js';
import {fannoRayleighMode} from './fanno-rayleigh.js';
import {ductFrictionInputs, heatedFrictionMode} from './heated-friction-duct.js';
import {defaults, inputDefinitions} from './labs.js';
import {nozzleDesignTargets, nozzleSolveModes} from './nozzle-book.js';
import {nozzleMocTargets} from './nozzle-moc.js';
import {finiteTubeMode, sinusoidalExperiment} from './finite-tube.js';
import {valveExperiment} from './valve-closure.js';

function visibleGeometry(lab, patch) {
  const fields = inputDefinitions(lab, {...defaults(lab), ...patch});
  const visible = new Set(fields.map(field => field.key));
  return geometryInputKeys(lab, fields).filter(key => visible.has(key));
}

test('airfoil reference dimensions and cone body angles belong to geometry, with flow incidence in the input column', () => {
  assert.deepEqual(visibleGeometry('normal'), []);
  assert.deepEqual(visibleGeometry('foundations', {calculatorKnownInput:'area'}), []);
  assert.deepEqual(visibleGeometry('foundations', {calculatorKnownInput:'pressure'}), []);
  assert.deepEqual(visibleGeometry('foundations', {calculatorMode:calculatorModes.conical, calculatorConeGiven:conicalInputs.cone}), []);
  assert.deepEqual(visibleGeometry('foundations', {calculatorMode:calculatorModes.conical, calculatorConeGiven:conicalInputs.wave}), []);
  assert.deepEqual(visibleGeometry('cone', {bodyGeometry:'Wedge', nearbyWall:'Below wedge'}), ['bodyGeometry', 'nearbyWall', 'wallDistance', 'thetaCone']);
  assert.deepEqual(visibleGeometry('airfoil', {airfoilShape:'Flat plate'}), ['airfoilShape', 'airfoilMethod', 'bookAirfoilChord', 'airfoilSpan']);
  assert.deepEqual(visibleGeometry('airfoil', {airfoilShape:'Connected flat plates'}), ['airfoilShape', 'airfoilMethod', 'airfoilSpan']);
  assert.deepEqual(visibleGeometry('critical-mach'), []);
  assert.deepEqual(visibleGeometry('critical-mach', {criticalPressureSource:automaticPressure}), ['criticalNacaCode']);
});

test('nozzle and duct geometry follows the chosen design and dimensional input options', () => {
  for (const [nozzleType, ratio] of [['Converging', 'contractionRatio'], ['Diverging', 'areaRatio'], ['Converging–diverging', 'areaRatio']]) {
    assert.deepEqual(visibleGeometry('nozzle', {nozzleType}), ['nozzleType', 'minAreaCm2', ratio]);
  }
  assert.deepEqual(visibleGeometry('nozzle', {nozzleSolve:nozzleSolveModes[2], nozzleDesignTarget:nozzleDesignTargets[1]}), ['nozzleType', 'minAreaCm2', 'nozzleDesignAreaRatio']);
  assert.deepEqual(visibleGeometry('nozzle-design', {nozzleMocTarget:nozzleMocTargets.area}), ['mocThroatHalfHeight', 'mocExitAreaRatio']);
  for (const lab of ['rayleigh', 'fanno']) {
    assert.deepEqual(visibleGeometry(lab, {ductProblem:fannoRayleighMode}), ['hydraulicDiameter', 'ductLength']);
    assert.deepEqual(visibleGeometry(lab, {ductProblem:heatedFrictionMode, heatedFrictionInput:ductFrictionInputs.geometry}), ['hydraulicDiameter', 'ductLength']);
  }
  assert.deepEqual(visibleGeometry('heat-friction'), ['hydraulicDiameter', 'ductLength']);
  assert.deepEqual(visibleGeometry('heat-friction', {heatedFrictionInput:ductFrictionInputs.parameter}), []);
  assert.deepEqual(visibleGeometry('fanno', {
    ductProblem:fannoSystemMode, ductSection:'Rectangular', frictionInput:'Length and friction factor',
  }), ['systemAreaRatio', 'ductSection', 'ductWidth', 'ductHeight', 'ductLength', 'nozzleContraction']);
});

test('tube lengths follow the experiment while gas and simulation inputs stay out of geometry', () => {
  const config = ['tubeLeftBoundary', 'tubeRightBoundary'];
  for (const [unsteadyExperiment, lengths] of [
    ['Shock tube', ['finiteDriverLength', 'finiteDrivenLength']],
    [sinusoidalExperiment, ['pistonTubeLength']],
    [valveExperiment, ['finiteValveLength']],
  ]) {
    assert.deepEqual(visibleGeometry('tube', {unsteadyExperiment, tubeDomain:finiteTubeMode}),
      ['unsteadyExperiment', ...lengths, ...config]);
  }
});


test('Heading-free Wedge & Cone geometry toolbar occupies the full row on desktop', () => {
  const css = readFileSync(new URL('./compact-geometry.css', import.meta.url), 'utf8');
  assert.match(css, /#wallSetupPanel\[data-compact-geometry="cone"\]:not\(\[hidden\]\)\s*\{\s*grid-template-columns: minmax\(0, 1fr\)/);
  assert.match(css, /#wallSetupPanel\[data-compact-geometry="cone"\] > #wallSetupControls,\s*#wallSetupPanel\[data-compact-geometry="cone"\] > \.wall-setup-details\s*\{\s*grid-column: 1 \/ -1/);
  assert.deepEqual(visibleGeometry('cone', {bodyGeometry:'Wedge', nearbyWall:'Above wedge'}), ['bodyGeometry', 'nearbyWall', 'wallDistance', 'thetaCone']);
});
