// What is read from a CFD field: states in the regions, shock angles and the pressure along the walls, each beside the
// analytical value. A field is {mesh,r,u,v,p,wallPressure,balance} in the scales of the solver.
import {deg,normalShock} from './physics.js';
import {clamp,inside} from './cfd-shapes.js?v=20261231-compare';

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
// where the mean pressure of the sections crosses the middle between the values on both sides of a shock
function shockPlace(list,[low,high]){
 const middle=(low+high)/2,i=list.findLastIndex(([,s],k)=>k&&s.p>middle&&list[k-1][1].p<=middle);if(i<1)return NaN;
 const [a,b]=[list[i-1],list[i]];return a[0]+(b[0]-a[0])*(middle-a[1].p)/(b[1].p-a[1].p);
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
// The table: groups of rows {label,unit,cfd,exact}, exact being left out where there is no analytical value.
export function comparison(problem,field){
 const groups=[],regions=problem.regions??[],few=regions.length<4;
 for(const region of regions){
  const mean=meanState(field,region.points);if(!mean)continue;
  const s=physical(mean,problem);
  groups.push({title:region.title,rows:properties.filter(([key])=>(few?key!=='T0':['M','p','T','angle'].includes(key))&&(key!=='angle'||Math.abs(region.exact?.angle??1)>1e-9)).map(([key,label,unit,by=1])=>({key,label,unit,cfd:s[key]/by,exact:region.exact&&region.exact[key]/by}))});
 }
 if(problem.forces){
  const f=forcesOn(field,problem),{exact={},moment}=problem.forces;
  groups.push({title:'Forces',rows:[['CL','Lift coefficient',Math.abs(problem.forces.angle)>1e-9||moment!==undefined],['CD','Wave drag coefficient',true],['CM','Moment coefficient',moment!==undefined]].filter(r=>r[2]).map(([key,label])=>({key,label,unit:'',cfd:f[key],exact:exact[key]}))});
 }
 if(problem.detached){const cfd=shockDistance(field,problem);if(Number.isFinite(cfd))groups.push({title:'Detached shock',rows:[{key:'x',label:`Distance in front of the ${problem.detached}`,unit:problem.length,cfd}]});}
 if(problem.stations){
  const along=sectionProfile(field,problem);
  for(const {title,x,exact} of problem.stations){ const s=sectionAt(along,x);groups.push({title,rows:properties.filter(([key])=>['M','p','T','u','p0'].includes(key)||key==='T0'&&problem.heated).map(([key,label,unit,by=1])=>({key,label,unit,cfd:s[key]/by,exact:exact&&exact[key]/by}))});}
 }
 if(problem.flow&&field.balance)groups.push({title:'Whole passage',rows:[{key:'flow',label:'Mass flow rate',unit:'kg/s',cfd:field.balance.inlet*problem.flow.unit,exact:problem.flow.exact},
  ...problem.shock?[{key:'x',label:'Place of the shock',unit:'x/L',cfd:shockPlace(sectionProfile(field,problem),problem.shock.levels),exact:problem.shock.exact}]:[]]});
 const scale=problem.gamma*problem.ref.p,shocks=(problem.waves??[]).filter(w=>w.title).map(w=>{const angle=shockAngle(field,w,...w.levels.map(p=>p/scale));return {label:w.title,unit:'°',cfd:w.absolute?Math.abs(angle):angle,exact:w.exact};}).filter(w=>Number.isFinite(w.cfd));
 if(shocks.length)groups.push({title:'Shocks',rows:shocks});
 return groups;
}
