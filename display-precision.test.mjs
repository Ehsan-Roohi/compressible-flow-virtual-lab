import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {formatResult,formatFigure,formatInput,formatNumericText,formatSvgLabels} from './display-precision.js';
import {createUnitView} from './unit-system.js';
import {calculate,defaults} from './labs.js';
import {sceneSVG} from './graphics.js';

const source=readFileSync(new URL('./app.js',import.meta.url),'utf8');
test('six significant digits for values and four on the drawing, including very small or large numbers',()=>{
 const v=2.9998749781623992;
 assert.equal(formatInput(v),'2.99987');
 assert.equal(formatResult(v),'2.99987');
 assert.equal(formatFigure(v),'3');
 assert.equal(formatResult(0.000000123456789),'1.23457e-7');
 assert.equal(formatResult(123456789),'1.23457e+8');
 assert.equal(formatFigure(0.9740231157),'0.974');
 assert.equal(formatResult(0),'0');
 assert.equal(formatResult(null),'—');
 assert.equal(formatInput(''),'');
 assert.equal(formatNumericText('p = 12.3456789 kPa; M₂ = 0.999999123'),'p = 12.3457 kPa; M₂ = 0.999999');
});
test('input rounding preserves the exact model value, does not solve on focus or blur, and keeps typed digits until blur',()=>{
 const exact=2.9998749781623992,control={type:'number',dataset:{},value:String(exact),blur(){this.onblur();}};
 const applied=[];
 const ctx=vm.createContext({formatInput,showDecimalDraft(){},finishDecimalDraft(){},control,applied});
 vm.runInContext(source.slice(source.indexOf('function syncDecimalValue('),source.indexOf('function syncSweep()'))+
  source.slice(source.indexOf('function parseDecimalInput('),source.indexOf('function bindBackPressureNumber('))+
  'bindDecimalEdit(control,v=>applied.push(v));',ctx);
 assert.equal(control.value,'2.99987');
 assert.equal(Number(control.dataset.decimalValue),exact);
 control.onblur();
 assert.equal(applied.length,0);
 control.value='3.141592653589793';control.oninput({});
 assert.equal(control.value,'3.141592653589793');
 assert.equal(applied[0],Math.PI);
 control.onblur();
 assert.equal(control.value,'3.14159');
 assert.equal(Number(control.dataset.decimalValue),Math.PI);
 ctx.syncDecimalValue(control,.999999999);assert.equal(control.value,'1');
 assert.equal(Number(control.dataset.decimalValue),.999999999);
 assert.equal(applied.length,1);
 const slider={type:'range',dataset:{},value:''};
 ctx.syncDecimalValue(slider,exact);assert.equal(slider.value,String(exact));
});
test('round output DOM text, export the original exact values, preserve row labels and units',()=>{
 const raw='2.9998749781623992',node={nodeType:3,textContent:raw,parentElement:{closest:()=>null}};
 const cell={childNodes:[node]};
 const document={createTreeWalker:()=>{let done=false;return {nextNode(){if(done)return false;done=true;this.currentNode=node;return true;}};}};
 const ctx=vm.createContext({formatNumericText,exactOutputText:new WeakMap(),document,NodeFilter:{SHOW_TEXT:4},Node:{TEXT_NODE:3,ELEMENT_NODE:1},cell});
 vm.runInContext(source.slice(source.indexOf('function formatOutputNumbers('),source.indexOf('const propertyLabelHTML='))+
 source.slice(source.indexOf('function displayedText('),source.indexOf('function displayedRows(')),ctx);
 ctx.formatOutputNumbers(cell);assert.equal(node.textContent,'2.99987');assert.equal(ctx.displayedText(cell),raw);
 ctx.formatOutputNumbers(cell);assert.equal(ctx.displayedText(cell),raw);
});
test('SVG label rounding never alters geometric coordinates, attributes or underlying states',()=>{
 const svg='<svg><text x="1.2345678" data-value="0.974023">M = 0.974023</text><path d="M1.2345678 2.3456789"/></svg>';
 assert.equal(formatSvgLabels(svg),'<svg><text x="1.2345678" data-value="0.974023">M = 0.974</text><path d="M1.2345678 2.3456789"/></svg>');
 const inputs={...defaults('normal'),M1:2.9998749781623992};
 const d=calculate('normal',inputs),before=JSON.stringify(d.result);
 const v=sceneSVG(d.scene,d.inputs);assert.match(v.svg,/M₁ = 3/);
 assert.equal(JSON.stringify(d.result),before);
 assert.equal(d.inputs.M1,inputs.M1);
});
test('unit conversions used for stored values and exports retain unrounded numbers',()=>{
 const u=createUnitView('US'),p=123.4567890123456;
 const converted=u.value(p,'kPa');
 assert.equal(u.text(`p = ${p} kPa`,null),`p = ${converted} psia`);
 assert.equal(u.exportData({rows:[{label:'Pressure',value:p,unit:'kPa'}]}).rows[0].value,converted);
});
