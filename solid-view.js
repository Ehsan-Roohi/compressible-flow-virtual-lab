// Parallel pictures of simple solids as plain SVG. x is the axis of the device, y points up and z towards the reader.
// A point of a cross-section is given by its direction: 0° is the front, 90° the top, 180° the back, 270° the bottom.
export const RAD=Math.PI/180,TAU=2*Math.PI;
export const n2=v=>String(Math.round(v*100)/100);
export const xy=p=>n2(p[0])+' '+n2(p[1]);

// The picture of the point (centre x, axis) lies at `at`.
export function createCamera({yaw,pitch},[cx,cy],scale=1,at=[cx,cy]){
 if(Math.abs(yaw)<.8)yaw=yaw<0?-.8:.8; // exactly from the side a round section would shrink to a line
 const ca=Math.cos(yaw*RAD),sa=Math.sin(yaw*RAD),cb=Math.cos(pitch*RAD),sb=Math.sin(pitch*RAD),[ox,oy]=at;
 return {yaw,pitch,scale,ca,sa,cb,sb,cx,cy,at,near:sa<0?1:-1, // the end of the axis that is turned to the reader
  point:(x,y,z)=>[ox+scale*((x-cx)*ca+z*sa),oy+scale*((z*ca-(x-cx)*sa)*sb-y*cb)],
  turn:(x,y,z)=>{const u=x*ca+z*sa,w=z*ca-x*sa;return [u,y*cb-w*sb,y*sb+w*cb];}, // to the right, up, towards the reader
  facing:(x,y,z)=>y*sb+(z*ca-x*sa)*cb,
  // affine picture of the plane z = depth of a drawing, whose own y points down
  plane:(depth=0)=>[scale*ca,-scale*sa*sb,0,scale*cb,ox+scale*(depth*sa-cx*ca),oy+scale*((depth*ca+cx*sa)*sb-cy*cb)]};
}

// ---- cross-sections. A station of a wall is {x,r,w}: its position, the half-height of the opening and the wall around it.
export const round={name:'round',ratio:1,corners:[],
 at:(angle,r,w=0)=>[(r+w)*Math.sin(angle),(r+w)*Math.cos(angle)],normal:angle=>[Math.sin(angle),Math.cos(angle)]};
// On a rectangle the direction runs evenly along each side, so the corners always lie at 45°, 135°, 225° and 315°.
const side=angle=>{const q=((angle/RAD+45)%360+360)%360;return [Math.floor(q/90),q%90/45-1];};
export const rectangle=ratio=>({name:'rectangle',ratio,half:r=>r*ratio,corners:[45,135,225,315].map(a=>a*RAD), // ratio = width : height
 at(angle,r,w=0){const h=Math.max(0,r+w),b=h>0?this.half(r)+w:0,[n,t]=side(angle);return [[h*t,b],[h,-b*t],[-h*t,-b],[-h,b*t]][n];},
 normal:angle=>[[0,1],[1,0],[0,-1],[-1,0]][side(angle)[0]]});
// The same with two flat sides: the width stays, only the height changes along the axis.
export const channel=halfWidth=>({...rectangle(0),name:'channel',half:()=>halfWidth});
const cornersBetween=(shape,from,to)=>{
 const low=Math.min(from,to)+1e-6,high=Math.max(from,to)-1e-6;
 return [-TAU,0,TAU].flatMap(k=>shape.corners.map(c=>c+k)).filter(c=>c>low&&c<high).sort((p,q)=>from<to?p-q:q-p);
};
export const place=(cam,shape,s,angle)=>cam.point(s.x,...shape.at(angle,s.r,s.w??0));
// along the outline of a station from one direction to another; the pen already stands at the first point
function arc(cam,shape,s,from,to){
 const R=(s.r+(s.w??0))*cam.scale;
 if(R<.01)return '';
 if(shape.name!=='round')return [...cornersBetween(shape,from,to),to].map(a=>'L'+xy(place(cam,shape,s,a))).join('');
 const minor=Math.max(.01,R*Math.abs(cam.sa*cam.cb)),tilt=Math.atan2(-cam.sa*cam.sb,cam.ca)/RAD,sweep=(cam.near>0)===(to>from)?1:0;
 const pieces=Math.max(1,Math.ceil(Math.abs(to-from)/2.2));let d='';
 for(let i=1;i<=pieces;i++)d+=`A${n2(minor)} ${n2(R)} ${n2(tilt)} 0 ${sweep} ${xy(place(cam,shape,s,from+(to-from)*i/pieces))}`;
 return d;
}
export const outline=(cam,shape,s,from,to)=>'M'+xy(place(cam,shape,s,from))+arc(cam,shape,s,from,to);
const face=(cam,shape,inner,outer,from,to)=>outline(cam,shape,outer,from,to)+'L'+xy(place(cam,shape,inner,to))+arc(cam,shape,inner,to,from)+'Z';

// ---- colours
const mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
const css=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(255,v))).toString(16).padStart(2,'0')).join('');
export const channels=colour=>{
 const rgb=/^rgb\(\s*([\d.]+)\D+([\d.]+)\D+([\d.]+)/.exec(colour);
 if(rgb)return rgb.slice(1,4).map(Number);
 let hex=colour.replace('#','');if(hex.length===3)hex=[...hex].map(c=>c+c).join('');
 return [0,2,4].map(i=>parseInt(hex.slice(i,i+2),16));
};
export const between=(a,b,f)=>css(mix(channels(a),channels(b),f));
const unit=v=>{const l=Math.hypot(...v);return v.map(c=>c/l);},dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const lamp=unit([-.38,.74,.56]),shine=unit([lamp[0],lamp[1],lamp[2]+1]); // light from the upper left, a little in front
const light=(cam,normal)=>{const v=unit(cam.turn(...normal));return {diffuse:Math.max(0,dot(v,lamp)),gloss:Math.max(0,dot(v,shine))**28,up:v[1]};};
export const steel=[[78,92,105],[156,169,181],[221,228,234],[250,252,253]];
export const dark=[[44,54,64],[88,101,113],[142,155,166],[214,222,228]];
export const copper=[[112,52,34],[194,106,75],[238,174,144],[255,240,230]];
export const chilled=[[40,78,118],[92,146,194],[174,208,236],[240,248,255]];
export const edge='#2f3e4b';
// metal in a studio: brighter towards the top, a soft reflection low at the front, a narrow gloss
export function metal(cam,normal,ramp=steel){
 const {diffuse,gloss,up}=light(cam,normal),glow=.30*Math.exp(-(((up+.42)/.20)**2)),t=Math.min(1,.20+.66*diffuse+glow)*2;
 return css(mix(t<1?mix(ramp[0],ramp[1],t):mix(ramp[1],ramp[2],t-1),ramp[3],.55*gloss));
}
// Only a weak light falls on the property colours: they have to stay readable against the colour scale.
const tint=(cam,normal)=>{
 const {diffuse,gloss}=light(cam,normal),shade=.82+.27*diffuse;
 return shade<1?[[11,27,43],1-shade]:[[255,255,255],Math.min(.2,(shade-1)*1.2+.10*gloss)];
};
export const lit=(cam,normal,colour)=>css(mix(channels(colour),...tint(cam,normal)));

export const path=(d,fill,extra='')=>`<path d="${d}" fill="${fill}"${extra&&' '+extra}/>`;
export const stroke=(d,colour=edge,width=.9,extra='')=>`<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linejoin="round"${extra&&' '+extra}/>`;
const edged=`stroke="${edge}" stroke-width=".9" stroke-linejoin="round"`;
const steps=(from,to,width)=>{const n=Math.max(1,Math.ceil((to-from)/width-1e-9));return Array.from({length:n+1},(_,i)=>from+(to-from)*i/n);};
const radius=s=>s.r+(s.w??0);
const slopeOf=(line,i)=>{
 let a=i,b=i;
 while(a>0&&line[i].x-line[a].x<1e-6)a--;
 while(b<line.length-1&&line[b].x-line[i].x<1e-6)b++;
 const dx=line[b].x-line[a].x;return dx>1e-9?(radius(line[b])-radius(line[a]))/dx:0;
};

// Paints a hollow device that is cut open at the front between two directions:
//  line [{x,r,colour}]  the inner wall with the colour of the property at each station
//  body [{x,r,w}]       the outer surface of the wall
//  bands [{line:[{x,r,w}],from,flat,bolts,rim,ramp}]  rings around the wall; flat: with plane sides, as a flange
//  wires [{x,r,size,ramp}]  round wires wound around the wall, r is the radius of their centre line
//  caps [{x0,x1,r,to,rim,bolts,ramp}]  plates that close an end
//  inside [{x,draw}]    what stands in the opening
//  over(cam,shape)      texture of the inner wall
export function paintDevice({shape=round,cut=[0,90*RAD],line,body,ramp=steel,bands=[],wires=[],caps=[],inside=[],over},cam,id='solid'){
 const [front,top]=cut,end=TAU+front,turned=cam.near,defs=[],far=[],near=[];
 const middle=Math.atan2(cam.facing(0,1,0),cam.facing(0,0,1)),strength=Math.hypot(cam.facing(0,1,0),cam.facing(0,0,1)),axial=cam.facing(1,0,0);
 // the outer surface is seen from the lower to the upper of these directions
 const [lower,upper]=shape.name==='round'?[Math.min(end,TAU+middle-Math.PI/2),middle+Math.PI/2]:[315*RAD,135*RAD];
 const along=(line,angle)=>line.map(s=>xy(place(cam,shape,s,angle))).join('L');
 const gradient=(from,to,stops)=>{
  const name=`${id}-tone-${defs.length}`;
  defs.push(`<linearGradient id="${name}" gradientUnits="userSpaceOnUse" x1="${n2(from[0])}" y1="${n2(from[1])}" x2="${n2(to[0])}" y2="${n2(to[1])}">${stops.map(([o,c,opacity])=>`<stop offset="${Math.round(o*1e4)/1e4}" stop-color="${c}"${opacity===undefined?'':` stop-opacity="${Math.round(opacity*1e3)/1e3}"`}/>`).join('')}</linearGradient>`);
  return `url(#${name})`;
 };
 const paint=(d,fill)=>path(d,fill,`stroke="${fill}" stroke-width=".7"`);
 // One long strip of a wall. The tone may change along the axis, with the slope of the wall or with the property on it;
 // two stations at the same place let it jump there.
 function strip(line,a,b,m,tones){
  const area=points=>'M'+along(points,a)+'L'+along([...points].reverse(),b)+'Z',bare=line.filter((s,k)=>!k||s.x-line[k-1].x>1e-6||radius(s)!==radius(line[k-1]));
  if(tones.every(t=>t===tones[0]))return paint(area(bare),tones[0]);
  // Every section meets the strip in a chord of the same direction, so one gradient across the chords is exact.
  const wide=line.reduce((p,s)=>radius(s)>radius(p)?s:p),p=place(cam,shape,wide,a),q=place(cam,shape,wide,b),l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,first=place(cam,shape,line[0],m);
  let g=[-(q[1]-p[1])/l,(q[0]-p[0])/l];
  let at=line.map(s=>{const z=place(cam,shape,s,m);return (z[0]-first[0])*g[0]+(z[1]-first[1])*g[1];});
  if(at.at(-1)<0){g=g.map(v=>-v);at=at.map(v=>-v);}
  if(at.at(-1)<2||at.some((v,k)=>k&&v<at[k-1]-1e-6))return line.slice(1).map((s,k)=>s.x-line[k].x<1e-6?'':paint(area([line[k],s]),between(tones[k],tones[k+1],.5))).join('');
  return paint(area(bare),gradient(first,[first[0]+g[0]*at.at(-1),first[1]+g[1]*at.at(-1)],at.map((v,k)=>[v/at.at(-1),tones[k]])));
 }
 // A round wall of one radius is a single area: its light changes only across the axis, so one gradient is exact.
 function barrel(a,b,from,to,look,tone){
  const d=[cam.ca,-cam.sa*cam.sb],l=Math.hypot(...d),g=[-d[1]/l,d[0]/l],open=middle+(look>0?-1:1)*Math.PI/2;
  return [open-TAU,open,open+TAU].map(o=>{
   const p=Math.max(from,o),q=Math.min(to,o+Math.PI);if(q-p<1e-3)return '';
   const first=place(cam,shape,a,p),list=steps(p,q,6*RAD),at=list.map(m=>{const z=place(cam,shape,a,m);return (z[0]-first[0])*g[0]+(z[1]-first[1])*g[1];}),k=at.at(-1);
   if(Math.abs(k)<.05)return '';
   const stops=list.map((m,i)=>{const n=shape.normal(m);return [at[i]/k,...tone([0,n[0]*look,n[1]*look])];});
   return path(outline(cam,shape,a,p,q)+'L'+xy(place(cam,shape,b,q))+arc(cam,shape,b,q,p)+'Z',gradient(first,[first[0]+g[0]*k,first[1]+g[1]*k],stops));
  }).join('');
 }
 const even=line=>shape.name==='round'&&line.every(s=>Math.abs(radius(s)-radius(line[0]))<1e-6);
 // A wall between two directions, seen from outside (1) or from inside (-1). Pieces that are turned away are left out.
 function wall(line,from,to,width,look,tone){
  if(to-from<1e-4)return '';
  if(even(line)&&!line.some(s=>s.colour))return barrel(line[0],line.at(-1),from,to,look,n=>[tone(n,line[0])]);
  const list=shape.name==='round'?steps(from,to,width):[from,...cornersBetween(shape,from,to),to],slope=line.map((_,i)=>slopeOf(line,i));let out='';
  list.slice(1).forEach((b,i)=>{
   const a=list[i],m=(a+b)/2,normal=shape.normal(m),widening=normal[0]===0?shape.ratio:1;
   const normals=slope.map(v=>[-v*widening*look,normal[0]*look,normal[1]*look]),seen=normals.map(v=>cam.facing(...v)>1e-6);
   for(let k=0;k<line.length-1;k++){
    if(!seen[k]||!seen[k+1])continue;
    let e=k+1;while(e<line.length-1&&seen[e+1])e++;
    out+=strip(line.slice(k,e+1),a,b,m,normals.slice(k,e+1).map((v,j)=>tone(v,line[k+j])));k=e;
   }
  });
  return out;
 }
 // The same for a straight run with many stations: the colours are listed once and every strip only places them.
 function tube(line,from,to,width){
  const a=line[0],b=line.at(-1),l=b.x-a.x,name=`${id}-property-${defs.length}`,list=shape.name==='round'?steps(from,to,width):[from,...cornersBetween(shape,from,to),to];let out='';
  defs.push(`<linearGradient id="${name}">${line.map(s=>`<stop offset="${Math.round((s.x-a.x)/l*1e4)/1e4}" stop-color="${css(channels(s.colour))}"/>`).join('')}</linearGradient>`);
  list.slice(1).forEach((q,i)=>{
   const p=list[i],m=(p+q)/2,normal=shape.normal(m),n=[0,-normal[0],-normal[1]];if(cam.facing(...n)<=1e-6)return;
   const [c,d,e,f]=[place(cam,shape,a,p),place(cam,shape,a,q),place(cam,shape,b,q),place(cam,shape,b,p)],h=Math.hypot(d[0]-c[0],d[1]-c[1])||1,g=[-(d[1]-c[1])/h,(d[0]-c[0])/h],k=(f[0]-c[0])*g[0]+(f[1]-c[1])*g[1],tone=`${id}-tone-${defs.length}`;
   defs.push(`<linearGradient id="${tone}" xlink:href="#${name}" gradientUnits="userSpaceOnUse" x1="${n2(c[0])}" y1="${n2(c[1])}" x2="${n2(c[0]+g[0]*k)}" y2="${n2(c[1]+g[1]*k)}"/>`);
   out+=paint('M'+[c,d,e,f].map(xy).join('L')+'Z',`url(#${tone})`)+(shape.name==='round'?'':(([colour,opacity])=>path('M'+[c,d,e,f].map(xy).join('L')+'Z',css(colour),`fill-opacity="${n2(opacity)}"`))(tint(cam,n)));
  });
  return out+(shape.name==='round'?barrel(a,b,from,to,-1,n=>{const [colour,opacity]=tint(cam,n);return [css(colour),opacity];}):'');
 }
 // straight and tapered runs of the inner wall
 function lining(line,from,to){
  const tone=(n,s)=>s.colour?lit(cam,n,s.colour):metal(cam,n,ramp),runs=[];
  for(let i=0;i<line.length-1;i++){const flat=Math.abs(line[i+1].r-line[i].r)<1e-6&&!!line[i].colour&&!!line[i+1].colour,last=runs.at(-1);if(last&&last.flat===flat)last.to=i+1;else runs.push({flat,from:i,to:i+1});}
  if(!runs.some(q=>q.flat&&q.to-q.from>3&&line[q.to].x-line[q.from].x>20))return wall(line,from,to,5*RAD,-1,tone);
  return runs.map(q=>{const part=line.slice(q.from,q.to+1);return q.flat&&part.at(-1).x-part[0].x>1e-6?tube(part,from,to,8*RAD):wall(part,from,to,5*RAD,-1,tone);}).join('');
 }
 // straight pieces of a round body on their own, the rest in strips
 const pieces=line=>{
  const out=[];let from=0;
  for(let i=1;i<line.length;i++){
   const last=i===line.length-1,flat=k=>Math.abs(radius(line[k])-radius(line[k-1]))<1e-6;
   if(last||flat(i)!==flat(i+1)){out.push(line.slice(from,i+1));from=i;}
  }
  return out;
 };
 const outer=(line,ramp,width=5*RAD)=>[[top,Math.PI],[Math.PI,end]].map(([a,b])=>pieces(line).map(part=>wall(part,a,b,width,1,n=>metal(cam,n,ramp))).join(''));
 // lines where the outer wall turns away from the reader
 function silhouette(line){
  if(shape.name!=='round')return [135*RAD,315*RAD].map(c=>'M'+along(line,c)).join('');
  return [-1,1].map(way=>{let d='',pen=false;
   line.forEach((s,i)=>{const q=slopeOf(line,i)*axial/strength,a=Math.abs(q)<1?middle+way*Math.acos(q):NaN,b=a<top-1e-6?a+TAU:a,ok=b>=top-1e-6&&b<=end+1e-6;if(ok)d+=(pen?'L':'M')+xy(place(cam,shape,s,b));pen=ok;});return d;}).join('');
 }
 const rim=s=>outline(cam,shape,s,top,upper)+outline(cam,shape,s,lower,end); // the visible part of an outer edge
 const cutFace=(inner,outer,angle,ramp=steel)=>{
  const normal=angle===top?[0,-Math.cos(top),Math.sin(top)]:[0,Math.cos(front),-Math.sin(front)];
  if(cam.facing(...normal)<=0)return '';
  const {diffuse}=light(cam,normal),tone=ramp===steel?mix([126,145,163],[204,215,226],Math.min(1,.2+.9*diffuse)):mix(ramp[1],ramp[2],Math.min(1,.2+.9*diffuse));
  return path('M'+along(inner,angle)+'L'+along([...outer].reverse(),angle)+'Z',css(tone),edged);
 };
 function bolts(b,s,from,to,out){
  if(!b.bolts||Math.abs(cam.sa*cam.cb)<.07)return ''; // nothing to see when the plate is met edge on
  const x=s.x,w=(b.rim+out)/2,size=(out-b.rim)*.23;let d='';
  for(let i=0;i<b.bolts;i++){
   const angle=(i+.5)*TAU/b.bolts,a=angle<top?angle+TAU:angle;
   if(a<from+.06||a>to-.06)continue;
   const [y,z]=shape.at(a,s.r,w),circle=(at,k)=>'M'+Array.from({length:12},(_,j)=>xy(cam.point(at,y+size*k*Math.sin(j*TAU/12),z+size*k*Math.cos(j*TAU/12)))).join('L')+'Z';
   d+=path(circle(x,1.3),'#5a6977')+path(circle(x+turned*size*1.1,1),metal(cam,[turned*.8,.5,.2]),`stroke="${edge}" stroke-width=".6"`);
  }
  return d;
 }
 // the plane side of a ring or plate that is turned to the reader
 const plate=(b,s,inner,out,from,to)=>path(face(cam,shape,{x:s.x,r:s.r,w:inner},{x:s.x,r:s.r,w:out},from,to),metal(cam,[turned,0,0],b.ramp),edged)+bolts(b,s,from,to,out);
 // a wire is a line with a dark edge and a light side; where the wall is cut it shows its round section
 const wire=(z,from,to)=>{
  const d=outline(cam,shape,{x:z.x,r:z.r},from,to),k=z.size*2*cam.scale,[a,b,c]=[z.ramp[0],z.ramp[1],z.ramp[2]].map(css),p=[-.13*k,-.17*k].map(n2);
  return `<path d="${d}" fill="none" stroke="${a}" stroke-width="${n2(k)}"/><path d="${d}" fill="none" stroke="${b}" stroke-width="${n2(k*.74)}"/><path d="${d}" fill="none" stroke="${c}" stroke-width="${n2(k*.24)}" transform="translate(${p.join(' ')})"/>`;
 };
 const wireEnd=(z,angle)=>path('M'+Array.from({length:14},(_,i)=>{const [y,w]=shape.at(angle,z.r+z.size*Math.sin(i*TAU/14));return xy(cam.point(z.x+z.size*Math.cos(i*TAU/14),y,w));}).join('L')+'Z',css(mix(z.ramp[1],z.ramp[2],.75)),`stroke="${css(z.ramp[0])}" stroke-width=".8"`);
 const left=body[0].x,right=body.at(-1).x,nearEnd=turned>0?right:left,farEnd=turned>0?left:right;
 const isFar=cap=>turned*((cap.x0+cap.x1)/2-farEnd)<=0,sideOf=b=>b.line?b.line.at(turned>0?-1:0):{x:turned>0?b.x1:b.x0,r:b.r};

 // behind the opening
 for(const cap of caps)if(isFar(cap))far.push(path(outline(cam,shape,sideOf(cap),top,end)+'L'+xy(cam.point(sideOf(cap).x,0,0))+'Z',metal(cam,[turned,0,0],cap.ramp),edged));
 for(const b of bands)if(b.flat)far.push(plate(b,sideOf(b),b.from,sideOf(b).w,top,end));
 for(const z of wires)far.push(wire(z,top,end));
 far.push(lining(line,top,end));
 if(over)far.push(over(cam,shape));
 const within=[...inside].sort((a,b)=>turned*(a.x-b.x)).map(z=>z.draw(cam,shape)).join('');

 // in front of it
 const capParts=cap=>{
  const inner=[cap.x0,cap.x1].map(x=>({x,r:cap.r,w:-cap.r})),out=[cap.x0,cap.x1].map(x=>({x,r:cap.r,w:cap.to})),[high,low]=outer(out,cap.ramp);
  return high+cutFace(inner,out,top,cap.ramp)+low+cutFace(inner,out,end,cap.ramp)+stroke(silhouette(out)+out.map(rim).join(''))+(isFar(cap)?'':plate(cap,sideOf(cap),-cap.r,cap.to,top,end));
 };
 near.push(...caps.filter(isFar).map(capParts));
 {const [high,low]=outer(body,ramp),inner=line.map(s=>({x:s.x,r:s.r})),i=turned>0?-1:0;
  near.push(high+cutFace(inner,body,top)+low+cutFace(inner,body,end)+stroke(silhouette(body)+rim(body[0])+rim(body.at(-1)))+path(face(cam,shape,inner.at(i),body.at(i),top,end),metal(cam,[turned,0,0],ramp),edged));}
 for(const z of [...wires].sort((p,q)=>turned*(p.x-q.x)))near.push(wire(z,top,upper)+wireEnd(z,top)+wire(z,lower,end)+wireEnd(z,end));
 for(const b of [...bands].sort((p,q)=>turned*(p.line[0].x-q.line[0].x))){
  const base=b.line.map(s=>({x:s.x,r:s.r,w:b.from})),[high,low]=outer(b.line,b.ramp),s=sideOf(b);
  near.push(high+cutFace(base,b.line,top,b.ramp)+low+cutFace(base,b.line,end,b.ramp)+(b.flat?stroke(silhouette(b.line)+rim(b.line[0])+rim(b.line.at(-1))):stroke(silhouette(b.line),edge,.7)));
  if(b.flat)near.push(turned*(s.x-nearEnd)>=-1e-6?plate(b,s,b.from,s.w,top,end):plate(b,s,b.from,s.w,lower,end)+plate(b,s,b.from,s.w,top,upper));
 }
 near.push(...caps.filter(c=>!isFar(c)).map(capParts));
 return {defs:defs.join(''),svg:far.join('')+within+near.join('')};
}

// Flow between a cone and the conical shock around it, cut open at the front. The state depends on the ray only:
// field [{tan,colour}] lists the rays from the shock to the body.
export function paintCone({tip,length,field,shell='#7f9bb3'},cam,id='solid'){
 const front=0,top=90*RAD,end=TAU,defs=[],[tx]=tip,bx=tx+length,shock=field[0].tan,body=field.at(-1).tan,facesBase=cam.near>0,apex=cam.point(tx,0,0);
 const at=(tan,angle,x=bx)=>cam.point(x,(x-tx)*tan*Math.sin(angle),(x-tx)*tan*Math.cos(angle));
 const seen=(tan,angle)=>cam.facing(-tan,Math.sin(angle),Math.cos(angle));
 // a conical surface in narrow triangles from the tip
 const surface=(tan,from,to,want,tone)=>steps(from,to,5*RAD).slice(1).map((b,i,all)=>{
  const a=i?all[i-1]:from,m=(a+b)/2;if((seen(tan,m)>0)!==want)return '';
  return tone('M'+xy(apex)+'L'+xy(at(tan,a))+'L'+xy(at(tan,b))+'Z',[-tan,Math.sin(m),Math.cos(m)]);}).join('');
 const ring=(tan,from,to)=>'M'+Array.from({length:61},(_,i)=>xy(at(tan,from+(to-from)*i/60))).join('L');
 const limit=(tan,from,to)=>{ // the lines from the tip where the surface turns away
  const middle=Math.atan2(cam.facing(0,1,0),cam.facing(0,0,1)),strength=Math.hypot(cam.facing(0,1,0),cam.facing(0,0,1)),q=tan*cam.facing(1,0,0)/strength;
  return Math.abs(q)>=1?'':[-1,1].map(way=>{let a=middle+way*Math.acos(q);while(a<from-1e-9)a+=TAU;return a<=to+1e-9?'M'+xy(apex)+'L'+xy(at(tan,a)):'';}).join('');};
 const glass=opacity=>(d,n)=>path(d,metal(cam,n,[[70,96,120],[132,162,188],[196,216,232],[250,252,253]]),`fill-opacity="${opacity}"`);
 const steelTone=(d,n)=>{const c=metal(cam,n);return path(d,c,`stroke="${c}" stroke-width=".7"`);};
 const inward=(d,n)=>glass(.55)(d,n.map(v=>-v));
 const fan=field.slice(1).flatMap((r,i)=>{ // narrow triangles, so that no step of the colour is seen
  const q=field[i],a=channels(q.colour),b=channels(r.colour),n=Math.max(1,Math.ceil(Math.max(...a.map((v,k)=>Math.abs(v-b[k])))/7));
  return Array.from({length:n},(_,k)=>({from:q.tan+(r.tan-q.tan)*k/n,to:q.tan+(r.tan-q.tan)*(k+1)/n,colour:css(mix(a,b,(k+.5)/n))}));});
 const face=angle=>fan.map(z=>path('M'+xy(apex)+'L'+xy(at(z.from,angle))+'L'+xy(at(z.to,angle))+'Z',z.colour,`stroke="${z.colour}" stroke-width=".7"`)).join('');
 const centre=cam.point(bx,0,0),u=at(shock,0).map((v,i)=>v-centre[i]),v=at(shock,top).map((w,i)=>w-centre[i]);
 if(facesBase)defs.push(`<radialGradient id="${id}-base" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform="matrix(${[...u,...v,...centre].map(n2).join(' ')})">${[...field].reverse().map(r=>`<stop offset="${Math.round(r.tan/shock*1e4)/1e4}" stop-color="${r.colour}"/>`).join('')}</radialGradient>`);
 const base=facesBase?path('M'+xy(centre)+'L'+ring(shock,top,end).slice(1)+'Z',`url(#${id}-base)`)+path(ring(body,0,TAU)+'Z',metal(cam,[1,0,0]),edged):'';
 const wallsSeen=(facesBase?'':base)+surface(shock,top,end,false,inward);
 const outerEdge=stroke(ring(shock,top,end)+limit(shock,top,end),'#2b4358',1.1);
 const cutLines=stroke(['M'+xy(apex)+'L'+xy(at(shock,top)),'M'+xy(apex)+'L'+xy(at(shock,front))].join(''),'#101c28',2.2,'data-solid="shock"');
 return {defs:defs.join(''),svg:wallsSeen+surface(body,0,TAU,true,steelTone)+stroke(limit(body,0,TAU)+ring(body,0,TAU),edge,.9)+face(top)+face(front)+base+surface(shock,top,end,true,glass(facesBase?.50:.62))+outerEdge+cutLines};
}

// ---- things that stand in the opening
// a thin sheet across it, for a shock or a contact surface
export const sheet=(s,fill,opacity,line,width=1.6,extra='')=>({x:s.x,draw:(cam,shape)=>path(outline(cam,shape,s,0,TAU)+'Z',fill,`fill-opacity="${opacity}" stroke="${line}" stroke-width="${width}"${extra&&' '+extra}`)});
// a solid body that is not cut, for a piston or a rod
export const solidBody=(line,ramp=steel)=>({x:(line[0].x+line.at(-1).x)/2,draw(cam,shape){
 const middle=Math.atan2(cam.facing(0,1,0),cam.facing(0,0,1)),near=cam.near>0?line.at(-1):line[0],far=cam.near>0?line[0]:line.at(-1);let out='';
 const list=shape.name==='round'?steps(middle-Math.PI/2,middle+Math.PI/2,7*RAD):[-45,45,135].map(a=>a*RAD);
 for(let i=1;i<list.length;i++){
  const a=list[i-1],b=list[i],fill=metal(cam,[0,...shape.normal((a+b)/2)],ramp);
  out+=path('M'+[place(cam,shape,far,a),place(cam,shape,near,a),place(cam,shape,near,b),place(cam,shape,far,b)].map(xy).join('L')+'Z',fill,`stroke="${fill}" stroke-width=".7"`);
 }
 const a=list[0],b=list.at(-1);
 return out+stroke(outline(cam,shape,far,a,b)+'L'+xy(place(cam,shape,near,b))+'M'+xy(place(cam,shape,far,a))+'L'+xy(place(cam,shape,near,a)))+path(outline(cam,shape,near,0,TAU)+'Z',metal(cam,[cam.near,0,0],ramp),edged);
}});
// an upright cylinder, for a sensor, a stem or a foot
export const post=(cam,x,z,y0,y1,size,ramp=steel)=>{
 const ring=(y,from,to)=>Array.from({length:13},(_,i)=>{const a=from+(to-from)*i/12;return xy(cam.point(x+size*Math.cos(a),y,z+size*Math.sin(a)));}).join('L'),middle=Math.atan2(cam.facing(0,0,1),cam.facing(1,0,0)),upper=y1>y0?y1:y0,lower=y1>y0?y0:y1;let out='';
 for(let i=0;i<6;i++){const a=middle-Math.PI/2+Math.PI*i/6,b=a+Math.PI/6,m=(a+b)/2,fill=metal(cam,[Math.cos(m),0,Math.sin(m)],ramp);
  out+=path('M'+[[a,lower],[a,upper],[b,upper],[b,lower]].map(([t,y])=>xy(cam.point(x+size*Math.cos(t),y,z+size*Math.sin(t)))).join('L')+'Z',fill,`stroke="${fill}" stroke-width=".7"`);}
 return out+stroke('M'+ring(lower,middle-Math.PI/2,middle+Math.PI/2)+'M'+[middle-Math.PI/2,middle+Math.PI/2].map(t=>[lower,upper].map(y=>xy(cam.point(x+size*Math.cos(t),y,z+size*Math.sin(t)))).join('L')).join('M'))
  +path('M'+ring(upper,0,TAU)+'Z',metal(cam,[0,1,0],ramp),edged);
};
// a line around the visible part of the inner wall
export const mark=(s,colour,width,extra='')=>({x:s.x,draw(cam,shape){
 const middle=Math.atan2(cam.facing(0,1,0),cam.facing(0,0,1));
 return stroke(shape.name==='round'?outline(cam,shape,s,Math.max(Math.PI/2,middle+Math.PI/2),middle+1.5*Math.PI):outline(cam,shape,s,90*RAD,315*RAD),colour,width,extra);
}});
