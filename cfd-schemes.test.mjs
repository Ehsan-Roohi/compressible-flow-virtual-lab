import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {cfdCase} from './cfd-cases.js';
import {fluxes,jstFlux} from './cfd-flux.js';
import {rebuilds} from './cfd-rebuild.js';
import {buildMesh,countsOf} from './cfd-mesh.js';
import {isUsual} from './cfd-scheme.js';
import {cfdRun} from './cfd-solver.js';
import {fieldsOf,galerkin,kindOf,prepare,share,timeSteps} from './cfd-settings.js';
import {restless,steadyTable} from './cfd-charts.js';
import {tubeBest,tubeComparison,tubeCounts,tubeRun} from './cfd-tube.js';
import {openEnd} from './tube-boundary-preview.js';

// What the user of the CFD view chooses: the schemes and the numbers of cells.
const problemOf=(lab,x={})=>{const inputs={...defaults(lab),...x};let data=null;try{data=calculate(lab,inputs);}catch{} return cfdCase(lab,inputs,data);};
const finish=run=>{let last;for(last of run);return last;},sum=list=>list.reduce((a,b)=>a+b,0);

// Densities of the problem of Sod at t = 0.2 on 80 cells (SSPRK3, Courant number 0.25), in the cells 24, 30, 36, 44, 50, 56,
// 60 and 68 counted from 0. They are recorded runs of the CFD-II shock tube project of Ehsan Roohi:
// github.com/Ehsan-Roohi/Ehsan-Roohi, courses/cfd-2/modern-python/shock-tube.
const recorded={
 'godunov cweno3':[.8573275,.6618417,.4983409,.4257974,.4191604,.2867339,.2624537,.1855607], 'roe cweno3':[.8546913,.6625543,.500557,.4260906,.4208552,.2816943,.2622772,.1872973],
 'roe-nc cweno3':[.8546913,.6625544,.5005586,.4260899,.420851,.2816966,.2622786,.187296], 'hllc cweno3':[.8538588,.6623718,.5027071,.4254493,.4203314,.2819371,.2619051,.1867365],
 'hlle cweno3':[.8545477,.6615692,.5017031,.4265486,.4174491,.2877541,.2605697,.1853], 'rusanov cweno3':[.8495173,.6622994,.509287,.4224274,.4158826,.2913287,.2587957,.1870322],
 'global-lf cweno3':[.8521021,.6640116,.5100861,.4221481,.4141924,.2923396,.2586222,.1856936], 'ec-lf cweno3':[.8494183,.6625244,.5093836,.4223698,.4158709,.2911233,.2589676,.1862966],
 'vanleer cweno3':[.8540375,.6659546,.5049712,.4259119,.4189968,.2852109,.2611599,.1821592], 'steger-warming cweno3':[.8507826,.6640298,.5089779,.4259327,.4214459,.2790065,.2593648,.1898505],
 'ausm cweno3':[.8482366,.662525,.5061901,.426443,.4207276,.2811908,.2611946,.1826083], 'ausm-plus cweno3':[.8537955,.6628611,.5047157,.4241827,.4212692,.2811617,.2621932,.1803954],
 'ausm-up cweno3':[.8425043,.6684459,.5212466,.4278778,.4232109,.2721009,.2639603,.1935166], 'ausm-up2 cweno3':[.8444618,.6680292,.5176237,.4280038,.4230324,.2733936,.2644884,.1936618],
 'slau2 cweno3':[.8513519,.6593143,.5020354,.4267192,.4210764,.2803093,.2617931,.188119], 'jst first':[.8633652,.6629328,.4905567,.4289403,.440428,.2735893,.2783418,.1518702],
 'hllc first':[.8476859,.6907295,.5299522,.4179131,.3918547,.3051987,.2703968,.2017248], 'hllc muscl-minmod':[.8534405,.6640458,.5039993,.4251366,.4172476,.2854631,.2629785,.1883523],
 'hllc muscl-vanleer':[.8498278,.6618052,.5000226,.4256285,.4228861,.2783856,.2626579,.1801466], 'hllc muscl-vanalbada':[.8508597,.662068,.5017229,.4255293,.4209527,.2789578,.262415,.1848133],
 'hllc muscl':[.8497392,.6608911,.4983499,.4247586,.428478,.2733287,.2617687,.1785867], 'hllc muscl-superbee':[.8510199,.6572338,.4954277,.4249694,.4314734,.2596524,.2594655,.1700996],
 'hllc muscl-thinc-bvd':[.84962,.6595354,.4974339,.4261718,.4291773,.2786316,.2595367,.1682086], 'hllc eno2':[.8532172,.6643977,.503309,.4255766,.4172645,.2852768,.2630429,.1882826],
 'hllc weno3-js':[.8587103,.6586641,.4980697,.4249155,.4177132,.2867268,.2657662,.1847165], 'hllc weno3-z':[.8585131,.6577713,.4965832,.425283,.4187482,.2849327,.2657729,.1827668],
 'hllc weno5-js':[.8558879,.6567141,.4932374,.4256342,.4229928,.2764676,.2651301,.1740546], 'hllc weno5-z':[.8557432,.655467,.4923979,.4255925,.4235421,.273529,.2651366,.17224],
 'hllc weno7-js':[.8547505,.6555431,.4925998,.425648,.4241545,.271351,.2648208,.1697231], 'hllc cweno3-char':[.8580227,.6582781,.4979108,.4250305,.4175358,.2861202,.2656099,.1846783],
 'hllc cweno5':[.8549661,.6570285,.4942431,.4256314,.4239634,.2692009,.264528,.1773741], 'hllc cweno5-char':[.8554677,.6559513,.4932525,.425469,.4227841,.275308,.265066,.1750517],
 'hllc teno3':[.8576143,.6578491,.4939574,.4257182,.4230083,.2805697,.2655111,.1814581], 'hllc teno5':[.8547143,.6547251,.4926326,.4255597,.4248967,.2689488,.2649249,.1677242],
 'hllc teno7':[.8548302,.6541562,.4921945,.4258684,.4246098,.2659582,.2650766,.1656259], 'hllc dg0':[.8476859,.6907295,.5299522,.4179131,.3918547,.3051987,.2703968,.2017248],
 'hllc dg1':[.8557193,.6536093,.4891481,.4258182,.4233879,.2689462,.2654432,.1658118], 'hllc dg2':[.8557177,.6536104,.4891501,.4258192,.4232515,.2692815,.2654145,.1658155],
};
const sixth=[.8595936,.6437423,.4924719,.4258335,.4248288,.2670153,.2652916,.1655356]; // TENO6 with HLLC on 100 cells, cells 30, 38, 45, 55, 63, 70, 75 and 85
const sod=(flux,rebuild,cells)=>finish(tubeRun({tube:{zones:[{gamma:1.4,R:1,from:0,to:1,layers:[{from:0,to:.5,state:[1,0,1]},{from:.5,to:1,state:[.125,0,.1]}]}],left:{type:'free'},right:{type:'free'}},end:.2,cells,method:{flux,rebuild,values:'conserved',time:'ssprk3',courant:.25}},1,{frames:1})).frame.r;

test('every flux and every reconstruction repeats the recorded shock tube runs of the CFD-II project',()=>{
 const seen=new Set();
 for(const [name,densities] of Object.entries(recorded)){
  const [flux,rebuild]=name.split(' '),r=sod(flux,rebuild,80);seen.add(flux);seen.add(rebuild);
  [24,30,36,44,50,56,60,68].forEach((i,k)=>assert.ok(Math.abs(r[i]-densities[k])<1e-6,`${name}, cell ${i}: ${r[i]} instead of ${densities[k]}`));
 }
 const r=sod('hllc','teno6',100);[30,38,45,55,63,70,75,85].forEach((i,k)=>assert.ok(Math.abs(r[i]-sixth[k])<1e-6,`teno6, cell ${i}`));seen.add('teno6');
 assert.deepEqual([...Object.keys(fluxes),...Object.keys(rebuilds),...Object.keys(galerkin)].filter(name=>!seen.has(name)),[]);
});

test('every flux is the flux of the gas between equal states, and mirrored states give the mirrored flux',()=>{
 const g=1.4,q=new Float64Array(11),f=new Float64Array(4),h=f.slice(),w=new Float64Array(18),near=(a,b,scale,name)=>assert.ok(Math.abs(a-b)<1e-9*scale,`${name}: ${a} ${b}`);q[8]=w[16]=g;q[9]=4;q[10]=.1;
 const states=[[1,0,0,1],[.6,.4,-.3,.9],[2,-.9,.5,1.1],[.3,3,1,.2],[1.5,-2.5,0,.7]],of=(name,a,b,out)=>{if(fluxes[name].central){for(let k=0;k<4;k++)w.set(k<2?a:b,4*k);jstFlux(w,out);}else{q.set([...a,...b]);fluxes[name].of(q,out);}};
 for(const name of Object.keys(fluxes)){
  for(const a of states){of(name,a,a,f);const [r,u,v,p]=a,m=r*u;[m,m*u+p,m*v,m*(g/(g-1)*p/r+.5*(u*u+v*v))].forEach((x,k)=>near(f[k],x,20,name));}
  for(const a of states)for(const b of states){of(name,a,b,f);of(name,[b[0],-b[1],b[2],b[3]],[a[0],-a[1],a[2],a[3]],h);[-1,1,-1,-1].forEach((s,k)=>near(f[k],s*h[k],100,name));}
 }
});

test('every reconstruction keeps a constant, a mirrored row of cells gives the mirrored faces, and a line is met exactly',()=>{
 const w=new Float64Array(10),out=new Float64Array(3),back=out.slice(),rows=[[1,1.2,.9,1.6,2.4,2.1,2.2],[3,2.9,2.7,2.2,.4,.3,.3],[1,1,1,1,5,5,5]];w[7]=1e-6;w[8]=1;w[9]=1e-3;
 for(const [name,{of}] of Object.entries(rebuilds)){
  w.fill(2,0,7);of(w,out);assert.ok(Math.abs(out[0]-2)<1e-12&&Math.abs(out[1]-2)<1e-12,name);
  for(const row of rows){w.set(row);of(w,out);w.set([...row].reverse());of(w,back);assert.ok(Math.abs(out[0]-back[1])<1e-12&&Math.abs(out[1]-back[0])<1e-12,`${name} ${row}`);}
  if(name==='first'||name==='muscl-thinc-bvd')continue;
  w.set([1,2,3,4,5,6,7]);of(w,out);assert.ok(Math.abs(out[0]-3.5)<2e-3&&Math.abs(out[1]-4.5)<2e-3,`${name}: ${out}`);
 }
});

test('with every flux, reconstruction and kind of time step the ramp gives the oblique shock',()=>{
 const ramp=problemOf('wall'),all=[...Object.keys(fluxes).map(flux=>({flux})),...Object.keys(rebuilds).map(rebuild=>({rebuild})),{rebuild:'weno5-z',shocks:'alone',flux:'roe'},{values:'conserved'},...['ssprk3','heun','euler'].map(time=>({time}))];
 for(const own of all){
  const {problem,level,wrong}=prepare(ramp,{along:'36',across:'28',...own}),last=finish(cfdRun(problem,level)),{mesh,r,u,v,p,wallPressure}=last.solver,name=JSON.stringify(own);assert.deepEqual(wrong,{});assert.equal(mesh.cells,36*28);
  const [behind]=steadyTable(problem,{mesh,r,u,v,p,wallPressure,balance:last.balance}).filter(g=>g.title==='Region 2'),worst=Math.max(...behind.rows.filter(r=>r.unit!=='°').map(r=>Math.abs(r.cfd/r.exact-1)));
  assert.ok(worst<(own.rebuild==='first'?.05:.025),`${name}: ${worst}`);assert.ok(Math.abs(last.balance.in/last.balance.out-1)<2e-3,`${name}: mass ${last.balance.in/last.balance.out}`);assert.ok(last.settled||last.stalled,`${name}: ${last.total} steps`);
 }
});

const labs=[['wall'],['collision'],['airfoil'],['cone'],['cone',{bodyGeometry:'Wedge',M:3,thetaCone:15}],['nozzle-design'],['nozzle'],['nozzle',{nozzleView:'External waves'}],['normal'],['rayleigh'],['fanno'],['heat-friction'],['critical-mach'],['tube'],['tube',{unsteadyExperiment:'Single-stage piston'}]];
test('without a choice the suggested mesh and method stay as they are, and typed suggestions are the same calculation',()=>{
 for(const [lab,x] of labs){
  const problem=problemOf(lab,x),before=JSON.stringify(problem),{problem:made,level,cells,wrong,value,usual}=prepare(problem),name=problem.title;assert.equal(level,1,name);assert.deepEqual(wrong,{},name);
  if(!problem.unsteady){assert.equal(made.mesh,problem.mesh,name);assert.ok(isUsual(made.method)&&made.method.time==='implicit'&&made.method.courant===undefined&&made.method.steps===undefined,name);assert.equal(cells,buildMesh(made.mesh,1).cells,name);}
  const form=fieldsOf(problem,{value,usual,wrong}).flatMap(g=>g.fields);assert.ok(form.length>5,name);
  for(const f of form){assert.equal(String(f.value),String(f.suggested),`${name} ${f.key}`);if(f.choices)assert.ok(f.choices.some(([,list])=>list.some(([key])=>key===f.value)),`${name} ${f.key}`);}
  const typed=prepare(problem,Object.fromEntries(form.filter(f=>!f.off).map(f=>[f.key,String(f.value)])));assert.deepEqual([typed.problem,typed.level],[made,level],name);assert.equal(JSON.stringify(problem),before,name);
 }
});

test('the mesh has exactly the numbers of cells that were typed in',()=>{
 for(const [lab,x] of labs){
  const problem=problemOf(lab,x),numbers=fieldsOf(problem,prepare(problem))[0].fields.filter(f=>!f.choices);
  for(const by of [.5,.77,1.31,2,3.1]){
   const own=Object.fromEntries(numbers.map(({key,suggested})=>[key,String(2*Math.max(10,Math.round(suggested*by/2)))])),{problem:made,level,cells,wrong}=prepare(problem,own),name=`${problem.title} ${JSON.stringify(own)}`;assert.deepEqual(wrong,{},name);
   if(problem.unsteady){assert.equal(sum(tubeCounts(made,level)),+own.cells,name);continue;}
   const mesh=buildMesh(made.mesh,level),counts=countsOf(made.mesh,level);assert.equal(mesh.ni,+own.along,name);assert.equal(mesh.cells,cells,name);if(own.across)assert.equal(sum(counts.across),+own.across,name);
   for(let l=0;l<=level;l++)assert.ok(Math.min(...countsOf(made.mesh,l).across)>=(problem.mesh.sections?1:2),name); // the meshes of the start are not too coarse
  }
 }
 assert.deepEqual(share(10,[1,1,1]),[4,3,3]);assert.deepEqual(share(7,[100,1,1]),[5,1,1]);assert.equal(sum(share(1234,[3,7.5,2.25])),1234);
});

test('entries that are not possible are named, and the calculation keeps the suggestion there',()=>{
 const ramp=problemOf('wall'),{problem,wrong}=prepare(ramp,{along:'3',across:'20.5',courant:'fast',steps:''});assert.deepEqual(Object.keys(wrong).sort(),['across','along','courant','steps']);assert.equal(problem.mesh,ramp.mesh);
 assert.match(prepare(ramp,{along:'2000',across:'900'}).wrong.across,/1 800 000 cells/);assert.match(prepare(problemOf('critical-mach'),{along:'131'}).wrong.along,/even/);
 assert.match(prepare(problemOf('critical-mach'),{along:'1024',across:'400'}).wrong.across,/409 600 cells/);
 assert.ok(!prepare(ramp).long&&prepare(ramp,{along:'400',across:'200'}).long&&prepare(ramp,{along:'200',across:'100',time:'euler'}).long&&prepare(problemOf('tube'),{cells:'1000',rebuild:'dg2'}).long);
 assert.deepEqual([{},{rebuild:'weno5-z'},{rebuild:'weno5-z',flux:'jst'}].map(own=>prepare(ramp,{time:'ssprk3',...own}).long),[false,true,false]); // the page says that such runs take minutes
 assert.equal(prepare(ramp,{flux:'nothing',rebuild:'dg1'}).value.flux,'hllc');assert.equal(prepare(ramp,{rebuild:'dg1'}).value.rebuild,'muscl-vanalbada'); // Galerkin schemes are for tubes only
 const rebuild=(problem,own)=>fieldsOf(problem,prepare(problem,own)).flatMap(g=>g.fields).find(f=>f.key==='rebuild');assert.ok(rebuild(ramp,{flux:'jst'}).off);assert.ok(rebuild(problemOf('tube'),{}).choices.some(([title])=>/Galerkin/.test(title)));
});

test('a run that is lost ends with a sentence; a hot duct whose gas first bursts out of the inlet is not lost',()=>{
 assert.throws(()=>finish(cfdRun(prepare(problemOf('fanno'),{rebuild:'teno7',time:'euler',courant:'3'}).problem,1)),{message:'The calculation did not stay stable.'});
 assert.ok(finish(cfdRun(problemOf('rayleigh',{q:4000}),1)).settled);
});

test('JST comes to rest with Runge–Kutta steps at an oblique shock, not so with the coefficients of the tubes; a run that swings is not called steady',()=>{
 const ramp=problemOf('wall',{M1:3.5,theta:15}),jst=own=>prepare(ramp,{flux:'jst',time:'ssprk3',...own}),last=finish(cfdRun(jst().problem,0));assert.ok(last.settled&&last.error<1e-3,`${last.error}`);
 assert.ok(!finish(cfdRun(jst({shocks:'alone',steps:'2500'}).problem,0)).settled);
 const field=(problem,own)=>fieldsOf(problem,prepare(problem,own)).flatMap(g=>g.fields).find(f=>f.key==='shocks');for(const problem of [ramp,problemOf('fanno')]){const {label,choices}=field(problem,{flux:'jst'});assert.equal(label,'Artificial viscosity');assert.deepEqual(choices[0][1].map(([key])=>key),['damped','alone']);}
 assert.equal(field(ramp,{}).label,'At strong shocks');assert.equal(field(problemOf('fanno'),{}),undefined);assert.equal(field(problemOf('tube'),{flux:'jst'}),undefined);
 assert.ok(restless({settled:false,stopped:false,drift:4e-4,error:23}));assert.ok(!restless({settled:false,stopped:false,drift:4e-4,error:.02}));assert.ok(!restless({settled:true,stopped:false,drift:1,error:1e-8}));
});

test('a tube with fixed, equal cells has the same waves; it is offered for one gas only',()=>{
 const problem=problemOf('tube'),{problem:made,level}=prepare(problem,{cells:'500',grid:'equal',rebuild:'weno5-z',time:'ssprk3',courant:'0.4'}),frames=[];let last;for(last of tubeRun(made,level))frames.push(last.frame);
 assert.equal(last.n,500);const steps=frames.at(-1).x.map((x,i,l)=>i?x-l[i-1]:0).slice(1);assert.ok(Math.max(...steps)-Math.min(...steps)<1e-4*steps[0]);assert.ok(Math.abs(last.checks.mass-1)<1e-9&&Math.abs(last.checks.energy-1)<1e-9);
 const rows=tubeComparison(made,frames[tubeBest(made,frames)],last.counts).groups.flatMap(g=>g.rows).filter(r=>r.exact);assert.ok(rows.length>10&&rows.every(r=>Math.abs(r.cfd/r.exact-1)<.015),rows.map(r=>(100*(r.cfd/r.exact-1)).toFixed(2)).join(' '));
 const grid=x=>fieldsOf(problemOf('tube',x),prepare(problemOf('tube',x)))[0].fields.find(f=>f.key==='grid');assert.ok(!grid({}).off);assert.ok(grid({driverGas:'Helium (He)'}).off);assert.equal(grid({unsteadyExperiment:'Single-stage piston'}),undefined);
 const open=problemOf('tube',{tubeRightBoundary:openEnd});for(const [grid,words] of [['moving',2],['equal',0]]){const {setup,notes}=prepare(open,{grid}).problem;assert.equal([...setup,...notes].filter(s=>/followed by the mesh|ends there/.test(s)).length,words,grid);}
 assert.equal(kindOf(problem),'tube');assert.ok(!Object.keys(timeSteps).some(key=>timeSteps[key].steady&&fieldsOf(problem,prepare(problem)).flatMap(g=>g.fields).find(f=>f.key==='time').choices[0][1].some(([k])=>k===key)));
});
