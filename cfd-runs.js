// The finished runs of one case, whose curves the user compares in the same charts: how they are called, which colour each
// one has, and which one is on at a given time. Plain data without the page. A run is {key (stands for its mesh and method),
// set (the choices, as `prepare` has understood them), problem, result, slot (the number of its colour, −1 for a run that has
// no curve in the charts)}.
import {fluxes} from './cfd-flux.js?v=20261231-compare';
import {rebuilds} from './cfd-rebuild.js?v=20261231-compare';
import {galerkin,kindOf,stopRules} from './cfd-settings.js?v=20261231-measures';

// Eight curves are the most that can be told apart in one chart. The order keeps neighbours apart for colour-blind eyes too.
export const curveColours=['#0f5ba8','#d9571c','#0a9b86','#c08400','#d6518c','#1f7a1f','#7a5ae0','#c8323c'];
export const freeSlot=runs=>curveColours.findIndex((_,i)=>!runs.some(r=>r.slot===i));
// The colour of a run that begins. One that repeats an earlier run takes its place. If all colours are in use the oldest
// curve leaves the charts, but not when `several` schemes are calculated together.
export function slotFor(runs,key,several=false){
 const again=runs.find(r=>r.key===key);if(again?.slot>=0)return again.slot;
 const free=freeSlot(runs);if(free>=0||several)return free;
 const oldest=runs.find(r=>r.slot>=0),{slot}=oldest;oldest.slot=-1;return slot;
}
// The list with a new run in it. Runs need memory: above `most` bytes the oldest ones without a curve go first.
const sizeOf=({result,frames})=>result?16*(result.cells??0)*(frames?.length||1.25):0;
export function added(runs,run,most=2e8){
 const at=runs.findIndex(r=>r.key===run.key);let list=at<0?[...runs,run]:runs.map((r,i)=>i===at?run:r),all=list.reduce((sum,r)=>sum+sizeOf(r),0);
 while(all>most&&list.length>1){const out=list.find(r=>r!==run&&!(r.slot>=0))??list.find(r=>r!==run);all-=sizeOf(out);list=list.filter(r=>r!==out);}
 return list;
}
// the state of a tube at a time: the last one that is not later
export const frameAt=(frames,time)=>frames.findLast(f=>f.time<=time*(1+1e-9)+1e-15)??frames[0];

const plain=label=>label.replace(/ \(.*\)$/,''),spaced=n=>String(n).replace(/\B(?=(\d{3})+$)/g,' '),number=v=>Number(String(v).replace(',','.'));
const steps={implicit:'LU-SGS',ssprk3:'SSPRK3',heun:'Heun',euler:'Euler'};
// What a run was calculated with: [what decides about it, how it is said]. Things that play no part are missing.
function traits({problem,set:{value,usual,cells}}){
 const kind=kindOf(problem),tube=kind==='tube',{central}=fluxes[value.flux],rule=rebuilds[value.rebuild],own=(key,say)=>{const v=number(value[key]);return [v===number(usual[key])?'':v,say(v)];};
 return {...problem.versions&&{version:[value.version,problem.versions.list.find(v=>v.value===value.version).name]},flux:[value.flux,plain(fluxes[value.flux].label)],
  ...!central&&{rebuild:[value.rebuild,plain((rule??galerkin[value.rebuild]).label)]},
  ...!central&&rule&&!rule.waves&&value.rebuild!=='first'&&{values:[value.values,value.values==='conserved'?'ρ, ρu, ρE':'ρ, u, p']},
  ...!tube&&(central||kind!=='duct')&&{[central?'viscosity':'shocks']:[value.shocks,central?`κ₄ = ${value.shocks==='alone'?'1/50':'1/32'}`:value.shocks==='alone'?'not damped at shocks':'damped at shocks']},
  time:[value.time,steps[value.time]],courant:own('courant',v=>`Courant ${v}`),...!tube&&{steps:own('steps',v=>`up to ${spaced(v)} steps`),stop:[value.stop,value.stop==='rest'?'ends at rest':`mass error below ${stopRules[value.stop].words}`]},
  mesh:kind==='tube'||kind==='duct'?[cells,`${spaced(cells)} cells`]:[`${value.along} ${value.across}`,`${value.along} × ${value.across} cells`],
  ...value.grid&&{grid:[value.grid,value.grid==='equal'?'fixed mesh':'moving mesh']}};
}
// Short names: only the things in which the runs differ, and those in `always`. No two are equal.
export function namesOf(runs,{always=[]}={}){
 const all=runs.map(traits),keys=['version','flux','rebuild','values','shocks','viscosity','time','courant','steps','stop','mesh','grid'].filter(k=>always.includes(k)||new Set(all.filter(t=>t[k]).map(t=>t[k][0])).size>1);
 const names=all.map(t=>keys.filter(k=>t[k]).map(k=>t[k][1]).join(' · ')||t.flux[1]);
 return names.map((name,i)=>{const same=names.slice(0,i).filter(n=>n===name).length;return same?`${name} (${same+1})`:name;});
}
