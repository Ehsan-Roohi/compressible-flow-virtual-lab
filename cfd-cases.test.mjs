import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults,labs} from './labs.js';
import {chapter6BookExamples,supercriticalSpikeExample,regularObliqueReflectionExamples} from './chapter6-book.js';
import {trackingPreset,regularReflectionExample} from './wave-tracker.js';
import {wallCornerReflectionPreset} from './wall-corner-reflection.js';
import {multiRampProblemPreset} from './multi-ramp-inlet.js';
import {nozzleMocExamples} from './nozzle-moc.js';
import {wedgeBaseModels} from './wedge-cone.js';
import {cfdCase} from './cfd-cases.js';
import {buildMesh,cellCount} from './cfd-mesh.js';
import {cfdRun} from './cfd-solver.js';
import {criticalRun} from './cfd-naca.js';
import {tubeCounts,tubeRun,tubeStart} from './cfd-tube.js';
import {cfdPicture,cfdQuantities,tubePicture} from './cfd-view.js';
import {sectionView} from './section-scene.js';
import {homeCamera,readDrawing} from './scene-3d.js';
import {solutionAlong} from './cfd-line.js';
import {cutChart,differenceOf,factsOf,searchDots,steadyCharts,steadyTable,tubeCharts,tubeDistance,tubeRange,tubeTable,tubeWaves} from './cfd-charts.js';
import {chartSVG} from './graphics.js';

const book=lab=>chapter6BookExamples.filter(e=>e.lab===lab),ramps=(more={})=>({...multiRampProblemPreset,inletLowerSegments:[{angle:7,length:.5},{angle:15,length:.5}],...more});
const channel={wallShape:'Custom wall',boundaryMode:'Channel',channelSolver:'Method of characteristics',M1:3,channelHeight:1,wallSegments:[{angle:-8,length:6}],upperWallSegments:[{angle:8,length:6}],mocResolution:81,mocStation:1,mocLines:'Shown'};
const wedge={bodyGeometry:'Wedge',M:3,thetaCone:15},beside=wall=>({...regularObliqueReflectionExamples.cone.inputs,nearbyWall:wall});
const cases=[
 ...book('wall').map(e=>['wall',e.inputs]),...['reflection','shock-fan','fans',regularReflectionExample].map(name=>['wall',trackingPreset(name)]),['wall',regularObliqueReflectionExamples.wall.inputs],['wall',wallCornerReflectionPreset],
 ['wall',supercriticalSpikeExample.inputs],['wall',channel],...['Normal shock','Wall reflections','Compression only'].map(inletTerminal=>['wall',ramps({inletTerminal})]),['wall',ramps({inletFlowSide:'Flow below wedge'})],['wall',ramps({inletFlowSide:'Both sides'})],
 ['wall',{...book('wall')[1].inputs,wallSide:'Gas below wall'}],['wall',{...book('wall')[1].inputs,theta:44}],
 ['collision',{}],...book('airfoil').map(e=>['airfoil',e.inputs]),['airfoil',{}],['airfoil',{airfoilMethod:'Linearized theory'}],
 ['cone',{}],['cone',{M:1.5,thetaCone:35}],['cone',wedge],['cone',{...wedge,wedgeAlpha:8}],['cone',{...wedge,M:1.6,thetaCone:25}],['cone',{...wedge,bodyGeometry:'Compare both'}],['cone',{...wedge,wedgeBaseModel:wedgeBaseModels.expansion,wedgeWakeAngle:15}],...['Below wedge','Above wedge','Both walls'].map(w=>['cone',beside(w)]),
 ['nozzle-design',{}],...nozzleMocExamples.map(e=>['nozzle-design',e.inputs]),
 ['nozzle',{}],...['converging','diverging'].map(nozzleType=>['nozzle',{nozzleType}]),...['External waves','Nozzle + external waves'].flatMap(nozzleView=>[.02,.1067,.3,.97].map(backRatio=>['nozzle',{nozzleView,backRatio}])),
 ['normal',{}],['rayleigh',{}],['rayleigh',{q:4000}],['fanno',{}],['heat-friction',{}],['critical-mach',{}],
 ['tube',{}],['tube',{unsteadyExperiment:'Single-stage piston'}],['tube',{unsteadyExperiment:'Two-stage piston'}],['tube',{unsteadyExperiment:'Sudden valve closure',valveInletSpeed:60}],['tube',{unsteadyExperiment:'Sinusoidal piston'}],
];
const setups=cases.map(([lab,x])=>{
 const inputs={...defaults(lab),...x};let data=null;try{data=calculate(lab,inputs);}catch{}const before=JSON.stringify([inputs,data]),problem=cfdCase(lab,inputs,data);
 return {lab,x,inputs,data,before,problem,name:`${lab} ${problem?.title}`};
});
const boxOf=({parts},double)=>{let box=[Infinity,Infinity,-Infinity,-Infinity];for(const {X,Y} of parts)for(let k=0;k<X.length;k++)if(X[k]===X[k])box=[Math.min(box[0],X[k]),Math.min(box[1],Y[k]),Math.max(box[2],X[k]),Math.max(box[3],Y[k])];return double?[box[0],-box[3],box[2],box[3]]:box;};
const clean=(svg,name)=>{assert.match(svg,/^<svg/,name);assert.doesNotMatch(svg,/NaN|undefined|Infinity/,name);};
const quantities=Object.keys(cfdQuantities);
// the solid picture turns the wall of a pipe around the middle of the gas, so its radius has to end at that wall
const pipeFits=(svg,name)=>{
 const numbers=text=>text.trim().split(/\s+/).map(p=>p.split(',').map(Number)),gas=numbers(/data-cfd-gas="true" points="([^"]+)"/.exec(svg)[1]).map(p=>p[1]),axis=(Math.min(...gas)+Math.max(...gas))/2;let found=0;
 for(const [,points,line] of svg.matchAll(/data-cfd-solid="shell" points="([^"]+)"[^>]*data-cfd-line="([^"]+)"/g)){const wall=numbers(points);numbers(line).forEach(([x,r],i)=>{assert.ok(Math.abs(wall[i][0]-x)<.11&&Math.abs(axis-wall[i][1]-r)<.3,`${name}: pipe of radius ${r} at x = ${x}, gas ${axis-wall[i][1]}`);found++;});}
 return found;
};

test('every lab with a flow has a CFD case; the calculator has none',()=>{
 const covered=new Set(cases.map(c=>c[0]));for(const id of Object.keys(labs)){const problem=(()=>{try{return cfdCase(id,defaults(id),calculate(id,defaults(id)));}catch{return undefined;}})();if(problem)assert.ok(covered.has(id),`${id} is not tested`);}
 assert.equal(covered.size,12);assert.equal(cfdCase('isentropic',{gamma:1.4},null),null);
});

test('a case is plain data with its settings in words, and leaves the inputs and the analytical result alone',()=>{
 for(const {inputs,data,before,problem,name} of setups){
  assert.deepEqual(structuredClone(problem),problem,name);assert.equal(JSON.stringify([inputs,data]),before,name);assert.doesNotMatch(JSON.stringify(problem.setup.concat(problem.notes??[])),/NaN|undefined|Infinity/,name);
  assert.ok(problem.title&&problem.setup.length>1&&problem.setup.every(s=>typeof s==='string'&&s.length>5),name);
  if(problem.unsteady)continue;
  for(const l of [0,1,2]){const n=cellCount(problem.mesh,l);assert.ok(n>90&&n<60000,`${name}: ${n} cells`);}
  assert.ok((problem.regions??[]).every(r=>r.points.flat().every(Number.isFinite)),name);
 }
});

// the solid picture has every word of the section; turned, a body may hide a number
const words=svg=>readDrawing(svg).texts.map(t=>t.plain.trim()).filter(t=>t&&!['x','y','z'].includes(t)).sort();
const solidToo=(view,name)=>{for(const camera of [homeCamera,{yaw:-55,pitch:35}]){const solid=sectionView(view,camera,{kind:'cfd'});assert.ok(solid,`${name} has a solid picture`);clean(solid.svg,name);if(camera===homeCamera)assert.deepEqual(words(solid.svg),words(view.svg),name);else assert.ok(words(solid.svg).every(w=>words(view.svg).includes(w)),name);}};

test('the picture before a run shows the mesh, for every case',()=>{
 const pipes=new Set();for(const {problem,name,lab} of setups){
  const view=problem.unsteady?tubePicture(problem,tubeStart(problem,tubeCounts(problem,1)),tubeCounts(problem,1),{solved:false}):cfdPicture(problem,{mesh:buildMesh(problem.mesh,1)},{}),{svg,field}=view;
  clean(svg,name);solidToo(view,name);if(pipeFits(svg,name))pipes.add(lab);assert.ok(!field,name);if(!problem.unsteady)assert.match(svg,/data-cfd-mesh/,name);
 }
 assert.deepEqual([...pipes].sort(),['fanno','heat-friction','normal','nozzle','rayleigh','tube']);
});

test('after a short run pictures, charts and tables of every case hold numbers only',()=>{
 let i=0;const parts=new Set(),crossed=new Set();for(const {problem,name,lab} of setups){
  const key=quantities[i++%quantities.length];
  if(problem.unsteady){
   const frames=[];let last;for(last of tubeRun(problem,0))frames.push(last.frame);const {counts}=last,range=tubeRange(problem,frames,counts,key);
   {const view=tubePicture(problem,frames[60],last.counts,{quantity:key,range});clean(view.svg,name);solidToo(view,name);}{const {time}=frames[60],line={problem,frames,counts},charts=(lines,more)=>tubeCharts(problem,lines,key,{time,map:{frames,counts,range},...more}),alone=charts([line]),two=charts([{...line,name:'Roe',color:'#d9571c'},{...line,name:'HLLC',color:'#0a9b86'}]);
    assert.equal(alone.length,2,name);assert.equal(alone[0].data.series[0].name,'CFD',name);assert.deepEqual(two[0].data.series.slice(0,2).map(s=>[s.name,s.color]),[['Roe','#d9571c'],['HLLC','#0a9b86']],name);assert.deepEqual(two[0].data.series[0].points,alone[0].data.series[0].points,name);
    for(const {id} of tubeWaves(problem)){const [{data,note}]=charts([line],{near:id});clean(chartSVG(data).svg,`${name} near ${id}`);assert.ok(data.series.every(s=>s.points.every(([x])=>x>=data.xRange[0]-1e-9&&x<=data.xRange[1]+1e-9)),`${name}: a curve ends at the edge of the enlarged part`);if(/not in the tube/.test(note))assert.deepEqual(data.xRange,alone[0].data.xRange,name);}
    const far=tubeDistance(problem,frames[60],counts,key),known=!!problem.exact&&time<=problem.exact.until;assert.equal(Number.isFinite(far),known,name);if(known)assert.ok(far>0&&far<40,`${name}: ${far}`);}
   assert.doesNotMatch(JSON.stringify([tubeTable(problem,frames[60],last.counts),factsOf(problem,{cells:300,level:1},last)]),/null|NaN/,name);continue;
  }
  let last,steps=0;for(last of (problem.search?criticalRun:cfdRun)(problem,0,{every:10}))if(++steps>12&&!problem.search)break;
  const {mesh,r,u,v,p,wallPressure}=last.solver,field={mesh,r,u,v,p,wallPressure,balance:last.balance},view=cfdPicture(problem,field,{quantity:key,lines:true,speed:last.search?.mach,dots:last.search&&searchDots(problem,{field,search:last.search})}),{svg,probe,field:colours}=view;
  clean(svg,name);solidToo(view,name);assert.ok(colours.max>colours.min&&Number.isFinite(colours.max),name);assert.equal(typeof probe,'function',name);
  const line={field,history:last.history,search:last.search,done:true},charts=steadyCharts(problem,[line],key),two=steadyCharts(problem,[{...line,name:'Roe',color:'#d9571c'},{...line,name:'HLLC',color:'#0a9b86',current:true}],key,{wall:(problem.walls?.length??1)-1});
  assert.deepEqual(two.map(c=>c.place),charts.map(c=>c.place),name);assert.doesNotMatch([...charts,...two].map(c=>c.note??'').join(),/undefined|NaN|null/,name);for(const {data,picks} of two){clean(chartSVG(data).svg,name);assert.deepEqual(data.series.filter(s=>!s.hideLegend).slice(0,2).map(s=>s.name),['Roe','HLLC'],name);for(const {id,options} of picks??[])if(id==='wall')assert.equal(options.length,problem.walls.length+(problem.coefficient?1:0),name);}
  for(const lines of [[line],[{...line,name:'Roe',color:'#d9571c'},{...line,name:'HLLC',color:'#0a9b86'}]])for(const [near] of steadyCharts(problem,lines,key)[0].picks?.find(p=>p.id==='near')?.options.slice(1)??[]){
   const [{data,note,picks}]=steadyCharts(problem,lines,key,{near});parts.add(lab);clean(chartSVG(data).svg,`${name} near ${near}`);assert.equal(picks.at(-1).value,near,name);assert.match(note,/cell/,name);assert.ok(Number(near)>=data.xRange[0]&&Number(near)<=data.xRange[1]&&data.series.every(s=>s.points.every(([x,y])=>x>=data.xRange[0]-1e-9&&x<=data.xRange[1]+1e-9&&y>=data.yRange[0]&&y<=data.yRange[1])),`${name}: a curve ends at the edge of the enlarged part`);
  }
  assert.ok(charts.length>1&&charts[0].data.series.every(s=>s.points.length>1),`${name}: a curve beside the convergence`);
  if(!mesh.sections){const [x0,y0,x1,y1]=boxOf(mesh,problem.double),on=(f,g)=>[x0+f*(x1-x0),y0+g*(y1-y0)];for(const ends of [[on(.02,.9),on(.98,.62)],[on(.7,0),on(.7,1)],[on(.02,.5),on(.98,.5)]])for(const near of ['','0']){
   const {data,note}=cutChart(problem,[{...line,name:'Roe',color:'#d9571c'},{...line,name:'HLLC',color:'#0a9b86'}],key,ends,near);assert.doesNotMatch(note,/undefined|NaN/,name);if(!data){assert.match(note,/^There is no gas/,name);continue;}
   clean(chartSVG(data).svg,`${name} along a line`);assert.deepEqual(data.series.filter(s=>!s.hideLegend).map(s=>s.name).slice(0,2),['Roe','HLLC'],name);assert.ok(data.series.every(s=>s.points.every(([x,y])=>x>=data.xRange[0]-1e-9&&x<=data.xRange[1]+1e-9&&Number.isFinite(y))),name);crossed.add(lab);
  }}
  const text=JSON.stringify([steadyTable(problem,field,last.search),charts,factsOf(problem,{cells:mesh.cells,level:0},{balance:last.balance,search:last.search})]);assert.doesNotMatch(text,/NaN|Infinity/,name);
 }
 assert.ok(['wall','airfoil','nozzle','normal'].every(lab=>parts.has(lab)),[...parts].join());assert.deepEqual([...crossed].sort(),['airfoil','collision','cone','critical-mach','nozzle','nozzle-design','wall']);
});

test('the analytical solution of a plane field gives the values of the table, and its mass does not change on closed ways',()=>{
 let seed=11,centres=0,loops=0;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,solved=new Set(),near=(a,b,most,text)=>assert.ok(Math.abs(a-b)<=most*Math.max(Math.abs(a),Math.abs(b)),`${text}: ${a} is not ${b}`);
 for(const {problem,name,lab} of setups){
  const {solution,regions=[],double,mesh:{axisymmetric,sections}={}}=problem;if(sections||problem.unsteady){assert.equal(solution,undefined,name);continue;}if(!solution)continue;
  solved.add(lab);assert.doesNotMatch(JSON.stringify(solution),/null/,name);const spec=buildMesh(problem.mesh,0),[x0,y0,x1,y1]=boxOf(spec,double),w=x1-x0,h=y1-y0;
  for(const {points,exact,title=''} of regions){
   if(!exact||/Outlet, /.test(title))continue;const c=[0,1].map(k=>points.reduce((s,p)=>s+p[k],0)/points.length),e=2e-4*w;
   for(const [key,most] of [['p',2e-3],['M',2e-3],['T',2e-3]]){const {pieces}=solutionAlong(problem,key,[c[0]-e,c[1]-.3*e],[c[0]+e,c[1]+.3*e]);if(!pieces.length){assert.match(title,/^Behind the airfoil/,name);continue;} // waves that cross there change it
    near(pieces[0][pieces[0].length>>1][1],exact[key],most,`${name}: ${title}, ${key}`);}centres++;
  }
  if(problem.section)continue; // mean values of a section have no direction
  for(let tried=0,done=0;tried<90&&done<10;tried++){
   const size=.06+.4*rnd()**2,c=[x0+w*rnd(),y0+h*rnd()],corners=[0,1,2].map(()=>[c[0]+size*w*(rnd()-.5),Math.max(double?1e-9:-Infinity,c[1]+size*h*(rnd()-.5))]);let sum=0,all=0;
   const [a,b,d]=corners;if(Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))<2e-3*size*size*w*h)continue;
   const whole=corners.every((p,k)=>{
    const q=corners[(k+1)%3],L=Math.hypot(q[0]-p[0],q[1]-p[1]),[rho,u,angle]=['rho','u','angle'].map(key=>solutionAlong(problem,key,p,q).pieces),dir=Math.atan2(q[1]-p[1],q[0]-p[0]);
    if(rho.length!==1||rho[0][0][0]>1e-4*L||rho[0].at(-1)[0]<(1-1e-4)*L||[u,angle].some(l=>l[0].length!==rho[0].length))return false;
    const flow=rho[0].map(([s,v],i)=>v*u[0][i][1]*Math.sin(angle[0][i][1]*Math.PI/180-dir)*(axisymmetric?p[1]+(q[1]-p[1])*s/L:1));for(let i=1;i<flow.length;i++){const ds=rho[0][i][0]-rho[0][i-1][0];sum+=ds*(flow[i]+flow[i-1])/2;all+=ds*rho[0][i][1]*u[0][i][1]*(axisymmetric?y1:1);}return true;
   });
   if(whole){done++;loops++;assert.ok(Math.abs(sum)<(/haracteristic|Minimum/.test(name+problem.title+JSON.stringify(problem.setup))?.01:2e-3)*all,`${name}: ${sum/all} of the mass is lost on ${JSON.stringify(corners)}`);}
  }
 }
 assert.ok(centres>70&&loops>200,`${centres} regions, ${loops} triangles`);assert.deepEqual([...solved].sort(),['airfoil','collision','cone','nozzle','nozzle-design','wall']);
});

test('differences are given in percent, for angles in degrees',()=>{
 for(const [row,text] of [[{cfd:2.02,exact:2,unit:''},'+1.00 %'],[{cfd:29.9,exact:30,unit:'°'},'−0.10°'],[{cfd:.004,exact:0,unit:'°'},'0.00°'],[{cfd:3,exact:2,unit:'K'},'+50.0 %'],[{cfd:NaN,exact:2,unit:''},'—'],[{cfd:1,exact:0,unit:''},'—'],[{cfd:3,exact:.01,unit:'kPa'},'> 1000 %'],[{cfd:-20,exact:2,unit:''},'> 1000 %'],[{cfd:0,exact:2,unit:''},'−100.0 %']])assert.equal(differenceOf(row),text);
});

test('inputs without a flow that can be calculated get a plain sentence',()=>{
 for(const [lab,x] of [['wall',{M1:.8}],['airfoil',{M:.9}],['nozzle',{backRatio:1}]]){
  const inputs={...defaults(lab),...x};let data=null,message='';try{data=calculate(lab,inputs);}catch{}try{cfdCase(lab,inputs,data);}catch(error){message=error.message;}
  assert.match(message,/^[A-Z][^{}<>]{20,}\.$/,`${lab}: ${message}`);
 }
});
