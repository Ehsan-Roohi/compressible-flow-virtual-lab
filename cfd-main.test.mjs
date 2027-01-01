import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {chapter6BookExamples,supercriticalSpikeExample,regularObliqueReflectionExamples} from './chapter6-book.js';
import {trackingPreset,regularReflectionExample} from './wave-tracker.js';
import {wallCornerReflectionPreset} from './wall-corner-reflection.js';
import {multiRampProblemPreset} from './multi-ramp-inlet.js';
import {cfdCase} from './cfd-cases.js';
import {mirrored} from './cfd-shapes.js';
import {cfdRun} from './cfd-solver.js';
import {criticalRun} from './cfd-naca.js';
import {tubeRun} from './cfd-tube.js';
import {prepare} from './cfd-settings.js';
import {jumpOf,mainRows,shocksIn,thinGas} from './cfd-results.js';
import {differenceOf,steadyCharts,steadyTable,tubeCharts,tubeTable,tubeWaves} from './cfd-charts.js';

const close=(a,b,most,text)=>assert.ok(Math.abs(a-b)<=most,`${text}: ${a} is not ${b}`);
const caseOf=(lab,x={})=>{const inputs={...defaults(lab),...x};let data=null;try{data=calculate(lab,inputs);}catch{}return cfdCase(lab,inputs,data);};
const book=lab=>chapter6BookExamples.filter(e=>e.lab===lab),ramps=(more={})=>({...multiRampProblemPreset,inletLowerSegments:[{angle:7,length:.5},{angle:15,length:.5}],...more});

test('a jump has the place of its middle and the width from 10 to 90 percent',()=>{
 const curve=(f,n=400)=>Array.from({length:n},(_,i)=>{const x=(i+.5)/n;return [x,f(x)];});
 // one cell to the next: the middle lies between them, and 80 % of a straight line is .8 of a cell
 const step=jumpOf(curve(x=>x<.3?1:3),[1,3]);close(step.place,.3,1e-12,'place of a step');close(step.width,.8/400,1e-12,'width of a step');close(step.cells,.8,1e-9,'cells of a step');
 // tanh((x − a)/d) goes from −.8 to .8 over 2·artanh(.8)·d = ln 9 · d
 for(const d of [.01,.03]){const smooth=jumpOf(curve(x=>2+Math.tanh((x-.437)/d)),[1,3]);close(smooth.place,.437,2e-5,'place of a smooth jump');close(smooth.width,Math.log(9)*d,2e-4,'width of a smooth jump');close(smooth.cells,400*Math.log(9)*d,.1,'its cells');}
 // the flow rises before the shock and goes on rising behind it: only the jump itself counts
 const sloped=jumpOf(curve(x=>(x<.6?.8+.3*x:2.6+.5*x)+0),[.98,2.9]);close(sloped.place,.6,2e-3,'place between slopes');assert.ok(sloped.cells<3,`${sloped.cells} cells between slopes`);
 // from high to low
 const down=jumpOf(curve(x=>x<.7?5:2),[5,2]);close(down.place,.7,1e-12,'place of a fall');close(down.cells,.8,1e-9,'cells of a fall');
 // waves beside the shock do not make it wider
 const waves=jumpOf(curve(x=>(x<.5?1:3)+(x>.5?.3*Math.exp(-40*(x-.5))*Math.cos(120*(x-.5)):0)),[1,3]);assert.ok(waves.cells<1.5,`${waves.cells} cells beside waves`);
 // nothing of a jump, and one that ends too early
 assert.equal(jumpOf(curve(()=>1),[1,3]),null);const half=jumpOf(curve(x=>x<.3?1:2.6),[1,3]);close(half.place,.3,2e-3,'place of a weak jump');assert.ok(!(half.width>0),`no width without 90 %: ${half.width}`);
 // of two jumps the wanted one
 const two=curve(x=>x<.2?1:x<.5?3:x<.8?1:3);close(jumpOf(two,[1,3],.21).place,.2,2e-3,'the first of two');close(jumpOf(two,[1,3],.8).place,.8,2e-3,'the second of two');
});

const channel={wallShape:'Custom wall',boundaryMode:'Channel',channelSolver:'Method of characteristics',M1:3,channelHeight:1,wallSegments:[{angle:-8,length:6}],upperWallSegments:[{angle:8,length:6}],mocResolution:81,mocStation:1,mocLines:'Shown'};
const wedge={bodyGeometry:'Wedge',M:3,thetaCone:15};
const named=[
 ['ramp','wall',{M1:2.5,theta:15},['Shock angle β']],['detached ramp','wall',{M1:2.5,theta:44},['Distance of the shock in front of the corner']],
 ['corner','wall',{wallShape:'Expansion corner',M1:2.5,theta:15},['Mach number behind the fan','Static pressure behind the fan']],
 ['reflection','wall',trackingPreset('reflection'),null],['wall reflection','wall',regularObliqueReflectionExamples.wall.inputs,['Place where the shock meets the lower wall','Static pressure, region 3']],
 ['corner reflection','wall',wallCornerReflectionPreset,null],['shock and fan','wall',trackingPreset('shock-fan'),null],['tracked reflection','wall',trackingPreset(regularReflectionExample),null],
 ['spike','wall',supercriticalSpikeExample.inputs,['Stagnation pressure recovery p₀/p₀₁','Mach number, region 4']],
 ...['Normal shock','Wall reflections','Compression only'].map(inletTerminal=>[`inlet, ${inletTerminal}`,'wall',ramps({inletTerminal}),['Stagnation pressure recovery p₀/p₀₁',null]]),
 ['inlet below','wall',ramps({inletFlowSide:'Flow below wedge'}),['Stagnation pressure recovery p₀/p₀₁',null]],['inlet, both sides','wall',ramps({inletFlowSide:'Both sides'}),['Stagnation pressure recovery, upper side','Stagnation pressure recovery, lower side']],
 ['channel','wall',channel,null],['crossing','collision',{},['Angle of the slip line','Pressure difference across the slip line']],['equal crossing','collision',{theta2:8,theta3:8},['Angle of the slip line','Pressure difference across the slip line']],
 ...book('wall').map((e,i)=>[`book ${i}`,'wall',e.inputs,null]),
 ['airfoil','airfoil',{},['Lift coefficient','Wave drag coefficient']],['wedge','cone',wedge,['Shock angle β','Wave drag coefficient']],['wedge at an angle','cone',{...wedge,wedgeAlpha:8},[null,null,'Wave drag coefficient']],
 ['detached wedge','cone',{...wedge,M:1.6,thetaCone:25},['Distance of the shock in front of the tip','Wave drag coefficient']],['cone','cone',{},null],['wedge near a wall','cone',{...regularObliqueReflectionExamples.cone.inputs},null],
 ['nozzle','nozzle',{},['Place of the shock','Numerical width of the shock on the axis','Mach number at the exit']],['jet','nozzle',{nozzleView:'External waves',backRatio:.02},null],['nozzle and jet','nozzle',{nozzleView:'Nozzle + external waves',backRatio:.02},['Exit pressure over back pressure pₑ/pᵦ','Mach number at the exit','Mass flow rate']],
 ['nozzle design','nozzle-design',{},['Lowest Mach number in the exit','Highest Mach number in the exit','Largest flow angle in the exit']],['normal shock','normal',{},['Mach number behind the shock','Static pressure behind the shock','Numerical width of the shock']],
 ['heat','rayleigh',{},['Mach number at the outlet','Static pressure at the outlet']],['friction','fanno',{},['Mach number at the outlet','Static pressure at the outlet']],['both','heat-friction',{},['Mach number at the outlet','Static pressure at the outlet']],
];
const short=(problem,own={},most=14)=>{const {problem:p,level}=prepare(problem,own);let last,n=0;for(last of cfdRun(p,level,{every:10}))if(++n>most)break;const {mesh,r,u,v,p:pressure,wallPressure}=last.solver;return {problem:p,field:{mesh,r,u,v,p:pressure,wallPressure,balance:last.balance}};};

test('every case names what matters most, and the table has it',()=>{
 for(const [name,lab,x,labels] of named){
  const problem=caseOf(lab,x),{field}=short(problem),groups=steadyTable(problem,field),rows=mainRows(problem.main,groups),ids=groups.flatMap(g=>g.rows.map(r=>r.id));
  assert.ok(problem.main?.length,`${name} names its main result`);assert.equal(new Set(ids).size,ids.length,`${name}: every row has a name of its own, ${ids.join()}`);assert.ok(ids.every(Boolean),`${name}: ${ids.join()}`);
  assert.ok(rows.length&&rows.length<5,`${name}: ${rows.length} of ${JSON.stringify(problem.main)} in ${ids.join()}`);assert.ok(rows.every(r=>r.label&&(r.words||r.cfd===r.cfd)),name);
  if(labels){assert.ok(problem.main.length===labels.length,`${name}: ${JSON.stringify(problem.main)}`);for(const r of rows)assert.ok(labels.some(l=>!l||l===r.label),`${name}: ${r.label}`);}
 }
});

test('upside down, the slip line and the wall that is hit turn with the case',()=>{
 const above=caseOf('collision',{}),{marks}=mirrored({...above,marks:{...above.marks,hits:[{line:0,levels:[1,2],exact:.5,title:'a'}],recovery:[{region:'3',title:'b'}]}}),{slip}=above.marks,down=list=>list.map(([x,y])=>[x,-y]);
 assert.deepEqual(marks,{slip:{above:down(slip.below),below:down(slip.above),exact:-slip.exact},hits:[{line:1,levels:[1,2],exact:.5,title:'a'}],recovery:[{region:'3',title:'b'}]});
});

test('the main results of finished runs are the analytical ones',()=>{
 const full=(problem,own)=>{const {problem:p,level}=prepare(problem,own);let last;for(last of cfdRun(p,level,{every:20}));const {mesh,r,u,v,p:pressure,wallPressure}=last.solver;return Object.fromEntries(mainRows(problem.main,steadyTable(problem,{mesh,r,u,v,p:pressure,wallPressure,balance:last.balance})).map(r=>[r.id,r]));};
 const ramp=full(caseOf('wall',{M1:2.5,theta:15}));close(ramp['shock.0'].cfd,ramp['shock.0'].exact,.4,'shock angle');
 const reflection=full(caseOf('wall',regularObliqueReflectionExamples.wall.inputs));close(reflection['hit.0'].cfd/reflection['hit.0'].exact,1,.02,'place of the reflection');
 const ramjet=full(caseOf('wall',book('wall').find(e=>/9/.test(e.inputs.bookExample??''))?.inputs));close(ramjet['hit.0'].cfd/ramjet['hit.0'].exact,1,.02,'place in the inlet');close(ramjet['recovery.0'].cfd,ramjet['recovery.0'].exact,.02,'recovery behind the reflection');
 const crossing=full(caseOf('collision',{}));close(crossing['slip.angle'].cfd,crossing['slip.angle'].exact,.5,'slip line');close(crossing['slip.p'].cfd/crossing['slip.p'].of,0,.01,'pressure on both sides of the slip line');assert.equal(crossing['slip.p'].exact,0);assert.match(differenceOf(crossing['slip.p']),/^[+−]?0\.\d\d %$/);
 const normal=full(caseOf('normal',{}));assert.ok(normal['normal.0.cells'].cfd>=.8&&normal['normal.0.cells'].cfd<6,`${normal['normal.0.cells'].cfd} cells`);
});

test('the airfoil names the theory that it is compared with, and its choice does not change the calculation',()=>{
 const both=caseOf('airfoil',{airfoilMethod:'Compare both'}),expansion=caseOf('airfoil',{airfoilMethod:'Shock–Expansion'}),linear=caseOf('airfoil',{airfoilMethod:'Linearized theory'});
 assert.deepEqual([both,expansion,linear].map(p=>p.theory.name),['shock–expansion theory','shock–expansion theory','linearized theory']);
 for(const p of [both,linear])assert.deepEqual([p.mesh,p.patches,p.ref],[expansion.mesh,expansion.patches,expansion.ref]);
 const groups=Object.fromEntries([both,expansion,linear].map((p,i)=>[i,steadyTable(p,short(p).field).filter(g=>/^Forces/.test(g.title))])),values=(g,key)=>g.rows.map(r=>r[key]);
 assert.deepEqual(groups[0].map(g=>g.title),['Forces','Forces beside the linearized theory']);assert.equal(groups[1].length,1);assert.equal(groups[2].length,1);
 assert.deepEqual(values(groups[0][1],'exact'),values(groups[2][0],'exact'));assert.deepEqual(values(groups[0][0],'exact'),values(groups[1][0],'exact'));assert.deepEqual(values(groups[0][0],'cfd'),values(groups[2][0],'cfd'));
 assert.ok(both.corners.length===2&&both.corners.every(c=>c.x>0&&c.x<1)&&new Set(both.corners.map(c=>c.side)).size===2,JSON.stringify(both.corners));assert.deepEqual(caseOf('airfoil',{airfoilShape:'Flat plate'}).corners,[]);
 const {problem,field}=short(both),line={field,history:[[0,1],[1,.5]],done:true},[one]=steadyCharts(problem,[line],'pressure'),roe={...line,name:'Roe',color:'#d9571c'},hllc={...line,name:'HLLC',color:'#0a9b86',current:true};
 assert.match(one.data.ylabel,/Cp/);assert.equal(one.data.invertYAxis,true);assert.deepEqual(one.data.series.map(s=>s.name),['Upper surface · CFD','Upper surface · analytical','Lower surface · CFD','Lower surface · analytical']);assert.deepEqual(one.data.verticals.map(v=>v.edge),['top','bottom']);
 const [two]=steadyCharts(problem,[roe,hllc],'pressure'),[lower]=steadyCharts(problem,[roe,hllc],'pressure',{wall:'1'});
 assert.deepEqual(two.data.series.map(s=>s.name),['Roe','Roe','HLLC','HLLC','Analytical, upper surface','Analytical, lower surface']);assert.deepEqual(lower.data.series.map(s=>s.name),['Roe','HLLC','Analytical']);assert.deepEqual(lower.data.verticals.map(v=>v.edge),['bottom']);assert.equal(two.picks[0].value,'');assert.equal(lower.picks[0].value,'1');
 // the first pressure coefficient of the upper surface is that of its analytical state
 const {coefficient:{p,q},walls}=problem;close(one.data.series[1].points[0][1],(walls[0].exact[0][1]-p)/q,1e-12,'pressure coefficient');
});

test('the critical Mach number names the surface that is sonic first',()=>{
 for(const [x,words] of [[{},null],[{criticalNacaCode:'2412'},'Upper surface'],[{criticalNacaCode:'0012',criticalAlpha:0},'Both surfaces']]){
  const problem=caseOf('critical-mach',x),{problem:p,level}=prepare(problem,{});let last;for(last of criticalRun(p,level,{every:40}));const {mesh,r,u,v,p:pressure,wallPressure}=last.solver,groups=steadyTable(problem,{mesh,r,u,v,p:pressure,wallPressure,balance:last.balance},last.search),row=mainRows(problem.main,groups).find(q=>q.id==='first');
  assert.match(row.words,/^(Upper|Lower|Both) surfaces?$/);if(words)assert.equal(row.words,words,JSON.stringify(x));if(row.wordsExact)assert.equal(row.words,row.wordsExact,JSON.stringify([x,problem.first]));
  // the chart of the search: the runs on the final mesh are its curve, those on the start mesh are small points beside it
  const {runs,mach,highest}=last.search,field={mesh,r,u,v,p:pressure,wallPressure,balance:last.balance},{data,note}=steadyCharts(problem,[{field,search:last.search,history:last.history,done:true,current:true}],'mach').find(c=>c.place==='second'),[curve,start,sound]=data.series;
  assert.deepEqual([data.series.length,curve.points.length+start.points.length,start.width,sound.name],[3,runs.length,0,'Speed of sound']);assert.ok(runs.filter(q=>q[2]).length===curve.points.length&&runs.at(-1)[2],'runs on the final mesh');assert.match(note,/small ones/);
  assert.ok(curve.points.some(([a,b])=>a===mach&&b===highest),'the last run is on the curve');assert.ok(curve.points.every(([,b],i,all)=>!i||b>all[i-1][1]),`a faster stream, a higher local Mach number: ${JSON.stringify(curve.points)}`);
 }
});

test('where the calculation misses the state behind a strong fan, a warning says so',()=>{
 const corner=(M1,theta)=>caseOf('wall',{wallShape:'Expansion corner',M1,theta}),extreme=corner(2,90);
 assert.ok(extreme.caution&&!extreme.main,'almost a vacuum: the warning stands in place of the main results');assert.deepEqual(mainRows(extreme.main,[]),[]);
 const after=(problem,more)=>{const {value}=prepare(problem),own=more&&Object.fromEntries(['along','across'].map(key=>[key,String(more*value[key])])),{problem:p,level}=prepare(problem,own);let last;for(last of cfdRun(p,level,{every:40}));const {mesh,r,u,v,p:pressure,wallPressure}=last.solver,groups=steadyTable(problem,{mesh,r,u,v,p:pressure,wallPressure,balance:last.balance}),row=groups.flatMap(g=>g.rows).find(q=>q.id==='2.M');return {words:thinGas(groups,problem),off:row.cfd/row.exact-1,main:mainRows(problem.main,groups).length};};
 // Mach number of the stream, angle, and the largest error of the Mach number behind the fan on the suggested mesh
 for(const [M1,theta,most,told] of [[2.5,15,.001,false],[5,10,.004,false],[3,49.6,.12,true],[5,25.4,.16,true],[10,15,.36,true]]){const {words,off,main}=after(corner(M1,theta));assert.equal(main,2);assert.ok(Math.abs(off)<most,`${M1}, ${theta}°: ${off}`);assert.equal(!!words,told,`${M1}, ${theta}°`);if(told)assert.match(words,/^Behind a strong expansion .* in this part of the table: Region 2\./);}
 // more cells bring the values closer, and a small error needs no warning
 const usual=after(corner(10,9.2)),fine=after(corner(10,9.2),2);assert.ok(usual.words&&!fine.words&&Math.abs(fine.off)<.4*Math.abs(usual.off),`${usual.off}, ${fine.off}`);
 // another reason for a low Mach number is not this one
 assert.equal(thinGas([{title:'Region 2',rows:[{id:'2.M',cfd:2,exact:4},{id:'2.p',cfd:21.35,exact:1.1}]}],{gamma:1.4}),'','a stream that is not yet expanded keeps its stagnation pressure');
});

test('a bent shock in a nozzle is wider in the mean of the sections than on the axis',()=>{
 const rows=problem=>Object.fromEntries(steadyTable(problem,short(problem,{},400).field).flatMap(g=>g.rows).map(r=>[r.id,r])),nozzle=rows(caseOf('nozzle',{backRatio:.6})),duct=rows(caseOf('normal',{}));
 assert.ok(nozzle['normal.0.axis'].cfd>.8&&nozzle['normal.0.axis'].cfd<2,`${nozzle['normal.0.axis'].cfd} cells on the axis`);assert.ok(nozzle['normal.0.cells'].cfd>1.3*nozzle['normal.0.axis'].cfd,`${nozzle['normal.0.cells'].cfd} cells in the mean`);assert.equal(duct['normal.0.axis'],undefined);
});

test('places and widths of the shocks stand under the chart, for all runs',()=>{
 for(const [lab,x,count] of [['nozzle',{},1],['normal',{},1],['rayleigh',{},0]]){
  const problem=caseOf(lab,x),{field}=short(problem,{},400),line={field,history:[[0,1],[1,.5]],done:true},charts=(near='')=>steadyCharts(problem,[{...line,name:'Roe',color:'#d9571c'},{...line,name:'HLLC',color:'#0a9b86',current:true}],'mach',{near})[0];
  assert.equal(shocksIn(problem).length,count,lab);const all=charts();assert.equal(!!all.waves,!!count,lab);if(!count)continue;
  const {groups,unit}=all.waves;assert.equal(unit.slice(0,2),'x/',lab);assert.deepEqual(groups[0].rows.map(r=>[r.name,r.color]),[['Roe','#d9571c'],['HLLC','#0a9b86']]);assert.equal(!!groups[0].exact,lab!=='normal');
  const [row]=groups[0].rows,rows=steadyTable(problem,field).find(g=>g.title==='Normal shock').rows;assert.equal(rows.find(r=>r.id==='normal.0.width').cfd,row.width);assert.equal(rows.find(r=>r.id==='normal.0.cells').cfd,row.cells);if(lab==='nozzle')assert.equal(rows.find(r=>r.id==='normal.0.x').cfd,row.place);assert.ok(row.to>row.from&&row.width===row.to-row.from,lab);
  const {data}=charts(all.picks.find(p=>p.id==='near').options[1][0]);assert.equal(data.markers.length,4,lab);for(const m of data.markers)assert.ok(m.x>=data.xRange[0]&&m.x<=data.xRange[1]&&m.y>=data.yRange[0]&&m.y<=data.yRange[1],lab);
 }
});

test('the waves of a tube have a place and a width of their own at one time',()=>{
 const problem=caseOf('tube',{}),run=own=>{const {problem:p,level}=prepare(problem,own),frames=[];let last;for(last of tubeRun(p,level))frames.push(last.frame);return {problem:p,frames,counts:last.counts};};
 const roe={...run({flux:'roe'}),name:'Roe',color:'#d9571c'},fixed={...run({grid:'equal'}),name:'equal cells',color:'#0a9b86'},time=roe.frames.findLast(f=>f.time<.75*problem.exact.until).time,[chart]=tubeCharts(problem,[roe,fixed],'mach',{time}),{groups,unit}=chart.waves;
 assert.equal(unit,'m');assert.equal(chart.waves.time,time);const at=text=>groups.find(g=>text.test(g.title));
 const shock=at(/^Shock.*pressure/),contact=at(/^Surface.*density/),fan=at(/^Expansion.*pressure/);assert.ok(shock&&contact&&fan,groups.map(g=>g.title).join());
 for(const row of shock.rows){close(row.place,shock.exact.place,.02,'shock of the tube');assert.ok(row.cells>=.79&&row.cells<7,`${row.cells} cells`);}assert.equal(shock.exact.width,0);
 assert.equal(contact.rows[0].followed,true);assert.ok(!contact.rows[1].followed&&contact.rows[1].cells>1,JSON.stringify(contact.rows[1]));close(contact.rows[1].place,contact.exact.place,.03,'surface of the gases');
 assert.ok(fan.exact.width>0&&fan.exact.cells===undefined);for(const row of fan.rows)close(row.width/fan.exact.width,1,.12,'width of the fan');
 for(const {id,kind} of tubeWaves(problem).filter(w=>w.at(time))){const [{data,waves,note}]=tubeCharts(problem,[roe,fixed],'density',{time,near:id});assert.equal(waves.groups.length,1);assert.equal(waves.groups[0].id,id);assert.equal(data.markers?.length??0,kind==='contact'?2:4,id);assert.match(note,/10 and 90 %/);}
 const rows=mainRows(problem.main,tubeTable(problem,roe.frames.find(f=>f.time===time),roe.counts).groups);assert.equal(rows[0].id,'speed.0');close(rows[0].cfd/rows[0].exact,1,.02,'speed of the shock');
});
