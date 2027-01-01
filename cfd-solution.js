// The analytical solution of a plane flow as plain data that can be read at every place, not only in the regions of the
// table: {states (values in SI units), areas [{s (the number of its state, or the three of a triangle with a state at each
// corner), points}], fans [{at (the corner), rays [[angle, number of the state]…], points}]}. A place in no area is one about
// which the analytical solution says nothing.
import {isentropic,obliqueShock,prandtlMeyer,rad,state} from './physics.js';
import {clipPolygon} from './wave-interaction.js';
import {clamp,values} from './cfd-shapes.js?v=20261231-measures';

const short=p=>p.slice(0,2).map(v=>Number(v.toPrecision(9)));
// a polygon without the places and the slivers that cutting leaves
const clean=poly=>{const size=Math.max(...[0,1].map(k=>{const v=poly.map(p=>p[k]);return Math.max(...v)-Math.min(...v);})),kept=poly.filter((p,i)=>{const q=poly.at(i-1);return Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1])>1e-8*size;});return Math.abs(kept.reduce((sum,p,i)=>{const q=kept.at(i-1);return sum+q[0]*p[1]-p[0]*q[1];},0))>1e-9*size*size?kept.map(short):[];};
// The solution from cells of one state {state, poly}, from fans {at, rays: [[angle, state]…], poly} and from triangles
// {corners: [[x, y, state]…]}
export function solutionOf(cells){
 const states=[],numbers=new Map(),number=s=>{const key=[s.M,s.p,s.T,s.theta??0].map(v=>v.toPrecision(9)).join();if(!numbers.has(key)){numbers.set(key,states.length);states.push(values(s));}return numbers.get(key);};
 const areas=[],fans=[];
 for(const {state,poly=[],at,rays,corners} of cells){
  if(corners){areas.push({s:corners.map(c=>number(c[2])),points:corners.map(short)});continue;}
  const points=clean(poly);if(points.length<3)continue;
  if(rays)fans.push({at,rays:rays.map(([angle,s])=>[angle,number(s)]),points});else areas.push({s:number(state),points});
 }
 return states.length?{states,areas,fans}:undefined;
}
export function together(a,b){
 if(!a||!b)return a??b;const n=a.states.length,on=s=>Array.isArray(s)?s.map(v=>v+n):s+n;
 return {states:[...a.states,...b.states],areas:[...a.areas,...b.areas.map(q=>({...q,s:on(q.s)}))],fans:[...a.fans,...b.fans.map(f=>({...f,rays:f.rays.map(([angle,s])=>[angle,s+n])}))]};
}
// Wave tracking gives strips from one event to the next. The strips of one state become one area here.
export function joined(strips){
 const open=new Map(),out=[],on=(line,p)=>{const [a,b]=line.slice(-2);if(Math.abs((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))<1e-9*(p[0]-a[0])**2)line.pop();line.push(p);},same=(p,q)=>Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1])<1e-9;
 for(const {state,poly:[a,b,c,d]} of strips){
  const last=open.get(state.stateId);if(last&&same(last.low.at(-1),a)&&same(last.high.at(-1),d)){on(last.low,b);on(last.high,c);continue;}
  const next={state,low:[a,b],high:[d,c]};open.set(state.stateId,next);out.push(next);
 }
 return out.map(({state,low,high})=>({state,poly:[...low,...high.reverse()]}));
}
// a net of states as triangles: rows of the same number of places [x, y, state], one row behind the other
export const netOf=rows=>rows.slice(1).flatMap((b,i)=>b.slice(1).flatMap((d,j)=>[[rows[i][j],b[j],d],[rows[i][j],d,rows[i][j+1]]]))
 .filter(([p,q,r])=>Math.abs((q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]))>1e-14).map(corners=>({corners}));

// The state on one ray of a centred expansion fan. In front of it flows the stream `before`; `side` is 1 if the fan leaves
// its corner to the left of the stream (gas above the wall) and −1 for the right. With m² = M² − 1 the Prandtl–Meyer angle and the
// Mach angle give ν + 90° − μ = k·atan(m/k), so the ray gives m at once.
export function rayState(before,side,angle,{gamma:g,R}){
 const {M,T0,p0,theta=0}=before,k=Math.sqrt((g+1)/(g-1)),nu=prandtlMeyer(M,g),turn=nu+Math.PI/2-side*(angle-theta),now=Math.hypot(1,k*Math.tan(turn/k)),{T0T,p0p}=isentropic(now,g);
 return {...state(now,T0/T0T,p0/p0p,g,R),theta:theta-side*(prandtlMeyer(now,g)-nu)};
}
export function fanAt(at,side,first,last,before,gas,poly){ // about one ray for every degree
 const n=Math.ceil(clamp(Math.abs(last-first)/rad(1),12,90));
 return {at,poly,rays:Array.from({length:n+1},(_,i)=>{const angle=first+(last-first)*i/n;return [angle,rayState(before,side,angle,gas)];})};
}

export const over=(poly,[x0,y0],angle,side=1)=>clipPolygon(poly,([x,y])=>side*(Math.cos(angle)*(y-y0)-Math.sin(angle)*(x-x0)));
const mach=s=>s.M>1?Math.asin(1/s.M):Math.PI/2;
// the wave {kind, beta, before, after} that leaves the corner `at`, for `overWalls`
export const waveAt=(at,side,{kind,beta,before,after})=>kind==='No wave'?[]:[{at,before,after,...kind==='Oblique shock'?{first:before.theta+side*beta,last:before.theta+side*beta}:{first:before.theta+side*mach(before),last:after.theta+side*mach(after)}}];
// The flow over a line of walls whose corners send out waves, one behind the other: cells and fans for `solutionOf`. `floor` and
// `roof` are lines of points from the inlet to the outlet, `front` is the stream in front of all waves, and a wave is {at (its
// corner), first and last (the angles of its rays; the same for a shock), before, after}; `side` is −1 for gas below the line.
// Two waves are straight up to the point where they meet. All that this point can change is left out: it lies behind the
// point, between the steepest front that these waves can form and the steepest wave that runs back to the walls.
export function overWalls({floor,roof,waves,front,gas,side=1}){
 const down=([x,y])=>[x,side*y],tilt=s=>({...s,theta:side*(s.theta??0)}),list=waves.map(w=>({at:down(w.at),first:side*w.first,last:side*w.last,before:tilt(w.before),after:tilt(w.after)}));
 const box=[...floor.map(down),...roof.map(down).reverse()],end=Math.max(...box.map(p=>p[0])),behind=(poly,at,angle)=>clipPolygon(over(poly,at,angle,-1),p=>p[0]-at[0]),isFan=w=>w.first-w.last>1e-9;let pieces=[];
 for(let i=0;i<=list.length;i++){
  const last=list[i-1],next=list[i];let poly=box;if(last)poly=behind(poly,last.at,last.last);if(next)poly=over(poly,next.at,next.first);
  pieces.push({state:last?last.after:tilt(front),poly});
  if(next&&isFan(next))pieces.push(fanAt(next.at,1,next.first,next.last,next.before,gas,over(behind(box,next.at,next.first),next.at,next.last)));
 }
 // A shock that runs into a fan becomes steeper there, at most as steep as one shock for the whole turn.
 const alone=({before:s},most)=>{try{return s.theta+obliqueShock(s.M,most-s.theta,gas.gamma).beta+rad(2);}catch{return Math.PI/2;}};
 const steepest=Math.min(Math.PI/2,Math.max(...list.flatMap((w,i)=>{const rest=list.slice(i),most=Math.max(...rest.map(v=>v.after.theta));return [w.first,...rest.some(isFan)&&most>w.before.theta?[alone(w,most)]:[]];})));
 for(let i=1;i<list.length;i++){
  const [a,b]=[list[i-1],list[i]],m=Math.tan(a.last),n=Math.tan(b.first),x=(b.at[1]-a.at[1]+m*a.at[0]-n*b.at[0])/(m-n);if(!(n>m)||!(x>b.at[0]-1e-12)||x>=end)continue;
  const at=[x,a.at[1]+m*(x-a.at[0])],low=Math.max(-Math.PI/2,Math.min(...list.slice(i).flatMap(w=>[w.before,w.after]).map(s=>s.theta-mach(s)))-rad(3));
  pieces=pieces.flatMap(c=>[{...c,poly:over(c.poly,at,steepest)},{...c,poly:over(over(c.poly,at,steepest,-1),at,low,-1)}]).filter(c=>c.poly.length>2);
 }
 return pieces.filter(c=>c.poly.length>2).map(({state,poly,at,rays})=>({poly:poly.map(down),...rays?{at:down(at),rays:rays.map(([angle,s])=>[side*angle,tilt(s)])}:{state:tilt(state)}}));
}
