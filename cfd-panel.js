// The CFD view of a lab: its own tab, mesh, method, run, pictures and tables. It reads the inputs and the analytical result
// of the page and changes neither. The user chooses the numbers of cells and the schemes in a form above the inputs of the
// case. A run starts only when it is asked for; as soon as the case or a choice changes the old field goes. The finished runs
// of a case stay in a list: their curves stand in the same charts, and with the choices of one of them its result is back.
import {cfdCase} from './cfd-cases.js?v=20261231-compare';
import {buildMesh} from './cfd-mesh.js?v=20261231-compare';
import {fieldsOf,kindOf,moreText,prepare} from './cfd-settings.js?v=20261231-compare';
import {chokedText} from './cfd-solver.js?v=20261231-compare';
import {tubeBest,tubeCounts,tubeStart} from './cfd-tube.js?v=20261231-compare';
import {cfdPicture,cfdQuantities,inMs,tubePicture} from './cfd-view.js?v=20261231-compare';
import {differenceOf,factsOf,largestDifference,restless,searchDots,steadyCharts,steadyTable,tubeCharts,tubeDistance,tubeRange,tubeTable} from './cfd-charts.js?v=20261231-compare';
import {added,curveColours,frameAt,freeSlot,namesOf,slotFor} from './cfd-runs.js?v=20261231-compare';
import {createCompareCard,mark} from './cfd-compare.js?v=20261231-compare';
import {chartSVG} from './graphics.js?v=20261229-clear-flow';
import {sampleContour} from './contour-raster.js?v=20261212-tube-field-probe';
import {createSolidScene} from './solid-scene.js?v=20261231-cfd';
import {formatFigure as fmt,formatSignificant} from './display-precision.js?v=20261212-display-precision';

// what a problem says for its pictures and tables only; everything else belongs to the calculation
const shown=new Set(['title','length','setup','notes','regions','waves','walls','section','stations','heated','flow','shock','shockAt','show','free','inflow','double','passage','around','forces','choice','window','critical','surface','still','pipe','again','exact','detached']);
const calculation=problem=>JSON.stringify(Object.fromEntries(Object.entries(problem).filter(([name])=>!shown.has(name))));
const without=new Set(['foundations','balances']);
const escape=text=>String(text).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const whole=n=>String(n).replace(/\B(?=(\d{3})+$)/g,' ');
const element=(html,className)=>{const node=document.createElement('section');node.className=className;node.innerHTML=html;return node;};
// numbers in the tables and on the colour scale
const figure=v=>Math.abs(v)>=1e4&&Math.abs(v)<1e8?whole(Number(v.toPrecision(4))):fmt(v);
const power=v=>v.toExponential(1).replace('e-','·10⁻').replace(/⁻(\d+)/,(_,d)=>'⁻'+[...d].map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[c]).join('')).replace('e+0','');
const place=(box,event)=>{box.hidden=false;const size=box.getBoundingClientRect();box.style.left=Math.max(8,Math.min(innerWidth-size.width-8,event.clientX+16))+'px';box.style.top=Math.max(8,Math.min(innerHeight-size.height-8,event.clientY+16))+'px';};
const within=(svg,event)=>{const matrix=svg?.getScreenCTM();return matrix&&new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());};

export function createCFDView({getLab,getInputs,getCurrent,isPending,unitView,display,bindPointer,bindChart,savePicture,onToggle}){
 const visual=document.querySelector('.visual-column'),output=document.getElementById('outputColumn'),methods=document.getElementById('aiMethodTabs');
 const tabs=document.createElement('div');tabs.id='cfdTabs';tabs.className='tabs';tabs.setAttribute('aria-label','CFD solution view');
 tabs.innerHTML='<button type="button" data-cfd-view="off">Analytical</button><button type="button" data-cfd-view="on">CFD</button>';methods.after(tabs);
 const panel=element(`<div class="card-head"><div><h2 id="cfdTitle"></h2></div></div>
<div class="cfd-bar"><label id="cfdChoiceLabel" hidden><span></span> <select id="cfdChoice"></select></label><button type="button" id="cfdRun">Run CFD</button><p id="cfdState" role="status"></p></div>
<div id="cfdScene" class="scene"></div><div id="cfdProbe" class="field-probe" role="tooltip" hidden></div>
<div class="cfd-time" id="cfdTimeBar" hidden><button type="button" id="cfdPlay">Play</button><input type="range" id="cfdTime" min="0" step="1" aria-label="Time"><output id="cfdNow" for="cfdTime"></output></div>
<div class="field-controls" id="cfdControls"><label for="cfdQuantity">Contour variable</label><select id="cfdQuantity">${Object.entries(cfdQuantities).map(([key,[label]])=>`<option value="${key}">${label}</option>`).join('')}</select><div class="field-scale"><span></span><div class="field-ramp" role="img" aria-label="Contour colour scale"></div><span></span></div><div class="field-scale-label"></div></div>
<div class="cfd-show"><label><input type="checkbox" id="cfdMesh"> Mesh lines</label><label id="cfdWavesLabel"><input type="checkbox" id="cfdWaves" checked> Analytical waves (dashed)</label></div>
<div class="scene-tools"><details class="export-disclosure"><summary>Export figure</summary><div><label class="export-filename">File name <input type="text" maxlength="160" autocomplete="off" placeholder="Default name"></label><button type="button" class="text-btn" data-format="png">High-resolution PNG ↓</button><button type="button" class="text-btn" data-format="svg">SVG ↓</button></div></details></div>`,'card scene-card cfd-view');panel.id='cfdPanel';panel.setAttribute('aria-label','CFD solution');
 // the cards of the curves; which one is used for what depends on the case
 const cards=Object.fromEntries(['first','second','progress'].map(name=>{const card=element(`<div class="card-head"><h2></h2></div><div class="field-controls cfd-pick" hidden></div><div class="cfd-chart"></div><div class="legend"></div><p class="cfd-note"></p>`,'card chart-card cfd-view');card.id=`cfd-${name}`;return [name,card];}));
 const compare=createCompareCard({tick,choose:number=>{const run=numbered(number);if(run)take(run.own);},remove,clear:()=>{runs=[];clear();render();},start:(field,values)=>several(values.map(value=>variant(field,value)),[field])});
 const table=element('<div class="card-head"><h2></h2></div><div class="cfd-table"></div>','card cfd-view');table.id='cfdTablePanel';
 const setup=element('<div class="card-head"><h2>CFD setup</h2><a class="text-btn" href="./guide.html#guide-cfd" target="_blank" rel="noopener">Method and limits ↗</a></div><dl></dl><ul></ul>','card cfd-view');setup.id='cfdSetupPanel';
 const probe=element('','field-probe chart-probe cfd-view');probe.id='cfdChartProbe';probe.hidden=true;
 // the choices of the user stand above the inputs of the case, in the same card
 const settings=element('<div class="card-head"><h2>CFD Settings</h2><button type="button" class="text-btn" id="cfdReset">Reset <span aria-hidden="true">↺</span></button></div><form id="cfdForm" novalidate></form><div class="cfd-go"><button type="button">Run CFD</button></div>','cfd-view');settings.id='cfdSettings';settings.setAttribute('aria-label','CFD settings');
 visual.append(panel,compare.card,...Object.values(cards),probe);output.append(table,setup);document.querySelector('.work-grid > .controls').prepend(settings);
 const $=id=>document.getElementById(id),scene=$('cfdScene'),run=$('cfdRun'),form=$('cfdForm'),quantity=$('cfdQuantity'),state=$('cfdState'),time=$('cfdTime');
 const solid=createSolidScene(scene,{name:'cfd',redraw:()=>draw(),words:text=>unitView.system==='SI'?text:unitView.text(text,4),drawn:()=>display(scene),moving:()=>{$('cfdProbe').hidden=true;}});
 // problem: what is calculated, `set` how: {level (the number of start meshes), cells, value, usual, wrong}; result: the
 // latest message of the run; frames: all times of a tube, `index` the one shown
 let on=false,leaving=false,worker=null,number=0,running=false,problem=null,set=null,key='',meshes=[],result=null,history=[],frames=[],index=0,refusal='',waiting=0,choice,margin,asked='',player=0,mapped='',built='';
 // runs: the finished runs of the case `home` (`told`: with its analytical values), as in cfd-runs.js and with {number, own (the
 // choices), asked (these with the inputs of the page), margin, history, frames, far (the difference from the analytical
 // solution)}, or with `failed` instead of a result; slot: the colour of the run that is on; wanted: the time of a tube that
 // the user has chosen; measured: {time, key (the variable)} of the differences; near, wall: what the first chart shows;
 // batch: several schemes that are calculated one after another: {list and left (choices), fields (that name them), page (the
 // inputs), form (the choices of the user), first and key (what they were before), back (whether they come back in any case)};
 // known: {page, next, reason} the last case of the page with its analytical solution; stock: the meshes
 let known={},runs=[],home='',told='',counter=0,slot=0,wanted=null,measured={time:0},near='',wall=0,batch=null;const stock=new Map();
 const own={}; // the choices of the user, for every lab and kind of mesh by themselves

 const available=()=>!without.has(getLab()),meshAt=l=>meshes[l]??=buildMesh(problem.mesh,l),wrong=()=>!!set&&Object.keys(set.wrong).length>0,numbered=number=>runs.find(r=>r.number===number);
 const ownOf=problem=>own[`${getLab()} ${kindOf(problem)}`]??={};
 function sync(){
  const here=on&&available();tabs.hidden=!available();tabs.firstElementChild.hidden=!methods.hidden;if(here)document.body.dataset.cfd='on';else delete document.body.dataset.cfd;
  for(const card of [panel,compare.card,...Object.values(cards),table,setup,settings])card.hidden=!here;
  for(const button of tabs.children){const active=(button.dataset.cfdView==='on')===on;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));}
 }
 function choose(value){
  const analytical=methods.querySelector('[data-ai-method="analytical"]');if(value&&!methods.hidden&&analytical?.getAttribute('aria-pressed')==='false'){leaving=true;analytical.click();leaving=false;} // the neural view has inputs of its own
  if(on===value)return;
  on=value;if(!on){stop();pause();}sync();onToggle?.();if(on)update();
 }
 for(const button of tabs.children)button.onclick=()=>choose(button.dataset.cfdView==='on');
 methods.addEventListener('click',event=>{if(on&&!leaving&&event.target.closest('button'))choose(false);});

 function stop(){batch=null;if(running){worker.postMessage({stop:true});asked='';for(const run of runs)run.asked='';}} // after a stop nothing begins by itself
 function clear(){pause();result=null;history=[];frames=[];index=0;mapped='';}
 function forget(){number++;running=false;if(worker)worker.postMessage({stop:true});clear();}
 const page=()=>JSON.stringify([getLab(),getInputs(),choice]),asking=own=>page()+JSON.stringify(own);
 const meshesOf=spec=>{const name=JSON.stringify(spec);if(!stock.has(name))stock.set(name,[]);return stock.get(name);}; // runs on the same mesh share it
 function empty(){runs=[];stock.clear();wanted=null;near='';wall=0;}
 // The case of the page or a choice has changed, or may have. `mine`: the next one of several schemes.
 function update(early=false,mine=false){
  sync();if(!on||!available())return; // the calculator has no flow; the next laboratory shows the CFD view again
  const read=option=>cfdCase(getLab(),getInputs(),getCurrent(),option,choice),waits=isPending()&&page()===known.page;let next=null,reason='';
  if(waits)({next,reason}=known); // the page solves the same inputs once more
  else{
   try{next=read();if(!next)reason='There is no CFD setup for this case yet.';}catch(error){reason=early?'':error.message;}
   if(!isPending())known={page:page(),next,reason};
  }
  const all=next&&JSON.stringify(next),before=batch,at=!running&&frames.length?frames[index].time:wanted,moved=!next||home!==calculation(next);
  if(next){
   if(moved){ // the runs belong to one case
    const late=(running||!!result&&!result.stopped)&&asked===asking(ownOf(next)),lost=runs.filter(r=>r.asked===asking(r.own));home=calculation(next);empty();
    if(late||lost.length){ // the inputs are the same, but the analytical solution comes only now and gives another mesh: all runs begin once more
     const first=before?.first??{...ownOf(next)},list=[...lost.map(r=>r.own),...before?.list??(late?[first]:[])],again=[...new Map(list.map(choices=>[JSON.stringify(choices),choices])).values()];
     forget();batch=null;put(first,ownOf(next));update(false,true);
     if(!before&&late&&again.length===1)begin();else several(again,before?.fields??['flux','rebuild'],before?before.back:!late);
     return;
    }
   }else if(told!==all)for(const run of runs){const set=prepare(run.margin?read(run.margin):next,run.own);Object.assign(run,{set,problem:set.problem,far:undefined});} // it has got other analytical values
   told=all;
  }
  if(before&&(!next||moved&&before.page!==page())){put(before.first,before.form);batch=null;} // an input has changed while several schemes were calculated
  const made=next&&prepare(next,ownOf(next)),name=made?calculation(made.problem)+made.level:'';next=made?.problem;
  if(next&&name===key){if(!waits){set=margin?prepare(read(margin),ownOf(next)):made;problem=set.problem;}} // at most the analytical values are new
  else{
   forget();if(!mine)batch=null;problem=next??null;set=made;key=name;meshes=meshesOf(next?.mesh);margin=undefined;refusal=reason;
   const run=next&&runs.find(r=>r.key===key&&r.result);
   if(run){ // it has been calculated before
    ({problem,set,margin,result,history,frames,asked}=run);meshes=meshesOf(problem.mesh);if(problem.unsteady)index=frames.indexOf(frameAt(frames,at??bestTime(frames)));
   }
  }
  render();
 }
 function begin(){
  worker??=Object.assign(new Worker(new URL('./cfd-worker.js?v=20261231-compare',import.meta.url),{type:'module'}),{onmessage:receive,onerror:()=>{worker.terminate();worker=null;receive({data:{run:number,failed:'The CFD program could not be loaded.'}});}});
  clear();refusal='';running=true;slot=slotFor(runs,key,!!batch);asked=asking(ownOf(problem));worker.postMessage({start:{run:++number,problem,level:set.level}});render();
 }
 function receive({data}){
  if(data.run!==number)return;
  if(data.failed){
   running=false;clear();
   if(data.failed===chokedText&&problem.again){ // the inlet stream may need more room: once more with a wider margin
    try{const next=cfdCase(getLab(),getInputs(),getCurrent(),problem.again,choice);margin=problem.again;set=prepare(next,ownOf(next));problem=set.problem;meshes=meshesOf(problem.mesh);begin();return;}catch{}
   }
   if(batch){runs=added(runs,entry({slot:-1,failed:data.failed}));advance();return;}
   refusal=data.failed+(data.failed!==chokedText?' Try a smaller Courant number, another scheme or another mesh.':Object.keys(ownOf(problem)).length?' The chosen method or mesh can also be the reason: compare with the suggested one (Reset).':'');render();return;
  }
  if(data.done)running=false;
  if(problem.unsteady){
   if(data.frame)frames.push(data.frame);index=frames.length-1;result=data;
   if(data.done&&frames.length>1)index=frames.indexOf(frameAt(frames,wanted??bestTime(frames)));
  }else{
   history.push(...data.history);const {balance,edge,level}=data,[r,u,v,p,wallPressure]=data.field,{mesh:spec}=problem,grids=meshes;let field=null;
   result={...data,get field(){return field??={mesh:edge?buildMesh(spec,level,edge):grids[level]??=buildMesh(spec,level),r,u,v,p,wallPressure,balance};}}; // only the fields that are shown need it
  }
  if(data.done&&!data.stopped){runs=added(runs,entry({margin,result,history,frames,slot}));if(batch){advance();return;}}
  if(!waiting)waiting=requestAnimationFrame(()=>{waiting=0;render();}); // a slow page shows the latest state only
 }

 // ---- several runs
 const entry=more=>({number:runs.find(r=>r.key===key)?.number??++counter,key,own:{...ownOf(problem)},asked,problem,set,...more}),bestTime=frames=>frames[tubeBest(problem,frames)].time;
 const put=(choices,mine=ownOf(problem))=>{for(const name of Object.keys(mine))delete mine[name];Object.assign(mine,choices);};
 function take(choices){put(choices);update();}
 // the choices of the form with another scheme; the Courant number and the number of steps belong to the kind of time steps
 function variant(field,value){
  const mine={...ownOf(problem),[field]:value};if(field==='time'&&value!==set.value.time){delete mine.courant;delete mine.steps;}if(value===String(set.usual[field]))delete mine[field];return mine;
 }
 function several(list,fields,back=false){
  if(!problem||running||wrong())return;
  for(const run of runs)run.slot=-1;batch={list,left:[...list],fields,page:page(),form:ownOf(problem),first:{...ownOf(problem)},key,back};advance();
 }
 // The next one of several schemes. What has been calculated before is not calculated again; at the end the choices of the
 // beginning come back if they belong to one of the runs, or if they were waiting for a run before too (`back`).
 function advance(){
  const queue=batch;
  while(queue.left.length){
   put(queue.left.shift(),queue.form);update(false,true);if(batch!==queue)return; // the case has changed meanwhile
   const run=runs.find(r=>r.key===key&&r.result);
   if(run){run.asked=asked=asking(run.own);if(run.slot<0)run.slot=freeSlot(runs);}
   else if(wrong())runs=added(runs,entry({slot:-1,failed:'A number in the form does not suit this scheme.'}));
   else{begin();return;}
  }
  batch=null;if(queue.back||runs.some(r=>r.key===queue.key&&r.result)){put(queue.first,queue.form);update(false,true);}else render();
 }
 const listed=()=>runs.some(r=>r.result&&r.result===result),taken=()=>running||result&&!listed()?[...runs,{slot}]:runs; // a run that goes on or was stopped has a colour too
 function tick(number,ticked){const run=numbered(number);if(run)run.slot=ticked?freeSlot(taken()):-1;charts();listing();}
 function remove(number){const run=numbered(number);runs=runs.filter(r=>r!==run);if(run?.result&&run.result===result)clear();render();}
 // The runs with a curve: those that are ticked, and the one in the picture if it is not in the list. One run alone, the one in
 // the picture, has no name.
 function lines(){
  const extra=result&&!listed()&&(!problem.unsteady||frames.length>1)&&{key,problem,set,result,history,frames,slot},all=runs.filter(r=>r.result&&!(running&&r.key===key));if(extra)all.push(extra);
  const drawn=all.filter(r=>r.slot>=0),names=all.length===1&&all[0].result===result?[]:namesOf(drawn,drawn.length===1?{always:['flux','rebuild']}:{});
  return drawn.map((r,i)=>({...r.result,history:r.history,frames:r.frames,problem:r.problem,name:names[i],color:curveColours[r.slot],current:r.result===result}));
 }
 // the time of the curves in a tube
 function moment(){if(frames.length)return frames[index].time;const run=runs.find(r=>r.frames?.length>1);return wanted??(run?bestTime(run.frames):0);}
 function listing(){
  if(!on)return;compare.card.hidden=!problem;if(!problem)return;
  const tube=problem.unsteady,search=!!problem.search,still=!running&&!player,key=quantity.value,fresh=still||measured.key!==key,names=namesOf(runs,{always:['flux','rebuild'],never:['mesh','grid']}),full=freeSlot(taken())<0;if(tube&&fresh)measured={key,time:still?moment():measured.time};
  const rows=runs.map((r,i)=>{
   const {number,result:own,slot,failed}=r,name=names[i];if(!own)return {number,name,wrong:`No result: ${failed}`};
   if(!tube)r.far??=search?own.search.mach:largestDifference(steadyTable(r.problem,own.field));
   else if(fresh){const {time}=measured,f=frameAt(r.frames,time);r.far=Math.abs(f.time-time)<=1e-6*problem.end?tubeDistance(r.problem,f,own.counts,key):NaN;}
   const warn=!tube&&restless(own),{far=NaN}=r,facts=[`${whole(own.cells)} cells${tube&&r.set.value.grid==='equal'?', fixed':''}`,`${whole(tube?own.steps:own.total)} steps`,`${own.seconds.toFixed(1)} s`,...warn?['not at rest']:[]].join(' · ');
   return {number,name,slot,full:full&&slot<0,shown:own===result,warn,facts,value:!Number.isFinite(far)?'—':search?far.toFixed(4):`${far<.005?'0.00':far.toFixed(far<10?2:1)} %`};
  });
  const title=!rows.some(r=>r.value&&r.value!=='—')?'':search?'Critical Mach':tube?'Mean diff.':'Largest diff.',what=cfdQuantities[key][0],press='Press a name to see that run in the picture.'+(rows.some(r=>r.full)?' Eight curves are the most in one chart: untick one to see another.':'');
  compare.show({rows,title,running,ready:!running&&!wrong(),schemes:fieldsOf(problem,set).flatMap(g=>g.fields).filter(f=>['flux','rebuild','time'].includes(f.key)&&!f.off),
   note:running&&batch?status():!rows.length?'The finished runs of this case are listed here, and their curves stand in the same charts. Run one scheme after another with the CFD settings, or several with one press.'
    :!title||search?press:`${tube?`Mean diff.: mean distance from the analytical solution at t = ${inMs(measured.time)} over the whole tube, ${key==='mach'?what:what.toLowerCase()}, in percent of its range.`:`Largest diff.: the largest difference of a state in the table “CFD and analytical solution”.${problem.section&&problem.mesh.axisymmetric?' That solution knows mean values only, so here a smaller number does not mean a better scheme.':''}`} ${press}`});
 }
 const press=()=>{if(running)stop();else if(problem&&!wrong())begin();};
 run.onclick=press;settings.querySelector('.cfd-go button').onclick=()=>{press();panel.scrollIntoView({block:'start'});};
 quantity.onchange=()=>{render();};$('cfdMesh').onchange=$('cfdWaves').onchange=()=>draw();
 $('cfdChoice').onchange=event=>{choice=event.target.value;update();};
 for(const button of panel.querySelectorAll('[data-format]'))button.onclick=()=>savePicture(button,scene.querySelector('svg'),`cfd-${getLab()}-${quantity.value}`,button.dataset.format);

 // ---- the form with the choices
 const idOf=key=>`cfd-own-${key}`,control=key=>$(idOf(key));let typed=null; // the number that is being typed
 const fieldHTML=({key,label,choices,off})=>`<div class="input-group" data-key="${key}"><div class="input-top"><label for="${idOf(key)}">${label}</label></div>${choices?`<select id="${idOf(key)}"${off?' disabled':''} aria-describedby="${idOf(key)}-hint">${choices.map(([title,options])=>{const all=options.map(([value,name])=>`<option value="${value}">${escape(name)}</option>`).join('');return title?`<optgroup label="${escape(title)}">${all}</optgroup>`:all;}).join('')}</select>`
  :`<div class="number-wrap"><input id="${idOf(key)}" type="number" step="any" inputmode="${key==='courant'?'decimal':'numeric'}" autocomplete="off" aria-describedby="${idOf(key)}-hint"></div>`}<p class="control-hint" id="${idOf(key)}-hint"></p></div>`;
 function fill(){
  settings.hidden=!on||!problem;if(settings.hidden)return;
  const groups=fieldsOf(problem,set),shape=JSON.stringify(groups.map(g=>g.fields.map(({key,label,choices,off,more})=>[key,label,choices,off,more])));
  if(shape!==built){ // other fields or other choices
   const active=document.activeElement?.id,open=form.querySelector('details')?.open;built=shape;typed=null;
   form.innerHTML=groups.map(({title,fields},i)=>{const more=fields.filter(f=>f.more);return `<h3 class="input-section">${title}</h3>${fields.filter(f=>!f.more).map(fieldHTML).join('')}${i?'':'<p class="control-hint" id="cfdCells"></p>'}${more.length?`<details class="sampling-settings"${open?' open':''}><summary>More settings <small></small></summary>${more.map(fieldHTML).join('')}</details>`:''}`;}).join('');
   if(active&&form.querySelector(`[id="${active}"]`))$(active).focus({preventScroll:true});
  }
  for(const {key,value,hint,wrong:why,more} of groups.flatMap(g=>g.fields)){
   const node=control(key),note=$(`${idOf(key)}-hint`);if(node!==typed&&node.value!==String(value))node.value=value;
   note.textContent=why||hint||'';note.hidden=!note.textContent;note.classList.toggle('cfd-wrong',!!why);node.setAttribute('aria-invalid',String(!!why));if(why&&more)form.querySelector('details').open=true;
  }
  form.querySelector('summary small').textContent=moreText(set);
  const about=[];if(!problem.unsteady)about.push(`${whole(set.cells)} cells.`,...set.level?[`The run begins on ${set.level>1?`${set.level} coarser meshes`:'a coarser mesh'}.`]:[]);
  if(set.long)about.push('With these settings a run can take several minutes.');$('cfdCells').hidden=!about.length;$('cfdCells').textContent=about.join(' ');
 }
 form.addEventListener('input',event=>{if(event.target.matches('input'))typed=event.target;});
 form.addEventListener('focusout',()=>{typed=null;});
 form.addEventListener('change',event=>{
  const key=event.target.closest('[data-key]')?.dataset.key;typed=null;if(!key||!problem)return;
  const chosen=ownOf(problem),{value}=event.target;if(value===String(set.usual[key]))delete chosen[key];else chosen[key]=value;update();
 });
 form.onsubmit=event=>event.preventDefault();
 $('cfdReset').onclick=()=>{if(!problem)return;for(const key of Object.keys(ownOf(problem)))delete ownOf(problem)[key];update();};

 // ---- the time of a tube
 function pause(){if(player){clearInterval(player);player=0;$('cfdPlay').textContent='Play';}}
 function show(i){index=Math.max(0,Math.min(frames.length-1,i));if(!player)wanted=frames[index].time;draw();charts();clock();tables();if(!player)listing();}
 $('cfdPlay').onclick=()=>{
  if(player){pause();draw();listing();return;}
  if(index>=frames.length-1)index=0;$('cfdPlay').textContent='Pause';player=setInterval(()=>{if(index>=frames.length-1||!on){pause();draw();listing();return;}show(index+1);},55);
 };
 time.oninput=()=>{pause();show(Number(time.value));};
 function clock(){
  const ready=!!problem?.unsteady&&frames.length>1;$('cfdTimeBar').hidden=!ready;if(!ready)return;
  time.max=running?result.frames:frames.length-1;time.value=index;time.disabled=$('cfdPlay').disabled=running;$('cfdNow').textContent=`t = ${inMs(frames[index].time)}`;
 }

 const value=(number,unit)=>unitView.value(number,unit),label=unit=>unitView.label(unit??'')??'',text=(v,unit)=>`${figure(value(v,unit))} ${label(unit)}`.trim();
 const long=v=>problem.length==='m'?`${formatSignificant(value(v,'m'),3)} ${label('m')}`:`${formatSignificant(v,3)} ${problem.length}`;
 function draw(){
  const box=$('cfdProbe');box.hidden=true;
  if(!problem){scene.innerHTML=`<div class="error-display">${escape(refusal)}</div>`;scene.classList.remove('solid');panel.querySelector('.cfd-show').hidden=$('cfdControls').hidden=true;return;}
  const look={quantity:quantity.value,lines:$('cfdMesh').checked,waves:$('cfdWaves').checked,sharp:running||player?1:2};let view;
  if(problem.unsteady){
   const solved=frames.length>0,counts=result?.counts??tubeCounts(problem,set.level);
   view=tubePicture(problem,solved?frames[index]:tubeStart(problem,counts),counts,{...look,solved,...solved&&{range:tubeRange(problem,frames,counts,look.quantity)}});
  }else view=cfdPicture(problem,result?.field??{mesh:meshAt(set.level)},{...look,speed:result?.search?.mach,dots:result?.search&&searchDots(problem,result)});
  view=solid.show(view,{kind:'cfd',playing:running||!!player});scene.innerHTML=view.svg;display(scene);solid.bind();
  const field=view.field;$('cfdControls').hidden=!field;panel.querySelector('.cfd-show').hidden=!field;$('cfdWavesLabel').hidden=!(problem.waves?.length||problem.shockAt!==undefined||problem.unsteady&&problem.exact&&!problem.exact.sound);if(!field)return;
  const [least,most]=panel.querySelectorAll('.field-scale span');
  const size=Math.max(Math.abs(field.min),Math.abs(field.max)),tidy=v=>Math.abs(v)<1e-6*size?0:v; // rounding errors are shown as zero
  least.textContent=text(tidy(field.min),field.units);most.textContent=text(tidy(field.max),field.units);panel.querySelector('.field-ramp').style.background=`linear-gradient(90deg,${field.palette.join(',')})`;
  panel.querySelector('.field-scale-label').textContent=field.label+' · CFD';
  const svg=scene.querySelector('svg'),hide=()=>{box.hidden=true;};
  bindPointer(scene,box,event=>{
   const at=within(svg,event),sample=at&&view.probe?.(at.x,at.y);if(!sample)return hide();
   box.innerHTML=`<strong>${escape(field.label)} = ${text(sample.value,field.units)}</strong><div>x = ${long(sample.x)}${sample.y===undefined?'':` · y = ${long(sample.y)}`}</div>`;place(box,event);
  },hide);
 }
 // the legend of several runs has their names as they are, without another format for the numbers in them
 const legendOf=series=>series.filter(s=>!s.hideLegend).map(s=>`<span>${mark(s.color,s.dash)}${escape(s.name)}</span>`).join('');
 function chart(name,{data,note='',field,picks=[]},named){
  const card=cards[name],shown=unitView.plot({chart:data}).chart,view=chartSVG(shown),prefix=`cfd-${name}-`,root=card.querySelector('.cfd-chart');
  card.querySelector('h2').textContent=unitView.text(data.title,4);
  root.innerHTML=view.svg.replace(/\sid="([^"]+)"/g,` id="${prefix}$1"`).replace(/url\(#([^)]+)\)/g,`url(#${prefix}$1)`);
  card.querySelector('.legend').innerHTML=named&&!data.heatmap?legendOf(data.series):shown.series.filter(s=>!s.hideLegend).length>1||shown.heatmap?view.legend??'':'';card.querySelector('.cfd-note').textContent=note;
  const row=card.querySelector('.cfd-pick'),html=picks.map(({id,label,options})=>`<label for="cfd-pick-${id}">${label}</label><select id="cfd-pick-${id}">${options.map(([value,text])=>`<option value="${escape(value)}">${escape(unitView.text(text,3))}</option>`).join('')}</select>`).join('');
  row.hidden=!html;if(row.dataset.html!==html)row.innerHTML=row.dataset.html=html;for(const {id,value} of picks)$(`cfd-pick-${id}`).value=value;
  if(!field){bindChart(view.axis,root,shown,prefix,probe);return;}
  // the map of a tube: values under the pointer, and a press chooses the time
  const hit=root.querySelector(`[id="${prefix}chartHit"]`),{L,R,W,H,T,B,xmin,xmax,ymin,ymax}=view.axis,map=shown.heatmap,hide=()=>{probe.hidden=true;};
  const at=event=>{const q=within(hit.ownerSVGElement,event);return q&&{x:xmin+(q.x-L)/(W-L-R)*(xmax-xmin),t:ymin+(H-B-q.y)/(H-T-B)*(ymax-ymin)};};
  bindPointer(hit,probe,event=>{
   const p=at(event),s=p&&sampleContour(map.rows,(p.x-map.left)/(map.right-map.left),p.t/map.end,map.leftFractions);if(!p||s===null)return hide();
   probe.textContent=`x = ${formatSignificant(p.x,3)} ${label('m')}, t = ${formatSignificant(p.t,3)} ms\n${field.label}: ${text(field.min+s*(field.max-field.min),field.unit)}`;place(probe,event);
  },hide);
  hit.style.cursor='pointer';hit.addEventListener('click',event=>{const p=at(event);if(p&&!running){pause();show(Math.round(p.t/ymax*(frames.length-1)));}});
 }
 function charts(){
  const curves=problem?lines():[],what=quantity.value;let list=[];
  if(!problem?.unsteady){if(curves.length)list=steadyCharts(problem,curves,what,{wall,near});}
  else if(curves.length||frames.length>1)list=tubeCharts(problem,curves,what,{time:moment(),near,...frames.length>1&&{map:{frames,counts:result.counts,range:tubeRange(problem,frames,result.counts,what),end:running?undefined:frames.at(-1).time}}});
  for(const [name,card] of Object.entries(cards)){
   const entry=list.find(c=>c.place===name);card.hidden=!on||!entry;if(!entry)continue;
   const same=entry.data.heatmap&&[quantity.value,frames.length,unitView.system,running].join();
   if(same&&same===mapped){const line=card.querySelector('[id$="finiteTimeCursor"]'),hit=card.querySelector('[id$="chartHit"]'),y=Number(hit.getAttribute('y'))+Number(hit.getAttribute('height'))*(1-entry.data.timeCursorFraction);line.setAttribute('y1',y);line.setAttribute('y2',y);continue;}
   chart(name,entry,curves.some(l=>l.name));if(same)mapped=same;
  }
 }
 cards.first.addEventListener('change',({target:{id,value}})=>{if(id==='cfd-pick-near')near=value;if(id==='cfd-pick-wall'){wall=Number(value);near='';}charts();});
 const loose=()=>!!result&&!running&&!problem.unsteady&&restless(result);
 function going(){
  if(!result)return 'Starting…';
  if(problem.unsteady)return `Time ${Math.max(0,frames.length-1)} of ${result.frames} · ${whole(result.steps)} steps`;
  return `${result.level<set.level?`Start mesh${set.level>1?` ${result.level+1} of ${set.level}`:''}`:'Final mesh'}${result.search?` · M∞ = ${result.search.mach.toFixed(4)}`:''} · step ${result.iteration} · mass error ${power(result.error)}`;
 }
 function status(){
  if(!problem)return '';
  const cells=n=>`${whole(n)} cells`,seconds=result&&`${result.seconds.toFixed(1)} s`;
  if(running)return (batch?`Scheme ${batch.list.length-batch.left.length} of ${batch.list.length}, ${namesOf([{problem,set}],{always:batch.fields})[0]}: `:'')+going();
  if(!result)return refusal||(wrong()?'Correct the marked setting to run.':'Mesh ready. Press Run CFD.');
  const how=result.stopped?'Stopped':problem.unsteady?'Finished':result.settled?'Converged':result.error>.3?`No steady result, mass error ${formatSignificant(result.error,2)}`:result.stalled?'No further convergence, changes below 0.1 %':`Step limit reached, ${loose()?`still changing by ${formatSignificant(100*result.drift,2)} %`:'changes below 0.1 %'}`;
  return `${how} · ${cells(result.cells)} · ${whole(problem.unsteady?result.steps:result.total)} ${problem.unsteady?'time steps':'steps'} · ${seconds}`;
 }
 function tables(){
  const done=result&&!running,{groups,time:at}=!done?{groups:[]}:problem.unsteady?tubeTable(problem,frames[index],result.counts):{groups:steadyTable(problem,result.field,result.search)};
  table.hidden=!done||problem.unsteady&&!groups.length;setup.hidden=!problem;
  if(!table.hidden){
   const both=groups.some(g=>g.rows.some(r=>r.exact!==undefined));table.querySelector('h2').textContent=(both?'CFD and analytical solution':'CFD solution')+(at?` at t = ${inMs(at)}`:'');
   table.querySelector('.cfd-table').innerHTML=groups.length?`<table class="region-table"><thead><tr><th scope="col">Property</th><th scope="col">CFD</th>${both?'<th scope="col">Analytical</th><th scope="col">Diff.</th>':''}</tr></thead>${groups.map(g=>`<tbody><tr class="cfd-group"><th colspan="${both?4:2}" scope="colgroup">${escape(g.title)}</th></tr>${g.rows.map(r=>{
    const unit=label(r.unit),show=v=>v===undefined||!Number.isFinite(v)?'—':figure(value(Math.abs(v)<1e-5&&!r.exact?0:v,r.unit));
    return `<tr><th scope="row">${escape(r.label)}${unit?` <small>${escape(unit)}</small>`:''}</th><td>${show(r.cfd)}</td>${both?`<td>${show(r.exact)}</td><td>${r.exact===undefined?'—':differenceOf(r)}</td>`:''}</tr>`;}).join('')}</tbody>`).join('')}</table>`:'<p class="cfd-note">Move the pointer over the picture to read values.</p>';
  }
  if(problem){
   setup.querySelector('dl').innerHTML=factsOf(problem,set,done?result:null).map(([name,words])=>`<div><dt>${name}</dt><dd>${words}</dd></div>`).join('');
   setup.querySelector('ul').innerHTML=[...problem.setup,...problem.notes??[]].map(words=>`<li>${escape(unitView.text(words,4))}</li>`).join('');
  }
 }
 function render(){
  $('cfdTitle').textContent=problem?.title??'CFD';
  const {choice:asks}=problem??{};$('cfdChoiceLabel').hidden=!asks;
  if(asks){$('cfdChoiceLabel').firstElementChild.textContent=asks.label;$('cfdChoice').innerHTML=asks.options.map(name=>`<option${name===asks.value?' selected':''}>${name}</option>`).join('');}
  draw();charts();clock();fill();listing();
  for(const button of [run,settings.querySelector('.cfd-go button')]){button.textContent=running?'Stop':result?'Run again':'Run CFD';button.classList.toggle('stop',running);button.disabled=!problem||wrong();}
  state.setAttribute('aria-live',running?'off':'polite');state.textContent=status();state.classList.toggle('warn',loose()||!!result?.stopped||!!refusal);
  tables();
 }
 sync();
 return {update,render:()=>{if(on)render();},reset(){ // another lab: its inputs are read as soon as the page has set them, the analytical values follow later
  if(batch)put(batch.first,batch.form);choice=margin=undefined;batch=null;empty();home='';forget();problem=set=null;key='';refusal='';sync();if(!on)return;render();queueMicrotask(()=>{if(on&&!problem&&available()&&getLab()!=='cone')update(true);}); // the analytical solution of a cone tells whether its shock is attached
 },get on(){return on;}};
}
