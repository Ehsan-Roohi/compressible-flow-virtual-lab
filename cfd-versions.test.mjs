import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {cfdCase} from './cfd-cases.js';
import {factsOf,roundAxis,steadyCharts,steadyTable} from './cfd-charts.js';
import {exitProfile,mainRows} from './cfd-results.js';
import {namesOf} from './cfd-runs.js';
import {prepare,versionField} from './cfd-settings.js';
import {cfdRun} from './cfd-solver.js';
import {ductFrictionInputs,ductHeatInputs,ductHeatingModes} from './heated-friction-duct.js';
import {nozzleMocMethods} from './nozzle-moc.js';

// Versions of one case with the same inlet and mesh, which are compared with each other: a duct with heat and friction beside
// each effect alone, and the nozzles of both design methods.
const problemOf=(lab,x={})=>{const inputs={...defaults(lab),...x};return cfdCase(lab,inputs,calculate(lab,inputs));};
const close=(a,b,most,text)=>assert.ok(Math.abs(a-b)<=most,`${text}: ${a} is not ${b}`);
function finish(problem,own){
 const set=prepare(problem,own);let last;for(last of cfdRun(set.problem,set.level,{every:20}));const {mesh,r,u,v,p,wallPressure}=last.solver;
 return {...last,set,problem:set.problem,field:{mesh,r,u,v,p,wallPressure,balance:last.balance}};
}
const lineOf=r=>({field:r.field,history:r.history,problem:r.problem,done:true}),series=chart=>chart.data.series;
const duct=(M,friction,heat,more={})=>({M1:M,heatedFrictionInput:ductFrictionInputs.parameter,heatedFrictionParameter:friction,heatedDuctModel:ductHeatingModes.uniform,heatedFluxInput:ductHeatInputs.total,heatedTotalHeat:heat,...more});
const wall=(M,friction,ratio)=>duct(M,friction,0,{heatedDuctModel:ductHeatingModes.wall,heatedWallInput:ductHeatInputs.wallRatio,heatedWallRatio:ratio});

// dM²/dx of a duct with friction and a given stagnation temperature, from the balances of mass, momentum and energy
function march(M1,g,friction,T0,x,n=4000){
 const slope=(x,s)=>{const k=1+(g-1)/2*s,h=1e-6;return s*k/(1-s)*(g*s*friction+(1+g*s)*(T0(x+h)-T0(x-h))/(2*h*T0(x)));};let s=M1*M1;
 for(let i=0;i<n;i++){const h=x/n,z=i*h,a=slope(z,s),b=slope(z+h/2,s+h/2*a),c=slope(z+h/2,s+h/2*b),d=slope(z+h,s+h*c);s+=h/6*(a+2*b+2*c+d);}
 return Math.sqrt(s);
}

const ducts=[['heated wall',wall(.5,.02,4)],['cooled wall',wall(.45,.6,.4)],['heated wall, supersonic',wall(2.2,.1,1.8)],['cooled wall, supersonic',wall(3,.2,.3)],['even heat',duct(.4,.5,40)],['cooling',duct(.6,.2,-45)],['even heat, supersonic',duct(3,.15,60)]];
const own={wall:({version,T01,friction,x})=>version==='friction'?()=>T01:z=>x.heatedWallRatio*T01-(x.heatedWallRatio-1)*T01*Math.exp(-friction/2*z),uniform:({version,T01,x})=>version==='friction'?()=>T01:z=>T01+1000*x.heatedTotalHeat/1004.5*z};

test('with one effect left out the analytical solution still obeys the balances of mass, momentum and energy',()=>{
 for(const [name,x] of ducts){
  const problem=problemOf('heat-friction',x),{list,usual}=problem.versions,friction=x.heatedFrictionParameter,T01=problem.ref.T0;assert.deepEqual(list.map(v=>[v.value,v.name]),[['both','Heat and friction'],['heat','Heat only'],['friction','Friction only']],name);assert.equal(usual,'both');
  for(const {value:version,problem:p} of list){
   const T0=(x.heatedDuctModel===ductHeatingModes.wall?own.wall:own.uniform)({version,T01,friction,x}),{exact}=p.section;assert.ok(exact.length>50&&exact.at(-1)[0]>.98,`${name}, ${version}: ${exact.length}`);assert.ok(!p.choked);
   for(const part of [.3,.7,1]){const [at,s]=exact[Math.round(part*(exact.length-1))];close(s.M,march(x.M1,problem.gamma,version==='heat'?0:friction,T0,at),2e-6,`${name}, ${version}, M at ${at}`);close(s.T0/T0(at),1,1e-9,`${name}, ${version}, T0 at ${at}`);close(s.rho*s.u/(problem.ref.rho*problem.ref.u),1,1e-9,`${name}, ${version}, mass flow at ${at}`);}
  }
 }
});

test('heat alone, friction alone and both of them are calculated with the same inlet, and each run has its own analytical solution',()=>{
 for(const [name,x] of [ducts[1],ducts[3],ducts[4]]){
  const problem=problemOf('heat-friction',x),runs=problem.versions.list.map(({value,name:label},i)=>({...finish(problem,{version:value,along:'60'}),name:label,color:['#0f5ba8','#d9571c','#0a9b86'][i]})),groups=runs.map(r=>steadyTable(r.problem,r.field)),row=(i,id)=>groups[i].flatMap(g=>g.rows).find(r=>r.id===id);
  for(const [i,r] of runs.entries()){assert.ok(r.settled,name);for(const part of ['Inlet','Outlet'])for(const key of ['M','p','T','p0'])close(row(i,`${part}.${key}`).cfd/row(i,`${part}.${key}`).exact,1,3e-4,`${name}, ${r.name}, ${part} ${key}`);}
  for(const key of ['M','p','T'])for(const i of [1,2])assert.equal(row(i,`Inlet.${key}`).exact,row(0,`Inlet.${key}`).exact,'the same inlet');
  close(row(1,'Outlet.T0').cfd/row(0,'Outlet.T0').cfd,1,1e-4,`${name}: heat alone is the heat of both`);assert.equal(row(2,'Outlet.T0'),undefined,'without heat T0 stays');
  const {ref}=problem,T0=({field:{mesh,r,u,p}})=>{const c=mesh.cells-1;return (p[c]*1.4/r[c]+.2*u[c]*u[c])*ref.T/ref.T0;};close(T0(runs[2]),1,2e-4,`${name}: friction alone brings no heat`);
  // M(x) of all runs in one chart, with one entry of the legend for the three analytical curves
  const [chart]=steadyCharts(runs[0].problem,runs.map(r=>({...lineOf(r),name:r.name,color:r.color})),'mach'),all=series(chart);assert.equal(chart.place,'first');assert.deepEqual(all.map(s=>s.name),['Heat and friction','Heat only','Friction only','Analytical','Analytical','Analytical']);assert.deepEqual(all.map(s=>!!s.hideLegend),[false,false,false,false,true,true]);
  for(let i=0;i<3;i++){const [a,b]=[all[i],all[i+3]].map(s=>s.points.at(-1)[1]);close(a/b,1,3e-4,`${name}: curve ${i}`);}assert.ok(new Set(all.slice(0,3).map(s=>s.points.at(-1)[1].toFixed(3))).size===3,'three different curves');
  assert.equal(series(steadyCharts(runs[1].problem,[{...lineOf(runs[1])}],'mach')[0]).length,2,'one run has one analytical curve');
  assert.deepEqual(mainRows(runs[2].problem.main,groups[2]).map(r=>r.label),['Mach number at the outlet','Static pressure at the outlet']);
 }
});

test('one effect alone can choke a duct, and the chart says for which run there is no analytical curve',()=>{
 const problem=problemOf('heat-friction',duct(.5,1.2,-90)),{list}=problem.versions;assert.deepEqual(list.map(v=>!!v.problem.choked),[false,false,true]);assert.ok(list[2].problem.notes.some(n=>/choked/.test(n))&&!list[2].problem.section.exact.length);
 const runs=list.map(v=>({...finish(problem,{version:v.value,along:'50'}),name:v.name,color:'#0f5ba8'})),[chart]=steadyCharts(runs[0].problem,runs.map(r=>({...lineOf(r),name:r.name,color:r.color})),'mach');
 assert.match(chart.note,/^Friction only: the duct is choked\. Its inlet Mach number is lower than the given one, and there is no analytical curve\.$/);assert.equal(series(chart).filter(s=>s.name==='Analytical').length,2);const [,,choked]=series(chart).map(s=>s.points[0][1]);assert.ok(choked<.495&&choked>.45,`inlet ${choked}`);close(series(chart)[0].points[0][1],.5,1e-3,'the other two keep the inlet');
 // nothing to compare without friction or without heat
 assert.equal(problemOf('heat-friction',duct(.5,.4,0)).versions,undefined);assert.equal(problemOf('heat-friction',wall(.5,.4,1)).versions,undefined);
});

test('the nozzles of both design methods have the same inlet, mesh and rules, and their exits stand in common charts',()=>{
 for(const nozzleMocMethod of Object.values(nozzleMocMethods)){
  const problem=problemOf('nozzle-design',{nozzleMocMethod}),{list,usual}=problem.versions,sets=list.map(v=>prepare(problem,{version:v.value}));assert.equal(usual,nozzleMocMethod===nozzleMocMethods.compare?nozzleMocMethods.point:nozzleMocMethod);assert.equal(prepare(problem).value.version,usual);assert.deepEqual(list.map(v=>v.value),['Point-to-Point','Region-to-Region']);
  const same=p=>JSON.stringify([p.gamma,p.ref,p.patches,p.start.length,p.limit,p.method,p.mesh.columns.map(c=>c.cells),p.mesh.bands.map(b=>[b.cells,b.grade])]);assert.equal(same(sets[0].problem),same(sets[1].problem));assert.equal(sets[0].cells,sets[1].cells);assert.notDeepEqual(sets[0].problem.mesh.bands,sets[1].problem.mesh.bands);
 }
 const problem=problemOf('nozzle-design'),runs=problem.versions.list.map((v,i)=>({...finish(problem,{version:v.value}),name:v.name,color:['#0f5ba8','#d9571c'][i]})),design=problem.exitSection.M,profiles=runs.map(r=>exitProfile(r.field,r.problem));
 for(const [i,list] of profiles.entries()){
  assert.ok(runs[i].settled);assert.deepEqual([list[0].at,list[0].angle,list.at(-1).at],[0,0,1]);assert.ok(list.every((q,k)=>!k||q.at>list[k-1].at));const [a,b]=problem.versions.list[i].problem.mesh.bands[0].upper[1].slice(-2);close(list.at(-1).angle,Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI,.02,'the gas leaves along the wall');
  const rows=mainRows(runs[i].problem.main,steadyTable(runs[i].problem,runs[i].field)),far=Math.max(...list.map(q=>Math.abs(q.angle)));assert.deepEqual(rows.map(r=>r.exact),[design,design,0]);assert.deepEqual([rows[0].cfd,rows[1].cfd,Math.abs(rows[2].cfd)],[Math.min(...list.map(q=>q.M)),Math.max(...list.map(q=>q.M)),far]);
 }
 // the same on a mesh with four times as many cells: in the outer half of the exit the points give 0.4 % less than the design and a stream that still opens, the regions meet it
 const outer=(i,key)=>{const list=profiles[i].filter(q=>q.at>.6&&q.at<.85);return list.reduce((sum,q)=>sum+q[key],0)/list.length;};close(outer(0,'M'),1.7935,.002,'M, points');close(outer(1,'M'),1.8015,.002,'M, regions');close(outer(0,'angle'),.32,.05,'θ, points');close(outer(1,'angle'),-.02,.05,'θ, regions');
 const charts=steadyCharts(runs[0].problem,runs.map(r=>({...lineOf(r),name:r.name,color:r.color})),'mach');assert.deepEqual(charts.slice(0,3).map(c=>[c.place,c.data.title]),[['first','Mach number in the exit'],['second','Flow angle to the axis in the exit'],['third','Wall pressure · Nozzle wall']]);
 for(const {data} of charts.slice(0,2)){assert.deepEqual(data.series.map(s=>s.name),['Point-to-Point','Region-to-Region','Design']);assert.deepEqual(data.xRange,[0,1]);assert.ok(data.series.every(s=>s.points.every(([x,y])=>x>=0&&x<=1&&y>=data.yRange[0]&&y<=data.yRange[1])));}
 assert.deepEqual(series(charts[1]).at(-1).points,[[0,0],[1,0]]);
 // the wall begins behind the whole fan in its corner
 for(const {problem:p} of problem.versions.list){const [first,second,third]=p.walls[0].exact;assert.ok(first[0]===0&&second[0]===0&&third[0]>.5&&first[1]>1.5*second[1]&&second[1]===third[1]);}
});

test('the user chooses a version, runs are called after it, and it does not count as an own choice of the method',()=>{
 const problem=problemOf('heat-friction'),sets=['both','heat','friction'].map(version=>prepare(problem,{version}));assert.deepEqual(sets.map(s=>s.problem.version),['both','heat','friction']);assert.deepEqual(sets.map(s=>s.problem.title),['Duct with heat transfer and wall friction','Duct with heat transfer only','Duct with wall friction only']);
 assert.equal(prepare(problem,{version:'nothing'}).value.version,'both');assert.deepEqual(namesOf(sets.map(set=>({set,problem:set.problem}))),['Heat and friction','Heat only','Friction only']);
 const other=prepare(problem,{version:'heat',flux:'ausm-plus'});assert.deepEqual(namesOf([sets[1],other].map(set=>({set,problem:set.problem}))),['HLLC','AUSM⁺']);assert.deepEqual(namesOf([sets[0],other].map(set=>({set,problem:set.problem}))),['Heat and friction · HLLC','Heat only · AUSM⁺']);
 const field=versionField(problem,sets[2]);assert.equal(field.value,'friction');assert.ok(field.all);assert.deepEqual(field.choices[0][1].map(c=>c[0]),['both','heat','friction']);
 assert.deepEqual(factsOf(sets[1].problem,{cells:200,level:1})[0],['Effects','Heat only']);assert.notEqual(factsOf(prepare(problemOf('rayleigh')).problem,{cells:200,level:1})[0][0],'Effects');
});

test('the axes of the exit charts have round numbers',()=>{
 assert.deepEqual(roundAxis([1.7815,1.8084]),[1.78,1.82]);assert.deepEqual(roundAxis([-.19,.6076]),[-.25,.75]);assert.deepEqual(roundAxis([2,2]),[2,6]);
 let seed=5;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;for(let i=0;i<4000;i++){
  const a=(rnd()-.5)*10**(4*rnd()-2),b=a+10**(4*rnd()-3),[low,high]=roundAxis([a,b]);assert.ok(low<=a+1e-9*(b-a)&&high>=b-1e-9*(b-a),`${a} ${b} in ${low} ${high}`);assert.ok(high-low<4.01*(b-a)&&high-low>=.999*(b-a),`${a} ${b} is lost in ${low} ${high}`);
  const step=(high-low)/4,digits=step/10**Math.floor(Math.log10(step)+1e-9);assert.ok([1,2,2.5,5].some(k=>Math.abs(digits-k)<1e-5),`${step}`);
 }
});
