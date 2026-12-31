// Wall-fitted meshes for the CFD solver. A mesh is a stack of bands of cells that share their columns. Each band lies
// between a lower and an upper line, so wall faces follow the walls exactly. Where the lines of two neighbouring bands
// part there is a body between them; a thin plate is named as such. The description is plain data and can be sent to a worker.
//
// {axisymmetric, columns:[{cells,grade}], bands:[{cells,grade,lower,upper,from,to,below,above,inlet,outlet}], plates:[{below,from,to}]}
// A line has one list of points per column group: two points for a straight piece, more for a curve. `grade` is the size
// of the last cell over the first one. `below` and `above` name, per column group, the boundary patch where no other band
// follows; 'wall' needs no patch. A plate lies on the upper line of the band `below`. With `sections` every cell stands for
// a whole section of a passage, whose area is the distance of the lines of the only band. `free` {band, from} is a jet: from
// this column group on the upper line of the band has the heights `edge` at the columns, if they are given.

const along=(points,t)=>{
 const s=t*(points.length-1),i=Math.min(points.length-2,Math.floor(s)),f=s-i,[a,b]=[points[i],points[i+1]];
 return [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f];
};
const graded=(t,grade=1)=>Math.abs(grade-1)<1e-9?t:(grade**t-1)/(grade-1);

// The numbers of cells on a level: those of the column groups along the flow and those of the bands across it. The numbers of
// a description are the ones of level 0 and need not be whole; every further level has twice as many. An airfoil has an even
// number of cells around it.
export function countsOf({ring,columns,bands,sections},level=0){
 const n=cells=>Math.max(1,Math.round(cells*2**level));
 return ring?{along:[2*Math.max(4,Math.round(ring.around*2**level/2))],across:[n(ring.out)]}:{along:columns.map(c=>n(c.cells)),across:bands.map(b=>sections?1:n(b.cells))};
}
// How many cells such a mesh has.
export function cellCount(spec,level){
 const {along,across}=countsOf(spec,level);if(spec.ring)return along[0]*across[0];
 return spec.bands.reduce((sum,{from=0,to=along.length},b)=>sum+along.slice(from,to).reduce((s,n)=>s+n,0)*across[b],0);
}
export function buildMesh(spec,level=0,edge=null){
 if(spec.ring)return ringMesh(spec.ring,level);
 const {columns,bands,plates=[],axisymmetric=false,sections=false,free}=spec,{along:counts,across}=countsOf(spec,level),ends=counts.reduce((list,n)=>[...list,list.at(-1)+n],[0]),ni=ends.at(-1);
 const group=new Int32Array(ni);counts.forEach((n,k)=>group.fill(k,ends[k],ends[k+1]));
 const parts=bands.map((band,number)=>{
  const {lower,upper,from=0,to=columns.length,grade,below,above}=band,nj=across[number],X=new Float64Array((ni+1)*(nj+1)).fill(NaN),Y=X.slice();
  for(let k=from;k<to;k++)for(let m=0;m<=counts[k];m++){
   const t=graded(m/counts[k],columns[k].grade),a=along(lower[k],t),b=along(upper[k],t),row=(ends[k]+m)*(nj+1);if(edge&&free.band===number&&k>=free.from)b[1]=edge[ends[k]+m];
   for(let j=0;j<=nj;j++){const f=graded(j/nj,grade);X[row+j]=a[0]+(b[0]-a[0])*f;Y[row+j]=a[1]+(b[1]-a[1])*f;}
  }
  return {nj,X,Y,from:ends[from],to:ends[to],start:new Int32Array(ni).fill(-1),joined:new Uint8Array(ni),below,above,inlet:band.inlet??(from?'wall':'inlet'),outlet:band.outlet??(to<columns.length?'wall':'outlet')};
 });
 const size=Math.max(...parts.map(p=>p.X.reduce((m,x,k)=>x===x?Math.max(m,Math.abs(x)+Math.abs(p.Y[k])):m,0)));
 // cells are numbered column by column in flow direction, from the bottom to the top
 let cells=0;
 for(let i=0;i<ni;i++)for(const part of parts)if(i>=part.from&&i<part.to){part.start[i]=cells;cells+=part.nj;}
 const mesh=connections(cells,axisymmetric);
 for(let i=0;i<ni;i++){
  const column=[];
  for(const [b,part] of parts.entries())if(part.start[i]>=0)for(let j=0;j<part.nj;j++){
   const row=i*(part.nj+1)+j,next=row+part.nj+1,c=part.start[i]+j,at=n=>[part.X[n],part.Y[n]];
   mesh.cell(c,at(row),at(next),at(next+1),at(row+1));
   column.push({c,b,j,low:[at(row),at(next)],high:[at(row+1),at(next+1)]});
  }
  // up and down in the column; a gap between two bands is a body
  const same=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<1e-9*size,open=column.map((s,m)=>{
   const next=column[m+1];if(!next)return false;if(next.b===s.b)return true;
   return !plates.some(p=>p.below===s.b&&i>=ends[p.from]&&i<ends[p.to])&&same(s.high[0],next.low[0])&&same(s.high[1],next.low[1]);
  });
  const first=column[0],name=(b,side)=>parts[b][side]?.[group[i]]??'wall';
  mesh.edge(first.c,open[0]?column[1].c:-1,open[0]&&open[1]?column[2].c:-1,...first.low,name(first.b,'below'),i,2*first.b);
  column.forEach((s,m)=>{
   const up=column[m+1];
   if(open[m]&&up.b!==s.b)parts[s.b].joined[i]=1; // the gas goes on in the next band
   if(open[m])mesh.face(s.c,up.c,m&&open[m-1]?column[m-1].c:-1,open[m+1]?column[m+2].c:-1,s.high[1],s.high[0],1);
   else{
    const below=m&&open[m-1]?column[m-1].c:-1;
    mesh.edge(s.c,below,below>=0&&m>1&&open[m-2]?column[m-2].c:-1,s.high[1],s.high[0],name(s.b,'above'),i,2*s.b+1);
    if(up)mesh.edge(up.c,open[m+1]?column[m+2].c:-1,open[m+1]&&open[m+2]?column[m+3].c:-1,...up.low,name(up.b,'below'),i,2*up.b);
   }
  });
 }
 for(const part of parts)for(let i=part.from;i<=part.to;i++)for(let j=0;j<part.nj;j++){
  const row=i*(part.nj+1)+j,p=[part.X[row],part.Y[row]],q=[part.X[row+1],part.Y[row+1]],at=k=>k>=part.from&&k<part.to?part.start[k]+j:-1;
  if(i===part.from)mesh.edge(at(i),at(i+1),at(i+2),q,p,part.inlet,-1,-1);
  else if(i===part.to)mesh.edge(at(i-1),at(i-2),at(i-3),p,q,part.outlet,-1,-1);
  else mesh.face(at(i-1),at(i),at(i-2),at(i+1),p,q,0);
 }
 return Object.assign(mesh.done(),{ni,group,ends,parts,level,axisymmetric,sections});
}

// A mesh around one closed body with a sharp rear edge, for subsonic flow: `contour` runs from this edge along the lower side
// to the nose and back along the upper side. The lines are those of a plate in confocal coordinates, z = c + a cosh(s + iφ),
// with the shape as the smooth start s(φ), so that the cells stay nearly square and grow away from the body.
function ringMesh(ring,level){
 const {contour,radius,grade=1}=ring,{along:[n],across:[nj]}=countsOf({ring},level);
 const nose=contour.reduce((a,b)=>b[0]<a[0]?b:a),k=contour.indexOf(nose),[A,B,C]=[contour[k-3],nose,contour[k+3]],cross=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]),dist=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]),bend=dist(A,B)*dist(B,C)*dist(C,A)/(2*Math.abs(cross)),tail=contour[0];
 const mid=[(A[0]+C[0])/2-B[0],(A[1]+C[1])/2-B[1]],size=Math.hypot(...mid)||1,focus=[B[0]+mid[0]/size*bend/2,B[1]+mid[1]/size*bend/2],c=[(focus[0]+tail[0])/2,(focus[1]+tail[1])/2],a=[(tail[0]-focus[0])/2,(tail[1]-focus[1])/2],aa=a[0]**2+a[1]**2;
 const root=([x,y])=>{const m=Math.hypot(x,y),re=Math.sqrt((m+x)/2);return [re,Math.sqrt(Math.max(0,(m-x)/2))*(y<0?-1:1)];},times=(p,q)=>[p[0]*q[0]-p[1]*q[1],p[0]*q[1]+p[1]*q[0]];
 // where the shape lies in these coordinates, followed from point to point
 const shape=[];let s0=0,f0=0;
 for(const [i,z] of contour.entries()){
  if(!i){shape.push([0,0]);continue;}
  const d=[z[0]-c[0],z[1]-c[1]],w=[(d[0]*a[0]+d[1]*a[1])/aa,(d[1]*a[0]-d[0]*a[1])/aa],t=times(root([w[0]-1,w[1]]),root([w[0]+1,w[1]])),e=[w[0]+t[0],w[1]+t[1]],s=Math.log(Math.hypot(...e)),f=Math.atan2(e[1],e[0]);
  const near=(s,f)=>{const g=f+2*Math.PI*Math.round((f0-1e-9-f)/(2*Math.PI));return [s,i===1&&g>0?g-2*Math.PI:g];},[p,q]=[near(s,f),near(-s,-f)],off=v=>Math.abs(v[0]-s0)+Math.abs(v[1]-f0),[sn,fn]=i===contour.length-1?[0,-2*Math.PI]:off(p)<=off(q)?p:q;
  shape.push([fn,sn]);s0=sn;f0=fn;
 }
 const X=new Float64Array((n+1)*(nj+1)),Y=X.slice(),far=Math.acosh(radius/Math.sqrt(aa));let m=1;
 for(let i=0;i<=n;i++){
  const f=-2*Math.PI*i/n;while(m<shape.length-1&&shape[m][0]>f)m++;const [p,q]=[shape[m-1],shape[m]],start=p[1]+(q[1]-p[1])*(f-p[0])/((q[0]-p[0])||1);
  for(let j=0;j<=nj;j++){const s=start+(far-start)*graded(j/nj,grade),z=times(a,[Math.cosh(s)*Math.cos(f),Math.sinh(s)*Math.sin(f)]),l=i*(nj+1)+j;X[l]=c[0]+z[0];Y[l]=c[1]+z[1];}
 }
 for(let j=0;j<=nj;j++){X[n*(nj+1)+j]=X[j];Y[n*(nj+1)+j]=Y[j];}
 const mesh=connections(n*nj,false),at=(i,j)=>{const l=i*(nj+1)+j;return [X[l],Y[l]];},cell=(i,j)=>j<0||j>=nj?-1:(i+n)%n*nj+j;
 for(let i=0;i<n;i++)for(let j=0;j<nj;j++)mesh.cell(cell(i,j),at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1));
 for(let i=0;i<n;i++){
  mesh.edge(cell(i,0),cell(i,1),cell(i,2),at(i,0),at(i+1,0),'wall',i,0);
  for(let j=0;j<nj-1;j++)mesh.face(cell(i,j),cell(i,j+1),cell(i,j-1),cell(i,j+2),at(i+1,j+1),at(i,j+1),1);
  mesh.edge(cell(i,nj-1),cell(i,nj-2),cell(i,nj-3),at(i+1,nj),at(i,nj),'free',i,1);
  for(let j=0;j<nj;j++)mesh.face(cell(i-1,j),cell(i,j),cell(i-2,j),cell(i+1,j),at(i,j),at(i,j+1),0);
 }
 return Object.assign(mesh.done(),{ni:n,group:new Int32Array(n),ends:[0,n],parts:[{nj,X,Y,from:0,to:n,start:Int32Array.from({length:n},(_,i)=>i*nj),joined:new Uint8Array(n),inlet:'free',outlet:'free'}],level,axisymmetric:false,sections:false,ring:true});
}

// Collects cells, inner faces and boundary faces. The normal of a face points to the right of the way from p to q: from
// cell a to cell b, or out of the gas. `way` is 0 for the faces that one passes along the flow and 1 for those across it. With
// axial symmetry areas are taken per radian. `line` names a wall: twice the number of its band, plus one for its upper line.
export function connections(cells,axisymmetric){
 const volume=new Float64Array(cells),plane=new Float64Array(cells),cx=new Float64Array(cells),cy=new Float64Array(cells),inner=[],outer=[],names=['wall'];
 const vector=(p,q)=>{const r=axisymmetric?Math.max(0,(p[1]+q[1])/2):1;return [(q[1]-p[1])*r,(p[0]-q[0])*r];};
 return {
  cell(c,...corners){
   let area=0,x=0,y=0;
   for(let i=0;i<4;i++){const [a,b]=[corners[i],corners[(i+1)%4]],k=a[0]*b[1]-b[0]*a[1];area+=k/2;x+=(a[0]+b[0])*k/6;y+=(a[1]+b[1])*k/6;}
   plane[c]=area;cx[c]=x/area;cy[c]=y/area;volume[c]=axisymmetric?area*cy[c]:area;
  },
  face(a,b,aa,bb,p,q,way=0){inner.push([a,b,aa,bb,...vector(p,q),way]);},
  edge(c,c1,c2,p,q,name,column,line){if(!names.includes(name))names.push(name);outer.push([c,c1,c2,names.indexOf(name),...vector(p,q),column,line]);},
  done(){
   const faces=inner.length,edges=outer.length,ints=(n,f)=>Int32Array.from({length:n},(_,i)=>f(i)),reals=(n,f)=>Float64Array.from({length:n},(_,i)=>f(i));
   const size=(list,k)=>i=>Math.hypot(list[i][k],list[i][k+1]),unit=(list,k,d)=>i=>{const s=size(list,k)(i);return s?list[i][k+d]/s:d;};
   const neighbour=new Int32Array(4*cells).fill(-1),through=new Int32Array(4*cells).fill(-1),used=new Uint8Array(cells);
   inner.forEach(([a,b],f)=>{for(const [c,n] of [[a,b],[b,a]]){const k=4*c+used[c]++;neighbour[k]=n;through[k]=f;}});
   return {
    cells,faces,edges,names,volume,plane,cx,cy,neighbour,through,
    a:ints(faces,i=>inner[i][0]),b:ints(faces,i=>inner[i][1]),aa:ints(faces,i=>inner[i][2]),bb:ints(faces,i=>inner[i][3]),
    nx:reals(faces,unit(inner,4,0)),ny:reals(faces,unit(inner,4,1)),area:reals(faces,size(inner,4)),way:Uint8Array.from(inner,f=>f[6]),
    ec:ints(edges,i=>outer[i][0]),e1:ints(edges,i=>outer[i][1]),e2:ints(edges,i=>outer[i][2]),patch:ints(edges,i=>outer[i][3]),column:ints(edges,i=>outer[i][6]),line:ints(edges,i=>outer[i][7]),
    ex:reals(edges,unit(outer,4,0)),ey:reals(edges,unit(outer,4,1)),earea:reals(edges,size(outer,4)),
   };
  }
 };
}

// The heights of a free edge on the next finer mesh, whose column groups have `counts` cells, and a mesh whose free edge has moved.
export function refineEdge(coarse,{band},counts){
 const {nj,Y}=coarse.parts[band],y=i=>Y[i*(nj+1)+nj],out=[y(0)];
 counts.forEach((n,k)=>{const from=coarse.ends[k],old=coarse.ends[k+1]-from;for(let m=1;m<=n;m++){const s=m*old/n,i=from+Math.floor(s),part=s-Math.floor(s);out.push(part?y(i)*(1-part)+y(i+1)*part:y(i));}});
 return Float64Array.from(out);
}
export function reshape(mesh,spec,edge){
 const next=buildMesh(spec,mesh.level,edge);
 for(const name of ['volume','plane','cx','cy','nx','ny','area','ex','ey','earea'])mesh[name].set(next[name]);
 mesh.parts.forEach((part,b)=>{part.X.set(next.parts[b].X);part.Y.set(next.parts[b].Y);});
}

// The coarser result as the start on a finer mesh of the same description: every cell takes the values of the one at its place.
export function refineStart(coarse,fine,values){
 const out=values.map(()=>new Float64Array(fine.cells)),column=Int32Array.from({length:fine.ni},(_,i)=>{const k=fine.group[i],[a,b]=[fine.ends[k],coarse.ends[k]];return b+Math.floor((i-a)*(coarse.ends[k+1]-b)/(fine.ends[k+1]-a));});
 fine.parts.forEach((part,b)=>{
  const from=coarse.parts[b];
  for(let i=part.from;i<part.to;i++)for(let j=0;j<part.nj;j++){
   const c=part.start[i]+j,old=from.start[column[i]]+Math.floor(j*from.nj/part.nj);
   for(let k=0;k<values.length;k++)out[k][c]=values[k][old];
  }
 });
 return out;
}
