// The card of the CFD view in which schemes are compared: the list of the finished runs of a case, and a form for several
// schemes that are calculated one after another. It shows what it is given and tells what is pressed; the runs themselves
// belong to cfd-panel.js.
import {curveColours} from './cfd-runs.js?v=20261231-compare';

const escape=text=>String(text).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
export const mark=(colour,dash='')=>`<svg width="24" height="10" viewBox="0 0 24 10" aria-hidden="true"><line x1="0" x2="24" y1="5" y2="5" stroke="${colour}" stroke-width="2.4"${dash?` stroke-dasharray="${dash}"`:''}/></svg>`;

// What is pressed: `tick(number,on)`, `choose(number)` and `remove(number)` for a run of the list, `clear()` for all of them,
// `start(field,values)` for several schemes.
export function createCompareCard({tick,choose,remove,clear,start}){
 const card=document.createElement('section');card.className='card cfd-view';card.id='cfdComparePanel';card.setAttribute('aria-label','Comparison of schemes');
 card.innerHTML=`<div class="card-head"><h2>Comparison of schemes</h2><button type="button" class="text-btn" id="cfdClear">Clear list</button></div>
<div class="cfd-table"></div><p class="cfd-note"></p><details class="cfd-several"><summary>Run several schemes</summary>
<div class="field-controls"><label for="cfdVary">What is varied</label><select id="cfdVary"></select></div><div class="cfd-options"></div>
<div class="cfd-start"><button type="button" id="cfdSeveral"></button><button type="button" class="text-btn" data-all="true">All</button><button type="button" class="text-btn" data-all="">None</button></div></details>`;
 const $=q=>card.querySelector(q),list=$('.cfd-table'),options=$('.cfd-options'),vary=$('#cfdVary'),go=$('#cfdSeveral');
 let listed='',offered='',fields=[],free=false;const picked=new Map(); // field → its ticked schemes
 // new content only where it has changed, and the focus stays where it was
 const write=(box,html)=>{const id=box.contains(document.activeElement)&&document.activeElement.id;box.innerHTML=html;if(id)document.getElementById(id)?.focus({preventScroll:true});};
 const field=()=>fields.find(f=>f.key===vary.value)??fields[0],all=f=>f.choices.flatMap(group=>group[1].map(([value])=>value)),chosen=f=>all(f).filter(value=>picked.get(f.key).has(value));
 function offer(){
  const f=field();if(!f)return;
  const html=`<div role="group" aria-label="${escape(f.label)}">${f.choices.map(([title,schemes])=>`<fieldset>${title?`<legend>${escape(title)}</legend>`:''}${schemes.map(([value,name])=>`<label><input type="checkbox" id="cfd-several-${value}" value="${value}"${picked.get(f.key).has(value)?' checked':''}> ${escape(name)}</label>`).join('')}</fieldset>`).join('')}</div>`;
  if(html!==offered){offered=html;write(options,html);}
  const n=chosen(f).length;go.textContent=n>1?`Run ${n} schemes`:'Tick two or more';go.disabled=!free||n<2;
 }
 vary.onchange=offer;
 options.addEventListener('change',({target:{value,checked}})=>{const ticked=picked.get(field().key);if(checked)ticked.add(value);else ticked.delete(value);offer();});
 for(const button of card.querySelectorAll('[data-all]'))button.onclick=()=>{const f=field();picked.set(f.key,new Set(button.dataset.all?all(f):[]));offer();};
 go.onclick=()=>{const f=field();start(f.key,chosen(f));$('.cfd-several').open=false;$('summary').focus({preventScroll:true});card.scrollIntoView({block:'start'});}; // the list and the curves are what counts now
 $('#cfdClear').onclick=clear;
 const numberOf=node=>Number(node.closest('tr').dataset.run);
 list.addEventListener('change',({target})=>tick(numberOf(target),target.checked));
 list.addEventListener('click',({target})=>{const button=target.closest('button');if(button)(button.dataset.out?remove:choose)(numberOf(button));});
 // rows: [{number, name, facts, value (its difference), slot, full (no colour is left for it), shown (its result is in the
 // picture), warn, wrong (why it has no result)}]; `title` heads the differences; `schemes` are the fields of the form with
 // their choices; `running` tells that a run is on, `ready` that others may begin
 function show({rows,title,note,schemes,running,ready}){
  free=ready;const clearing=$('#cfdClear'),off=running?' disabled':'';clearing.hidden=!rows.length;clearing.disabled=running;
  const row=r=>`<tr data-run="${r.number}"${r.shown?' class="shown"':''}><td>${r.wrong?'':`<label><input type="checkbox" id="cfd-run-${r.number}"${r.slot>=0?' checked':''}${r.full?' disabled':''} aria-label="Curve of ${escape(r.name)}">${r.slot>=0?mark(curveColours[r.slot]):''}</label>`}</td>`+
   `<th scope="row">${r.wrong?`<b>${escape(r.name)}</b>`:`<button type="button" id="cfd-name-${r.number}"${r.shown?' aria-current="true"':''}${off}>${escape(r.name)}</button>`}<small${r.warn||r.wrong?' class="warn"':''}>${escape(r.wrong||r.facts)}</small></th>${title?`<td>${r.wrong?'—':r.value}</td>`:''}`+
   `<td><button type="button" id="cfd-out-${r.number}" data-out="true"${off} aria-label="Remove ${escape(r.name)}" title="Remove from the list">✕</button></td></tr>`;
  const html=rows.length?`<table class="region-table cfd-runs"><thead><tr><th scope="col">Curve</th><th scope="col">Run</th>${title?`<th scope="col">${title}</th>`:''}<th scope="col"><span class="sr-only">Remove</span></th></tr></thead><tbody>${rows.map(row).join('')}</tbody></table>`:'';
  if(html!==listed){listed=html;write(list,html);}list.hidden=!html;$('.cfd-note').textContent=note;
  fields=schemes;$('.cfd-several').hidden=!fields.length;
  const names=JSON.stringify(fields.map(f=>[f.key,f.label]));if(vary.dataset.names!==names){const {value}=vary;vary.dataset.names=names;vary.innerHTML=fields.map(f=>`<option value="${f.key}">${escape(f.label)}</option>`).join('');if(fields.some(f=>f.key===value))vary.value=value;}
  for(const f of fields)if(!picked.has(f.key))picked.set(f.key,new Set([f.value]));offer();
 }
 return {card,show};
}
