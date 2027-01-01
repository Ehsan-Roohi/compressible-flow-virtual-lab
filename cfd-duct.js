// CFD of the ducts of the lab: a normal shock, ducts with heat, friction or both, and nozzles in front of or behind them.
// The analytical ducts are described by mean values over the section, so here every cell is a whole section too. Friction
// and heat are given as sources; the flow itself comes from the equations of mass, momentum and energy alone.
import {areaMach,fannoRatios,machFromArea,normalShock,rayleighRatios,state} from './physics.js';
import {ductHeatingModes,ductHeatInputs} from './heated-friction-duct.js?v=20261231-measures';
import {scaled,values} from './cfd-shapes.js?v=20261231-measures';

const section='Every cell is one section of the duct: mean values, as in the analytical solution',nowhere='With these inputs there is no flow through the duct to calculate. The analytical view says why.';
const total=(s,ref)=>({type:'total',p0:s.p0/(ref.gamma*ref.p),r0:s.p0/(ref.R*s.T0)/ref.rho}),pressure=(p,ref)=>({type:'pressure',p:p/(ref.gamma*ref.p)});
const kept={open:'Outlet: the gas leaves freely, faster than sound',flow:'Outlet: lets the mass flow of the given inlet stream pass',choked:'Outlet: the mass flow of the given inlet stream is asked for. The duct passes less, and the flow becomes sonic there',sonic:'Outlet: open to a very low pressure, so the flow becomes sonic there',back:'Outlet: the given back pressure'};

// A passage of pieces [{from,to,cells,area (a function of x),friction,heat,wall}] with one row of cells.
export function sectionMesh(pieces){
 const lines=side=>pieces.map(({from,to,area})=>Array.from({length:area?41:2},(_,i,n=area?40:1)=>{const x=from+(to-from)*i/n;return [x,side*(area?.(x)??1)/2];}));
 return {sections:true,columns:pieces.map(p=>({cells:p.cells})),bands:[{cells:1,lower:lines(-1),upper:lines(1)}]};
}
function passage(ref,pieces,{title,patches,exact,stations,setup,notes=[],length='L',show,...more}){
 const list=key=>pieces.map(p=>p[key]??(key==='wall'?undefined:0)),source={friction:list('friction'),heat:list('heat'),wall:list('wall').map(w=>w??null),...pieces.some(p=>p.film)&&{film:list('film')}};
 const end=stations.at(-1)[0],place=({Outlet:'at the outlet','Near the outlet':'near the outlet','Duct inlet':'at the duct inlet'})[end]??`at ${end}`;
 return {gamma:ref.gamma,ref,title,length,main:[[`${end}.M`,`Mach number ${place}`],[`${end}.p`,`Static pressure ${place}`]],mesh:sectionMesh(pieces),patches,...pieces.some(p=>p.friction||p.heat||p.film)&&{source},tight:true,limit:12000,
  setup:[section,...setup],notes,section:{exact:exact.map(({x,state:s})=>[x,values(s)])},stations:stations.map(([title,x,s])=>({title,x,...s&&{exact:values(s)}})),show:show??[[pieces[0].from,pieces[0].from,.1],[pieces.at(-1).to,pieces.at(-1).to,.1]],...more};
}
// the state of a list along the duct at one place
function at(list,x){
 const i=Math.max(1,list.findIndex(p=>p.x>=x-1e-9)),[a,b]=[list[i-1],list[i]],t=(x-a.x)/(b.x-a.x||1);
 return Object.fromEntries(['M','p','T','rho','u','p0','T0'].map(k=>[k,a.state[k]+t*(b.state[k]-a.state[k])]));
}

// The flow with the same inlet and only one of both effects, {friction: the friction parameter of the duct} or {T0: the
// stagnation temperature along it}. Friction alone is used up as in Fanno flow, and with heat alone the stagnation temperature
// decides as in Rayleigh flow. Both functions `left` are smallest at Mach 1, where the list ends: the duct is choked.
function alone(inlet,{gamma:g,R},{friction,T0=()=>inlet.T0}){
 const fast=inlet.M>1,far=fast?200:1e-7,flux=inlet.rho*inlet.u,left=friction===undefined?M=>-rayleighRatios(M,g).T0:M=>fannoRatios(M,g).F,goal=friction===undefined?z=>left(inlet.M)*T0(z)/inlet.T0:z=>left(inlet.M)-friction*z;
 const halve=(a,b,high)=>{for(let k=0;k<60;k++){const m=(a+b)/2;if(high(m))a=m;else b=m;}return (a+b)/2;},open=z=>goal(z)>=left(1)&&goal(z)<=left(far);
 const end=open(1)?1:halve(0,1,open),longitudinal=Array.from({length:201},(_,i)=>{const x=end*i/200,M=i?halve(far,1,m=>left(m)>goal(x)):inlet.M,T=T0(x)/(1+(g-1)/2*M*M);return {x,state:i?state(M,T,flux*R*T/(M*Math.sqrt(g*R*T)),g,R):inlet};});
 return {s1:inlet,s2:end===1?longitudinal.at(-1).state:null,longitudinal,heatAdded:friction===undefined?1:0};
}

export function ductCase(id,x,data){
 if(!data)throw new Error(nowhere);
 const q=data.result,gas={gamma:x.gamma??1.4,R:x.R??287};
 if(id==='normal')return standingShock({...state(x.M1,x.T1,x.p1*1000,gas.gamma,gas.R),...gas},q);
 if(!q.s1||!(q.s1.M>0))throw new Error('There is no flow in this case.');
 const ref={...q.s1,...gas};
 if(q.fullSystem)return nozzleAndDuct(ref,q);
 if(x.ductProblem==='Heat + shock + converging nozzle')return shockAndNozzle(ref,q,x);
 const perLength=J=>J/ref.a**2,friction=(L,part=1)=>L/2/part;
 let pieces,title,setup=[],outlet=null,single=null;
 if(q.heatedFriction){
  const lambda=q.frictionLength,uniform=x.heatedDuctModel===ductHeatingModes.uniform,heat=x.heatedFluxInput===ductHeatInputs.perLength?x.heatedHeatRate*x.ductLength:x.heatedTotalHeat,Tw=x.heatedWallInput===ductHeatInputs.wallTemperature?x.heatedWallTemperature:x.heatedWallRatio*ref.T0;
  pieces=[{friction:friction(lambda),...uniform?{heat:perLength(1000*heat)}:{wall:Tw/ref.T}}];title='Duct with heat transfer and wall friction';
  setup=[uniform?'Friction and heat act evenly along the duct':'The wall temperature is given. The heat follows from the wall friction (Reynolds analogy), as in the analytical solution'];
  // each effect by itself, with the same inlet
  const change=1000*heat*(gas.gamma-1)/(gas.gamma*gas.R),T0=uniform?z=>ref.T0+change*z:z=>Tw-(Tw-ref.T0)*Math.exp(-lambda/2*z);
  if(lambda>0&&(uniform?heat:Tw!==ref.T0))single=[
   {value:'heat',name:'Heat only',q:alone(q.s1,gas,{T0}),pieces:[uniform?{heat:perLength(1000*heat)}:{film:friction(lambda),wall:Tw/ref.T}],title:'Duct with heat transfer only',setup:[uniform?'The heat of the case with both effects, spread evenly along the duct; no friction':'The wall gives the gas the heat of the case with both effects; the friction force is left out']},
   {value:'friction',name:'Friction only',q:alone(q.s1,gas,{friction:lambda}),pieces:[{friction:friction(lambda)}],title:'Duct with wall friction only',setup:['The friction of the case with both effects, spread evenly along the duct; no heat']}];
 }else if(q.fannoRayleigh){
  pieces=q.stageNames.map(name=>name==='Fanno'?{friction:friction(q.frictionLength,.5)}:{heat:perLength(2000*q.heatAdded)});title='Two ducts: friction and heat';
  setup=[q.stageNames[0]==='Fanno'?'Friction in the first half, heat in the second half':'Heat in the first half, friction in the second half'];
 }else if(id==='rayleigh'&&Number.isFinite(q.heatAdded)){
  pieces=[{heat:perLength(1000*q.heatAdded)}];title=q.ductSystem?'Duct fed from a reservoir, with heat transfer':'Duct with heat transfer';setup=['The heat is spread evenly along the duct; no friction'];
  if(q.ductSystem)outlet=q.s2.M>.9999?['sonic',pressure(.01*q.s2.p,ref)]:['back',pressure(x.ductSolve==='Specified back pressure'?x.backPressure*1000:q.s2.p,ref)];
 }else if(id==='fanno'&&q.s1&&Number.isFinite(x.lambda)){pieces=[{friction:friction(x.lambda)}];title='Duct with wall friction';setup=['The friction is spread evenly along the duct; no heat'];}
 else return null;
 const made={title,pieces,setup,outlet},usual=duct(ref,q,x,made);
 return single?{...usual,version:'both',versions:{label:'Effects',all:'Run all three',usual:'both',list:[{value:'both',name:'Heat and friction',problem:usual},...single.map(({value,name,q,...own})=>({value,name,problem:duct(ref,q,x,own)}))]}}:usual;
}
// a straight duct of one or two parts of the same length
function duct(ref,q,x,{title,pieces,setup,outlet}){
 const fast=ref.M>1,notes=[],list=q.longitudinal??[];
 // A supersonic flow that is slowed down just to sonic speed cannot be computed up to the end: the least error chokes it.
 const end=fast&&q.s2&&q.s2.M<1.02?.99:1;if(end<1)notes.push('The calculation ends at x = 0.99 L, just before the flow becomes sonic. There the smallest error would choke the duct.');
 const n=pieces.length;pieces=pieces.map((p,i)=>({...p,from:i/n,to:i===n-1?end:(i+1)/n,cells:100/n}));
 outlet??=fast?q.s2?['open',{type:'open'}]:['sonic',pressure(.01*ref.p,ref)]:['flow',{type:'massflow',flow:ref.M,soft:true}];
 if(!q.s2)notes.push(fast?'The analytical solution finds no flow that stays supersonic up to the outlet: the duct is choked. If a steady flow exists, a normal shock stands inside the duct.':'The duct is choked: the outlet is sonic, and the inlet Mach number falls below the given one. p₀ and T₀ of the inlet stay as given.');
 if(outlet[0]==='back'&&x.ductSolve!=='Specified back pressure')notes.push('The outlet pressure is the one that the analytical solution finds for the outlet asked for.');
 const inlet=fast?{type:'fixed',state:scaled(ref,ref)}:total(ref,ref),shown=q.s2?list.filter(p=>p.x<=end+1e-9):[];
 const joint='Between the two ducts';
 return passage(ref,pieces,{title,...!q.s2&&{choked:true},...q.fannoRayleigh&&{joint:.5,main:[['M','Mach number'],['p','Static pressure'],['T','Static temperature'],['p0','Stagnation pressure']].map(([key,name])=>[`${joint}.${key}`,`${name} at the junction`])},patches:{inlet,outlet:outlet[1]},start:scaled(ref,ref),exact:shown,heated:!!q.heatAdded,...!fast&&!q.s2&&{inflow:'reservoir'},
  stations:[['Inlet',0,q.s2?ref:null],...q.fannoRayleigh?[[joint,.5,q.junction]]:[],[end<1?'x = 0.99 L':'Outlet',end,q.s2?end<1?at(list,end):q.s2:null]],
  setup:[fast?'Inlet: the given supersonic stream':'Inlet: p₀ and T₀ of the given stream',kept[outlet[0]==='flow'&&!q.s2?'choked':outlet[0]],...setup],notes});
}

// A normal shock in a straight duct. Its place is free, so the field is moved along the duct once the shock has come to rest.
function standingShock(ref,r){
 const {M,gamma:g}=ref,inlet=scaled(ref,ref),slow=k=>{const m=Math.max(1/M,k*Math.sqrt((g-1)/(2*g))),T=(1+(g-1)/2*M*M)/(1+(g-1)/2*m*m),u=m*Math.sqrt(T);return [M/u,u,0,M/u*T/g];},n=normalShock(M,g),after=state(n.M2,ref.T*n.T,ref.p*n.p,g,ref.R),h=.11,box=(a,b)=>[[a,-.7*h],[b,-.7*h],[b,.7*h],[a,.7*h]];
 const line=(y)=>[[[0,y],[.5,y]],[[.5,y],[1,y]]];
 return {gamma:g,ref,title:'Normal shock in a straight duct',length:'L',mesh:{columns:[{cells:50},{cells:50}],sections:true,bands:[{cells:1,lower:line(-h),upper:line(h)}]},limit:9000,tight:true,centred:true,main:[['2.M','Mach number behind the shock'],['2.p','Static pressure behind the shock'],['normal.0.cells','Numerical width of the shock']],
  patches:{inlet:{type:'fixed',state:inlet},outlet:{type:'massflow',flow:M,soft:true}},start:inlet,zones:[{from:1,to:2,state:slow(1.02)}],tries:[1.2,1.35].map(slow),
  setup:[section,'Inlet: the given supersonic stream','Outlet: lets the same mass flow pass','Start: a slow stream in the second half. The state behind the shock is not given, it comes from the calculation','A normal shock may stand anywhere in a straight duct. When it has come to rest, it is moved to the middle','Walls: no friction, no heat'],
  regions:[['1','Region 1, before the shock',.05,.42,ref],['2','Region 2, behind the shock',.58,.95,after]].map(([name,title,a,b,s])=>({name,title,points:box(a,b),exact:values(s)})),
  waves:[{kind:'shock',from:[.5,-h],to:[.5,h],levels:[ref.p,after.p]}],section:{exact:[[0,values(ref)],[.5,values(ref)],[.5,values(after)],[1,values(after)]]}};
}

// Reservoir, converging–diverging nozzle and duct with friction. The back pressure alone decides where a shock stands.
function nozzleAndDuct(duct,q){
 const {nozzleLength:N,throat:t,totalLength:end,areaRatio:A,contraction:C}=q.geometry,D=end-N,area=x=>(x<=t?1+(C-1)*((t-x)/t)**2:1+(A-1)*((x-t)/(N-t))**2)/A,first=C>12?t*(1-Math.sqrt(11/(C-1))):0,sonic=duct.M>1&&q.shockX===null&&q.s2.M<1.02,to=sonic?end-.01*D:end;
 const pieces=[{from:first,to:t,cells:22,area},{from:t,to:N,cells:36,area},{from:N,to,cells:62,friction:q.lambda/2/D}],back=q.backPressure,r=q.reservoir,ref=duct,g=ref.gamma,low=Math.min(back,.9*r.p);
 // the picture gives the nozzle at least a third of the width
 const part=Math.max(.36,N/end),x1=part*t/N,half=x=>.11*Math.sqrt(area(x)),steps=(from,to,a,b)=>Array.from({length:21},(_,i)=>{const s=i/20,x=from+(to-from)*s;return [x,a+(b-a)*s,half(x)];});
 const start=[first,t,N,to].map((x,i)=>{const p=r.p+(low-r.p)*[.05,.3,.6,1][i],k=(p/r.p)**((g-1)/g),T=r.T*k,u=Math.sqrt(2*g*ref.R/(g-1)*(r.T-T));return [x,p/(ref.R*T)/ref.rho,u/ref.a,p/(g*ref.p)];});
 const place=name=>q.stations.find(s=>s.name===name),line=q.fullProfile.map(p=>({x:p.position,state:p.state})),wide=first?((m=machFromArea(12*areaMach(place('Throat').state.M,g),'subsonic',g),t=1+(g-1)/2*m*m)=>state(m,r.T/t,r.p/t**(g/(g-1)),g,ref.R))():null;
 return passage(ref,pieces,{title:'Nozzle and duct with wall friction',length:'m',...q.shockX>1e-9*to&&q.shockX<(1-1e-9)*to&&{main:[['normal.0.x','Place of the shock'],[`${sonic?'Near the outlet':'Outlet'}.M`,'Mach number at the outlet']]},patches:{inlet:total(r,ref),outlet:pressure(back,ref)},start,limit:20000,cfl:20,exact:[...first?[{x:first,state:wide}]:[],...line.filter(p=>p.x>=first&&p.x<=to+1e-9)],
  stations:[first?['Area 12 times the throat',first,wide]:['Nozzle inlet',0,place('Nozzle inlet').state],['Throat',t,place('Throat').state],['Duct inlet',N,duct],[sonic?'Near the outlet':'Outlet',to,sonic?at(line,to):q.s2]].filter(([,x])=>!(q.shockX!==null&&Math.abs(x-q.shockX)<.004*end)),
  show:[...steps(first,t,0,x1),...steps(t,N,x1,part).slice(1),[to,1,.11]],free:part>N/end+1e-9,inflow:'reservoir',
  setup:['Inlet: p₀ and T₀ of the reservoir','Outlet: the back pressure. It alone decides where a shock stands','The friction is spread evenly along the duct; the nozzle has none'],
  notes:[...first?['The nozzle begins much wider than its throat, and the gas there hardly moves. The calculation starts where the area is 12 times the throat area.']:[],...sonic?['The calculation ends just before the outlet, where the flow would become sonic. There the smallest error would choke the duct.']:[]]});
}

// Heat, then a normal shock, then a converging nozzle with a sonic outlet. The lab gives no places, so here the shock
// stands in a straight piece between the heated duct and the nozzle. Nothing holds it there, so the start is the
// analytical solution, and the run tells whether it stays.
function shockAndNozzle(ref,q,x){
 const list=q.longitudinal,k=list.findIndex(p=>p.x>=.7),before=list.slice(0,k+1),after=list.slice(k+1),flow=ref.rho*ref.u,heat=1000*q.heatAdded/ref.a**2,end=.54,shock=.66,start=.78;
 const throat=after.map(p=>[start+(p.x-.7)*(1-start)/.3,flow/(p.state.rho*p.state.u)]),area=x=>{const i=Math.max(1,throat.findIndex(p=>p[0]>=x-1e-12)),[a,b]=[throat[i-1],throat[i]];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);};
 const pieces=[{from:0,to:end,cells:54,heat:heat/end},{from:end,to:shock,cells:12},{from:shock,to:start,cells:12},{from:start,to:1,cells:30,area}];
 const exact=[...before.map(p=>({x:p.x*end/.7,state:p.state})),{x:shock,state:before.at(-1).state},{x:shock,state:after[0].state},...after.map((p,i)=>({x:throat[i][0],state:p.state}))];
 return {...passage(ref,pieces,{title:'Heat, a normal shock and a converging nozzle',main:[['normal.0.x','Place of the shock'],['Outlet.M','Mach number at the outlet']],patches:{inlet:{type:'fixed',state:scaled(ref,ref)},outlet:pressure(x.backPressure*1000,ref)},start:exact.map(p=>{const [r,u,,s]=scaled(p.state,ref);return [p.x,r,u,s];}),near:true,heated:true,exact,
  stations:[['Inlet',0,ref],['End of the heated part',end,before.at(-1).state],['Nozzle inlet',start,after[0].state],['Outlet',1,q.s2]],show:[[0,0,.1],...Array.from({length:21},(_,i)=>{const x=start+(1-start)*i/20;return [x,x,.1*Math.sqrt(area(x))];})],
  setup:['Inlet: the given supersonic stream','Outlet: the given back pressure','The heat is spread evenly over the first part; no friction','Start: the analytical solution with the shock at x = 0.66 L. Nothing holds the shock there; the run shows whether the states stay']}),tight:false,limit:4000};
}
