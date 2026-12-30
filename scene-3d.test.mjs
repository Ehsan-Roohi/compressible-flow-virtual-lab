import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {sceneSVG,finiteTubeFlowView} from './graphics.js';
import {fannoExamples} from './fanno-examples.js';
import {rayleighBookInputs} from './rayleigh-book.js';
import {reservoirExamples} from './reservoir-examples.js';
import {finiteTubeMode} from './finite-tube.js';
import {coneGeometry,probeCone} from './cone-probe.js';
import {pressureSweepPlan} from './sweep.js';
import {homeCamera,readDrawing,buildScene,drawScene,solidView} from './scene-3d.js';

const RAD=Math.PI/180,cameras=[homeCamera,{yaw:35,pitch:10},{yaw:-64,pitch:64},{yaw:0,pitch:4},{yaw:60,pitch:40}];
const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t*Math.max(1,Math.abs(a),Math.abs(b)),`${a} != ${b}`);
const words=svg=>readDrawing(svg).texts.map(t=>t.plain.trim()).filter(t=>t&&!['x','y','z'].includes(t)).sort();
const run=(id,x={},quantity='pressure')=>{const d=calculate(id,{...defaults(id),...x});return {d,view:sceneSVG(d.scene,d.inputs??{...defaults(id),...x},.001,quantity)};};
const jet=x=>({nozzleView:'Nozzle + external waves',...x});
const jets=[.001,.02,.0473,.1067,.3,.5,.7,.97,1].map(backRatio=>jet({backRatio})).concat([.3,.8].map(backRatio=>jet({backRatio,nozzleType:'Converging'})),jet({backRatio:.005,areaRatio:12}));
const sections=()=>[
 ...['normal','rayleigh','fanno','heat-friction','nozzle','cone'].map(id=>[id,{...run(id)}]),
 ...fannoExamples.map(e=>['fanno',run('fanno',e.inputs)]),
 ...Object.values(rayleighBookInputs).map(x=>['rayleigh',run('rayleigh',x)]),
 ...reservoirExamples.map(([,x])=>['rayleigh',run('rayleigh',x.inputs??x)]),
 ...jets.map(x=>['nozzle',run('nozzle',x)]),
];

test('Every solid picture keeps all words of its section at every angle',()=>{
 let drawn=0;
 for(const [id,{d,view}] of sections()){
  const kind=d.scene.kind,expected=words(view.svg);
  for(const camera of cameras)for(const narrow of [false,true]){
   const solid=solidView(view,camera,{kind,narrow});
   assert.ok(solid,`${id} ${kind} has a solid picture`);drawn++;
   assert.deepEqual(words(solid.svg),expected);
   assert.doesNotMatch(solid.svg,/NaN|Infinity|undefined|null/);
   assert.equal((solid.svg.match(/data-solid-picture/g)??[]).length,1);
  }
 }
 assert.ok(drawn>150);
});
test('Turning a solid picture gives the picture of the new angle and leaves the section view as it was',()=>{
 const {d,view}=run('fanno'),before=view.svg,solid=solidView(view,homeCamera,{kind:d.scene.kind}),body=svg=>svg.split('<g data-solid-picture="">')[1].split('</g></svg>')[0];
 assert.equal(solid.turn(cameras[1]),body(solidView(view,cameras[1],{kind:d.scene.kind}).svg));
 assert.equal(solid.turn(homeCamera),body(solid.svg));assert.equal(view.svg,before);assert.equal(solid.field,view.field);
});
test('Drawings without a round or rectangular device stay plane',()=>{
 for(const id of ['wall','airfoil','nozzle-design']){const {d,view}=run(id);assert.equal(solidView(view,homeCamera,{kind:d.scene.kind}),null);}
});
test('The finite tube is solid at every time and its size does not change while the waves run',()=>{
 const d=calculate('tube',{...defaults('tube'),tubeDomain:finiteTubeMode}),end=d.result.end??.01,sizes=new Set();
 for(const part of [0,.05,.2,.4,.6,.8,1]){
  const view=finiteTubeFlowView(d.result,d.inputs,part*end),scene=buildScene(view.svg,{kind:d.scene?.kind,diaphragm:320});assert.ok(scene);
  assert.deepEqual(words(solidView(view,homeCamera,{diaphragm:320}).svg),words(view.svg));
  sizes.add(drawScene(scene,homeCamera,{}).cam.scale.toFixed(6));
 }
 assert.equal(sizes.size,1);
});
test('The pointer on the coloured wall reads the value of its station in the section',()=>{
 for(const id of ['rayleigh','heat-friction'])for(const [ratio,b] of [[null,1],[1.6,1.6]])for(const camera of cameras){
  const {d,view}=run(id),solid=solidView(view,camera,{kind:d.scene.kind,ratio}),scene=buildScene(view.svg,{kind:d.scene.kind,ratio}),{cam}=drawScene(scene,camera,{});
  const r=55,middle=Math.atan2(cam.facing(0,1,0),cam.facing(0,0,1))/RAD+180;let read=0;
  assert.equal(typeof view.probe,'function');
  for(const x of [150,260,400,520,650]){
   const expected=view.probe(x,160);if(!expected)continue;
   // the point of the wall that lies straight behind the axis is always seen through the opening
   const [y,z]=ratio?[Math.max(-r,Math.min(r,-r*b*Math.tan((middle-180)*RAD))),-r*b]:[r*Math.sin(middle*RAD),r*Math.cos(middle*RAD)];
   if(ratio&&Math.abs(y)>=r)continue;
   near(solid.probe(...cam.point(x,y,z)).value,expected.value,1e-5);read++;
   // the metal in front of the wall gives no value: a point in the middle of what is seen of the lower front side
   const low=(middle-270)*RAD/2;
   assert.equal(solid.probe(...cam.point(x,...(ratio?[-.6*r,r*b+9]:[(r+9)*Math.sin(low),(r+9)*Math.cos(low)]))),null);
  }
  if(!ratio)assert.ok(read>2);
  assert.equal(solid.probe(2,2),null);
 }
 assert.equal(solidView(run('fanno').view,homeCamera,{kind:'duct'}).probe,undefined);
});
test('The pointer on the two cut faces of the cone finds the point of the section again',()=>{
 const {d,view}=run('cone'),x=d.inputs??defaults('cone'),g=coneGeometry(d.result),scene=buildScene(view.svg,{kind:'cone'});
 for(const camera of cameras){
  const {cam}=drawScene(scene,camera,{});let read=0;
  for(const part of [.3,.6,.95])for(const state of [d.result.history[0],d.result.history[Math.floor(d.result.history.length/2)],d.result.history.at(-2)]){
   const dx=part*g.length,h=dx*Math.tan(state.theta);
   for(const [point,y] of [[[g.x+dx,h,0],g.y-h],[[g.x+dx,0,h],g.y+h]]){
    const at=scene.section(cam,...cam.point(...point));if(!at)continue;
    near(at.x,g.x+dx);near(at.y,y);read++;
    const v=probeCone(d.result,x,at.x,at.y);if(v){near(v.p,state.p,1e-4);near(v.M,state.M,1e-4);}
   }
  }
  assert.ok(read>=16,`${read} of 18 points are seen`);
  assert.equal(scene.section(cam,...cam.point(g.x-30,5,0)),null);
 }
});
test('The metal cone hides what stands behind it',()=>{
 const {d,view}=run('cone',{thetaCone:35,M:4}),g=coneGeometry(d.result),scene=buildScene(view.svg,{kind:'cone'}),t=Math.tan(d.result.history.at(-1).theta);let hidden=0;
 for(const camera of [...cameras,{yaw:-64,pitch:4},{yaw:-50,pitch:8}]){
  const {cam}=drawScene(scene,camera,{}),v=[-cam.cb*cam.sa,cam.sb,cam.cb*cam.ca];
  for(const part of [.2,.5,.8])for(const more of [1.02,1.05,1.12]){
   const dx=part*g.length,h=dx*t*more,P=[g.x+dx,h,0];let covered=false;
   for(let s=.05;s<900;s+=.05){const a=P[0]+s*v[0]-g.x;if(a<=0||a>=g.length)break;if(Math.hypot(P[1]+s*v[1],P[2]+s*v[2])<a*t-1e-6){covered=true;break;}}
   assert.equal(scene.section(cam,...cam.point(...P))===null,covered);hidden+=covered;
  }
 }
 assert.ok(hidden>0);
});
test('The pointer reads the jet and the wall of the nozzle as in the section',()=>{
 for(const x of [{backRatio:.0473},{backRatio:.1067},{backRatio:.7}])for(const camera of cameras){
  const {d,view}=run('nozzle',jet(x)),solid=solidView(view,camera,{kind:d.scene.kind}),{cam}=drawScene(buildScene(view.svg,{kind:d.scene.kind}),camera,{});let read=0,hidden=0;
  for(const px of [285,300,330,355])for(const py of [112,130,150,170,188]){
   const expected=view.probe(px,py);if(!expected)continue;
   const value=solid.probe(...cam.point(px,150-py,0));
   if(value===null){hidden++;assert.ok(cam.sa>0&&py>150,'only the lower half can stand behind the exit');}else{near(value.value,expected.value,1e-5);read++;}
  }
  assert.ok(read>=6,`${read} points read, ${hidden} hidden`);assert.equal(solid.probe(2,2),null);
  // the roof of the jet, away from the exit
  const edge=d=>{let y=0;while(view.probe(d,150-y-.5))y+=.5;return y;},far=340;
  if(edge(far)>0&&cam.sa<0)near(solid.probe(...cam.point(far,edge(far),-20)).value,view.probe(far,150-edge(far)+1).value,1e-3);
  if(Math.abs(camera.yaw)<40&&camera.pitch<25)near(solid.probe(...cam.point(200,0,-50)).value,view.probe(200,150).value,1e-3);
 }
});
test('The device stays where it is as long as only its flow changes',()=>{
 const stops=pressureSweepPlan(defaults('nozzle')).milestones.map(m=>m.pressure),pressures=stops.flatMap((p,i)=>i?[(p+stops[i-1])/2,p]:[p]).slice(0,-1);assert.ok(stops.length>7);
 for(const [state,narrow] of [[{},false],[jet({}),false],[{},true],[jet({}),true]]){
  let size;const seen=new Set();
  for(const backRatio of pressures){
   const {d,view}=run('nozzle',{...state,backRatio}),solid=solidView(view,homeCamera,{kind:d.scene.kind,narrow,keep:size});
   size=solid.size;seen.add(size.scale.toFixed(6)+size.at.map(v=>v.toFixed(1)));assert.deepEqual(words(solid.svg),words(view.svg));
  }
  assert.ok(seen.size<=2,`${JSON.stringify(state)} ${narrow} ${[...seen].join(' ')}`);
 }
 const {d,view}=run('nozzle',jet({backRatio:.0473})),options={kind:d.scene.kind},fresh=solidView(view,homeCamera,options),small={...fresh.size,scale:fresh.size.scale*.9},kept=solidView(view,homeCamera,{...options,keep:small});
 assert.equal(kept.size.scale,small.scale);assert.ok(fresh.svg.includes(kept.turn(homeCamera)),'a turn finds the best size again');
 const other=run('nozzle',jet({backRatio:.0473,areaRatio:5})).view,size=keep=>solidView(other,homeCamera,{...options,keep}).size.scale;
 assert.equal(size(small),size(null),'another device gets its own size');assert.equal(size({...small,playing:true}),small.scale,'but not while a case plays');
});
test('Every property that a lab offers has a solid picture with the words of its section',()=>{
 const seen={};
 for(const [id,x] of [['normal'],['rayleigh'],['fanno'],['heat-friction'],['nozzle'],['nozzle',jet({backRatio:.02})],['cone']]){
  const options=run(id,x).view.field?.options??[];assert.ok(options.length>1,id);
  for(const quantity of options){
   const {d,view}=run(id,x,quantity),solid=solidView(view,homeCamera,{kind:d.scene.kind});
   if(quantity==='schlieren'){assert.equal(solid,null);continue;}
   assert.ok(solid,`${id} ${quantity}`);assert.deepEqual(words(solid.svg),words(view.svg));
   (seen[id]??=new Set()).add(solid.svg.replace(/>[^<]*</g,'><'));
  }
  if(id!=='normal')assert.ok(seen[id].size>1,`the colours of ${id} follow the property`); // the section of a normal shock has one colour on each side
 }
});
