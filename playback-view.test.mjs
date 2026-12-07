import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./app.js',import.meta.url),'utf8');
const solve=source.slice(source.indexOf('function setCurrentResultActions('),source.indexOf('function renderShockDetails('));
class Element{
 constructor(key){
  Object.assign(this,{hidden:false,disabled:false,innerHTML:'accepted '+key,textContent:'accepted '+key,className:'status',dataset:{}});
 }
 replaceChildren(){this.innerHTML='';this.textContent='';}
 closest(){return this;}
}
function setup(current={id:'fanno'}){
 const elements=new Map(),posted=[];
 const $=key=>{
  if(key==='solveRangeHint')return null;
  if(!elements.has(key))elements.set(key,new Element(key));
  return elements.get(key);
 };
 for(const k of ['scene','chart','legend','chartTitle','regionTablePanel','flowRelationsPanel','trackingEventPanel','ductImageNote','ductChartNote','comparison','results','status','isentropicPanel','exportSvg'])$(k);
 const context=vm.createContext({$,current,displayedChart:{title:'Accepted chart'},document:{querySelector:()=>null},
  fannoSystemMode:'Nozzle + Fanno duct',fannoConditions:['Vary back pressure'],getSweepPlan(){return {enabled:true,min:.4,max:.9};},
  id:'fanno',request:4,solvePending:false,updateExampleSelection:undefined,inputs:{backRatio:.6},stopAnimation(){},stopSweep(){},syncSweep(){},
  pendingAirfoilScene(){return 'pending illustration';},worker:{postMessage(message){posted.push(message);}}});
 vm.runInContext(solve,context);return {elements,$,context,posted,solve:options=>context.solve(options)};
}
test('A live pressure step preserves accepted scene, panels and status until the worker replies',()=>{
 const x=setup(),before=structuredClone([...x.elements]);
 x.solve({stream:true});
 assert.deepEqual(structuredClone([...x.elements].filter(([k])=>!['fieldProbe','chartProbe'].includes(k))),before);
 assert.equal(x.context.solvePending,true);assert.equal(x.posted.length,1);assert.equal(x.posted[0].request,5);assert.equal(x.posted[0].inputs.backRatio,.6);
});
test('Cold and unrelated-lab requests clear stale content and expose pending state',()=>{
 for(const [state,stream]of [[null,true],[{id:'rayleigh'},true],[{id:'fanno'},false]]){
  const x=setup(state);x.solve({stream});assert.equal(x.context.current,null);assert.equal(x.$('regionTablePanel').hidden,true);assert.equal(x.$('scene').innerHTML,'pending illustration');assert.equal(x.$('chart').innerHTML,'');assert.equal(x.$('status').textContent,'Solving…');assert.equal(x.$('exportSvg').disabled,true);assert.equal(x.posted.length,1);
 }
});

test('Manual Fanno pressure includes vacuum outside the playback interval',()=>{
 for(const [input,expected]of [[0,0],[.01,.01],[.6,.6],[1,1]]){
  const x=setup();Object.assign(x.context.inputs,{ductProblem:'Nozzle + Fanno duct',fannoCondition:'Vary back pressure',backRatio:input});x.solve({stream:true});assert.equal(x.posted[0].inputs.backRatio,expected);assert.equal(x.context.inputs.backRatio,expected);
 }
});
test('A rejected live step hides all accepted results and clears their export state',()=>{
 const x=setup();
 x.solve({stream:true});
 x.context.worker.onmessage({data:{request:4,ok:false,error:'Superseded'}});
 assert.equal(x.$('regionTablePanel').hidden,false);
 x.context.worker.onmessage({data:{request:5,ok:false,error:'Invalid state'}});
 assert.equal(x.context.current,null);
 assert.equal(x.context.displayedChart,null);
 assert.equal(x.context.solvePending,false);
 for(const key of ['regionTablePanel','flowRelationsPanel','shockResults','flowChartPanel','comparison'])assert.ok(x.$(key).hidden,key);
 for(const key of ['exportJson','exportCsv','exportSvg','exportPng','pin'])assert.ok(x.$(key).disabled,key);
 assert.equal(x.$('chart').innerHTML,'');
 assert.equal(x.$('results').innerHTML,'');
 assert.equal(x.$('status').textContent,'Check inputs');
 assert.equal(x.$('notice').textContent,'Invalid state');
});

test('The shared pressure slider follows the active sweep in both nozzle and Fanno labs',()=>{
 const template=readFileSync(new URL('./index.html',import.meta.url),'utf8');
 const sliderTag=template.match(/<input id="pressureSlider"[^>]*>/)?.[0];
 assert.ok(sliderTag);
 assert.doesNotMatch(sliderTag,/\bhidden\b/);
 const sweep=source.slice(source.indexOf('function sweepInputRange('),source.indexOf('function stopSweep()'));
 for(const [id,inputs,plan] of [
  ['nozzle',{nozzleSolve:'Specified back pressure',backRatio:.7},{enabled:true,min:.001,max:1}],
  ['fanno',{ductProblem:'Nozzle + Fanno duct',fannoCondition:'Vary back pressure',backRatio:0},{enabled:true,min:.4,max:.9}],
  ['nozzle',{nozzleSolve:'Specified back pressure',backRatio:.8},{enabled:false,min:.001,max:1,canEnable:true}],
 ]){
  const elements=new Map(),$=key=>{
   if(!elements.has(key))elements.set(key,{hidden:false,dataset:{},setAttribute(){}});
   return elements.get(key);
  };
  const ctx=vm.createContext({$,id,inputs,current:null,fannoSystemMode:'Nozzle + Fanno duct',fannoConditions:['Vary back pressure'],
   nozzleSolveModes:['Specified back pressure'],nozzleUsesFlowRegime:()=>false,nozzleUsesInletMach:()=>false,
   nozzleUsesAbsoluteBackPressure:()=>false,getSweepPlan:()=>({...plan,milestones:[],message:''}),fmt:String,
   sweepPlaying:false,sweepFinished:false});
  vm.runInContext(sweep+'\nsyncSweep();',ctx);
  assert.equal($('nozzleSweep').hidden,false,id);
  assert.equal($('pressureSlider').hidden,false,id);
  for(const key of ['pressureSlider','pressureScrub']){
   assert.equal($(key).value,inputs.backRatio);
   assert.equal($(key).min,id==='fanno'?0:plan.min);
   assert.equal($(key).max,id==='fanno'?1:plan.max);
   assert.equal($(key).disabled,id!=='fanno'&&!plan.enabled);
  }
 }
});
