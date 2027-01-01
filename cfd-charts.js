// What the CFD view shows beside its picture: curves, tables and facts about the run, with the analytical values where there
// are any. Plain data in SI units, without the page.
import {isentropic} from './physics.js';
import {cfdQuantities,inMs,spread} from './cfd-view.js?v=20261231-measures';
import {cellsOnAxis,comparison,exitProfile,forcesOn,jumpOf,physical,sectionProfile,shockIn,shocksIn,wallProfile} from './cfd-results.js?v=20261231-measures';
import {alongLine,distance,solutionAlong} from './cfd-line.js?v=20261231-measures';
import {tubeComparison,tubeExact,tubeField,tubeFronts} from './cfd-tube.js?v=20261231-measures';
import {surfaceOf} from './cfd-naca.js?v=20261231-measures';
import {countsOf} from './cfd-mesh.js?v=20261231-compare';
import {frameAt} from './cfd-runs.js?v=20261231-measures';
import {methodFacts} from './cfd-settings.js?v=20261231-measures';

const colours=['#0f5ba8','#c2410c','#2f7d5b','#7b4fa3'],exactLook={color:'#111820',dash:'7 4',width:1.5};
const short={mach:'M',pressure:'p',temperature:'T',density:'ρ',speed:'u',total:'p₀'},axis=key=>{const [,unit]=cfdQuantities[key];return unit?`${short[key]} (${unit})`:short[key];};
const along=({length})=>length==='m'?'x (m)':`x/${length}`;
// a long list with about `most` entries left; the first and the last one stay
const thin=(list,most=700)=>{const step=Math.ceil(list.length/most);return step<2?list:list.filter((_,i)=>i%step===0||i===list.length-1);};

// The charts hold the curves of one run or of several ones. `lines` are these runs: {field, history… of the result, problem (the
// case with its mesh), color, name}. A run without a name is alone; its curve is called CFD.
const alone=lines=>lines.length===1&&lines[0].name===undefined,look=(l,name='CFD')=>({name:l.name??name,color:l.color??colours[0]});
// The cases whose analytical curves belong in a chart: only one, or every version of it that has a run here.
const casesOf=(problem,lines)=>problem.versions?[...new Map(lines.map(l=>l.problem??problem).map(p=>[p.version,p])).values()]:[problem];
// one run shows all walls, several runs show the same one
function wallChart(problem,lines,chosen){
 if(problem.coefficient)return surfaceChart(problem,lines,chosen);
 const {walls}=problem,many=walls.length>1,one=alone(lines),title=walls.every(w=>w.title==='Axis')?'Pressure on the axis':'Wall pressure',name=(w,what)=>many?`${w.title} · ${what}`:what==='CFD'?what:'Analytical';
 const inKPa=list=>list.map(([x,p])=>[x,p/1000]),curve=(l,w)=>inKPa(wallProfile(l.field,l.problem??problem,w.line)),wall=walls[chosen]??walls[0],exact=casesOf(problem,lines).map(p=>p.walls[walls.indexOf(wall)].exact).filter(Boolean);
 return {title:one||!many?title:`${title} · ${wall.title}`,xlabel:along(problem),ylabel:axis('pressure'),series:one?walls.flatMap((w,i)=>[
  {name:name(w,'CFD'),points:curve(lines[0],w),color:colours[i%4]},
  ...w.exact?[{name:name(w,'analytical'),points:inKPa(w.exact),...exactLook,...many&&i&&{dash:'2 3'}}]:[]]):[...lines.map(l=>({...look(l),points:curve(l,wall)})),...exact.map((list,i)=>({name:'Analytical',points:inKPa(list),...exactLook,...i&&{hideLegend:true}}))]};
}
// On an airfoil the pressure coefficient of both surfaces stands over the chord, with the corners of each one at the edge of the
// chart: those of the upper surface at the top, where its low pressures are. Of several runs a surface can be chosen.
function surfaceChart(problem,lines,chosen){
 const {walls,corners,coefficient:{p:free,q}}=problem,one=alone(lines),only=one?undefined:walls[chosen],of=list=>list.map(([x,p])=>[x,(p-free)/q]),sides=only?[only]:walls,low=w=>w===walls[1]&&!only;
 const curve=(l,w)=>of(wallProfile(l.field,l.problem??problem,w.line)),exact=w=>({points:of(w.exact),...exactLook,...low(w)&&{dash:'2 3'}});
 return {title:'Pressure coefficient, '+(only?only.title.toLowerCase():'both surfaces'),xlabel:'x/c',ylabel:'Pressure coefficient Cp',zeroBaseline:false,invertYAxis:true,verticals:corners.filter(c=>!only||only.title.startsWith(c.side)).map(({x,side})=>({x,edge:side==='Upper'?'top':'bottom'})),
  series:one?sides.flatMap((w,i)=>[{name:`${w.title} · CFD`,points:curve(lines[0],w),color:colours[i]},...w.exact?[{name:`${w.title} · analytical`,...exact(w)}]:[]])
   :[...lines.flatMap(l=>sides.map(w=>({...look(l),points:curve(l,w),...low(w)&&{width:1.3,hideLegend:true}}))),...sides.flatMap(w=>w.exact?[{name:only?'Analytical':`Analytical, ${w.title.toLowerCase()}`,...exact(w)}]:[])]};
}
const cornerNote='Triangles at the edges of the chart: the corners of the upper surface at the top, those of the lower one at the bottom.';
function sectionChart(problem,lines,key){
 const [label,,name,by]=cfdQuantities[key],of=([x,s])=>[x,s[name]/by],exact=casesOf(problem,lines).map(p=>p.section.exact).filter(list=>list.length),whole=lines[0].field.mesh.sections;
 return {title:label+(whole?' along the duct':', mean over the section'),xlabel:along(problem),ylabel:axis(key),zeroBaseline:false,...problem.joint!==undefined&&{verticals:[{x:problem.joint,label:'Junction'}]},series:[...lines.map(l=>({...look(l),points:sectionProfile(l.field,l.problem??problem).map(of)})),...exact.map((list,i)=>({name:'Analytical',points:list.map(of),...exactLook,...i&&{hideLegend:true}}))]};
}
// the ends of an axis with four equal steps between round numbers that holds all these values
export function roundAxis(values){
 const [a,b]=ends(values),ten=10**Math.floor(Math.log10((b-a)/4||1));
 for(const k of [1,2,2.5,5,10,20]){const step=k*ten,low=Math.floor(a/step+1e-9)*step;if(low+4*step>=b-1e-9*step)return [low,low+4*step].map(v=>+v.toPrecision(9));}
}
// The Mach number and the direction of the flow in the exit of a designed nozzle
function exitCharts(problem,lines){
 const profiles=lines.map(l=>exitProfile(l.field,l.problem??problem)),{M}=problem.exitSection,chart=(title,ylabel,key,exact)=>({title,xlabel:'Place in the exit: 0 = centreline, 1 = wall',ylabel,zeroBaseline:false,xRange:[0,1],yRange:roundAxis([exact,...profiles.flat().map(q=>q[key])]),series:[...lines.map((l,i)=>({...look(l),points:profiles[i].map(q=>[q.at,q[key]])})),{name:'Design',points:[[0,exact],[1,exact]],...exactLook}]});
 return [chart('Mach number in the exit','M','M',M),chart('Flow angle to the axis in the exit','θ (°)','angle',0)];
}
// a uniform start has no mass error yet, so the curve begins where there is one
const progress=lines=>{const lists=lines.map(({history})=>thin(history.slice(Math.max(0,history.findIndex(([,e])=>e>1e-9))))),unit=Math.max(...lists.map(l=>l.at(-1)[0]))>9999?1000:1;return {title:'Convergence',xlabel:unit>1?'Solver step / 1000':'Solver step',ylabel:'log₁₀ (mass error)',zeroBaseline:false,series:lines.map((l,i)=>({...look(l,'Mass error'),points:lists[i].map(([n,e])=>[n/unit,Math.log10(Math.max(e,1e-12))])}))};};

// ---- a part of a chart, enlarged
const known=new WeakMap(),ends=list=>{let e=known.get(list);if(!e){let a=Infinity,b=-Infinity;for(const v of list){if(v<a)a=v;if(v>b)b=v;}known.set(list,e=[a,b]);}return e;};
// a curve between two places, with a point at both of them
function part(points,a,b){
 const out=[];points.forEach(([x,y],i)=>{const [u,v]=points[i-1]??[x,y];for(const e of [a,b])if(u<e&&x>e)out.push([e,v+(y-v)*(e-u)/(x-u)]);if(x>=a&&x<=b)out.push([x,y]);});return out;
}
// of the curves with the same name the first one stands in the legend
const named=series=>series.map((s,i)=>({...s,hideLegend:series.findIndex(q=>q.name===s.name)<i}));
// the chart from a to b; few cells are points on the curves
function closer(data,a,b){
 const cut=named(data.series.map(s=>({...s,points:part(s.points,a,b)})).filter(s=>s.points.length>1)),[low,high]=ends(cut.flatMap(s=>s.points.map(p=>p[1]))),room=.08*(high-low||.1*Math.abs(high)||1);
 const cells=data.series.filter(s=>!s.dash).map(({name,color,points})=>({name,color,points:points.filter(([x])=>x>=a&&x<=b),width:0,vertexRadius:2,hideLegend:true})).filter(s=>s.points.length&&s.points.length<70);
 return {...data,xRange:[a,b],yRange:[low-room,high+room],zeroBaseline:false,series:[...cut.filter(s=>!s.dash),...cells,...cut.filter(s=>s.dash)]};
}
const everyCell='Every point is a cell of the mesh.';
// Where the jumps of all runs stand and how wide they are: {unit, groups:[{title, exact:{place,width}, rows:[{name,color,place,
// width,cells,from,to}]}]}. In the enlarged chart the ends of a width are marked on the curve of its run.
const placed=(l,jump)=>({name:l.name??'CFD',color:l.color??colours[0],...jump});
const marksOf=(series,rows,range)=>rows.flatMap(({name,color,from,to},i)=>[from,to].flatMap((x,k)=>{
 const {points}=series.filter(s=>!s.dash&&s.name===name)[0]??{points:[]},j=points.findIndex(p=>p[0]>=x);if(!(x>=range[0]&&x<=range[1])||j<1)return [];
 const [a,b]=[points[j-1],points[j]];return [{x,y:a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]||1),color,title:`${k?90:10} % of the jump`}];}));
const markNote=what=>` The filled points are at 10 and 90 % of the ${what} jump.`;
function shockWidths(problem,lines){
 const list=shocksIn(problem),profiles=list.length?lines.map(l=>sectionProfile(l.field,l.problem??problem)):[],groups=list.map((shock,i)=>({x:shock.x,title:`Normal shock${list.length>1?` ${i+1}`:''}, from the mean pressure of the sections`,...!problem.centred&&{exact:{place:shock.x,width:0}},rows:lines.map((l,k)=>({...placed(l,shockIn(profiles[k],shock)),axis:cellsOnAxis(l.field,l.problem??problem,shock)}))}));
 return groups.length?{unit:problem.length==='m'?'m':`x/${problem.length}`,groups}:undefined;
}
// The same for a steady flow: around the places where the analytical values jump, or the `most` highest jumps. They are named
// by their places on the wall; on a line that moves (`letter` s) by their numbers, so that the chart follows them.
function around(problem,data,near,letter='x',most=Infinity){
 const lines=data.series.filter(s=>s.dash),all=data.series.flatMap(s=>s.points),[x0,x1]=ends(all.map(p=>p[0])),size=x1-x0,places=[];
 for(const {points} of lines){const [low,high]=ends(points.map(p=>p[1]));points.forEach(([x,y],i)=>{const [u,v]=points[i-1]??[x,y];if(x-u<=1e-6*size&&Math.abs(y-v)>.03*(high-low)&&x>x0+1e-6*size&&x<x1-1e-6*size)places.push([x,Math.abs(y-v)]);});}
 const list=places.sort((a,b)=>b[1]-a[1]).slice(0,most).map(p=>p[0]).sort((a,b)=>a-b).filter((x,i,all)=>!i||x-all[i-1]>.01*size),ids=list.map((x,i)=>letter==='s'?String(i):x.toFixed(6)),at=list[ids.indexOf(near)];if(!list.length)return {data};
 const curves=data.series.filter(s=>!s.dash),cells=Math.min(...curves.map(({name})=>curves.reduce((sum,s)=>s.name===name?sum+s.points.length:sum,0))),half=Math.max(.05*size,8*size/cells),unit=problem.length==='m',text=x=>unit?`${letter} = ${tidy(x)} m`:`${letter}/${problem.length} = ${tidy(x)}`;
 return {data:at===undefined?data:closer(data,Math.max(x0,at-half),Math.min(x1,at+half)),note:at===undefined?'':everyCell,pick:{id:'near',label:'Part of the chart',options:[['','Whole length'],...list.map((x,i)=>[ids[i],`Around ${text(x)}, enlarged`])],value:at===undefined?'':near}};
}
const tidy=x=>String(Number(x.toPrecision(3))).replace('-','−');
const atSpeed=(problem,M)=>({...problem,ref:{...problem.ref,M}});

// has a finished run found no steady flow? Its last steps still change the result, or the cells do not keep their mass
export const restless=({settled,stopped,drift,error})=>!settled&&!stopped&&!(drift<=1e-3&&error<=.3);
// The curves of steady results: [{place, data, note, picks}]. `current` marks the run that the picture shows, `wall` is the
// number of the wall for the pressure of several runs, `near` the part that is enlarged; `picks` are choices that belong to
// the chart: {id, label, options, value}.
export function steadyCharts(problem,lines,key,{wall='',near=''}={}){
 const out=[],one=alone(lines),sought=problem.search?lines.filter(l=>l.search):[],ended=lines.filter(l=>l.done),running=lines.filter(l=>l.history.length),current=lines.find(l=>l.current)??lines[0];
 if(sought.length){
  const {mach}=(current.search?current:sought[0]).search,sonic=2/(problem.gamma*mach**2)*(isentropic(mach,problem.gamma).p0p/isentropic(1,problem.gamma).p0p-1);
  const sides=l=>{const {points}=surfaceOf(l.field,problem.gamma,l.search.mach),side=upper=>points.filter(p=>p.upper===upper).sort((a,b)=>a.x-b.x).map(p=>[Math.max(0,p.x),p.cp]);return one?[{name:'Upper side',points:side(true),color:colours[0]},{name:'Lower side',points:side(false),color:colours[1]}]:[{...look(l),points:side(true)},{...look(l),points:side(false),hideLegend:true}];};
  // the curve joins the runs on one mesh; as soon as there are some on the final mesh, those before are small points beside it
  const tries=sought.flatMap(l=>{
   const all=[...l.search.runs,...l.done?[]:[[l.search.mach,l.search.highest,l.search.final]]].sort((a,b)=>a[0]-b[0]),on=final=>all.filter(p=>!p[2]!==final).map(([M,highest])=>[M,highest]),[final,start]=[on(true),on(false)],main={...look(l,'CFD runs'),vertexRadius:3.5};
   return all.length<2?[]:final.length?[{...main,points:final},...start.length?[{...main,name:`${main.name}, start mesh`,points:start,width:0,vertexRadius:2,hideLegend:true}]:[]]:[{...main,points:start}];
  }),speeds=tries.flatMap(s=>s.points.map(p=>p[0]));
  out.push({place:'first',data:{title:'Pressure on the surface',xlabel:'x/c',ylabel:'Pressure coefficient Cp',zeroBaseline:false,invertYAxis:true,series:[...sought.flatMap(sides),{name:'Cp of the speed of sound',points:[[0,sonic],[1,sonic]],...exactLook}]},note:one?'':'The upper and the lower side of a run have the same colour.'});
  if(tries.length)out.push({place:'second',data:{title:'Search for the critical Mach number',xlabel:'Mach number of the stream M∞',ylabel:'Highest local Mach number',zeroBaseline:false,series:[...tries,{name:'Speed of sound',points:[[Math.min(...speeds),1],[Math.max(...speeds),1]],...exactLook}]},note:`Every point is a run of its own${tries.some(s=>s.width===0)?', the small ones are runs on the start mesh':''}. The critical Mach number is where the highest local Mach number is 1.`});
 }else if(ended.length&&(problem.section||problem.walls?.length)){
  const {data,note,pick}=around(problem,problem.section?sectionChart(problem,ended,key):wallChart(problem,ended,wall),near),surfaces=!!problem.coefficient,choice=!one&&!problem.section&&problem.walls.length>1&&{id:'wall',label:surfaces?'Surface':'Wall',options:[...surfaces?[['','Both surfaces']]:[],...problem.walls.map((w,i)=>[String(i),w.title])],value:problem.walls[wall]?String(wall):surfaces?'':'0'};
  const [mach,turn]=problem.exitSection?exitCharts(problem,ended):[];if(mach)out.push({place:'first',data:mach,note:`Values of the last cells before the exit. The height of the wall ${one?'there is':'of each design is'} 1 on this scale.`},{place:'second',data:turn});
  const waves=problem.section&&shockWidths(problem,ended),seen=pick?.value&&waves?.groups.find(g=>g.x>data.xRange[0]&&g.x<data.xRange[1]);if(seen)data.markers=marksOf(data.series,seen.rows,data.xRange);
  const stuck=problem.versions&&casesOf(problem,ended).filter(p=>p.choked).map(p=>p.versions.list.find(v=>v.value===p.version).name);
  out.push({place:mach?'third':'first',data,note:[(note??'')+(seen?markNote('pressure'):''),waves?.groups.some(g=>g.rows.some(r=>r.axis))&&'A bent shock looks wider in the mean of the sections than on the axis.',surfaces&&problem.corners.length&&cornerNote,surfaces&&!one&&!problem.walls[wall]&&'The thinner line of a run is its lower surface.',stuck?.length&&`${stuck.join(', ')}: the duct is choked. ${problem.ref.M<1?'Its inlet Mach number is lower than the given one, and there':'There'} is no analytical curve.`].filter(Boolean).join(' '),picks:[choice,pick].filter(Boolean),...waves&&{waves}});
 }
 if(running.length)out.push({place:'progress',data:progress(running),note:'Sum of the mass imbalances of all cells over the mass flow. A jump is a change to the next finer mesh'+(problem.search?' or to another speed of the stream.':'.')+(current.done&&current.drift!==undefined&&restless({...current,error:current.history.at(-1)[1]})?` The run${one?'':' in the picture'} has not come to rest: a smaller Courant number, another scheme or more steps can help.`:'')});
 return out;
}

// The values along a line through the field, drawn from `a` to `b`, for every finished run: {place, data, note, picks}. The
// curves carry their mean distance from the analytical solution as `far`, in percent of its range.
export function cutChart(problem,lines,key,[a,b],near=''){
 const [label,,name,by]=cfdQuantities[key],size=Math.hypot(b[0]-a[0],b[1]-a[1]),knownOf=new Map(casesOf(problem,lines.filter(l=>l.done)).map(p=>[p.version,solutionAlong(p,name,a,b)])),known=knownOf.get(problem.version)??[...knownOf.values()][0]??solutionAlong(problem,name,a,b),[least,most]=known.range??[0,0],span=most-least,inUnit=([s,v])=>[s,v/by];let share=1;
 const curves=lines.filter(l=>l.done).flatMap(l=>{
  const own=l.problem??problem,{mesh,r,u,v,p}=l.field,pieces=alongLine(mesh,c=>physical([r[c],u[c],v[c],p[c]],own)[name],a,b,own.double),off=distance(pieces,(knownOf.get(own.version)??known).pieces),far=100*off.mean/span;if(pieces.length)share=Math.min(share,off.share);
  return pieces.map(points=>({...look(l),points:points.map(inUnit),...span>.01*Math.abs(most)&&Number.isFinite(far)&&{far:percent(far)}}));
 });
 if(!curves.length)return {place:'line',note:'There is no gas on this line.'};
 const {data,note,pick}=around(problem,{title:`${label} along the line A–B`,xlabel:`Distance from A, ${problem.length==='m'?'s (m)':`s/${problem.length}`}`,ylabel:axis(key),zeroBaseline:false,xRange:[0,size],series:named([...curves,...(knownOf.size?[...knownOf.values()]:[known]).flatMap(k=>k.pieces.map(points=>({name:'Analytical',points:points.map(inUnit),...exactLook})))])},near,'s',8);
 return {place:'line',data,picks:pick?[{...pick,id:'cut'}]:[],note:[note,curves.some(s=>s.far)&&'In percent: mean distance from the analytical solution along the line, over the range of its values.',
  !known.pieces.length?'The analytical solution gives no values on this line.':problem.section?'The analytical solution is one-dimensional: at every place it gives the mean value of the section.':share<.97&&'The analytical solution is known only on a part of this line.'].filter(Boolean).join(' ')};
}

// the place of the highest speed on a NACA section
export function searchDots(problem,{field,search}){const {least:{x,y},highest}=surfaceOf(field,problem.gamma,search.mach);return [{at:[x,y],text:`Highest M = ${highest.toFixed(3)}`}];}

// the table of a steady result: groups of rows {label,unit,cfd,exact}
export function steadyTable(problem,field,search){
 if(!search)return comparison(problem,field);
 const {first}=problem,surface=side=>({upper:'Upper surface',lower:'Lower surface',both:'Both surfaces'})[side],{mach:M,highest,cp,x}=search,forces=forcesOn(field,atSpeed({...problem,forces:{lines:[0],to:Infinity,area:1,angle:problem.search.alpha,moment:.25}},M));
 return [{title:'Critical Mach number',rows:problem.critical.length?problem.critical.map(({method,mach},i)=>({id:`critical.${i}`,label:method,unit:'',cfd:M,exact:mach})):[{id:'critical.0',label:problem.title,unit:'',cfd:M}]},
  {title:'At this Mach number',rows:[{id:'first',label:'Surface that becomes sonic first',unit:'',words:surface(surfaceOf(field,problem.gamma,M).first),...first&&{wordsExact:surface(first)}},{label:'Highest local Mach number',unit:'',cfd:highest,exact:1},{label:'Lowest pressure coefficient',unit:'',cfd:cp},{label:'Its place',unit:'x/c',cfd:x},{label:'Lift coefficient',unit:'',cfd:forces.CL},{label:'Drag coefficient, 0 without shocks',unit:'',cfd:forces.CD,exact:0}]}];
}

// ---- waves in a tube: `frames` so far, `index` the one that is shown
export function tubeRange(problem,frames,counts,key){ // one range of colours for the whole run
 const [,,name,by]=cfdQuantities[key];let low=Infinity,high=-Infinity;for(const frame of frames){const [a,b]=ends(tubeField(problem,frame,counts,name));low=Math.min(low,a);high=Math.max(high,b);}
 return spread([low/by,high/by]);
}
// The waves that can be looked at closely: [{id, label, at (time → the places of its two ends, or null)}]
export function tubeWaves({exact,tube:{zones}}){
 if(!exact||exact.sound)return [];
 const x0=zones[0].from,x1=zones.at(-1).to,list=exact.events.flatMap((e,i)=>e.fronts.map((w,j)=>({id:`${i}.${j}`,kind:w.kind,label:w.kind==='contact'?'Surface between the gases':w.kind==='fan'?'Expansion fan':e.t>0&&(e.x===x0||e.x===x1)?'Reflected shock':'Shock',
  at(t){const ends=(w.kind==='fan'?[w.head,w.tail]:[w.speed]).map(v=>e.x+v*(t-e.t)),[a,b]=[Math.min(...ends),Math.max(...ends)];return t>e.t&&t<=exact.until&&b>x0&&a<x1?[a,b]:null;}})));
 return list.map((w,i)=>{const same=list.filter(q=>q.label===w.label);return same.length>1?{...w,label:`${w.label} ${same.indexOf(w)+1}`}:w;});
}
// One of these waves at one time in a run. A shock and a fan are measured in the pressure, the surface between two gases in the
// density; the analytical wave is measured in the same way. If the mesh follows the surface, its width has no meaning.
export function waveJump(problem,{kind,at},t,frame,counts){
 const ends=at(t);if(!ends)return null;
 const name=kind==='contact'?'rho':'p',{tube:{zones}}=problem,size=zones.at(-1).to-zones[0].from,e=1e-6*size,[a,b]=ends,sides=[a-e,b+e].map(x=>tubeExact(problem,x,t)?.[name]);if(!sides.every(Number.isFinite)||Math.abs(sides[1]-sides[0])<.01*Math.max(...sides))return null;
 const exact=kind==='fan'?jumpOf(Array.from({length:801},(_,i)=>{const x=a-e+(b-a+2*e)*i/800;return [x,tubeExact(problem,x,t)[name]];}),sides):{place:a,width:0};if(!exact)return null;delete exact.cells; // the points of the exact curve are no cells
 if(kind==='contact'&&counts.length>1)return {exact,place:frame.x[counts[0]],followed:true};
 const {x}=frame,jump=jumpOf(Array.from(tubeField(problem,frame,counts,name),(v,i)=>[(x[i]+x[i+1])/2,v]),sides,exact.place);
 return {exact,...jump&&Math.abs(jump.place-exact.place)<.12*size?jump:{place:NaN,width:NaN,cells:NaN}};
}
const levelOf=(s,name)=>name==='p0'?s.p*(1+(s.gamma-1)/2*s.M*s.M)**(s.gamma/(s.gamma-1)):s[name]; // of an analytical state
// The curves at one time, and the map of the run in the picture. Each of the `lines` has its {problem, frames, counts}; one
// that has no state at this time is left out. `map` is {frames, counts, range, end (its last time)}, `near` the id of a wave: then
// the chart shows only the places around it.
export function tubeCharts(problem,lines,key,{time:t,map,near=''}={}){
 const [label,,name,by]=cfdQuantities[key],{tube:{zones},exact}=problem,x0=zones[0].from,x1=zones.at(-1).to,size=x1-x0,fronts=tubeFronts(problem),out=[],waves=tubeWaves(problem);
 const shown=lines.map(l=>({...l,frame:frameAt(l.frames,t)})).filter(l=>Math.abs(l.frame.time-t)<=1e-6*problem.end),wave=waves.find(w=>w.id===near),place=wave?.at(t);
 if(shown.length){
  const left=Math.min(...shown.map(l=>l.frame.x[0])),half=place&&Math.max(.04*size,.65*(place[1]-place[0]),7*size/Math.min(...shown.map(l=>l.frame.r.length))),middle=place&&(place[0]+place[1])/2,[a,b]=place?[Math.max(x0,middle-half),Math.min(x1,middle+half)]:[x0,x1],line=[];
  if(exact&&t<=exact.until&&t>0){ // both sides of every wave, and points between them
   const e=1e-7*size,from=Math.max(left,a),marks=fronts.filter(w=>t>w.from[1]&&t<=w.to[1]).map(w=>w.from[0]+(w.to[0]-w.from[0])*(t-w.from[1])/(w.to[1]-w.from[1])).filter(x=>x>from+e&&x<b-e);
   for(const x of [...Array.from({length:401},(_,i)=>from+(b-from)*i/400),...marks.flatMap(x=>[x-e,x+e])].sort((p,q)=>p-q)){const s=tubeExact(problem,x,t);if(s)line.push([x,levelOf(s,name)/by]);}
  }
  const curves=shown.map(l=>{const {x}=l.frame,all=Array.from(tubeField(l.problem??problem,l.frame,l.counts,name),(v,i)=>[(x[i]+x[i+1])/2,v/by]);return {...look(l),points:place?all:thin(all,900)};});
  const [low,high]=shown.map(l=>tubeRange(l.problem??problem,l.frames,l.counts,key)).reduce(([a,b],[c,d])=>[Math.min(a,c),Math.max(b,d)]),room=high-low||.01*Math.abs(high)||1;
  const data={title:`${label} in the tube at ${`t = ${inMs(t)}`}`,xlabel:'x (m)',ylabel:axis(key),zeroBaseline:false,xRange:[x0,x1],yRange:[low-.04*room,high+.06*room],series:[...curves,...line.length?[{name:'Analytical',points:line,...exactLook}]:[]]};
  const table=waves.filter(w=>!wave||!place||w===wave).flatMap(w=>{const rows=shown.map(l=>({l,jump:waveJump(l.problem??problem,w,t,l.frame,l.counts)})).filter(r=>r.jump);return rows.length?[{id:w.id,title:`${w.label}, from the ${w.kind==='contact'?'density':'pressure'}`,exact:rows[0].jump.exact,rows:rows.map(({l,jump})=>placed(l,jump))}]:[];});
  const part=place?closer(data,a,b):data,marks=place?marksOf(part.series,table.flatMap(g=>g.rows).filter(r=>!r.followed),[a,b]):[];if(marks.length)part.markers=marks;
  out.push({place:'first',data:part,...table.length&&{waves:{unit:'m',time:t,groups:table}},picks:waves.length?[{id:'near',label:'Part of the tube',options:[['','Whole tube'],...waves.map(w=>[w.id,`${w.label}, enlarged`])],value:wave?near:''}]:[],
   note:exact&&t>exact.until?'The analytical waves have met by this time. From here on only the CFD solution goes on.':wave&&!place?'This wave is not in the tube at this time.':place?everyCell+(marks.length?markNote(wave.kind==='contact'?'density':'pressure'):''):''});
 }
 if(!(map?.frames.length>1))return out;
 const own=lines.find(l=>l.current)?.name,{frames,counts,range:[min,max],end=problem.end}=map,flat=v=>(v/by-min)/(max-min),width=240,moves=frames.some(f=>Math.abs(f.x[0]-x0)>1e-9*size);
 const rows=frames.map(f=>{const v=tubeField(problem,f,counts,name),a=f.x[0],row=new Float64Array(width);let i=0;for(let k=0;k<width;k++){const x=a+(x1-a)*(k+.5)/width;while(i<v.length-1&&f.x[i+1]<x)i++;row[k]=flat(v[i]);}return row;});
 out.push({place:'second',field:{label,unit:cfdQuantities[key][1],min,max},data:{title:`${label} in the x–t plane`,xlabel:'x (m)',ylabel:'t (ms)',xRange:[x0,x1],yRange:[0,1000*end],timeCursorFraction:t/end,
  heatmap:{left:x0,right:x1,end:1000*frames.at(-1).time,rows,...moves&&{leftFractions:frames.map(f=>(f.x[0]-x0)/size)}},
  series:fronts.length?fronts.filter(w=>w.from[1]<end).map((w,i)=>({name:'Analytical waves',points:[w.from,w.to[1]>end?[w.from[0]+(w.to[0]-w.from[0])*(end-w.from[1])/(w.to[1]-w.from[1]),end]:w.to].map(([x,t])=>[x,1000*t]),color:'#ffffff',legendColor:'#6b7a88',dash:w.kind==='slip'?'2 4':'7 4',width:1.6,hideLegend:i>0})):[{name:'',points:[[x0,0],[x1,1000*end]],color:'none',hideLegend:true}]},note:`Colours: CFD${own?`, ${own}`:''}. The line shows the time of the picture; press on the map to choose another time.`});
 return out;
}
export const tubeTable=tubeComparison;
// A difference in percent. Where the analytical value is next to nothing, as in a near vacuum, only its order says something.
export const percent=far=>far>=1000?'> 1000 %':`${far<.005?'0.00':far.toFixed(far<10?2:1)} %`;
// how far a value lies from the analytical one: in percent, angles in degrees
export function differenceOf({cfd,exact,unit,of}){
 const angle=unit==='°',off=angle?cfd-exact:of?100*(cfd-exact)/of:100*(cfd/exact-1),size=Math.abs(off);
 return !Number.isFinite(off)?'—':!angle&&size>=1000?percent(size):`${size<.005?'0.00':(off>0?'+':'−')+size.toFixed(size<10?2:1)}${angle?'°':' %'}`;
}

// ---- one number for how far a run is from the analytical solution, in percent; NaN where there is none
// In a tube the mean distance of the curve from the analytical one at this time, over the range of the property: from the
// lowest to the highest value in all regions of the analytical solution, for a sound wave what it brings to one place. The
// analytical value of a cell is the mean of two places in it.
export function tubeDistance(problem,frame,counts,key){
 const {exact}=problem,t=frame.time;if(!exact||!(t>0)||t>exact.until)return NaN;
 const [,,name]=cfdQuantities[key],field=tubeField(problem,frame,counts,name),{x}=frame,at=(x,t)=>levelOf(tubeExact(problem,x,t),name);
 const [low,high]=ends(exact.sound?Array.from({length:200},(_,i)=>at(0,(i+1)/200*exact.until)):exact.events.flatMap(e=>e.sides).filter(Boolean).map(s=>levelOf(s,name)));
 let sum=0,all=0;field.forEach((v,i)=>{const h=x[i+1]-x[i];sum+=h*Math.abs(v-(at(x[i]+.25*h,t)+at(x[i]+.75*h,t))/2);all+=h;});
 return high-low>1e-9*Math.abs(high)?100*sum/all/(high-low):NaN;
}
// in steady flow the largest difference of a state in the table
const states=new Set(['M','p','T','rho','u','p0','T0']);
export function largestDifference(groups){
 const list=groups.flatMap(g=>g.rows).filter(r=>states.has(r.key)&&r.exact&&Number.isFinite(r.cfd)).map(r=>100*Math.abs(r.cfd/r.exact-1));return list.length?Math.max(...list):NaN;
}

// ---- facts about the run: [name, text]
const count=n=>String(n).replace(/\B(?=(\d{3})+$)/g,' ');
export function factsOf(problem,{cells,level},result){
 const sections=problem.mesh?.sections,{along,across}=problem.unsteady?{}:countsOf(problem.mesh,level),sum=list=>list.reduce((a,b)=>a+b,0),shape=along&&!sections&&sum(along)*sum(across)===cells?` (${count(sum(along))} × ${count(sum(across))})`:'',still=problem.unsteady&&problem.tube.zones[0].layers;
 const flow=problem.unsteady?'Unsteady Euler in one direction':`Steady Euler${problem.mesh.axisymmetric?', axisymmetric':sections?', mean values of the sections':', plane'}`,out=[...problem.versions?[[problem.versions.label,problem.versions.list.find(v=>v.value===problem.version).name]]:[],['Equations',`${flow}, ideal gas${problem.source?', with friction and heat as sources':', no viscosity'}`],...methodFacts(problem),['Mesh',`${count(cells)} cells${shape}${still?', fixed':problem.unsteady?', moving':problem.mesh.free?', follows the edge of the jet':''}`]];
 if(problem.unsteady&&result?.steps)out.push(['Time steps',count(result.steps)],['Mass, end / start',result.checks.mass.toFixed(6)],['Energy, end / start',result.checks.energy.toFixed(6)]);
 else if(result?.search)out.push(['Runs',String(result.search.runs.length)]);
 else if(result?.balance)out.push(['Mass in / mass out',(result.balance.in/result.balance.out).toFixed(5)]);
 return out;
}
