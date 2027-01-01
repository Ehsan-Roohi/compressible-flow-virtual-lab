// Building blocks of the CFD cases: lines, stacks of bands for the mesh, streams in the scales of the solver, and regions
// and wall pressures of an analytical field for the comparison. A line is a list of points from the inlet to the outlet, or
// {curve:[points]} if it is bent. A stack is {bands:[{lower,upper,below,above,cells}],plates:[{below,from,to}]}; `below` and
// `above` name what is outside a band, either one name or a list of [x from which it holds, name]; 'wall' if left out.
import {areaMach,deg,normalShock,turnAngle} from './physics.js';
import {chokedText} from './cfd-solver.js?v=20261231-measures';

export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// a stream in the scales of the solver: density and sound speed of the reference stream are 1
export const scaled=(s,ref,angle=s.theta??0)=>{const u=s.u/ref.a;return [s.rho/ref.rho,u*Math.cos(angle),u*Math.sin(angle),s.p/(ref.gamma*ref.p)];};
export const values=(s,angle=deg(s.theta??0))=>({M:s.M,p:s.p,T:s.T,rho:s.rho,u:s.u,p0:s.p0,T0:s.T0,angle});

const pointsOf=line=>line.curve??line;
export const heightAt=(line,x)=>{const p=pointsOf(line);let i=1;while(i<p.length-1&&p[i][0]<x)i++;const [a,b]=[p[i-1],p[i]];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);};
// a line cut off at both ends
export const between=(line,from,to)=>[[from,heightAt(line,from)],...line.filter(p=>p[0]>from+1e-9&&p[0]<to-1e-9),[to,heightAt(line,to)]];
const down=([x,y])=>[x,-y],turned=line=>line.curve?{curve:line.curve.map(down)}:line.map(down);

const mirrorBands=turn=>({bands,plates=[],...more})=>({...more,bands:bands.map(({lower,upper,below,above,grade,...band})=>({...band,lower:turn(upper),upper:turn(lower),below:above,above:below,...grade&&{grade:1/grade}})).reverse(),plates:plates.map(p=>({...p,below:bands.length-2-p.below}))});
export const mirrorStack=mirrorBands(turned),mirrorMesh=mirrorBands(lines=>lines.map(line=>line&&line.map(down)));
export const joinStacks=(low,high)=>({bands:[...low.bands,...high.bands],plates:[...low.plates??[],...(high.plates??[]).map(p=>({...p,below:p.below+low.bands.length}))]});
// an analytical solution turned upside down, and moved up
export function flipped(solution,lift=0){
 const turn=([x,y])=>[x,lift-y];
 return {states:solution.states.map(s=>({...s,angle:-s.angle})),areas:solution.areas.map(a=>({...a,points:a.points.map(turn)})),fans:solution.fans.map(f=>({at:turn(f.at),rays:f.rays.map(([angle,s])=>[-angle,s]),points:f.points.map(turn)}))};
}
// a whole case turned upside down
export function mirrored({stack,mesh,regions=[],waves=[],walls=[],zones=[],angle=0,solution,marks,...more}){
 const n=(stack??mesh).bands.length;
 return {...more,...marks&&{marks:{...marks,...marks.slip&&{slip:{above:marks.slip.below.map(down),below:marks.slip.above.map(down),exact:-marks.slip.exact}},...marks.hits&&{hits:marks.hits.map(h=>({...h,line:2*n-1-h.line}))}}},...solution&&{solution:flipped(solution)},angle:-angle,...stack?{stack:mirrorStack(stack)}:{mesh:mirrorMesh(mesh)},...more.outlets&&{outlets:[...more.outlets].reverse()},...more.window&&{window:[more.window[0],-more.window[3],more.window[2],-more.window[1]]},regions:regions.map(r=>({...r,points:r.points.map(down),...r.drawn&&{drawn:r.drawn.map(down)},exact:r.exact&&{...r.exact,angle:-r.exact.angle}})),
  waves:waves.map(w=>({...w,from:down(w.from),to:down(w.to),exact:w.absolute?w.exact:-w.exact})),walls:walls.map(w=>({...w,line:2*n-1-w.line})),
  zones:zones.map(({band,state:[r,u,v,p],...z})=>({...z,band:n-1-band,state:[r,u,-v,p]}))};
}

const nameAt=(names,x)=>Array.isArray(names)?names.findLast(([from])=>from<=x)?.[1]??'wall':names??'wall';
// Where a wall turns away from the gas by more than 6°; `side` is 1 for gas above the line and −1 below it.
const slope=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
// how much larger the last of `n` cells on a length is than the first one, if that has the size `first`
export const growth=(length,n,first)=>{let a=1,b=1e8;for(let i=0;i<60;i++){const g=Math.sqrt(a*b);if(length*(g**(1/n)-1)/(g-1)>first)a=g;else b=g;}return a;};
export const bends=(line,names,side)=>line.curve?[]:line.filter((p,i)=>i&&i<line.length-1&&side*(slope(line[i-1],p)-slope(p,line[i+1]))>.1&&nameAt(names,p[0]+1e-9)==='wall').map(p=>p[0]);
const fine=6; // size of the largest column over the one beside such a corner, where the gas expands within a few cells
// The mesh description with cells of about the same size: `total` cells on the coarsest mesh. The columns are finer beside
// corners at which the gas expands: those of the walls and the `sharp` ones of the stack.
export function meshOf({bands,plates=[],zones=[],total=1800,axisymmetric=false,sharp=[]}){
 const ends=line=>line.curve?[line.curve[0][0],line.curve.at(-1)[0]]:line.map(p=>p[0]),changes=(names,line)=>{const [a,b]=[ends(line)[0],ends(line).at(-1)];return Array.isArray(names)?names.map(n=>n[0]).filter(x=>x>a&&x<b):[];};
 const marks=[...bands.flatMap(b=>[...ends(b.lower),...ends(b.upper),...changes(b.below,b.lower),...changes(b.above,b.upper)]),...[...plates,...zones].flatMap(p=>[p.from,p.to])].sort((a,b)=>a-b),size=marks.at(-1)-marks[0];
 const corners=[...sharp,...bands.flatMap(b=>[...bends(b.lower,b.below,1),...bends(b.upper,b.above,-1)])],corner=x=>corners.some(c=>Math.abs(c-x)<1e-6*size);
 const breaks=marks.reduce((list,x)=>list.length&&x-list.at(-1)<1e-6*size?list:[...list,x],[]).flatMap((x,i,all)=>corner(x)&&i<all.length-1&&corner(all[i+1])?[x,(x+all[i+1])/2]:[x]),index=x=>breaks.reduce((best,b,i)=>Math.abs(b-x)<Math.abs(breaks[best]-x)?i:best,0);
 const groups=breaks.slice(1).map((b,i)=>[breaks[i],b]),range=band=>[index(ends(band.lower)[0]),index(ends(band.lower).at(-1))];
 const heights=bands.map(band=>{const [from,to]=range(band);return groups.slice(from,to).reduce((s,[a,b])=>s+(b-a)*(heightAt(band.upper,(a+b)/2)-heightAt(band.lower,(a+b)/2)),0)/(breaks[to]-breaks[from]);}),height=heights.reduce((a,b)=>a+b,0);
 const rows=clamp(Math.sqrt(total*height/size),14,48),counts=bands.map((band,i)=>band.cells??Math.max(band.least??5,Math.round(rows*heights[i]/height)));
 const columns=clamp(Math.round(total/counts.reduce((a,b)=>a+b,0)),40,170);
 const piece=(line,[a,b])=>line.curve?Array.from({length:25},(_,i)=>{const x=a+(b-a)*i/24;return [x,heightAt(line,x)];}):[[a,heightAt(line,a)],[b,heightAt(line,b)]];
 // Gas that has gone around a corner is resolved by rows of cells that lie closer to a wall with nothing opposite to it.
 const alone=names=>names===undefined?false:!(Array.isArray(names)?names.some(([,name])=>name==='wall'):names==='wall'),layer=({lower,upper,below,above,grade})=>grade??(bends(lower,below,1).length&&alone(above)?5:bends(upper,above,-1).length&&alone(below)?.2:undefined);
 const finer=(grade,height,n,thin)=>{const g=Math.max(grade,1/grade,Math.min(60,growth(height,n,thin/4)));return grade>1?g:1/g;}; // four rows of cells in a thin layer
 return {axisymmetric,columns:groups.map(([a,b])=>({cells:Math.max(3,Math.round(columns*(b-a)/size)),...corner(a)?{grade:fine}:corner(b)?{grade:1/fine}:{}})),plates:plates.map(p=>({below:p.below,from:index(p.from),to:index(p.to)})),
  bands:bands.map((band,i)=>{
   const [from,to]=range(band),each=f=>groups.map((g,k)=>k>=from&&k<to?f(g):null);
   return {cells:counts[i],from,to,lower:each(g=>piece(band.lower,g)),upper:each(g=>piece(band.upper,g)),below:each(([a,b])=>nameAt(band.below,(a+b)/2)),above:each(([a,b])=>nameAt(band.above,(a+b)/2)),...band.inlet&&{inlet:band.inlet},...band.outlet&&{outlet:band.outlet},...layer(band)&&{grade:Number.isFinite(band.thin)?finer(layer(band),heights[i],counts[i],band.thin):layer(band)}};
  }),zones:zones.map(z=>({band:z.band,from:index(z.from),to:index(z.to),state:z.state}))};
}
// The problem of a supersonic stream through a stack: the inlet stream fixes the scales and fills the gas at the start.
// a stream behind an attached shock that is slower than sound
export const slowed='Behind the shock the gas is slower than sound. The end of the calculated region then acts on the whole flow, so these values are less certain than those of a supersonic flow.';
export function streamProblem(ref,{stack,mesh:own,zones=[],total,axisymmetric,angle=0,patches={},...more}){
 const free=scaled(ref,ref,angle),{zones:start,...mesh}=own??meshOf({...stack,zones,total,axisymmetric});
 return {gamma:ref.gamma,ref,mesh,patches:{inlet:{type:'fixed',state:free},free:{type:'fixed',state:free},outlet:{type:'open'},open:{type:'open'},symmetry:{type:'wall'},...patches},start:free,limit:3000,...start&&{zones:start},...more};
}

const twice=p=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1];},0);
const centre=p=>{const t=twice(p);return [0,1].map(k=>p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+(a[k]+b[k])*(a[0]*b[1]-b[0]*a[1]);},0)/(3*t));};
export const inside=([x,y],list)=>{let odd=false;for(let i=0,j=list.length-1;i<list.length;j=i++){const [a,b]=list[i],[c,d]=list[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd;}return odd;};
const toEdge=([x,y],list)=>Math.min(...list.map(([a,b],i)=>{const [c,d]=list[(i+1)%list.length],l=(c-a)**2+(d-b)**2,t=l?clamp(((x-a)*(c-a)+(y-b)*(d-b))/l,0,1):0;return Math.hypot(x-a-t*(c-a),y-b-t*(d-b));}));
// Regions of constant state from the cells [{name,poly,state}] of an analytical field: the largest cell of each name,
// drawn in from its edges so that no smeared shock falls into it. Regions with less `room` than that are left out.
export function regionsOf(cells,room,most=6){
 const best=new Map();
 for(const c of cells){const size=Math.abs(twice(c.poly))/2;if(size>(best.get(c.name)?.size??0))best.set(c.name,{...c,size});}
 return [...best.values()].filter(c=>{c.at=centre(c.poly);return inside(c.at,c.poly)&&toEdge(c.at,c.poly)>room;}).sort((a,b)=>b.size-a.size).slice(0,most).sort((a,b)=>String(a.name).localeCompare(String(b.name),undefined,{numeric:true}))
  .map(({name,state,poly,at:[x,y]})=>({name:String(name),title:`Region ${name}`,points:poly.map(p=>[x+.6*(p[0]-x),y+.6*(p[1]-y)]),exact:values(state)}));
}
// What is looked for in the field beside its regions, as `marks` of a problem: {slip:{above,below (areas on both sides of a slip
// line), exact (its angle)}, hits:[{line (the wall), levels (the pressures there before and behind), exact, title}] for shocks
// that meet a wall, recovery:[{region, title}] for the stagnation pressure that is left}.
// The areas with an edge on the slip line that begins at `origin`, drawn in from their edges like the regions:
export function besideSlip(cells,origin,angle,room=0){
 const xs=cells.flatMap(c=>c.poly.map(p=>p[0])),size=Math.max(...xs)-Math.min(...xs),m=Math.tan(angle*Math.PI/180),off=([x,y])=>y-origin[1]-m*(x-origin[0]),on=cells.filter(({poly})=>{const x=poly.filter(p=>Math.abs(off(p))<1e-6*size&&p[0]>origin[0]-1e-6*size).map(p=>p[0]);return Math.max(...x)-Math.min(...x)>1e-3*size;});
 const side=sign=>regionsOf(on.filter(c=>sign*off(centre(c.poly))>0).map(c=>({...c,name:'side'})),room,1)[0]?.points,above=side(1),below=side(-1);
 return above&&below?{marks:{slip:{above,below,exact:angle}},main:[['slip.angle','Angle of the slip line'],['slip.p','Pressure difference across the slip line']]}:{};
}
// The places where shocks of a channel are reflected from its walls [[line, points]…]; `waves` have their two ends and the
// pressures on both sides, and the reflected shock begins where the other one ends.
export function reflections(waves,walls){
 const shocks=waves.filter(w=>w.kind==='shock'&&w.levels),size=walls[0][1].at(-1)[0]-walls[0][1][0][0],same=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-6*size;
 const hits=shocks.flatMap(w=>{const on=walls.find(([,points])=>Math.abs(heightAt(points,w.to[0])-w.to[1])<1e-6*size),back=on&&shocks.find(q=>q!==w&&same(q.from,w.to));return back?[{line:on[0],levels:[w.levels[0],back.levels[1]],exact:w.to[0]}]:[];}).sort((a,b)=>a.exact-b.exact).slice(0,3);
 return hits.map((h,i)=>({...h,title:`${hits.length>1?`Reflection ${i+1}, place on`:'Place where the shock meets'} the ${h.line?'upper':'lower'} wall`}));
}
// the state behind everything, for cases without another quantity that stands for them; nothing where only the stream is known
export function lastState(regions=[]){
 const x=({points})=>points.reduce((s,p)=>s+p[0],0)/points.length,last=regions.reduce((a,b)=>!a||x(b)>x(a)?b:a,null);
 return last&&last.name!=='1'?[[`${last.name}.M`,`Mach number, region ${last.name}`],[`${last.name}.p`,`Static pressure, region ${last.name}`]]:[];
}
// analytical pressure along a wall from the cells of a field; `side` is 1 for gas above the wall, −1 below it
export function wallPressure(cells,points,side){
 const out=[],size=points.at(-1)[0]-points[0][0];
 for(let i=1;i<points.length;i++)for(let k=0;k<160;k++){
  const t=(k+.5)/160,[a,b]=points[i-1],[c,d]=points[i],x=a+t*(c-a),cell=cells.find(q=>inside([x,b+t*(d-b)+side*1e-5*size],q.poly));if(!cell)continue;
  const p=cell.state.p,last=out.at(-1);if(last&&Math.abs(last[1]-p)<1e-6*p&&out.at(-2)?.[1]===last[1])last[0]=x;else{if(last&&x-last[0]<.05*size)last[0]=x;out.push([x,p]);}
 }
 return out;
}
// How far a stream gets through a passage that narrows: up to the area that its mass flow needs at the stagnation pressure
// left behind the shocks. Where the analytical field ends, the last pressure is taken, or a guess. If that turns out to be
// too narrow, `margin` grows step by step up to and beyond the area that the stream also passes behind a normal shock.
function passable(lower,upper,ref,cells,margin){
 const from=lower[0][0],to=lower.at(-1)[0],gap=x=>heightAt(upper,x)-heightAt(lower,x),entry=gap(from),least=entry/areaMach(ref.M,ref.gamma),spans=cells.map(c=>[Math.min(...c.poly.map(p=>p[0])),Math.max(...c.poly.map(p=>p[0])),c.state.p0/ref.p0]),behind=normalShock(ref.M,ref.gamma).p0,guess=Math.max(.85,behind),room=entry-least/behind,sure=entry-.75*room,spare=cells.length?1.12:1.04,part=Math.max(0,(margin-1.12)/.45);let left=1;
 for(let i=1;i<=400;i++){
  const x=from+(to-from)*i/400,here=spans.filter(([a,b])=>a<=x&&x<=b);left=here.length?here.reduce((s,c)=>s+c[2],0)/here.length:Math.min(left,guess);
  if(gap(x)<entry&&gap(x)<(part>1.01?entry-.4*room:(1-part)*spare*least/left+part*sure))return x;
 }
 return to;
}
// The walls begin at x = 0. If the run shows that the stream does not pass, it is tried again with a larger margin.
export function reach(lower,upper,...more){
 const end=passable(lower,upper,...more);if(end<.05*(heightAt(upper,0)-heightAt(lower,0)))throw new Error(chokedText);
 return end;
}
// a line up to x = `to`, and from there on along the stream
export const levelled=(line,to,more,slope=0)=>{const list=between(line,line[0][0],to),[x,y]=list.at(-1);return [...list,[x+more,y+slope*more]];};
export const shorter='The walls close in too far for this stream to pass. They end before the passage would choke, and go on level there.';
// The area that a shock needs which stands off a body of the length `size`: how far it begins in front of the tip, and its
// height. The shock is placed after Moeckel, NACA TN 1921 (1949), with `half` the height of the body across the stream and
// the distance `shoulder` from the tip to its widest place; the area reaches some way beyond it.
export function roomFor({M,gamma:g},half,shoulder,{round=false,size=1}={}){
 const m=M*M,b=Math.sqrt(m-1),sonic=Math.asin(Math.sqrt(((g+1)*m-(3-g)+Math.sqrt((g+1)*((g+1)*m*m-2*(3-g)*m+g+9)))/(4*g*m))),turn=turnAngle(M,sonic,g); // the shock behind which the flow is just sonic
 const k=Math.sqrt((b*Math.tan(sonic))**2-1),mean=Math.atan(Math.hypot((round?1.5:2)*k,1)/b),share=Math.cos(turn)/(areaMach(M,g)*normalShock(M*Math.sin(mean),g).p0);
 const high=half*(1-share)**(round?-.5:-1),ahead=high*(b*(b*Math.tan(sonic)-k)+Math.tan(turn))-half*Math.tan(turn)-shoulder;
 if(!(ahead<6*size))throw new Error('The stream is hardly faster than sound here. The shock would stand too far in front of the body for a mesh of this size.');
 return {ahead:Math.max(0,ahead),front:Math.max(.5*size,Math.min(1.5,1.15+.06/(M-1))*(ahead+shoulder)-shoulder+.3*size),height:1.6*high,grade:clamp(1.9*high/half,2.5,60)};
}
export const shockLine=(from,to,before,after,title,more)=>({kind:'shock',from,to,title,exact:deg(Math.atan2(to[1]-from[1],to[0]-from[0])),levels:[before.p,after.p],...more});
