import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {sceneSVG} from './graphics.js';
import {sectionView} from './section-scene.js';
import {homeCamera} from './scene-3d.js';
import {pointInPolygon} from './region-labels.js';
import {cfdCase} from './cfd-cases.js';
import {buildMesh} from './cfd-mesh.js';
import {cfdPicture,straight} from './cfd-view.js';

const points=text=>text.split(' ').map(p=>p.split(',').map(Number)),of=(svg,key)=>points(svg.match(new RegExp(`${key}="[^"]*" points="([^"]*)"`))[1]),deg=a=>a*180/Math.PI;
const corner=(theta,M1,more={})=>{const x={...defaults('wall'),wallShape:'Expansion corner',theta,M1,...more};let data=null;try{data=calculate('wall',x);}catch{}return cfdCase('wall',x,data);};
const same=(problem,level=0)=>{const mesh=buildMesh(problem.mesh,level),[r,u,v,p]=problem.start,all=x=>new Float64Array(mesh.cells).fill(x);return {mesh,r:all(r),u:all(u),v:all(v),p:all(p)};};

test('a line keeps its corners, also where many nodes lie in one of them',()=>{
 assert.deepEqual(straight([[0,0],[1,0],[2,0],[2,0],[2,0],[3,-1],[4,-2]]),[[0,0],[2,0],[4,-2]]);
 assert.deepEqual(straight([[0,0],[1,0],[2,0]]),[[0,0],[2,0]]);
 assert.deepEqual(straight([[0,0],[1,1]]),[[0,0],[1,1]]);
});
test('the wall of an expansion corner turns in the picture as it does in the calculation, and the gas fills the picture',()=>{
 for(const [theta,M1,below] of [[1,2],[5,2],[12,1.2],[12,4],[20,2],[20,2,true],[33,3],[45,2],[60,2],[60,4],[75,2],[90,2],[110,1.2]]){
  const problem=corner(theta,M1,below?{wallSide:'Gas below wall'}:{}),name=`${theta}° at M ${M1}${below?' below':''}`;
  for(const field of [same(problem),{mesh:buildMesh(problem.mesh,1)}]){
   const {svg,probe}=cfdPicture(problem,field),wall=of(svg,'data-cfd-rim'),gas=of(svg,'data-cfd-gas'),up=below?-1:1;
   assert.equal(wall.length,3,name);assert.equal(wall[0][1],wall[1][1],name);assert.ok(Math.abs(deg(Math.atan2(up*(wall[2][1]-wall[1][1]),wall[2][0]-wall[1][0]))-theta)<.4,name);
   const [x0,x1]=[0,1].map(k=>Math[k?'max':'min'](...gas.map(p=>p[0]))),[y0,y1]=[0,1].map(k=>Math[k?'max':'min'](...gas.map(p=>p[1]))),[top,low]=below?[y1,y0]:[y0,y1],has=([x,y])=>gas.some(p=>Math.hypot(p[0]-x,p[1]-y)<.05);
   assert.ok(has([x0,top])&&has([x1,top]),`${name}: level at the outer side`);assert.ok(gas.filter(p=>Math.abs(p[0]-x1)<.05).length>=2&&gas.filter(p=>Math.abs(p[1]-top)<.05).length>=2,`${name}: an upright edge`);assert.ok((y1-y0)<=360.1&&(x1-x0)<=600.1&&Math.max((y1-y0)/360,(x1-x0)/600)>.99,name);
   assert.ok(wall.every(([x,y])=>x>=x0-.02&&x<=x1+.02&&y>=y0-.02&&y<=y1+.02)&&Math.abs(wall[2][1]-low)<.05,`${name}: the wall ends at the edge of the picture`);
   for(const m of svg.matchAll(/data-cfd-region="(\d)" points="([^"]*)"/g))for(const [x,y] of points(m[2]))assert.ok(x>=x0-.02&&x<=x1+.02&&y>=y0-.02&&y<=y1+.02,`${name}: region ${m[1]}`);
   assert.match(svg,/M₁ = /);if(!probe){assert.match(svg,/data-cfd-mesh="true"[^>]*clip-path="url\(#cfdMeshWindow\)"/);continue;}
   for(let i=0;i<=24;i++)for(let j=0;j<=16;j++){const q=[x0+(x1-x0)*(.01+.98*i/24),y0+(y1-y0)*(.01+.98*j/16)],clear=[[3,0],[-3,0],[0,3],[0,-3],[0,0]].every(([a,b])=>pointInPolygon([q[0]+a,q[1]+b],gas));if(clear)assert.ok(Math.abs(probe(...q)?.value-M1)<1e-4,`${name}: no gas at ${q.map(Math.round)}`);}
   assert.equal([...svg.matchAll(/data-analytical-wave="fan"/g)].length,2,`${name}: first and last wave`);
  }
 }
});
test('every angle of an expansion corner has its name beside its arc, clear of the others',()=>{
 let named=0;
 for(const M1 of [1,1.2,1.5,2,3,5])for(const theta of [2,5,10,20,45,60,90]){
  const x={...defaults('expansion'),M1,theta};let scene;try{scene=calculate('expansion',x).scene;}catch{continue;}if(!scene.M2)continue;
  const {svg}=sceneSVG(scene,x),origin=svg.match(/data-corner-wall="true" points="\S+ ([\d.]+),([\d.]+)/).slice(1).map(Number);
  const texts=[...svg.matchAll(/<text style="stroke:#ffffff;[^>]*>(θ|μ₁|μ₂)</g)].map(m=>({name:m[1],x:+m[0].match(/ x="([^"]+)"/)[1]-origin[0],y:origin[1]-(+m[0].match(/ y="([^"]+)"/)[1]-4)})),of=name=>texts.find(t=>t.name===name),at=t=>Math.atan2(t.y,t.x);
  const turn=theta*Math.PI/180,mu=M=>Math.asin(1/M),text=`M ${M1}, ${theta}°`;
  assert.equal(new Set(texts.map(t=>t.name)).size,texts.length,text);assert.ok(of('θ'),text);
  assert.ok(at(of('θ'))>-turn&&at(of('θ'))<0,text);
  if(of('μ₁'))assert.ok(at(of('μ₁'))>0&&at(of('μ₁'))<mu(M1),text);if(of('μ₂'))assert.ok(at(of('μ₂'))>-turn&&at(of('μ₂'))<mu(scene.M2)-turn,text);
  assert.equal(!!of('μ₁'),mu(M1)>.25,`${text}: there is room for μ₁`);
  for(const [i,a] of texts.entries())for(const b of texts.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>20,`${text}: ${a.name} and ${b.name}`);
  named+=texts.length===3;
 }
 assert.ok(named>=18,`all three names in ${named} cases`);
});
test('the turning angle of an expansion can be read on dark colours, and the model draws its light lines once',()=>{
 for(const theta of [5,20,60]){
  const x={...defaults('expansion'),theta},d=calculate('expansion',x),view=sceneSVG(d.scene,x);
  assert.equal([...view.svg.matchAll(/data-angle-rim="true"/g)].length,3);assert.match(view.svg,/<text style="stroke:#ffffff;[^"]*paint-order:stroke"[^>]*>θ</);
  const solid=sectionView(view,homeCamera,{kind:'expansion'}).svg;assert.ok(!solid.includes('data-angle-rim'));assert.equal([...solid.matchAll(/stroke="#ffffff" stroke-width="2\.8" stroke-opacity="\.6"/g)].length,theta===60?5:4,'three arcs, the direction of the inlet stream, and at 60° the line to the number of a narrow region');
 }
});
