import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {sceneSVG} from './graphics.js';
import {chapter6BookExamples,supercriticalSpikeExample,regularObliqueReflectionExamples} from './chapter6-book.js';
import {trackingPreset,regularReflectionExample} from './wave-tracker.js';
import {wallCornerReflectionPreset} from './wall-corner-reflection.js';
import {multiRampProblemPreset} from './multi-ramp-inlet.js';
import {nozzleMocExamples} from './nozzle-moc.js';
import {wedgeBaseModels} from './wedge-cone.js';
import {homeCamera,readDrawing,textWidth} from './scene-3d.js';
import {createCamera} from './solid-view.js';
import {sectionView,sectionKinds} from './section-scene.js';

const cameras=[homeCamera,{yaw:35,pitch:10},{yaw:-64,pitch:64},{yaw:0,pitch:4},{yaw:60,pitch:40},{yaw:-55,pitch:35}];
const words=svg=>readDrawing(svg).texts.map(t=>t.plain.trim()).filter(t=>t&&!['x','y','z'].includes(t)).sort();
const book=lab=>chapter6BookExamples.filter(e=>e.lab===lab),ramps=(more={})=>({...multiRampProblemPreset,inletLowerSegments:[{angle:7,length:.5},{angle:15,length:.5}],...more});
const channel={wallShape:'Custom wall',boundaryMode:'Channel',channelSolver:'Method of characteristics',M1:3,channelHeight:1,wallSegments:[{angle:-8,length:6}],upperWallSegments:[{angle:8,length:6}],mocResolution:81,mocStation:1,mocLines:'Shown'};
const wedge={bodyGeometry:'Wedge',fluid:'Air',M:3,thetaCone:15,p1:7,T1:217,temperatureInput:'Static temperature',inletPressureType:'Static pressure',wedgeAlpha:0,nearbyWall:'None'},beside=wall=>({...regularObliqueReflectionExamples.cone.inputs,nearbyWall:wall});
// [lab, inputs, number of blocks]
const cases=[
 ...book('wall').map(e=>['wall',e.inputs]),...['reflection','shock-fan','fans',regularReflectionExample].map(name=>['wall',trackingPreset(name),2]),['wall',regularObliqueReflectionExamples.wall.inputs,2],['wall',wallCornerReflectionPreset],
 ['wall',supercriticalSpikeExample.inputs,3],['wall',ramps(),2],['wall',ramps({inletTerminal:'Wall reflections'}),2],['wall',ramps({inletFlowSide:'Flow below wedge'}),2],['wall',ramps({inletFlowSide:'Both sides'}),3],['wall',channel,2],
 // a ramp that turns away from the gas first
 ['wall',ramps({inletLowerSegments:[{angle:-10,length:.5},{angle:15,length:.5}]}),2],
 ['wall',{...book('wall')[1].inputs,wallSide:'Gas below wall'},1],['wall',{...book('wall')[5].inputs,wallSide:'Gas below wall'},1],['wall',{wallShape:'Custom wall',boundaryMode:'Single wall',wallSide:'Gas above wall',M1:3,wallSegments:[{angle:0,length:.5},{angle:10,length:1},{angle:-5,length:1}]},1],
 ...book('airfoil').map(e=>['airfoil',e.inputs,1]),['airfoil',{},1],['airfoil',{airfoilMethod:'Linearized theory'},1],
 ['cone',wedge,1],['cone',{...wedge,wedgeAlpha:8},1],['cone',{...wedge,wedgeBaseModel:wedgeBaseModels.expansion,wedgeWakeAngle:15},1],['cone',beside('Below wedge'),2],['cone',beside('Above wedge'),2],['cone',beside('Both walls'),3],
 // here the body hides the place of a region number or of a shock angle already at first sight
 ['wall',ramps({inletFlowSide:'Both sides',M1:7.76}),3],['wall',ramps({inletFlowSide:'Both sides',M1:12.51}),3],['cone',{...wedge,M:5,nearbyWall:'Below wedge'},2],['airfoil',{...book('airfoil')[1].inputs,diamondFrontAngle:37.8,lowerSegments:[{angle:-4.2,length:1.49},{angle:5.6,length:1.37}]},1],
 ...nozzleMocExamples.slice(0,2).map(e=>['nozzle-design',e.inputs,2]),['nozzle-design',{},2],
 ...[.0473,.02,.1067].map(backRatio=>['nozzle',{nozzleView:'External waves',backRatio},1]),
];
function run([lab,x,blocks],quantity='pressure'){
 const inputs={...defaults(lab),...x},d=calculate(lab,inputs),scene=d.result.tracking?d.result.finalStreamMatch?{kind:'shockFanReference',...d.result.finalStreamMatch}:{kind:'wall',...d.result}:d.scene;
 return {name:`${lab} ${scene.kind}`,kind:scene.kind,blocks,d,scene,inputs:d.inputs??inputs,view:sceneSVG(scene,d.inputs??inputs,.001,quantity)};
}
const all=cases.map(c=>run(c)),parts=svg=>({back:svg.split('<g data-solid-part="back">')[1].split('</g><g data-solid-part="plane"')[0],plane:/data-solid-part="plane" transform="([^"]+)"/.exec(svg)[1],front:svg.split('<g data-solid-part="front">')[1].split('</g></g></svg>')[0]});
const matrixOf=text=>/matrix\(([^)]+)\)/.exec(text)[1].split(' ').map(Number),to=([a,b,c,d,e,f],x,y)=>[a*x+c*y+e,b*x+d*y+f];
const list=text=>text.trim().split(/[\s,]+/).map(Number).reduce((l,v,i,all)=>i%2?l:[...l,[v,all[i+1]]],[]);
// areas of a drawing with their colours: polygons and paths of straight lines
const outlines=svg=>[...svg.matchAll(/<(polygon|path)\b([^>]*)>/g)].flatMap(([,tag,own])=>{
 const fill=/\bfill="([^"]+)"/.exec(own)?.[1],text=/\b(?:points|d)="([^"]+)"/.exec(own)?.[1]??'';if(tag==='path'&&/[^MLZ\d\s.,e-]/.test(text))return [];
 return [{fill,text,parts:(tag==='path'?text.split('M').filter(Boolean):[text]).map(t=>list(t.replace(/[LZ]/g,' ')))}];
});
const distance=(p,l)=>Math.min(...l.map((a,i)=>{const b=l[(i+1)%l.length],d=[b[0]-a[0],b[1]-a[1]],f=Math.max(0,Math.min(1,((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/(d[0]**2+d[1]**2||1)));return Math.hypot(p[0]-a[0]-f*d[0],p[1]-a[1]-f*d[1]);}));
const covers=(area,p)=>area.parts.filter(l=>inside(p,l)).length%2===1;
const inside=([x,y],list)=>{let odd=false;for(let i=0,j=list.length-1;i<list.length;j=i++){const [a,b]=list[i],[c,d]=list[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd;}return odd;};

test('Ramps, walls, bodies and nozzle contours stand as blocks at their section, with all its words',()=>{
 const seen=new Set();
 for(const {name,kind,blocks,view} of all)for(const narrow of [false,true]){
  const solid=sectionView(view,homeCamera,{kind,narrow});assert.ok(solid,`${name} has a solid picture`);seen.add(kind);
  assert.deepEqual(words(solid.svg),words(view.svg),name);assert.doesNotMatch(solid.svg,/NaN|Infinity|undefined|null/);
  assert.equal((solid.svg.match(/data-solid-picture/g)??[]).length,1);assert.match(solid.svg,narrow?/viewBox="0 0 600 430"/:/viewBox="0 0 800 430"/);
  const faces=(solid.svg.match(/<linearGradient id="section-(steel|cut)-/g)??[]).length;assert.ok(faces>0,name);if(blocks)assert.equal(faces,blocks,`${name}: blocks`);
 }
 seen.add('cfd');assert.deepEqual([...seen].sort(),[...sectionKinds].sort()); // the CFD pictures are tested in cfd-cases.test.mjs
});
test('Two drawings side by side, a close-up of an event and every other kind stay plane',()=>{
 for(const c of [['wall',{...channel,channelSolver:'Compare both'}],['cone',{...wedge,bodyGeometry:'Compare both'}],['rayleigh',{}],['nozzle',{}],['cone',{}]]){const {kind,view}=run(c);assert.equal(sectionView(view,homeCamera,{kind}),null);}
 // without an attached shock the drawing of an inlet has no ramp
 {const {kind,view}=run(['wall',ramps({M1:1.0024,inletTerminal:'Wall reflections'})]);assert.equal(kind,'multiRampInlet');assert.equal(sectionView(view,homeCamera,{kind}),null);}
 // a reflection that ends the calculation is shown with a schematic of its own below the channel
 const {view}=run(['wall',{...regularObliqueReflectionExamples.wall.inputs,wallSegments:[{angle:12.8,length:1.7}],upperWallSegments:[{angle:0,length:1.65}]}]);
 assert.match(view.svg,/data-local-reflection-schematic/);assert.equal(sectionView(view,homeCamera,{kind:'wall'}),null);
});
test('The coloured section in the model is the finished drawing',()=>{
 let beside=0,ended=0;
 for(const {name,kind,view} of all){
  const before=view.svg,solid=sectionView(view,homeCamera,{kind}),plane=solid.svg.split('data-solid-part="plane"')[1].split('<g data-solid-part="front">')[0],drawn=new Set(outlines(plane).map(o=>o.fill+o.text)),areas=outlines(view.svg).filter(o=>o.fill?.startsWith('#'));
  // only the outlines of the solids themselves are missing: they are steel now
  const missing=areas.filter(o=>!drawn.has(o.fill+o.text)),greys=o=>{const c=[1,3,5].map(i=>parseInt(o.fill.slice(i,i+2),16));return Math.max(...c)-Math.min(...c)<82;};
  assert.ok(areas.length-missing.length>=(kind==='jet'?0:1)&&missing.length<=(kind==='multiRampInlet'?6:3)&&missing.every(greys),`${name}: ${missing.map(o=>o.fill)}`);
  assert.equal(view.svg,before);assert.equal(solid.field,view.field);assert.equal(solid.label,view.label);
  // the ruler of an airfoil and the lines to numbers beside the section stay whole; waves that were drawn far beyond the section end there
  for(const [text] of view.svg.matchAll(/<line [^>]*stroke="(?:#a5b1b7|#263c4d)"[^>]*>/g)){assert.ok(plane.includes(text),`${name} ${text}`);beside++;}
  const far=svg=>[...svg.replace(/<clipPath[\s\S]*?<\/clipPath>/g,'').matchAll(/<(?:line|path) [^>]*stroke="(?:black|#0{3,6}|#477caa|#8baec9)"[^>]*>/g)].filter(m=>[...m[0].matchAll(/(?:[xy][12]="|[ML ,])(-?\d[\d.]*)/g)].some(v=>Number(v[1])<-5||Number(v[1])>820)).length;
  assert.equal(far(plane),0,name);ended+=far(view.svg);
 }
 assert.ok(beside>30&&ended>30,`${beside} ${ended}`);
});
test('Turning a section gives the picture of the new angle',()=>{
 for(const {name,kind,view} of all.filter((c,i)=>i%4===0)){
  const solid=sectionView(view,homeCamera,{kind}),home=parts(solid.svg);
  for(const camera of cameras)assert.deepEqual(solid.turn(camera),parts(sectionView(view,camera,{kind}).svg),name);
  assert.deepEqual(solid.turn(homeCamera),home);
 }
});
test('Every word stays inside the picture at every angle',()=>{
 for(const {name,kind,view} of all)for(const narrow of [false,true]){
  const solid=sectionView(view,homeCamera,{kind,narrow}),W=narrow?600:800;
  for(const camera of cameras){
   const {back,plane,front}=solid.turn(camera);assert.doesNotMatch(back+plane+front,/NaN|Infinity|undefined|null/,name);
   for(const m of front.matchAll(/<text x="([^"]+)" y="([^"]+)" text-anchor="(\w+)"(?: font-size="([^"]+)")?[^>]*>([\s\S]*?)<\/text>/g)){
    if(m[5].includes('<tspan'))continue;
    const x=Number(m[1]),y=Number(m[2]),w=textWidth(m[5].replace(/<[^>]*>/g,''),Number(m[4]??11)),left=x-{start:0,middle:.5,end:1}[m[3]]*w;
    assert.ok(y>7&&y<=430&&left>-3&&left+w<W+3||front.lastIndexOf('data-solid-legend',m.index)>front.lastIndexOf('</g>',m.index),`${name} ${camera.yaw}/${camera.pitch} ${m[5]} ${x} ${y}`);
   }
  }
 }
});
test('The pointer finds the point of the section again, and the values of its field',()=>{
 let values=0;
 for(const {name,kind,view} of all){
  const solid=sectionView(view,homeCamera,{kind}),window=/<clipPath id="section-window"><path d="M([^"]+)Z"/.exec(solid.svg)[1].split('L').map(p=>p.trim().split(/[\s,]+/).map(Number)),xs=window.map(p=>p[0]),ys=window.map(p=>p[1]);
  for(const camera of cameras){
   const m=matrixOf(solid.turn(camera).plane);let read=0,points=0;
   for(let i=1;i<20;i++)for(let j=1;j<12;j++){
    const x=Math.min(...xs)+(Math.max(...xs)-Math.min(...xs))*i/20,y=Math.min(...ys)+(Math.max(...ys)-Math.min(...ys))*j/12,at=solid.section(...to(m,x,y));
    if(!inside([x,y],window)){assert.equal(at,null);continue;}points++;
    if(!at)continue;read++;assert.ok(Math.hypot(at.x-x,at.y-y)<1e-3,`${name} ${x} ${y}`);
    if(view.probe){const expected=view.probe(x,y),value=solid.probe(...to(m,x,y));if(expected&&value){assert.ok(Math.abs(value.value-expected.value)<1e-3*Math.abs(expected.value));values++;}}
   }
   assert.ok(read>(camera===homeCamera?.7:.3)*points,`${name} ${camera.yaw}/${camera.pitch}: ${read} of ${points}`);assert.equal(solid.section(-50,-50),null);
  }
 }
 assert.ok(values>500);
});
test('A body hides what stands behind it, and nothing else',()=>{
 let hidden=0;
 for(const [c,fill] of [[['cone',wedge],'#d7d9d5'],[['cone',{...wedge,wedgeAlpha:8}],'#d7d9d5'],[['airfoil',{}],'#f2f4f5']]){
  const {kind,view}=run(c),solid=sectionView(view,homeCamera,{kind}),body=outlines(view.svg).find(o=>o.fill===fill).parts[0],[x0,x1]=[Math.min(...body.map(p=>p[0])),Math.max(...body.map(p=>p[0]))],y=body.reduce((s,p)=>s+p[1]/body.length,0);
  for(const camera of cameras){
   const m=matrixOf(solid.turn(camera).plane),cam=createCamera(camera,[0,0],1,[0,0]),v=[-cam.cb*cam.sa,cam.sb,cam.cb*cam.ca];
   for(let i=-2;i<24;i++)for(const dy of [-60,-40,-25,-15,15,25,40,60]){
    const x=x0+(x1-x0)*i/20,q=[x,y+dy];if(x<30||x>610)continue;
    let covered=false,gap=9;for(let z=0;z<=30&&!covered;z+=.05){const s=z/v[2],p=[q[0]+s*v[0],q[1]-s*v[1]];covered=inside(p,body);gap=Math.min(gap,distance(p,body));}
    if(distance(q,body)<.6||!covered&&gap<.6)continue; // a line of sight that grazes the body
    const at=solid.section(...to(m,...q));if(covered){assert.equal(at,null,`${kind} ${camera.yaw}/${camera.pitch} ${q}`);hidden++;}else assert.ok(at,`${kind} ${camera.yaw}/${camera.pitch} ${q} is free`);
   }
  }
 }
 assert.ok(hidden>50,`${hidden} hidden points`);
});
test('The number of a region is never seen in another region',()=>{
 let seen=0,left=0;
 for(const {name,kind,view} of all.filter(c=>['airfoil','multiRampInlet','shockFanReference','oblique','wedge'].includes(c.kind)&&!/scale\(1 -1\)/.test(c.view.svg))){
  const areas=outlines(view.svg).filter(o=>/^#/.test(o.fill??'')&&!['#d5b488','#a8adb3','#d7d9d5'].includes(o.fill)),colour=p=>areas.findLast(o=>covers(o,p))?.fill,body=kind==='wedge'?outlines(view.svg).find(o=>o.fill==='#d7d9d5')?.parts[0]:null,axis=body&&body.reduce((s,p)=>s+p[1]/body.length,0),own=new Map(readDrawing(view.svg).texts.filter(t=>/^[UL]?\d+[′']?$/.test(t.plain)).map(t=>[t.plain,[Number(t.x),Number(t.y)-5]])),solid=sectionView(view,homeCamera,{kind});
  for(const camera of [...cameras,{yaw:-40,pitch:30},{yaw:20,pitch:30}]){
   const {front}=solid.turn(camera);
   for(const [text,p] of own){
    const m=front.match(new RegExp(`<text x="([^"]+)" y="([^"]+)" text-anchor="middle"[^>]*>${text}</text>`));if(!m){left++;continue;}
    const at=solid.section(Number(m[1]),Number(m[2])-5);if(!at)continue; // beside the model, with a line to its region
    if(body&&text!=='1')assert.equal(at.y>axis,p[1]>axis,`${name} ${camera.yaw}/${camera.pitch} ${text} is on the other side of the wedge`); // both sides may have the same colour
    const [mine,now]=[colour(p),colour([at.x,at.y])];if(mine&&now){assert.equal(now,mine,`${name} ${camera.yaw}/${camera.pitch} ${text}`);seen++;}
   }
  }
 }
 assert.ok(seen>150,`${seen} numbers`);assert.ok(left<.25*seen,`${left} left out`);
});
test('An angle on the front of a block keeps its name beside its arc',()=>{
 let steel=0,gas=0;
 for(const [example,more] of [[1,{}],[1,{wallSide:'Gas below wall'}],[7,{}],[7,{inletFlowSide:'Flow below wedge'}]])for(const theta of [3,8,14,20])for(const M1 of [2.5,3,5]){
  let c;try{c=run(['wall',{...book('wall')[example].inputs,...more,theta,M1}]);}catch{continue;} // no attached shock or no regular reflection
  const {kind,view}=c,solid=sectionView(view,homeCamera,{kind}),{front,plane}=parts(solid.svg),block=/<g transform="(matrix\([^)]+\))">(?=<(?:g|line|path|poly))/.exec(front)?.[1];
  for(const t of readDrawing(view.svg).texts.filter(t=>/^β/.test(t.plain))){
   const m=[...front.matchAll(/<text x="([^"]+)" y="([^"]+)"[^>]*>([\s\S]*?)<\/text>/g)].find(m=>m[3]===t.content);assert.ok(m,`${kind} ${theta}° ${t.plain}`);
   const y=/translate\(0 300\) scale\(1 -1\)/.test(view.svg)?300-t.y:Number(t.y),away=matrix=>{const p=to(matrixOf(matrix),Number(t.x),y);return Math.hypot(p[0]-m[1],p[1]-m[2]);}; // gas below the ramp: the drawing is mirrored
   if(block&&away(block)<.5)steel++;else{assert.ok(away(plane)<28,`${kind} ${theta}° M ${M1}: ${t.plain} is ${away(plane).toFixed(1)} px from its place`);gas++;} // in the gas it may move a little to a free place
   if(kind==='oblique'&&block)assert.ok(away(block)<.5,`${theta}° M ${M1}: ${t.plain} is ${away(block).toFixed(1)} px from its arc`);
  }
 }
 assert.ok(steel>20&&gas>8,`${steel} on steel, ${gas} in the gas`);
});
test('Every property that a lab offers has a solid section with its own words',()=>{
 for(const c of [cases[0],cases[1],['airfoil',{}],['cone',wedge],['wall',ramps()],['nozzle-design',{}]]){
  const options=(run(c).view.field?.options??[]).filter(q=>q!=='schlieren');assert.ok(options.length>1);
  for(const quantity of options){const {name,kind,view}=run(c,quantity),solid=sectionView(view,homeCamera,{kind});assert.ok(solid,`${name} ${quantity}`);assert.deepEqual(words(solid.svg),words(view.svg));}
 }
});
