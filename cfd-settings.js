// What the user of the CFD view chooses: the numbers of cells and the method of solution. `fieldsOf` lists the fields of the
// form for a problem, `prepare` puts the choices into the problem. Plain data without the page. A choice that is not made
// takes the suggested value; the suggested numbers of a mesh are those of its level 1.
import {cellCount,countsOf} from './cfd-mesh.js?v=20261231-compare';
import {fluxes} from './cfd-flux.js?v=20261231-compare';
import {rebuilds} from './cfd-rebuild.js?v=20261231-compare';
import {steadyMethod} from './cfd-scheme.js?v=20261231-compare';
import {follows,leaves} from './cfd-tube.js?v=20261231-measures';
import {tubeCounts,tubeMethod} from './cfd-tube-run.js?v=20261231-compare';

export const timeSteps={
 implicit:{label:'Implicit (LU-SGS)',steady:true,hint:'Couples all cells, so large steps are possible. Only the steady end counts.'},
 ssprk3:{label:'Explicit, SSPRK3 (three stages)',courant:.9,tube:.45,hint:'Third order in time. Stable up to a Courant number of about 1.'},
 heun:{label:'Explicit, Heun (two stages)',courant:.8,tube:.45,hint:'Second order in time, also called SSPRK2. Stable up to a Courant number of about 1.'},
 euler:{label:'Explicit, Euler (one stage)',courant:.3,tube:.45,hint:'First order in time. A reconstruction of high order needs small Courant numbers here.'},
};
const each=' A steady flow needs many more of these steps than implicit ones.';
// when a steady run ends: the same rule on every mesh
const atRest='the mass flow and the forces on the walls have come to rest';
export const stopRules={
 rest:{label:'Mass flow and forces at rest',hint:`The run ends when the mass error is small and ${atRest}.`},
 ...Object.fromEntries([['1e-4','10⁻⁴'],['1e-5','10⁻⁵'],['1e-6','10⁻⁶']].map(([key,words])=>[key,{label:`Also mass error below ${words}`,words,hint:`The run ends when ${atRest} and the mass error is below ${words} too. The largest number of steps can come first.`}])),
};
export const galerkin={
 dg0:{label:'DG P0',hint:'Discontinuous Galerkin with one constant value in each cell. The same as finite volumes of first order.'},
 dg1:{label:'DG P1',hint:'Discontinuous Galerkin with a line in each cell, second order. A limiter keeps the slopes in bounds.'},
 dg2:{label:'DG P2',hint:'Discontinuous Galerkin with a parabola in each cell, third order in smooth flow. The time steps are a fifth of those of finite volumes.'},
};
const kindsOfFlux=[['Riemann solvers',['godunov','roe','roe-nc','hllc','hlle']],['Lax–Friedrichs type',['rusanov','global-lf','ec-lf']],['Flux vector splitting',['vanleer','steger-warming']],['AUSM family',['ausm','ausm-plus','ausm-up','ausm-up2','slau2']],['Central scheme',['jst']]];
const kindsOfRebuild=[...new Set(Object.values(rebuilds).map(r=>r.group))].map(title=>[title,Object.keys(rebuilds).filter(key=>rebuilds[key].group===title)]);
const named=(list,from)=>list.map(([title,keys])=>[title,keys.map(key=>[key,from[key].label])]);
const valueNames={primitive:'Density, velocity, pressure',conserved:'Density, momentum, energy'},meshNames={moving:'Follows the gas surface',equal:'Fixed, equal cells'};
const shockNames={damped:'Damped with HLL and lower order',alone:'The chosen scheme alone'},shockHints={damped:'Beside strong shocks the HLL flux is mixed in, and inside them the reconstruction is weakened. This keeps wiggles away.',alone:'Nothing is added. Some schemes then make wiggles or a crooked shock.'};
// the same setting of the central scheme JST
const viscosity={damped:'κ₂ = 1/2, κ₄ = 1/32',alone:'κ₂ = 1/2, κ₄ = 1/50, as in the tubes'},viscosityHints={damped:'The usual values for steady flow. Each face takes the largest pressure sensor of four cells.',alone:'The values of the shock tubes, with the sensors of two cells. Some oblique shocks then swing for ever.'};

const sum=list=>list.reduce((a,b)=>a+b,0),spaced=n=>String(n).replace(/\B(?=(\d{3})+$)/g,' '),sumsOf=(spec,level)=>{const {along,across}=countsOf(spec,level);return [sum(along),spec.sections?1:sum(across)];};
export const kindOf=({unsteady,mesh})=>unsteady?'tube':mesh.ring?'ring':mesh.sections?'duct':'plane';
// whole numbers in the proportion of `parts`, each at least `least`, with the sum `total`
export function share(total,parts,least=1){
 const all=sum(parts),ideal=parts.map(p=>total*p/all),n=ideal.map(x=>Math.max(least,Math.floor(x+1e-9)));let rest=total-sum(n);
 const next=(by,ok=()=>true)=>n.reduce((best,_,i)=>ok(i)&&(best<0||by(i)>by(best))?i:best,-1);
 while(rest>0){n[next(i=>ideal[i]-n[i])]++;rest--;}
 while(rest<0){const i=next(i=>n[i]-ideal[i],i=>n[i]>least);if(i<0)break;n[i]--;rest++;}
 return n;
}
const most=150000; // cells of a mesh
// The fields for the numbers of cells: [key, label, least, most, suggested number]
function numbersOf(problem){
 const kind=kindOf(problem);if(kind==='tube')return [['cells','Cells along the tube',20,5000,sum(tubeCounts(problem,1))]];
 const spec=problem.mesh,[a,b]=sumsOf(spec,1);
 if(kind==='duct')return [['along','Cells along the duct',10,2000,a]];
 if(kind==='ring')return [['along','Cells around the airfoil',24,1024,a],['across','Cells from the airfoil outwards',10,400,b]];
 return [['along','Cells along the flow',Math.max(10,2*spec.columns.length),2000,a],['across','Cells across the flow',Math.max(4,2*spec.bands.length),1000,b]];
}
// A mesh with these numbers of cells, and on how many coarser ones the run starts. Two numbers that belong to a level of the
// description give this level unchanged.
function meshWith(spec,along,across){
 for(let level=0;level<5;level++){const [a,b]=sumsOf(spec,level);if(a===along&&b===across)return {mesh:spec,level};}
 const [a,b]=sumsOf(spec,0),{ring,columns,bands,sections}=spec,rows=!ring&&!sections&&share(across,bands.map(q=>q.cells)),least=rows?Math.min(...rows):across;
 let level=Math.max(0,Math.round(Math.log2(sections?along/a:Math.sqrt(along*across/(a*b)))));
 while(level&&!(ring?along/2**level>=24&&across/2**level>=8:sections?along/2**level>=10:least/2**level>=2.5&&along/2**level>=1.5*columns.length))level--;
 const by=n=>n/2**level;if(ring)return {mesh:{...spec,ring:{...ring,around:by(along),out:by(across)}},level};
 const groups=share(along,columns.map(c=>c.cells));
 return {mesh:{...spec,columns:columns.map((c,k)=>({...c,cells:by(groups[k])})),...rows&&{bands:bands.map((q,k)=>({...q,cells:by(rows[k])}))}},level};
}
// may the mesh of a shock tube stay fixed? Only if one description of the gas holds for the whole tube
const oneGas=({tube:{zones,left}})=>!!zones[0].layers||zones.length===2&&left.type!=='piston'&&zones[0].gamma===zones[1].gamma&&zones[0].R===zones[1].R;
const stays='The cells do not move; the surface between the gases is spread over some of them';
const fixed=problem=>{const {zones,...tube}=problem.tube,[a,b]=zones;return {...problem,setup:problem.setup.map(s=>s===follows?stays:s),notes:problem.notes.filter(s=>s!==leaves),tube:{...tube,zones:[{...a,to:b.to,layers:zones.map(({from,to,state})=>({from,to,state}))}]}};};

const number=text=>{const s=String(text).trim().replace(',','.');return s===''?NaN:Number(s);};
function check(text,least,most,whole){
 const v=number(text);if(!Number.isFinite(v))return [null,'Enter a number.'];if(whole&&!Number.isInteger(v))return [null,'Enter a whole number.'];
 return v<least?[null,`Not below ${spaced(least)}.`]:v>most?[null,`Not above ${spaced(most)}.`]:[v,''];
}
// The number of cells above which a run in the browser takes minutes, measured with one core of a server
function patience(kind,{flux,rebuild,time}){
 const {waves,reach}=rebuilds[rebuild]??{},slow=!fluxes[flux].central&&(waves||reach>1); // much work for every cell
 if(kind==='tube')return {dg1:900,dg2:500}[rebuild]??(slow?1900:3500);
 return time==='implicit'?(slow?25000:60000):kind==='duct'?1500:slow||kind==='ring'?4000:9000;
}
// The choices `own` {along, across, cells, grid, flux, rebuild, values, shocks, time, courant, steps, stop} for this problem: the
// problem with its mesh and `method`, the number of start meshes, for every field its value and what is wrong with it, and
// whether the run is `long`. Of a case with several versions `own.version` tells which one.
export function prepare(problem,own={}){
 const {versions}=problem,version=versions&&(versions.list.find(v=>v.value===own.version)??versions.list.find(v=>v.value===versions.usual));if(version)problem={...version.problem,versions,version:version.value};
 const kind=kindOf(problem),tube=kind==='tube',wrong={},value={},usual={},pick=(key,suggested,options)=>{usual[key]=suggested;value[key]=options.includes(own[key])?own[key]:suggested;};
 const read=(key,suggested,least,most,whole)=>{usual[key]=suggested;value[key]=own[key]??String(suggested);if(own[key]===undefined)return suggested;const [v,why]=check(own[key],least,most,whole);if(why)wrong[key]=why;return why?suggested:v;};
 pick('flux',(tube?tubeMethod:steadyMethod).flux,Object.keys(fluxes));
 const central=fluxes[value.flux].central,rules=[...Object.keys(rebuilds),...tube&&!central?Object.keys(galerkin):[]];
 pick('rebuild',(tube?tubeMethod:steadyMethod).rebuild,rules);pick('values','primitive',Object.keys(valueNames));pick('shocks','damped',Object.keys(shockNames));
 pick('time',tube?tubeMethod.time:'implicit',Object.keys(timeSteps).filter(key=>!tube||!timeSteps[key].steady));
 const step=timeSteps[value.time],explicit=!step.steady,limit=problem.limit??1500;
 const courant=read('courant',tube?step.tube:explicit?step.courant:problem.cfl??50,explicit?.01:.1,explicit?3:1000),small=courant===usual.courant?1:Math.max(1,Math.min(20,Math.round(10/courant))),steps=tube?0:read('steps',explicit?Math.min(40000,10*limit):Math.min(40000,small*limit),10,100000,true); // smaller steps, more of them
 if(!tube)pick('stop','rest',Object.keys(stopRules));
 const {flux,rebuild,values,shocks,time,stop}=value,method={flux,rebuild,values,...!tube&&{shocks},...!tube&&stop!=='rest'&&{aim:Number(stop)},time,...(explicit||courant!==usual.courant)&&{courant},...!tube&&(explicit||steps!==limit)&&{steps}};
 const numbers=numbersOf(problem),n=numbers.map(([key,,least,most,suggested])=>read(key,suggested,least,most,true));let next={...problem,method},level=1,cells;
 if(tube){
  pick('grid','moving',oneGas(problem)?Object.keys(meshNames):['moving']);if(value.grid==='equal')next=fixed(next);
  level=n[0]===usual.cells&&value.grid!=='equal'?1:[0,2].find(l=>value.grid!=='equal'&&sum(tubeCounts(problem,l))===n[0])??-1;if(level<0){level=1;next.cells=n[0];}cells=n[0];
 }else{
  if(kind==='ring'&&n[0]%2){wrong.along='Enter an even number.';n[0]=usual.along;}
  if(kind!=='duct'&&n[0]*n[1]>most){wrong.across=`Together these are ${spaced(n[0]*n[1])} cells. Up to ${spaced(most)} are possible.`;n[0]=usual.along;n[1]=usual.across;}
  const made=meshWith(problem.mesh,n[0],n[1]??1);next.mesh=made.mesh;level=made.level;cells=cellCount(next.mesh,level);
 }
 if(version)value.version=version.value;
 return {problem:next,level,cells,value,usual,wrong,long:cells>patience(kind,value)};
}

// The form: [{title, fields:[{key, label, choices (groups of [value, name]) or none for a number, value, suggested, hint,
// wrong, more (behind a line to open), off (nothing to choose here)}]}]
export function fieldsOf(problem,{value,usual,wrong}){
 const tube=kindOf(problem)==='tube',central=fluxes[value.flux].central,dg=!!galerkin[value.rebuild],waves=rebuilds[value.rebuild]?.waves,plain=value.rebuild==='first';
 const field=(key,label,more={})=>({key,label,value:value[key],suggested:usual[key],wrong:wrong[key]??'',hint:!more.choices&&value[key]!==String(usual[key])?`Suggested: ${spaced(usual[key])}`:'',...more}),one=options=>[['',Object.entries(options)]];
 const mesh=numbersOf(problem).map(([key,label])=>field(key,label));
 if(tube&&(problem.tube.zones.length>1||problem.tube.zones[0].layers))mesh.push(field('grid','Mesh motion',{choices:one(oneGas(problem)?meshNames:{moving:meshNames.moving}),off:!oneGas(problem)}));
 const flux=field('flux','Numerical flux',{choices:named(kindsOfFlux,fluxes),hint:fluxes[value.flux].hint}),rules=named([...kindsOfRebuild,...tube&&!central?[['Discontinuous Galerkin',Object.keys(galerkin)]]:[]],{...rebuilds,...galerkin});
 const rebuild=central?field('rebuild','Reconstruction',{choices:[['',[[value.rebuild,'None, the scheme is central']]]],off:true}):field('rebuild','Reconstruction',{choices:rules,hint:(rebuilds[value.rebuild]??galerkin[value.rebuild]).hint});
 const values=central||plain?[]:[waves||dg?field('values','Reconstructed values',{choices:[['',[[value.values,dg?'Density, momentum, energy':'Waves (characteristic variables)']]]],off:true}):field('values','Reconstructed values',{choices:one(valueNames)})];
 const step=timeSteps[value.time];
 const at=field('shocks',central?'Artificial viscosity':'At strong shocks',{choices:one(central?viscosity:shockNames),hint:(central?viscosityHints:shockHints)[value.shocks]});
 const method=[flux,rebuild,...values,...!tube&&(central||!problem.mesh.sections)?[at]:[],field('time','Time steps',{hint:(central&&value.time==='euler'?'One stage is not stable with a central scheme: expect wiggles or a run that does not come to rest.':step.hint)+(step.steady||tube?'':each),choices:one(Object.fromEntries(Object.entries(timeSteps).filter(([,t])=>!tube||!t.steady).map(([key,t])=>[key,t.label])))}),
  field('courant','Courant number'),...tube?[]:[field('stop','End of a run',{choices:one(Object.fromEntries(Object.entries(stopRules).map(([key,r])=>[key,r.label]))),hint:stopRules[value.stop].hint}),field('steps','Largest number of steps')]];
 return [{title:'Mesh',fields:mesh},{title:'Active scheme',fields:method.map(f=>({...f,more:true}))}];
}
// the versions of a case as a field of the comparison
export const versionField=({versions},{value})=>({key:'version',label:versions.label,value:value.version,choices:[['',versions.list.map(v=>[v.value,v.name])]],all:true,many:'cases'});
// Three meshes for a comparison, coarse to fine: half as many cells in every direction, the chosen numbers, and twice as many.
// Where these are too few or too many cells the chosen mesh is the finest or the coarsest one.
export function threeMeshes(problem,own={}){
 const names=numbersOf(problem).map(([key,label])=>({key,label})),{value,usual,wrong}=prepare(problem,own),ring=kindOf(problem)==='ring',right=!names.some(({key})=>wrong[key]);
 const times=k=>Object.fromEntries(names.map(({key})=>{const n=k*number(right?value[key]:usual[key]);return [key,String(ring&&key==='along'?2*Math.round(n/2):Math.round(n))];})),all=[.25,.5,1,2,4].map(times),fits=all.map(n=>{const {wrong}=prepare(problem,{...own,...n});return !names.some(({key})=>wrong[key]);});
 const first=[1,0,2].find(i=>fits[i]&&fits[i+1]&&fits[i+2])??1;return {names,rows:['Coarse','Medium','Fine'].map((title,i)=>({title,numbers:all[first+i]}))};
}

// The method in words: [name, choice]
export function methodFacts(problem){
 const tube=problem.unsteady,m={...tube?tubeMethod:steadyMethod,...problem.method},flux=fluxes[m.flux],rule=rebuilds[m.rebuild]??galerkin[m.rebuild],step=timeSteps[m.time],courant=m.courant??problem.cfl??50;
 const values=galerkin[m.rebuild]||m.rebuild==='first'?'':rule.waves?', for each kind of wave':m.values==='conserved'?', of the conserved values':'',alone=!tube&&!problem.mesh.sections&&m.shocks==='alone'&&!flux.central;
 return [['Numerical flux',flux.label+(alone?', no damping at shocks':'')],flux.central?['Its coefficients',`κ₂ = 1/2, κ₄ = ${tube||m.shocks==='alone'?'1/50':'1/32'}`]:['Reconstruction',rule.label+values],['Time steps',`${step.label}, Courant number ${courant}`],...m.aim?[['End of a run',`Mass error below ${Object.entries(stopRules).find(([key])=>Number(key)===m.aim)[1].words}`]]:[]];
}
// the same in one line
export const schemeText=problem=>methodFacts(problem).map(([name,words])=>name==='Its coefficients'?'':words).filter(Boolean).join(' · ');
