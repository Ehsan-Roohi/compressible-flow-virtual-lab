// Streamlines of a calculated plane flow. A drawing follows them in the coordinates of its own solution, through the very
// states that it paints, and hands them over in the coordinates of its picture. So a line always belongs to the colours
// around it, and every picture shows its streamlines in the same way.

const boxOf=list=>list.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[Infinity,Infinity,-Infinity,-Infinity]);
const holds=(x,y,list)=>{let odd=false;for(let i=0,j=list.length-1;i<list.length;j=i++){const [a,b]=list[i],[c,d]=list[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd;}return odd;};

// ---- where the lines start: at equal distances, so that the same mass flows between two neighbours
export const evenly=(from,to,n)=>Array.from({length:n},(_,i)=>from+(to-from)*(i+.5)/n);
// A body parts the stream: the lines stand evenly on both sides of the one that would end at its nose.
export const besides=(middle,from,to,step)=>{const out=[];for(let k=Math.ceil((from-middle)/step-.5);middle+(k+.5)*step<=to;k++)out.push(middle+(k+.5)*step);return out;};

// ---- the ways through a solution
// Through areas of uniform flow, {poly, theta}, given in the order of painting: the last one lies on top. The line is
// straight in each of them. It ends where no area is left, or at one without a direction (null), where the state is not known.
export function throughAreas(areas,starts){
 const list=areas.filter(a=>a.poly.length>2).map(({poly,theta})=>({poly,theta,box:boxOf(poly)}));if(!list.length)return [];
 const all=boxOf(list.flatMap(({box:b})=>[[b[0],b[1]],[b[2],b[3]]])),near=1e-7*Math.hypot(all[2]-all[0],all[3]-all[1]);
 // A field can have thousands of areas. Each column of the picture knows its own ones.
 const count=Math.max(1,Math.min(400,Math.round(list.length/8))),wide=(all[2]-all[0])/count,columnOf=x=>Math.max(0,Math.min(count-1,Math.floor((x-all[0])/wide))),columns=Array.from({length:count},()=>[]);
 for(const a of list)for(let k=columnOf(a.box[0]-wide*1e-3),end=columnOf(a.box[2]+wide*1e-3);k<=end;k++)columns[k].push(a);
 const at=(x,y)=>{const a=columns[columnOf(x)].findLast(({box:b,poly})=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]&&holds(x,y,poly));return a?.theta===null?undefined:a;};
 return starts.map(([x,y])=>{
  const path=[[x,y]];let area=at(x+near,y);
  for(let n=0;area&&n<3000;n++){
   const u=Math.cos(area.theta),v=Math.sin(area.theta);let next,far;
   for(let k=columnOf(x);k<count&&k>=0&&far===undefined;k+=u>0?1:-1){
    const last=u>0?k===count-1:!k,edge=last?Infinity:(all[0]+wide*(k+(u>0?1:0))-x)/u+near,ahead=[];
    for(const {poly} of columns[k])for(let i=0,j=poly.length-1;i<poly.length;j=i++){ // where the line meets the edge of an area
     const [a,b]=poly[j],[c,d]=poly[i],p=(a-x)*v-(b-y)*u,q=(c-x)*v-(d-y)*u;if(p>0===q>0)continue;
     const f=p/(p-q),t=(a+f*(c-a)-x)*u+(b+f*(d-b)-y)*v;if(t>near&&t<=edge)ahead.push(t);
    }
    for(const t of ahead.sort((a,b)=>a-b)){
     next=at(x+(t+near)*u,y+(t+near)*v)??at(x+(t+60*near)*u,y+(t+60*near)*v); // a hairline between two areas is no end
     if(next&&Math.abs(next.theta-area.theta)<1e-9)continue;
     far=t;break;
    }
   }
   if(far===undefined)break;
   x+=far*u;y+=far*v;path.push([x,y]);area=next;
  }
  return path;
 });
}
// Through the strips of a channel, {left, right, bottoms, tops, states}: straight lines from the left to the right edge of a
// strip part its states from one another, the first and the last line are the walls.
export function throughStrips(strips,starts){
 return starts.map(([x,y])=>{
  const path=[[x,y]];
  for(const {left,right,bottoms,tops,states} of strips){
   if(right<=x)continue;
   const n=states.length,slope=k=>(tops[k]-bottoms[k])/(right-left),height=k=>bottoms[k]+slope(k)*(x-left);let i=0,from=-1;
   while(i<n-1&&y>height(i+1))i++;
   for(let k=0;k<=4*n&&x<right;k++){
    const m=Math.tan(states[i].theta);let to=right,next=i;
    if(i<n-1&&from!==i+1&&m-slope(i+1)>1e-9){const t=x+Math.max(0,height(i+1)-y)/(m-slope(i+1));if(t<to){to=t;next=i+1;}}
    if(i>0&&from!==i-1&&slope(i)-m>1e-9){const t=x+Math.max(0,y-height(i))/(slope(i)-m);if(t<to){to=t;next=i-1;}}
    y+=m*(to-x);x=to;path.push([x,y]);if(next!==i){from=i;i=next;}
   }
  }
  return path;
 });
}
// Through a duct at constant shares of its half height, sections {x, h}. In a narrow throat the lines would lie on each other:
// there only every second, fourth … one goes on, counted from the wall, so that they stay apart. One list of pieces per line.
export function throughDuct(sections,n,least=5){
 const goes=(i,h)=>{let every=1;while(every<n&&h/n*every<least)every*=2;return !i||i%every===0&&2*h*(n-i-.5)/n>=least;};
 return evenly(0,1,n).map((f,k)=>{
  const parts=[];let part=null;
  for(const {x,h} of sections)if(goes(n-1-k,h)){if(!part)parts.push(part=[]);part.push([x,f*h]);}else part=null;
  return parts;
 });
}
// Through a field that is known on the cross-sections of a channel, {x, y: […], flux: […]}: between two lines, and between a
// line and the wall, flows the same share of the mass in every section.
export function throughSections(sections,shares){
 const sums=sections.map(({y,flux})=>{const s=[0];for(let i=1;i<y.length;i++)s.push(s[i-1]+(y[i]-y[i-1])*(flux[i]+flux[i-1])/2);return s;});
 return shares.map(f=>sections.map(({x,y},k)=>{const s=sums[k],m=f*s.at(-1);let i=1;while(i<s.length-1&&s[i]<m)i++;return [x,y[i-1]+(y[i]-y[i-1])*(s[i]>s[i-1]?(m-s[i-1])/(s[i]-s[i-1]):0)];}));
}
// Through a field that changes from point to point: `angle(x,y)` is the direction of the flow, or nothing where the solution
// ends. Where the direction jumps, at a shock, the line bends at this very place.
export function throughField(angle,starts,step){
 const none=a=>a===null||a===undefined||a!==a;
 return starts.map(([x,y])=>{
  const path=[[x,y]],steer=(d,way)=>angle(x+d*Math.cos(way),y+d*Math.sin(way));let a=angle(x,y),long=step;
  const until=(d,way,fits)=>{let lo=0,hi=d;for(let i=0;i<30;i++){const m=(lo+hi)/2;if(fits(steer(m,way)))lo=m;else hi=m;}return [lo,hi];};
  for(let n=0;!none(a)&&n<4000;n++){
   let d=long,b=steer(d,a);const even=()=>!none(b)&&Math.abs(b-a)<1e-9; // the steps grow while the direction stays the same
   if(d>step&&!even())b=steer(d=step,a);
   long=even()?Math.min(2*d,8*step):step;
   const jump=!none(b)&&Math.abs(b-a)>.02,way=none(b)||jump?a:(a+b)/2,c=jump||none(b)||way===a?b:steer(d,way);let go=d;
   if(none(c))[go]=until(d,way,q=>!none(q));else if(jump)[,go]=until(d,way,q=>!none(q)&&Math.abs(q-a)<Math.abs(q-b));
   x+=go*Math.cos(way);y+=go*Math.sin(way);path.push([x,y]);a=none(c)?null:jump?angle(x,y):c;
  }
  return path;
 });
}

// ---- the picture
const gap=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
// a line with only those of its points that its shape needs
function thin(points,off=.04){
 const keep=new Set([0,points.length-1]),open=[[0,points.length-1]];
 while(open.length){
  const [i,j]=open.pop(),[a,b]=[points[i],points[j]],l=gap(a,b);let far=off,at=0;
  for(let k=i+1;k<j;k++){const p=points[k],d=l<1e-9?gap(p,a):Math.abs((b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]))/l;if(d>far){far=d;at=k;}}
  if(at){keep.add(at);open.push([i,at],[at,j]);}
 }
 return [...keep].sort((a,b)=>a-b).map(i=>points[i]);
}
// the parts of the lines inside a frame of the picture
export function framed(paths,[x0,y0,x1,y1]){
 return paths.flatMap(path=>{
  const out=[];let last=null;
  for(let i=1;i<path.length;i++){
   const [p,q]=[path[i-1],path[i]];let from=0,to=1;
   for(const [a,b,lo,hi] of [[p[0],q[0],x0,x1],[p[1],q[1],y0,y1]]){
    if(Math.abs(b-a)<1e-12){if(a<lo||a>hi)to=-1;continue;}
    const s=(lo-a)/(b-a),t=(hi-a)/(b-a);from=Math.max(from,Math.min(s,t));to=Math.min(to,Math.max(s,t));
   }
   if(from>=to){last=null;continue;}
   const at=f=>[p[0]+f*(q[0]-p[0]),p[1]+f*(q[1]-p[1])];
   if(!last||from>0)out.push(last=[at(from)]);
   last.push(at(to));if(to<1)last=null;
  }
  return out;
 });
}
// White lines with a dark rim can be read on every colour, dark ones with a white rim on a picture without colours. Open heads at equal distances show the direction. The strokes are
// one path for the rims and one for the lines, without any fill, so that no other reader of the drawing takes them for an area.
const xy=p=>`${+p[0].toFixed(2)} ${+p[1].toFixed(2)}`;
export function streamlinesSVG(paths,{first=34,every=150,dark=false}={}){
 let count=0;
 const d=paths.map(points=>{
  const p=thin(points.filter((q,i)=>!i||gap(q,points[i-1])>1e-6)),ends=[0];for(let i=1;i<p.length;i++)ends.push(ends[i-1]+gap(p[i],p[i-1]));
  const long=ends.at(-1);if(!(long>10))return '';count++;
  let out='M'+p.map(xy).join('L');
  for(let s=Math.min(first,long*.6);s<=long-5;s+=every){
   let i=1;while(i<p.length-1&&ends[i]<s)i++;
   const at=Math.min(Math.max(s,ends[i-1]+Math.min(7,(ends[i]-ends[i-1])/2)),ends[i]),l=ends[i]-ends[i-1]||1,u=[(p[i][0]-p[i-1][0])/l,(p[i][1]-p[i-1][1])/l],q=[p[i-1][0]+u[0]*(at-ends[i-1]),p[i-1][1]+u[1]*(at-ends[i-1])];
   out+=`M${xy([q[0]-6*u[0]+3.2*u[1],q[1]-6*u[1]-3.2*u[0]])}L${xy(q)}L${xy([q[0]-6*u[0]-3.2*u[1],q[1]-6*u[1]+3.2*u[0]])}`;
  }
  return out;
 }).join('');
 const stroke=look=>`<path d="${d}" fill="none" stroke-linecap="round" stroke-linejoin="round" ${look}/>`;
 return count?`<g data-streamlines="${count}" pointer-events="none">${stroke(dark?'stroke="#ffffff" stroke-width="3.4" stroke-opacity=".8"':'stroke="#0d2733" stroke-width="3.2" stroke-opacity=".6"')}${stroke(`stroke="${dark?'#17607d':'#ffffff'}" stroke-width="1.5"`)}</g>`:'';
}
// Words that a streamline runs through get a rim of their own, dark around white letters and white around dark ones. It stands
// in the style, because the page takes every other outline from the words of a drawing.
const listOf=text=>{const v=[...text.matchAll(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)].map(Number);return Array.from({length:v.length>>1},(_,i)=>[v[2*i],v[2*i+1]]);};
export function rimmedLabels(svg){
 const lines=[...svg.matchAll(/<g data-streamlines="\d+"[^>]*><path d="([^"]*)"/g)].flatMap(m=>m[1].split('M').slice(1).map(listOf));if(!lines.length)return svg;
 return svg.replace(/<text\b([^>]*)>([\s\S]*?)<\/text>/g,(all,look,content)=>{
  const read=key=>new RegExp(`(?:^|\\s)${key}="([^"]*)"`).exec(look)?.[1],size=Number(read('font-size')??16),wide=[...content.replace(/<[^>]*>/g,'').replace(/&[^;]+;/g,'x')].length*size*.52,anchor=read('text-anchor'),down=/scale\(1 -1\)/.test(look),y=Number(read('y')??0);
  const x=Number(read('x')??0)-(anchor==='middle'?wide/2:anchor==='end'?wide:0),box=[x-2,y-(down?.25:.8)*size,x+wide+2,y+(down?.8:.25)*size];
  if(!framed(lines,box).length)return all;
  const ink=/fill:\s*([^;"]+)/.exec(read('style')??'')?.[1]??read('fill')??'#000000',light=/^(white|#fff|#ffffff)$/i.test(ink);
  const old=read('style'),rim=`stroke:${light?'#14202b':'#ffffff'};stroke-width:${light?3:3.4}px;stroke-opacity:${light?.75:.85};stroke-linejoin:round;paint-order:stroke`;
  return `<text${old===undefined?look:look.replace(/\sstyle="[^"]*"/,'')} style="${old?old.replace(/;?\s*$/,';'):''}${rim}">${content}</text>`;
 });
}
