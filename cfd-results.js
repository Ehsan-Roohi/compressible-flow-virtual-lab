// What is read from a CFD field: states in the regions, shock angles and the pressure along the walls, each beside the
// analytical value. A field is {mesh,r,u,v,p,wallPressure,balance} in the scales of the solver.
import {deg,normalShock} from './physics.js';
import {clamp,inside} from './cfd-shapes.js?v=20261231-measures';

// a state of the solver in SI units
export function physical([r,u,v,p],{gamma:g,ref}){
 const a=Math.sqrt(g*p/r),q=Math.hypot(u,v),M=q/a,k=1+(g-1)/2*M*M;
 return {M,p:p*g*ref.p,T:g*p/r*ref.T,rho:r*ref.rho,u:q*ref.a,p0:p*g*ref.p*k**(g/(g-1)),T0:g*p/r*ref.T*k,angle:deg(Math.atan2(v,u))};
}
// mean values of the sections along a passage: [[x, state in SI units]…]; with the mean states on the open sides
// (field.balance) it begins at the inlet and ends at the outlet
export function sectionProfile(field,problem){
 const {mesh}=field,states=field.balance?.states,out=[],lists=[field.r,field.u,field.v,field.p];
 const last=problem.passage?mesh.ends[problem.passage]:mesh.ni; // behind a nozzle the jet begins
 for(let i=0;i<last;i++){
  const sum=[0,0,0,0];let x=0,all=0;
  for(const part of mesh.parts)if(part.start[i]>=0)for(let c=part.start[i];c<part.start[i]+part.nj;c++){const w=mesh.volume[c];all+=w;x+=w*mesh.cx[c];lists.forEach((f,k)=>sum[k]+=w*f[c]);}
  out.push([x/all,physical(sum.map(s=>s/all),problem)]);
 }
 const {columns,bands:[{lower}]}=problem.mesh;
 if(states?.inlet)out.unshift([lower[0][0][0],physical(states.inlet,problem)]);
 if(states?.outlet&&last===mesh.ni)out.push([lower[columns.length-1].at(-1)[0],physical(states.outlet,problem)]);
 return out;
}
// The states in the last cells before the exit, from the centreline (at 0) to the wall (at 1): [{at, M, angle}]. The gas flows
// along both, so the list begins without an angle and ends with that of the wall.
export function exitProfile({mesh,r,u,v,p},problem){
 const [{start,nj,X,Y}]=mesh.parts,i=mesh.ni-1,node=(k,j)=>k*(nj+1)+j,mean=j=>(Y[node(i,j)]+Y[node(i+1,j)])/2,low=mean(0),high=mean(nj);
 const list=Array.from({length:nj},(_,j)=>{const c=start[i]+j,{M,angle}=physical([r[c],u[c],v[c],p[c]],problem);return {at:(mesh.cy[c]-low)/(high-low),M,angle};}),wall=deg(Math.atan2(Y[node(i+1,nj)]-Y[node(i,nj)],X[node(i+1,nj)]-X[node(i,nj)]));
 return [{at:0,M:list[0].M,angle:0},...list,{at:1,M:list.at(-1).M,angle:wall}];
}
// the state at one place of such a list
function sectionAt(list,x){
 const n=list.length;let i=1;while(i<n-1&&list[i][0]<x)i++;
 const [a,b]=[list[i-1],list[i]],t=clamp((x-a[0])/(b[0]-a[0]),0,1);
 return Object.fromEntries(Object.keys(a[1]).map(k=>[k,a[1][k]+t*(b[1][k]-a[1][k])]));
}
// The mean state of the cells whose centre lies in a polygon, weighted with their area. Cells whose pressure is more than a
// tenth away from the usual one there are left out: they belong to a shock that reaches into the region.
export function meanState(field,points){
 const {mesh,p}=field,sum=[0,0,0,0],cells=[];let area=0,half=0,k=-1;
 for(let c=0;c<mesh.cells;c++)if(inside([mesh.cx[c],mesh.cy[c]],points)){cells.push(c);half+=mesh.plane[c]/2;}
 if(!cells.length)return null;
 const sorted=[...cells].sort((a,b)=>p[a]-p[b]);while(half>0&&k<sorted.length-1)half-=mesh.plane[sorted[++k]];
 const usual=p[sorted[k]];
 for(const c of cells)if(Math.abs(p[c]-usual)<=.1*usual){const w=mesh.plane[c];area+=w;[field.r,field.u,field.v,p].forEach((f,k)=>sum[k]+=w*f[c]);}
 return sum.map(s=>s/area);
}
// The angle of a shock to the horizontal. In every column of cells (every row for a steep shock) the point is taken where
// the pressure is midway between both sides, near the line `from`–`to`; the angle is that of the straight line through them.
// A jump that begins far below the pressure in front of this shock, or ends far above that behind it, is another one; only
// behind the shock of a cone the pressure goes on rising.
export function shockAngle(field,{from,to,part:reach=.85},low,high){
 const {mesh}=field,middle=(low+high)/2,room=.5*(high-low),dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy),steep=Math.abs(dy)>1.2*Math.abs(dx);let points=[];
 const search=(part,count,cell)=>{
  let best=null;
  for(let k=1;k<count;k++){
   const c=cell(k-1),d=cell(k),a=field.p[c],b=field.p[d];if((a-middle)*(b-middle)>0||a===b)continue;
   const far=[field.p[cell(Math.max(0,k-4))],field.p[cell(Math.min(count-1,k+3))]];if(Math.min(...far)<low-room||!mesh.axisymmetric&&Math.max(...far)>high+room)continue;
   const f=(middle-a)/(b-a),x=mesh.cx[c]+f*(mesh.cx[d]-mesh.cx[c])-from[0],y=mesh.cy[c]+f*(mesh.cy[d]-mesh.cy[c])-from[1],along=(x*dx+y*dy)/length**2,side=(x*dy-y*dx)/length,off=Math.abs(side);
   if(off<.07*length&&!(off>=best?.off))best={x,y,off,side,along};
  }
  if(best?.along>.2&&best.along<reach)points.push(best);
 };
 for(const part of mesh.parts)
  if(steep)for(let j=0;j<part.nj;j++)search(part,part.to-part.from,k=>part.start[part.from+k]+j);
  else for(let i=part.from;i<part.to;i++)search(part,part.nj,k=>part.start[i]+k);
 const usual=points.map(p=>p.side).sort((a,b)=>a-b)[points.length>>1];points=points.filter(p=>Math.abs(p.side-usual)<.02*length);
 const reached=points.map(p=>p.along);if(points.length<4||Math.max(...reached)-Math.min(...reached)<.2)return NaN;
 const n=points.length,mx=points.reduce((s,p)=>s+p.x,0)/n,my=points.reduce((s,p)=>s+p.y,0)/n;let xx=0,xy=0,yy=0;
 for(const p of points){xx+=(p.x-mx)**2;xy+=(p.x-mx)*(p.y-my);yy+=(p.y-my)**2;}
 const angle=Math.atan2(2*xy,xx-yy)/2,off=Math.sqrt(points.reduce((s,p)=>s+((p.x-mx)*Math.sin(angle)-(p.y-my)*Math.cos(angle))**2,0)/n);
 return off>.01*length?NaN:deg(angle); // points that do not lie on a line belong to more than one wave
}
// A jump in a row of values [[x, value]…], one of every cell, from `before` to `after`. It stands where the values pass the
// middle between both, and it is as wide as the way from 10 to 90 % of it. The way is followed outwards from the middle: farther
// away the values may come through these levels once more. Of several jumps the one nearest to `near` is taken, or the last one.
// Returns {place, from and to (where 10 and 90 % are), width, cells (the width counted in cells)}, or null without a jump; the
// width is NaN if the values never come to one of the levels.
export function jumpOf(list,[before,after],near){
 const part=i=>(list[i][1]-before)/(after-before),between=(i,f)=>{const [a,b]=[part(i-1),part(i)];return i-1+(f-a)/(b-a);},x=k=>{if(k!==k)return NaN;const i=Math.min(list.length-2,Math.floor(k));return list[i][0]+(k-i)*(list[i+1][0]-list[i][0]);};let at=0,place=NaN;
 for(let i=1;i<list.length;i++)if(part(i-1)<=.5&&part(i)>.5){const here=x(between(i,.5));if(near===undefined||!at||Math.abs(here-near)<Math.abs(place-near)){at=i;place=here;}}
 if(!at)return null;
 let i=at,k=at;while(i>0&&part(i-1)>.1&&part(i-1)<=.5)i--;while(k<list.length&&part(k)<.9&&part(k)>.5)k++;
 const from=i>0&&part(i-1)<=.1?between(i,.1):NaN,to=k<list.length&&part(k)>=.9?between(k,.9):NaN,width=Math.abs(x(to)-x(from));
 return {place,from:x(from),to:x(to),width,cells:to-from};
}
// The normal shocks of a passage: where the analytical mean values jump, with the pressures on both sides
export const shocksIn=({section})=>(section?.exact??[]).flatMap(([x,s],i,all)=>{const [a,b]=all[i-1]??[];return i&&i<all.length-1&&Math.abs(x-a)<1e-9&&s.p>1.001*b.p?[{x,levels:[b.p,s.p]}]:[];});
// the jump of the mean pressure of the sections at such a shock
export const shockIn=(profile,{levels})=>jumpOf(profile.map(([x,s])=>[x,s.p]),levels);
// A bent shock is spread over more cells in the mean of the sections than in one row: its width in the row along the axis
export function cellsOnAxis({mesh,r,u,v,p},problem,{x,levels}){
 const [part]=mesh.parts,last=Math.min(part.to,problem.passage?mesh.ends[problem.passage]:mesh.ni),row=[];if(part.nj<2)return undefined;
 for(let i=part.from;i<last;i++){const c=part.start[i];row.push([mesh.cx[c],physical([r[c],u[c],v[c],p[c]],problem).p]);}
 return jumpOf(row,levels,x)?.cells;
}
// how far a detached shock stands in front of the tip or the corner at x = 0, on the row of cells that leads to it
function shockDistance({mesh,p},{gamma:g,ref}){
 let row=null;
 for(const part of mesh.parts)for(const j of [0,part.nj-1]){
  const cells=[];for(let i=part.from;i<part.to&&mesh.cx[part.start[i]+j]<0;i++)cells.push(part.start[i]+j);
  const off=Math.abs(mesh.cy[cells.at(-1)]);if(!(off>=row?.off))row={off,cells};
 }
 const middle=(1+normalShock(ref.M,g).p)/2/g,i=row.cells.findIndex((c,k)=>k&&p[c]>middle),[a,b]=[row.cells[i-1],row.cells[i]];
 return i>0?-(mesh.cx[a]+(mesh.cx[b]-mesh.cx[a])*(middle-p[a])/(p[b]-p[a])):NaN;
}
// Forces of the pressure above that of the stream on the walls `lines` of a body, up to x = `to`: coefficients with the
// dynamic pressure of the stream and the reference area; the moment about `moment` on the chord, nose up positive.
export function forcesOn(field,{gamma:g,ref,forces:{lines,to,area,angle,moment=0}}){
 const {mesh}=field,q=.5*ref.M**2*area;let x=0,y=0,m=0;
 for(let e=0;e<mesh.edges;e++){
  if(mesh.patch[e]||!lines.includes(mesh.line[e]))continue;
  const {nj,X,Y}=mesh.parts[mesh.line[e]>>1],k=mesh.column[e]*(nj+1)+(mesh.line[e]&1?nj:0),mx=(X[k]+X[k+nj+1])/2,my=(Y[k]+Y[k+nj+1])/2;if(mx>to)continue;
  const f=(field.wallPressure[e]-1/g)*mesh.earea[e]/q,fx=f*mesh.ex[e],fy=f*mesh.ey[e];x+=fx;y+=fy;m+=my*fx-(mx-moment)*fy;
 }
 return {CL:y*Math.cos(angle)-x*Math.sin(angle),CD:x*Math.cos(angle)+y*Math.sin(angle),CM:m};
}
// pressure in Pa along one wall, from the inlet to the outlet
export function wallProfile(field,problem,line){
 const {mesh}=field,out=[];
 for(let e=0;e<mesh.edges;e++)if(mesh.line[e]===line&&(!mesh.patch[e]||mesh.names[mesh.patch[e]]==='symmetry')&&mesh.earea[e])out.push([mesh.cx[mesh.ec[e]],field.wallPressure[e]*problem.gamma*problem.ref.p]);
 return out.sort((a,b)=>a[0]-b[0]);
}
export const properties=[['M','Mach number',''],['p','Static pressure','kPa',1000],['T','Static temperature','K'],['rho','Density','kg/m³'],['u','Flow speed','m/s'],['p0','Stagnation pressure','kPa',1000],['T0','Stagnation temperature','K'],['angle','Flow angle θ','°']];
// the pressure in the exit of a nozzle over that of the still gas behind it; the jet alone begins with the state of the exit
export const exitRatio=(field,problem)=>(problem.passage?sectionAt(sectionProfile(field,problem),1):physical(field.balance.states.inlet,problem)).p/problem.around;
// The table: groups of rows {id,key,label,unit,cfd,exact}. `exact` is left out where there is no analytical value; if it is 0, a
// difference is given in percent of `of`. The id tells one row of the table from all others: `main` of a problem lists the most
// important ones, with the names under which they stand alone.
export function comparison(problem,field){
 const groups=[],regions=problem.regions??[],few=regions.length<4,{slip,hits=[],recovery=[]}=problem.marks??{},across=problem.length==='m'?'m':`x/${problem.length}`,far=problem.length==='m'?'m':problem.length;
 for(const region of regions){
  const mean=meanState(field,region.points);if(!mean)continue;
  const s=physical(mean,problem);
  groups.push({title:region.title,rows:properties.filter(([key])=>(few?key!=='T0':['M','p','T','angle'].includes(key))&&(key!=='angle'||Math.abs(region.exact?.angle??1)>1e-9)).map(([key,label,unit,by=1])=>({id:`${region.name}.${key}`,key,label,unit,cfd:s[key]/by,exact:region.exact&&region.exact[key]/by}))});
 }
 if(slip){ // both sides have the same direction and the same pressure
  const [a,b]=[slip.above,slip.below].map(points=>{const mean=meanState(field,points);return mean&&physical(mean,problem);});
  if(a&&b)groups.push({title:'Slip line',rows:[{id:'slip.angle',key:'angle',label:'Angle to the horizontal',unit:'°',cfd:(a.angle+b.angle)/2,exact:slip.exact},{id:'slip.p',key:'dp',label:'Pressure above minus below',unit:'kPa',pressureDifference:true,cfd:(a.p-b.p)/1000,exact:0,of:(a.p+b.p)/2000}]});
 }
 const met=hits.map(({line,levels,exact,title},i)=>({id:`hit.${i}`,key:'hit',label:title,unit:across,cfd:jumpOf(wallProfile(field,problem,line),levels,exact)?.place,exact})).filter(r=>Number.isFinite(r.cfd));if(met.length)groups.push({title:'Shock at the wall',rows:met});
 const left=recovery.flatMap(({region,title},i)=>{const at=regions.find(r=>r.name===region),mean=at&&meanState(field,at.points);return mean?[{id:`recovery.${i}`,key:'recovery',label:title,unit:'',cfd:physical(mean,problem).p0/problem.ref.p0,exact:at.exact&&at.exact.p0/problem.ref.p0}]:[];});if(left.length)groups.push({title:'Stagnation pressure recovery',rows:left});
 if(problem.forces){
  const f=forcesOn(field,problem),{exact={},moment}=problem.forces;
  for(const {title,exact:of,more=''} of [{title:'Forces',exact},...problem.forces.others??[]])groups.push({title,rows:[['CL','Lift coefficient',Math.abs(problem.forces.angle)>1e-9||moment!==undefined],['CD','Wave drag coefficient',true],['CM','Moment coefficient',moment!==undefined]].filter(r=>r[2]).map(([key,label])=>({id:key+more,key,label,unit:'',cfd:f[key],exact:of[key]}))});
 }
 if(problem.detached){const cfd=shockDistance(field,problem);if(Number.isFinite(cfd))groups.push({title:'Detached shock',rows:[{id:'distance',key:'x',label:`Distance in front of the ${problem.detached}`,unit:problem.length,cfd}]});}
 const along=(problem.section||problem.stations)&&sectionProfile(field,problem);
 if(problem.stations){
  for(const {title,x,exact} of problem.stations){ const s=sectionAt(along,x);groups.push({title,rows:properties.filter(([key])=>['M','p','T','u','p0'].includes(key)||key==='T0'&&problem.heated).map(([key,label,unit,by=1])=>({id:`${title}.${key}`,key,label,unit,cfd:s[key]/by,exact:exact&&exact[key]/by}))});}
 }
 if(problem.exitSection){
  const list=exitProfile(field,problem),M=list.map(q=>q.M),far=list.reduce((a,b)=>Math.abs(b.angle)>Math.abs(a.angle)?b:a).angle;
  groups.push({title:'Exit, from the centreline to the wall',rows:[['low','Lowest Mach number',Math.min(...M)],['high','Highest Mach number',Math.max(...M)]].map(([id,label,cfd])=>({id:`exit.${id}`,key:'exit',label,unit:'',cfd,exact:problem.exitSection.M})).concat({id:'exit.angle',key:'exit',label:'Largest flow angle to the axis',unit:'°',cfd:far,exact:0})});
 }
 for(const [i,shock] of shocksIn(problem).entries()){ // a normal shock in a passage; in a straight duct it may stand anywhere
  const {place,width,cells}=shockIn(along,shock)??{place:NaN,width:NaN,cells:NaN},rows=[{id:`normal.${i}.x`,key:'x',label:'Place of the shock',unit:across,cfd:place,exact:shock.x},{id:`normal.${i}.width`,key:'width',label:'Width, 10 to 90 % of the pressure jump',unit:far,cfd:width,exact:0},{id:`normal.${i}.cells`,key:'cells',label:'This width in cells',unit:'cells',cfd:cells},{id:`normal.${i}.axis`,key:'cells',label:'Width on the axis',unit:'cells',cfd:cellsOnAxis(field,problem,shock)}].filter(r=>Number.isFinite(r.cfd)&&!(r.key==='x'&&problem.centred));
  if(rows.length)groups.push({title:'Normal shock',rows});
 }
 if(problem.jet&&field.balance)groups.push({title:'Jet',rows:[{id:'jet',key:'ratio',label:'Exit pressure over back pressure pₑ/pᵦ',unit:'',cfd:exitRatio(field,problem),exact:problem.jet.exact}]});
 if(problem.flow&&field.balance)groups.push({title:'Whole passage',rows:[{id:'flow',key:'flow',label:'Mass flow rate',unit:'kg/s',cfd:field.balance.inlet*problem.flow.unit,exact:problem.flow.exact}]});
 const scale=problem.gamma*problem.ref.p,shocks=(problem.waves??[]).filter(w=>w.title).map((w,i)=>{const angle=shockAngle(field,w,...w.levels.map(p=>p/scale));return {id:`shock.${i}`,key:'shock',label:w.title,unit:'°',cfd:w.absolute?Math.abs(angle):angle,exact:w.exact};}).filter(w=>Number.isFinite(w.cfd));
 if(shocks.length)groups.push({title:'Shocks',rows:shocks});
 return groups;
}
// Behind a strong expansion the gas is thin and cold, and the cells may miss its state. A warning that names the regions where
// it does: the Mach number is high, comes out more than 3 % too low, and stagnation pressure is lost on the way.
export function thinGas(groups,{gamma:g}){
 const parts=[...new Set(groups.filter(({rows})=>{
  const [M,p]=['M','p'].map(key=>rows.find(r=>r.id?.endsWith(`.${key}`)));if(!(p&&M?.exact>3.5&&M.cfd<.97*M.exact))return false;
  return p.cfd/p.exact*((1+(g-1)/2*M.cfd**2)/(1+(g-1)/2*M.exact**2))**(g/(g-1))<.9;
 }).map(({title})=>title.replace(/,.*/,'')))];
 return parts.length?`Behind a strong expansion the gas is thin and cold, and nearly all of its energy is motion. Small errors at the corner then change its Mach number, temperature and pressure a lot. The CFD values are not accurate in ${parts.length>1?'these parts':'this part'} of the table: ${parts.join(', ')}. More cells bring them closer.`:'';
}
// The rows that stand for themselves in the card of the results: those that `main` names, [id, its name there] each
export const mainRows=(main=[],groups)=>main.flatMap(([id,label])=>{const row=groups.flatMap(g=>g.rows).find(r=>r.id===id);return row?[{...row,label:label??row.label}]:[];});
