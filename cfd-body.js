// CFD of bodies in a supersonic stream: wedges, cones and sharp airfoils. The body keeps its place and the stream comes in
// at the angle of attack, as in the drawings of the lab. The gas below and above a body are two bands of cells that part at
// its tip and meet again behind it.
import {clipPolygon} from './wave-interaction.js';
import {state,isentropic,normalShock,rad,deg,shockLimit} from './physics.js';
import {airfoilRegionLabel} from './airfoil-region-labels.js?v=20261115-plate-regions';
import {over,overWalls,solutionOf,waveAt} from './cfd-solution.js?v=20261231-measures';
import {bends,clamp,heightAt,levelled,reach,regionsOf,roomFor,shockLine,slowed,streamProblem,values} from './cfd-shapes.js?v=20261231-measures';

const stream='Inlet and outer sides: the given supersonic stream',slip='Body: no friction, no heat',away='Outlet: open, the gas leaves freely';
const far='The shock stands off the body here, so its place depends on the size of the body.',bare='The forces are those of the two faces, without the base.',face='The drag is that of the cone face, without the base, over the area of the base.';
// half the height of a body across the stream, and how far its widest places lie behind the tip at least
const across=(points,alpha)=>{const p=points.map(([x,y])=>[x*Math.cos(alpha)+y*Math.sin(alpha),y*Math.cos(alpha)-x*Math.sin(alpha)]).sort((a,b)=>a[1]-b[1]);return [(p.at(-1)[1]-p[0][1])/2,Math.max(0,Math.min(p[0][0],p.at(-1)[0]))];};
// what matters most: of a body with an attached shock its angle, otherwise how far the shock stands off
const standing=[['distance','Distance of the shock in front of the tip'],['CD']],attachedShock=(...angles)=>[...angles,['CD']];
const mach=M=>Math.asin(1/M),up=(h,...points)=>points.map(([x,y])=>[x,h*y]);
// Gas beside a wall: along the wall from the corner `at`, and up to the wave that leaves this corner at the angle `open` to
// the wall. `side` is 1 for gas above the wall and −1 below it.
const strip=([x,y],wall,open,side,length,[s0,s1]=[.5,.9],[f0,f1]=[.15,.7])=>[[s0,f0],[s1,f0],[s1,f1],[s0,f1]].map(([s,f])=>{const a=s*length,b=side*f*a*Math.tan(open);return [x+a*Math.cos(wall)-b*Math.sin(wall),y+a*Math.sin(wall)+b*Math.cos(wall)];});
// the lines of a wave {kind,beta,before,after} from a corner to the edge of the picture
function lines(at,side,{kind,beta,before,after},{end,top,bottom},title){
 const ray=angle=>{const m=Math.tan(angle),x=Math.min(end,Math.abs(m)<1e-9?Infinity:at[0]+((m>0?top:bottom)-at[1])/m);return [x,at[1]+m*(x-at[0])];};
 if(kind==='Oblique shock')return [shockLine(at,ray(before.theta+side*beta),before,after,title)];
 return kind==='Expansion fan'?[before.theta+side*mach(before.M),after.theta+side*mach(after.M)].map(a=>({kind:'fan',from:at,to:ray(a)})):[];
}
// Two neighbouring waves of one side are straight only up to the point where they meet.
function meet(lists){
 for(const [i,b] of lists.entries()){
  const p=lists[i-1]?.at(-1),q=b[0];if(!p||!q)continue;
  const d=[p.to[0]-p.from[0],p.to[1]-p.from[1]],e=[q.to[0]-q.from[0],q.to[1]-q.from[1]],w=[q.from[0]-p.from[0],q.from[1]-p.from[1]],k=d[0]*e[1]-d[1]*e[0],s=(w[0]*e[1]-w[1]*e[0])/k,t=(w[0]*d[1]-w[1]*d[0])/k;
  if(s>0&&s<1&&t>0&&t<1)p.to=q.to=[p.from[0]+s*d[0],p.from[1]+s*d[1]];
 }
 return lists.flat();
}
const opening=(side,{kind,beta,before,after})=>kind==='Oblique shock'?before.theta*side+beta-after.theta*side:mach(after.M); // between the wall and its wave
const first=(side,w)=>w.kind==='Oblique shock'?side*w.before.theta+w.beta:side*w.before.theta+mach(w.before.M); // of the wave in front, to the horizontal
// The stack around a body between its lower and its upper line. In fast flow the gas behind a corner fills only a thin layer
// at the body; `thin` is its thickness.
function around({start,end,top,bottom,lower,upper,wake=0,sharp=[],grade,thin}){
 const tail=upper.at(-1),tip=upper[0],closed=tail[0]<end-1e-9,behind=closed?[[end,tail[1]+wake*(end-tail[0])]]:[],under=[[start,tip[1]],...lower,...behind],over=[[start,tip[1]],...upper,...behind];
 const near=grade??(sharp.length||bends(under,undefined,-1).length||bends(over,undefined,1).length?8:2.5); // the outermost row of cells over the one at the body; more where the gas has to follow corners
 return {sharp,bands:[{lower:[[start,bottom],[end,bottom]],upper:under,below:'free',grade:1/near,thin},{lower:over,upper:[[start,top],[end,top]],above:'free',grade:near,thin}],plates:closed?[{below:0,from:tip[0],to:tail[0]}]:[]};
}

export function bodyCase(x,ref,q,choice,margin=1.12){
 const both=x.bodyGeometry==='Compare both',body=both?choice??'Wedge':x.bodyGeometry??'Cone',more=both?{choice:{label:'Body',options:['Wedge','Cone'],value:body}}:{};
 return {...body==='Cone'?cone(x,ref,both?q?.cone:q):wedge(x,ref,q,margin),...more};
}

function wedge(x,ref,q,margin){
 const h=Math.tan(rad(x.thetaCone)),w=q?.wedge,alpha=w?w.alpha:rad(x.wedgeAlpha??0),real=s=>({...state(s.M,s.T*ref.T,s.p*ref.p,ref.gamma,ref.R),theta:s.theta}),free={...ref,theta:alpha};
 const name={title:'Wedge',length:'L',setup:[stream,slip,away]},walls=x.nearbyWall&&x.nearbyWall!=='None';
 if(walls)return wedgeAndWall(x,ref,q,{h,alpha,real,free,margin});
 const attached=w?.faces.every(f=>f.status==='ok');
 if(!attached){
  const {front,height,grade}=roomFor(ref,...across([[0,0],[1,h],[1,-h]],alpha)),top=Math.max(h+1,height);
  return streamProblem(ref,{...name,title:'Wedge with a detached shock',angle:alpha,total:3400,limit:4000,detached:'tip',main:standing,stack:around({start:-front,end:2,top,bottom:-top,grade,lower:[[0,0],[1,-h],[2,-h]],upper:[[0,0],[1,h],[2,h]]}),
   walls:[{title:'Upper side',line:2},...alpha?[{title:'Lower side',line:1}]:[]],forces:{lines:[1,2],to:1,area:1,angle:alpha},notes:[far+' The wedge has the length L and goes on with its full thickness.',bare]});
 }
 const base=w.baseExpansion?.status==='ok'?w.baseExpansion:null,sink=base?Math.tan(base.separation):0,end=base?1+Math.min(.9,sink?.85*h/sink:.9):1,rear=base?[[end,h-sink*(end-1)]]:[];
 const faces=w.faces.map(f=>({f,side:f.sign,w:{kind:f.kind,beta:f.beta,before:free,after:real(f.surface)}})),height=({side,w})=>clamp(1.1*end*Math.tan(first(side,w)),h+.3,2.6),box={end,top:height(faces[0]),bottom:-height(faces[1])};
 const behind=base&&real(base.after),solution=solutionOf(faces.flatMap(({side,w})=>overWalls({side,front:free,gas:ref,floor:[[-.3,0],[0,0],[1,side*h],...rear.map(([a,b])=>[a,side*b])],roof:[-.3,end].map(a=>[a,side>0?box.top:box.bottom]),
  waves:[...waveAt([0,0],side,w),...base?waveAt([1,side*h],side,{kind:'Expansion fan',before:{...faces[0].w.after,theta:side*rad(x.thetaCone)},after:{...behind,theta:side*behind.theta}}):[]]})));
 return streamProblem(ref,{...name,solution,title:base?'Wedge with corner expansions':'Wedge',angle:alpha,main:attachedShock(...alpha?[['shock.0'],['shock.1']]:[['shock.0','Shock angle β']]),total:2400,...base&&{still:1},stack:around({start:-.3,...box,sharp:faces.some(f=>f.w.kind==='Expansion fan')?[0]:[],lower:up(-1,[0,0],[1,h],...rear),upper:[[0,0],[1,h],...rear]}),
  regions:[{name:'1',title:'Region 1',points:[[-.26,-.22],[-.05,-.22],[-.05,.22],[-.26,.22]],exact:values(free)},...faces.map(({f,side,w})=>({name:String(f.region),title:`Region ${f.region}, ${f.side.toLowerCase()} side`,points:strip([0,0],f.wall,opening(side,w),side,1/Math.cos(f.wall)),exact:values(w.after)})).filter((r,i)=>!base||!i),
   ...base?[{name:'3',title:'Region 3, behind the base corner',points:strip([1,h],behind.theta,mach(behind.M),1,(end-1)/Math.cos(behind.theta),[.45,.9]),exact:values(behind)}]:[]],
  waves:faces.flatMap(({f,side,w})=>meet([lines([0,0],side,w,box,`Shock on the ${f.side.toLowerCase()} side, to the horizontal`),...base?[lines([1,side*h],side,{kind:'Expansion fan',before:{...faces[0].w.after,theta:side*rad(x.thetaCone)},after:{...behind,theta:side*behind.theta}},box)]:[]])),
  walls:faces.map(({f,side,w})=>({title:`${f.side} side`,line:side>0?2:1,exact:[[0,w.after.p],[1,w.after.p],...base?[[1,behind.p],[end,behind.p]]:[]]})),
  forces:{lines:[1,2],to:1,area:1,angle:alpha,exact:{CL:w.aerodynamics.CL,CD:w.aerodynamics.CD}},
  notes:[...base?['The gas behind the base rests. The edge of this dead region is given as a wall at the wake angle of the inputs.']:[],...faces.some(({w})=>w.after.M<1)?[slowed]:[],bare]});
}

function wedgeAndWall(x,ref,q,{h,alpha,real,free,margin}){
 const H=x.wallDistance??1,r=q?.wallReflection,below=x.nearbyWall!=='Above wedge',above=x.nearbyWall!=='Below wedge',guess=mach(ref.M),far=r?r.end:Math.min(.8*H/h,1.9*H/Math.tan(guess)),start=(h>Math.tan(shockLimit(ref.M,ref.gamma).theta)?-.8:-.3)*H,face=[[start,0],[0,0],[far,-far*h]];
 // a wedge that comes too close to the wall ends earlier and goes on level
 const stop=r&&margin<1.13?far:Math.min(far,reach([[start,-H],[far,-H]],face,ref,[],margin)),level=!r||stop<far-1e-9,under=(level?levelled(face,stop,.9*(H+heightAt(face,stop))):face).slice(1),end=under.at(-1)[0],top=above?H:r?(r.mirror?r.H:r.top):1.3*end*Math.tan(guess)+.3*H,bottom=below?-H:-(r?r.top:1.3*end*Math.tan(guess)+.3*H);
 // With an angle of attack the stream would already turn at the front end of the walls. They begin where the shock arrives.
 const from=alpha?Math.max(.1*H,(r?.hit??H/Math.tan(guess))-.04*H):start,side=wall=>wall?alpha?[[start,'free'],[from,'wall']]:'wall':'free',stack=around({start,end,top,bottom,lower:under,upper:under.map(([a,b])=>[a,-b])});
 stack.bands[0].below=side(below);stack.bands[1].above=side(above);for(const band of stack.bands)delete band.grade;
 const cells=r?r.cells.map(c=>({name:c.n,state:{...real({...r.regions[c.n],theta:r.regions[c.n].theta})},poly:clipPolygon(c.poly.map(([a,b])=>[a,r.mirror?-b:b]),p=>stop-p[0])})).filter(c=>c.poly.length>2):[],box={end,top,bottom},waves=[],hits=[];
 if(r)for(const [reflection,s] of r.both?[[r,-1],[r.upperReflection,1]]:[[r,r.mirror?1:-1]]){
  const {face,shock,hit,mr,regions:z}=reflection,foot=[hit,s*H],to=Math.min(end,hit+(H-end*h)/(mr+1e-9)),two=real(face.surface),three=real(z[3]),name=s<0?'below':'above';
  if(hit<stop)hits.push({line:s<0?0:3,levels:[free.p,three.p],exact:hit,title:`Place where the shock meets the ${s<0?'lower':'upper'} wall`});
  waves.push(shockLine([0,0],foot,free,two,`Shock ${name}, to the horizontal`),shockLine(foot,[to,s*(H-mr*(to-hit))],two,three,`Reflected shock ${name}, to the horizontal`));
  if(!r.both)waves.push(...lines([0,0],-s,{kind:'Oblique shock',beta:reflection.other.beta,before:free,after:real(reflection.other.surface)},box,`Shock ${s<0?'above':'below'}, to the horizontal`));
 }
 if(!r)hits.push(...[below&&0,above&&3].filter(Number.isInteger).map(line=>({line,levels:[ref.p,ref.p*normalShock(ref.M,ref.gamma).p],title:`Place where the strong shock stands on the ${line?'upper':'lower'} wall`})));
 return streamProblem(ref,{title:above&&below?'Wedge between two walls':'Wedge near a wall',...r&&{solution:solutionOf([...start<r.start?[{state:free,poly:[[start,bottom],[r.start,bottom],[r.start,top],[start,top]]}]:[],...cells])},length:'m',angle:alpha,marks:{hits},main:hits.length?hits.map((_,i)=>[`hit.${i}`]):[['shock.0']],total:2600,...margin<1.65&&{again:margin+.15},...!r&&{limit:4000},stack,setup:[stream,slip,away],regions:regionsOf(cells,.05*H),waves:level?waves.filter(w=>w.to[0]<=stop+1e-9):waves,
  walls:[{title:'Wedge, lower side',line:1},{title:'Wedge, upper side',line:2},...below?[{title:'Lower wall',line:0}]:[],...above?[{title:'Upper wall',line:3}]:[]],
  notes:[...r?[]:['The analytical model has no solution for these inputs. The CFD solution does not need one.'],...level?['The wedge comes too close to the wall for this stream to pass. It ends before the passage would choke, and goes on level there.']:[],...alpha?['The walls begin just before the shock reaches them. Farther ahead the inclined stream would turn at their front edge.']:[]]});
}

// the state on one ray of the conical flow, from the lab's Taylor–Maccoll solution
function ray(q,ref,angle){
 const h=q.history,k=h.findIndex(z=>z.theta<=angle),i=k<0?h.length-1:Math.max(1,k),[a,b]=[h[i-1],h[i]],t=clamp((angle-a.theta)/(b.theta-a.theta),0,1),at=k=>a[k]+t*(b[k]-a[k]);
 return {...state(at('M'),at('T')*ref.T,at('p')*ref.p,ref.gamma,ref.R),theta:angle+Math.atan2(at('vt'),at('vr'))};
}
function cone(x,ref,q){
 const c=rad(x.thetaCone),h=Math.tan(c),name={title:'Cone',length:'L',axisymmetric:true,double:true,setup:[stream,'Axis: symmetry; the flow is the same in every plane through it',slip,away]};
 const stack=(start,end,top,more=[],grade=2.5)=>({bands:[{lower:[[start,0],[0,0],[1,h],...more],upper:[[start,top],[end,top]],below:[[-99,'symmetry'],[0,'wall']],above:'free',grade}]}),drag={lines:[0],to:1,area:h*h/2,angle:0};
 if(q?.status!=='ok'){
  const {front,height,grade}=roomFor(ref,h,1,{round:true});
  return streamProblem(ref,{...name,title:'Cone with a detached shock',total:2600,limit:4000,detached:'tip',main:standing,stack:stack(-front,2,Math.max(h+1,height),[[2,h]],grade),walls:[{title:'Cone surface',line:0}],forces:drag,notes:[far+' The cone has the length L and goes on as a cylinder.',face]});
 }
 const top=clamp(1.15*Math.tan(q.beta),h+.25,2.2),gap=q.beta-c,wedge=(from,to)=>[[.55,from],[.95,from],[.95,to],[.55,to]].map(([s,f])=>[s,s*Math.tan(c+f*gap)]),surface=ray(q,ref,c),behind=ray(q,ref,q.beta),free={...ref,theta:0};
 const box=[[-.3*top,0],[0,0],[1,h],[1,top],[-.3*top,top]],rays=Array.from({length:33},(_,i)=>{const a=q.beta-gap*i/32;return [a,ray(q,ref,a)];}); // the state is the same along every ray from the tip
 return streamProblem(ref,{...name,main:attachedShock(['shock.0']),total:1700,stack:stack(-.3*top,1,top),solution:solutionOf([{state:free,poly:over(box,[0,0],q.beta)},{at:[0,0],rays,poly:over(box,[0,0],q.beta,-1)}]),
  regions:[{name:'1',title:'Region 1',points:[[-.25*top,.05*top],[-.05*top,.05*top],[-.05*top,.6*top],[-.25*top,.6*top]],exact:values(free)},{name:'c',title:'Region c, near the cone surface',points:wedge(.04,.24),exact:values(ray(q,ref,c+.14*gap))},{name:'2',title:'Region 2, outer half of the shock layer',points:wedge(.55,.8),exact:values(ray(q,ref,c+.68*gap))}],
  waves:[shockLine([0,0],[Math.min(1,top/Math.tan(q.beta)),Math.min(top,Math.tan(q.beta))],free,behind,'Shock angle β',{absolute:true})],
  walls:[{title:'Cone surface',line:0,exact:[[0,surface.p],[1,surface.p]]}],forces:{...drag,exact:{CD:2*(surface.p/ref.p-1)/(ref.gamma*ref.M**2)}},
  notes:[face,'The state changes from ray to ray between the shock and the cone. The analytical values are those on the middle ray of each region.',...surface.M<1?[slowed]:[]]});
}

export function airfoilCase(x,ref,q){
 if(!q?.geometry)throw new Error('With these inputs there is no airfoil to calculate. The analytical view says why.');
 const {geometry:{upper,lower,panels},nonlinear:n,linear,trailingEdge:t,alpha,freestream:free}=q,line=side=>side.map(p=>[p.x,p.y]),ok=n.status==='ok',exact=ok&&q.models.includes('nonlinear'),tail=upper.at(-1);
 const name={title:'Airfoil in a supersonic stream',length:'c',angle:alpha,setup:[stream,'Surface: no friction, no heat',away]};
 const height=side=>{const list=ok?n.waves.filter(w=>w.side===side):[],s=side==='Upper'?1:-1,w=list.find(w=>w.kind!=='No wave'),t=Math.tan(w?Math.min(1.2,first(s,w)):mach(ref.M)+s*alpha);return clamp(Math.max(1.3*t,Math.min(.7,1.7*t)),.3,1.8);};
 const high=Math.max(...upper.map(p=>p.y)),low=Math.min(...lower.map(p=>p.y)),room=ok?null:roomFor(ref,...across([...line(upper),...line(lower)],alpha)),box=ok?{start:-.3,end:1.55,top:high+height('Upper'),bottom:low-height('Lower')}:{start:-room.front,end:1.9,top:Math.max(high+1,room.height),bottom:-Math.max(1-low,room.height),grade:room.grade};
 const stack=around({...box,lower:line(lower),upper:line(upper),wake:Math.tan(alpha),sharp:ok?[...n.waves,...t?.status==='ok'?t.waves:[]].filter(w=>w.kind==='Expansion fan').map(w=>w.origin.x):[],
  thin:ok?Math.min(...n.waves.map(w=>[w,n.panels.find(p=>p.id===w.id)]).filter(([w,p])=>p?.length>.08&&w.kind==='Expansion fan').map(([w,p])=>.6*p.length*Math.tan(mach(w.after.M)))):Infinity}),lineOf=side=>side==='Upper'?2:1;
 const q0=q.q,of=(p,i)=>exact?p.p:free.p+q0*linear.panels[i].Cp,list=ok?n.panels:panels;
 const walls=['Upper','Lower'].map(side=>({title:side+' surface',line:lineOf(side),...(exact||q.models.includes('linear'))&&{exact:panels.flatMap((p,i)=>p.side===side?[[p.a.x,of(list[i],i)],[p.b.x,of(list[i],i)]]:[])}}));
 const asked=name=>q.models.includes(name),coefficients=({CL,CD,CM})=>({CL,CD,CM}),force=exact?n:asked('linear')?linear:null,forces={lines:[1,2],to:tail.x,area:1,angle:alpha,moment:.25,...force&&{exact:coefficients(force)},...exact&&asked('linear')&&{others:[{title:'Forces beside the linearized theory',exact:coefficients(linear),more:' linear'}]}};
 // which analytical solution the table and the curves compare with: it is chosen in the inputs and has no effect on the calculation
 const theory=exact?{name:'shock–expansion theory',text:`Analytical: shock–expansion theory${asked('linear')?'; the forces also beside the linearized theory. Both are':','} chosen as the solution method in the inputs. The CFD solution is the same with every method.`}
  :asked('linear')?{name:'linearized theory',text:`Analytical: linearized theory, ${asked('nonlinear')?'because the shock–expansion theory has no solution here':'chosen as the solution method in the inputs'}. The CFD solution is the same with every method.`}:{text:'The shock–expansion theory that is chosen in the inputs has no solution here, so there are no analytical values.'};
 const corners=[['Upper',upper],['Lower',lower]].flatMap(([side,p])=>p.slice(1,-1).filter((b,i)=>Math.abs(Math.atan2(p[i+2].y-b.y,p[i+2].x-b.x)-Math.atan2(b.y-p[i].y,b.x-p[i].x))>1e-6).map(b=>({x:b.x,side})));
 const regions=[],waves=[],rays={1:[],[-1]:[]},edge=t?.status==='ok'?t.waves:[],right=t?.status==='ok'?box.end:tail.x; // without waves at the trailing edge nothing is known behind it
 const solution=exact&&solutionOf([1,-1].flatMap(side=>overWalls({side,front:free,gas:ref,floor:[[box.start,0],...line(side>0?upper:lower),...right>tail.x?[[right,tail.y+Math.tan(t.phi)*(right-tail.x)]]:[]],roof:[box.start,right].map(a=>[a,side>0?box.top:box.bottom]),
  waves:[...n.waves,...edge].filter(w=>w.side===(side>0?'Upper':'Lower')).flatMap(w=>waveAt([w.origin.x,w.origin.y],side,w))})));
 if(exact){
  regions.push({name:'1',title:'Region 1, the stream',points:[[-.26,-.25],[-.05,-.25],[-.05,.25],[-.26,.25]],exact:values(free)});
  for(const w of [...n.waves,...t?.status==='ok'?t.waves:[]]){
   const side=w.side==='Upper'?1:-1,at=[w.origin.x,w.origin.y],p=n.panels.find(p=>p.id===w.id),id=p?w.id:w.id+'+',label=String(airfoilRegionLabel(q,id)),room=p?p.length:.5;
   const drawn=lines(at,side,w,box,p?`Shock at ${w.id}, to the horizontal`:`Shock behind the edge, ${w.side.toLowerCase()} side`);if(drawn.length)rays[side].push(drawn);
   if(w.kind==='No wave'&&p&&p.index)continue;
   if(!p||p.length>.08)regions.push({name:label,title:p?`${/^\d+$/.test(label)?`Region ${label}, panel`:'Panel'} ${w.id}`:`Behind the airfoil, ${w.side.toLowerCase()} side`,points:strip(at,w.after.theta,Math.min(1,opening(side,w)),side,room,p?[.45,.9]:[.5,1],p?[.12,.6]:[.25,.7]),exact:values(w.after)});
  }
  waves.push(...meet(rays[1]),...meet(rays[-1]));
  if(t?.status==='ok')waves.push({kind:'slip',from:[tail.x,tail.y],to:[box.end,tail.y+Math.tan(t.phi)*(box.end-tail.x)]});
 }
 return streamProblem(ref,{...name,...solution&&{solution},theory,main:[...ok?[]:standing.slice(0,1),['CL'],['CD']],coefficient:{p:free.p,q:q0},corners,title:ok?name.title:'Airfoil with a detached shock or subsonic regions',total:ok?2600:3600,...!ok&&{limit:4000,detached:'tip'},stack,regions,waves,walls,forces,
  notes:[...exact?[]:ok?['The analytical values are those of the linearized theory that is chosen in the inputs: surface pressure and forces.']:['The shock–expansion method has no solution here: '+String(n.reason??'').replace(/^\w+: /,'')+' The CFD solution does not need it.'],...ok&&t?.status!=='ok'?['No attached shock can bring the streams above and below together at the trailing edge. The shock there stands in front of the edge and changes the pressure on the last panels, which the analytical values do not contain.']:[],'Forces are per unit span; the moment is taken about the quarter chord, nose up positive.']});
}
