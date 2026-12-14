// Optional AI view; never overwrites analytical solver results, saved cases, or exports.
import {aiLabs,loadAIModels,aiExperiment} from './ai-surrogates.js?v=20261214-ai-neural-field';
import {aiGasSummary} from './ai-gas.js?v=20261215-ai-rayleigh-only';
import {formatResult} from './display-precision.js';
import {neuralProperties,renderNeuralField} from './ai-field.js?v=20261214-ai-neural-field';
import {chartSVG} from './graphics.js?v=20261212-collision-contour-kpa';
const names={rayleigh:'Rayleigh flow',fanno:'Fanno flow',wall:'Oblique shock',oblique:'Oblique shock',nozzle:'Nozzle flow',tube:'Shock tube'};
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const fmt=n=>Number.isFinite(n)?formatResult(n):'—';
const error=(a,b)=>Math.abs(a-b);
const pct=(a,b)=>Math.abs(a)>1e-12?fmt(100*error(a,b)/Math.abs(a))+'%':'—';

export const showAIPlot=(id,mode)=>mode==='compare'||(mode==='neural'&&id!=='rayleigh');

export function createAIView({getLab,getCurrent,getRawInputs,unitView,loadPreset,onModeChange}){
 const tabs=document.getElementById('aiMethodTabs'),panel=document.getElementById('aiPanel'),summary=document.getElementById('aiSummary');
 const modes=new Map(),tasks=new Map(),properties=new Map(),fieldProperties=new Map();
 const scenePanel=document.getElementById('aiScenePanel'),regionPanel=document.getElementById('aiRegionPanel'),statePanel=document.getElementById('aiStatePanel');
 let generation=0;
 const mode=id=>modes.get(id)??'analytical';
 function clearNeuralDetails(){
  for(const el of [scenePanel,regionPanel,statePanel])if(el){el.hidden=true;el.replaceChildren();}
 }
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
  if(!enabled||mode(id)!=='neural')clearNeuralDetails();
 }
 function controls(id,exp){
  const duct=['rayleigh','fanno'].includes(id),task=tasks.get(id)??'inverse',property=properties.get(id)??'p';
  return '<div class="ai-controls">'+(duct?'<label>Neural task<select id="aiTask"><option value="inverse" '+(task==='inverse'?'selected':'')+'>'+'Duct solution · known data'+'</option><option value="forward" '+(task==='forward'?'selected':'')+'>Forward · sonic ratios</option></select></label>':'')+
   (showAIPlot(id,mode(id))&&exp?.choices?'<label>Plot property<select id="aiProperty">'+exp.choices.map(([key,label])=>'<option value="'+esc(key)+'" '+(key===property?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>':'')+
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
 const stationProps=[['Mach number','M','',1],['Static pressure','p','kPa',1000],['Static temperature','T','K',1],
  ['Density','rho','kg/m³',1],['Flow velocity','u','m/s',1],['Stagnation pressure','p0','kPa',1000],['Stagnation temperature','T0','K',1]];
 function stationTable(stations){
  return '<div class="region-table-scroll" tabindex="0" role="region" aria-label="Predicted station properties"><table class="region-table ai-station-table"><thead><tr><th scope="col">Property</th>'+
   stations.map(z=>'<th scope="col">'+esc(z.name)+'</th>').join('')+'</tr></thead><tbody>'+
   stationProps.map(([label,k,u,scale])=>'<tr><th scope="row">'+esc(label)+(unit(u)?' <small>'+esc(unit(u))+'</small>':'')+'</th>'+
    stations.map(z=>'<td>'+esc(display(z.state[k]/scale,u))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }
 function computedRows(id,exp){
  const prediction=exp.prediction,stations=prediction?.stations;
  if(!stations?.length)return exp.rows;
  const a=stations[0].state,b=stations.at(-1).state,rows=exp.rows.filter(r=>{
   if(['rayleigh','fanno'].includes(id)){
    const label=r.label.replace(/^(Inlet |Outlet )/i,'').toLowerCase();
    return !/^(mach number|mach m₁|static pressure(?: p₁)?|static temperature(?: t₁)?|density|flow speed|stagnation pressure|stagnation temperature)$/.test(label);
   }
   if(id==='wall'||id==='oblique')return !/^Downstream Mach/.test(r.label);
   if(id==='nozzle')return !/^Exit (Mach|static pressure)/.test(r.label);
   return true;
  });
  const add=(label,ai,u='')=>{if(!rows.some(r=>r.label===label)&&Number.isFinite(ai))rows.push({label,ai,unit:u});};
  if(['rayleigh','fanno'].includes(id)){
   add('Static-pressure ratio p₂/p₁',b.p/a.p);
   add('Static-temperature ratio T₂/T₁',b.T/a.T);
   add('Density ratio ρ₂/ρ₁',b.rho/a.rho);
   add('Stagnation-pressure ratio p₀₂/p₀₁',b.p0/a.p0);
   add('Stagnation-temperature ratio T₀₂/T₀₁',b.T0/a.T0);
   if(id==='rayleigh'&&!rows.some(r=>r.label==='Heat transfer'))add('Reconstructed heat transfer',1.4*287/.4*(b.T0-a.T0)/1000,'kJ/kg');
  }
  for(const r of prediction.extraRows??[])add(r.label,r.ai,r.unit);
  return rows.length?rows:exp.rows;
 }
 function renderNeuralDetails(id,exp){
  if(!scenePanel||!regionPanel||!statePanel)return;
  const prediction=exp.prediction,stations=prediction?.stations;
  scenePanel.hidden=false;
  const property=fieldProperties.get(id)??'pressure';
  if(!prediction||prediction.kind==='unavailable'){
   scenePanel.innerHTML=title('Flow visualization · Neural / hybrid')+'<p class="ai-note">'+esc(prediction?.note??'No spatial field is supported by this neural task.')+'</p>';
  }else{
   scenePanel.innerHTML=title('Flow visualization · Neural / hybrid')+
    '<div class="ai-field-controls"><label for="aiFieldProperty">Contour variable</label><select id="aiFieldProperty">'+Object.entries(neuralProperties).map(([key,p])=>'<option value="'+key+'" '+(property===key?'selected':'')+'>'+esc(p.label)+'</option>').join('')+'</select></div>'+
    '<div id="aiFieldImage" class="ai-field-image"></div><div id="aiFieldScale" class="ai-field-scale"></div><p id="aiFieldProbe" class="ai-field-probe" aria-live="polite"></p><p class="ai-note">'+esc(prediction.note)+'</p>';
   const draw=key=>{
    const field=renderNeuralField(prediction,key,unitView),image=document.getElementById('aiFieldImage'),scale=document.getElementById('aiFieldScale'),probe=document.getElementById('aiFieldProbe');
    if(!field){image.textContent='No finite neural contour is available.';scale.replaceChildren();probe.replaceChildren();return;}
    image.innerHTML=field.svg;scale.innerHTML='<span>'+esc(fmt(field.min))+' '+esc(field.unit)+'</span><span class="ai-field-ramp" style="background:linear-gradient(to right,'+field.palette.join(',')+')" aria-label="'+esc(field.label)+' colour scale"></span><span>'+esc(fmt(field.max))+' '+esc(field.unit)+'</span>';
    probe.textContent='Hover or tap the contour to inspect '+field.label.toLowerCase()+'.';
    const inspect=e=>{const data=e.target.closest?.('[data-ai-probe]');if(!data)return;
     probe.textContent=field.label+': '+fmt(Number(data.dataset.aiProbe))+(field.unit?' '+field.unit:'');};
    image.onpointermove=inspect;image.onclick=inspect;
   };
   document.getElementById('aiFieldProperty').onchange=e=>{fieldProperties.set(id,e.target.value);draw(e.target.value);};
   draw(property);
  }
  regionPanel.hidden=!stations?.length;
  if(stations?.length)regionPanel.innerHTML=title('Flow properties · Neural / hybrid')+stationTable(stations)+'<p class="ai-note">Prescribed conditions and states reconstructed from the neural prediction. No analytical-reference states are substituted.</p>';
  statePanel.hidden=false;
  const rows=computedRows(id,exp);
  statePanel.innerHTML=title('Computed state · Neural / hybrid')+'<p class="ai-note">'+esc(aiGasSummary(unitView))+'</p><table class="ai-summary-table"><tbody>'+
   rows.map(r=>'<tr><th scope="row">'+esc(r.label)+(unit(r.unit)?' <small>'+esc(unit(r.unit))+'</small>':'')+'</th><td>'+esc(display(r.ai,r.unit))+'</td></tr>').join('')+'</tbody></table>';
 }
 function sourceLink(){
  return '<p class="ai-note">Model source: <a href="https://github.com/Ehsan-Roohi/GasDynamicsSciML" target="_blank" rel="noopener">GasDynBench</a> · <a href="https://doi.org/10.1016/j.aitf.2026.100054" target="_blank" rel="noopener">paper</a> · <a href="./guide.html#scientific-ml">Model limits</a>. Offline-trained weights; all inference runs in your browser.</p>';
 }
 async function render(){
  const token=++generation,id=getLab(),selected=mode(id),d=getCurrent(),rawInputs=getRawInputs?{...getRawInputs()}:d?.inputs;
  updateTabs();
  clearNeuralDetails();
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
   let aiPlot='';
   if(showAIPlot(id,selected)){
    const source={...exp.chart,series:compare?exp.chart.series:exp.chart.series.filter(s=>s.name==='Neural surrogate')};
    const chart=unitView.plot({chart:source}).chart;
    const rendered=chartSVG(chart);
    // Avoid duplicated global chart cursor / hit-area IDs in the reference plot.
    const svg=rendered.svg.replace(/id="([^"]+)"/g,(_,name)=>'id="ai-'+name+'"').replace(/url\(#([^)]*)\)/g,(_,name)=>'url(#ai-'+name+')');
    aiPlot='<div class="ai-chart">'+svg+'</div><div class="ai-legend">'+rendered.legend+'</div>';
   }
   panel.innerHTML=title(exp.title)+controls(id,exp)+
    '<p class="ai-note">Shared inputs · '+esc(exp.bounds.replace(/(?:; |, )γ = 1\.4(?=;|\.)/g,''))+'</p>'+
    '<p class="ai-note ai-model-input"><strong>Model inputs:</strong> '+exp.inputs.map(r=>esc(r.label)+' = '+esc(display(r.exact,r.unit))+(unit(r.unit)?' '+esc(unit(r.unit)):'')).join(' · ')+'</p>'+
    (exp.warning?'<p class="ai-warning" role="status">'+esc(exp.warning)+'</p>':'')+
    '<p class="ai-note">'+esc(exp.note)+'</p>'+(compare?table(exp.rows,true):'')+
    aiPlot+sourceLink()+
    '<p class="ai-note">'+(compare?'The original flow visualization and computed-state tables below remain the analytical reference.':'The neural-only field and computed-state tables below use the learned/reconstructed solution. Unsupported fields are not substituted with analytical results.')+'</p>';
   renderControls(id);
   if(!compare)renderNeuralDetails(id,exp);
   const primary=exp.rows[0],metric=exp.metrics;
   const diag=(label,v,u='')=>'<tr><th scope="row">'+esc(label)+'</th><td>'+esc(v)+(u?' '+esc(u):'')+'</td></tr>';
   summary.hidden=false;
   summary.innerHTML=title('AI validation')+'<p class="ai-note">Current case · '+esc(primary.label)+'</p><table class="ai-summary-table"><tbody>'+
     (compare?diag('Analytical',display(primary.exact,primary.unit),unit(primary.unit)):'')+
     diag('Neural / hybrid',display(primary.ai,primary.unit),unit(primary.unit))+
     (compare?diag('Relative error',pct(primary.exact,primary.ai)):'')+
     (exp.residuals??[]).map(r=>diag(r.label,display(r.value,r.unit),unit(r.unit))).join('')+
     '</tbody></table>'+
     (metric?'<p class="ai-note">Underlying network · independent blind-grid evaluation</p><table class="ai-summary-table"><tbody>'+
       diag('Relative L₂ error',fmt(metric.rel_l2*100)+'%')+diag('Relative L∞ norm',fmt(metric.rel_linf*100)+'%')+
       diag('Mean absolute error',fmt(metric.mae))+diag('Maximum absolute error',fmt(metric.max_abs))+
       '</tbody></table><p class="ai-note">Norms are over the blind test grid, not worst pointwise relative error. Angular benchmark errors are in radians.</p>':'')+
      '<p class="ai-note">'+esc(exp.warning?'Review physical validity before using the prediction.':'Bounded outputs do not guarantee every conservation identity.')+'</p>';
  }catch(e){
   if(token!==generation)return;
   clearNeuralDetails();
   panel.innerHTML=title(names[id]+' · Model unavailable for this case')+controls(id)+
    '<p class="ai-warning" role="status">'+esc(e.message)+'</p><p class="ai-note">No surrogate prediction is reported outside the supported domain. Switch to Analytical for the reference solution.</p>'+sourceLink();
   renderControls(id);
  }
 }
 tabs.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{modes.set(getLab(),b.dataset.aiMethod);onModeChange?.();render();}));
 return {render,updateTabs,mode};
}
