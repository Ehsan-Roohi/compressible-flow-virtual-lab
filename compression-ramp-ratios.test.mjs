import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {calculate,defaults} from './labs.js';
import {labelWithRatio,unitForValue} from './unit-system.js';

test('Compression ramp sidebar contains only non-dimensional region-to-region property ratios',()=>{
 const source=readFileSync(new URL('./app.js',import.meta.url),'utf8');
 const view=vm.createContext({});
 vm.runInContext(source.slice(source.indexOf('function resultSidebarRows(d){'),source.indexOf('function hasNozzleDesignRegimes(d){')),view);
 const keys=['M','normalMach','p','T','rho','u','p0','T0'];
 const symbols=['M₂/M₁','Mₙ₂/Mₙ₁','p₂/p₁','T₂/T₁','ρ₂/ρ₁','u₂/u₁','p₀₂/p₀₁','T₀₂/T₀₁'];
 for(const branch of ['weak','strong'])for(const wallSide of ['Gas above wall','Gas below wall']){
  const data=calculate('wall',{...defaults('wall'),wallShape:'Compression ramp',M1:3,theta:20,branch,wallSide});
  const sidebar=view.resultSidebarRows(data);
  assert.deepEqual(Array.from(sidebar,r=>r.unit),symbols);
  for(const [i,r] of sidebar.entries()){
   assert.ok(Math.abs(r.value-data.result.regions[2][keys[i]]/data.result.regions[1][keys[i]])<1e-12);
   assert.equal(unitForValue(r.unit),'');
   assert.ok(labelWithRatio(r.label,r.unit).includes(r.unit));
  }
  assert.ok(data.rows.some(r=>r.label==='Region 2 · Mach'&&r.panel==='wall'));
  assert.ok(data.rows.some(r=>r.label==='Shock angle β'));
 }
 const expansion=calculate('wall',{...defaults('wall'),wallShape:'Expansion corner',theta:20});
 assert.equal(view.resultSidebarRows(expansion),expansion.rows);
 assert.match(source,/data-compression-wave-summary/);
});
