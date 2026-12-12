import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults,inputDefinitions} from './labs.js';
import {sceneSVG} from './graphics.js';
test('Analytical corner drawings retain their physical walls even with a retired schematic setting',()=>{
 for(const id of ['oblique','expansion'])for(const alpha of [-5,0,5]){
  const x={...defaults(id),alpha,cornerView:'Textbook schematic'},d=calculate(id,x),v=sceneSVG(d.scene,x);assert.equal(x.cornerView,'Textbook schematic');assert.equal(v.field.quantity,'pressure');assert.ok(!inputDefinitions(id,x).some(f=>f.key==='cornerView'));
  const wall=v.svg.match(/data-corner-wall="true" points="([^"]+)"/)[1].split(' ').map(s=>s.split(',').map(Number));assert.equal(wall.length,3);assert.equal(wall[0][1],wall[1][1]);assert.ok(wall[2][0]>wall[1][0]);assert.ok(id==='oblique'?wall[2][1]<wall[1][1]:wall[2][1]>wall[1][1]);assert.match(v.svg,/data-streamline=/);assert.match(v.svg,/data-stream-arrow="true"/);assert.match(v.svg,/clip-path="url\(#cornerGas\)"/);assert.ok(!/NaN|Infinity/.test(v.svg));
 }
});
test('Analytical contours remain available and do not change scientific wave results',()=>{
 for(const id of ['oblique','expansion']){
  const x=defaults(id),a=calculate(id,x),b=calculate(id,{...x,cornerView:'Analytical contours'});assert.deepEqual(a.result,b.result);
  for(const q of ['pressure','mach','temperature','density','speed']){
   const v=sceneSVG(b.scene,b.inputs,.001,q);assert.equal(v.field.quantity,q);assert.ok(Number.isFinite(v.field.min)&&Number.isFinite(v.field.max));assert.ok(!/NaN|Infinity/.test(v.svg));
  }
 }
});

test('Colored contours are the default, share their rainbow legend palette and recover speed ratios',()=>{
 for(const id of ['oblique','expansion']){
  const x=defaults(id);assert.equal(x.cornerView,'Analytical contours');const d=calculate(id,x),v=sceneSVG(d.scene,x,.001,'speed');assert.equal(v.field.units,'u/u₁');assert.equal(v.field.palette.length,7);const lo=Math.min(1,d.result.M2/x.M1*Math.sqrt(d.result.T)),hi=Math.max(1,d.result.M2/x.M1*Math.sqrt(d.result.T));assert.ok(Math.abs(v.field.min-lo)<1e-10&&Math.abs(v.field.max-hi)<1e-10);assert.ok(v.svg.includes(v.field.palette[0])&&v.svg.includes(v.field.palette.at(-1)));
 }
});

test('Wide fans, wall geometry, and all contour sectors remain inside the view',()=>{
 const area=points=>Math.abs(points.reduce((sum,a,i)=>{
  const b=points[(i+1)%points.length];
  return sum+a[0]*b[1]-a[1]*b[0];
 },0))/2;
 for(const theta of [75,80,90,95,104])for(const wallSide of ['Gas above wall','Gas below wall']){
  const x={...defaults('wall'),wallShape:'Expansion corner',M1:2,theta,wallSide},d=calculate('wall',x);
  for(const q of ['pressure','mach','temperature','density','speed']){
   const v=sceneSVG(d.scene,d.inputs,0,q);
   assert.equal(v.field.quantity,q);
   assert.ok(!/NaN|Infinity|undefined/.test(v.svg));
   const wall=v.svg.match(/data-corner-wall="true" points="([^"]+)"/)[1].split(' ').map(s=>s.split(',').map(Number));
   const actual=Math.atan2(wall[2][1]-wall[1][1],wall[2][0]-wall[1][0])*180/Math.PI;
   assert.ok(Math.abs(actual-theta)<1e-8);
   if(wallSide==='Gas below wall')assert.match(v.svg,/translate\(0 300\) scale\(1 -1\)/);
   if(q==='density'){
    assert.ok(v.densityCells.length>=96);
    const mask=v.densityCells[0].mask;
    const fill=v.densityCells.reduce((sum,cell)=>sum+area(cell.points),0);
    assert.ok(Math.abs(fill-area(mask))<1e-6,'Contour cells tile the gas domain');
    for(const cell of v.densityCells)for(const [x,y]of cell.points)assert.ok(x>=0&&x<=640&&y>=0&&y<=300);
   }
  }
 }
});

test('Expansion streamlines have uniform inlet spacing without near-wall duplicates',()=>{
 for(const M1 of [1,2,8,20])for(const theta of [0,15,75,95]){
  const x={...defaults('wall'),wallShape:'Expansion corner',M1,theta};
  if(theta>=inputDefinitions('wall',x).find(f=>f.key==='theta').max)continue;
  for(const wallSide of ['Gas above wall','Gas below wall']){
   const d=calculate('wall',{...x,wallSide}),v=sceneSVG(d.scene,d.inputs);
   const lines=[...v.svg.matchAll(/data-streamline="expansion" points="([^"]+)"/g)];
   assert.equal(lines.length,5);
   const heights=lines.map(match=>Number(match[1].split(' ')[0].split(',')[1]));
   const spacings=heights.slice(1).map((height,i)=>Math.abs(height-heights[i]));
   assert.ok(spacings.every(spacing=>spacing>=20&&Math.abs(spacing-spacings[0])<1e-8));
  }
 }
});

test('The retired drawing-style control is absent and old links keep analytical contours for all affected wall geometries',async()=>{
 const {ramjetPreset}=await import('./ramjet-inlet.js');
 for(const preset of [{wallShape:'Compression ramp',theta:10},{wallShape:'Expansion corner',theta:15},ramjetPreset]){
  const x={...defaults('wall'),...preset,cornerView:'Textbook schematic'};
  assert.ok(!inputDefinitions('wall',x).some(f=>f.key==='cornerView'||f.label==='Drawing style'));
  const d=calculate('wall',x);
  for(const q of ['pressure','mach','temperature','density','speed']){
   const legacy=sceneSVG(d.scene,x,0,q),normal=sceneSVG(d.scene,{...x,cornerView:'Analytical contours'},0,q);
   assert.deepEqual(legacy.field,normal.field);
   assert.equal(legacy.field.quantity,q);
   assert.equal(legacy.svg,normal.svg);
  }
 }
});
