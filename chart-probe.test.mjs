import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {chartProbePoint,nearestChartPoint} from './chart-probe.js';
import {chartSVG} from './graphics.js';
import {createUnitView} from './unit-system.js';
const screenPoint=(a,x,y)=>[a.L+(x-a.xmin)/(a.xmax-a.xmin)*(a.W-a.L-a.R),a.H-a.B-(y-a.ymin)/(a.ymax-a.ymin)*(a.H-a.T-a.B)];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10*Math.max(1,Math.abs(b)),`${a} != ${b}`);
test('Chart pointer distinguishes both sides of a discontinuity and identifies curves',()=>{
 const chart={title:'Test',xlabel:'x',ylabel:'p',zeroBaseline:false,series:[{name:'Pressure',points:[[0,1],[.5,1],[.5,4],[1,4]]},{name:'Other',points:[[.25,2]]}]},a=chartSVG(chart).axis;
 for(const y of [1,4]){const v=chartProbePoint(chart,a,...screenPoint(a,.5,y));assert.equal(v.x,.5);assert.equal(v.y,y);assert.equal(v.name,'Pressure');}
 assert.equal(chartProbePoint(chart,a,...screenPoint(a,.25,2)).name,'Other');
 assert.equal(nearestChartPoint({series:[{points:[]}]},a,0,0),null);
});

const heatmapChart={title:'Pressure map',xlabel:'Position x (m)',ylabel:'Time t (ms)',
 xRange:[-2,2],yRange:[0,10],series:[{name:'Shock',points:[[0,0],[2,10]]}],
 heatmap:{left:-2,right:2,end:10,rows:[[0,.5],[.5,1]],field:{label:'Pressure',unit:'kPa',min:100,max:1600}}};
function probe(chart,x,y){
 const a=chartSVG(chart).axis;
 return chartProbePoint(chart,a,...screenPoint(a,x,y));
}
test('The x–t probe interpolates logarithmic colors at the pointer instead of selecting a wave point',()=>{
 const v=probe(heatmapChart,0,5);
 near(v.x,0);near(v.y,5);near(v.field.value,400);
 assert.equal(v.field.unit,'kPa');
 near(probe(heatmapChart,-1,2.5).field.value,100*16**.125);
 assert.equal(probe(heatmapChart,2.1,5),null);
 const map=heatmapChart.heatmap;
 const uniform={...heatmapChart,heatmap:{...map,field:{label:'Density',unit:'kg/m³',min:1.5,max:1.5}}};
 assert.deepEqual(probe(uniform,0,5).field,{label:'Density',unit:'kg/m³',value:1.5});
});

test('Transposed US maps convert coordinate and contour units',()=>{
 const {heatmap}=heatmapChart,u=createUnitView('US');
 const swapped={...heatmapChart,xlabel:'Time t (ms)',ylabel:'Position x (m)',xRange:[0,10],yRange:[-2,2],
  series:[{name:'Shock',points:[[0,0],[10,2]]}],heatmap:{...heatmap,transposed:true}};
 for(const field of [heatmap.field,{label:'Density',unit:'kg/m³',min:1,max:4}]){
  const chart=u.plot({chart:{...swapped,heatmap:{...swapped.heatmap,field}}}).chart;
  const x=2.5,y=u.value(-1,'m'),v=probe(chart,x,y);
  near(v.x,x);near(v.y,y);
  assert.equal(v.field.unit,u.label(field.unit));
  near(v.field.value,u.value(field.min*(field.max/field.min)**.125,field.unit));
 }
});

test('The moving-piston map hides the probe outside the gas and samples the shifted mesh inside',()=>{
 const chart={...heatmapChart,xRange:[0,4],heatmap:{...heatmapChart.heatmap,left:0,right:4,leftFractions:[0,.5]}};
 assert.equal(probe(chart,.5,5),null);
 near(probe(chart,1.75,5).field.value,200);
 near(probe(chart,3.25,5).field.value,800);
});

test('Touch holds both plot and field probes until a new tap or gesture dismisses them',()=>{
 const source=readFileSync(new URL('./app.js',import.meta.url),'utf8');
 let pointerDown;
 const context=vm.createContext({document:{addEventListener(type,listener){assert.equal(type,'pointerdown');pointerDown=listener;}}});
 vm.runInContext(source.slice(source.indexOf('let touchedProbe;'),source.indexOf('function bindProbe(a,')),context);
 const bind=()=>{
  const child={},target={contains:node=>node===child},box={hidden:true};
  context.bindProbePointer(target,box,()=>{box.hidden=false;},()=>{box.hidden=true;});
  return {child,target,box};
 };
 const chart=bind(),field=bind(),touch={pointerType:'touch'},mouse={pointerType:'mouse'};
 chart.target.onpointerdown(touch);
 chart.target.onpointerleave(touch);
 assert.equal(chart.box.hidden,false);
 pointerDown({target:chart.child});
 assert.equal(chart.box.hidden,false);
 pointerDown({target:field.child});
 assert.equal(chart.box.hidden,true);
 field.target.onpointerdown(touch);
 field.target.onpointerleave(touch);
 assert.equal(field.box.hidden,false);
 field.target.onpointercancel(touch);
 assert.equal(field.box.hidden,true);
 field.target.onpointermove(mouse);
 field.target.onpointerleave(mouse);
 assert.equal(field.box.hidden,true);
});
