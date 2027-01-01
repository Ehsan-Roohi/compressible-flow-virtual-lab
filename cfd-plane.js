// CFD cases with plane walls: corners, walls of several segments, channels, crossing shocks and supersonic inlets.
// Every case is built from the inputs with the geometry of the lab. The analytical result only gives the values to compare
// with, so a case also runs where the analytical model has no solution.
import {state,obliqueShock,expansion,normalShock,prandtlMeyer,shockLimit,areaMach,rad,deg} from './physics.js';
import {clipPolygon} from './wave-interaction.js';
import {wallGeometry} from './wave-wall.js?v=20261210-wide-expansion';
import {channelOrdinate} from './wave-channel.js';
import {solveSingleWall} from './single-wall-interaction.js';
import {solveRamjetInlet,ramjetMode,ramjetOrientations} from './ramjet-inlet.js?v=20261113-inlet-clearance';
import {solveShockFan,shockFanMode} from './shock-fan-example.js?v=20261231-measures';
import {solveMultiRamp,multiRampMode} from './multi-ramp-inlet.js?v=20261231-measures';
import {mocState} from './channel-moc.js?v=20261210-reflection-limit-message';
import {fittedState} from './channel-moc-shocks.js?v=20261210-reflection-limit-message';
import {fanAt,joined,netOf,over,overWalls,solutionOf,together,waveAt} from './cfd-solution.js?v=20261231-measures';
import {bends,besideSlip,between,clamp,flipped,growth,heightAt,joinStacks,lastState,levelled,reflections,mirrored,reach,regionsOf,roomFor,scaled,shockLine,shorter,slowed,streamProblem,values,wallPressure} from './cfd-shapes.js?v=20261231-measures';

const attempt=f=>{try{return f();}catch{return null;}};
const inlet='Inlet: the given supersonic stream',slip='Walls: no friction, no heat',away='Open sides and outlet: the gas leaves freely';
const xy=p=>[p.x,p.y];
// the stream in front of the first cell of an analytical field that begins later than the CFD
const ahead=(start,poly,state)=>{const xs=poly.map(p=>p[0]),ys=poly.map(p=>p[1]),x=Math.min(...xs);return {state,poly:x-start>1e-9?[[start,Math.min(...ys)],[x,Math.min(...ys)],[x,Math.max(...ys)],[start,Math.max(...ys)]]:[]};};
// the part of a line of cells behind one ray and before another one, for waves that do not meet
const beside=(poly,[ox,oy],angle,side)=>clipPolygon(poly,([x,y])=>side*(Math.cos(angle)*(y-oy)-Math.sin(angle)*(x-ox)));
const behind=(poly,origin,angle)=>clipPolygon(beside(poly,origin,angle,-1),([x])=>x-origin[0]); // and behind its corner

// one corner: a compression ramp or an expansion corner
function corner(x,ref){
 const ramp=x.wallShape!=='Expansion corner',turn=rad(x.theta??Math.abs(x.wallSegments?.[0]?.angle??12)),g=ref.gamma,name={title:ramp?'Compression ramp':'Expansion corner',length:'L'},setup=[inlet,'Wall: no friction, no heat','Top and outlet: open, the gas leaves freely'];
 const stack=(points,start,height)=>({bands:[{lower:[[start,0],...points],upper:[[start,height],[points.at(-1)[0],height]],above:'open'}]});
 if(ramp&&turn>shockLimit(ref.M,g).theta){
  const h=Math.tan(turn),{front,height,grade}=roomFor(ref,h,1),top=Math.max(h+1,height);
  return {...name,title:'Compression ramp with a detached shock',stack:{bands:[{lower:[[-front,0],[0,0],[1,h],[2,h]],upper:[[-front,top],[2,top]],above:'free',grade}]},total:2800,limit:4000,detached:'corner',main:[['distance','Distance of the shock in front of the corner']],walls:[{title:'Wall',line:0}],setup:[inlet,'Wall: no friction, no heat','Top: the given stream outside','Outlet: open, the gas leaves freely'],
   notes:['The turn is larger than an attached shock allows. The position of the detached shock depends on the size of the ramp, so the ramp here has the length L and ends in a flat shoulder.']};
 }
 const jump=ramp?obliqueShock(ref.M,turn,g):expansion(ref.M,turn,g),slope=Math.tan(ramp?turn:-turn),after={...state(jump.M2,ref.T*jump.T,ref.p*jump.p,g,ref.R),theta:ramp?turn:-turn};
 if(!ramp)return fan(ref,after,turn,{...name,setup});
 const height=clamp(1.12*Math.tan(jump.beta),.5,2.2),inner=(x,f)=>[x,x*slope+f*(Math.min(height,x*Math.tan(jump.beta))-x*slope)],reach=Math.min(1,height/Math.tan(jump.beta));
 return {...name,stack:stack([[0,0],[1,slope]],-.5,height),setup,main:[['shock.0']],
  solution:solutionOf(overWalls({floor:[[-.5,0],[0,0],[1,slope]],roof:[[-.5,height],[1,height]],waves:waveAt([0,0],1,{kind:'Oblique shock',beta:jump.beta,before:{...ref,theta:0},after}),front:ref,gas:ref})),
  regions:[{name:'1',title:'Region 1',points:[[-.45,.05*height],[-.05,.05*height],[-.05,.9*height],[-.45,.9*height]],exact:values(ref,0)},
   {name:'2',title:'Region 2',points:[inner(.6,.25),inner(.95,.25),inner(.95,.75),inner(.6,.75)],exact:values(after)}],
  waves:[shockLine([0,0],[reach,reach*Math.tan(jump.beta)],ref,after,'Shock angle β',{absolute:true})],
  walls:[{title:'Wall',line:0,exact:[[-.5,ref.p],[0,ref.p],[0,after.p],[1,after.p]]}],
  notes:[...x.branch==='strong'?['The table compares with the weak shock: with an open outlet the flow takes the weak solution.']:[],...after.M<1?[slowed]:[]]};
}

// The part of the mesh around an expansion corner that fills the picture. It has a level top and an upright edge like the
// analytical drawing and at least its proportions, and shows more of the gas and the wall where the mesh reaches further.
function frameOf(height,turn){
 const c=Math.cos(turn),s=Math.sin(turn),wall=x=>c>1e-6?x*s/c:Infinity,x=Math.min(height/Math.max(s+.28*c,s-.362*c),turn<Math.atan(.362)?c:1/Math.max(1e-6,c+.362*s)),tall=.6*(x+.5);
 const least=Math.min(.362*x,wall(x)),top=Math.min(height,c>1e-6?(height-x*s)/c:height,tall-least),deep=Math.min(Math.max(least,tall-top),x<=c+1e-9?wall(x):(1-x*c)/s,c<-1e-6?(height-x*s)/-c:Infinity);
 return [-.5,-deep,x,top];
}
// An expansion corner: the outer side runs parallel to the wall, which is 1 long. Around the corner the cells form a fan of
// their own, so that the waves are resolved equally well at every distance from it.
function fan(ref,after,turn,more){
 const c=Math.cos(turn),s=Math.sin(turn),head=Math.asin(1/ref.M),tail=Math.asin(1/after.M),height=clamp(1.2*Math.tan(head),Math.min(.6,1.15*Math.tan(Math.min(1.2,head+turn))),1.1),bend=height*Math.tan(turn/2),at=(along,off)=>[along*c+off*s,-along*s+off*c];
 const last=Math.max(rad(38),Math.atan(height/.75)),span=rad(90)+turn-last,fans=Math.round(clamp(deg(span)/4,8,30)); // the last line of that fan stands at this angle on the wall
 const rays=Array.from({length:2*fans+1},(_,i)=>{const a=rad(90)-span*i/(2*fans),flat=height/Math.tan(a);return i===0?[0,height]:flat<bend&&a>0?[flat,height]:at(height/Math.tan(a+turn),height);});
 const end=(angle,steep)=>{const c=Math.cos(angle+turn),reach=Math.min(c>1e-9?1/c:Infinity,height/Math.sin(angle+turn),steep?height/Math.sin(angle):Infinity);return [reach*Math.cos(angle),reach*Math.sin(angle)];}; // up to the edge of the picture
 const low=x=>.18*x*Math.tan(tail),high=x=>Math.min(height,.75*x*Math.tan(tail)),area=(from,to)=>[at(from,low(from)),at(to,low(to)),at(to,high(to)),at(from,high(from))],window=frameOf(height,turn),seen=Math.min(1,s?-window[1]/s:1); // how much of the wall is in the picture
 return {...more,main:[['2.M','Mach number behind the fan'],['2.p','Static pressure behind the fan']],setup:[...more.setup,'The picture shows a part of the calculated area. The upper side of the whole area runs parallel to the wall'],window,mesh:{columns:[{cells:14,grade:.6},{cells:fans},{cells:34,grade:2}],bands:[{cells:32,grade:clamp(growth(height,32,.11*Math.tan(tail)),3,60),lower:[[[-.5,0],[0,0]],[[0,0],[0,0]],[[0,0],at(1,0)]],upper:[[[-.5,height],[0,height]],rays,[rays.at(-1),at(1,height)]],below:['wall','wall','wall'],above:['open','open','open']}]},
  solution:solutionOf(overWalls({floor:[[-.5,0],[0,0],at(1,0)],roof:[[-.5,height],...rays,at(1,height)],waves:waveAt([0,0],1,{kind:'Expansion fan',before:{...ref,theta:0},after}),front:ref,gas:ref})),
  regions:[{name:'1',title:'Region 1',points:[[-.45,.05*height],[-.05,.05*height],[-.05,.9*height],[-.45,.9*height]],exact:values(ref,0)},{name:'2',title:'Region 2',points:area(.6,.95),drawn:area(.6*seen,.95*seen),exact:values(after)}],
  waves:[{kind:'fan',from:[0,0],to:end(head,true)},{kind:'fan',from:[0,0],to:end(tail-turn)}],walls:[{title:'Wall',line:0,exact:[[-.5,ref.p],[0,ref.p],[0,after.p],[c,after.p]]}],notes:[],
  ...after.p<2e-4*ref.p&&{main:undefined,caution:'Behind this fan the gas is almost a vacuum, and nearly all of its energy is motion. The smallest error at the corner then changes its temperature, pressure and Mach number a lot, so the CFD values of region 2 are not accurate here.'}};
}

// the first corner of a wall at which no attached shock is possible: its number, and the stream in front of it. Shocks from
// several corners merge farther out; `merged` tells that this one shock would have to turn the stream by too much.
function detaches(M,angles,g){
 const first=angles.findIndex(a=>a>1e-9),ahead=first>=0&&angles.slice(0,first).every(a=>Math.abs(a)<1e-9)&&Math.max(...angles)>shockLimit(M,g).theta?{i:first,M,angle:0,merged:true}:null,found=corner=>corner&&ahead&&ahead.i<corner.i?{...corner,ahead}:corner;let angle=0,last=null,p=1; // p: over the pressure of the stream
 for(const [i,next] of angles.entries()){
  const turn=next-angle;if(Math.abs(turn)<1e-9)continue;
  if(M<=1)return found(last);
  if(turn>0){last={i,M,angle,p};if(turn>shockLimit(M,g).theta)return found(last);}
  const behind=(turn>0?obliqueShock:expansion)(M,Math.abs(turn),g);p*=behind.p;M=behind.M2;angle=next;
 }
 return ahead;
}
// a wall of several segments with gas on one side
function segments(x,ref,note){
 const geometry=wallGeometry(x),sign=geometry.side==='Gas below wall'?-1:1,up=([a,b])=>[a,sign*b],points=geometry.points.map(p=>up(xy(p))),end=geometry.end;
 const r=attempt(()=>solveSingleWall({...x,gamma:ref.gamma,R:ref.R})),loose=attempt(()=>detaches(ref.M,geometry.panels.map(p=>sign*p.theta),ref.gamma)),peak=Math.max(...points.map(p=>p[1]));
 let start=(r?-.15:-.55)*end,top=r?.interaction?clamp(r.geometry.H,peak+.35*end,peak+1.1*end):peak+(r?.62:1.3)*end,stop=end,free=Infinity;
 if(loose){ // The shock stands in front of a corner. How far depends on the wall behind it, so there has to be an end to the ascent.
  start=-.3*end;top=peak+.62*end;
  for(const {i,M,angle} of [loose,...loose.ahead?[loose.ahead]:[]]){ // the room that the shock needs, seen from this corner
   const at=points[i],c=Math.cos(angle),s=Math.sin(angle),high=points.slice(i).map(([a,b])=>[(a-at[0])*c+(b-at[1])*s,(b-at[1])*c-(a-at[0])*s]).reduce((p,q)=>q[1]>p[1]+1e-9?q:p),size=end-at[0],room=roomFor({M,gamma:ref.gamma},high[1],high[0],{size});
   start=Math.min(start,at[0]-room.front);top=Math.max(top,at[1]+room.height);free=Math.min(free,at[0]-1.3*room.ahead-.1*size);
  }
  if(!bends(points.slice(loose.i),undefined,1).length)stop+=.5*(end-points[loose.i][0]);
 }
 const line=[[start,0],...points,...stop>end?[[stop,points.at(-1)[1]]]:[]],box=[...line,[stop,top],[start,top]],raise=s=>({...s,theta:sign*(s.theta??0)}),cells=[],waves=[];let solution,marked={};
 if(r?.interaction){
  const g=r.geometry,named=Object.entries(r.regions);
  for(const {poly,state:s} of g.fields){const name=named.find(([,z])=>z===s)?.[0];if(name)cells.push({name,poly:poly.map(up),state:raise(s)});}
  solution=solutionOf([ahead(start,g.fields[0].poly.map(up),r.s1),...g.fields.map(({poly,state})=>({poly:poly.map(up),state:raise(state)}))]);
  r.waves.slice(0,2).forEach((w,i)=>waves.push(shockLine(up(g.incident[i].origin),up(g.incident[i].end),w.before,w.after,`Shock ${i+1} → ${i+2}, to the horizontal`)));
  g.outgoing.forEach(s=>{const [a,b]=[s.origin,s.end].map(up),angle=Math.atan2(b[1]-a[1],b[0]-a[0]),w=r.waves.slice(2).find(w=>w.rays?.some(ray=>Math.abs(ray.angle-angle)<1e-6));waves.push(w&&s.kind==='Oblique shock'?shockLine(up(s.origin),up(s.end),w.before,w.after,`Shock ${/(\d) → (\d)/.exec(w.title)?.[0]??'behind the crossing'}, to the horizontal`):{kind:'fan',from:up(s.origin),to:up(s.end)});});
  if(g.slip){waves.push({kind:'slip',from:up(g.slip.origin),to:up(g.slip.end)});marked=besideSlip(cells,up(g.slip.origin),sign*r.slipAngle);}
 }else if(r){
  const list=r.waves.filter(w=>w.kind!=='No wave'),limit=Math.min(r.limitX??Infinity,end,free),open=clipPolygon(box,p=>limit-p[0]);
  for(let i=0;i<=list.length;i++){
   let poly=open;if(i)poly=behind(poly,up(xy(list[i-1].origin)),sign*list[i-1].rays.at(-1));if(list[i])poly=beside(poly,up(xy(list[i].origin)),sign*list[i].rays[0],1);
   if(poly.length>2)cells.push({name:i?list[i-1].id:'1',poly,state:raise(i?list[i-1].after:r.s1)});
  }
  solution=solutionOf(overWalls({floor:between(line,start,limit),roof:[[start,top],[limit,top]],waves:list.flatMap(w=>waveAt(up(xy(w.origin)),1,{...w,before:raise(w.before),after:raise(w.after)})),front:r.s1,gas:ref}));
  list.forEach((w,i)=>[...new Set([w.rays[0],w.rays.at(-1)])].forEach(ray=>{
   const from=up(xy(w.origin)),m=Math.tan(sign*ray),to=Math.min(limit,m>0?from[0]+(top-from[1])/m:Infinity),at=[to,from[1]+m*(to-from[0])];if(to<=from[0])return;
   waves.push(w.kind==='Oblique shock'?shockLine(from,at,w.before,w.after,`Shock ${i?list[i-1].id:'1'} → ${w.id}, to the horizontal`):{kind:'fan',from,to:at});
  }));
 }
 const size=stop-start,made={title:'Wall with several segments',length:'m',stack:{bands:[{lower:line,upper:[[start,top],[stop,top]],above:loose?'free':'open'}]},...loose&&{limit:4000,total:2600},setup:[inlet,slip,...loose?['Outer side: the given stream outside','Outlet: open, the gas leaves freely']:['Outer side and outlet: open, the gas leaves freely']],
  ...solution&&{solution},...marked,...loose?.p&&{marks:{hits:[{line:0,levels:[1,normalShock(loose.M,ref.gamma).p].map(v=>v*loose.p*ref.p),title:'Place where the strong shock stands on the wall'}]},main:[['hit.0']]},regions:regionsOf(cells,.035*size),waves,walls:[{title:'Wall',line:0,...cells.length&&{exact:wallPressure(cells,line,1)}}],notes:[...note?[note]:r?.reason?['The analytical field ends early; the CFD solution covers the whole wall.']:[],...loose?[(loose.merged?'The shocks from the corners merge. The merged shock would have to turn the stream by more than an attached shock allows, so it is curved, and the gas behind it is partly slower than sound.':`The turn at x = ${+points[loose.i][0].toPrecision(3)} m is larger than an attached shock allows, so the shock stands in front of this corner.`)+(stop>end?' Its place depends on where the ascent ends. Here the wall goes on level behind its last point.':'')]:[]]};
 return sign<0?mirrored(made):made;
}

// two walls from the inlet to the outlet, with the cells of an analytical field if there is one; `fields` are its cells joined
const passage=(lower,upper,cells,{room=.07,fields=cells,...more})=>{
 const size=lower.at(-1)[0]-lower[0][0],gap=(upper[0][1]-lower[0][1]+upper.at(-1)[1]-lower.at(-1)[1])/2;
 return {length:'m',solution:solutionOf(fields),stack:{bands:[{lower,upper}]},total:clamp(1800*Math.max(1,size/gap/3),1800,2600),setup:[inlet,slip,'Outlet: open, the gas leaves freely'],regions:regionsOf(cells,room*gap),
  walls:[{title:'Lower wall',line:0,...cells.length&&{exact:wallPressure(fields,lower,1)}},{title:'Upper wall',line:1,...cells.length&&{exact:wallPressure(fields,upper,-1)}}],notes:[],...more};
};
// what wave tracking found: its uniform cells and its fronts
const tracked=(t,by=1)=>({
 cells:t.slabs.flatMap(s=>s.states.map((z,i)=>({name:z.stateId,state:z,poly:[[s.left,s.bottoms[i]],[s.right,s.tops[i]],[s.right,s.tops[i+1]],[s.left,s.bottoms[i+1]]].map(p=>p.map(v=>v*by))}))),
 waves:t.traces.map(w=>{const from=xy(w.origin).map(v=>v*by),to=xy(w.end).map(v=>v*by);return w.kind==='Oblique shock'?shockLine(from,to,w.before,w.after,`Shock ${w.before.stateId} → ${w.after.stateId}, to the horizontal`):{kind:w.kind==='Slip line'?'slip':'fan',from,to};}),
});
// The lab numbers the states of a channel by the events of its wave tracking. The regions shown here are counted on from the
// first ones; a shock between other states is named by its place.
function counted(problem){
 const ids=problem.regions.map(r=>Number(r.name)),names=new Map();let next=Math.max(1,...ids.filter(n=>n<10));
 for(const id of ids.sort((a,b)=>a-b))names.set(String(id),String(id<10?id:++next));
 return {...problem,regions:problem.regions.map(r=>{const name=names.get(String(r.name));return {...r,name,title:`Region ${name}`};}),waves:problem.waves.map(w=>{
  const sides=/^Shock (\S+) → (\S+),/.exec(w.title??'')?.slice(1);return !sides?w:{...w,title:sides.every(n=>names.has(n))?`Shock ${names.get(sides[0])} → ${names.get(sides[1])}, to the horizontal`:`Shock from x = ${+w.from[0].toPrecision(3)} ${problem.length}, to the horizontal`};})};
}
const longest=(waves,most=6)=>{const size=w=>Math.hypot(w.to[0]-w.from[0],w.to[1]-w.from[1]),keep=new Set(waves.filter(w=>w.title).sort((a,b)=>size(b)-size(a)).slice(0,most));return waves.map(w=>w.title&&!keep.has(w)?{...w,title:undefined}:w);};

// The field of the method of characteristics as triangles between some of its rows. A shock or a slip line parts a row; the
// net then begins anew, so that it stays a jump.
function characteristics(r,to){
 const {rows}=r.moc,parts=row=>row.parts?row.parts.map(q=>({lo:q.lo,hi:q.hi,n:q.z.length,at:j=>fittedState(r,q.z[j])})):[{lo:row.lower,hi:row.upper,n:row.M.length,at:j=>mocState(r,row,j)}];
 const count=row=>row?.parts?.length??1,step=Math.ceil(rows.length/50),used=rows.filter((row,i)=>row.x<=to&&(i%step===0||i===rows.length-1||count(row)!==count(rows[i-1])||count(row)!==count(rows[i+1]))),nets=[];let open=[];
 for(const row of used){
  const list=parts(row),nodes=Math.max(4,Math.round(24/list.length));if(open.length!==list.length)nets.push(...open=list.map(()=>[]));
  list.forEach((q,k)=>open[k].push(Array.from({length:nodes+1},(_,i)=>{const j=Math.round(i/nodes*(q.n-1));return [row.x,q.lo+(q.hi-q.lo)*j/(q.n-1),q.at(j)];})));
 }
 return nets.flatMap(netOf);
}

function channel(x,ref,data,margin){
 const r=data?.result?.channel?data.result:null,lowerWall=r?.geometry.lower??wallGeometry({...x,wallSide:'Gas above wall'}),upperWall=r?.geometry.upper??(()=>{const g=wallGeometry({...x,wallSide:'Gas below wall',wallSegments:x.upperWallSegments}),raise=p=>({...p,y:p.y+x.channelHeight});return {...g,points:g.points.map(raise),panels:g.panels.map(p=>({...p,a:raise(p.a),b:raise(p.b)}))};})();
 const height=r?.geometry.height??x.channelHeight,end=r?.geometry.end??Math.min(lowerWall.end,upperWall.end),start=-.3*height;
 const wall=g=>[[start,g.points[0].y],...g.points.filter(p=>p.x<end-1e-9).map(xy),[end,channelOrdinate(g,end)]],lower=wall(lowerWall),upper=wall(upperWall);
 const source=r?.comparison?.se??r,moc=r?.moc,before={name:'1',state:{...ref,theta:0},poly:[[start,0],[0,0],[0,height],[start,height]]};
 const {cells,waves}=source?.tracking?tracked(source.tracking):{cells:[],waves:[]},stop=Math.min(end,reach(lower,upper,ref,cells,margin)),cut=line=>stop<end?levelled(line,stop,.8*(heightAt(upper,stop)-heightAt(lower,stop))):line;
 const known=[before,...joined(cells)].map(c=>({...c,poly:clipPolygon(c.poly,p=>stop-p[0])})); // the analytical field
 const made=passage(cut(lower),cut(upper),source?.tracking?[before,...cells.map(c=>({...c,poly:clipPolygon(c.poly,p=>stop-p[0])})).filter(c=>c.poly.length>2)]:[],{title:'Channel',margin,...source?.tracking&&{fields:known},...stop<end&&{limit:4000},length:source?.normalizedCoordinates?'H':'m',waves:longest(waves.filter(w=>w.to[0]<=stop+1e-9)),notes:[...stop<end?[shorter]:[],...source?.status==='partial'&&stop>=end?['The analytical field ends early; the CFD solution covers the whole channel.']:[]]});
 if(source?.tracking){ // what matters most: two shocks that have met leave a slip line, others are reflected from the walls
  const slip=source.tracking.traces.find(t=>t.kind==='Slip line'),beside=slip?besideSlip(cells,xy(slip.origin),deg(slip.angle),.02*height):{},hits=beside.marks||source.tracking.traces.length>60?[]:reflections(made.waves,[[0,lower],[1,upper]]),out=counted(made),end=lastState(out.regions);
  return {...out,...beside,...hits.length&&{marks:{hits},main:[...hits.map((_,i)=>[`hit.${i}`]),...hits.length<2?end.slice(1):[]]}};
 }
 if(!moc?.rows?.length)return made;
 const fitted=!!moc.rows[0].parts,at=(row,side)=>fitted?fittedState(r,side?row.parts.at(-1).z.at(-1):row.parts[0].z[0]):mocState(r,row,side?row.M.length-1:0),last=moc.rows.at(-1),gap=last.upper-last.lower,back=.04*end;
 // The flow changes from place to place, so both solutions are averaged over the same small areas at the outlet.
 const points=row=>fitted?row.parts.flatMap(part=>part.z.map((z,j)=>[part.lo+(part.hi-part.lo)*j/(part.z.length-1),fittedState(r,z)])):row.M.map((_,j)=>[row.lower+(row.upper-row.lower)*j/(row.M.length-1),mocState(r,row,j)]);
 const near=([name,title,f])=>{
  const [a,b]=[last.x-back,last.x-.01*end],y=x=>heightAt(lower,x)+f*(heightAt(upper,x)-heightAt(lower,x)),list=moc.rows.filter(row=>row.x>=a&&row.x<=b).flatMap(row=>points(row).filter(([h])=>Math.abs(h-y(row.x))<=.03*gap).map(([,s])=>values(s)));
  return list.length?[{name,title,points:[[a,y(a)-.03*gap],[b,y(b)-.03*gap],[b,y(b)+.03*gap],[a,y(a)+.03*gap]],exact:Object.fromEntries(Object.keys(list[0]).map(key=>[key,list.reduce((sum,s)=>sum+s[key],0)/list.length]))}]:[];
 };
 return {...made,main:[['C.M','Mach number at the outlet, centre'],['C.p','Static pressure at the outlet, centre']],solution:solutionOf([known[0],...characteristics(r,stop)]),regions:[['L','Outlet, near the lower wall',.05],['C','Outlet, centre',.5],['U','Outlet, near the upper wall',.95]].flatMap(near),
  walls:made.walls.map((w,side)=>({...w,exact:[[start,ref.p],[0,ref.p],...moc.rows.map(row=>[row.x,at(row,side).p])]})),waves:(moc.traces??[]).flatMap(t=>t.points.length>1?[{kind:'shock',from:xy(t.points[0]),to:xy(t.points.at(-1)),path:t.points.map(xy)}]:[])};
}

function shockFan(x,ref,margin){
 const a=rad(x.fanShockAngle??10),b=rad(x.fanExpansionAngle??10),start=-.62,lowerLine=end=>[[start,0],[.45,0],[end,(end-.45)*Math.tan(a)]],upperLine=end=>[[start,1],[0,1],[end,1+end*Math.tan(b)]];
 const r=attempt(()=>solveShockFan(x).result),far=2.6;
 if(!r){ // a turn without an attached shock, or a flow the analytical model cannot give
  const lower=lowerLine(far),upper=upperLine(far),stop=reach(lower,upper,ref,[],margin),cut=stop<far-1e-9?line=>levelled(line,stop,.8*(heightAt(upper,stop)-heightAt(lower,stop))):line=>line;
  return passage(cut(lower),cut(upper),[],{title:'Shock and expansion fan',margin,limit:4000,notes:['The analytical model has no solution for these inputs. The CFD solution does not need one.',...stop<far-1e-9?[shorter]:[]]});
 }
 const {regions:z,waves:w}=r,turn=state=>state.theta,shock=w[0].beta,head=-Math.asin(1/ref.M),tail=turn(z[3])-Math.asin(1/z[3].M),m=Math.tan;
 const cross=angle=>{const px=(1+.45*m(shock))/(m(shock)-m(angle));return [px,(px-.45)*m(shock)];},first=cross(head),B=cross(tail); // the shock meets the fan between these points
 const [low,high]=[w[2],w[3]].map(wave=>wave.rays?.map(ray=>ray.angle)??[]);
 const hits=[...low.map(t=>B[0]+(B[1]-(B[0]-.45)*m(a))/(m(a)-m(t))),...high.map(t=>B[0]+(1+B[0]*m(b)-B[1])/(m(t)-m(b)))].filter(v=>v>B[0]),end=clamp(B[0]+.93*Math.min(1.9,...hits.map(v=>v-B[0])),1.2,5);
 const lower=lowerLine(end),upper=upperLine(end),box=[...lower,...[...upper].reverse()],cells=[],add=(name,poly)=>poly.length>2&&cells.push({name,poly,state:z[name]});
 add(1,beside(beside(box,[.45,0],shock,1),[0,1],head,-1));
 add(2,beside(beside(box,[.45,0],shock,-1),first,turn(z[2])-Math.asin(1/z[2].M),-1)); // up to the first ray that comes through the shock
 add(3,high.length?beside(beside(box,[0,1],tail,1),B,Math.max(...high),1):[]);
 const slipAngle=rad(r.slipAngle),behind=clipPolygon(box,p=>p[0]-B[0]);
 if(low.length)add(4,beside(beside(behind,B,Math.max(...low),1),B,slipAngle,-1));
 if(high.length)add(5,beside(beside(behind,B,Math.min(...high),-1),B,slipAngle,1));
 const ends=(from,angle,limit=end)=>{const y=from[1]+m(angle)*(limit-from[0]);return [limit,y];};
 return passage(lower,upper,[],{title:'Shock and expansion fan',regions:regionsOf(cells,.045),...besideSlip(cells,B,r.slipAngle),
  solution:solutionOf([...cells,fanAt([0,1],-1,head,tail,{...ref,theta:0},ref,beside(beside(beside(box,[.45,0],shock,1),[0,1],head,1),[0,1],tail,-1)),
   ...[[w[2],low],[w[3],high]].flatMap(([{rays},angles])=>angles.length>1?[{at:B,rays:rays.map(ray=>[ray.angle,ray.state]),poly:beside(beside(behind,B,Math.min(...angles),1),B,Math.max(...angles),-1)}]:[])]),
  waves:[shockLine([.45,0],first,ref,z[2],'Shock 1 → 2, to the horizontal'),{kind:'fan',from:[0,1],to:first},{kind:'fan',from:[0,1],to:B},...[...new Set([low[0],low.at(-1)])].filter(v=>v!==undefined).map(t=>({kind:w[2].kind==='Oblique shock'?'shock':'fan',from:B,to:ends(B,t)})),...[...new Set([high[0],high.at(-1)])].filter(v=>v!==undefined).map(t=>({kind:w[3].kind==='Oblique shock'?'shock':'fan',from:B,to:ends(B,t)})),{kind:'slip',from:B,to:ends(B,slipAngle)}],
  notes:['The analytical solution lets shock and fan meet in one point. In the CFD solution they cross over a distance and the shock is bent there.']});
}

// a ramp and the wall opposite to it
function ramjet(x,ref,margin){
 const t=rad(x.theta),H=x.channelHeight,below=x.ramjetOrientation===ramjetOrientations[1],r=attempt(()=>solveRamjetInlet({...x,gamma:ref.gamma,R:ref.R}));
 const beta=attempt(()=>obliqueShock(ref.M,t,ref.gamma).beta),start=(beta?-.35:-.8)*H,end=r?.geometry.end??Math.min(beta?1.8*H/Math.tan(beta):1.5*H,.62*H/Math.tan(t));
 let lower=[[start,0],[end,0]],upper=[[start,H],[0,H],[end,H-Math.tan(t)*end]];
 const stop=r&&margin<1.13?end:Math.min(end,reach(lower,upper,ref,[],margin)),level=!r||stop<end-1e-9;
 if(level)[lower,upper]=[lower,upper].map(line=>levelled(line,stop,.9*heightAt(upper,stop)));
 const cells=(r?.geometry.cells??[]).filter(c=>c.poly.length>2).map(c=>({name:c.region,state:{...c.state,theta:below?-c.state.theta:c.state.theta},poly:clipPolygon(c.poly,p=>stop-p[0])})).filter(c=>c.poly.length>2),g=r?.geometry;
 // without a regular reflection a strong shock stands on the wall
 const hits=r?g.hit<stop?[{line:0,levels:[ref.p,r.regions[3].p],exact:g.hit,title:'Place where the shock meets the wall'}]:[]:beta?[{line:0,levels:[ref.p,ref.p*normalShock(ref.M,ref.gamma).p],title:'Place where the strong shock stands on the wall'}]:[];
 const made=passage(lower,upper,cells,{title:'Shock reflection from a wall',margin,marks:{hits,recovery:[{region:'3',title:'Behind the reflected shock, p₀₃/p₀₁'}]},main:[['hit.0'],['recovery.0','Stagnation pressure recovery p₀₃/p₀₁']],...cells.length&&{solution:solutionOf([ahead(start,cells[0].poly,ref),...cells])},...!r&&{limit:4000},
  waves:r?[shockLine([0,H],[g.hit,0],r.regions[1],r.regions[2],'Shock 1 → 2, to the horizontal'),shockLine([g.hit,0],[end,g.mr*(end-g.hit)],r.regions[2],r.regions[3],'Shock 2 → 3, to the horizontal')].filter(w=>w.to[0]<=stop+1e-9):[],
  notes:[...r?[]:['The analytical model has no regular reflection here. The CFD solution shows what the flow does instead, for example a Mach reflection.'],...level?[shorter]:[]]});
 if(!below)return made;
 const flat=mirrored(made),lift=([a,b])=>[a,b+H],raise=line=>line.map(lift); // the same channel with the ramp below
 return {...flat,...made.solution&&{solution:flipped(made.solution,H)},stack:{bands:flat.stack.bands.map(b=>({...b,lower:raise(b.lower),upper:raise(b.upper)}))},regions:flat.regions.map(q=>({...q,points:raise(q.points)})),waves:flat.waves.map(w=>({...w,from:lift(w.from),to:lift(w.to)})),walls:[...flat.walls].sort((p,q)=>p.line-q.line).map((w,i)=>({...w,title:['Lower wall','Upper wall'][i]}))};
}

// two shocks that cross, from opposite walls or from two corners of the same wall
export function interaction(x,ref,data,margin){
 const alpha=rad(x.alpha??0),same=x.interactionType==='Same-direction shocks',t1=rad(x.thetaUpper??10),t2=rad(x.thetaLower??20),r=data?.scene?.kind==='collision'&&data.result?.geometry?.B?data.result:null,g=r?.geometry,s=Math.tan(alpha);
 let lower,upper,H;
 if(same&&!r&&!alpha){const d=x.geometryMode==='Custom geometry'?x.cornerSpacing:1,high=x.geometryMode==='Custom geometry'?x.channelHeight:1,segment=(angle,along)=>({angle:deg(angle),length:along/Math.cos(angle)});return {...segments({...x,boundaryMode:'Single wall',wallSide:'Gas above wall',wallSegments:[segment(t1,d),segment(t1+t2,1.6*high)]},ref,'The analytical model has no solution here.'),title:'Two shocks from one wall'};}
 if(g){({lower,upper}=g.walls);H=g.H;}
 else{
  H=x.geometryMode==='Custom geometry'?x.channelHeight:1;const d=x.geometryMode==='Custom geometry'?x.cornerSpacing:same?1:0,start=-.2*H,C=d*Math.tan(t1);
  const end=same?d+1.6*H:Math.min(d+2.2*H,(.55*H+d*Math.tan(t2))/(Math.tan(t1)+Math.tan(t2)));
  lower=[[start,s*start],[0,0],...(same?[[d,C],[end,C+Math.tan(t1+t2)*(end-d)]]:[[end,end*Math.tan(t1)]])];
  upper=same?[[start,C+Math.tan(t1+t2)*(end-d)+H],[end,C+Math.tan(t1+t2)*(end-d)+H]]:[[start,H+s*(start-d)],[d,H],[end,H-Math.tan(t2)*(end-d)]];
 }
 // a passage that turned out to be choked is taken shorter, step by step; behind it the walls turn back to the stream
 const last=lower.at(-1)[0],stop=same||r&&margin<1.13?last:Math.min(last,reach(lower,upper,ref,[],margin)),level=!same&&(!r||stop<last-1e-9);
 if(level){const more=.8*(heightAt(upper,stop)-heightAt(lower,stop));[lower,upper]=[lower,upper].map(line=>levelled(line,stop,more,s));}
 const label=n=>r?.regionLabels?.[n]??String(n),named=r?Object.entries(r.regions):[],cells=(g?.fields??[]).flatMap(({poly,state:s})=>{const name=named.find(([,z])=>z===s||z.M===s.M&&z.p===s.p&&z.theta===s.theta)?.[0];const kept=clipPolygon(poly,p=>stop-p[0]);return kept.length>2?[{name:name&&label(name),poly:kept,state:s}]:[];}),listed=cells.filter(c=>c.name);
 const from=s=>/(\d)\D+(\d)/.exec(s.title),waves=[];
 if(r){
  g.incident.forEach((s,i)=>{const w=r.waves[i],n=from(w);waves.push(shockLine(s.origin,s.end,w.before,w.after,`Shock ${label(n[1])} → ${label(n[2])}, to the horizontal`));});
  g.outgoing.forEach(s=>{const angle=Math.atan2(s.end[1]-s.origin[1],s.end[0]-s.origin[0]),w=[r.waves[2],r.waves[3]].find(w=>w.rays?.some(ray=>Math.abs(ray.angle-angle)<1e-6)),n=w&&from(w);waves.push(w&&s.kind==='Oblique shock'?shockLine(s.origin,s.end,w.before,w.after,`Shock ${label(n[1])} → ${label(n[2])}, to the horizontal`):{kind:'fan',from:s.origin,to:s.end});});
  if(g.slip)waves.push({kind:'slip',from:g.slip.origin,to:g.slip.end});
 }
 const made=passage(lower,upper,listed,{title:same?'Two shocks from one wall':'Crossing shocks',solution:solutionOf(cells),...same&&{room:.03},...r&&besideSlip(cells,g.B,r.slipAngle),angle:alpha,waves,...!same&&{margin},...!r&&{limit:4000},notes:[...r?[]:['The analytical model has no regular solution here. The CFD solution shows what the flow does instead, for example a Mach reflection.'],...level?[shorter]:[]]});
 if(same){Object.assign(made.stack.bands[0],{above:'open',grade:2.5});made.walls=[{...made.walls[0],title:'Wall'}];made.setup=[inlet,slip,'Upper side and outlet: open, the gas leaves freely'];}
 return made;
}

// the waves of ramps, for `overWalls`
const sent=(list,ref)=>list.map((w,i)=>({at:w.origin,first:w.rays[0],last:w.rays.at(-1),before:i?list[i-1].after:{...ref,theta:0},after:w.after}));
// Ramps in front of an inlet, for gas above them. With wall reflections the upper wall belongs to the channel; otherwise the
// ramps work in the open stream, and with a terminal shock the last stream enters a passage behind the lip of a cowl.
function ramps(x,ref,r,margin){
 const g=r.geometry,points=[[0,0],...g.lower.map(p=>p.b)],tip=points.at(-1),length=g.wedgeLength;
 if(r.wallReflections){
  const f=r.reflectionField,start=-.18*length,last=Math.min(tip[0],g.upperWall.b[0]),far=reach(between([[start,0],...points],start,last),[[start,g.H],[last,g.H]],ref,f.cells,margin),cut=far<last-1e-9,end=cut?far:g.upperWall.b[0],wedge=between(points,0,Math.min(end,tip[0])),stop=cut?end+.8*(g.H-wedge.at(-1)[1]):end,lower=[[start,0],...wedge,...stop>tip[0]+1e-6||cut?[[stop,wedge.at(-1)[1]]]:[]];
  const cells=[{name:'1',state:{...ref,theta:0},poly:[[start,0],[0,0],[0,g.H],[start,g.H]]},...f.cells.filter(c=>c.state.stateId).map(c=>({name:c.region,state:c.state,poly:c.poly}))];
  const near=cells.map(c=>({...c,poly:clipPolygon(c.poly,p=>end-p[0])})).filter(c=>c.poly.length>2),waves=f.traces.map(w=>w.kind==='Oblique shock'?shockLine(xy(w.origin),xy(w.end),w.before,w.after,`Shock at x = ${+w.origin.x.toPrecision(3)}, to the horizontal`):{kind:w.kind==='Slip line'?'slip':'fan',from:xy(w.origin),to:xy(w.end)});
  const regions=regionsOf(near,.05*g.H),name=lastState(regions)[0]?.[0].slice(0,-2)??'1';
  return {title:'Inlet with wall reflections',margin,marks:{recovery:[{region:name,title:`Region ${name}, behind the last shock`}]},main:[['recovery.0','Stagnation pressure recovery p₀/p₀₁'],[`${name}.M`,`Mach number, region ${name}`]],stack:{bands:[{lower,upper:[[start,g.H],[stop,g.H]],below:[[start,'symmetry'],[0,'wall'],...cut?[]:[[tip[0],'open']]],above:[[start,'open'],[g.upperWall.a[0],'wall']]}]},regions,solution:solutionOf([cells[0],...joined(cells.slice(1))].map(c=>({...c,poly:clipPolygon(c.poly,p=>end-p[0])}))),waves:longest(waves.filter(w=>w.to[0]<=end+1e-9)),
   walls:[{title:'Ramps',line:0,exact:wallPressure(cells,wedge,1)},{title:'Upper wall',line:1,exact:wallPressure(cells,[[Math.max(start,g.upperWall.a[0]),g.H],[end,g.H]],-1)}],setup:[inlet,slip,...cut?[]:['Behind the ramps the lower side is open, as in the analytical model'],'Outlet: open, the gas leaves freely'],notes:cut?[shorter]:[]};
 }
 const list=r.waves.filter(w=>w.kind!=='No wave'),start=-.35*length,line=[[start,0],...points],theta=r.pre.theta,cells=[];
 const regions=(end,top,floor)=>{const box=[...floor,[end,top],[start,top]];for(let i=0;i<=list.length;i++){let poly=box;if(i)poly=behind(poly,list[i-1].origin,list[i-1].rays.at(-1));if(list[i])poly=beside(poly,list[i].origin,list[i].rays[0],1);if(poly.length>2)cells.push({name:String(i?list[i-1].id:1),poly:clipPolygon(poly,p=>tip[0]-p[0]),state:i?list[i-1].after:{...ref,theta:0}});}};
 const waves=(end,top)=>list.flatMap((w,i)=>[...new Set([w.rays[0],w.rays.at(-1)])].map(ray=>{const s=Math.tan(ray),next=list[i+1],n=next?.kind==='Oblique shock'?Math.tan(next.rays[0]):0,met=n>s?(next.origin[1]-w.origin[1]+s*w.origin[0]-n*next.origin[0])/(s-n):Infinity,to=Math.min(end,met,s>0?w.origin[0]+(top-w.origin[1])/s:Infinity),at=[to,w.origin[1]+s*(to-w.origin[0])];return w.kind==='Oblique shock'?shockLine(w.origin,at,w.before,w.after,`Shock ${i?list[i-1].id:1} → ${w.id}, to the horizontal`):{kind:'fan',from:w.origin,to:at};}));
 if(!r.normal){
  const top=tip[1]+clamp(.75*tip[0],.4*length,1.3*length);regions(tip[0],top,line);
  const last=String(list.at(-1)?.id??1);
  return {title:'Ramps of an inlet',marks:{recovery:[{region:last,title:`Region ${last}, behind the last ramp`}]},main:[['recovery.0','Stagnation pressure recovery p₀/p₀₁'],[`${last}.M`,`Mach number, region ${last}`]],stack:{bands:[{lower:line,upper:[[start,top],[tip[0],top]],below:[[start,'symmetry'],[0,'wall']],above:'open'}]},solution:solutionOf(overWalls({floor:line,roof:[[start,top],[tip[0],top]],waves:sent(list,ref),front:ref,gas:ref})),regions:regionsOf(cells,.03*length),waves:waves(tip[0],top),walls:[{title:'Ramps',line:0,exact:wallPressure(cells,points,1)}],
   setup:[inlet,slip,away],notes:['As in the analytical model, the upper wall is left out: the ramps alone compress the stream.']};
 }
 return cowl(ref,{length,list,line,theta,start,pre:r.pre,final:r.final,name:String(r.terminalRegion),ratio:1,lip:r.automaticGeometry?null:[g.cowl,g.H],cells,regions,waves,title:'Inlet with a terminal shock',uneven:r.overlap,notes:r.overlap?['The shocks of the ramps meet in front of the lip. The stream that enters is not uniform as the analytical model assumes, so there is no analytical value behind the terminal shock.']:[]});
}
// The passage behind the lip of the cowl, `ratio` times as wide where the terminal shock stands. A shock in a straight passage
// has no place of its own: the flow through the outlet is adjusted during the run so that it stays where it is.
function cowl(ref,{length,list,line,theta,start,pre,before=pre,final,name,ratio,lip,cells,regions,waves,title,uneven,notes=[]}){
 const tip=line.at(-1),m=Math.tan(theta),c=Math.cos(theta),s=Math.sin(theta),floor=at=>tip[1]+m*(at-tip[0]);
 // the lowest shock over the lip; a shock that has been overtaken by the next one has merged with it
 const low=at=>list.filter(w=>w.kind==='Oblique shock').map(w=>w.origin[1]+Math.tan(w.rays[0])*(at-w.origin[0])).reduceRight((y,h)=>h>y?y:y===Infinity?h:y-.15*(y-h),Infinity);
 lip??=[tip[0]+.04*length,0];if(!lip[1]){const a=floor(lip[0]);lip=[lip[0],a+.8*(Math.min(low(lip[0]),a+.5*length)-a)];}
 const gap=(lip[1]-floor(lip[0]))*c,wide=gap*ratio,bend=(prandtlMeyer(before.M,ref.gamma)-prandtlMeyer(pre.M,ref.gamma))/2,widens=ratio>1?(wide-gap)/Math.tan(bend):0, // the wall turns back where the reflected waves arrive
  turnAt=lip[0]+(widens?.25*gap:0),straight=turnAt+widens*c,end=straight+3.4*wide*c,phi=widens?Math.atan((wide-gap)/widens):0;
 const drop=floor(turnAt)+Math.tan(theta-phi)*(straight-turnAt),bottom=[...line,...widens?[[turnAt,floor(turnAt)],[straight,drop]]:[],[end,drop+m*(end-straight)]],roof=[lip,[end,lip[1]+m*(end-lip[0])]];
 // the stream that enters the passage comes in at this height
 const flow=gap*pre.rho*pre.u/(ref.rho*ref.u),middle=[[start,flow],[0,flow],...line.filter(p=>p[0]>1e-9&&p[0]<lip[0]-1e-6).map(p=>[p[0],Math.max(flow+(lip[1]-flow)*p[0]/lip[0],p[1]+.55*gap)]),...roof];
 const top=roof[1][1]+clamp(.55*length,2*gap,.9*length),station=straight+1.2*wide*c,own=(w,i)=>[w.origin[0],list[i+1]?.origin[0]??lip[0]];
 const zones=[...list.flatMap((w,i)=>{const [a,b]=own(w,i);return b>a?[{band:0,from:a,to:b,state:scaled(w.after,ref)}]:[];}),{band:0,from:lip[0],to:straight,state:scaled(pre,ref)},{band:0,from:straight,to:station,state:scaled(before,ref)},{band:0,from:station,to:end,state:scaled(final,ref)}].filter(z=>z.to>z.from+1e-9);
 regions(lip[0],top,[...between(line,start,tip[0])]);
 // the analytical solution: the ramps over all of the picture, without what lies behind the lip and below it; the passage
 const free=list.every(w=>w.origin[1]+Math.tan(Math.min(...w.rays))*(lip[0]-w.origin[0])>=lip[1]-1e-9),past=(poly,[x,y],sign=1)=>clipPolygon(poly,p=>sign*((p[0]-x)*c+(p[1]-y)*s)),place=[station,heightAt(bottom,station)],corner=[straight,drop];
 const outside=overWalls({floor:[...line,[end,floor(end)]],roof:[[start,top],[end,top]],waves:sent(list,ref),front:ref,gas:ref}).flatMap(q=>[{...q,poly:clipPolygon(q.poly,p=>lip[0]-p[0])},...free?[{...q,poly:over(clipPolygon(q.poly,p=>p[0]-lip[0]),lip,theta)}]:[]]);
 const hall=[...between(bottom,lip[0],end),roof[1],lip],within=!free||uneven?[]:[{state:pre,poly:widens?over(hall,[turnAt,floor(turnAt)],theta+Math.asin(1/pre.M)):past(hall,place,-1)},...widens?[{state:before,poly:past(past(hall,corner),place,-1)}]:[],{state:final,poly:past(hall,place)}];
 const box=(a,b)=>{const y=(q,f)=>{const lo=heightAt(bottom,q);return lo+f*(heightAt(roof,q)-lo);};return [[a,y(a,.2)],[b,y(b,.2)],[b,y(b,.8)],[a,y(a,.8)]];};
 return {title,length:'m',marks:{recovery:[{region:name,title:`Region ${name}, behind the terminal shock`}]},main:[['recovery.0','Stagnation pressure recovery p₀/p₀₁'],[`${name}.M`,`Mach number, region ${name}`]],stack:{bands:[{lower:bottom,upper:middle,below:[[start,'symmetry'],[0,'wall']],least:12},{lower:middle,upper:[[start,top],[end,top]],above:'open'}],plates:[{below:0,from:lip[0],to:end}]},zones,
  patches:{back:{type:'massflow',flow:pre.rho*pre.u*c/(ratio*ref.rho*ref.a),hold:{from:straight,low:before.p/(ref.gamma*ref.p),high:final.p/(ref.gamma*ref.p),at:(end-station)/(end-straight)}}},outlets:['back','outlet'],total:2700,
  solution:solutionOf([...outside,...within]),
  regions:[...regionsOf(cells,.03*length),...before!==pre?[{name:'3',title:'Region 3',points:box(straight+.1*wide,station-.35*wide),exact:values(before)}]:[],{name,title:`Region ${name}`,points:box(station+.55*wide,end-.15*wide),...uneven?{}:{exact:values(final)}}],waves:[...waves(lip[0],top),{kind:'shock',from:[station,heightAt(bottom,station)],to:[station-wide*s,heightAt(bottom,station)+wide*c]}],
  walls:[{title:'Ramps and passage',line:0,exact:[...wallPressure(cells,between(line,0,tip[0]),1),[station,before.p],[station,final.p],[end,final.p]]}],
  setup:[inlet,slip,'Passage outlet: the flow is adjusted so that the terminal shock stays in its place','Upper side and outer outlet: open'],
  notes:['The length of the passage and the place of the terminal shock in it are chosen here.',...notes]};
}

function multiRamp(x,ref,data,margin){
 const r=data?.scene?.kind==='multiRampInlet'?data.result:attempt(()=>solveMultiRamp({...x,gamma:ref.gamma,R:ref.R}));
 if(!r){ // no attached solution: the ramps alone in the open stream
  return {...segments({...x,boundaryMode:'Single wall',wallSide:'Gas above wall',wallSegments:x.inletLowerSegments},ref,'The analytical model has no solution for this inlet. The CFD solution shows the ramps alone, without the upper wall.'),title:'Ramps of an inlet'};
 }
 if(r.spikeInlet){
  const theta=r.pre.theta,m=Math.tan(theta),wave=r.waves[0],list=[{...wave,origin:[0,0],rays:[wave.beta]}],line=[[-.35,0],[0,0],[1,m]],cells=[],start=-.35;
  const regions=(end,top,floor)=>{const box=[...floor,[end,top],[start,top]];cells.push({name:'1',poly:beside(box,[0,0],wave.beta,1),state:{...ref,theta:0}},{name:'2',poly:clipPolygon(beside(box,[0,0],wave.beta,-1),p=>1-p[0]),state:r.regions[2]});};
  const waves=(end,top)=>{const to=Math.min(end,top/Math.tan(wave.beta));return [shockLine([0,0],[to,to*Math.tan(wave.beta)],wave.before,wave.after,'Shock 1 → 2, to the horizontal')];};
  const height=.42*(Math.tan(wave.beta)-m),made=cowl(ref,{length:1,list,line,theta,start,pre:r.regions[2],before:r.pre,final:r.final,name:'4',ratio:r.areaRatio,lip:[1.02,1.02*m+Math.min(height,.34)],cells,regions,waves,title:'Spike inlet',notes:['One half of a plane spike is calculated. Only the area ratio of the passage is given.']});
  return {...made,length:'L'};
 }
 if(!r.inletSides)return {length:'m',...ramps(x,ref,r,margin)};
 const sides=Object.values(r.sides).map(side=>{const made={length:'m',...ramps(side.inputs,ref,side.canonical,margin)};return {...side,made:side.sign<0?mirrored(made):made};});
 const rename=({made,prefix})=>({...made,marks:{recovery:made.marks.recovery.map(q=>({region:prefix+q.region,title:q.title.replace('Region ','Region '+prefix)}))},main:made.main.map(([id,label])=>id==='recovery.0'?[id,label]:[prefix+id,label.replace('region ','region '+prefix)]),regions:made.regions.map(q=>({...q,name:prefix+q.name,title:`Region ${prefix}${q.name}`})),waves:made.waves.map(w=>w.title?{...w,title:w.title.replace(/Shock (\d+) → (\d+)/,`Shock ${prefix}$1 → ${prefix}$2`)}:w),walls:made.walls.map(w=>({...w,title:`${prefix}: ${w.title}`})),...made.outlets&&{outlets:made.outlets.map(n=>n==='back'?n+prefix:n),patches:{[`back${prefix}`]:made.patches.back}}});
 if(sides.length===1)return rename(sides[0]);
 const high=rename(sides.find(s=>s.sign>0)),low=rename(sides.find(s=>s.sign<0)),shift=low.stack.bands.length;
 return {...high,title:high.title+', both sides',marks:{recovery:[...high.marks.recovery,...low.marks.recovery]},main:['upper','lower'].map((side,i)=>[`recovery.${i}`,`Stagnation pressure recovery, ${side} side`]),patches:{...low.patches,...high.patches},stack:joinStacks(low.stack,high.stack),zones:[...low.zones??[],...(high.zones??[]).map(z=>({...z,band:z.band+shift}))],outlets:[...low.outlets??['outlet'],...high.outlets??['outlet']],regions:[...high.regions,...low.regions.filter(q=>q.name!=='L1')],solution:together(high.solution,low.solution),waves:[...high.waves,...low.waves],
  walls:[...high.walls.map(w=>({...w,line:w.line+2*shift})),...low.walls].filter(w=>/Ramps/.test(w.title)),total:3000,notes:high.notes};
}

export function planeCase(id,x,ref,data,margin=1.12){
 let made;
 if(id==='collision')made=interaction(x,ref,data,margin);
 else if(x.wallShape===ramjetMode)made=ramjet(x,ref,margin);
 else if(x.wallShape===shockFanMode)made=shockFan(x,ref,margin);
 else if(x.wallShape!=='Custom wall'){made=corner(x,ref);if(x.wallSide==='Gas below wall')made=mirrored(made);}
 else if(x.customInteraction===multiRampMode)made=multiRamp(x,ref,data,margin);
 else if(x.boundaryMode==='Channel')made=channel(x,ref,data,margin);
 else made=segments(x,ref);
 if(made.outlets)made.stack.bands=made.stack.bands.map((b,i)=>({...b,outlet:made.outlets[i]}));
 const {outlets,margin:used,...problem}=made;
 return streamProblem(ref,{main:lastState(made.regions),...problem,...used&&used<1.65&&{again:used+.15}});
}
