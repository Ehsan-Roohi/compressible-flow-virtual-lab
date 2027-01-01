// The values along a straight line that the user draws through a plane CFD field, and those of the analytical solution on
// the same way. Plain data without the page; places and distances are in the lengths of the problem.
import {clamp,inside} from './cfd-shapes.js?v=20261231-measures';

// ---- the calculation
// The field between the centres of its cells. Every cell is cut into eight triangles around its centre. The centre has the
// value of the cell; the middle of a side and a corner have the mean of the cells that meet there, small cells with more
// weight. So a shock or a wiggle is not made smoother than it is in the calculation.
function between(mesh,value){
 const {parts,ring,ni,plane,cx,cy}=mesh;
 const cell=(b,i,j)=>{const part=parts[b];if(ring)i=(i+ni)%ni;return !part||i<part.from||i>=part.to||j<0||j>=part.nj?-1:part.start[i]+j;},last=b=>parts[b].nj-1;
 const goesOn=(b,columns)=>columns.some(i=>parts[b]?.joined[i]); // the gas goes on from this band into the next one
 const meet=(b,columns,rows)=>[...columns.flatMap(i=>rows.map(j=>cell(b,i,j))),...rows[0]<0&&goesOn(b-1,columns)?columns.map(i=>cell(b-1,i,last(b-1))):[],...rows.at(-1)>last(b)&&goesOn(b,columns)?columns.map(i=>cell(b+1,i,0)):[]];
 const mean=list=>{let sum=0,all=0;for(const c of list)if(c>=0){sum+=value(c)/plane[c];all+=1/plane[c];}return sum/all;};
 return (b,i,j,c,corners,[x,y])=>{
  const px=x-cx[c],py=y-cy[c],rim=corners.flatMap((p,k)=>{const q=corners[(k+1)%4];return [p,[(p[0]+q[0])/2,(p[1]+q[1])/2]];}).map(p=>[p[0]-cx[c],p[1]-cy[c]]);let most=-Infinity,at=0,s=0,t=0;
  for(let k=0;k<8;k++){ // the triangle that holds the point
   const [p,q]=[rim[k],rim[(k+1)%8]],area=p[0]*q[1]-p[1]*q[0];if(!(area>0))continue;
   const u=(px*q[1]-py*q[0])/area,v=(p[0]*py-p[1]*px)/area;if(Math.min(u,v)>most)[most,at,s,t]=[Math.min(u,v),k,u,v];
  }
  const near=[[[i-1,i],[j-1,j]],[[i],[j-1,j]],[[i,i+1],[j-1,j]],[[i,i+1],[j]],[[i,i+1],[j,j+1]],[[i],[j,j+1]],[[i-1,i],[j,j+1]],[[i-1,i],[j]]],on=k=>mean(meet(b,...near[k%8])),own=value(c);
  return own+s*(on(at)-own)+t*(on(at+1)-own);
 };
}
// The part of the way from p along d that lies in a cell: [start, end] between 0 and 1. `slack` is a length without meaning.
function crossing(corners,p,d,slack){
 let a=0,b=1;
 for(let k=0;k<4;k++){
  const [x,y]=corners[k],[u,v]=corners[(k+1)%4],l=Math.hypot(u-x,v-y);if(l<=slack)continue; // a cell with three corners
  const off=((u-x)*(p[1]-y)-(v-y)*(p[0]-x))/l+slack,by=((u-x)*d[1]-(v-y)*d[0])/l; // the distance from this side
  if(by>0)a=Math.max(a,-off/by);else if(by<0)b=Math.min(b,-off/by);else if(off<0)return null;
 }
 return b>a?[a,b]:null;
}
// The way from p to q in a mesh or a solution that is, with `double`, the upper half of a picture whose lower half mirrors
// it: [from, to, start, end], where the way begins and ends in the half and which part of the whole way it is.
function halves(p,q,double){
 const up=([x,y])=>[x,Math.abs(y)],cut=p[1]/(p[1]-q[1]),axis=[p[0]+cut*(q[0]-p[0]),0];
 return !double?[[p,q,0,1]]:p[1]*q[1]<0?[[up(p),axis,0,cut],[axis,up(q),cut,1]]:[[up(p),up(q),0,1]];
}
// The values along the line from p to q as pieces [[distance from p, value, way in the cell]…]: one point for every cell, in
// the middle of the way through it. A new piece begins behind a body or a place without gas. `value` gives the value of a cell.
export function alongLine(mesh,value,p,q,double=false){
 const length=Math.hypot(q[0]-p[0],q[1]-p[1]),slack=1e-9*(length+Math.hypot(...p)),found=[],field=between(mesh,value);if(!(length>0))return [];
 for(const [a,z,start,end] of halves(p,q,double)){
  const d=[z[0]-a[0],z[1]-a[1]],size=Math.hypot(...d);if(size<=slack)continue;
  mesh.parts.forEach((part,b)=>{
   const {X,Y,nj}=part,n=nj+1,side=new Float64Array(X.length);for(let k=part.from*n;k<(part.to+1)*n;k++)side[k]=((X[k]-a[0])*d[1]-(Y[k]-a[1])*d[0])/size; // the distances of the nodes from the line
   for(let i=part.from;i<part.to;i++)for(let j=0;j<nj;j++){
    const k=i*n+j,s=side[k],t=side[k+n],u=side[k+n+1],v=side[k+1];if(s>slack&&t>slack&&u>slack&&v>slack||s<-slack&&t<-slack&&u<-slack&&v<-slack)continue;
    const corners=[k,k+n,k+n+1,k+1].map(m=>[X[m],Y[m]]),way=crossing(corners,a,d,slack);if(way)found.push({from:start+(end-start)*way[0],to:start+(end-start)*way[1],at:f=>{const g=(f-start)/(end-start);return field(b,i,j,part.start[i]+j,corners,[a[0]+g*d[0],a[1]+g*d[1]]);}});
   }
  });
 }
 const pieces=[];let done=-1;
 for(const c of found.sort((a,b)=>a.from-b.from||a.to-b.to)){ // a line between two cells belongs to one of them
  const from=Math.max(c.from,done),middle=(from+c.to)/2;if(c.to-from<=1e-7)continue;
  if(from>done+1e-6)pieces.push([]);pieces.at(-1).push([middle*length,c.at(middle),(c.to-from)*length]);done=c.to;
 }
 return pieces;
}

// The parts [from, to] of the line, between 0 and 1, that lie in the gas
export function gasAlong(mesh,p,q,double=false){
 const length=Math.hypot(q[0]-p[0],q[1]-p[1]);return alongLine(mesh,()=>0,p,q,double).map(piece=>[piece[0],piece.at(-1)].map(([s,,way],i)=>(s+(i-.5)*way)/length));
}

// The parts of them that `open` (a number between 0 and 1) says are in sight, to about a thousandth of the line
export function openParts(parts,open){
 return parts.flatMap(([from,to])=>{
  const n=Math.max(4,Math.ceil(80*(to-from))),found=[];let last=open(from),begin=from;
  for(let i=1;i<=n;i++){
   const s=from+(to-from)*i/n,now=open(s);if(now!==last){let [a,b]=[from+(to-from)*(i-1)/n,s];for(let k=0;k<5;k++){const c=(a+b)/2;if(open(c)===last)a=c;else b=c;}if(last)found.push([begin,(a+b)/2]);begin=(a+b)/2;last=now;}
  }
  return last?[...found,[begin,to]]:found;
 });
}

// ---- the analytical solution
// The value of an area at a place: the same everywhere, or between the corners of a triangle, or on a ray of a fan
function valueAt({s,at,rays,points},[x,y],value){
 if(!rays&&!Array.isArray(s))return value(s);
 if(!rays){const [[a,b],[c,d],[e,f]]=points,size=(c-a)*(f-b)-(d-b)*(e-a),u=((x-a)*(f-b)-(y-b)*(e-a))/size,v=((c-a)*(y-b)-(d-b)*(x-a))/size,[p,q,r]=s.map(value);return p+u*(q-p)+v*(r-p);}
 const angle=Math.atan2(y-at[1],x-at[0]),turn=Math.sign(rays.at(-1)[0]-rays[0][0]);let k=1;while(k<rays.length-1&&turn*(angle-rays[k][0])>0)k++;
 const [a,first]=rays[k-1],[b,next]=rays[k],f=clamp((angle-a)/(b-a),0,1);return value(first)+f*(value(next)-value(first));
}
// The analytical values `name` along the way from p to q: {pieces [[distance, value]…], with both values at a jump and a new
// piece behind every place without a solution, and range, the least and the greatest value of the whole solution}.
export function solutionAlong({solution,double},name,p,q){
 const length=Math.hypot(q[0]-p[0],q[1]-p[1]);if(!solution||!(length>0))return {pieces:[]};
 const {states,areas,fans}=solution,value=s=>states[s][name],all=states.map(s=>s[name]),pieces=[];let done=-1,same=-1;
 for(const [a,z,start,end] of halves(p,q,double)){
  const d=[z[0]-a[0],z[1]-a[1]],size=Math.hypot(...d),cuts=[0,1],near=[];if(!(size>1e-9*length))continue;
  for(const item of [...areas,...fans]){
   const {points}=item,off=points.map(([x,y])=>((x-a[0])*d[1]-(y-a[1])*d[0])/size);if(off.every(v=>v>1e-9*length)||off.every(v=>v<-1e-9*length))continue;near.push(item);
   points.forEach(([x,y],i)=>{const k=(i+1)%points.length,[u,v]=points[k],f=off[i]/(off[i]-off[k]);for(const [s,t] of off[i]*off[k]<0?[[x+f*(u-x),y+f*(v-y)]]:Math.abs(off[i])<1e-9*length?[[x,y]]:[]){const g=((s-a[0])*d[0]+(t-a[1])*d[1])/size/size;if(g>0&&g<1)cuts.push(g);}});
  }
  cuts.sort((s,t)=>s-t);
  for(let i=1;i<cuts.length;i++){
   const [s,t]=[cuts[i-1],cuts[i]],at=(g,off=0)=>[a[0]+g*d[0]-off*d[1]/size,a[1]+g*d[1]+off*d[0]/size],where=g=>(start+(end-start)*g)*length;if(t-s<1e-8)continue;
   let item;for(const off of [0,1,-1])item??=near.find(({points})=>inside(at((s+t)/2,off*1e-7*length),points)); // a line on the border of two areas
   if(!item)continue;
   if(where(s)>done+1e-6*length){pieces.push([]);same=-1;}done=where(t);const now=pieces.at(-1);
   if(item.s===same)now.at(-1)[0]=done;else for(let k=0,n=item.rays?12:1;k<=n;k++){const g=s+(t-s)*k/n;now.push([where(g),valueAt(item,at(g),value)]);}
   same=item.s>=0?item.s:-1;
  }
 }
 return {pieces,range:[Math.min(...all),Math.max(...all)]};
}
// The mean distance of calculated values along a line from the analytical ones, NaN if they share no place, and the share of
// the line where there are analytical ones. In every cell the mean of the analytical curve over the way in it counts.
export function distance(curve,known){
 let sum=0,all=0;
 for(const [s,v,way] of curve.flat()){
  const a=s-way/2,b=s+way/2,line=known.find(l=>l[0][0]<=a+1e-6*way&&l.at(-1)[0]>=b-1e-6*way);if(!line)continue;let area=0;
  for(let i=1;i<line.length;i++){const [x,y]=line[i-1],[u,w]=line[i],from=Math.max(a,x),to=Math.min(b,u);if(to<=from)continue;const at=g=>y+(w-y)*(g-x)/(u-x);area+=(to-from)*(at(from)+at(to))/2;}
  sum+=way*Math.abs(v-area/way);all+=way;
 }
 return {mean:sum/all,share:all/curve.flat().reduce((s,c)=>s+c[2],0)};
}
