// Optional AI view; never overwrites analytical solver results, saved cases, or exports.
import {aiLabs,loadAIModels,aiExperiment} from './ai-surrogates.js?v=20261214-sciml-more-modes';
import {formatResult} from './display-precision.js';
import {chartSVG} from './graphics.js?v=20261212-collision-contour-kpa';
const names={rayleigh:'Rayleigh flow',fanno:'Fanno flow',wall:'Oblique shock',oblique:'Oblique shock',nozzle:'Nozzle flow',tube:'Shock tube'};
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const fmt=n=>Number.isFinite(n)?formatResult(n):'—';
const error=(a,b)=>Math.abs(a-b);
const pct=(a,b)=>Math.abs(a)>1e-12?fmt(100*error(a,b)/Math.abs(a))+'%':'—';

export function createAIView({getLab,getCurrent,getRawInputs,unitView,loadPreset,onModeChange}){
 const tabs=document.getElementById('aiMethodTabs'),panel=document.getElementById('aiPanel'),summary=document.getElementById('aiSummary');
 const modes=new Map(),tasks=new Map(),properties=new Map();
 let generation=0;
 const mode=id=>modes.get(id)??'analytical';
 function updateTabs(){
  const id=getLab(),enabled=aiLabs.includes(id);
  tabs.hidden=!enabled;
  // Keep the reference chart state intact; only suppress its redundant display in comparison mode.
  document.body.dataset.aiView=enabled?mode(id):'analytical';
  tabs.querySelectorAll('button').forEach(b=>{
   const active=b.dataset.aiMethod===mode(id);
   b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
  });
  if(!enabled){panel.hidden=true;summary.hidden=true;}
 }
 function controls(id,exp){
  const duct=['rayleigh','fanno'].includes(id),task=tasks.get(id)??'inverse',property=properties.get(id)??'p';
  return '<div class="ai-controls">'+(duct?'<label>Neural task<select id="aiTask"><option value="inverse" '+(task==='inverse'?'selected':'')+'>'+'Duct solution · known data'+'</option><option value="forward" '+(task==='forward'?'selected':'')+'>Forward · sonic ratios</option></select></label>':'')+
   (exp?.choices?'<label>Plot property<select id="aiProperty">'+exp.choices.map(([key,label])=>'<option value="'+esc(key)+'" '+(key===property?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>':'')+
   '<button type="button" id="aiBenchmarkCase" class="text-btn">Load AI benchmark case</button></div>';
 }
 function renderControls(id){
  const task=document.getElementById('aiTask'),property=document.getElementById('aiProperty');
  if(task)task.onchange=()=>{tasks.set(id,task.value);render();};
  if(property)property.onchange=()=>{properties.set(id,property.value);render();};
  document.getElementById('aiBenchmarkCase')?.addEventListener('click',()=>loadPreset(id));
 }
 function display(n,unit){return fmt(unitView.value(n,unit));}
 function unit(unit){return unitView.label(unit??'')??'';}
 const title=(text)=>'<div class="card-head"><h2>'+esc(text)+'</h2></div>';
 function table(rows,compare){
  const headings=['Property',...(compare?['Analytical']:[]),'AI prediction',...(compare?['Abs. error','Rel. error']:[])];
  return '<div class="region-table-scroll" tabindex="0" role="region" aria-label="Neural surrogate results"><table class="region-table ai-table"><thead><tr>'+headings.map(t=>'<th scope="col">'+esc(t)+'</th>').join('')+'</tr></thead><tbody>'+
   rows.map(r=>{
    const u=unit(r.unit),e=unitView.value(r.exact,r.unit),a=unitView.value(r.ai,r.unit);
    const abs=Math.abs(a-e);
    return '<tr><th scope="row">'+esc(r.label)+(u?' <small>'+esc(u)+'</small>':'')+'</th>'+(compare?'<td>'+fmt(e)+'</td>':'')+'<td>'+fmt(a)+'</td>'+(compare?'<td>'+fmt(abs)+'</td><td>'+pct(r.exact,r.ai)+'</td>':'')+'</tr>';
   }).join('')+'</tbody></table></div>';
 }
 function sourceLink(){
  return '<p class="ai-note">Model source: <a href="https://github.com/Ehsan-Roohi/GasDynamicsSciML" target="_blank" rel="noopener">GasDynBench</a> · <a href="https://doi.org/10.1016/j.aitf.2026.100054" target="_blank" rel="noopener">paper</a> · <a href="./guide.html#scientific-ml">Model limits</a>. Offline-trained weights; all inference runs in your browser.</p>';
 }
 async function render(){
  const token=++generation,id=getLab(),selected=mode(id),d=getCurrent(),rawInputs=getRawInputs?{...getRawInputs()}:d?.inputs;
  updateTabs();
  if(!aiLabs.includes(id)||selected==='analytical'){
   panel.hidden=true;summary.hidden=true;panel.replaceChildren();summary.replaceChildren();return;
  }
  panel.hidden=false;summary.hidden=true;summary.replaceChildren();
  panel.innerHTML=title(names[id]+' · Scientific machine learning')+controls(id)+
   '<p class="ai-note" role="status">'+(d?'Loading the trained model…':'Waiting for an accepted analytical case. If the current inputs are invalid, load the benchmark case.')+'</p>';
  renderControls(id);
  if(!d||d.id!==id)return;
  try{
   const models=await loadAIModels(id);if(token!==generation)return;
   const exp=aiExperiment(d,models,{task:tasks.get(id),property:properties.get(id),rawInputs});
   if(token!==generation)return;
   const compare=selected==='compare';
   let chart={...exp.chart,series:compare?exp.chart.series:exp.chart.series.filter(s=>s.name==='Neural surrogate')};
   chart=unitView.plot({chart}).chart;
   const rendered=chartSVG(chart);
   // Avoid duplicated global chart cursor / hit-area IDs in the reference plot.
   const svg=rendered.svg.replace(/id="([^"]+)"/g,(_,name)=>'id="ai-'+name+'"').replace(/url\(#([^)]*)\)/g,(_,name)=>'url(#ai-'+name+')');
   panel.innerHTML=title(exp.title)+controls(id,exp)+
    '<p class="ai-note">Shared inputs · '+esc(exp.bounds)+'</p>'+
    '<p class="ai-note ai-model-input"><strong>Model inputs:</strong> '+exp.inputs.map(r=>esc(r.label)+' = '+esc(display(r.exact,r.unit))+(unit(r.unit)?' '+esc(unit(r.unit)):'')).join(' · ')+'</p>'+
    (exp.warning?'<p class="ai-warning" role="status">'+esc(exp.warning)+'</p>':'')+
    '<p class="ai-note">'+esc(exp.note)+'</p>'+table(exp.rows,compare)+
    '<div class="ai-chart">'+svg+'</div><div class="ai-legend">'+rendered.legend+'</div>'+sourceLink()+
    '<p class="ai-note">The original flow visualization and computed-state tables below remain the analytical reference.</p>';
   renderControls(id);
   const primary=exp.rows[0],metric=exp.metrics;
   const diag=(label,v,u='')=>'<tr><th scope="row">'+esc(label)+'</th><td>'+esc(v)+(u?' '+esc(u):'')+'</td></tr>';
   summary.hidden=false;
   summary.innerHTML=title('AI validation')+'<p class="ai-note">Current case · '+esc(primary.label)+'</p><table class="ai-summary-table"><tbody>'+
     diag('Analytical',display(primary.exact,primary.unit),unit(primary.unit))+
     diag('Neural / hybrid',display(primary.ai,primary.unit),unit(primary.unit))+
     diag('Relative error',pct(primary.exact,primary.ai))+
     (exp.residuals??[]).map(r=>diag(r.label,display(r.value,r.unit),unit(r.unit))).join('')+
     '</tbody></table>'+
     (metric?'<p class="ai-note">Underlying network · independent blind-grid evaluation</p><table class="ai-summary-table"><tbody>'+
       diag('Relative L₂ error',fmt(metric.rel_l2*100)+'%')+diag('Relative L∞ norm',fmt(metric.rel_linf*100)+'%')+
       diag('Mean absolute error',fmt(metric.mae))+diag('Maximum absolute error',fmt(metric.max_abs))+
       '</tbody></table><p class="ai-note">Norms are over the blind test grid, not worst pointwise relative error. Angular benchmark errors are in radians.</p>':'')+
      '<p class="ai-note">'+esc(exp.warning?'Review physical validity before using the prediction.':'Bounded outputs do not guarantee every conservation identity.')+'</p>';
  }catch(e){
   if(token!==generation)return;
   panel.innerHTML=title(names[id]+' · Model unavailable for this case')+controls(id)+
    '<p class="ai-warning" role="status">'+esc(e.message)+'</p><p class="ai-note">No surrogate prediction is reported outside the supported domain. The analytical result remains available.</p>'+sourceLink();
   renderControls(id);
  }
 }
 tabs.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{modes.set(getLab(),b.dataset.aiMethod);onModeChange?.();render();}));
 return {render,updateTabs,mode};
}
