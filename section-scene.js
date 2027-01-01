// A plane flow as a solid model. The finished drawing of the section stands upright in the middle, just as it is; the
// ramps, walls and bodies in it are blocks of steel that reach out of it towards the reader. Nothing is calculated here:
// the outline of every block is read from the drawing, so both views always show the same solution.
import {createCamera,metal,lit,between,path,stroke,xy,n2,edge,RAD,TAU,round,paintDevice} from './solid-view.js?v=20261231-cfd';
import {homeCamera,textWidth,triad,flange} from './scene-3d.js?v=20261231-streams';

const back=64,front={below:44,body:30,above:0}; // how far a solid reaches behind the section and in front of it
const thickness=30,ink='#1e2a35',soft='#45535f';

// ---- reading a finished drawing as a tree, because its groups carry clips, colours and mirrored coordinates
const attributes=text=>Object.fromEntries([...text.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
const numbers=text=>[...text.matchAll(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)].map(Number);
const pairs=text=>{const v=numbers(text);return Array.from({length:v.length>>1},(_,i)=>[v[2*i],v[2*i+1]]);};
class Part{
 constructor(tag,raw,parent,start){this.tag=tag;this.raw=raw;this.parent=parent;this.start=start;}
 get own(){return this.known??=attributes(this.raw);}
 look(key){for(let p=this;p;p=p.parent)if(key in p.own)return p.own[key];} // its own value or the one of a group around it
 under(key,value){for(let p=this;p;p=p.parent)if(key in p.own&&(value===undefined||p.own[key]===value))return p;return null;}
 get moves(){return this.steps??=[...this.parent?.moves??[],...[...(this.own.transform??'').matchAll(/(translate|scale)\(([^)]*)\)/g)].map(m=>[m[1],...numbers(m[2])])];}
 at(p){return this.moves.reduceRight(([x,y],[kind,a,b=kind==='scale'?a:0])=>kind==='scale'?[x*a,y*b]:[x+a,y+b],p);} // in the coordinates of the page
 get points(){return shapes(this).flat().map(p=>this.at(p));}
}
// the outlines of a line, polygon, rectangle or path without curves, in its own coordinates
export function shapes(part){
 const a=part.own,n=key=>Number(a[key]??0);
 if(part.tag==='line')return [[[n('x1'),n('y1')],[n('x2'),n('y2')]]];
 if(part.tag==='rect')return [frame(n('x'),n('y'),n('x')+n('width'),n('y')+n('height'))];
 if(part.tag!=='path')return [pairs(a.points??'')];
 const out=[];let x=0,y=0;
 for(const [,kind,text] of a.d.matchAll(/([MLHVhv])([^A-Za-z]*)/g)){
  const v=numbers(text);
  if(kind==='M'||kind==='L')for(let i=0;i<v.length;i+=2){[x,y]=[v[i],v[i+1]];if(kind==='M'&&!i)out.push([]);out.at(-1).push([x,y]);}
  else for(const s of v){if(kind==='H')x=s;else if(kind==='V')y=s;else if(kind==='h')x+=s;else y+=s;out.at(-1).push([x,y]);}
 }
 return out;
}
function readTree(svg){
 const top=new Part('svg','',null,0),leaves=[],clips=new Map();let at=top,sheets=0;top.parts=[];
 for(const m of svg.matchAll(/<(style|title|desc|text)\b([^>]*)>([\s\S]*?)<\/\1>|<(\/?)([\w:-]+)([^>]*?)(\/?)>/g)){
  const end=m.index+m[0].length;
  if(m[1]){const p=new Part(m[1],m[2],at,m.index);p.content=m[3];p.end=end;at.parts.push(p);leaves.push(p);continue;}
  if(m[5]==='svg'){if(!m[4]&&!sheets++)top.raw=m[6];continue;}
  if(m[4]){at.end=end;at=at.parent;continue;}
  const p=new Part(m[5],m[6],at,m.index);at.parts.push(p);
  if(m[7]){p.end=end;leaves.push(p);}else{p.parts=[];at=p;if(p.tag==='clipPath')clips.set(p.own.id,p);}
 }
 return {svg,top,leaves,clips,sheets,size:numbers(top.own.viewBox??'0 0 640 300').slice(2)};
}
// The drawing once more without the parts that stand elsewhere in the model; some parts can be moved or replaced.
function again(d,part,skip,change){
 if(skip(part))return '';
 let out=change?.get(part)?.text;
 if(out===undefined)if(!part.parts)out=d.svg.slice(part.start,part.end);
 else{out=part.parts.map(p=>again(d,p,skip,change)).join('');if(out&&part!==d.top)out=`<${part.tag}${part.raw}>${out}</${part.tag}>`;}
 const by=change?.get(part)?.by;return by&&out?`<g transform="translate(${by.map(n2).join(' ')})">${out}</g>`:out;
}
// what a part is clipped by, from the inside out; each entry lists the outlines of one clip
function clipsOf(d,part){
 const out=[];
 for(let p=part;p;p=p.parent){const clip=d.clips.get(/^url\(#(.+)\)$/.exec(p.own['clip-path']??'')?.[1]);if(clip)out.push(clip.parts.flatMap(shapes).map(list=>list.map(q=>p.at(q))));}
 return out;
}

// ---- shapes in the coordinates of the page: x to the right, y downwards
const frame=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]];
const boxOf=list=>list.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[Infinity,Infinity,-Infinity,-Infinity]);
const middle=list=>list.reduce((s,p)=>[s[0]+p[0]/list.length,s[1]+p[1]/list.length],[0,0]);
const part=([a,b],[c,d],f)=>[a+(c-a)*f,b+(d-b)*f],gap=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const area=list=>list.reduce((s,p,i)=>{const q=list[(i+1)%list.length];return s+p[0]*q[1]-q[0]*p[1];},0)/2;
const inside=([x,y],list)=>{let odd=false;for(let i=0,j=list.length-1;i<list.length;j=i++){const [a,b]=list[i],[c,d]=list[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd;}return odd;};
const near=(p,list)=>Math.min(...list.map((a,i)=>{const b=list[(i+1)%list.length],l=gap(a,b)**2;return gap(p,part(a,b,l?Math.max(0,Math.min(1,((p[0]-a[0])*(b[0]-a[0])+(p[1]-a[1])*(b[1]-a[1]))/l)):0));}));
const cuts=(p,q,list)=>list.flatMap((a,i)=>{ // where p-q crosses an outline, as parts of p-q
 const b=list[(i+1)%list.length],r=[q[0]-p[0],q[1]-p[1]],s=[b[0]-a[0],b[1]-a[1]],k=r[0]*s[1]-r[1]*s[0];if(Math.abs(k)<1e-9)return [];
 const t=((a[0]-p[0])*s[1]-(a[1]-p[1])*s[0])/k,u=((a[0]-p[0])*r[1]-(a[1]-p[1])*r[0])/k;return t>=0&&t<=1&&u>=0&&u<=1?[t]:[];});
// the pieces of a line that lie in a clip: exact for one outline, in small steps for a clip made of many narrow rows
function visible([p,q],clip){
 if(clip.length===1){const t=[0,...cuts(p,q,clip[0]).sort((a,b)=>a-b),1];return t.slice(1).flatMap((b,i)=>b-t[i]>1e-6&&inside(part(p,q,(t[i]+b)/2),clip[0])?[[part(p,q,t[i]),part(p,q,b)]]:[]);}
 const rows=clip.map(boxOf),n=Math.ceil(gap(p,q)/1.5),runs=[];
 for(let i=0;i<=n;i++){
  const s=part(p,q,i/n);if(!rows.some(b=>s[0]>=b[0]&&s[0]<=b[2]&&s[1]>=b[1]&&s[1]<=b[3]))continue;
  if(runs.length&&i-runs.at(-1)[1]<5)runs.at(-1)[1]=i;else runs.push([i,i]);
 }
 return runs.filter(([a,b])=>b-a>5).map(([a,b])=>[part(p,q,a/n),part(p,q,b/n)]);
}
const edgesOf=parts=>parts.flatMap(p=>shapes(p).flatMap(l=>l.slice(1).map((q,i)=>[p.at(l[i]),p.at(q)])));
const clean=list=>list.filter((p,i)=>!i||gap(p,list[i-1])>.05);

// ---- solids: {side, points, region} with the outline of the block and of the wall in the drawing
const slab=(line,below,more={})=>{ // a wall with some metal behind it
 const list=clean(line),y=below?Math.max(...list.map(p=>p[1]))+thickness:Math.min(...list.map(p=>p[1]))-thickness;
 return {side:below?'below':'above',slab:true,points:[...list,[list.at(-1)[0],y],[list[0][0],y]],...more};
};
const slabs=(walls,window,more)=>{const y=middle(window)[1];return walls.map(w=>slab(w,middle(w)[1]>y,more?.(w)));};
const enclosed=(lower,upper)=>[...upper,...[...lower].reverse()];
// a flat plate has no thickness in the drawing; here it is a thin sheet of metal
function sheetMetal(points){
 const list=clean(points);if(Math.abs(area(list))>20)return list;
 const line=[...new Map(list.map(p=>[n2(p[0]),p])).values()].sort((a,b)=>a[0]-b[0]);
 return [...line.map(([x,y])=>[x,y-1.5]),...line.reverse().map(([x,y])=>[x,y+1.5])];
}
// a line with only those of its points that are needed for its shape
function fewer(points,off=.15){
 const [a,b]=[points[0],points.at(-1)];let far=0,at=0;points.forEach((p,i)=>{const l=gap(p,part(a,b,(p[0]-a[0])/(b[0]-a[0]||1)));if(l>far)[far,at]=[l,i];});
 return far>off?[...fewer(points.slice(0,at+1),off).slice(0,-1),...fewer(points.slice(at),off)]:[a,b];
}
const chains=lines=>{ // lines that follow one another are one wall
 const out=[];for(const l of lines){const [p,q]=l.points,last=out.at(-1);if(last&&gap(last.at(-1),p)<.1)last.push(q);else out.push([p,q]);}return out;
};

// ---- what each kind of drawing shows: the window of the section, its solids and its shocks. A reader leaves out the
// walls it has turned into solids; `marks` are drawn on the first solid, `legend` stays upright below the model.
const black=p=>['#000','#000000','black','#111'].includes(p.look('stroke'))&&!('stroke-dasharray' in p.own);
const line=width=>p=>p.tag==='line'&&black(p)&&p.own['stroke-width']===width;
const filled=(d,...colours)=>d.leaves.filter(p=>(p.tag==='polygon'||p.tag==='path')&&colours.includes(p.own.fill)&&p.parent.tag!=='clipPath');
const groups=(d,key)=>[...new Set(d.leaves.map(p=>p.under(key)).filter(Boolean))];
const readers={
 oblique:corner,expansion:corner,
 collision(d){ // two shocks from one wall or from opposite walls; without an upper wall the gas is open at the top
  const walls=chains(d.leaves.filter(p=>p.tag==='line'&&p.own.stroke==='#52616c'&&p.own['stroke-width']==='3')),[x0,y0,x1,y1]=boxOf(d.leaves.filter(p=>p.tag==='polygon'&&p.own['stroke-width']==='0.35').flatMap(p=>p.points));
  const lower=walls.find(w=>middle(w)[1]>(y0+y1)/2),upper=walls.find(w=>w!==lower);
  return lower&&{window:enclosed(lower,upper??[[x0,y0],[x1,y0]]),solids:walls.map(w=>slab(w,w===lower)),shocks:d.leaves.filter(line('2.2')),skip:[]};
 },
 shockFanReference(d){
  const walls=d.leaves.filter(p=>p.tag==='polyline'&&p.own.stroke==='#111'&&p.parent===d.top).map(p=>p.points).sort((a,b)=>middle(b)[1]-middle(a)[1]),metal=filled(d,'#b1b7bc');
  return walls.length===2&&{window:enclosed(...walls),solids:walls.map((w,i)=>slab(w,!i,{region:metal[1-i]?.points})),shocks:d.leaves.filter(p=>p.under('data-wave-kind','Oblique shock')),skip:metal};
 },
 ramjetInlet(d){
  const window=d.clips.get('inletGas')?.parts.flatMap(shapes)[0],metal=d.leaves.filter(p=>p.under('data-inlet-solid'));if(!window)return null;
  const walls=chains(d.leaves.filter(p=>p.tag==='line'&&p.own.stroke==='#4c5964'&&p.own['stroke-width']==='3')).filter(w=>w.at(-1)[0]-w[0][0]>1),y=middle(window)[1];
  const solids=walls.map(w=>slab(w,middle(w)[1]>y,{region:metal.find(p=>p.own.fill&&(middle(p.points)[1]>y)===(middle(w)[1]>y))?.points}));
  return {window,solids,shocks:d.leaves.filter(line('2.5')),skip:metal,marks:anglesOn(d,solids)};
 },
 multiRampInlet:d=>d.leaves.some(p=>p.under('data-solid'))?ramps(d):spike(d),
 wall(d){ // a channel or one wall
  const metal=filled(d,'#edf0f2'),clip=d.leaves.find(p=>p.under('clip-path')),window=clip&&clipsOf(d,clip).at(-1)[0];if(!window||!metal.length||d.top.parts.some(p=>'data-local-reflection-schematic' in p.own))return null;
  const walls=metal.map(p=>({line:p.points.slice(0,-2),base:p.points.at(-1)[1]}));
  if(walls.length>1)return {window,solids:walls.map(({line:w,base})=>slab(w,base>middle(w)[1])),shocks:d.leaves.filter(p=>black(p)&&p.own['stroke-width']==='1.35'),skip:metal,inner:d.leaves.filter(p=>p.own.stroke==='#8e6d42')};
  const [{line:all,base}]=walls,[x0,y0,x1,y1]=boxOf(window),w=all.filter(p=>p[0]>x0&&p[0]<x1),below=base>middle(w)[1],y=below?y0:y1;
  return {window:[[w[0][0],y],[w.at(-1)[0],y],...[...w].reverse()],solids:[slab(w,below,{tones:tonesOf(d.leaves.filter(p=>p.tag==='line'&&p.own['stroke-width']==='2.3'))})],shocks:d.leaves.filter(line('1.35')),skip:metal};
 },
 airfoil(d){
  const [solid]=filled(d,'#f2f4f5'),window=clipsOf(d,solid)[0]?.[0];if(!window)return null;
  const below=d.leaves.filter(p=>p.tag==='line'&&Number(p.own.y1)>280);
  return {window,solids:[{side:'body',points:sheetMetal(solid.points),tones:tonesOf(d.leaves.filter(p=>p.under('data-surface-region')&&p.own.stroke!=='#17212b'))}],shocks:d.leaves.filter(p=>p.under('data-wave','shock')),waves:d.leaves.filter(p=>p.under('data-wave')),skip:[solid],
   ruler:d.leaves.filter(p=>p.tag==='text'&&p.points&&Number(p.own.y)>boxOf(window)[3]&&Number(p.own.y)<280),legend:[...below,...d.leaves.filter(p=>p.tag==='text'&&Number(p.own.y)>280)],
   arrows:groups(d,'data-flow-region').map(g=>({arrow:g,label:d.leaves.find(p=>p.tag==='text'&&p.under('data-airfoil-region',g.own['data-flow-region']))}))};
 },
 wedge(d){
  const [solid]=filled(d,'#d7d9d5','#d5b488'),walls=filled(d,'#a8adb3');if(!solid)return null;
  const gas=boxOf(clipsOf(d,solid)[0]?.[0]??d.leaves.filter(p=>p.tag==='polygon'&&p!==solid&&!walls.includes(p)&&p.look('fill')!=='#ffffff').flatMap(p=>p.points)),axis=(gas[1]+gas[3])/2;
  return {window:frame(...gas),solids:[{side:'body',points:clean(solid.points)},...walls.map(p=>{const below=middle(p.points)[1]>axis,[x0,y0,x1,y1]=boxOf(p.points),y=below?y0:y1;return slab([[x0,y],[x1,y]],below,{region:p.points});})],shocks:d.leaves.filter(line('2')),skip:[solid,...walls],arrows:groups(d,'data-flow-angle').map(arrow=>({arrow}))};
 },
 nozzleMoc(d){
  const field=d.leaves.find(p=>p.under('data-nozzle-moc-field')),window=field&&clipsOf(d,field)[0]?.[0],walls=d.leaves.filter(p=>p.tag==='polyline'&&p.look('stroke-width')==='2.5').map(p=>p.points);
  if(!window||walls.length!==2||d.size[1]>400)return null;
  const solids=slabs(walls,window),small=p=>p.under('font-size','13');for(const s of solids)s.region=s.points;
  return {window,solids,shocks:[],skip:[],legend:d.leaves.filter(small)};
 },
 cfd(d){ // a calculated field on its mesh, in plane walls or in a round device that is cut open
  const leaves=key=>d.leaves.filter(p=>key in p.own),[gas]=leaves('data-cfd-gas'),metal=leaves('data-cfd-solid'),of=(...sides)=>metal.filter(p=>sides.includes(p.own['data-cfd-solid']));if(!gas)return null;
  const window=clean(gas.points),y=middle(frame(...boxOf(window)))[1],row=p=>fewer(pairs(p.own['data-cfd-line'])).map(([x,r])=>({x,r})),ends=p=>{const [x0,y0,x1,y1]=boxOf(p.points);return [{x:x0,r:(y1-y0)/2},{x:x1,r:(y1-y0)/2}];},wall=of('shell').find(p=>'data-cfd-line' in p.own);
  return {window,solids:of('below','above','body').map(p=>({side:p.own['data-cfd-solid'],points:sheetMetal(p.points)})),axis:y,device:wall&&{line:row(wall),joint:Number(wall.own['data-cfd-joint']),caps:of('cap').map(ends)},
   turned:[...of('turned').map(row),...of('piston').map(ends)],areas:leaves('data-cfd-region').map(p=>({name:p.own['data-cfd-region'],points:p.points})),shocks:[],skip:[...metal,...leaves('data-cfd-rim')],legend:d.leaves.filter(p=>p.under('data-cfd-legend'))};
 },
 jet(d){ // the lip of the nozzle and the flow around it
  const lip=d.leaves.find(p=>p.tag==='line'&&p.own['stroke-width']==='3'),window=lip&&clipsOf(d,lip)[0]?.[0];if(!window)return null;
  const [p,q]=lip.points;return {window,solids:[{side:'body',points:[p,q,[q[0],q[1]-9],[p[0],p[1]-9]]}],shocks:d.leaves.filter(line('2.5')),skip:[]};
 },
};
export const sectionKinds=new Set(Object.keys(readers));
// lines that show a property on a surface: the surface takes their colour
const tonesOf=lines=>lines.length?lines.map(p=>({points:p.points,colour:p.look('stroke')})):undefined;
// An angle that is measured from a line inside a solid stands on the front of this solid: the dashed line, its arc and its name.
function anglesOn(d,solids){
 const out=[];
 d.leaves.forEach((p,i)=>{
  if(p.tag!=='line'||!('stroke-dasharray' in p.own))return;
  const solid=solids.find(s=>front[s.side]>0&&inside(middle(p.points),s.points)),parts=[p];if(!solid)return;
  for(let k=i+1;['polyline','text'].includes(d.leaves[k]?.tag)&&parts.length<3;k++)parts.push(d.leaves[k]);
  out.push({solid,parts});
 });
 return out;
}
function corner(d,kind){
 const wall=d.leaves.find(p=>'data-corner-wall' in p.own),fluid=d.leaves.find(p=>p.under('data-corner-fluid'));if(!wall||!fluid)return null;
 const window=clipsOf(d,fluid)[0][0],below=middle(wall.points)[1]>middle(window)[1],after=d.leaves.slice(d.leaves.indexOf(wall)+1),hatch=after.filter(p=>p.tag==='line'&&p.own.stroke==='#8895a0'&&!('stroke-dasharray' in p.own)||'data-angle-rim' in p.own);
 // a ramp angle is measured from the extended floor, which lies in the metal: the angles stand on the front of the block;
 // the angles of an expansion lie in the gas and get a light rim there
 const angles=after.filter(p=>!hatch.includes(p)&&!p.under('data-flow-region-number')&&!p.under('data-view-frame')),block=slab(wall.points,below),model={window,solids:[block],shocks:d.leaves.filter(p=>p.under('data-corner-fluid')&&line('2.2')(p)),skip:[wall,...hatch]};
 if(kind==='oblique')return {...model,marks:[{solid:block,parts:angles}]};
 return {...model,change:new Map(angles.filter(p=>p.tag!=='text').map(p=>[p,{text:`<${p.tag}${p.raw.replace(/\sstroke(-width)?="[^"]*"/g,'')} stroke="#ffffff" stroke-width="2.8" stroke-opacity=".6"/>`+d.svg.slice(p.start,p.end)}]))};
}
function ramps(d){
 const plate=d.leaves.find(p=>'data-uncomputed-background' in p.own),gas=d.leaves.filter(p=>p.parent.tag==='clipPath').flatMap(shapes);if(!plate||!gas.length)return null;
 const window=frame(...boxOf(gas.flat()));
 const solids=[],wedges=[];
 for(const g of groups(d,'data-solid')){
  const name=g.own['data-solid'],points=clean(g.parts.find(p=>(p.own.fill??'none')!=='none').points),[a,b,c,e]=boxOf(points);
  if(/wall/.test(name)){const below=name.startsWith('lower'),y=below?b:e;solids.push(slab([[a,y],[c,y]],below));}else wedges.push(points);
 }
 if(!wedges.length||wedges.some(l=>l.length<3))return null; // no attached shock, so no ramp in the drawing
 // the two sides of one wedge share the line in the middle
 if(wedges.length===2)solids.unshift({side:'body',points:[...wedges[0].slice(0,-1),...wedges[1].slice(1,-1).reverse()]});
 else for(const points of wedges){ // where a ramp turns away from the gas, the metal goes deeper than the tip
  const below=solids.some(s=>s.side==='above'),ramp=points.slice(0,-1),deep=slab(ramp,below),y=points[0][1],turned=ramp.some(p=>below?p[1]>y+1:p[1]<y-1);solids.unshift(turned?deep:{side:deep.side,points});
 }
 return {window,gas,solids,shocks:d.leaves.filter(p=>p.tag==='path'&&black(p)&&Number(p.own['stroke-width'])>=2),skip:d.leaves.filter(p=>p.under('data-solid')),
  change:new Map([[plate,{text:`<path d="${[window,...solids.map(s=>s.points)].map(l=>'M'+l.map(xy).join('L')+'Z').join('')}" fill="${plate.own.fill}" fill-rule="evenodd" clip-path="url(#section-window)" data-uncomputed-background="true"/>`}]])};
}
function spike(d){
 const cowls=filled(d,'#a8adb3'),axis=d.size[1]/2,sides=d.leaves.filter(p=>p.tag==='line'&&p.own.stroke==='#56616a'&&p.points.some(q=>Math.abs(q[1]-axis)<.01)).map(p=>p.points).sort((a,b)=>a[1][1]-b[1][1]);if(sides.length!==2||cowls.length!==2)return null;
 const [upper,lower]=cowls.map(p=>p.points).sort((a,b)=>middle(a)[1]-middle(b)[1]),[x0,y0,,y1]=boxOf(filled(d,...new Set(d.leaves.filter(p=>p.tag==='polygon').map(p=>p.own.fill))).filter(p=>!cowls.includes(p)).flatMap(p=>p.points)),[tip,end]=sides[0];
 const window=[[x0,y0],[upper[0][0],y0],...upper.slice(0,3),end,sides[1][1],...lower.slice(0,3).reverse(),[lower[0][0],y1],[x0,y1]];
 return {window,solids:[{side:'body',points:[tip,end,sides[1][1]]},{side:'above',points:upper},{side:'below',points:lower}],shocks:d.leaves.filter(line('2.5')),skip:cowls};
}

// ---- painting
const P=(cam,[x,y],z)=>cam.point(x,cam.cy-y,z);
const outward=(points,i,turn)=>{const p=points[i],q=points[(i+1)%points.length],l=gap(p,q)||1;return [(q[1]-p[1])/l*turn,(q[0]-p[0])/l*turn,0];};
const facesOf=points=>{const turn=area(points)>0?1:-1;return points.map((_,i)=>outward(points,i,turn));};
const cutTone=cam=>between('#9fb0bf','#ccd7e2',.55+.45*cam.facing(0,0,1)); // steel where it was cut, as in the other models
const edged=`stroke="${edge}" stroke-width=".9" stroke-linejoin="round"`;
// The sides of a block between two depths that are turned to the reader. Where the block goes on behind the section or in
// front of it no line is drawn.
function sides(cam,s,z0,z1,{on0=false,on1=false}={}){
 const {points,tones}=s,n=points.length,normals=s.normals??=facesOf(points),seen=normals.map(v=>cam.facing(...v)>1e-6),order=points.map((_,i)=>i).filter(i=>seen[i]);let out='';
 order.sort((i,j)=>(points[i][0]+points[(i+1)%n][0]-points[j][0]-points[(j+1)%n][0])*cam.near); // the reader looks from this end
 for(const i of order){
  const p=points[i],q=points[(i+1)%n],m=part(p,q,.5),own=tones?.find(t=>near(m,t.points)<2.5),tone=own?lit(cam,normals[i],own.colour):metal(cam,normals[i]);
  out+=path('M'+[P(cam,p,z0),P(cam,q,z0),P(cam,q,z1),P(cam,p,z1)].map(xy).join('L')+'Z',tone,`stroke="${tone}" stroke-width=".7"`)
   +stroke((on0?'':`M${xy(P(cam,p,z0))}L${xy(P(cam,q,z0))}`)+(on1?'':`M${xy(P(cam,p,z1))}L${xy(P(cam,q,z1))}`));
 }
 points.forEach((p,i)=>{ // edges along the block, where its outline bends
  const j=(i+n-1)%n;if(!seen[i]&&!seen[j])return;
  if(seen[i]!==seen[j]||normals[i][0]*normals[j][0]+normals[i][1]*normals[j][1]<.995)out+=stroke(`M${xy(P(cam,p,z0))}L${xy(P(cam,p,z1))}`);
 });
 return out;
}
const outline=(cam,points,z)=>'M'+points.map(p=>xy(P(cam,p,z))).join('L')+'Z';
// the face of a block that looks at the reader, a little brighter at the top and with a bright upper rim
function face(cam,s,z,id,cut){
 const tone=cut?cutTone(cam):metal(cam,[0,0,1]),at=s.points.map(p=>P(cam,p,z)),ys=at.map(p=>p[1]),turn=s.normals??=facesOf(s.points),low=p=>n2(p[0])+' '+n2(p[1]+1.3);
 return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${n2(Math.min(...ys))}" x2="0" y2="${n2(Math.max(...ys))}"><stop offset="0" stop-color="${between(tone,'#ffffff',.28)}"/><stop offset=".55" stop-color="${tone}"/><stop offset="1" stop-color="${between(tone,'#51616f',.16)}"/></linearGradient>`
  +path(outline(cam,s.points,z),`url(#${id})`,edged)+stroke(at.map((p,i)=>turn[i][1]>.2?`M${low(p)}L${low(at[(i+1)%at.length])}`:'').join(''),'#ffffff',1.1,'stroke-opacity=".7"');
}

// ---- round parts around the axis of the section, as stations {x, r}
const pipeWall=8,rimHeight=11,radiusOf=(line,x)=>{let i=1;while(i<line.length-1&&line[i].x<x)i++;const a=line[i-1],b=line[i];return a.r+Math.max(0,Math.min(1,(x-a.x)/(b.x-a.x||1)))*(b.r-a.r);};
const around=(line,axis,w,from,to)=>line.flatMap(({x,r})=>Array.from({length:13},(_,i)=>{const a=(from+(to-from)*i/12)*RAD;return [[x,axis-(r+w)*Math.sin(a)],(r+w)*Math.cos(a)];}));
// The rear half of a pipe with its flanges and closed ends; the cut lies in the section. Behind an open end the jet begins.
function pipeOf({line,joint,caps},jet,cam,id){
 const x0=line[0].x,x1=line.at(-1).x,ring=(a,b)=>flange(line,a,b,{w:pipeWall,height:rimHeight});
 return paintDevice({shape:round,cut:[-90*RAD,90*RAD],line,body:line.map(s=>({...s,w:pipeWall})),bands:[ring(x0,x0+9),...jet?[]:[ring(x1-9,x1)],...joint>x0+20&&joint<x1-20?[ring(joint-8,joint),ring(joint,joint+8)]:[]],
  caps:caps.map(([a,b])=>({x0:a.x,x1:b.x,r:radiusOf(line,a.x),to:pipeWall+rimHeight,rim:pipeWall,bolts:12}))},cam,id);
}
// a whole body on the axis
function turnedBody(cam,line){
 const n=48,at=(s,a)=>xy(cam.point(s.x,s.r*Math.sin(a),s.r*Math.cos(a))),slope=(a,b)=>(b.r-a.r)/(b.x-a.x),pieces=line.slice(1).map((b,i)=>[line[i],b]).filter(([a,b])=>b.x-a.x>.05),middle=Math.atan2(cam.facing(0,1,0),cam.facing(0,0,1)),strength=Math.hypot(cam.facing(0,1,0),cam.facing(0,0,1)),axial=cam.facing(1,0,0);
 const ring=s=>'M'+Array.from({length:n},(_,i)=>at(s,TAU*i/n)).join('L')+'Z',end=cam.near>0?line.at(-1):line[0];let out='',lines='';
 for(const [a,b] of cam.near>0?pieces:[...pieces].reverse()){
  const k=slope(a,b);
  for(let i=0;i<n;i++){const p=TAU*i/n,q=p+TAU/n,m=(p+q)/2,normal=[-k,Math.sin(m),Math.cos(m)];if(cam.facing(...normal)<=1e-6)continue;const tone=metal(cam,normal);out+=path('M'+[at(a,p),at(b,p),at(b,q),at(a,q)].join('L')+'Z',tone,`stroke="${tone}" stroke-width=".7"`);}
  const turn=k*axial/strength;if(Math.abs(turn)<1)for(const way of [-1,1]){const angle=middle+way*Math.acos(turn);lines+=`M${at(a,angle)}L${at(b,angle)}`;}
 }
 pieces.slice(1).forEach(([a,b],i)=>{ // the line where its shape bends
  const [p,q]=pieces[i];if(Math.abs(slope(p,q)-slope(a,b))<.05)return;
  const k=slope(a,b)*axial/strength,open=Math.abs(k)<1?Math.acos(k):Math.PI;lines+='M'+Array.from({length:25},(_,j)=>at(a,middle-open+2*open*j/24)).join('L');
 });
 return out+stroke(lines)+(end.r>.5?path(ring(end),metal(cam,[cam.near,0,0]),edged):'');
}

// ---- the model
export function modelOf(view,options){
 const reader=readers[options.kind];if(!reader)return null;
 const d=readTree(view.svg),found=d.sheets===1&&reader(d,options.kind);if(!found||!found.solids.length&&!found.device&&!found.turned?.length||found.solids.some(s=>s.points.length<3))return null; // two drawings side by side stay plane
 if(d.leaves.filter(p=>p.tag==='text').length>60)return null; // so many reflections that their names cover one another
 const {window,solids,shocks,waves,skip,gas=[window],marks=[],legend=[],ruler=[],arrows=[],inner=[],change=new Map(),device,turned=[],axis,areas}=found,box=boxOf(window);
 for(const p of inner)change.set(p,{text:`<g clip-path="url(#section-window)">${d.svg.slice(p.start,p.end)}</g>`});
 const words=d.leaves.filter(p=>p.tag==='text'&&!legend.includes(p)).map(p=>{
  let [x,y]=p.at([Number(p.own.x),Number(p.own.y)]);const own=marks.find(m=>m.parts.includes(p)),size=Number(p.look('font-size')??16),anchor=p.look('text-anchor')??'start',w=textWidth(p.content.replace(/<[^>]*>/g,''),size,options.words),from={start:-.5,middle:0,end:.5}[anchor];
  if(!own&&/^β = /.test(p.content)&&y>box[1]-size&&y<box[3]+size)y=Math.max(box[1]+size,Math.min(box[3]-.3*size,y)); // the value of a shock at the edge of the section belongs into it
  const t={part:p,anchor,from,x:x-from*w,y,size,content:p.content,w,fill:/fill:\s*([^;]+)/.exec(p.own.style??'')?.[1]??p.look('fill')??ink,look:['font-family','font-weight'].map(k=>[k,p.look(k)]).filter(([,v])=>v&&v!=='400').map(([k,v])=>` ${k}="${v}"`).join('')};
  const at=[Math.max(box[0]+1,Math.min(box[2]-1,t.x)),y-.35*size],metal=solids.find(s=>inside(at,s.region??(s.slab?[]:s.points)));
  t.solid=own?.solid??metal;t.z=t.solid?front[t.solid.side]:0;t.wall=!own&&metal?.slab;if(t.wall)t.x=Math.max(box[0]+w/2+5,Math.min(box[2]-w/2-5,t.x));
  t.role=t.solid?'metal':ruler.includes(p)||at[1]>=box[1]&&at[1]<=box[3]?'section':at[1]<box[1]?'head':'foot';
  t.loose=t.role==='section'&&inside([t.x,at[1]],window);t.below=ruler.includes(p); // a loose word may move a little to a free place
  t.region=/^([UL]?\d+[′']?$|M[₁-₉∞])/.test(p.content);t.area=areas?.find(a=>a.name===p.content.replace(/<[^>]*>/g,''))?.points;t.region||=!!t.area;t.wave=/^β/.test(p.content);t.ramp=/^2?θ/.test(p.content);
  return t;
 });
 // rows written under one another, such as the state of the free stream, stay together
 for(const t of [...words].sort((a,b)=>a.y-b.y)){
  const side=u=>u.x+u.from*u.w,over=t.loose&&words.find(u=>u.loose&&u.anchor===t.anchor&&Math.abs(side(u)-side(t))<.1&&t.y-u.y>=.9*t.size&&t.y-u.y<=1.25*t.size);if(!over)continue;
  const first=t.first=over.first??over,x=side(first);(first.stack??=[first]).push(t);first.tall=t.y-first.y;first.w=Math.max(first.w,t.w);first.x=x-first.from*first.w;
 }
 return {d,window,box,gas,solids,shocks,waves,device,turned,axis,areas,drawn:frontsOf({d,window,shocks}),words,marks,legend:new Set(legend),arrows,change,skip:new Set([...skip,...legend,...marks.flatMap(m=>m.parts)])};
}
// the pieces of the shocks that the section shows: [from, to, the shock]
const frontsOf=({d,window,shocks})=>shocks.flatMap(shock=>[[window],...clipsOf(d,shock)].reduce((parts,clip)=>parts.flatMap(s=>visible(s,clip)),edgesOf([shock])).map(([p,q])=>[p,q,shock])).filter(([p,q])=>gap(p,q)>4);
// Shocks as thin sheets in front of the section: [from, to, depth, depth]. They stand on the solids and end where the
// front of the model is cut away; one that touches no solid in front of the section is left out.
function sheetsOf({window,box,solids,drawn}){
 const nodes=[],nodeAt=p=>{let n=nodes.find(n=>gap(n.p,p)<1.5);if(!n){n={p,next:[]};nodes.push(n);}return n;};
 const list=drawn.map(([p,q])=>{const a=nodeAt(p),b=nodeAt(q);a.next.push(b);b.next.push(a);return [a,b];});
 for(const n of nodes){
  const s=solids.find(s=>near(n.p,s.points)<3),low=near(n.p,window)<1.5&&n.p[1]>box[3]-1.5; // nothing hangs below the section
  n.free=!s&&!low;n.z=s?front[s.side]:low?0:front.below;
 }
 const reached=new Set(),walk=n=>{if(!reached.has(n)){reached.add(n);n.next.forEach(walk);}};nodes.filter(n=>!n.free&&n.z>0).forEach(walk);
 for(let k=0;k<20;k++)for(const n of nodes)if(n.free)n.z=n.next.length>1?n.next.reduce((s,m)=>s+m.z,0)/n.next.length:Math.min(n.z,n.next[0].z);
 return list.filter(([a])=>reached.has(a)).map(([a,b])=>[a.p,b.p,a.z,b.z]);
}
// Neighbouring areas of the drawing would show bright gaps between them once the section is turned: each area gets a thin
// outline of its own colour. Arrow heads and other small marks stay as they are.
function closed(d,change){
 for(const p of d.leaves){
  const {fill='',stroke='none','stroke-width':width=1}=p.own;
  if(p.tag!=='polygon'&&p.tag!=='path'||!fill.startsWith('#')||stroke!=='none'&&(stroke!==fill||width>=.8)||p.parent.tag==='clipPath'||p.under('data-nozzle-moc-field')||change.has(p))continue; // the triangles of a nozzle field are joined already
  if(p.raw.length<400){const [x0,y0,x1,y1]=boxOf(shapes(p).flat());if(x1-x0<12&&y1-y0<12)continue;}
  change.set(p,{text:`<${p.tag}${p.raw.replace(/\sstroke(-width)?="[^"]*"/g,'')} stroke="${fill}" stroke-width=".8"/>`});
 }
}
// Waves are drawn far beyond the section and clipped there. In the model they end at the section, because a browser may
// leave specks of clipped lines behind once the section is turned.
function cropped(d,[x0,y0,x1,y1],change){
 const wide=frame(x0-2,y0-2,x1+2,y1+2);
 for(const p of d.leaves){
  if(p.tag!=='line'&&(p.tag!=='path'||p.own.fill!=='none')||!p.under('clip-path')||p.parent.tag==='clipPath'||change.has(p))continue;
  const lists=shapes(p);if(lists.length!==1||lists[0].length!==2||p.points.every(q=>inside(q,wide))||p.look('stroke-dasharray')&&!inside(p.points[0],wide))continue; // the dashes keep their places
  const [a,b]=p.points,at=q=>part(...lists[0],gap(a,q)/gap(a,b)),pieces=visible([a,b],[wide]);
  change.set(p,{text:pieces.length?`<path d="${pieces.map(l=>'M'+l.map(q=>at(q).map(v=>+v.toFixed(4)).join(' ')).join('L')).join('')}"${p.raw.replace(/\s(x1|y1|x2|y2|d)="[^"]*"/g,'').replace(/\/$/,'')}/>`:''});
 }
}
// the colour that the drawing shows at a point of the section
function painter(d,skip){
 const holds=(b,q)=>q[0]>=b[0]&&q[0]<=b[2]&&q[1]>=b[1]&&q[1]<=b[3];
 const areas=d.leaves.filter(p=>['polygon','path','rect'].includes(p.tag)&&/^#/.test(p.look('fill')??'')&&p.parent.tag!=='clipPath'&&!skip.has(p)).map(p=>{const lists=shapes(p).map(l=>l.map(q=>p.at(q)));return {fill:p.look('fill'),lists,boxes:lists.map(boxOf),box:boxOf(lists.flat())};});
 return q=>areas.findLast(a=>holds(a.box,q)&&a.lists.some((l,i)=>holds(a.boxes[i],q)&&inside(q,l)))?.fill;
}
// a long note in several rows
function rowsOf(t,max,words){
 if(t.w<=max||t.content.includes('<'))return t;
 const rows=[];for(const word of t.content.split(' ')){const longer=rows.length?rows.at(-1)+' '+word:word;if(rows.length&&textWidth(longer,t.size,words)<=max)rows[rows.length-1]=longer;else rows.push(word);}
 return {...t,rows,w:Math.max(...rows.map(r=>textWidth(r,t.size,words)))};
}

export function sectionView(view,camera=homeCamera,options={}){
 const model=modelOf(view,options);if(!model)return null;
 const name=options.name?options.name+'-section':'section',{d,window,box,gas,solids,words,marks,legend,change,device,turned,axis,areas}=model,jet=!!device&&device.line.at(-1).x<box[2]-2,[W,H]=options.narrow?[600,430]:[800,430],centre=[(box[0]+box[2])/2,(box[1]+box[3])/2],sheets=sheetsOf(model),fronts=edgesOf(model.shocks);
 const order=['below','body','above'],list=[...solids].sort((a,b)=>order.indexOf(a.side)-order.indexOf(b.side)),ahead=list.filter(s=>front[s.side]>0),cut=list.filter(s=>!front[s.side]);let cam,colourAt;
 const role=name=>words.filter(t=>t.role===name).sort((a,b)=>a.y-b.y||a.x-b.x),heads=role('head'),feet=role('foot').map(t=>rowsOf(t,(W-88)*.9,options.words)),standing=words.filter(t=>!t.first&&(t.role==='section'||t.role==='metal')),hanging=standing.filter(t=>t.below);
 const corners=[...device?around([...device.line,...device.caps.flat()],axis,pipeWall+rimHeight,90,270):[],...turned.flatMap(line=>around(line,axis,0,0,360)),...window.map(p=>[p,0]),...solids.flatMap(s=>s.points.flatMap(p=>[[p,-back],[p,front[s.side]]])),...sheets.flatMap(([p,q,a,b])=>[[p,a],[q,b]]),...standing.filter(t=>t.x<box[0]||t.x>box[2]||t.y>box[3]).flatMap(t=>[-.5,.5].map(f=>[[t.x+f*t.w,t.y+.4*t.size],0]))];

 // The way from a point of the section to the reader leads through a solid; `section` is the way back from the picture.
 const behind=(p,s,depth)=>{if(depth<=0)return false;if(inside(p,s.points)&&near(p,s.points)>.5)return true;const q=[p[0]-depth*cam.sa/cam.ca,p[1]-depth*cam.sb/cam.cb/cam.ca];return inside(q,s.points)||cuts(p,q,s.points).some(t=>t>.02);};
 const hides=(line,p)=>{const R=Math.max(...line.map(s=>s.r));for(let i=0;i<=20;i++){const z=R*i/20,x=p[0]-z*cam.sa/cam.ca,y=p[1]-z*cam.sb/cam.cb/cam.ca-axis;if(x>=line[0].x&&x<=line.at(-1).x&&y*y+z*z<radiusOf(line,x)**2)return true;}return false;};
 const covered=p=>ahead.some(s=>behind(p,s,front[s.side]))||cut.some(s=>inside(p,s.points))||turned.some(line=>hides(line,p));
 const section=(X,Y)=>{const u=(X-cam.at[0])/cam.scale,v=(Y-cam.at[1])/cam.scale;return [cam.cx+u/cam.ca,cam.cy+(v+u*cam.sa*cam.sb/cam.ca)/cam.cb];};

 // Points of the region that a number or a state belongs to: no wave and no metal in between, and the same colour. The angle
 // of a shock belongs to the points of its shock.
 function spotsOf(t){
  if(t.spots)return t.spots;
  const own=[t.x,t.y-.35*t.size];t.spots=[];
  if(t.area){const [x0,y0,x1,y1]=boxOf(t.area),n=30;for(let i=0;i<n*n;i++){const q=[x0+(x1-x0)*(i%n+.5)/n,y0+(y1-y0)*(Math.floor(i/n)+.5)/n];if(inside(q,t.area))t.spots.push(q);}return t.spots;}
  if(t.wave){
   const by=([p,q])=>near(own,[p,q]),beside=p=>p.parent===t.part.parent,lines=model.shocks.filter(beside),names=words.filter(w=>w.wave&&beside(w.part)); // shocks and their names in the same order, or the nearest shock
   const shock=lines.length===names.length?lines[names.indexOf(t)]:[...model.drawn].sort((a,b)=>by(a)-by(b))[0]?.[2];
   for(const [p,q,of] of model.drawn)if(of===shock){const n=Math.ceil(gap(p,q)/6);for(let i=0;i<n;i++)t.spots.push(part(p,q,(i+.5)/n));}
   return t.spots;
  }
  colourAt??=model.waves?()=>true:painter(d,model.skip);const colour=colourAt(own),ends=model.waves?edgesOf(model.waves):fronts;
  for(const step of colour?[9,4]:[]){ // a narrow region needs closer points
   t.spots=[];for(let x=box[0]+4;x<box[2]-3;x+=step)for(let y=box[1]+4;y<box[3]-3;y+=step){const q=[x,y];if(gap(q,own)<240&&gas.some(l=>inside(q,l))&&!ends.some(([a,b])=>meet(own,q,a,b))&&!solids.some(s=>inside(q,s.points)||cuts(own,q,s.points).length)&&colourAt(q)===colour)t.spots.push(q);}
   if(t.spots.length>60)break;
  }
  return t.spots;
 }

 const say=(t,x,y,anchor=t.anchor,fill=t.fill,extra='')=>`<text x="${n2(x)}" y="${n2(y)}" text-anchor="${anchor}" font-size="${t.size}" fill="${fill}"${t.look}${extra}>${t.rows?t.rows.map((row,i)=>`<tspan x="${n2(x)}" y="${n2(y+19*i)}">${row}</tspan>`).join(' '):t.content}</text>`;
 // The drawing gives black or white to words that stand on a known colour; the others and the words on steel get a rim.
 const rim=(colour,width,opacity)=>` style="stroke:${colour};stroke-width:${width}px;stroke-opacity:${opacity};stroke-linejoin:round;paint-order:stroke"`;
 const steelRim=rim('#dfe6ec',3,.8),lightRim=rim('#ffffff',3,.75),darkRim=rim('#14202b',2.2,.45);
 // Where streamlines run through the gas, every word needs its rim.
 const streams=d.leaves.some(p=>p.under('data-streamlines')),rimOn=t=>t.fill==='white'?darkRim:!/^(#0{3,6}|#f{3,6}|black)$/i.test(t.fill)?lightRim:!streams?'':/^#f/i.test(t.fill)?rim('#14202b',3,.7):lightRim;
 const only=(...parts)=>again(d,d.top,p=>!p.parts&&!parts.includes(p)),key=legend.size&&{markup:only(...legend),box:boxOf([...legend].flatMap(p=>p.tag==='text'?[[Number(p.own.x),Number(p.own.y)-10],[Number(p.own.x)+textWidth(p.content,Number(p.look('font-size')??16),options.words),Number(p.own.y)+3]]:p.points))};

 const hang=t=>{const [x,y]=P(cam,[t.x,t.y],0),low=window.map(p=>P(cam,p,0));return [x,Math.max(y,...column([...low,low[0]],x-t.w/2-4,x+t.w/2+4).map(v=>v+.76*t.size+3))];};

 // The model is as large as its headings in the free upper corner and its notes in the free lower corner allow.
 function fit(camera){
  const first=createCamera(camera,centre,1,[0,0]),shape=hull(corners.map(([p,z])=>P(first,p,z))),[x0,y0,x1,y1]=boxOf(shape),right=first.near>0,notes=[];let top=8,bottom=H-8;
  heads.forEach((t,i)=>notes.push({t,top:true,box:right?[W-12-t.w,8+19*i,W-12,27+19*i]:[12,8+19*i,12+t.w,27+19*i]}));
  let low=H-8;
  for(const r of [...feet.map(t=>({t,w:t.w,h:19*(t.rows?.length??1)})),...key?[{key,w:key.box[2]-key.box[0],h:key.box[3]-key.box[1]>19?key.box[3]-key.box[1]+4:19}]:[]].reverse()){notes.push({...r,box:right?[76,low-r.h,76+r.w,low]:[W-76-r.w,low-r.h,W-76,low]});low-=r.h;}
  notes.push({box:right?[4,H-62,64,H-4]:[W-64,H-62,W-4,H-4]}); // the axes
  for(let pass=0;pass<40;pass++){
   const scale=Math.min((W-24)/(x1-x0),(bottom-top)/(y1-y0),1.7),at=[W/2-scale*(x0+x1)/2,(top+bottom)/2-scale*(y0+y1)/2],now=shape.map(p=>[p[0]*scale+at[0],p[1]*scale+at[1]]);let up=0,down=0;
   cam=createCamera(camera,centre,scale,at);
   for(const n of notes){const r=reach(now,n.box[0]-6,n.box[2]+6);if(!r)continue;if(n.top)up=Math.max(up,n.box[3]+4-r[0]);else down=Math.max(down,r[1]+4-n.box[1]);}
   for(const t of hanging){const [x,y]=hang(t);for(const n of notes)if(!n.top&&x-t.w/2<n.box[2]+6&&x+t.w/2>n.box[0]-6)down=Math.max(down,y+.22*t.size+4-n.box[1]);}
   if(up<.3&&down<.3)break;
   top+=up;bottom-=down;
  }
  return {right,notes};
 }

 fit(homeCamera);
 for(const {arrow,label} of model.arrows){ // an arrow that the body would hide at first sight stands a little further away
  const points=arrow.parts.flatMap(p=>p.points),free=n=>!points.some(([x,y])=>covered([x,y+n-3]));if(!points.length||free(0))continue;
  let n=2;while(n<20&&!free(n))n+=2;if(n>=20)continue;
  change.set(arrow,{by:[0,n]});const t=words.find(t=>t.part===label);if(t)t.y+=n;
 }
 closed(d,change);cropped(d,box,change);
 const plane=again(d,d.top,p=>model.skip.has(p)||['text','title','desc'].includes(p.tag)||p.tag==='rect'&&Number(p.own.width)>=d.size[0]-1&&Number(p.own.height)>=d.size[1]-1||p.tag==='pattern'&&p.own.id==='grid',change);
 const angles=marks.map(m=>[front[m.solid.side],only(...m.parts.filter(p=>p.tag!=='text')).replace(/stroke="#[^"]*"/g,`stroke="${soft}"`)]);
 const plate=`<clipPath id="${name}-window"><path d="M${window.map(xy).join('L')}Z"/></clipPath>`+plane;
 const matrix=z=>`matrix(${cam.plane(z).map(v=>+v.toFixed(8)).join(' ')})`;

 // Words stand upright at their point of the model: on a wall within its front, on the section clear of the metal, of
 // its edges and of one another. A word without room there stands on the metal or beside the model, with a line to its point.
 function wordsOn(notes){
  const placed=new Map(),taken=[],lines=[],grid=[0,.25,.5,.75,1],limit=(v,a,b)=>a<b?Math.max(a,Math.min(b,v)):(a+b)/2,boxAt=(t,x,y)=>[x-t.w/2-1,y-.76*t.size,x+t.w/2+1,y+(t.tall??0)+.22*t.size];
  const [left,right]=[box[0],box[2]].map(x=>P(cam,[x,0],0)[0]),faces=list.map(s=>s.points.map(p=>P(cam,p,front[s.side]))),whole=hull(corners.map(([p,z])=>P(cam,p,z)));
  const every=(b,test)=>grid.every(f=>grid.every(k=>test([b[0]+f*(b[2]-b[0]),b[1]-2+k*(b[3]-b[1]+3)]))),clear=b=>every(b,p=>{const q=section(...p);return gas.some(l=>inside(q,l))&&!covered(q);}),apart=b=>!taken.some(o=>o[0]<b[2]&&b[0]<o[2]&&o[1]<b[3]&&b[1]<o[3]);
  const put=(t,x,y,more={})=>{placed.set(t,{x,y,...more});taken.push(boxAt(t,x,y));},loose=[];
  const start=(b,[x,y])=>[limit(x,b[0]+6,b[2]-6),y<b[1]?b[1]:y>b[3]?b[3]:(b[1]+b[3])/2],mid=b=>[(b[0]+b[2])/2,(b[1]+b[3])/2]; // the line of a word begins at its box
  const search=(t,x,y,r0,r1,step,turns,fits)=>{for(let r=r0;r<=r1;r+=step)for(let i=0;i<turns;i++){const a=(90+(i%2?-1:1)*Math.ceil(i/2)*360/turns)*RAD,u=x+r*Math.cos(a),v=y+r*Math.sin(a),b=boxAt(t,u,v);if(apart(b)&&fits(b))return [u,v];}return null;};
  // where a word stands whose own place the metal hides: in the middle of what can be seen of its region or shock
  const shown=t=>{
   const seen=spotsOf(t).filter(q=>!covered(q));if(seen.length<2)return null;
   const c=middle(seen),room=q=>{const [u,v]=P(cam,q,0),b=boxAt(t,u,v+.3*t.size);return clear(b)&&(t.wave||!fronts.some(l=>frame(...b).some(p=>meet(q,section(...p),...l))));};
   seen.sort((p,q)=>gap(p,c)-gap(q,c));return seen.slice(0,60).find(room)??seen[0];
  };
  for(const t of standing){
   let [x,y]=P(cam,[t.x,t.y],t.z);
   if(t.loose){
    if((t.region||t.wave)&&covered(section(x,y-.3*t.size))){const q=shown(t);if(q){[x,y]=P(cam,q,0);y+=.3*t.size;}}
    loose.push({t,x:limit(x,left+t.w/2+4,right-t.w/2-4),y,point:[x,y-.3*t.size]});continue;
   }
   x=limit(x,t.w/2+5,W-5-t.w/2);
   if(t.wall){ // between the wall and the back of the block
    const points=t.solid.points.map(p=>P(cam,p,t.z)),rows=[points.slice(0,-2),points.slice(-2)].map(l=>column(l,x-t.w/2,x+t.w/2)),[upper,lower]=t.solid.side==='below'?rows:rows.reverse();
    if(upper.length&&lower.length)y=limit(y,Math.max(...upper)+.76*t.size+4,Math.min(...lower)-.22*t.size-4);
   }else if(t.below)[,y]=hang(t);
   y=limit(y,.8*t.size+4,H-6);
   if(!t.wall&&!t.below&&!apart(boxAt(t,x,y)))[x,y]=search(t,x,y,3,45,3,12,b=>b[0]>4&&b[1]>4&&b[2]<W-4&&b[3]<H-4)??[x,y]; // seen from the side, words beside the section come close to one another
   put(t,x,y,{metal:t.solid||t.x>box[0]&&t.x<box[2]&&t.y<box[3]});
  }
  // First the words that can stay, then those with room next to their point, at last the ones that need a line. The number
  // of a region never moves into another one. What the metal hides is left out; only the angle of a ramp stands on it.
  const steps=[
   ({t,x,y})=>clear(boxAt(t,x,y))&&apart(boxAt(t,x,y))&&[x,y],
   ({t,x,y,point})=>!(t.region&&covered(section(...point)))&&search(t,x,y,3,27,3,12,b=>clear(b)&&(!t.area||inside(section(...mid(b)),t.area))&&!(t.region&&fronts.some(([p,q])=>meet(section(...point),section(...mid(b)),p,q)))),
   ({t,x,y,point})=>{
    const hidden=covered(section(...point));if(hidden&&!t.ramp)return [x,y,{hidden}];
    const words=taken.filter(o=>!inside(point,frame(...o))),steel=(b,test)=>faces.some(f=>test(b,p=>inside(p,f))),air=(b,test)=>test([b[0]-4,b[1]-2,b[2]+4,b[3]+2],p=>!inside(p,whole)),centre=(b,test)=>test(mid(b));
    const fits=b=>b[0]>4&&b[1]>4&&b[2]<W-4&&b[3]<H-4&&(steel(b,centre)&&steel(b,every)||air(b,centre)&&air(b,every));
    const tidy=b=>{const from=start(b,point);return !words.some(o=>through(from,point,o))&&!lines.some(l=>through(...l,b));}; // no line across a word
    const free=!hidden&&search(t,x,y,15,260,8,24,b=>fits(b)&&tidy(b))||search(t,x,y,15,260,8,24,fits);if(!free)return null;
    const b=boxAt(t,...free);if(!hidden)lines.push([start(b,point),point]);return [...free,{metal:true,plain:!steel(b,every)}];
   },
   ({x,y})=>[x,y]];
  let waiting=loose.sort((a,b)=>a.t.w-b.t.w);
  steps.forEach((step,i)=>{if(i===2)taken.push(...notes.map(n=>n.box));waiting=waiting.filter(word=>{const place=step(word);if(place?.[2]?.hidden)placed.set(word.t,place[2]);else if(place)put(word.t,...place);return !place;});});
  const line=([[u,v],[x,y]])=>{const d=`M${n2(u)} ${n2(v)}L${n2(x)} ${n2(y)}`;return stroke(d,'#ffffff',2.6,'stroke-opacity=".8"')+stroke(d,'#35434f',1)+`<circle cx="${n2(x)}" cy="${n2(y)}" r="2.4" fill="#35434f" stroke="#ffffff" stroke-width=".8"/>`;};
  return lines.map(line).join('')+standing.map(t=>{
   const {x,y,metal,plain,hidden}=placed.get(t);return hidden?'':(t.stack??[t]).map(row=>say(row,x+t.from*t.w,y+row.y-t.y,t.anchor,metal?ink:row.fill,plain?'':metal?steelRim:t.loose?rimOn(row):'')).join('');
  }).join('');
 }
 function draw(camera){
  const {right,notes}=fit(camera),z=s=>front[s.side],pipe=device&&pipeOf(device,jet,cam,name+'-pipe'),centreOf=line=>line[0].x+line.at(-1).x;
  // a sheet is painted before the first solid that stands in front of it
  const glass=sheets.map(([p,q,a,b])=>({before:ahead.findIndex(s=>[.15,.5,.85].some(f=>[.2,.7].some(k=>behind(part(p,q,f),s,z(s)-(a+(b-a)*f)*k)))),
   svg:path('M'+[P(cam,p,0),P(cam,q,0),P(cam,q,b),P(cam,p,a)].map(xy).join('L')+'Z','#0b1b2b','fill-opacity=".15" data-solid="shock"')+stroke(`M${xy(P(cam,p,0))}L${xy(P(cam,p,a))}L${xy(P(cam,q,b))}L${xy(P(cam,q,0))}`,'#101c28',.9,'stroke-opacity=".75"')})),sheetsAt=i=>glass.filter(g=>g.before===i).map(g=>g.svg).join('');
  return {
   back:list.map(s=>sides(cam,s,-back,0,{on1:z(s)>0})).join('')+(pipe?`<defs>${pipe.defs}</defs>${pipe.svg}`:'')+sides(cam,{points:window},-3,0)+path(outline(cam,window,0),'#fcfdfc',edged)+cut.map((s,i)=>face(cam,s,0,name+'-cut-'+i,true)).join(''),
   plane:matrix(0),
   front:(areas?path(outline(cam,window,0),'none',edged):'')+[...turned].sort((a,b)=>cam.near*(centreOf(a)-centreOf(b))).map(line=>turnedBody(cam,line)).join('')+ahead.map((s,i)=>sheetsAt(i)+sides(cam,s,0,z(s),{on0:true})+face(cam,s,z(s),name+'-steel-'+i)).join('')+sheetsAt(-1)+angles.map(([depth,markup])=>`<g transform="${matrix(depth)}">${markup}</g>`).join('')+wordsOn(notes)
    +notes.map(n=>n.t?say(n.t,right===!!n.top?n.box[2]:n.box[0],n.box[1]+14,right===!!n.top?'end':'start',soft):n.key?`<g data-solid-legend="" transform="translate(${n2(n.box[0]-key.box[0])} ${n2(n.box[3]-4-key.box[3])})">${key.markup}</g>`:'').join('')+triad(cam,{size:[W,H]})};
 }
 const now=draw(camera),label=(d.top.own['aria-label']??'').replace(/"/g,'&quot;'),point=(X,Y)=>{const p=section(X,Y);return inside(p,window)&&!covered(p)?{x:p[0],y:p[1]}:null;};
 return {...view,solid:true,section:point,turn:draw,
  probe:view.probe&&((X,Y)=>{const p=point(X,Y);return p&&view.probe(p.x,p.y);}),
  svg:`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" data-solid-view="section" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}"><title>${label}</title><rect width="${W}" height="${H}" fill="#fcfdfc"/><g data-solid-picture=""><g data-solid-part="back">${now.back}</g><g data-solid-part="plane" transform="${now.plane}">${plate}</g><g data-solid-part="front">${now.front}</g></g></svg>`};
}
// whether two lines cross, and whether a line touches a box
const meet=(p,q,a,b)=>{const side=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);return side(p,q,a)*side(p,q,b)<0&&side(a,b,p)*side(a,b,q)<0;};
function through(p,q,b){
 let from=0,to=1;
 for(const i of [0,1]){
  const d=q[i]-p[i];if(Math.abs(d)<1e-9){if(p[i]<b[i]||p[i]>b[i+2])return false;continue;}
  const s=(b[i]-p[i])/d,t=(b[i+2]-p[i])/d;from=Math.max(from,Math.min(s,t));to=Math.min(to,Math.max(s,t));if(from>to)return false;
 }
 return true;
}
// the convex outline around some points, and its highest and lowest point between two columns of the picture
function hull(points){
 const sorted=[...points].sort((a,b)=>a[0]-b[0]||a[1]-b[1]),half=list=>{const h=[];for(const p of list){while(h.length>1&&(h.at(-1)[0]-h.at(-2)[0])*(p[1]-h.at(-2)[1])-(h.at(-1)[1]-h.at(-2)[1])*(p[0]-h.at(-2)[0])<=0)h.pop();h.push(p);}h.pop();return h;};
 return [...half(sorted),...half(sorted.reverse())];
}
const column=(list,x0,x1)=>list.flatMap((p,i)=>{const q=list[i+1];return [...p[0]>=x0&&p[0]<=x1?[p[1]]:[],...q?[x0,x1].filter(x=>(p[0]<x)!==(q[0]<x)).map(x=>p[1]+(q[1]-p[1])*(x-p[0])/(q[0]-p[0])):[]];});
function reach(list,x0,x1){const ys=column([...list,list[0]],x0,x1);return ys.length?[Math.min(...ys),Math.max(...ys)]:null;}
