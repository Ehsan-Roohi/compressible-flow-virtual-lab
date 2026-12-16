import {guideHref} from './guide-routing.js?v=20261216-cone-boundary';
// Optional AI view; never overwrites analytical solver results, saved cases, or exports.
import {runFlowBatch,flowBatchCSV,flowBatchKind,flowBatchNotes} from './flow-benchmark.js?v=20261218-compare';
import {runDuctBatch,batchCSV} from './duct-benchmark.js?v=20261218-compare';
import {benchmarkComparison} from './ai-benchmark.js?v=20261218-compare';
import {aiLabs,loadAIModels,compareExperiment,independentExperiment} from './ai-surrogates.js?v=20261218-compare';
import {aiGasSummary} from './ai-gas.js?v=20261215-ai-rayleigh-only';
import {formatResult} from './display-precision.js';
import {neuralProperties,coneNeuralProperties,renderNeuralField} from './ai-field.js?v=20261216-cone-boundary';
import {aiPlotFamilies,aiPlotChart} from './ai-plots.js?v=20261218-compare';
import {comparisonRows} from './ai-comparison.js?v=20261216-heated-ai';
import {chartSVG} from './graphics.js?v=20261215-expansion-neural';
const names={cone:'Conical flow','heat-friction':'Heat transfer + wall friction',rayleigh:'Rayleigh flow',fanno:'Fanno flow',wall:'Oblique shock',oblique:'Oblique shock',nozzle:'Nozzle flow',tube:'Shock tube'};
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const fmt=n=>Number.isFinite(n)?formatResult(n):'—';
const error=(a,b)=>Math.abs(a-b);
const pct=(a,b)=>Math.abs(a)>1e-12?fmt(100*error(a,b)/Math.abs(a))+'%':'—';

export const showAIPlot=(id,mode)=>aiLabs.includes(id)&&mode==='neural';

// Distinguish the inverse model from forward/known-Mach tasks. The latter
// must not be described as predicting only Mach.
export function rayleighOutputNote(exp){
 if(exp.modelKey==='Rayleigh inverse'){
  if(/^The (exact sonic endpoint|zero-change boundary)/.test(exp.note))
   return 'The endpoint Mach is imposed exactly; other properties follow from physical relations.';
  return 'Only Mach is predicted by the inverse network; other properties are reconstructed from physical relations.';
 }
 if(exp.task==='Numerical inversion of forward network')
  return 'Outlet Mach is inferred by inverting the learned pressure relation. Pressure and temperature ratios are learned; other properties follow from physical relations.';
 if(exp.title.includes('sonic property ratios'))
  return 'Mach is prescribed; the forward network predicts sonic-reference ratios.';
 return 'Both Mach numbers are prescribed. The network predicts pressure and temperature ratios; other properties follow from physical relations.';
}
export const rayleighGuideAnchor='./guide.html#scientific-ml-rayleigh';
export const fannoGuideAnchor='./guide.html#scientific-ml-fanno';
export const expansionGuideAnchor='./guide.html#scientific-ml-expansion';
export const obliqueGuideAnchor='./guide.html#scientific-ml-oblique';
export const tubeGuideAnchor='./guide.html#scientific-ml-tube';
export const nozzleGuideAnchor='./guide.html#scientific-ml-nozzle';

const compactDuctView=id=>['rayleigh','fanno'].includes(id);
const obliqueView=id=>['wall','oblique'].includes(id);
const compactNeuralView=id=>compactDuctView(id)||obliqueView(id)||id==='tube'||id==='nozzle'||id==='heat-friction'||id==='cone';

// State what is actually learned for each Fanno data formulation, rather
// than attributing reconstructed properties or an imposed endpoint to the MLP.
export function fannoOutputNote(exp){
 if(exp.modelKey==='Fanno inverse'){
  const stations=exp.prediction?.stations;
  if(/^The (exact sonic endpoint|zero-change boundary)/.test(exp.note)||
     stations?.length===2&&stations[0].state.M===stations[1].state.M)
   return 'The endpoint Mach is imposed exactly; other properties follow from physical relations.';
  return 'Only Mach is predicted by the inverse network; other properties are reconstructed from physical relations.';
 }
 if(exp.task==='Numerical inversion of forward network')
  return 'Inlet Mach is inferred by inverting the learned temperature or pressure ratio. Friction and remaining properties follow from learned ratios and physical relations.';
 if(exp.title.includes('sonic property ratios'))
  return 'Mach is prescribed; the forward network predicts sonic-reference ratios and the friction parameter.';
 return 'Both Mach numbers are prescribed. The network supplies Fanno property ratios and friction; dimensional lengths and remaining properties follow from physical relations.';
}


// The two Oblique networks predict different angular quantities.
export function obliqueOutputNote(exp){
 if(exp.modelKey==='Oblique inverse')
  return 'The inverse network predicts weak and strong shock angles. Downstream properties are reconstructed from physical relations.';
 if(exp.task==='Numerical inversion of forward network')
  return 'Wave angle is inferred by inverting the learned deflection relation. Remaining properties follow from physical relations.';
 if(exp.prediction?.theta===0)
  return 'The Mach-wave or normal-shock endpoint is imposed exactly; other properties follow from physical relations.';
 return 'The direct network predicts the flow-turn angle. Remaining properties follow from the normal-shock relation.';
}

// The trained shock-tube network supplies a pressure ratio. In inverse
// input modes, the same learned relation is inverted for driver pressure.
export function tubeOutputNote(exp){
 if(exp.rows.some(r=>r.label==='Required initial pressure ratio p₄/p₁'))
  return 'Driver pressure is inferred by inverting the learned shock-pressure ratio. Other wave properties are reconstructed from physical relations.';
 return 'Only the incident shock pressure ratio is predicted by the network. Initial wave properties are reconstructed from physical relations.';
}

// The nozzle network predicts the internal shock area ratio; the
// reciprocal input formulation inverts that same learned relation.
export function nozzleOutputNote(exp){
 if(exp.task==='Numerical inversion of neural model')
  return 'Back-pressure ratio is inferred by inverting the learned shock-section relation. Flow properties are reconstructed from physical relations.';
 return 'Only the shock section is predicted by the network. Shock position and flow properties are reconstructed from physical relations.';
}

export function createAIView({getLab,getCurrent,getRawInputs,getGuideInputs,unitView,onModeChange,bindChartProbe}){
 const tabs=document.getElementById('aiMethodTabs'),panel=document.getElementById('aiPanel'),summary=document.getElementById('aiSummary');
 const modes=new Map(),tasks=new Map(),fieldProperties=new Map(),plotSelections=new Map();
 const plotPanel=document.getElementById('aiPlotPanel'),inputPanel=document.getElementById('aiInputPanel');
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
  const guide=document.getElementById('modelGuideLink');
  if(guide)guide.href=guideHref(id,getGuideInputs?.()??getRawInputs?.()??{},mode(id));
  tabs.querySelectorAll('button').forEach(b=>{
   if(b.dataset.aiMethod==='analytical')b.textContent=['heat-friction','cone'].includes(id)?'Numerical':'Analytical';
   const active=b.dataset.aiMethod===mode(id);
   b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
  });
  if(!enabled){panel.hidden=true;summary.hidden=true;}
  if(!enabled||mode(id)==='analytical'){clearNeuralDetails();if(inputPanel){inputPanel.hidden=true;inputPanel.replaceChildren();}}
  if(plotPanel&&!showAIPlot(id,mode(id))){plotPanel.hidden=true;plotPanel.replaceChildren();}
 }
 function controls(id){
  if(!['rayleigh','fanno'].includes(id))return '';
  const task=tasks.get(id)??'inverse';
  return '<div class="ai-controls"><label>Neural task<select id="aiTask"><option value="inverse" '+(task==='inverse'?'selected':'')+'>Duct solution · known data</option><option value="forward" '+(task==='forward'?'selected':'')+'>Forward · sonic ratios</option></select></label></div>';
 }
 function renderControls(id){
  const task=document.getElementById('aiTask');
  if(task)task.onchange=()=>{tasks.set(id,task.value);render();};
 }
 function renderInputDetails(id,exp){
  if(!inputPanel)return;
  const modelInputs=exp?'<p class="ai-note ai-model-input"><strong>Model inputs:</strong> '+exp.inputs.map(r=>esc(r.label)+' = '+esc(display(r.exact,r.unit))+(unit(r.unit)?' '+esc(unit(r.unit)):'')).join(' · ')+'</p>':'';
  const gas=exp&&mode(id)==='compare'?'<p class="ai-note">'+esc(aiGasSummary(unitView))+'</p>':'';
  const scales=[];
  if(exp&&id==='oblique'){
   const raw=getRawInputs?.()??getCurrent()?.inputs??{};
   if(raw.T1==null)scales.push('T₁ = '+display(300,'K')+' '+unit('K'));
   if(raw.p1==null)scales.push('p₁ = '+display(101,'kPa')+' '+unit('kPa'));
  }
  inputPanel.innerHTML=controls(id)+modelInputs+gas+(scales.length?'<p class="ai-note">Dimensional field assumes '+esc(scales.join(' and '))+'.</p>':'');
  inputPanel.hidden=!inputPanel.innerHTML;
  renderControls(id);
 }
 function display(n,unit){return fmt(unitView.value(n,unit));}
 function unit(unit){return unitView.label(unit??'')??'';}
 const title=(text)=>'<div class="card-head"><h2>'+esc(text)+'</h2></div>';
 function table(rows,compare){
  const headings=['Property',...(compare?[['heat-friction','cone'].includes(getLab())?'Numerical reference':'Analytical']:[]),'AI prediction',...(compare?['Abs. difference','Rel. difference']:[])];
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
   if(['rayleigh','fanno','heat-friction'].includes(id)){
    const label=r.label.replace(/^(Inlet |Outlet )/i,'').toLowerCase();
    return !/^(mach number|mach m₁|static pressure(?: p₁)?|static temperature(?: t₁)?|density|flow speed|stagnation pressure|stagnation temperature)$/.test(label);
   }
   if(id==='wall'||id==='oblique')return prediction.kind==='expansion'?/^(Flow-turn|Leading ray|Trailing ray|Static-pressure ratio|Static-temperature ratio|Density ratio|Speed ratio|Total-pressure ratio)/.test(r.label):!/^Downstream Mach/.test(r.label);
   if(id==='cone')return !/^(Behind shock|Cone surface) ·/.test(r.label);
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
 function renderNeuralDetails(id,exp,caseInputs){
  if(!scenePanel||!regionPanel||!statePanel)return;
  const prediction=exp.prediction,stations=prediction?.stations;
  scenePanel.hidden=false;
  const props=id==='cone'?coneNeuralProperties:neuralProperties;
  const property=fieldProperties.get(id) in props?fieldProperties.get(id):'pressure';
  if(!prediction||prediction.kind==='unavailable'){
   scenePanel.innerHTML=title('Flow visualization · Neural / hybrid')+'<p class="ai-note">'+esc(prediction?.note??'No spatial field is supported by this neural task.')+'</p>';
  }else{
   scenePanel.innerHTML=title('Flow visualization · Neural / hybrid')+
    '<div id="aiFieldImage" class="scene ai-field-image"></div><section class="field-controls" aria-label="Neural contour controls"><label for="aiFieldProperty">Contour variable</label><select id="aiFieldProperty">'+Object.entries(props).map(([key,p])=>'<option value="'+key+'" '+(property===key?'selected':'')+'>'+esc(p.label)+'</option>').join('')+'</select>'+
    '<div id="aiFieldScale" class="field-scale ai-field-scale"></div><p id="aiFieldProbe" class="ai-field-probe" aria-live="polite"></p></section><p class="ai-note">'+esc(id==='rayleigh'?'Uniform heat transfer per unit duct length.':id==='fanno'?'Uniform friction parameter per unit duct length.':prediction.kind==='expansion'?'Centered expansion fan.':obliqueView(id)?'Uniform upstream and downstream regions of a planar wave.':id==='tube'?'Initial-wave similarity field (x/t), before any wall interaction.':id==='nozzle'?'Quasi-one-dimensional field with an internal normal shock.':prediction.note)+'</p>';
   const draw=key=>{
    const field=renderNeuralField(prediction,key,unitView,caseInputs),image=document.getElementById('aiFieldImage'),scale=document.getElementById('aiFieldScale'),probe=document.getElementById('aiFieldProbe');
    if(!field){image.textContent='No finite neural contour is available.';scale.replaceChildren();probe.replaceChildren();return;}
    image.dataset.kind=prediction.kind;image.innerHTML=field.svg;scale.innerHTML='<span>'+esc(fmt(field.min))+' '+esc(field.unit)+'</span><span class="field-ramp ai-field-ramp" style="background:linear-gradient(to right,'+field.palette.join(',')+')" aria-label="'+esc(field.label)+' colour scale"></span><span>'+esc(fmt(field.max))+' '+esc(field.unit)+'</span>';
    probe.textContent='Hover or tap the contour to inspect '+field.label.toLowerCase()+'.';
    const inspect=e=>{
     const svg=image.querySelector('svg'),matrix=svg?.getScreenCTM();if(!matrix)return;
     const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()),value=field.probe(q.x,q.y);
     if(Number.isFinite(value))probe.textContent=field.label+': '+fmt(value)+(field.unit?' '+field.unit:'');
    };
    image.onpointermove=inspect;image.onclick=inspect;
   };
   document.getElementById('aiFieldProperty').onchange=e=>{fieldProperties.set(id,e.target.value);draw(e.target.value);};
   draw(property);
  }
  regionPanel.hidden=!stations?.length;
  if(stations?.length)regionPanel.innerHTML=title('Flow properties · Neural / hybrid')+stationTable(stations)+(compactNeuralView(id)?'':'<p class="ai-note">Prescribed conditions and states reconstructed from the neural prediction. No analytical-reference states are substituted.</p>');
  statePanel.hidden=false;
  const rows=computedRows(id,exp);
  statePanel.innerHTML=title('Computed state · Neural / hybrid')+'<p class="ai-note">'+esc(aiGasSummary(unitView))+'</p><table class="ai-summary-table"><tbody>'+
   rows.map(r=>'<tr><th scope="row">'+esc(r.label)+(unit(r.unit)?' <small>'+esc(unit(r.unit))+'</small>':'')+'</th><td>'+esc(display(r.ai,r.unit))+'</td></tr>').join('')+'</tbody></table>'+
   (compactNeuralView(id)?'<p class="ai-note">'+esc(id==='cone'?'Two networks predict the shock angle and angular velocity field. Other properties follow from physical relations.':id==='heat-friction'?'The network predicts local Mach. Other properties are reconstructed from mass conservation, energy and perfect-gas relations.':id==='rayleigh'?rayleighOutputNote(exp):id==='fanno'?fannoOutputNote(exp):id==='tube'?tubeOutputNote(exp):id==='nozzle'?nozzleOutputNote(exp):exp.modelKey==='Expansion inverse'?(exp.task==='Inverse'?'Only the unknown Mach is predicted by the inverse network; other properties follow from isentropic relations.':'The turn angle is inferred from the learned Mach relation; other properties follow from isentropic relations.'):obliqueOutputNote(exp))+'</p>':'');
 }
 function renderBatchControls(id,models,rawInputs){
  const duct=['rayleigh','fanno'].includes(id),kind=flowBatchKind(id,rawInputs),numerical=['heat-friction','cone'].includes(id)?'Numerical':'Analytical';
  const section=document.createElement('details');section.className='ai-batch ai-note';
  section.innerHTML='<summary>Batch Benchmark</summary><div class="ai-controls"><label>Number of cases<select id="aiBatchCount"><option'+(kind==='cone'?' selected':'')+'>100</option><option'+(kind==='cone'?'':' selected')+'>1000</option>'+(kind==='cone'?'':'<option>10000</option>')+'</select></label><label>Benchmark scope'+(duct?'<select id="aiBatchScope"><option value="core">Solver only · endpoints</option><option value="full">Full solution · 121 axial points</option></select>':'<span>Full model solution</span>')+'</label></div><p>Fixed reproducible dataset · '+esc(duct?'both Mach branches · independent solutions from identical inputs.':flowBatchNotes[kind])+'</p><div class="ai-batch-buttons"><button type="button" class="text-btn" id="aiBatchRun">Run batch</button><button type="button" class="text-btn" id="aiBatchCancel" hidden>Cancel</button><button type="button" class="text-btn" id="aiBatchCSV" hidden>Export CSV ↓</button></div><p id="aiBatchStatus" role="status" aria-live="polite"></p><div id="aiBatchResult"></div>';
  regionPanel.append(section);
  const q=key=>section.querySelector('#aiBatch'+key),run=q('Run'),cancel=q('Cancel'),csv=q('CSV'),out=q('Result'),status=q('Status');
  let stopped=false,report=null;
  cancel.onclick=()=>{stopped=true;status.textContent='Cancelling…';};
  csv.onclick=()=>{
   if(!report)return;
   const url=URL.createObjectURL(new Blob([duct?batchCSV(report):flowBatchCSV(report)],{type:'text/csv;charset=utf-8'}));
   const a=document.createElement('a');a.href=url;a.download=kind+'-batch-'+report.count+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  run.onclick=async()=>{
   stopped=false;report=null;run.disabled=true;cancel.hidden=false;csv.hidden=true;out.replaceChildren();
   const single=regionPanel.querySelector('#computationBenchmark');if(single)single.disabled=true;
   const token=generation,count=Number(q('Count').value),profile=q('Scope')?.value==='full';
   q('Count').disabled=true;if(q('Scope'))q('Scope').disabled=true;
   const cancelled=()=>stopped||token!==generation||!section.isConnected;
   try{
    const options={count,profile,cancelled,onProgress:(n,total)=>{if(!cancelled())status.textContent='Solved '+n+' / '+total+' cases';}};
    report=duct?await runDuctBatch(id,models,options):await runFlowBatch(id,rawInputs,models,options);
    if(cancelled())return;
    status.textContent='Completed · '+report.comparable+' / '+report.count+' paired results · seed '+report.seed;
    const time=x=>x>0?fmt(x)+' ms':'below timer resolution',speed=report.speedup===null?'—':fmt(report.speedup)+'×';
    const accepted=report.classicalAccepted===report.count&&report.neuralAccepted===report.count;
    const metrics=[['Accepted cases',report.classicalAccepted,report.neuralAccepted],['Total computation time',time(report.classicalMs),time(report.neuralMs)],['Mean time / attempted case',time(report.classicalMs/report.count),time(report.neuralMs/report.count)],['Accepted cases / second',report.classicalMs>0?fmt(1000*report.classicalAccepted/report.classicalMs):'—',report.neuralMs>0?fmt(1000*report.neuralAccepted/report.neuralMs):'—'],[report.closureLabel??'Maximum relative conservation residual',fmt(report.maxClassicalClosure),fmt(report.maxNeuralClosure)]];
    const pct=v=>v===null?'—':fmt(v*100)+'%';
    const labels=report.labels??{M:'Mach number',p:'Static pressure',T:'Static temperature',rho:'Density',u:'Flow speed',p0:'Stagnation pressure',T0:'Stagnation temperature'};
    const table=(heading,rows)=>'<div class="region-table-scroll"><table class="region-table ai-table"><thead><tr>'+heading.map(v=>'<th>'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((v,i)=>i?'<td>'+esc(v)+'</td>':'<th scope="row">'+esc(v)+'</th>').join('')+'</tr>').join('')+'</tbody></table></div>';
    out.innerHTML=table(['Metric',numerical,'Neural / hybrid'],metrics)+'<p>'+numerical+' / neural: '+esc(accepted?speed:'— (different accepted counts)')+'</p>'+table([duct?'Outlet property':kind==='cone'?'Cone surface / shock property':kind==='tube'?'Region 2 / wave property':'Computed property','Mean relative error','Maximum relative error'],Object.entries(report.error).map(([k,e])=>[labels[k],pct(e.mean),pct(e.max)]))+
     (profile?'<p>Maximum relative Mach error over 121 points: '+esc(pct(report.fieldMachMax))+'</p>':'')+
     (Number.isFinite(report.odeResidual)?'<p>Maximum neural Taylor–Maccoll ODE residual: '+esc(fmt(report.odeResidual))+'</p>':'')+
     '<p>Times exclude model loading, dataset generation, drawing, CSV and error aggregation. Both methods run independently. Failed cases are counted; error metrics use paired accepted cases only.</p>';
    csv.hidden=false;
   }catch(e){if(section.isConnected)status.textContent=e.message;}
   finally{if(section.isConnected){run.disabled=false;cancel.hidden=true;q('Count').disabled=false;if(q('Scope'))q('Scope').disabled=false;if(single?.isConnected)single.disabled=false;}}
  };
 }
 function renderComparisonDetails(id,d,exp,models,rawInputs,task){
  if(!regionPanel)return;
  const rows=comparisonRows(d,exp);
  regionPanel.hidden=false;
  regionPanel.innerHTML=title('Comparison of computed results')+
   (rows.length?table(rows,true):'<p class="ai-note">No distinct computed quantities to compare for these prescribed conditions.</p>');
  if(statePanel){statePanel.hidden=true;statePanel.replaceChildren();}
  const controls=document.createElement('div');controls.className='ai-note';
  controls.innerHTML='<button type="button" class="text-btn" id="computationBenchmark">Benchmark computation time</button><p role="status" id="computationBenchmarkResult"></p>';
  regionPanel.append(controls);
  const btn=controls.querySelector('button'),output=controls.querySelector('p');
  btn.addEventListener('click',async()=>{
   btn.disabled=true;output.textContent='Measuring local computation time…';
   const batch=regionPanel.querySelector('#aiBatchRun');if(batch)batch.disabled=true;
   const generationAtStart=generation;
   try{
    const t=await benchmarkComparison(d,models,{task,rawInputs,cancelled:()=>generation!==generationAtStart||!btn.isConnected});
    if(!btn.isConnected||generation!==generationAtStart)return;
    const time=v=>v>0?fmt(v)+' ms':'below timer resolution';
    output.textContent=t.referenceLabel+': '+time(t.numericalMs)+' · Neural / hybrid: '+time(t.neuralMs)+' · '+t.referenceLabel+' / neural: '+(t.speedup===null?'—':fmt(t.speedup)+'×')+'. Median of '+t.repeats+' warm runs. '+t.scope;
   }catch(e){if(btn.isConnected)output.textContent='Benchmark unavailable: '+e.message;}
   finally{if(btn.isConnected){btn.disabled=false;if(batch?.isConnected)batch.disabled=false;}}
  });
  if(!['rayleigh','fanno'].includes(id)||!task||task==='inverse')renderBatchControls(id,models,rawInputs);
 }
 function renderBottomPlots(id,d,exp,models,compare){
  if(!plotPanel)return;
  const families=aiPlotFamilies(d,exp,models);
  if(!families.length){plotPanel.hidden=true;plotPanel.replaceChildren();return;}
  plotPanel.hidden=false;
  const selected=plotSelections.get(id)??{},family=families.find(f=>f.key===selected.family)??families[0];
  const options=(items,value)=>items.map(([key,label])=>'<option value="'+esc(key)+'" '+(key===value?'selected':'')+'>'+esc(label)+'</option>').join('');
  const axes=Object.entries(family.axes).map(([key,a])=>[key,unitView.axisLabel(a.axis)]);
  let x=family.axes[selected.x]&&selected.family===family.key?selected.x:family.defaultX;
  let y=family.axes[selected.y]&&selected.family===family.key?selected.y:family.defaultY;
  if(x===y)y=Object.keys(family.axes).find(k=>k!==x);
  plotSelections.set(id,{family:family.key,x,y});
  plotPanel.innerHTML=title('Flow property plots')+'<div class="plot-controls chart-axes">'+
   (families.length>1?'<div id="aiPlotSetupControls"><label for="aiPlotSetup">Plot setup</label><select id="aiPlotSetup">'+options(families.map(f=>[f.key,f.label]),family.key)+'</select></div>':'')+
   '<label for="aiPlotX" id="aiPlotXLabel">Horizontal axis (X)</label><select id="aiPlotX">'+options(axes,x)+'</select>'+
   '<label for="aiPlotY" id="aiPlotYLabel">Vertical axis (Y)</label><select id="aiPlotY">'+options(Object.entries(family.axes).filter(([key])=>key!==x).map(([key,a])=>[key,unitView.axisLabel(a.label)+(x==='x'&&family.key==='profile'?' vs x/L':'')]),y)+'</select>'+
   '<p id="aiPlotNote" class="plot-note">'+esc(family.note)+(compare?' · Both methods use the same axes and units.':'')+'</p></div><div id="aiBottomChart"></div><div id="aiChartProbe" class="field-probe chart-probe" role="tooltip" aria-label="Chart point values" hidden></div><div id="aiBottomLegend" class="legend"></div>';
  const chart=aiPlotChart(family,x,y,compare);
  if(chart){
   const visibleChart=unitView.plot({chart}).chart,rendered=chartSVG(visibleChart);
   const svg=rendered.svg.replace(/id="([^"]+)"/g,(_,name)=>'id="ai-plot-'+name+'"').replace(/url\(#([^)]*)\)/g,(_,name)=>'url(#ai-plot-'+name+')');
   const image=document.getElementById('aiBottomChart');
   image.innerHTML=svg;
   document.getElementById('aiBottomLegend').innerHTML=rendered.legend;
   plotPanel.querySelector('h2').textContent=visibleChart.title;
   // Native chart interaction (nearest sample, cursor, tooltip and touch).
   bindChartProbe?.(rendered.axis,image,visibleChart,document.getElementById('aiChartProbe'));
  }
  const replot=(key,value)=>{plotSelections.set(id,{family:family.key,x,y,[key]:value});renderBottomPlots(id,d,exp,models,compare);};
  const setup=document.getElementById('aiPlotSetup');if(setup)setup.onchange=()=>replot('family',setup.value);
  document.getElementById('aiPlotX').onchange=e=>replot('x',e.target.value);
  document.getElementById('aiPlotY').onchange=e=>replot('y',e.target.value);
 }
 function sourceLink(){
  return '<p class="ai-note">Model source: <a href="https://github.com/Ehsan-Roohi/GasDynamicsSciML" target="_blank" rel="noopener">GasDynBench</a> · <a href="https://doi.org/10.1016/j.aitf.2026.100054" target="_blank" rel="noopener">paper</a> · <a href="./guide.html#scientific-ml">Model limits</a>. Offline-trained weights; all inference runs in your browser.</p>';
 }
 async function render(){
  const token=++generation,id=getLab(),selected=mode(id),d=getCurrent(),rawInputs=getRawInputs?{...getRawInputs()}:d?.inputs;
  updateTabs();
  clearNeuralDetails();
  if(plotPanel){plotPanel.hidden=true;plotPanel.replaceChildren();}
  if(!aiLabs.includes(id)||selected==='analytical'){
   panel.hidden=true;summary.hidden=true;panel.replaceChildren();summary.replaceChildren();return;
  }
  panel.hidden=false;summary.hidden=true;summary.replaceChildren();
  panel.innerHTML='<p class="ai-note" role="status">'+(d?'Loading the trained model…':'Waiting for valid inputs. Choose a supported case from AI-compatible examples.')+'</p>';
  renderInputDetails(id);
  if(!d||d.id!==id)return;
  try{
   const models=await loadAIModels(id);if(token!==generation)return;
   const exp=d.neuralOnly?independentExperiment(id,rawInputs,models,{task:tasks.get(id),charts:!['rayleigh','fanno'].includes(id)}):compareExperiment(id,rawInputs,models,d,{task:tasks.get(id)});
   if(token!==generation)return;
   const compare=selected==='compare',compactView=compactNeuralView(id),compact=compare||compactView;
   panel.innerHTML=(compact?'':'<p class="ai-note">Shared inputs · '+esc(exp.bounds.replace(/(?:; |, )γ = 1\.4(?=;|\.)/g,''))+'</p>')+
    (exp.warning?'<p class="ai-warning" role="status">'+esc(exp.warning)+'</p>':'')+
    (compact?'':'<p class="ai-note">'+esc(exp.note)+'</p>')+
    (compact?'':sourceLink()+
    '<p class="ai-note">The neural-only field and computed-state tables below use the learned/reconstructed solution. Unsupported fields are not substituted with analytical results.</p>');
   panel.hidden=!panel.innerHTML;
   renderInputDetails(id,exp);
   if(compare)renderComparisonDetails(id,d,exp,models,rawInputs,tasks.get(id));
   else renderNeuralDetails(id,exp,d.inputs);
   if(showAIPlot(id,selected))renderBottomPlots(id,d,exp,models,false);
   // The model-validation and blind-grid metrics belong in Neural Network only.
   if(compare)return;
   const primary=exp.modelKey==='Expansion inverse'&&exp.task==='Inverse'?
    exp.rows.find(r=>r.label===(exp.inputs.some(z=>z.label==='Specified outlet Mach M₂')?'Inlet Mach M₁':'Downstream Mach M₂'))??exp.rows[0]:exp.rows[0],metric=exp.metrics;
   const diag=(label,v,u='')=>'<tr><th scope="row">'+esc(label)+'</th><td>'+esc(v)+(u?' '+esc(u):'')+'</td></tr>';
   summary.hidden=false;
   summary.innerHTML=title('AI validation')+'<p class="ai-note">Current case · '+esc(primary.label)+'</p><table class="ai-summary-table"><tbody>'+
     diag('Neural / hybrid',display(primary.ai,primary.unit),unit(primary.unit))+
     (exp.residuals??[]).map(r=>diag(r.label,display(r.value,r.unit),unit(r.unit))).join('')+
     '</tbody></table>'+
     (metric?'<p class="ai-note">Underlying network · independent blind-grid evaluation'+(id==='cone'?' (local Mach)':'')+'</p><table class="ai-summary-table"><tbody>'+
       diag('Relative L₂ error',fmt(metric.rel_l2*100)+'%')+diag('Relative L∞ norm',fmt(metric.rel_linf*100)+'%')+
       diag('Mean absolute error',fmt(metric.mae))+diag('Maximum absolute error',fmt(metric.max_abs))+
       '</tbody></table>'+(compactView?'':'<p class="ai-note">Norms are over the blind test grid, not worst pointwise relative error. Angular benchmark errors are in radians.</p>'):'')+
      (exp.shockMetrics?'<p class="ai-note">Shock-angle network · independent blind test</p><table class="ai-summary-table"><tbody>'+diag('Relative L₂ error',fmt(exp.shockMetrics.rel_l2*100)+'%')+diag('Maximum absolute angular error',fmt(exp.shockMetrics.max_abs*180/Math.PI),'°')+'</tbody></table>':'')+
      (compactView&&!exp.warning?'':'<p class="ai-note">'+esc(exp.warning?'Review physical validity before using the prediction.':'Bounded outputs do not guarantee every conservation identity.')+'</p>');
  }catch(e){
   if(token!==generation)return;
   clearNeuralDetails();
   if(plotPanel){plotPanel.hidden=true;plotPanel.replaceChildren();}
   panel.hidden=false;
   panel.innerHTML=title(names[id]+' · Model unavailable for this case')+
    '<p class="ai-warning" role="status">'+esc(e.message)+'</p><p class="ai-note">No surrogate prediction is reported outside the supported domain. Choose a supported case from AI-compatible examples, or switch to Analytical for the reference solution.</p>'+(compactNeuralView(id)?'':sourceLink());
   renderInputDetails(id);
  }
 }
 tabs.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{modes.set(getLab(),b.dataset.aiMethod);onModeChange?.();render();}));
 return {render,updateTabs,mode};
}
