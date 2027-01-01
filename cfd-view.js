// The picture of a CFD field: the coloured field as an image, the walls and bodies of its mesh, the mesh itself and the
// analytical waves for comparison. Only drawing; the numbers come from the field. A sheet tells what is drawn, in the
// lengths of the problem with x to the right and y up; `paint` puts it on the page and marks its parts for the 3-D view.
// Besides its svg a view has {field (the scale of the colours), probe (the value at a place of the drawing), place and spot (from
// the drawing to the lengths of the problem and back), cut (the ends of a line that the user has drawn)}.
import {cornerPalette,cornerContourColor} from './corner-graphics.js?v=20261231-measures';
import {regionNumber} from './region-labels.js?v=20261120-region-numbers';
import {formatFigure} from './display-precision.js?v=20261212-display-precision';
import {exitRatio,physical} from './cfd-results.js?v=20261231-measures';
import {between,clamp} from './cfd-shapes.js?v=20261231-measures';
import {clipPolygon} from './wave-interaction.js';
import {tubeField,tubeFronts,tubeStates} from './cfd-tube.js?v=20261231-measures';

// label, unit, name of the value and the factor of its unit
export const cfdQuantities={mach:['Mach number','','M',1],pressure:['Static pressure','kPa','p',1000],temperature:['Static temperature','K','T',1],density:['Density','kg/m³','rho',1],speed:['Flow speed','m/s','u',1],total:['Stagnation pressure','kPa','p0',1000]};
const quantityOf=key=>cfdQuantities[key]??cfdQuantities.mach;
const ink='#1e2a35',steel='#d5dce3',edge='#3c4a57',calmGas='#eef4f9',f=v=>+v.toFixed(2),at=p=>p.map(f).join(','),list=points=>points.map(at).join(' '),ramp=Array.from({length:1024},(_,i)=>{const h=cornerContourColor(i/1023);return 255<<24|parseInt(h.slice(5,7),16)<<16|parseInt(h.slice(3,5),16)<<8|parseInt(h.slice(1,3),16);});

// ---- the field as an image
// values at the nodes: the mean of the cells around each one, also across the line between two bands and where a ring closes
function atNodes(mesh,cells){
 const sums=mesh.parts.map(part=>({sum:new Float64Array(part.X.length),n:new Uint8Array(part.X.length)}));
 mesh.parts.forEach((part,b)=>{for(let i=part.from;i<part.to;i++)for(let j=0;j<part.nj;j++){const v=cells[part.start[i]+j],k=i*(part.nj+1)+j;for(const m of [k,k+1,k+part.nj+1,k+part.nj+2]){sums[b].sum[m]+=v;sums[b].n[m]++;}}});
 const join=(p,k,q,m)=>{p.sum[k]=q.sum[m]+=p.sum[k];p.n[k]=q.n[m]+=p.n[k];};
 mesh.parts.forEach((part,b)=>{
  const above=mesh.parts[b+1];if(above)for(let i=0;i<=mesh.ni;i++)if(part.joined[i]||part.joined[i-1])join(sums[b],i*(part.nj+1)+part.nj,sums[b+1],i*(above.nj+1));
  if(mesh.ring)for(let j=0;j<=part.nj;j++)join(sums[b],j,sums[b],mesh.ni*(part.nj+1)+j);
 });
 return sums.map(({sum,n})=>sum.map((s,k)=>s/n[k]));
}
// The values of the picture point by point (NaN outside the gas); every cell is painted as two triangles.
export function raster(mesh,cells,[x0,y0,x1,y1],w,h){
 const out=new Float32Array(w*h).fill(NaN),nodes=atNodes(mesh,cells),sx=w/(x1-x0),sy=h/(y1-y0);
 const triangle=(ax,ay,av,bx,by,bv,cx,cy,cv)=>{
  const area=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);if(!area)return;
  const top=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),low=Math.min(h-1,Math.floor(Math.max(ay,by,cy)-.5)),left=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),right=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5));
  for(let y=top;y<=low;y++)for(let x=left;x<=right;x++){
   const px=x+.5,py=y+.5,u=((bx-px)*(cy-py)-(cx-px)*(by-py))/area,v=((cx-px)*(ay-py)-(ax-px)*(cy-py))/area,t=1-u-v;
   if(u>=-1e-6&&v>=-1e-6&&t>=-1e-6)out[y*w+x]=u*av+v*bv+t*cv;
  }
 };
 mesh.parts.forEach((part,b)=>{
  const X=part.X.map(x=>(x-x0)*sx),Y=part.Y.map(y=>(y1-y)*sy),V=nodes[b],n=part.nj+1;
  for(let i=part.from;i<part.to;i++)for(let j=0;j<part.nj;j++){const a=i*n+j,c=a+n,d=c+1,e=a+1;triangle(X[a],Y[a],V[a],X[c],Y[c],V[c],X[d],Y[d],V[d]);triangle(X[a],Y[a],V[a],X[d],Y[d],V[d],X[e],Y[e],V[e]);}
 });
 return out;
}
function imageOf(points,w,h,low,high){
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const pen=canvas.getContext('2d');if(!pen)return null;
 const image=pen.createImageData(w,h),pixels=new Uint32Array(image.data.buffer),by=1023/(high-low||1);
 for(let k=0;k<points.length;k++){const v=points[k];if(v===v)pixels[k]=ramp[clamp(Math.round((v-low)*by),0,1023)];}
 pen.putImageData(image,0,0);return canvas.toDataURL('image/png');
}
// The range of the colours. A few cells at sharp corners would stretch the colours of all others.
export function spread(values,rough=0){
 const sorted=Float64Array.from(values).sort(),low=sorted[Math.floor(rough*sorted.length)],high=sorted[Math.ceil((1-rough)*sorted.length)-1];
 return high-low<1e-6*Math.abs(high)?[low-.005*Math.abs(low||1),high+.005*Math.abs(high||1)]:[low,high];
}

// The line of a comparison from A to B, in the coordinates of the drawing; `unit` is the length of a pixel in them and
// `open` the parts [from, to] of the way, between 0 and 1, that are in sight. In metal and behind it the line is dashed, like
// the hidden lines of a drawing. The letters are drawn too, so that they keep their places in their circles.
const letters=['M-3.4 4L0 -4.4L3.4 4M-2.2 1.2L2.2 1.2','M-2.6 4.2L-2.6 -4.2L.7 -4.2L2.2 -3.4L2.2 -1.1L.7 -.2L-2.6 -.2M.7 -.2L2.8 .9L2.8 3.3L1 4.2L-2.6 4.2'];
export function cutLine(ends,{open=[[0,1]],unit=1.5}={}){
 const [a,b]=ends,on=s=>at([a[0]+s*(b[0]-a[0]),a[1]+s*(b[1]-a[1])]),wide=v=>f(v*unit),ways=open.map(([from,to])=>`M${on(from)}L${on(to)}`).join('');
 const way=(d,colour,width,more='')=>d&&`<path d="${d}" fill="none" stroke="${colour}" stroke-width="${wide(width)}"${more}/>`,letter=(d,[x,y])=>d.replace(/(-?[\d.]+) (-?[\d.]+)/g,(_,u,v)=>`${f(x+unit*u)} ${f(y+unit*v)}`);
 return way(`M${on(0)}L${on(1)}`,'#111820',1.2,` stroke-dasharray="${wide(4)} ${wide(3)}"`)+way(ways,'#111820',3.8)+way(ways,'#ffffff',1.8)
  +ends.map((p,i)=>`<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${wide(8.5)}" fill="#ffffff" stroke="#111820" stroke-width="${wide(1.5)}"/>${way(letter(letters[i],p),'#111820',1.6,' stroke-linejoin="round" stroke-linecap="round"')}`).join('');
}

// ---- the page
// A sheet: {mesh, values, box:[x0,y0,x1,y1], gas:[points], solids, double (the lower half mirrors the upper one), regions,
// waves, fills:[{points,value}], head (what the stream is), length, free (not to scale), part (of the mesh only)}. Solids: {line,side:'above'|'below',
// thick:'slab'|'shell'|'lip'} for walls, {body:[points],turned} for bodies in the gas, {still:[points]} for resting gas.
const below=letter=>`<tspan baseline-shift="sub" font-size="75%">${letter}</tspan>`;
function paint({mesh,values,box:[x0,y0,x1,y1],gas,solids,double,regions=[],waves=[],fills=[],dots=[],caps=[],cuts=[],joint,contact,head,length,free,around,ratio,whole,part},{quantity,range,lines=false,sharp=2,title}){
 const [label,units]=quantityOf(quantity),W=640,shell=8,slab=18,scale=Math.min((W-40)/(x1-x0),360/(y1-y0)),w=(x1-x0)*scale,h=(y1-y0)*scale;
 const room=side=>Math.max(0,...solids.map(s=>s.side===side?s.thick==='slab'?slab:shell+2:0)),left=(W-w)/2,top=10+room('above'),low=top+h,H=low+room('below')+(ratio>0?53:30);
 const X=x=>left+(x-x0)*scale,Y=y=>top+(y1-y)*scale,V=([x,y])=>[X(x),Y(y)],twice=points=>double?[points,points.map(([x,y])=>[x,-y])]:[points];
 let every=[1,1],out=`<rect width="${W}" height="${f(H)}" fill="none"/><polygon data-cfd-gas="true" points="${list(gas.map(V))}" fill="${calmGas}" stroke="none"/>`,view={},tone=()=>calmGas;
 if(values){
  const [min,max]=range??spread(values,whole||mesh.parts[0].nj===1?0:.002),pw=Math.round(w*sharp),half=Math.round(h*sharp/(double?2:1)),ph=double?2*half:half,colour=v=>cornerContourColor(clamp((v-min)/(max-min||1),0,1));
  let points=raster(mesh,values,[x0,double?0:y0,x1,y1],pw,half);
  if(double){const all=new Float32Array(pw*ph);all.set(points);for(let j=0;j<half;j++)all.set(points.subarray(j*pw,(j+1)*pw),(ph-1-j)*pw);points=all;}
  for(const fill of fills)out+=`<polygon points="${list(fill.points.map(V))}" fill="${colour(fill.value)}" stroke="none"/>`;
  const url=imageOf(points,pw,ph,min,max),pixel=(px,py)=>{const i=Math.floor((px-left)*pw/w),j=Math.floor((py-top)*ph/h);return i<0||j<0||i>=pw||j>=ph?NaN:points[j*pw+i];};
  if(url)out+=`<image data-cfd-field="true" x="${f(left)}" y="${f(top)}" width="${f(w)}" height="${f(h)}" preserveAspectRatio="none" href="${url}"/>`;
  tone=p=>{const v=pixel(...p);return v===v?colour(v):calmGas;};
  view={field:{quantity,label,units,min,max,palette:cornerPalette},probe(px,py){const value=pixel(px,py);return value===value?{value,x:x0+(px-left)/scale,y:y1-(py-top)/scale}:null;}};
 }
 const line=(points,look)=>`<path d="M${points.map(V).map(at).join('L')}" fill="none" ${look}/>`;
 if(lines||!values){
  // of the many cells of a single row, and of very fine meshes, only some lines are drawn
  let d='';const sum=of=>mesh.parts.reduce((s,p)=>s+of(p),0);every=mesh.parts[0].nj===1?[Math.max(1,Math.ceil(sum(p=>p.to-p.from)/110)),1]:[mesh.ni/w,sum(p=>p.nj)*(double?2:1)/h].map(n=>n<1.2?1:Math.ceil(2*n));
  for(const part of mesh.parts){
   const n=part.nj+1,node=k=>[part.X[k],part.Y[k]],add=points=>{for(const l of twice(points))d+='M'+l.map(V).map(at).join('L');};
   for(let i=part.from;i<=part.to;i++)if(i%every[0]===0||i===part.to)add(mesh.ring||n<3?[node(i*n),node(i*n+part.nj)]:straight(Array.from({length:n},(_,j)=>node(i*n+j))));
   for(let j=0;j<n;j++)if(j%every[1]===0||j===part.nj)add(straight(Array.from({length:part.to-part.from+1},(_,i)=>node((part.from+i)*n+j))));
  }
  const window=part?` clip-path="url(#cfdMeshWindow)"`:'';if(window)out+=`<clipPath id="cfdMeshWindow"><rect x="${f(left)}" y="${f(top)}" width="${f(w)}" height="${f(h)}"/></clipPath>`;
  out+=`<path data-cfd-mesh="true" d="${d}" fill="none" stroke="#0f1a24" stroke-width="${values?.4:.5}" stroke-opacity="${values?.5:.65}"${window}/>`;
 }
 if(contact!==undefined)out+=line([[contact,y0],[contact,y1]],'data-cfd-contact="true" stroke="#ffffff" stroke-width="2.2"');
 if(around)out+=`<text x="${f(left+w-8)}" y="${f(top+18)}" text-anchor="end" font-size="14" fill="${ink}">Still gas, p = ${formatFigure(around/1000)} kPa</text>`;
 // solids: walls with some metal behind them, pipes, and bodies in the gas
 const solid=(side,points,more='',rim=points)=>`<polygon data-cfd-solid="${side}" points="${list(points)}" fill="${steel}" stroke="none"${more}/><${rim===points?'polygon':'polyline'} data-cfd-rim="true" points="${list(rim)}" fill="none" stroke="${edge}" stroke-width="${rim===points?1.2:1.7}" stroke-linejoin="round"/>`;
 for(const s of solids){
  if(s.still){out+=`<polygon data-cfd-still="true" points="${list(s.still.map(V))}" fill="#e6ebf0" stroke="#8796a5" stroke-width="1" stroke-dasharray="4 3"/>`;continue;}
  if(s.body){out+=solid(s.turned?'turned':'body',s.body.map(V),s.turned?` data-cfd-line="${s.turned.map(([x,r])=>at([X(x),r*scale])).join(' ')}"`:'');continue;}
  const wall=straight(s.line).map(V),way=s.side==='below'?1:-1;
  if(s.thick==='slab'){const ys=wall.map(p=>p[1]),y=way>0?Math.max(...ys,low)+slab-2:Math.min(...ys,top)-slab+2;out+=solid(s.side,[...wall,[wall.at(-1)[0],y],[wall[0][0],y]],'',wall);}
  else out+=solid(s.thick==='lip'?'body':'shell',[...wall,...wall.map(([x,y])=>[x,y+way*shell]).reverse()],s.thick==='shell'&&way<0?` data-cfd-line="${wall.map(([x,y])=>at([x,Y(0)-y])).join(' ')}"${joint===undefined?'':` data-cfd-joint="${f(X(joint))}"`}`:'');
 }
 for(const [x,side] of caps){const px=X(x),q=px+side*10;out+=solid('cap',[[px,top-shell],[q,top-shell],[q,low+shell],[px,low+shell]]);}
 for(const x of cuts){const px=X(x),rod=X(x0)-14;out+=solid('piston',[[px-15,top+1],[px,top+1],[px,low-1],[px-15,low-1]])+solid('piston',[[rod,(top+low)/2-7],[px-15,(top+low)/2-7],[px-15,(top+low)/2+7],[rod,(top+low)/2+7]]);}
 const many=waves.filter(w=>w.kind==='fan').length>12; // fans that the lab follows as many weak waves
 // of hundreds of waves only the longer ones are drawn
 const long=waves.length>150?waves.filter(w=>w.path||Math.hypot(w.to[0]-w.from[0],w.to[1]-w.from[1])>.05*(x1-x0)):waves;
 if(values)for(const wave of long)for(const points of twice(wave.path??cropped([wave.from,wave.to],[x0,y0,x1,y1])??[]))if(points.length)out+=many&&wave.kind==='fan'?line(points,'data-analytical-wave="fan" stroke="#ffffff" stroke-width=".8" stroke-opacity=".8" stroke-dasharray="4 3"'):line(points,'stroke="#ffffff" stroke-width="3" stroke-opacity=".65"')+line(points,`data-analytical-wave="${wave.kind}" stroke="#111820" stroke-width="${wave.kind==='shock'?1.4:1.1}" stroke-dasharray="${{shock:'7 4',fan:'3 3'}[wave.kind]??'1.5 4'}"`);
 for(const {at:point,text} of dots){const [x,y]=V(point);out+=`<circle cx="${f(x)}" cy="${f(y)}" r="4.5" fill="#ffffff" stroke="#111820" stroke-width="1.6"/><text x="${f(x+9)}" y="${f(y-8)}" font-size="14" fill="${ink}">${text}</text>`;}
 if(values)for(const {name,points} of regions){const p=V(points.reduce((s,q)=>[s[0]+q[0]/points.length,s[1]+q[1]/points.length],[0,0]));out+=`<polygon data-cfd-region="${name}" points="${list(points.map(V))}" fill="none" stroke="none"/>`+regionNumber(p.map(f),name,tone(p));}
 if(every[0]*every[1]>1)head={...head,text:head.text+(mesh.parts[0].nj===1?`, 1 of ${every[0]} mesh lines shown`:', not all mesh lines shown')};
 const y=f(H-(ratio>0?33:10)),wide=x1-x0,size=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50].findLast(s=>s<wide*.3)??wide*.3,from=f(left+(head?.arrow?42:0)+(head?7.4*(head.text.length+(head.text.includes('kPa')?5:0))+34:0)),to=f(from+size*scale);
 out+=`<g data-cfd-legend="true">${head?.arrow?`<path d="M${f(left)} ${y-4}L${f(left+34)} ${y-4}M${f(left+26)} ${y-8}L${f(left+34)} ${y-4}L${f(left+26)} ${y}" fill="none" stroke="${ink}" stroke-width="1.6"/>`:''}${head?`<text x="${f(left+(head.arrow?42:0))}" y="${y+1}" font-size="14" fill="${ink}">${head.text}</text>`:''}`
  +(free?`<text x="${from}" y="${y+1}" font-size="14" fill="${ink}">Not to scale</text>`:`<path d="M${from} ${y-6}L${from} ${y}L${to} ${y}L${to} ${y-6}" fill="none" stroke="${ink}" stroke-width="1.4"/><text x="${f(to+8)}" y="${y+1}" font-size="14" fill="${ink}">${formatFigure(size)} ${length}</text>`)
  +(ratio>0?`<text data-cfd-ratio="true" x="${f(left)}" y="${y+20}" font-size="14" fill="${ink}">p${below('e')}/p${below('b')} = ${formatFigure(ratio)}, ${Math.abs(ratio-1)<.0005?'matched':ratio>1?'underexpanded':'overexpanded'} jet</text>`:'')+'</g>'; // below the scale: beside the jet there may be no room for it
 const inside=([x,y])=>[clamp(x,x0,x1),clamp(y,y0,y1)],step=10**(Math.floor(Math.log10(Math.max(x1-x0,y1-y0)))-3); // places are taken in steps of less than a pixel, so that their numbers are short
 return {...view,spot:V,inside,place:(px,py)=>inside([x0+(px-left)/scale,y1-(py-top)/scale].map(v=>Math.round(v/step)*step)),svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${f(H)}" role="img" aria-label="${title}">${out}</svg>`};
}
// the part of a straight line inside a box, and those of a line of points and of an area
function cropped([p,q],[x0,y0,x1,y1]){
 let a=0,b=1;const d=[q[0]-p[0],q[1]-p[1]];
 for(const [v,s,low,high] of [[p[0],d[0],x0,x1],[p[1],d[1],y0,y1]]){if(!s){if(v<low||v>high)return null;continue;}const [m,n]=[(low-v)/s,(high-v)/s].sort((x,y)=>x-y);a=Math.max(a,m);b=Math.min(b,n);}
 return b-a>1e-9?[[p[0]+a*d[0],p[1]+a*d[1]],[p[0]+b*d[0],p[1]+b*d[1]]]:null;
}
const within=(points,box)=>points.slice(1).flatMap((q,i)=>cropped([points[i],q],box)??[]),inBox=(points,[x0,y0,x1,y1])=>[([x])=>x-x0,([x])=>x1-x,([,y])=>y-y0,([,y])=>y1-y].reduce((list,side)=>clipPolygon(list,side),points);
// A line without the points that say nothing: those at the place of the one before, as many nodes of a fan of cells are, and
// then those on the straight way between their neighbours.
export const straight=points=>points.filter((p,i)=>!i||Math.hypot(p[0]-points[i-1][0],p[1]-points[i-1][1])>1e-12).filter((p,i,list)=>{const a=list[i-1],b=list[i+1];return !a||!b||Math.abs((p[0]-a[0])*(b[1]-a[1])-(p[1]-a[1])*(b[0]-a[0]))>1e-9*(Math.hypot(b[0]-a[0],b[1]-a[1])**2+1e-12);});

// ---- steady problems
// the walls of a mesh as runs of nodes: [{line,from,to,points}]
export function wallsOf(mesh){
 const runs=[];
 mesh.parts.forEach((part,b)=>[0,1].forEach(side=>{
  const wall=new Uint8Array(mesh.ni+1);for(let e=0;e<mesh.edges;e++)if(!mesh.patch[e]&&mesh.line[e]===2*b+side)wall[mesh.column[e]]=1;
  const node=i=>{const k=i*(part.nj+1)+(side?part.nj:0);return [part.X[k],part.Y[k]];};
  for(let i=0;i<mesh.ni;i++)if(wall[i]&&!wall[i-1]){let to=i;while(wall[to])to++;runs.push({line:2*b+side,from:i,to,points:Array.from({length:to-i+1},(_,k)=>node(i+k))});}
 }));
 return runs;
}
// where a section of a passage is drawn: [drawn x, half height], from a list [[x, drawn x, half height]…]
const placeOf=show=>x=>{let i=1;while(i<show.length-1&&show[i][0]<x)i++;const [a,b]=[show[i-1],show[i]],t=clamp((x-a[0])/(b[0]-a[0]||1),0,1);return [a[1]+t*(b[1]-a[1]),a[2]+t*(b[2]-a[2])];};
function passageMesh(mesh,show){
 const [part]=mesh.parts,place=placeOf(show),X=new Float64Array(part.X.length),Y=X.slice();
 for(let i=0;i<=mesh.ni;i++){const [x,half]=place(part.X[2*i]);X[2*i]=X[2*i+1]=x;Y[2*i]=-half;Y[2*i+1]=half;}
 return {...mesh,parts:[{...part,X,Y}]};
}
const rectangle=([x0,y0,x1,y1])=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],down=points=>points.map(([x,y])=>[x,-y]);
function steadySheet(problem,mesh,speed){
 const {double,window,around,show,still,length,ref,shockAt}=problem,drawn=show?passageMesh(mesh,show):mesh,{parts}=drawn,runs=wallsOf(drawn),last=2*parts.length-1,solids=[],fills=[],waves=[...problem.waves??[]],cut=window&&!mesh.ring; // `cut`: a part of the mesh fills the picture
 const row=(part,j)=>Array.from({length:part.to-part.from+1},(_,i)=>{const k=(part.from+i)*(part.nj+1)+j;return [part.X[k],part.Y[k]];}),low=row(parts[0],0),high=row(parts.at(-1),parts.at(-1).nj);
 let box=window?[...window]:parts.reduce((b,{X,Y})=>{for(let k=0;k<X.length;k++)if(X[k]===X[k])b=[Math.min(b[0],X[k]),Math.min(b[1],Y[k]),Math.max(b[2],X[k]),Math.max(b[3],Y[k])];return b;},[Infinity,Infinity,-Infinity,-Infinity]),gas;
 if(around){ // a jet: the still gas around it belongs to the picture, whose height does not follow every small change
  const first=mesh.ends[problem.mesh.free.from],lip=high[first][1],need=1.12*high.slice(first).reduce((m,p)=>Math.max(m,p[1]),0)/lip;
  box[3]=Math.max(lip*([1.5,1.8,2.2,2.7,3.3,4,5,6,8,10,13,17,22,30].find(s=>s>=need)??need),first?1.1*high.slice(0,first+1).reduce((m,p)=>Math.max(m,p[1]),0):0);
  if(!first)box[0]-=.1*(box[2]-box[0]); // the end of the nozzle
  const edge=[...first?high.slice(0,first+1):[[box[0],lip],[0,lip]],[high[first][0],box[3]],[box[2],box[3]]];gas=[...edge,...down(edge).reverse()];
  if(!first){const wall=edge.slice(0,2);solids.push({line:wall,side:'above',thick:'lip'},{line:down(wall),side:'below',thick:'lip'});fills.push({points:[...wall,...down(wall).reverse()],state:problem.patches.inlet.state});}
 }else gas=mesh.ring?rectangle(window):cut?inBox(straight([...low,...[...high].reverse()]),window):double?[...high,...down(high).reverse()]:[...low,...[...high].reverse()];
 if(double)box[1]=-box[3];
 const thick=mesh.sections||mesh.axisymmetric||problem.pipe?'shell':'slab';
 if(mesh.ring)solids.push({body:runs[0].points});
 else for(const {line,from,to,points} of runs){
  if(line===0&&double)solids.push({body:[...points,...down(points).reverse()],...mesh.axisymmetric&&{turned:straight(points)}}); // a body on the axis
  else if(line===0||line===last){solids.push({line:cut?within(points,window):points,side:line?'above':'below',thick});if(double)solids.push({line:down(points),side:'below',thick});}
  else if(line%2===0){ // a body between two bands; behind `still` there is only resting gas in its shelter
   const under=runs.find(r=>r.line===line-1&&r.from<to&&r.to>from)?.points;if(!under)continue;
   const cut=(a,b)=>[...between(points,a,b),...between(under,a,b).reverse()],[a,b]=[points[0][0],points.at(-1)[0]];
   if(still>a&&still<b-1e-9)solids.push({body:cut(a,still)},{still:cut(still,b)});else solids.push({body:[...points,...[...under].reverse()]});
  }
 }
 if(shockAt!==undefined){const x=show?placeOf(show)(shockAt)[0]:shockAt,top=between(high,x,x)[0][1];waves.push({kind:'shock',from:[x,double?0:-top],to:[x,top]});}
 const head=problem.inflow==='reservoir'?{text:`p₀ = ${formatFigure(ref.p0/1000)} kPa, T₀ = ${formatFigure(ref.T0)} K`}:{arrow:true,text:`${mesh.ring?'M∞':'M₁'} = ${formatFigure(speed??ref.M)}`};
 const regions=cut?problem.regions.map(({drawn,...r})=>({...r,points:inBox(drawn??r.points,window)})).filter(r=>r.points.length):problem.regions;
 return {mesh:drawn,box,gas,solids,fills,double,waves,regions,around,...problem.joint!==undefined&&{joint:show?placeOf(show)(problem.joint)[0]:problem.joint},head,length,free:problem.free,whole:!!problem.search,part:!!window};
}

// The drawing of a steady problem: with a field the coloured result, without one the mesh alone. `field` is {mesh,r,u,v,p};
// `speed` is the Mach number of the stream if it was changed during the run, `dots` are marked points [{at,text}].
export function cfdPicture(problem,field,{quantity='mach',waves=true,speed,dots,...more}={}){
 const {mesh,r,u,v,p}=field,[label,,name,by]=quantityOf(quantity),sheet=steadySheet(problem,mesh,speed),value=s=>physical(s,problem)[name]/by;let values=null;
 if(r){values=new Float64Array(mesh.cells);for(let c=0;c<mesh.cells;c++)values[c]=value([r[c],u[c],v[c],p[c]]);}
 for(const fill of sheet.fills)fill.value=value(fill.state);
 const view=paint({...sheet,...problem.jet&&{ratio:field.balance?exitRatio(field,problem):problem.jet.exact},values,dots,waves:waves?sheet.waves:[]},{quantity:cfdQuantities[quantity]?quantity:'mach',title:r?'CFD solution: '+label:'CFD mesh',...more}),{probe}=view;
 if(!probe||!problem.show)return view;
 const back=placeOf(problem.show.map(([x,drawn,half])=>[drawn,x,half])); // every cell is a whole section
 return {...view,probe:(px,py)=>{const s=probe(px,py);return s&&{value:s.value,x:back(s.x)[0]};}};
}

export const inMs=t=>`${+(1000*t).toPrecision(4)} ms`;
// ---- waves in a tube, at one time: a frame {time,x,r,u,p} of the run
export function tubePicture(problem,frame,counts,{quantity='mach',waves=true,solved=true,...more}={}){
 const {tube:{zones,left,right}}=problem,x0=zones[0].from,x1=zones.at(-1).to,half=.085*(x1-x0),n=frame.r.length,ends=counts.reduce((l,c)=>[...l,l.at(-1)+c],[0]),[label,,name,by]=quantityOf(quantity),t=frame.time,time=`t = ${inMs(t)}`;
 const parts=zones.map((_,z)=>{const X=new Float64Array(2*n+2).fill(NaN),Y=X.slice();for(let i=ends[z];i<=ends[z+1];i++){X[2*i]=X[2*i+1]=frame.x[i];Y[2*i]=-half;Y[2*i+1]=half;}return {nj:1,X,Y,from:ends[z],to:ends[z+1],start:Int32Array.from({length:n},(_,i)=>i),joined:new Uint8Array(n)};});
 const wall=[[x0,half],[x1,half]],on=tubeFronts(problem).filter(w=>t>w.from[1]&&t<=w.to[1]).map(w=>{const x=w.from[0]+(w.to[0]-w.from[0])*(t-w.from[1])/(w.to[1]-w.from[1]);return {kind:w.kind,from:[x,-half],to:[x,half]};});
 const view=paint({mesh:{ni:n,parts},values:solved?Float64Array.from(tubeField(problem,frame,counts,name),v=>v/by):null,box:[x0,-half,x1,half],gas:rectangle([frame.x[0],-half,x1,half]),solids:[{line:wall,side:'above',thick:'shell'},{line:down(wall),side:'below',thick:'shell'}],
  caps:[...left.type==='wall'?[[x0,-1]]:[],...right.type==='wall'?[[x1,1]]:[]],cuts:left.type==='piston'?[frame.x[0]]:[],...zones.length>1?{joint:zones[1].from,contact:frame.x[ends[1]]}:zones[0].layers&&{joint:zones[0].layers[1].from},
  waves:waves?on:[],regions:tubeStates(problem,t,frame.x[0],x1).map(({name,from,to})=>({name,points:rectangle([from,-.4*half,to,.4*half])})),head:{text:time},length:'m'},{quantity:cfdQuantities[quantity]?quantity:'mach',title:solved?`CFD solution at ${time}: ${label}`:'CFD mesh',...more}),{probe}=view;
 return probe?{...view,probe:(px,py)=>{const s=probe(px,py);return s&&{value:s.value,x:s.x};}}:view;
}
