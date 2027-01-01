// The card of the CFD view in which schemes and meshes are compared: the list of the finished runs of a case with their main
// results, and a form for several schemes or for three meshes that are calculated one after another. It shows what it is given
// and tells what is pressed; the runs themselves belong to cfd-panel.js.
import {curveColours} from './cfd-runs.js?v=20261231-measures';

const spaced=n=>String(n).replace(/\B(?=(\d{3})+$)/g,' ');
const escape=text=>String(text).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
export const mark=(colour,dash='')=>`<svg width="24" height="10" viewBox="0 0 24 10" aria-hidden="true"><line x1="0" x2="24" y1="5" y2="5" stroke="${colour}" stroke-width="2.4"${dash?` stroke-dasharray="${dash}"`:''}/></svg>`;

// What is pressed: `tick(number,on)`, `choose(number)` and `remove(number)` for a run of the list, `clear()` for all of them,
// `start(field,values)` for several schemes; for the field `mesh` every value is a set of numbers of cells, and `test(numbers)`
// tells before what is wrong with them: {cells, wrong: {key: text}, long}.
export function createCompareCard({tick,choose,remove,clear,start,test}){
 const card=document.createElement('section');card.className='card cfd-view';card.id='cfdComparePanel';card.setAttribute('aria-label','Comparison of runs');
 card.innerHTML=`<div class="card-head"><h2>Comparison of runs</h2><button type="button" class="text-btn" id="cfdClear">Clear list</button></div>
<div class="cfd-table"></div><p class="cfd-note"></p><div class="cfd-table cfd-mains" hidden></div><details class="cfd-several"><summary>Compare schemes or meshes</summary>
<div class="field-controls"><label for="cfdVary">What is varied</label><select id="cfdVary"></select></div><div class="cfd-options"></div><p class="cfd-note cfd-rule"></p>
<div class="cfd-start"><button type="button" id="cfdSeveral"></button><button type="button" class="text-btn" data-all="true">All</button><button type="button" class="text-btn" data-all="">None</button></div></details>`;
 const $=q=>card.querySelector(q),list=$('.cfd-table'),options=$('.cfd-options'),vary=$('#cfdVary'),go=$('#cfdSeveral'),mains=$('.cfd-mains');
 let listed='',offered='',told='',fields=[],free=false,rules={};const picked=new Map(),typed=new Map(); // field → its ticked schemes; suggested meshes → the numbers in the form
 // new content only where it has changed, and the focus stays where it was
 const write=(box,html)=>{const id=box.contains(document.activeElement)&&document.activeElement.id;box.innerHTML=html;if(id)document.getElementById(id)?.focus({preventScroll:true});};
 const field=()=>fields.find(f=>f.key===vary.value)??fields[0],all=f=>f.choices.flatMap(group=>group[1].map(([value])=>value)),nameOf=f=>f.all?all(f).join():f.key,ticked=f=>picked.get(nameOf(f)),chosen=f=>all(f).filter(value=>ticked(f).has(value)); // the versions of a case are others in every laboratory
 // the numbers of the three meshes: [{along, across}…], those of an empty row are left out
 const meshes=f=>{const name=JSON.stringify(f.rows);if(!typed.has(name)){typed.clear();typed.set(name,f.rows.map(r=>({...r.numbers})));}return typed.get(name);},blank=n=>Object.values(n).every(v=>!v.trim());
 function offerMeshes(f){
  const rows=meshes(f),html=`<table class="cfd-meshes"><thead><tr><th scope="col">Mesh</th>${f.names.map(({label})=>`<th scope="col">${escape(label)}</th>`).join('')}${f.names.length>1?'<th scope="col">Cells</th>':''}</tr></thead><tbody>${f.rows.map(({title},i)=>`<tr data-row="${i}"><th scope="row">${title}</th>${f.names.map(({key,label})=>`<td><input id="cfd-mesh-${i}-${key}" type="number" step="any" inputmode="numeric" autocomplete="off" aria-label="${title} mesh, ${escape(label.toLowerCase())}" data-key="${key}"></td>`).join('')}${f.names.length>1?'<td class="cfd-count"></td>':''}</tr><tr class="cfd-fault" data-fault="${i}" hidden><td colspan="${f.names.length+2}"></td></tr>`).join('')}</tbody></table>`;
  if(html!==offered){offered=html;write(options,html);}
  let n=0,bad=0,long=0;
  rows.forEach((numbers,i)=>{
   const empty=blank(numbers),{cells,wrong={},long:slow}=empty?{}:test(numbers),faults=Object.entries(wrong).filter(([key])=>key in numbers),row=options.querySelector(`[data-row="${i}"]`),fault=options.querySelector(`[data-fault="${i}"]`);
   for(const node of row.querySelectorAll('input')){const {key}=node.dataset;if(node.value!==numbers[key])node.value=numbers[key];node.setAttribute('aria-invalid',String(faults.some(q=>q[0]===key)));}
   if(f.names.length>1)row.querySelector('.cfd-count').textContent=empty||faults.length?'–':spaced(cells);
   fault.hidden=!faults.length;fault.firstElementChild.textContent=faults.map(q=>q[1]).join(' ');if(faults.length)bad++;else if(!empty){n++;if(slow)long++;}
  });
  $('.cfd-rule').textContent=rules.mesh+(long?` ${long>1?'Some of these runs':'One of these runs'} can take several minutes.`:'');
  go.textContent=n>1?`Run ${n} meshes`:'Enter two or more';go.disabled=!free||n<2||bad>0;for(const button of card.querySelectorAll('[data-all]'))button.hidden=true;
 }
 function offer(){
  const f=field();if(!f)return;if(f.names){offerMeshes(f);return;}
  $('.cfd-rule').textContent=rules[f.key]??'';for(const button of card.querySelectorAll('[data-all]'))button.hidden=false;
  const html=`<div role="group" aria-label="${escape(f.label)}">${f.choices.map(([title,schemes])=>`<fieldset>${title?`<legend>${escape(title)}</legend>`:''}${schemes.map(([value,name])=>`<label><input type="checkbox" id="cfd-several-${value}" value="${value}"${ticked(f).has(value)?' checked':''}> ${escape(name)}</label>`).join('')}</fieldset>`).join('')}</div>`;
  if(html!==offered){offered=html;write(options,html);}
  const n=chosen(f).length;go.textContent=n>1?`Run ${n} ${f.many??'schemes'}`:'Tick two or more';go.disabled=!free||n<2;
 }
 vary.onchange=offer;
 options.addEventListener('input',({target})=>{const f=field();if(!f.names)return;meshes(f)[target.closest('tr').dataset.row][target.dataset.key]=target.value;offer();});
 options.addEventListener('change',({target:{value,checked}})=>{if(field().names)return;const list=ticked(field());if(checked)list.add(value);else list.delete(value);offer();});
 for(const button of card.querySelectorAll('[data-all]'))button.onclick=()=>{const f=field();picked.set(nameOf(f),new Set(button.dataset.all?all(f):[]));offer();};
 go.onclick=()=>{const f=field();start(f.key,f.names?meshes(f).filter(n=>!blank(n)).map(n=>({...n})):chosen(f));$('.cfd-several').open=false;$('summary').focus({preventScroll:true});card.scrollIntoView({block:'start'});}; // the list and the curves are what counts now
 $('#cfdClear').onclick=clear;
 const numberOf=node=>Number(node.closest('tr').dataset.run);
 list.addEventListener('change',({target})=>tick(numberOf(target),target.checked));
 list.addEventListener('click',({target})=>{const button=target.closest('button');if(button)(button.dataset.out?remove:choose)(numberOf(button));});
 // rows: [{number, name, facts, value (its difference), slot, full (no colour is left for it), shown (its result is in the
 // picture), warn, wrong (why it has no result)}]; `title` heads the differences; `schemes` are the fields of the form with
 // their choices {key, label, value, choices, all (whether all are ticked at first), many (their name)}, and {key:'mesh', label, names:[{key,label}], rows:[{title,numbers}]}; `running` tells that a run is on, `ready`
 // that others may begin; `ends` {field: text} tells what is the same for all runs; `results`: {columns:[{label,unit}], rows:[{name,
 // color, values:[[value, difference]]}]} the main results of all runs
 function show({rows,title,note,schemes,running,ready,ends={},results}){
  free=ready;rules=ends;const clearing=$('#cfdClear'),off=running?' disabled':'';clearing.hidden=!rows.length;clearing.disabled=running;
  const row=r=>`<tr data-run="${r.number}"${r.shown?' class="shown"':''}><td>${r.wrong?'':`<label><input type="checkbox" id="cfd-run-${r.number}"${r.slot>=0?' checked':''}${r.full?' disabled':''} aria-label="Curve of ${escape(r.name)}">${r.slot>=0?mark(curveColours[r.slot]):''}</label>`}</td>`+
   `<th scope="row">${r.wrong?`<b>${escape(r.name)}</b>`:`<button type="button" id="cfd-name-${r.number}"${r.shown?' aria-current="true"':''}${off}>${escape(r.name)}</button>`}<small${r.warn||r.wrong?' class="warn"':''}>${escape(r.wrong||r.facts)}</small></th>${title?`<td>${r.wrong?'—':r.value}</td>`:''}`+
   `<td><button type="button" id="cfd-out-${r.number}" data-out="true"${off} aria-label="Remove ${escape(r.name)}" title="Remove from the list">✕</button></td></tr>`;
  const html=rows.length?`<table class="region-table cfd-runs"><thead><tr><th scope="col">Curve</th><th scope="col">Run</th>${title?`<th scope="col">${title}</th>`:''}<th scope="col"><span class="sr-only">Remove</span></th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`:'';
  if(html!==listed){listed=html;write(list,html);}list.hidden=!html;$('.cfd-note').textContent=note;
  const called=({name,color})=>{const [,word,rest]=/^(\S*-\S*|)(.*)$/.exec(escape(name)),line=color?mark(color):'';return word?`<bdi>${line}${word}</bdi>${rest}`:line+rest;}; // a word with hyphens stays in one piece beside its colour
  const main=results?`<table class="region-table"><thead><tr><th scope="col">Main results</th>${results.columns.map(c=>`<th scope="col">${c.label}${c.unit?` <small>${escape(c.unit)}</small>`:''}</th>`).join('')}</tr></thead><tbody>${results.rows.map(r=>`<tr><th scope="row">${called(r)}</th>${r.values.map(([v,far])=>`<td>${escape(v)}${far?`<small>${escape(far)}</small>`:''}</td>`).join('')}</tr>`).join('')}</tbody></table>`:'';
  if(main!==told){told=main;mains.innerHTML=main;}mains.hidden=!main;
  fields=schemes;$('.cfd-several').hidden=!fields.length;
  const names=JSON.stringify(fields.map(f=>[f.key,f.label]));if(vary.dataset.names!==names){const {value}=vary;vary.dataset.names=names;vary.innerHTML=fields.map(f=>`<option value="${f.key}">${escape(f.label)}</option>`).join('');if(fields.some(f=>f.key===value))vary.value=value;}
  for(const f of fields)if(!f.names&&!ticked(f))picked.set(nameOf(f),new Set(f.all?all(f):[f.value]));offer();
 }
 return {card,show,open(){const box=$('.cfd-several');box.open=true;box.scrollIntoView({block:'center'});vary.focus({preventScroll:true});}};
}
