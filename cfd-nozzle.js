// CFD of the nozzle lab: the nozzle as an axisymmetric flow, and the jet behind it. A run with one cell per section
// comes first and gives the start of the axisymmetric one.
import {normalShock,obliqueShock,shockLimit,state,rad,deg} from './physics.js';
import {sectionMesh} from './cfd-duct.js?v=20261231-measures';
import {netOf,over,overWalls,solutionOf,waveAt} from './cfd-solution.js?v=20261231-measures';
import {clamp,growth,scaled,values} from './cfd-shapes.js?v=20261231-measures';

const throatAt=.28,widest=Math.tan(rad(15));
// the area law of the lab: area over the smallest one at x/L, in pieces that are smooth
function shapeOf(q,x){
 const A=q.exitAreaRatio;
 if(q.nozzleType==='cd')return [{from:0,to:throatAt,cells:26,area:s=>1+1.2*((throatAt-s)/throatAt)**2},{from:throatAt,to:1,cells:64,area:s=>1+(A-1)*((s-throatAt)/(1-throatAt))**2}];
 if(q.nozzleType==='converging')return [{from:0,to:1,cells:80,area:s=>1+(x.contractionRatio-1)*(1-s)**2}];
 return [{from:0,to:1,cells:80,area:s=>1+(A-1)*s*s}];
}
// Shocks from the lips that are too strong to cross on the axis
const disc=(e,g)=>e?.status==='shock'&&e.outlet&&(e.outlet.M<=1||shockLimit(e.outlet.M,g).theta<Math.abs(e.theta))?['The shocks from the lips are too strong to cross on the axis. A nearly normal shock, the Mach disc, stands there, and the gas behind it is slower than sound. The analytical solution does not contain it and can be compared only near the lip.']:[];
const goesOn='The gas around the jet rests at the back pressure. The edge of the jet lies free: the mesh follows it until the gas flows along it. The analytical solution holds from the lip to the first crossing on the axis; the calculation goes on behind it.';

// The plane jet of the lab: a uniform stream leaves between two lips into the surroundings; only its upper half is calculated.
function planeJet(ref,q,back){
 const e=q.external,p=back/(ref.gamma*ref.p),far=3.4,exact=e?.outlet&&['shock','expansion'].includes(e.status)?e.outlet:null,line=y=>[[[0,y],[far,y]]];
 const discs=disc(e,ref.gamma),free=!discs.length; // with a Mach disc the analytical states are found only near the exit and the lip
 const lip=[0,1],hit=angle=>Math.min(far,1/Math.tan(-angle)),regions=[{name:'1',title:'Region 1, nozzle exit',points:[[.03,.05],[.03+(free?.4:.12)*hit(e?.status==='shock'?-e.beta:e?.head??-Math.asin(1/ref.M)),.05],[.03,.6]],exact:values(ref)}],waves=[];
 if(exact){
  const s=e.outlet,sharp=e.status==='shock',end=sharp?hit(-e.beta):Math.min(1.6,hit(e.head)*1.1),near=(x,f)=>[x*end,1+x*end*(Math.tan(sharp?-e.beta:e.tail)*(1-f)+Math.tan(e.theta)*f)];
  regions.push({name:'2',title:`Region 2, behind the ${sharp?'shock':'fan'}`,points:sharp?(free?[.3,.65]:[.12,.3]).flatMap((x,i)=>i?[near(x,.2),near(x,.75)]:[near(x,.75),near(x,.2)]):[near(.55,.12),near(1,.12),near(1,.6),near(.55,.6)],exact:values(s,deg(e.theta))});
  const to=angle=>{const s=angle<0?hit(angle):far;return [s,1+s*Math.tan(angle)];};
  if(sharp)waves.push({kind:'shock',from:lip,to:to(-e.beta),title:'Shock angle, to the horizontal',exact:-deg(e.beta),levels:[ref.p,s.p],part:.65});
  else waves.push({kind:'fan',from:lip,to:to(e.head)},{kind:'fan',from:lip,to:to(e.tail)});
  waves.push({kind:'slip',from:lip,to:[end,1+end*Math.tan(e.theta)]});
 }
 // The analytical field ends at the waves that come back from the axis. The steepest one is taken where they cross the fan.
 const sharp=e?.status==='shock',meets=exact?hit(sharp?-e.beta:e.head):far,returns=!exact||discs.length?Math.PI/2:sharp?e.theta+obliqueShock(exact.M,-e.theta,ref.gamma).beta:Math.max(-e.head,e.theta+Math.asin(1/exact.M));
 const field=exact&&exact.M>1?overWalls({side:-1,front:ref,gas:ref,floor:[lip,[far,1+far*Math.tan(e.theta)]],roof:[[0,0],[far,0]],waves:waveAt(lip,-1,{kind:sharp?'Oblique shock':'Expansion fan',beta:e.beta,before:{...ref,theta:0},after:{...exact,theta:e.theta}})}):e?.status==='matched'?[{state:ref,poly:[[0,0],[far,0],[far,1],[0,1]]}]:[]; // behind a shock that leaves the gas slower than sound nothing is known
 const solution=solutionOf(meets<far?field.map(c=>({...c,poly:over(c.poly,[free?meets:.3*meets,0],returns)})):field);
 // Behind a strong fan the gas is thin: all of it between the fan and the edge comes from a narrow strip beside the lip, so
 // the cells there have to be much smaller than the strip.
 const strip=exact&&exact.M>ref.M?(Math.tan(e.theta)-Math.tan(e.theta-Math.asin(1/exact.M)))*Math.cos(e.theta)*exact.rho*exact.u/(ref.rho*ref.u):1;
 return {gamma:ref.gamma,ref,title:'Jet behind the nozzle',length:'H',double:true,jet:{exact:ref.p/back},main:[['jet','Exit pressure over back pressure pₑ/pᵦ'],...exact?[['2.M',`Mach number behind the ${e.status==='shock'?'shock':'fan'}`]]:[]],...solution&&{solution},patches:{inlet:{type:'fixed',state:scaled(ref,ref)},edge:{type:'pressure',p},outlet:{type:'pressure',p},symmetry:{type:'wall'}},
  mesh:{columns:[{cells:76,grade:clamp(growth(far,76,strip/4),8,45)}],bands:[{cells:24,grade:clamp(1/growth(1,24,strip/8),.009,.12),lower:line(0),upper:line(1),below:['symmetry'],above:['edge']}],free:{band:0,from:0,patch:'edge'}},
  walls:[{title:'Axis',line:0,...free&&{exact:[0,exact?hit(e.status==='shock'?-e.beta:e.head):far].map(x=>[x,ref.p])}}], // up to the first crossing
  start:scaled(ref,ref),limit:2400,around:back,again:'nozzle',regions,waves, // `again`: a shock that runs into the exit needs the nozzle
  setup:['Inlet: the uniform stream of the nozzle exit, from the analytical solution','Surroundings: the back pressure','Only the upper half is calculated; H is half of the exit height'],notes:[goesOn,...discs,...strip<.012?['The surroundings are nearly empty. All gas between the fan and the edge of the jet comes from less than about 1 % of the exit height beside the lip, and the mesh has only a few cells there. Pressure and density behind the fan can be wrong by tens of percent; more cells make this smaller.']:[]]};
}

export function nozzleCase(x,data,option){
 if(!data)throw new Error('With these inputs there is no flow through the nozzle to calculate. The analytical view says why.');
 const q=data.result,gas={gamma:x.gamma??1.4,R:x.R??287};
 if(!(q.Me>0))throw new Error('There is no flow in this case: the back pressure equals the reservoir pressure.');
 // Outside the nozzle there is something to calculate only if the gas leaves at the speed of sound or faster. The jet alone
 // needs a supersonic stream; a stream at the speed of sound is calculated together with its nozzle.
 const last=q.points.at(-1),alone=x.nozzleView==='External waves',outside=alone||x.nozzleView==='Nozzle + external waves',jet=outside&&last.M>.999;
 if(alone&&last.M>1.0001&&option!=='nozzle')return planeJet({...state(last.M,last.T,last.P,gas.gamma,gas.R),...gas},q,(q.backRatio??q.exitPressure/q.p0)*q.p0);
 const at=p=>({...state(p.M,p.T,p.P,gas.gamma,gas.R),x:p.x}),points=q.points.map(at),ref={...points[0],...gas},pieces=shapeOf(q,x),g=gas.gamma;
 // The lab draws its nozzles with one length. A wide nozzle is taken longer here, so that the gas can follow its wall.
 const radius=s=>.12*Math.sqrt((pieces.find(p=>s<=p.to)??pieces.at(-1)).area(s)),slope=s=>(radius(Math.min(1,s+1e-4))-radius(Math.max(0,s-1e-4)))/2e-4,steep=Math.max(...Array.from({length:60},(_,i)=>slope(i/59))),longer=Math.max(1,steep/widest),r=s=>radius(s)/longer;
 const fast=ref.M>1,p0=ref.p0,back=q.backRatio===null?q.exitPressure:q.backRatio*p0,scale=g*ref.p;
 const inlet=fast?{type:'fixed',state:scaled(ref,ref)}:{type:'total',p0:p0/scale,r0:p0/(gas.R*ref.T0)/ref.rho,fan:slope(0)/longer/r(0)},outlet={type:'pressure',p:back/scale};
 const first1=low=>[0,.35,1].map((s,i)=>{const p=p0+(low-p0)*[.06,.5,1][i],k=(p/p0)**((g-1)/g),T=ref.T0*k;return [s,p/(gas.R*T)/ref.rho,Math.sqrt(2*g*gas.R/(g-1)*(ref.T0-T))/ref.a,p/scale];});
 const prior={gamma:g,mesh:sectionMesh(pieces),patches:{inlet:{...inlet,fan:0},outlet},start:fast?scaled(ref,ref):first1(Math.min(back,.97*p0)),tight:true,limit:9000,cfl:20};
 const lines=f=>pieces.map(({from,to})=>Array.from({length:33},(_,i)=>{const s=from+(to-from)*i/32;return [s,f(s)];})),names=pieces.map(()=>'symmetry');
 const throat=Math.PI*r(q.nozzleType==='cd'?throatAt:q.nozzleType==='converging'?1:0)**2,exit=points.at(-1),shock=q.shockX,throatM=q.nozzleType==='cd'?points.find(p=>Math.abs(p.x-throatAt)<1e-9)?.M:0;
 const stations=[['Inlet',0,points[0]],...q.nozzleType==='cd'?[['Throat',throatAt,points.find(p=>Math.abs(p.x-throatAt)<1e-9)]]:[],['Exit',1,exit]].filter(([,s])=>shock===null||Math.abs(s-shock)>.01);
 const problem={gamma:g,ref,title:`${{cd:'Converging–diverging',converging:'Converging',diverging:'Diverging'}[q.nozzleType]} nozzle`,length:'L',double:true,inflow:fast?'stream':'reservoir',prior,
  mesh:{axisymmetric:true,columns:pieces.map(p=>({cells:p.cells})),bands:[{cells:14,lower:lines(()=>0),upper:lines(r),below:names}]},patches:{inlet,outlet,symmetry:{type:'wall'}},start:scaled(ref,ref),limit:4000,
  solution:solutionOf(netOf(points.map(p=>[[p.x,0,p],[p.x,r(p.x),p]]))), // one-dimensional: the mean values of the sections
  section:{exact:points.map(p=>[p.x,values(p)])},stations:stations.map(([title,s,p])=>({title,x:s,exact:values(p)})),
  flow:{unit:q.minArea*ref.rho*ref.a*2*Math.PI/throat,exact:q.massFlow},main:shock!==null&&shock<1?[['normal.0.x','Place of the shock'],['normal.0.axis','Numerical width of the shock on the axis'],['Exit.M','Mach number at the exit']]:[stations.some(([name])=>name==='Exit')?['Exit.M','Mach number at the exit']:[`${stations.at(-1)[0]}.M`,`Mach number at the ${stations.at(-1)[0].toLowerCase()}`],['flow']],
  setup:[fast?'Inlet: the given supersonic stream':'Inlet: p₀ and T₀ of the reservoir','Outlet: the back pressure. It has no effect where the flow leaves faster than sound','Wall: no friction, no heat','Start: a quick run with one cell per section'],
  notes:['The flow is axisymmetric. The analytical solution knows only mean values over the section, so differences of a few percent are real where the wall is curved.',...longer>1.001?[`The nozzle is taken ${longer.toFixed(1)} times longer than it is drawn in the analytical view, so that its wall is nowhere steeper than 15°. The areas are the same.`]:[],...shock===null&&exit.M<.98&&throatM>.96?['The gas nearly reaches the speed of sound in the throat. There a change of the mass flow by 1 % changes the Mach number by about 10 %, so the values at the throat differ more than those elsewhere.']:[],...exit.M>1&&back>.9*exit.p*normalShock(exit.M,g).p?['The back pressure is nearly the one that pulls a normal shock into the exit. In the cells beside the lip the shock already enters, so the mean values at the exit differ from the analytical ones.']:[],...outside&&!jet?['The gas leaves the nozzle slower than sound and at the back pressure. Outside it goes on as a parallel stream without waves, so only the nozzle is calculated.']:[]]};
 if(!jet)return problem;
 // With the jet: the nozzle goes on as a band along the axis, and the surroundings lie above it behind the lip.
 const re=r(1),far=1+Math.max(6*re,.7),n=pieces.length,behind=y=>[[[1,y],[far,y]]],ext=q.external;
 const waves=[];if(ext?.outlet&&['shock','expansion'].includes(ext.status))for(const angle of ext.status==='shock'?[-ext.beta]:[ext.head,ext.tail]){const s=Math.min(far-1,angle<0?re/Math.tan(-angle):far);waves.push({kind:ext.status==='shock'?'shock':'fan',from:[1,re],to:[1+s,re+s*Math.tan(angle)]});}
 const {bands:[band],columns,...mesh}=problem.mesh;
 return {...problem,title:problem.title+' with its jet',jet:{exact:exit.p/back},main:[['jet','Exit pressure over back pressure pₑ/pᵦ'],...problem.main],limit:3000,waves,patches:{...problem.patches,edge:outlet},passage:n,around:back,
  mesh:{...mesh,columns:[...columns,{cells:56,grade:2.4}],bands:[{...band,lower:[...band.lower,...behind(0)],upper:[...band.upper,...behind(re)],below:[...band.below,'symmetry'],above:[...pieces.map(()=>'wall'),'edge']}],free:{band:0,from:n,patch:'edge'}},
  setup:[problem.setup[0],'Surroundings and outlet: the back pressure',...problem.setup.slice(2)],notes:[...problem.notes,...alone?[last.M>1.0001?'With this back pressure the shock stands at the exit, so the nozzle is calculated together with its jet.':'The gas leaves at the speed of sound, so the nozzle is calculated together with its jet.']:[],goesOn,...disc(ext,g)]};
}

// The field of the design from its net of waves, as in the analytical view: triangles between the places where waves cross.
// Of a very fine net only some of the waves are taken.
function designField({mesh,fan,inletMach},of){
 const step=Math.ceil(mesh.length/40),net=step<2?mesh:mesh.filter((_,i)=>(mesh.length-1-i)%step===0).map(row=>row.filter((_,k)=>k===row.length-1||(row.length-2-k)%step===0)),own=step<2&&fan,cells=[];
 const add=(state,...places)=>cells.push(own&&state?{state:of(state.M,state.theta),poly:places.map(p=>[p.x,p.y])}:{corners:places.map(p=>[p.x,p.y,of(p.M,p.theta)])});
 const start={x:0,y:0,theta:0,M:inletMach},lip={...start,y:1},[first]=net;add(own&&fan[0],start,lip,inletMach>1.001?{...start,x:first[0].x}:first[0]);
 first.slice(1).forEach((b,j)=>{const a=first[j];add(own&&fan[j+1],{...lip,M:(a.M+b.M)/2,theta:(a.theta+b.theta)/2},a,b);});
 net.slice(1).forEach((b,i)=>{const a=net[i];add(a[0],a[0],a[1],b[0]);b.slice(1).forEach((q,j)=>{add(a[j+1],a[j+1],a[j+2],b[j]);add(a[j+1],a[j+2],q,b[j]);});});
 const [center,edge]=net.at(-1);add(center,center,edge,{...center,x:edge.x});
 return solutionOf(cells);
}

// The minimum-length nozzle of the design lab: the wall that the method of characteristics found, as a plane nozzle. The
// calculation knows only this wall and the stream at its start, so it is a check of the design. The stream expands around
// the sharp corner at the start: the cells form a fan there, and the lines of the mesh lean like the waves behind it. For
// high exit Mach numbers the nozzle is a thousand times longer than its throat is high, so the cells grow along it. With `fans`
// the fan gets this number of cells: two designs that are compared have the same mesh.
export function designCase(ref,q,fans){
 const {wall,axis,inletMach,exitMach}=q,end=wall.at(-1),g=ref.gamma,curve=Array.from({length:97},(_,i)=>{const x=end.x*i/96;let k=1;while(k<wall.length-1&&wall[k].x<x)k++;const [a,b]=[wall[k-1],wall[k]];return [x,a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x)];});
 const steep=Math.max(rad(12),Math.atan(1/axis.at(-1).x));fans??=Math.round(deg(Math.PI/2-steep)/3);const foot=Array.from({length:2*fans+1},(_,i)=>[i?1/Math.tan(Math.PI/2-(Math.PI/2-steep)*i/(2*fans)):0,0]);
 const p0=ref.p0,of=(M,theta=0)=>({...state(M,ref.T0/(1+(g-1)/2*M*M),p0/(1+(g-1)/2*M*M)**(g/(g-1)),g,ref.R),theta}),last=axis.at(-1),exit=of(exitMach),room=end.x-last.x;
 return {gamma:g,ref,title:'Minimum-length nozzle',length:'H',double:true,patches:{inlet:{type:'fixed',state:scaled(ref,ref)},outlet:{type:'open'},symmetry:{type:'wall'}},
  mesh:{columns:[{cells:fans},{cells:72,grade:Math.max(3,growth(end.x,72,.06))}],bands:[{cells:22,grade:.4,lower:[foot,[foot.at(-1),[end.x,0]]],upper:[[[0,1],[0,1]],curve],below:['symmetry','symmetry']}]},limit:1500,
  start:Array.from({length:41},(_,i)=>axis[Math.round(i/40*(axis.length-1))]).map(({x,M})=>{const [r,u,,p]=scaled(of(M),ref);return [x,r,u,p];}),
  solution:designField(q,of),
  regions:[{name:'e',title:'Region e, uniform stream at the exit',points:[[last.x+.45*room,.04*end.y],[end.x-.03*room,.04*end.y],[end.x-.03*room,.75*end.y],[last.x+.78*room,.6*end.y]],exact:values(exit)}],
  main:[['exit.low','Lowest Mach number in the exit'],['exit.high','Highest Mach number in the exit'],['exit.angle','Largest flow angle in the exit']],exitSection:{M:exitMach},waves:[{kind:'fan',from:[last.x,0],to:[end.x,end.y]}],walls:[['Nozzle wall',1,wall],['Axis',0,axis]].map(([title,line,[first,...rest]])=>({title,line,exact:[[first.x,first.M],line?[first.x,rest[0].M]:[Math.sqrt(first.M**2-1),first.M],...rest.map(s=>[s.x,s.M])].map(([x,M])=>[x,of(M).p])})), // the whole fan stands in the corner of the wall; the axis keeps the state of the inlet up to the first wave
  stations:[{title:'Exit, mean over the section',x:end.x,exact:{M:exitMach,p:exit.p,T:exit.T,u:exit.u,p0}}],
  setup:[`Inlet: uniform stream with M = ${+inletMach.toPrecision(4)}`,'Wall: the contour from the method of characteristics, no friction','Outlet: open, the gas leaves freely','Only the upper half is calculated; H is the half height at the start'],
  notes:['The dashed line is the last characteristic. Behind it the designed stream is uniform and parallel.']};
}
