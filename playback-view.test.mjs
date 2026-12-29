import {createAIInputPolicy} from './ai-inputs.js';
import {defaults as experimentDefaults} from './labs.js';
import {formatInput,formatResult} from './display-precision.js';
import {createUnitView} from './unit-system.js';
import {createAIGasPolicy} from './ai-gas.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('./app.js',import.meta.url),'utf8');
const solve=source.slice(source.indexOf('function setCurrentResultActions('),source.indexOf('function renderShockDetails('));
const pressureValueSync=source.slice(source.indexOf('function syncDecimalValue('),source.indexOf('function syncSweep()'));
const decimalDraftUI=source.slice(source.indexOf('const decimalDraftHint='),source.indexOf('function pauseSweepForPressureEdit('));
const decimalInputHandlers=source.slice(source.indexOf('function pauseSweepForPressureEdit('),source.indexOf("bindBackPressureNumber($('pressureScrub'))"));
class Element{
 constructor(key){
  Object.assign(this,{hidden:false,disabled:false,innerHTML:'accepted '+key,textContent:'accepted '+key,className:'status',dataset:{},attributes:{}});
 }
 replaceChildren(){this.innerHTML='';this.textContent='';}
 closest(){return this;}
 setAttribute(name,value){this.attributes[name]=value;}
 removeAttribute(name){delete this.attributes[name];}
 after(node){node.attached=true;}
 remove(){this.attached=false;}
}
function setup(current={id:'fanno',result:{},scene:{}}){
 const elements=new Map(),posted=[],body=new Element('body');
 const $=key=>{
  if(key==='solveRangeHint')return null;
  if(!elements.has(key))elements.set(key,new Element(key));
  return elements.get(key);
 };
 for(const k of ['scene','chart','legend','chartTitle','regionTablePanel','flowRelationsPanel','trackingEventPanel','ductImageNote','ductChartNote','comparison','results','status','isentropicPanel','exportSvg'])$(k);
 const context=vm.createContext({cone3DView:{update(value){$('cone3DPanel').hidden=!value;}},formatInput,formatResult,setCoefficientText:(el,text)=>{el.textContent=text;},$,current,displayedChart:{title:'Accepted chart'},
  aiInputPolicy:createAIInputPolicy(experimentDefaults),aiGasPolicy:createAIGasPolicy(),aiView:{mode:()=> 'analytical',render(){ $('aiPanel').hidden=true;$('aiSummary').hidden=true;}},incompleteDecimalControl:null,deferredDraftSolve:false,document:{querySelector:()=>null,createElement:tag=>new Element(tag),body},
  fannoSystemMode:'Nozzle + Fanno duct',fannoConditions:['Vary back pressure'],getSweepPlan(){return {enabled:true,min:.4,max:.9};},
  id:'fanno',request:4,solvePending:false,updateExampleSelection:undefined,inputs:{backRatio:.6},stopAnimation(){},stopSweep(){},syncSweep(){},
  pendingAirfoilScene(){return 'pending illustration';},clearTouchProbe(){},worker:{postMessage(message){posted.push(message);}},clearTimeout(){},timer:null});
 vm.runInContext(solve+pressureValueSync,context);return {elements,$,context,posted,body,solve:options=>context.solve(options)};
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
 for(const key of ['regionTablePanel','flowRelationsPanel','shockResults','flowChartPanel','comparison','aiPanel','aiSummary'])assert.ok(x.$(key).hidden,key);
 for(const key of ['exportJson','exportCsv','exportSvg','exportPng','pin'])assert.ok(x.$(key).disabled,key);
 assert.equal(x.$('chart').innerHTML,'');
 assert.equal(x.$('results').innerHTML,'');
 assert.equal(x.$('status').textContent,'Check inputs');
 assert.equal(x.$('notice').textContent,'Invalid state');
});

test('Incomplete input blocks result actions and defers any in-flight solve until the draft ends',()=>{
 const x=setup(),control=new Element('Mach');
 x.context.control=control;
 x.context.applied=[];
 control.value='2';
 vm.runInContext(decimalDraftUI+decimalInputHandlers+'bindDecimalEdit(control,value=>applied.push(value));',x.context);
 control.value='';
 control.oninput({});
 assert.ok(x.$('exportJson').disabled);
 control.onblur();
 assert.equal(control.value,'2');
 assert.ok(!x.$('exportJson').disabled);
 assert.equal(x.posted.length,0);
 x.solve({stream:true});
 control.value='1e-';
 control.oninput({});
 assert.equal(control.attributes['aria-invalid'],'true');
 assert.equal(x.body.attributes['data-editing-input'],'');
 assert.ok(x.$('exportJson').disabled);
 assert.ok(x.$('copyCaseLink').disabled);
 assert.equal(x.$('chart').innerHTML,'accepted chart');
 x.context.worker.onmessage({data:{request:5,ok:false,error:'Old request'}});
 x.solve({stream:true});
 assert.equal(x.posted.length,1);
 assert.equal(x.context.deferredDraftSolve,true);
 assert.equal(x.$('status').textContent,'accepted status');
 control.onblur();
 assert.equal(control.value,'2');
 assert.equal(control.attributes['aria-invalid'],undefined);
 assert.ok(x.$('exportJson').disabled);
 assert.ok(!x.$('copyCaseLink').disabled);
 assert.equal(x.body.attributes['data-editing-input'],undefined);
 assert.equal(x.$('status').textContent,'Solving…');
 assert.equal(x.posted.length,2);
 assert.equal(x.posted[1].request,6);
 assert.deepEqual(x.context.applied,[]);
});

test('The shared pressure slider follows the active sweep and the Fanno readout uses the selected units',()=>{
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
   if(!elements.has(key))elements.set(key,{hidden:false,dataset:{},setAttribute(){},insertAdjacentHTML(_,html){this.textContent+=html;}});
   return elements.get(key);
  };
  const units=createUnitView();
  const measure=(value,unit)=>`${formatResult(units.value(value,unit))} ${units.label(unit)}`;
  const ctx=vm.createContext({formatInput,formatResult,$,id,inputs,current:null,fannoSystemMode:'Nozzle + Fanno duct',fannoConditions:['Vary back pressure'],
   nozzleSolveModes:['Specified back pressure'],nozzleUsesFlowRegime:()=>false,nozzleUsesInletMach:()=>false,
   nozzleUsesAbsoluteBackPressure:()=>false,getSweepPlan:()=>({...plan,milestones:[],message:''}),fmt:String,
   sweepPlaying:false,sweepFinished:false,measure,backPressureHTML:String,fannoSolves:['Shock location / flow regime']});
  vm.runInContext(sweep+'\nsyncSweep();',ctx);
  assert.equal($('nozzleSweep').hidden,false,id);
  assert.equal($('pressureSlider').hidden,false,id);
  for(const key of ['pressureSlider','pressureScrub']){
   assert.equal($(key).value,String(inputs.backRatio));
   assert.equal($(key).min,id==='fanno'?0:plan.min);
   assert.equal($(key).max,id==='fanno'?1:plan.max);
   assert.equal($(key).disabled,id!=='fanno'&&!plan.enabled);
  }
  if(id==='fanno'){
   ctx.current={id,result:{fullSystem:true,regime:'Normal shock inside duct',shockX:2.44786,backPressure:50660,backRatio:50660/304000}};
   ctx.syncSweep();
   assert.equal($('sweepState').textContent,'Normal shock inside duct · xₛ = 2.44786 m · pᵦ = 50.66 kPa');
   units.setSystem('US');
   ctx.syncSweep();
   assert.equal($('sweepState').textContent,'Normal shock inside duct · xₛ = 8.03104 ft · pᵦ = 7.34761 psia');
  }
 }
});

test('Pressure changes solve as typed and preserve localized and incomplete decimal drafts',()=>{
 const applied=[];
 const control={type:'text',dataset:{},value:'.8',blur(){this.onblur();}};
 const context=vm.createContext({formatInput,formatResult,control,sweepPlaying:false,applied,showDecimalDraft(){},finishDecimalDraft(){}});
 vm.runInContext(pressureValueSync+decimalInputHandlers+
  'commitBackPressureRatio=value=>applied.push(value);bindBackPressureNumber(control);',context);
 for(const [draft,expected] of [['',[]],['0',[0]],['0.',[0]],['0.3',[0,.3]],['۰٫۳۶',[0,.3,.36]]]){
  control.value=draft;
  control.oninput({});
  assert.equal(control.value,draft);
  assert.deepEqual(applied,expected);
 }
 context.syncDecimalValue(control,.36);
 assert.equal(control.value,'۰٫۳۶');
 control.onkeydown({key:'Enter',preventDefault(){}});
 assert.equal(control.value,'0.36');
 assert.deepEqual(applied,[0,.3,.36]);

 for(const [draft,expected] of [['0,45',.45],['٠٫٣٦',.36],['.2',.2],['0',0],['1',1]]){
  control.value=draft;
  control.oninput({});
  assert.equal(applied.at(-1),expected,draft);
  control.onblur();
  assert.equal(control.value,String(expected));
 }
 for(const draft of ['','-','.','0,3.6','1e+']){
  control.value=draft;
  const before=applied.length;
  control.oninput({});
  assert.equal(control.value,draft);
  control.onblur();
  assert.equal(applied.length,before);
  assert.equal(control.value,'1');
 }
 assert.equal(control.dataset.decimalDraft,undefined);
 assert.equal(control.type,'text');
 assert.equal(control.inputMode,'decimal');
});

test('Fanno outlet Mach solves while typing and updates the sonic branch immediately',()=>{
 const control={type:'text',dataset:{},value:'1.5',blur(){this.onblur();}};
 const branch=new Element('inletBranch');
 branch.hidden=true;
 const inputs={targetMach:1.5},scheduled=[];
 const context=vm.createContext({formatInput,formatResult,control,inputs,request:0,$:key=>key==='value-inletBranch'?branch:null,
  schedule:stream=>scheduled.push(stream),showDecimalDraft(){},finishDecimalDraft(){}});
 vm.runInContext(pressureValueSync+decimalInputHandlers+'bindDecimalEdit(control,commitFannoOutletMach);',context);
 for(const [draft,expected] of [['',1.5],['0',0],['0.',0],['0.9',.9],['0.94',.94],['۱',1],['۰٫۹۴',.94],['0,95',.95],['.',.95]]){
  control.value=draft;
  control.oninput({});
  assert.equal(control.value,draft);
  assert.equal(inputs.targetMach,expected);
  assert.equal(branch.hidden,expected!==1);
 }
 assert.deepEqual(scheduled,[true,true,true,true,true,true]);
 control.onblur();
 assert.equal(control.value,'0.95');
 assert.equal(scheduled.length,6);
});

test('Localized input composition applies its completed value without blur',()=>{
 const applied=[],control={type:'number',dataset:{},value:'2'};
 const context=vm.createContext({formatInput,formatResult,control,applied,showDecimalDraft(){},finishDecimalDraft(){}});
 vm.runInContext(pressureValueSync+decimalInputHandlers+'bindDecimalEdit(control,value=>applied.push(value));',context);
 control.value='۰٫۹۴';
 control.oninput({isComposing:true});
 assert.deepEqual(applied,[]);
 control.oncompositionend();
 assert.deepEqual(applied,[.94]);
 control.oninput({isComposing:false});
 assert.deepEqual(applied,[.94]);
 assert.equal(control.value,'۰٫۹۴');
});

test('Geometry form rebuilds keep draft text and keyboard focus',()=>{
 const renderer=source.slice(source.indexOf('function renderInputsKeepingDecimal('),source.indexOf('function schedule('));
 for(const segment of [false,true]){
  const control={id:segment?'':'value-thetaUpper',value:'12.30',selectionStart:3,selectionEnd:5,selectionDirection:'forward',
   dataset:segment?{index:'1',property:'angle'}:{},closest:()=>segment?{id:'editor-wallSegments'}:null};
  const replacement={dataset:{},focus(options){assert.equal(options.preventScroll,true);this.focused=true;},
   setSelectionRange(...selection){assert.deepEqual(selection,[3,5,'forward']);}};
  const document={activeElement:control};
  const $=key=>segment?(assert.equal(key,'editor-wallSegments'),{
   querySelector(selector){assert.equal(selector,'input[data-index="1"][data-property="angle"]');return replacement;}
  }):(assert.equal(key,'value-thetaUpper'),replacement);
  const context=vm.createContext({formatInput,formatResult,control,document,$,renderInputs(){}});
  vm.runInContext(renderer+'renderInputsKeepingDecimal(control);',context);
  assert.equal(replacement.value,'12.30');
  assert.equal(replacement.dataset.decimalDraft,'true');
  assert.equal(replacement.focused,true);
 }
});

