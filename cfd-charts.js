// What the CFD view shows beside its picture: curves, tables and facts about the run, with the analytical values where there
// are any. Plain data in SI units, without the page.
import {isentropic} from './physics.js';
import {cfdQuantities,inMs,spread} from './cfd-view.js?v=20261231-method';
import {comparison,forcesOn,sectionProfile,wallProfile} from './cfd-results.js?v=20261231-method';
import {tubeComparison,tubeExact,tubeField,tubeFronts} from './cfd-tube.js?v=20261231-method';
import {surfaceOf} from './cfd-naca.js?v=20261231-method';
import {countsOf} from './cfd-mesh.js?v=20261231-method';
import {methodFacts} from './cfd-settings.js?v=20261231-method';

const colours=['#0f5ba8','#c2410c','#2f7d5b','#7b4fa3'],exactLook={color:'#111820',dash:'7 4',width:1.5};
const short={mach:'M',pressure:'p',temperature:'T',density:'ρ',speed:'u',total:'p₀'},axis=key=>{const [,unit]=cfdQuantities[key];return unit?`${short[key]} (${unit})`:short[key];};
const along=({length})=>length==='m'?'x (m)':`x/${length}`;
// a long list with about `most` entries left; the first and the last one stay
const thin=(list,most=700)=>{const step=Math.ceil(list.length/most);return step<2?list:list.filter((_,i)=>i%step===0||i===list.length-1);};

function wallChart(problem,field){
 const many=problem.walls.length>1,name=(w,what)=>many?`${w.title} · ${what}`:what==='CFD'?what:'Analytical';
 return {title:problem.walls.every(w=>w.title==='Axis')?'Pressure on the axis':'Wall pressure',xlabel:along(problem),ylabel:axis('pressure'),series:problem.walls.flatMap((w,i)=>[
  {name:name(w,'CFD'),points:wallProfile(field,problem,w.line).map(([x,p])=>[x,p/1000]),color:colours[i%4]},
  ...w.exact?[{name:name(w,'analytical'),points:w.exact.map(([x,p])=>[x,p/1000]),...exactLook,...many&&i&&{dash:'2 3'}}]:[]])};
}
function sectionChart(problem,field,key){
 const [label,,name,by]=cfdQuantities[key],of=([x,s])=>[x,s[name]/by],exact=problem.section.exact,whole=field.mesh.sections;
 return {title:label+(whole?' along the duct':', mean over the section'),xlabel:along(problem),ylabel:axis(key),zeroBaseline:false,series:[{name:'CFD',points:sectionProfile(field,problem).map(of),color:colours[0]},...exact.length?[{name:'Analytical',points:exact.map(of),...exactLook}]:[]]};
}
// a uniform start has no mass error yet, so the curve begins where there is one
const progress=history=>{const list=thin(history.slice(Math.max(0,history.findIndex(([,e])=>e>1e-9)))),unit=list.at(-1)[0]>9999?1000:1;return {title:'Convergence',xlabel:unit>1?'Solver step / 1000':'Solver step',ylabel:'log₁₀ (mass error)',zeroBaseline:false,series:[{name:'Mass error',points:list.map(([n,e])=>[n/unit,Math.log10(Math.max(e,1e-12))]),color:colours[0]}]};};
const atSpeed=(problem,M)=>({...problem,ref:{...problem.ref,M}});

// Curves of a steady result {field,history,search}: [{place,data,note}]
// has a finished run found no steady flow? Its last steps still change the result, or the cells do not keep their mass
export const restless=({settled,stopped,drift,error})=>!settled&&!stopped&&!(drift<=1e-3&&error<=.3);
export function steadyCharts(problem,{field,history,search,done,stopped,settled,drift},key){
 const out=[];
 if(problem.search&&search){
  const {points,least}=surfaceOf(field,problem.gamma,search.mach),side=upper=>points.filter(p=>p.upper===upper).sort((a,b)=>a.x-b.x).map(p=>[Math.max(0,p.x),p.cp]),runs=[...search.runs,...done?[]:[[search.mach,search.highest]]].sort((a,b)=>a[0]-b[0]);
  const sonic=2/(problem.gamma*search.mach**2)*(isentropic(search.mach,problem.gamma).p0p/isentropic(1,problem.gamma).p0p-1);
  out.push({place:'first',data:{title:'Pressure on the surface',xlabel:'x/c',ylabel:'Pressure coefficient Cp',zeroBaseline:false,invertYAxis:true,series:[{name:'Upper side',points:side(true),color:colours[0]},{name:'Lower side',points:side(false),color:colours[1]},{name:'Cp of the speed of sound',points:[[0,sonic],[1,sonic]],...exactLook}]}});
  if(runs.length>1)out.push({place:'second',data:{title:'Search for the critical Mach number',xlabel:'Mach number of the stream M∞',ylabel:'Highest local Mach number',zeroBaseline:false,series:[{name:'CFD runs',points:runs,color:colours[0],vertexRadius:3.5},{name:'Speed of sound',points:[[runs[0][0],1],[runs.at(-1)[0],1]],...exactLook}]},note:'Every point is a run of its own. The critical Mach number is where the curve reaches 1.'});
 }else if(done&&problem.section)out.push({place:'first',data:sectionChart(problem,field,key)});
 else if(done&&problem.walls?.length)out.push({place:'first',data:wallChart(problem,field)});
 if(history.length)out.push({place:'progress',data:progress(history),note:'Sum of the mass imbalances of all cells over the mass flow. A jump is a change to the next finer mesh'+(problem.search?' or to another speed of the stream.':'.')+(done&&drift!==undefined&&restless({settled,stopped,drift,error:history.at(-1)[1]})?' The run has not come to rest: a smaller Courant number, another scheme or more steps can help.':'')});
 return out;
}

// the place of the highest speed on a NACA section
export function searchDots(problem,{field,search}){const {least:{x,y},highest}=surfaceOf(field,problem.gamma,search.mach);return [{at:[x,y],text:`Highest M = ${highest.toFixed(3)}`}];}

// the table of a steady result: groups of rows {label,unit,cfd,exact}
export function steadyTable(problem,field,search){
 if(!search)return comparison(problem,field);
 const {mach:M,highest,cp,x}=search,forces=forcesOn(field,atSpeed({...problem,forces:{lines:[0],to:Infinity,area:1,angle:problem.search.alpha,moment:.25}},M));
 return [{title:'Critical Mach number',rows:problem.critical.length?problem.critical.map(({method,mach})=>({label:method,unit:'',cfd:M,exact:mach})):[{label:problem.title,unit:'',cfd:M}]},
  {title:'At this Mach number',rows:[{label:'Highest local Mach number',unit:'',cfd:highest,exact:1},{label:'Lowest pressure coefficient',unit:'',cfd:cp},{label:'Its place',unit:'x/c',cfd:x},{label:'Lift coefficient',unit:'',cfd:forces.CL},{label:'Drag coefficient, 0 without shocks',unit:'',cfd:forces.CD,exact:0}]}];
}

// ---- waves in a tube: `frames` so far, `index` the one that is shown
export function tubeRange(problem,frames,counts,key){ // one range of colours for the whole run
 const [,,name,by]=cfdQuantities[key];let low=Infinity,high=-Infinity;for(const frame of frames){const [a,b]=ends(tubeField(problem,frame,counts,name));low=Math.min(low,a);high=Math.max(high,b);}
 return spread([low/by,high/by]);
}
const known=new WeakMap(),ends=list=>{let e=known.get(list);if(!e){let a=Infinity,b=-Infinity;for(const v of list){if(v<a)a=v;if(v>b)b=v;}known.set(list,e=[a,b]);}return e;};
// `end` is the last time of the map
export function tubeCharts(problem,frames,counts,index,key,[min,max],end=problem.end){
 const [label,,name,by]=cfdQuantities[key],{tube:{zones},exact}=problem,x0=zones[0].from,x1=zones.at(-1).to,frame=frames[index],t=frame.time,field=tubeField(problem,frame,counts,name),fronts=tubeFronts(problem);
 const cells=thin(Array.from(field,(v,i)=>[(frame.x[i]+frame.x[i+1])/2,v/by]),900),of=s=>name==='p0'?s.p*(1+(s.gamma-1)/2*s.M*s.M)**(s.gamma/(s.gamma-1)):s[name],time=`t = ${inMs(t)}`,left=frame.x[0],line=[];
 if(exact&&t<=exact.until&&t>0){ // both sides of every wave, and points between them
  const e=1e-7*(x1-x0),marks=fronts.filter(w=>t>w.from[1]&&t<=w.to[1]).map(w=>w.from[0]+(w.to[0]-w.from[0])*(t-w.from[1])/(w.to[1]-w.from[1])).filter(x=>x>left+e&&x<x1-e);
  for(const x of [...Array.from({length:401},(_,i)=>left+(x1-left)*i/400),...marks.flatMap(x=>[x-e,x+e])].sort((a,b)=>a-b)){const s=tubeExact(problem,x,t);if(s)line.push([x,of(s)/by]);}
 }
 const flat=v=>(v/by-min)/(max-min),width=240,moves=frames.some(f=>Math.abs(f.x[0]-x0)>1e-9*(x1-x0));
 const rows=frames.map(f=>{const v=tubeField(problem,f,counts,name),a=f.x[0],row=new Float64Array(width);let i=0;for(let k=0;k<width;k++){const x=a+(x1-a)*(k+.5)/width;while(i<v.length-1&&f.x[i+1]<x)i++;row[k]=flat(v[i]);}return row;});
 return [{place:'first',data:{title:`${label} in the tube at ${time}`,xlabel:'x (m)',ylabel:axis(key),zeroBaseline:false,xRange:[x0,x1],yRange:min===max?undefined:[min-.04*(max-min),max+.06*(max-min)],series:[{name:'CFD',points:cells,color:colours[0]},...line.length?[{name:'Analytical',points:line,...exactLook}]:[]]},note:line.length||!exact?'':'The analytical waves have met by this time. From here on only the CFD solution goes on.'},
  ...frames.length>1?[{place:'second',field:{label,unit:cfdQuantities[key][1],min,max},data:{title:`${label} in the x–t plane`,xlabel:'x (m)',ylabel:'t (ms)',xRange:[x0,x1],yRange:[0,1000*end],timeCursorFraction:t/end,
   heatmap:{left:x0,right:x1,end:1000*frames.at(-1).time,rows,...moves&&{leftFractions:frames.map(f=>(f.x[0]-x0)/(x1-x0))}},
   series:fronts.length?fronts.filter(w=>w.from[1]<end).map((w,i)=>({name:'Analytical waves',points:[w.from,w.to[1]>end?[w.from[0]+(w.to[0]-w.from[0])*(end-w.from[1])/(w.to[1]-w.from[1]),end]:w.to].map(([x,t])=>[x,1000*t]),color:'#ffffff',legendColor:'#6b7a88',dash:w.kind==='slip'?'2 4':'7 4',width:1.6,hideLegend:i>0})):[{name:'',points:[[x0,0],[x1,1000*end]],color:'none',hideLegend:true}]},note:'Colours: CFD. The line shows the time of the picture; press on the map to choose another time.'}]:[]];
}
export const tubeTable=tubeComparison;
// how far a value lies from the analytical one: in percent, angles in degrees
export function differenceOf({cfd,exact,unit}){
 const angle=unit==='°',off=angle?cfd-exact:100*(cfd/exact-1),size=Math.abs(off);
 return Number.isFinite(off)?`${size<.005?'0.00':(off>0?'+':'−')+size.toFixed(size<10?2:1)}${angle?'°':' %'}`:'—';
}

// ---- facts about the run: [name, text]
const count=n=>String(n).replace(/\B(?=(\d{3})+$)/g,' ');
export function factsOf(problem,{cells,level},result){
 const sections=problem.mesh?.sections,{along,across}=problem.unsteady?{}:countsOf(problem.mesh,level),sum=list=>list.reduce((a,b)=>a+b,0),shape=along&&!sections&&sum(along)*sum(across)===cells?` (${count(sum(along))} × ${count(sum(across))})`:'',still=problem.unsteady&&problem.tube.zones[0].layers;
 const flow=problem.unsteady?'Unsteady Euler in one direction':`Steady Euler${problem.mesh.axisymmetric?', axisymmetric':sections?', mean values of the sections':', plane'}`,out=[['Equations',`${flow}, ideal gas${problem.source?', with friction and heat as sources':', no viscosity'}`],...methodFacts(problem),['Mesh',`${count(cells)} cells${shape}${still?', fixed':problem.unsteady?', moving':problem.mesh.free?', follows the edge of the jet':''}`]];
 if(problem.unsteady&&result?.steps)out.push(['Time steps',count(result.steps)],['Mass, end / start',result.checks.mass.toFixed(6)],['Energy, end / start',result.checks.energy.toFixed(6)]);
 else if(result?.search)out.push(['Runs',String(result.search.runs.length)]);
 else if(result?.balance)out.push(['Mass in / mass out',(result.balance.in/result.balance.out).toFixed(5)]);
 return out;
}
