import {test} from 'node:test';
import assert from 'node:assert/strict';
import {defaults, inputDefinitions} from './labs.js';

test('Rayleigh working gas follows problem type for every problem and gas choice', () => {
 const base = defaults('rayleigh');
 const problems = inputDefinitions('rayleigh', base).find(f => f.key === 'ductProblem').options;
 for (const ductProblem of problems) {
  for (const fluid of ['Air', 'Custom gas']) {
   const keys = inputDefinitions('rayleigh', {...base, ductProblem, fluid}).map(f => f.key);
   assert.deepEqual(keys.slice(0, 2), ['ductProblem', 'fluid'], `${ductProblem}: ${fluid}`);
   assert.equal(keys.filter(key => key === 'fluid').length, 1);
  }
 }
});
