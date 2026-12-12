import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coefficientText,frictionHTML} from './diagram-typography.js';
import {calculate,defaults} from './labs.js';
import {plotOptions} from './plot-options.js';
import {chartSVG} from './graphics.js';
test('Native selects retain plain-text values, and their font contains only friction subscript glyphs',()=>{
 const css=readFileSync(new URL('./friction-notation.css',import.meta.url),'utf8');
 const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 assert.match(html,/\.\/friction-notation\.css\?v=/);
 assert.match(css,/unicode-range: U\+1D05, U\+A730/);
 assert.match(css,/select, select option, select optgroup/);
 assert.match(css,/data:font\/woff;base64,/);
 assert.equal(coefficientText('f_D L*/D'),'fᴅ L*/D');
 assert.equal(coefficientText('Friction factor fᴅ'),'Friction factor fᴅ');
 assert.equal(frictionHTML('fᴅ = 4fꜰ'),'f<sub>D</sub> = 4f<sub>F</sub>');
 assert.equal(frictionHTML('Diameter D; CD nozzle'),'Diameter D; CD nozzle');
});
test('Fanno chart axis gets a real subscript and solver notation remains unchanged',()=>{
 const d=calculate('fanno',defaults('fanno'));
 const plot=plotOptions(d).find(p=>p.chart.ylabel==='fᴅL*/D');
 assert.ok(plot);
 assert.match(chartSVG(plot.chart).svg,/f<tspan baseline-shift="sub" font-size="75%">D<\/tspan>L\*\/D/);
 assert.equal(plot.chart.ylabel,'fᴅL*/D');
});
