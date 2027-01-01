// The device of a one-dimensional flow as a solid: a pipe, a nozzle or a tube, cut open towards the reader.
// Nothing is calculated here. Shape, colours, stations and texts are read from the finished drawing of the section,
// so both views always show the same solution.
import {createCamera,round,rectangle,channel,lit,paintDevice,paintCone,sheet,solidBody,mark,post,metal,outline,channels,between,path,stroke,xy,n2,RAD,TAU,steel,copper,chilled,dark,edge} from './solid-view.js?v=20261231-cfd';

export const homeCamera={yaw:-26,pitch:22};
const wallThickness=9,plain='#ccd6de',ink='#1e2a35',soft='#45535f',accent='#0f5ba8';

// ---- reading a finished drawing
let shownAs=text=>text;
const readAttributes=text=>Object.fromEntries([...text.matchAll(/([\w:-]+)="([^"]*)"/g)].map(m=>[m[1],m[2]]));
export function readDrawing(svg){
 const leaves=[],groups=[];let root={};
 for(const m of svg.matchAll(/<(style|title|desc|text)\b([^>]*)>([\s\S]*?)<\/\1>|<(\/?)([\w:-]+)([^>]*?)(\/?)>/g)){
  if(m[1]){leaves.push({tag:m[1],...readAttributes(m[2]),content:m[3],groups:[...groups]});continue;}
  const closing=m[4],tag=m[5],raw=m[6],alone=m[7];
  if(tag==='svg'){if(!closing)root=readAttributes(raw);continue;}
  if(closing){groups.pop();continue;}
  const item={tag,...readAttributes(raw),groups:[...groups]};
  if(alone)leaves.push(item);else{groups.push(item);if(!['g','defs'].includes(tag))leaves.push(item);}
 }
 return {root,leaves,texts:leaves.filter(l=>l.tag==='text').map(l=>Object.assign(l,{x:Number(l.x),y:Number(l.y),plain:l.content.replace(/<[^>]*>/g,'')}))};
}
const within=(leaf,key,value)=>leaf.groups.some(g=>key in g&&(value===undefined||g[key]===value));
const groupValue=(leaf,key)=>leaf.groups.find(g=>key in g)?.[key];
const numbers=text=>[...text.matchAll(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi)].map(Number);
const pairs=text=>{const v=numbers(text);return Array.from({length:v.length>>1},(_,i)=>[v[2*i],v[2*i+1]]);};
const stopsOf=(d,id)=>d.leaves.filter(l=>l.tag==='stop'&&l.groups.some(g=>g.id===id)).map(l=>({at:l.offset.endsWith('%')?parseFloat(l.offset)/100:Number(l.offset),colour:l['stop-color']}));
const gradientOf=(d,id)=>d.leaves.find(l=>l.tag==='linearGradient'&&l.id===id);
const difference=(a,b)=>{const p=channels(a),q=channels(b);return Math.max(...p.map((v,i)=>Math.abs(v-q[i])));};

// ---- the wall with the colour of the property at each station
const along=(list,x,pick)=>{ // value between the stations; at a jump the one behind it
 let i=list.findLastIndex(s=>s.x<=x+1e-9);if(i<0)i=0;
 const a=list[i],b=list[i+1];return !b||b.x-a.x<1e-9||x<=a.x?pick(a,a,0):pick(a,b,(x-a.x)/(b.x-a.x));
};
const colourAt=(list,x)=>along(list,x,(a,b,f)=>f?between(a.colour,b.colour,f):a.colour);
const radiusAt=(list,x)=>along(list,x,(a,b,f)=>a.r+(b.r-a.r)*f);
// stations that a straight run of colours and radii explains are left out
function thin(list,step=3){
 const out=[list[0]];let last=0;
 for(let i=1;i<list.length-1;i++){
  const a=list[last],c=list[i+1];
  const straight=list[i].x-a.x>1e-6&&c.x-list[i].x>1e-6&&list.slice(last+1,i+1).every(s=>{const f=(s.x-a.x)/(c.x-a.x);return Math.abs(a.r+(c.r-a.r)*f-s.r)<.2&&difference(between(a.colour,c.colour,f),s.colour)<=step;});
  if(!straight){out.push(list[i]);last=i;}
 }
 out.push(list.at(-1));return out;
}
const withRadius=(colours,shape)=>{ // colours and radii come at different stations
 const xs=[...new Set(shape.map(s=>s.x))].filter(x=>!colours.some(s=>Math.abs(s.x-x)<1e-6)&&x>colours[0].x&&x<colours.at(-1).x);
 return [...colours,...xs.map(x=>({x,colour:colourAt(colours,x)}))].map((s,i)=>[s,i]).sort((a,b)=>a[0].x-b[0].x||a[1]-b[1]).map(([s])=>({...s,r:radiusAt(shape,s.x)}));
};

// A drawing in pieces of one colour each: the colour belongs to the middle of a narrow piece and to all of a wide one.
function fromPieces(pieces){
 const colours=[],list=pieces.filter(z=>Math.abs(z.x1-z.x0)>1e-6).map(z=>z.x1<z.x0?{...z,x0:z.x1,x1:z.x0}:z).sort((a,b)=>a.x0-b.x0);
 list.forEach((z,i)=>{
  const last=list[i-1],wide=z.x1-z.x0>14,jump=!last||z.x0-last.x1>1e-3||difference(last.colour,z.colour)>70;
  if(jump&&colours.length)colours.push({x:z.x0,colour:colours.at(-1).colour});
  if(jump||wide)colours.push({x:z.x0,colour:z.colour});
  colours.push(wide?{x:z.x1,colour:z.colour}:{x:(z.x0+z.x1)/2,colour:z.colour});
 });
 return colours;
}

// ---- parts
export const flange=(line,x0,x1,{w=wallThickness,height=16,bolts=12,ramp}={})=>{
 const r0=radiusAt(line,x0),r1=radiusAt(line,x1),R=Math.max(r0,r1)+w+height;
 return {flat:true,from:w,rim:w,bolts,ramp,line:[{x:x0,r:r0,w:R-r0},{x:x1,r:r1,w:R-r1}]};
};
const wire=(line,x,ramp,w=wallThickness,size=4.4)=>({x,r:radiusAt(line,x)+w+size,size,ramp});
const plateAt=(x0,x1,r,to,options)=>({x0,x1,r,to,rim:wallThickness,bolts:12,...options});
// a rough wall: grains with a light and a dark side
const grain=(line,from,to)=>(cam,shape)=>{
 let seed=7,darker='',lighter='';const random=()=>(seed=(seed*16807)%2147483647)/2147483647,middle=Math.atan2(cam.facing(0,1,0),cam.facing(0,0,1)),k=cam.scale;
 for(let i=0,n=Math.round((to-from)*1.5);i<n;i++){
  const x=from+(to-from)*random(),angle=(90+270*random())*RAD,r=radiusAt(line,x);
  if(shape.name==='round'?Math.cos(angle-middle)>-.12:cam.facing(0,...shape.normal(angle).map(v=>-v))<=0||angle>TAU-45*RAD)continue;
  const p=cam.point(x,...shape.at(angle,r-.5));
  darker+=`M${xy(p)}h${n2(.4*k)}`;lighter+=`M${xy([p[0]-.8*k,p[1]-.8*k])}h${n2(.4*k)}`;
 }
 return stroke(darker,'#0b1b2b',n2(1.5*k),'stroke-linecap="round" stroke-opacity=".34"')+stroke(lighter,'#ffffff',n2(1.1*k),'stroke-linecap="round" stroke-opacity=".42"');
};
// arrows lie in the plane of the section
const arrow=(cam,x,y,length,half,fill,line,width)=>{
 const s=Math.sign(length),head=s*Math.min(Math.abs(length)*.5,half*2.1);
 return path('M'+[[x,y+half*.36],[x+length-head,y+half*.36],[x+length-head,y+half],[x+length,y],[x+length-head,y-half],[x+length-head,y-half*.36],[x,y-half*.36]].map(([a,b])=>xy(cam.point(a,b,0))).join('L')+'Z',fill,`stroke="${line}" stroke-width="${width}" stroke-linejoin="round"`);
};
const flowArrow=x=>({x,draw:cam=>arrow(cam,x-15,0,30,7,'#ffffff','#1e2a35',.8)});
// Arrows in the middle of the stretches between the ends, the throat and a shock, where nothing covers them.
const flowArrows=(line,left,right,throatX,shockX)=>[{x:left,gap:8},...throatX===null?[]:[{x:throatX,gap:8}],...shockX===null?[]:[{x:shockX,gap:radiusAt(line,shockX)/2}],{x:right,gap:8}]
 .sort((a,b)=>a.x-b.x).flatMap((b,i,all)=>{
  if(!i)return [];
  const from=all[i-1].x+all[i-1].gap+15,to=b.x-b.gap-15,n=to<from?0:to-from>120?2:1;
  return Array.from({length:n},(_,k)=>flowArrow(from+(to-from)*(2*k+1)/(2*n)));
 });
// The streamlines of the drawing: they lie on the cut face, which stands in the plane of the drawing.
const streamsOf=d=>d.leaves.filter(l=>l.tag==='path'&&within(l,'data-streamlines')).map(l=>`<path ${['d','fill','stroke','stroke-width','stroke-opacity','stroke-linecap','stroke-linejoin'].map(k=>`${k}="${l[k]}"`).join(' ')}/>`.replace(/ [\w-]+="undefined"/g,'')).join('');
const planeOf=cam=>`matrix(${cam.plane().map(v=>Math.round(v*1e5)/1e5).join(' ')})`;
const inflow=(x,length=44)=>cam=>arrow(cam,x,0,length,12,accent,'#ffffff',1.2);
const shockSheet=s=>sheet(s,'#0b1b2b',.30,'#111111',2.2,'data-solid="shock"');

// ---- notes: every text of the drawing stands beside the device again, next to its station
export const textWidth=(text,size,show=t=>t)=>[...show(text)].reduce((w,c)=>w+(/[ilj.,·'|]/.test(c)?.3:/[mwMW∞]/.test(c)?.85:/[₀-₉]/.test(c)?.34:c===' '?.27:/[A-Z]/.test(c)?.68:.5),0)*size;
const wide=(text,size)=>textWidth(text,size,shownAs);
const sizeOf=t=>Number(t['font-size']??16);
const words=(t,x,y,{anchor='start',fill=ink,extra=''}={})=>`<text x="${n2(x)}" y="${n2(y)}" text-anchor="${anchor}" font-size="${sizeOf(t)}" fill="${fill}"${t['font-family']?` font-family="${t['font-family']}"`:''}${extra}>${t.content}</text>`;
const card=(title,rows,at,options={})=>{
 const w=Math.max(title?wide(title.plain,sizeOf(title)):0,...rows.map(t=>wide(t.plain,sizeOf(t))))+22,h=(title?20:4)+19*rows.length+5;
 return {w,h,at,...options,draw(x,y,colour){
  return `<rect x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" rx="2" fill="#ffffff" fill-opacity=".94" stroke="#a9b6c2" stroke-width=".9"/>${colour?`<rect x="${n2(x)}" y="${n2(y)}" width="5" height="${n2(h)}" fill="${colour}"/>`:''}`
   +(title?words(title,x+13,y+16,{fill:soft}):'')+rows.map((t,i)=>words(t,x+13,y+(title?36:19)+19*i)).join('');}};
};
const halo=' style="stroke:#f4f7fa;stroke-width:3px;stroke-opacity:.85;stroke-linejoin:round;paint-order:stroke"';
const tag=(texts,at,options={})=>{
 const w=Math.max(...texts.map(t=>wide(t.plain,sizeOf(t))))+4,h=18*texts.length;
 return {w,h,at,...options,draw:(x,y,_,align=0)=>texts.map((t,i)=>words(t,x+w*(1+align)/2,y+14+18*i,{anchor:['start','middle','end'][align+1],extra:halo})).join('')};
};

// ---- devices
function ductScene(d,options){
 const contour=d.leaves.find(l=>'data-duct-contour' in l);if(!contour)return null;
 const intake=d.leaves.some(l=>within(l,'data-rayleigh-intake')),axis=160,r=55;
 const [left,,filled]=numbers(contour.d);
 if(left>100&&!intake)return null; // schematic entry nozzles of older links
 const walls=d.leaves.filter(l=>l.tag==='path'&&l.stroke==='#41555b'),ductEnd=numbers(walls[0].d)[2],g=gradientOf(d,'ductContour'),x1=Number(g.x1),x2=Number(g.x2);
 let colours=stopsOf(d,'ductContour').map(s=>({x:x1+s.at*(x2-x1),colour:s.colour})).filter(s=>s.x<=filled+1e-6);
 const shock=d.leaves.find(l=>'data-shock' in l),shockX=shock?numbers(shock.d)[0]:null,behind=d.leaves.find(l=>l.tag==='rect'&&l.height==='110');
 let shape=[{x:left,r}],right=ductEnd;
 if(behind){const x=Number(behind.x),w=Number(behind.width);colours=colours.filter(s=>s.x<=x+1e-6);colours.push({x,colour:behind.fill},{x:x+w,colour:behind.fill});}
 shape.push({x:ductEnd,r});
 const nozzle=d.leaves.find(l=>l.fill==='url(#exitContour)');
 if(nozzle){ // its half-height is drawn in proportion to the area
  const points=pairs(nozzle.d).filter(p=>p[1]<axis);right=points.at(-1)[0];
  colours.push(...stopsOf(d,'exitContour').map(s=>({x:ductEnd+s.at*(right-ductEnd),colour:s.colour})));
  shape.push(...points.slice(1).map(([x,y])=>({x,r:r*Math.sqrt((axis-y)/r)})));
 }
 if(filled<ductEnd-1e-6)colours.push({x:filled,colour:plain},{x:ductEnd,colour:plain});
 if(colours.at(-1).x<right-1e-6)colours.push({x:right,colour:colours.at(-1).colour});
 const line=thin(withRadius(colours,shape)),w=wallThickness;
 // which part is heated and which is rough
 const root=d.root,stage=name=>{const t=d.texts.find(t=>groupValue(t,'data-duct-stage')===name);return t?(t.x<400?[left,400]:[400,right]):null;};
 const combined='data-fanno-rayleigh' in root,both='data-heated-friction-duct' in root,warm=groupValue(d.leaves.find(l=>within(l,'data-heat-transfer'))??{groups:[]},'data-heat-transfer');
 const heated=!warm?null:combined?stage('Rayleigh'):[left,both?filled:shockX??ductEnd],rough=combined?stage('Fanno'):both||'data-fanno-contour' in root?[left,ductEnd]:null;
 const bands=[],wires=[],body=[...(intake?[{x:left,r,w:.8},{x:left+26,r,w}]:[{x:left,r,w}]),...shape.slice(1).map(s=>({...s,w}))];
 if(!intake)bands.push(flange(line,left,left+10));
 if(combined)bands.push(flange(line,390,400),flange(line,400,410));
 if(nozzle)bands.push(flange(line,ductEnd-10,ductEnd),flange(line,ductEnd,ductEnd+10));else bands.push(flange(line,right-10,right));
 const overlay=[],extent=[];
 if(heated){
  const ramp=warm==='into-duct'?copper:chilled,a=heated[0]+(intake?46:30),b=heated[1]-(nozzle?22:30),n=Math.max(2,Math.round((b-a)/30));
  for(let i=0;i<=n;i++)wires.push(wire(line,a+(b-a)*i/n,ramp));
 }
 const inside=[],mid=(left+ductEnd)/2;
 for(const l of d.leaves){
  const m=l.tag==='path'&&/^M([\d.]+) ([\d.]+)h28l/.exec(l.d??'');if(!m)continue;
  const x=Number(m[1]);
  if(x+28<left){overlay.push(inflow(left-62));extent.push([left-62,0,0]);}else inside.push(flowArrow(x+14));
 }
 overlay.push(inflow(right+14));extent.push([right+58,0,0]);
 if(shockX!==null)inside.push(shockSheet({x:shockX,r}));
 const limit=d.leaves.find(l=>'data-duct-limit' in l);
 if(limit)inside.push(mark({x:numbers(limit.d)[0],r},'#833f26',2,'stroke-dasharray="6 4"'));
 const spill=d.leaves.filter(l=>l.tag==='path'&&within(l,'data-inlet-spillage'));
 if(spill.length){overlay.push(cam=>`<g data-inlet-spillage="schematic" transform="matrix(${cam.plane().map(n2).join(' ')})">${spill.map(l=>stroke(l.d,'#40575d',1.7,'stroke-linecap="round"')).join('')}</g>`);extent.push([35,0,0],[75,26,0],[75,-26,0],[241,84,0],[241,-84,0]);}
 // texts
 const notes=[],used=new Set(),take=list=>{list.forEach(t=>used.add(t));return list;},R=r+w+16;
 const stations={inlet:left,junction:400,outlet:both?filled:right};
 const names=d.texts.filter(t=>t.groups.every(g=>g.tag==='g'&&!Object.keys(g).some(k=>k.startsWith('data-')))&&(t.y===238||t.y===290));
 for(const [id,x] of Object.entries(stations)){
  const rows=take(d.texts.filter(t=>within(t,'data-duct-station',id)));if(!rows.length)continue;
  const title=names.filter(t=>!used.has(t)).sort((a,b)=>Math.abs(a.x-x)-Math.abs(b.x-x))[0];if(title)take([title]);
  notes.push(card(title,rows,{x,R:id==='outlet'&&nozzle?line.at(-1).r+w:intake&&id==='inlet'?r+w:R},{role:id,colour:id==='outlet'&&both&&filled<ductEnd?colourAt(line,filled-.01):colourAt(line,id==='outlet'?x-.01:x),name:`data-duct-station="${id}"`}));
 }
 for(const t of names)if(!used.has(t)){take([t]);notes.push(tag([t],{x:t.x,R},{role:'under'}));}
 const reference=d.texts.filter(t=>within(t,'data-rayleigh-intake')&&!/spillage/i.test(t.plain));
 if(reference.length){take(reference);notes.push(card(reference[0],reference.slice(1),{x:110,R:40},{role:'inlet'}));}
 const heat=d.texts.find(t=>within(t,'data-heat-transfer'));
 if(heat){
  take([heat]);const x=(heated[0]+heated[1])/2,out=warm!=='into-duct',colour=out?'#236aba':'#b23a22',Q=r+w+9;
  overlay.push(cam=>`<g data-heat-transfer="${warm}"><title>${out?'Heat removed from the flow':'Heat added to the flow'}</title>${[-48,0,48].map(s=>{
   const [a,b]=[cam.point(x+s,Q+(out?0:34),0),cam.point(x+s,Q+(out?34:0),0)],d=Math.sign(b[1]-a[1]),h=`M${xy(a)}L${xy(b)}M${xy([b[0]-5,b[1]-7*d])}L${xy(b)}L${xy([b[0]+5,b[1]-7*d])}`;
   return stroke(h,'#ffffff',5.5,'stroke-linecap="round"')+stroke(h,colour,2.6,'stroke-linecap="round"');}).join('')}</g>`);
  extent.push([x-54,Q+34,0],[x+54,Q+34,0]);notes.push(tag([heat],{x,R:Q+36},{role:'over',name:`data-heat-transfer="${warm}"`}));
 }
 const ruler=take(d.texts.filter(t=>t.plain.startsWith('x/L')));
 for(const t of d.texts)if(!used.has(t)){
  take([t]);
  if(within(t,'data-duct-stage'))notes.push(tag([t],{x:t.x,R:r+w},{role:'under',name:`data-duct-stage="${groupValue(t,'data-duct-stage')}"`}));
  else if(/^Normal shock/.test(t.plain)&&shockX!==null)notes.push(tag([t],{x:shockX,R:r},{role:'over',leader:true}));
  else if(/nozzle$/.test(t.plain)&&nozzle)notes.push(tag([t],{x:t.x,R:r+w},{role:'under'}));
  else if(/spillage/i.test(t.plain))notes.push(tag([t],{x:t.x,R:60},{role:'over'}));
  else notes.push(tag([t],null,{role:'title'}));
 }
 return {centre:[(Math.min(left,intake?60:left)+right)/2,axis],size:[800,348],notes,overlay,extent,frontOf:options.ratio?at=>radiusAt(line,at.x)*options.ratio+at.R-radiusAt(line,at.x):null,ruler:ruler.length?{from:left,to:ductEnd,R:r+w+16,z:options.ratio?r*options.ratio+w:0,ticks:ruler.map(t=>({text:t,x:left+(ductEnd-left)*Number(t.plain.split('=')[1])}))}:null,
  device:{shape:options.ratio?rectangle(options.ratio):round,line,body,bands,wires,inside,over:rough?grain(line,...rough):null}};
}

function systemScene(d,options){
 const field=d.leaves.find(l=>'data-fanno-system' in l);if(!field)return null;
 const axis=126,w=8,shape=pairs(field.d).filter(p=>p[1]<axis).map(([x,y])=>({x,r:axis-y})),left=135,right=745,g=gradientOf(d,'fannoSystemContour');
 const colours=stopsOf(d,'fannoSystemContour').map(s=>({x:Number(g.x1)+s.at*(Number(g.x2)-Number(g.x1)),colour:s.colour}));
 const seen=new Set(),upper=shape.filter(s=>{const k=s.x.toFixed(4);if(seen.has(k))return false;seen.add(k);return true;}).sort((a,b)=>a.x-b.x),r1=upper[0].r,tank=74,box=options.ratio;
 const neck=Array.from({length:7},(_,i)=>({x:90+45*i/6,r:tank+(r1-tank)*(1-Math.cos(Math.PI*i/6))/2}));
 const dish=(x,depth,R)=>Array.from({length:7},(_,i)=>({x:x+depth*(1-Math.cos(i*15*RAD)),r:R*Math.sin(i*15*RAD)}));
 const vessel=[...(box?[{x:20,r:tank}]:dish(20,20,tank)),...neck].map(s=>({...s,colour:plain}));
 const line=[...vessel,...thin(withRadius(colours,upper))],outside=[...(box?[{x:20,r:tank,w}]:dish(12,28,tank+w).map(s=>({...s,w:0}))),...[...neck,...thin(upper.map(s=>({...s,colour:plain})))].map(({x,r})=>({x,r,w}))];
 const find=(key,value)=>d.leaves.find(l=>l[key]===value),station=id=>numbers(find('data-fanno-station-line',id).d)[0],join=station('inlet'),shock=d.leaves.find(l=>'data-system-shock' in l),shockX=shock?numbers(shock.d)[0]:null;
 const throat=numbers(d.leaves.find(l=>l.stroke==='#4d827a').d)[0],R=x=>radiusAt(line,x)+w+14;
 const bands=[flange(line,left-9,left,{w,height:14}),flange(line,left,left+9,{w,height:14}),flange(line,join-9,join,{w,height:14}),flange(line,join,join+9,{w,height:14}),flange(line,right-9,right,{w,height:14})];
 const inside=[mark({x:throat,r:radiusAt(line,throat)},'#ffffff',1.8,'stroke-dasharray="5 4"')];
 for(const l of d.leaves){const m=l.tag==='path'&&/^M([\d.]+) ([\d.]+)h24l/.exec(l.d??'');if(m)inside.push(flowArrow(Number(m[1])+12));}
 if(shockX!==null)inside.push(shockSheet({x:shockX,r:radiusAt(line,shockX)}));
 const flowing=inside.length>(shockX===null?1:2),notes=[],used=new Set(),take=list=>{list.forEach(t=>used.add(t));return list;},named=name=>d.texts.find(t=>t.plain===name);
 for(const [id,x,name] of [['inlet',join,'Duct inlet'],['outlet',right,'Duct exit']]){
  const rows=take(d.texts.filter(t=>within(t,'data-duct-station',id))),title=named(name);take([title]);
  notes.push(card(title,rows,{x,R:R(x)},{role:id==='inlet'?'junction':'outlet',colour:colourAt(line,id==='outlet'?x-.01:x),name:`data-duct-station="${id}"`}));
 }
 const reservoir=take([named('Reservoir'),named('M = 0')]);notes.push(card(reservoir[0],reservoir.slice(1),{x:60,R:tank+w},{role:'inlet',colour:plain}));
 for(const t of d.texts)if(!used.has(t)){
  take([t]);
  if(t.y<30)notes.push(tag([t],null,{role:'title'}));
  else notes.push(tag([t],t.plain==='Throat'?{x:throat,R:radiusAt(line,throat)+w}:{x:t.plain==='Nozzle inlet'?left:t.x,R:R(t.plain==='Nozzle inlet'?left:Math.max(left,Math.min(right,t.x)))},{role:'under',leader:/inlet|Throat/.test(t.plain)}));
 }
 return {centre:[378,axis],size:[800,336],notes,frontOf:box?at=>radiusAt(line,at.x)*box+at.R-radiusAt(line,at.x):null,overlay:flowing?[inflow(right+14)]:[],extent:flowing?[[right+58,0,0]]:[],ruler:null,
  device:{shape:box?rectangle(box):round,line,body:outside,bands,caps:box?[plateAt(10,20,tank,w+12,{rim:w})]:[],inside,over:grain(line,join+10,right)}};
}

function nozzleScene(d,options){
 const wallsOf=d.leaves.filter(l=>l.tag==='polyline'&&l.stroke==='#657d68');if(wallsOf.length!==2||options.kind!=='nozzle')return null;
 const axis=150,w=9,upper=pairs(wallsOf[0].points).map(([x,y])=>({x,r:axis-y})),left=upper[0].x,right=upper.at(-1).x;let colours=[];
 const fill=gradientOf(d,'nozzleDensityFill');
 if(fill)colours=stopsOf(d,'nozzleDensityFill').map(s=>({x:left+s.at*(right-left),colour:s.colour}));
 else{ // one colour per piece of the drawing: it belongs to the middle of the piece
  const pieces=d.leaves.filter(l=>l.tag==='polygon'&&l['stroke-width']==='0.6').map(l=>{const p=pairs(l.points);return {x0:p[0][0],x1:p[1][0],colour:l.fill};});
  if(pieces.length<8)return null;
  colours=fromPieces(pieces);colours.push({x:right,colour:colours.at(-1).colour});
 }
 const line=thin(withRadius(colours,upper)),body=thin(upper.map(s=>({...s,colour:plain}))).map(({x,r})=>({x,r,w}));
 const inside=[],lines=d.leaves.filter(l=>l.tag==='line'),shock=lines.find(l=>l['stroke-width']==='3'),throat=lines.find(l=>l.stroke==='#137d73');
 const shockX=shock?Number(shock.x1):null,throatX=throat?Number(throat.x1):null;
 if(throat)inside.push(mark({x:throatX,r:radiusAt(line,throatX)},'#ffffff',2,'stroke-dasharray="6 4"'));
 if(shock)inside.push(shockSheet({x:shockX,r:radiusAt(line,shockX)}));
 const streams=streamsOf(d),flows=streams?[streams]:lines.filter(l=>l.stroke==='#6f9a88');
 if(streams)inside.push({x:shockX??(left+right)/2,draw:cam=>`<g data-streamlines="true" transform="${planeOf(cam)}" pointer-events="none">${streams}</g>`}); // in front of the shock in every view
 else if(flows.length)inside.push(...flowArrows(line,left,right,throatX,shockX));
 const notes=[],used=new Set(),take=list=>{list.forEach(t=>used.add(t));return list;},pair=x=>take(d.texts.filter(t=>t.y<40&&t.x===x)).sort((a,b)=>a.y-b.y);
 const [supply,back]=[pair(40),pair(600)],R=x=>radiusAt(line,x)+w;
 notes.push(card(supply[0],supply.slice(1),{x:left,R:R(left)+18},{role:'inlet',colour:colourAt(line,left)}),card(back[0],back.slice(1),{x:right,R:R(right)+10},{role:'outlet',colour:colourAt(line,right)}));
 const atShock=shockX===null?[]:take(d.texts.filter(t=>!used.has(t)&&t.y>240&&/shock|limit/i.test(t.plain)));
 if(atShock.length)notes.push(tag(atShock,{x:shockX,R:radiusAt(line,shockX)},{role:'over',leader:true}));
 for(const t of d.texts)if(!used.has(t)){
  take([t]);
  if(/^sonic/i.test(t.plain)&&throatX!==null&&t.y<270)notes.push(tag([t],{x:throatX,R:R(throatX)},{role:'under',leader:true}));
  else notes.push(tag([t],null,{role:'title'}));
 }
 return {centre:[320,axis],size:[800,430],notes,overlay:flows.length?[inflow(left-66),inflow(right+14)]:[],extent:flows.length?[[left-66,0,0],[right+58,0,0]]:[],ruler:null,
  device:{shape:round,line,body,bands:[flange(line,left,left+12,{height:18,bolts:16}),flange(line,right-9,right,{height:10,bolts:0})],inside}};
}

// The nozzle with its jet. This section is plane: the width stays the same and the height follows the area. The jet is
// a block of the same width behind the exit, and the solution lies on its front, in the middle of the nozzle.
function jetScene(d,options){
 const edges=d.leaves.filter(l=>l.tag==='polyline'&&l.stroke==='#4f6d59');if(options.kind!=='nozzleJet'||edges.length!==2)return null;
 const axis=150,limit=92,w=8,span=50,upper=pairs(edges[0].points).map(([x,y])=>({x,r:axis-y})),left=upper[0].x,right=upper.at(-1).x,end=610,exit=upper.at(-1).r;
 const fill=gradientOf(d,'nozzleDensityFill'),colours=fill?stopsOf(d,'nozzleDensityFill').map(s=>({x:left+s.at*(right-left),colour:s.colour})):fromPieces(d.leaves.filter(l=>l.tag==='polygon'&&l['stroke-width']==='0.5'&&l.fill===l.stroke).map(l=>{const p=pairs(l.points);return {x0:p[0][0],x1:p[1][0],colour:l.fill};}));
 if(!colours.length)return null;
 if(colours.at(-1).x<right-1e-6)colours.push({x:right,colour:colours.at(-1).colour});
 const line=thin(withRadius(colours,upper)),body=thin(upper.map(s=>({...s,colour:plain}))).map(({x,r})=>({x,r,w})),R=x=>radiusAt(line,x)+w;
 const lines=d.leaves.filter(l=>l.tag==='line'),shock=lines.find(l=>l['stroke-width']==='2.5'),throat=lines.find(l=>l.stroke==='#438a80'&&l['stroke-dasharray']),shockX=shock?Number(shock.x1):null,throatX=throat?Number(throat.x1):null,inside=[];
 if(throat)inside.push(mark({x:throatX,r:radiusAt(line,throatX)},'#ffffff',2,'stroke-dasharray="6 4"'));
 if(shock)inside.push(shockSheet({x:shockX,r:radiusAt(line,shockX)}));
 const streams=streamsOf(d),flowing=!!streams||lines.some(l=>l.stroke==='#6f9a88'),id=options.id??'solid';
 if(streams)inside.push({x:shockX??(left+right)/2,draw:cam=>`<g data-streamlines="true" transform="${planeOf(cam)}" pointer-events="none"><defs><clipPath id="${id}-nozzle"><rect x="${left}" y="${axis-limit}" width="${right-left}" height="${2*limit}"/></clipPath></defs><g clip-path="url(#${id}-nozzle)">${streams}</g></g>`});
 else if(flowing)inside.push(...flowArrows(line,left,right,throatX,shockX));
 // the jet as the drawing gives it: the gas between its two edges, the lines on it, and the part without a solution
 const copy=l=>`<${l.tag} ${Object.entries(l).filter(([k])=>k!=='tag'&&k!=='groups').map(([k,v])=>`${k}="${v}"`).join(' ')}/>`;
 const gas=d.leaves.filter(l=>within(l,'clip-path','url(#fullJetGas)')),frame=d.leaves.find(l=>l.tag==='polygon'&&within(l,'id','fullJetGas')),open=d.leaves.find(l=>l.tag==='rect'&&l.fill==='url(#unsolvedHatch)'),drawn=lines.filter(l=>l.stroke==='#57858a'||l.stroke==='#438a80'&&l['stroke-width']==='0.8');
 const stop=frame?pairs(frame.points)[1][0]:right,rise=frame?(axis-pairs(frame.points)[1][1]-exit)/(stop-right):0,top=x=>Math.min(limit,exit+rise*(x-right)),kink=exit+rise*(stop-right)>limit?right+(limit-exit)/rise:stop;
 const flat=gas.filter(l=>l.tag==='polygon'&&l.stroke==='none'&&!within(l,'data-flow-angle')).map(l=>l.fill),outer=flat[1]??flat[0],sheetEdge=exit+20,from=open?Number(open.x):end;
 const jet=(cam,id)=>{
  const at=list=>'M'+list.map(p=>xy(cam.point(...p))).join('L')+'Z',plane=cam.plane().map(v=>Math.round(v*1e5)/1e5).join(' '),thinLine=`stroke="${edge}" stroke-width=".8" stroke-linejoin="round"`;
  const rest=open?`<g transform="matrix(${plane})"><defs><pattern id="${id}-hatch" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 9L9 0" stroke="#b4c0cb" stroke-width=".8"/></pattern></defs>${['fill="#f3f6f8" fill-opacity=".93"',`fill="url(#${id}-hatch)" stroke="#8d9aa6" stroke-width="1" stroke-dasharray="4 3"`].map(look=>`<rect x="${n2(from)}" y="${axis-sheetEdge}" width="${n2(end-from)}" height="${2*sheetEdge}" ${look}/>`).join('')}</g>`:'';
  if(!frame)return rest+`<g transform="matrix(${plane})">${drawn.map(copy).join('')}</g>`;
  const roof=[[right,kink,-rise,outer],[kink,stop,0,plain]].filter(([a,b,n])=>b-a>1e-6&&cam.facing(n,1,0)>0).map(([a,b,n,colour])=>path(at([[a,top(a),0],[b,top(b),0],[b,top(b),-span],[a,top(a),-span]]),lit(cam,[n,1,0],colour),thinLine)).join('');
  const side=(x,colour)=>path(at([[x,top(x),0],[x,top(x),-span],[x,-top(x),-span],[x,-top(x),0]]),colour,thinLine),back=cam.near>0?side(stop,open?'#dfe5ea':lit(cam,[1,0,0],outer)):side(right,lit(cam,[-1,0,0],flat[0]));
  const front=`<g transform="matrix(${plane})"><defs><clipPath id="${id}-window"><rect x="${right}" y="${axis-limit}" width="${end-right}" height="${2*limit}"/></clipPath><clipPath id="${id}-gas" clip-path="url(#${id}-window)"><polygon points="${frame.points}"/></clipPath></defs><g clip-path="url(#${id}-gas)">${gas.map(copy).join('')}</g><g clip-path="url(#${id}-window)">${drawn.map(copy).join('')}${streams&&`<g data-streamlines="true">${streams}</g>`}</g></g>`;
  const meeting=d.leaves.find(l=>l.tag==='circle'&&l.fill==='#a2977d');
  return cam.near>0?back+roof+front+rest+(meeting?`<circle cx="${n2(cam.point(stop,0,0)[0])}" cy="${n2(cam.point(stop,0,0)[1])}" r="3" fill="#6d7a86"/>`:''):rest+back+roof+front;
 };
 const extent=[],overlay=flowing?[inflow(left-66)]:[];if(flowing)extent.push([left-66,0,0]);
 for(let x=right;x<=end+1;x+=11)extent.push([x,sheetEdge,0],[x,-sheetEdge,0],...x<stop?[[x,top(x),0],[x,-top(x),0],[x,top(x),-span]]:[]); // room for the sheet in every state, so that the nozzle stays where it is
 // texts
 const notes=[],used=new Set(),take=list=>{list.forEach(t=>used.add(t));return list;},at=(x,y)=>take(d.texts.filter(t=>t.x===x&&t.y===y));
 const [inlet,out]=[at(left,257),at(right,257)];
 notes.push(card(inlet[0],at(left,43),{x:left,R:R(left)+18},{role:'inlet',colour:colourAt(line,left)}),card(out[0],[...at(left,284),...at(end,284),...at(end,43)],{x:right,R:R(right)+10},{role:'outlet',colour:colourAt(line,right)}));
 for(const t of d.texts)if(!used.has(t)){
  take([t]);
  if(t.y===257)notes.push(tag([t],{x:t.x,R:R(t.x)},{role:'over',leader:true})); // the card of the inlet stands below
  else if(t.y>60&&t.y<240){const half=wide(t.plain,sizeOf(t))/2;for(const x of [-half,0,half])extent.push([t.x+x,20,0],[t.x+x,-10,0]);overlay.push(cam=>{const [x,y]=cam.point(t.x,0,0);return words(t,x,y+t.y-axis,{anchor:'middle',extra:halo});});}
  else notes.push(tag([t],null,{role:'title'}));
 }
 return {centre:[320,axis],size:[800,430],notes,overlay,extent,rightEnd:[jet],ruler:null,frontOf:at=>span+at.R-radiusAt(line,at.x),
  // from the picture back to the section: the front of the jet, its ends and its roof
  beyond(cam,X,Y){
   const {ca,sa,cb,sb}=cam,U=(X-cam.at[0])/cam.scale,K=-(Y-cam.at[1])/cam.scale-U*sa*sb/ca,along=z=>cam.cx+(U-z*sa)/ca,height=z=>(K+z*sb/ca)/cb;
   const seen=(x,y,z)=>{ // the nozzle can stand in front of it
    if(sa>0)for(let s=(x-right)/(cb*sa);;s+=1.5){
     const a=x-s*cb*sa,h=y+s*sb,d=z+s*cb*ca,r=radiusAt(line,a),wall=w+(a>right-9?10:a<left+12?18:0);
     if(a<left||d>span+wall||h>0&&d>0)break;
     if((Math.abs(h)>=r||Math.abs(d)>=span)&&Math.abs(h)<r+wall)return null;
    }
    return [x,axis-y];
   };
   let x=along(0),z=-span/2;const y=height(0);
   if(open&&x>=from&&x<=end&&Math.abs(y)<=sheetEdge)return null; // the sheet without a solution
   if(x>right&&x<=stop&&Math.abs(y)<=top(x))return seen(x,y,0);
   for(const [end,shown] of [[stop,!open&&sa<0],[right,sa>0]])if(shown){ // its two ends, the first one seen through the nozzle
    const q=(U-(end-cam.cx)*ca)/sa;if(q<=0&&q>=-span&&Math.abs(height(q))<=top(end))return seen(end+(end===right?.5:-.5),height(q),q);
   }
   for(let i=0;i<40;i++){x=along(z);const q=(top(x)*cb-K)*ca/sb;z=i>12?(z+q)/2:q;}
   return x>right&&x<=stop&&z<=0&&z>=-span?seen(x,top(x)-.5,z):null;
  },
  device:{shape:channel(span),line,body,bands:[flange(line,left,left+12,{w,height:18,bolts:16}),flange(line,right-9,right,{w,height:10,bolts:0})],inside}};
}

// A tube with closed ends: the plates, the pair of flanges at the diaphragm, the piston and the sensor are drawn as real parts.
function tubeScene(d,options){
 if(d.root.viewBox!=='0 0 640 250')return null;
 const walls=d.leaves.find(l=>l.tag==='path'&&l.stroke==='#20394a'&&l['stroke-width']==='3');if(!walls)return null;
 const axis=144.5,r=52.5,right=600,w=10,piston=d.leaves.find(l=>l.tag==='path'&&l['stroke-width']==='5'),label=name=>d.texts.find(t=>t.y===226&&(name==='left'?t!==d.texts.findLast(z=>z.y===226):t===d.texts.findLast(z=>z.y===226)));
 const [first,last]=[label('left'),label('right')],openLeft=first.plain==='Open end',openRight=last.plain==='Open end',gasX=piston?numbers(piston.d)[0]:openLeft?numbers(walls.d)[0]:40,left=40;
 let colours;const field=d.leaves.find(l=>l.tag==='rect'&&l.fill==='url(#finitePressure)');
 if(field)colours=stopsOf(d,'finitePressure').map(s=>({x:Number(field.x)+s.at*Number(field.width),colour:s.colour}));
 else colours=fromPieces(d.leaves.filter(l=>l.tag==='polygon').map(l=>{const p=pairs(l.points);return {x0:p[0][0],x1:p[1][0],colour:l.fill};}));
 if(colours[0].x>gasX)colours.unshift({x:gasX,colour:colours[0].colour});
 if(colours.at(-1).x<right)colours.push({x:right,colour:colours.at(-1).colour});
 if(gasX>left+.5)colours.unshift({x:left,colour:plain},{x:gasX,colour:plain});
 colours[0].x=left;colours.at(-1).x=right;
 const line=thin(colours.map(s=>({...s,r}))),bands=[flange(line,left,left+12,{w,height:17}),flange(line,right-12,right,{w,height:17})],caps=[],inside=[],overlay=[],extent=[],R=r+w+17,lane=R+15;
 for(let x=left;x<=right;x+=40)extent.push([x,lane+9,0]); // the way of the arrows, always kept free
 // the flanges that hold the diaphragm between driver and driven section
 if(options.diaphragm>left+40&&options.diaphragm<right-40)bands.push(flange(line,options.diaphragm-11,options.diaphragm,{w,height:17}),flange(line,options.diaphragm,options.diaphragm+11,{w,height:17}));
 const cap=(x0,x1,more)=>caps.push({x0,x1,r,to:w+17,rim:w,bolts:12,...more});
 if(piston){
  const rod=9;inside.push(solidBody([{x:left-44,r:rod},{x:gasX-15,r:rod}]),solidBody([{x:gasX-15,r:r-.6},{x:gasX,r:r-.6}],dark));extent.push([left-46,0,0]);
 }else if(!openLeft)cap(left-12,left);
 if(!openRight)cap(right,right+12);
 if(last.plain==='Closed valve'){overlay.push(cam=>post(cam,right+6,0,R,R+12,4.5)+post(cam,right+6,0,R+12,R+16,17,dark)+post(cam,right+6,0,R+16,R+20,4.5));extent.push([right-11,R+20,0],[right+23,R+20,0]);}
 // what stands outside on the plates
 const leftEnd=[];
 if(!piston&&!openLeft)leftEnd.push(cam=>solidBody([{x:left-34,r:8},{x:left-12,r:8}]).draw(cam,round));
 const shocks=d.leaves.filter(l=>l.tag==='path'&&(['data-numerical-shock','data-launch-shock','data-valve-shock'].some(k=>k in l)||['data-incident-shock','data-reflected-shock','data-contact-shock'].some(k=>within(l,k))));
 for(const l of shocks)inside.push(sheet({x:numbers(l.d)[0],r:r-.4},'#0b1b2b',.26,'#111111',2,'data-solid="shock"'));
 const contact=d.leaves.find(l=>'data-contact-surface' in l);
 if(contact)inside.push(sheet({x:numbers(contact.d)[0],r:r-.4},'#ffffff',.16,'#ffffff',1.8,'data-contact-surface="" stroke-dasharray="8 5"'));
 const fans=d.leaves.filter(l=>within(l,'data-expansion-boundaries')&&l.stroke==='#fff').flatMap(l=>{const v=numbers(l.d);return [v[0],v[3]];});
 for(const x of new Set(fans.map(v=>n2(v)))){const at={x:Number(x),r:r-.6};inside.push(mark(at,'#20394a',4,'stroke-dasharray="0 7" stroke-linecap="round" stroke-opacity=".7"'),mark(at,'#ffffff',2.6,'stroke-dasharray="0 7" stroke-linecap="round"'));}
 for(const l of d.leaves.filter(l=>'data-wave-direction' in l)){const way=Number(l['data-wave-direction']),x=numbers(l.d)[0]+8*way;overlay.push(cam=>`<g data-wave-direction="${way}">${arrow(cam,x-14*way,lane,28*way,6.5,'#20394a','#ffffff',1)}</g>`);}
 const sample=d.leaves.find(l=>within(l,'data-tube-sample')&&l.tag==='path');
 if(sample){const x=numbers(sample.d)[0];extent.push([x,r+w+38,0]);overlay.unshift(cam=>`<g data-tube-sample="">${post(cam,x,-3,r+w,r+w+13,7)}${post(cam,x,-3,r+w+13,r+w+24,4.5,dark)}${stroke(`M${xy(cam.point(x,r+w+24,-3))}q3 -12 16 -13`,'#35434f',2)}</g>`);}
 const notes=[],used=new Set(),take=list=>{list.forEach(t=>used.add(t));return list;};
 take([first,last]);
 notes.push(tag([last],{x:right,R},{role:'under'}),tag([first],{x:piston?gasX:left,R:piston?r+w:R},{role:'under',moving:!!piston}));
 for(const t of d.texts)if(!used.has(t)){take([t]);
  if(within(t,'data-tube-sample'))notes.push(tag([t],{x:t.x,R:r+w+40},{role:'over',name:'data-tube-sample=""'}));
  else notes.push(tag([t],null,{role:'title'}));}
 return {centre:[(left+right)/2,axis],size:[800,330],notes,overlay,extent,ruler:null,leftEnd,device:{shape:round,line,body:[{x:left,r,w},{x:right,r,w}],bands,caps,inside}};
}

// A normal shock standing in a pipe.
function normalScene(d,options){
 if(options.kind!=='normal')return null;
 const front=d.leaves.find(l=>l.tag==='line'&&l['stroke-width']==='3'&&l.x1===l.x2),boxes=d.leaves.filter(l=>l.tag==='polygon').map(l=>({p:pairs(l.points),fill:l.fill})).filter(b=>b.p.at(-1)[1]-b.p[0][1]>100).sort((a,b)=>a.p[0][0]-b.p[0][0]);
 if(!front||boxes.length<2)return null;
 const axis=150,r=56,left=70,right=560,shockX=Number(front.x1),colours=boxes.slice(0,2).map(b=>b.fill),w=wallThickness;
 const line=[{x:left,r,colour:colours[0]},{x:shockX,r,colour:colours[0]},{x:shockX,r,colour:colours[1]},{x:right,r,colour:colours[1]}],bands=[flange(line,left,left+10),flange(line,right-10,right)],notes=[],used=new Set(),take=list=>{list.forEach(t=>used.add(t));return list;};
 for(const [side,x] of [['upstream',left+110],['downstream',right-110]]){
  const [title,...rows]=take(d.texts.filter(t=>within(t,'data-normal-side',side)));if(!title)return null;
  notes.push(card(title,rows,{x,R:r+w},{role:side==='upstream'?'inlet':'outlet',colour:colours[side==='upstream'?0:1],name:`data-normal-side="${side}"`}));
 }
 for(const t of d.texts)if(!used.has(t)){take([t]);notes.push(/shock/i.test(t.plain)?tag([t],{x:shockX,R:r},{role:'over',leader:true}):tag([t],null,{role:'title'}));}
 const arrows=d.leaves.filter(l=>l.tag==='line'&&within(l,'data-flow-angle'));
 return {centre:[(left+right)/2,axis],size:[800,340],notes,overlay:[inflow(left-62),inflow(right+14)],extent:[[left-62,0,0],[right+58,0,0]],ruler:null,
  device:{shape:round,line,body:[{x:left,r,w},{x:right,r,w}],bands,inside:[...arrows.length?[flowArrow((left+shockX)/2),flowArrow((shockX+right)/2)]:[],shockSheet({x:shockX,r})]}};
}

// Conical flow: the body of metal, the shock of glass, the property on the two cut faces and on the base.
function coneScene(d,options){
 if(options.kind!=='cone')return null;
 const rays=d.leaves.filter(l=>l.tag==='polygon'&&l.stroke==='none').map(l=>({p:pairs(l.points),colour:l.fill})).filter(z=>z.p[1][1]<z.p[0][1]);if(rays.length<4)return null;
 const [[tx,axis],[bx]]=rays[0].p,length=bx-tx,tan=y=>(axis-y)/length,all=[{tan:tan(rays[0].p[1][1]),colour:rays[0].colour},...rays.map(z=>({tan:tan(z.p[2][1]),colour:z.colour}))],field=thin(all.map(s=>({x:-s.tan,r:0,colour:s.colour})),3).map(s=>({tan:-s.x,colour:s.colour})),cone={tip:[tx],length,field},shock=field[0].tan,body=field.at(-1).tan;
 // the streamlines of the section lie on the two cut faces, and once more between them
 const lines=[...new Map(d.leaves.filter(l=>l.tag==='path'&&within(l,'data-cone-streamline')&&!within(l,'data-cone-flow-arrow')).map(l=>[l.d,pairs(l.d)])).values()],heads=[...new Map(d.leaves.filter(l=>l.tag==='path'&&within(l,'data-cone-flow-arrow')).map(l=>[l.d,pairs(l.d)])).values()];
 const turned=(points,angle)=>cam=>'M'+points.map(([x,y])=>{const r=Math.abs(axis-y);return xy(cam.point(x,r*Math.sin(angle),r*Math.cos(angle)));}).join('L');
 const flows=[90*RAD,0,45*RAD].flatMap((angle,i)=>{const mine=p=>i===1?p[0][1]>axis:p[0][1]<axis;return [...lines.filter(mine).map(p=>[turned(p,angle),i]),...heads.filter(p=>i===1?p[1][1]>axis:p[1][1]<axis).map(p=>[turned(p,angle),i])];});
 const overlay=[cam=>`<g data-cone-streamlines="true" stroke-linecap="round" pointer-events="none">${flows.map(([f,i])=>stroke(f(cam),'#ffffff',i===2?3.4:3.8)+stroke(f(cam),'#143e52',i===2?1.5:1.8)).join('')}</g>`,inflow(tx-66,44)];
 const note=key=>d.texts.filter(t=>groupValue(t,'data-cone-annotation')===key),notes=[],used=new Set(),take=list=>{list.forEach(t=>used.add(t));return list;},end=(k,angle)=>[bx,length*k*Math.sin(angle),length*k*Math.cos(angle)];
 const free=take(d.texts.filter(t=>within(t,'data-cone-freestream')));if(free.length)notes.push(card(free[0],free.slice(1),null,{fixed:[12,14],colour:accent,name:'data-cone-freestream="true"'}));
 const column=[];
 if(note('shock-angle').length)column.push(tag(take(note('shock-angle')),null,{target:end(shock,90*RAD),name:'data-cone-annotation="shock-angle"'}));
 if(note('cone-angle').length)column.push(tag(take(note('cone-angle')),null,{target:end(body,90*RAD),name:'data-cone-annotation="cone-angle"'}));
 const surface=take(d.texts.filter(t=>/^surface/.test(groupValue(t,'data-cone-annotation')??'')));
 if(surface.length)column.push(card(null,surface,null,{target:[tx+length*.8,length*.8*body*Math.sin(40*RAD),length*.8*body*Math.cos(40*RAD)],colour:field.at(-1).colour,name:'data-cone-annotation="surface"'}));
 const narrow=options.narrow,W=narrow?600:800;
 if(narrow){let y=14;for(const c of column){if(c.colour)notes.push({...c,fixed:[196,14],drop:true});else{notes.push({...c,fixed:[W-12-c.w,y]});y+=c.h+10;}}}
 else{let y=44;for(const c of column){notes.push({...c,fixed:[W-14-c.w,y]});y+=c.h+22;}}
 for(const t of d.texts)if(!used.has(t)){take([t]);notes.push({...tag([t],null),fixed:'caption'});}
 const extent=[[tx-66,0,0],[tx,0,0],...lines.map(p=>p[0]).flatMap(([x,y])=>[[x,Math.abs(axis-y),0],[x,0,Math.abs(axis-y)]]),...Array.from({length:32},(_,i)=>end(shock,i*TAU/32))];
 return {centre:[(tx-30+bx)/2,axis],size:narrow?[600,540]:[800,420],frame:narrow?[12,112,588,502]:[150,16,640,396],notes,overlay,extent,ruler:null,paint:(cam,id)=>paintCone(cone,cam,id),
  // from the picture back to the section: the point on one of the two cut faces
  section(cam,X,Y){
   const U=(X-cam.at[0])/cam.scale,V=(Y-cam.at[1])/cam.scale,upright=[U/cam.ca+cam.cx,-(U*cam.sa*cam.sb/cam.ca+V)/cam.cb,0],Z=V/cam.sb,level=[U*cam.ca-Z*cam.sa+cam.cx,0,U*cam.sa+Z*cam.ca];
   const [x,y,z]=upright[1]>0?upright:level;if(x<=tx||y+z<=0)return null;
   // the metal cone in front of the face
   const v=[-cam.cb*cam.sa,cam.sb,cam.cb*cam.ca],k=body*body,a=v[1]**2+v[2]**2-k*v[0]**2,b=2*(y*v[1]+z*v[2]-k*(x-tx)*v[0]),c=y*y+z*z-k*(x-tx)**2,end=((v[0]>0?bx:tx)-x)/v[0];
   return [end,a>0?-b/(2*a):0].some(s=>s>0&&s<=end&&(a*s+b)*s+c<-1e-9)?null:{x,y:z>0?axis+z:axis-y};}};
}

// ---- the picture
const outerRadius=(device,x)=>Math.max(radiusAt(device.body.map(s=>({x:s.x,r:s.r+s.w})),x),...device.bands.filter(b=>x>=b.line[0].x-1&&x<=b.line.at(-1).x+1).map(b=>Math.max(...b.line.map(s=>s.r+s.w))),...(device.caps??[]).filter(c=>x>=c.x0-1&&x<=c.x1+1).map(c=>c.r+c.to),...(device.wires??[]).filter(z=>Math.abs(z.x-x)<18).map(z=>z.r+z.size));
// The outline of the device for one camera, as offsets from the middle of the picture: [right, down, right, down ...]
function silhouette(camera,scene){
 const {device}=scene,cam=createCamera(camera,scene.centre,1,[0,0]),out=[];if(!device)return out;
 const from=Math.min(device.body[0].x,...(device.caps??[]).map(c=>c.x0)),to=Math.max(device.body.at(-1).x,...(device.caps??[]).map(c=>c.x1));
 for(let i=0;i<=110;i++){const x=from+(to-from)*i/110,R=outerRadius(device,x),r=radiusAt(device.line,x);for(let k=0;k<28;k++)out.push(...cam.point(x,...device.shape.at(k*TAU/28,r,R-r)));}
 return out;
}
// The device without its flow: as long as this is the same, a new state leaves the picture where it is.
const formOf=({device})=>{
 if(!device)return [];const a=device.body[0].x,b=device.body.at(-1).x;
 return [device.shape.half?.(1)??-1,a,b,...device.bands.map(z=>z.line[0].x),...(device.caps??[]).map(c=>c.x0),...Array.from({length:17},(_,i)=>outerRadius(device,a+(b-a)*i/16))];
},alike=(a,b)=>a?.length===b.length&&a.every((v,i)=>Math.abs(v-b[i])<1);
function envelope(cam,scene,around=silhouette(cam,scene)){ // the highest and lowest point of the device over each column of the picture
 const cell=6,reach=400,high=new Float64Array(2*reach).fill(Infinity),low=new Float64Array(2*reach).fill(-Infinity),box=[Infinity,Infinity,-Infinity,-Infinity];
 const add=(X,Y)=>{const c=Math.max(0,Math.min(2*reach-1,Math.round(X/cell)+reach));if(Y<high[c])high[c]=Y;if(Y>low[c])low[c]=Y;if(X<box[0])box[0]=X;if(Y<box[1])box[1]=Y;if(X>box[2])box[2]=X;if(Y>box[3])box[3]=Y;};
 for(let i=0;i<around.length;i+=2)add(cam.at[0]+cam.scale*around[i],cam.at[1]+cam.scale*around[i+1]);
 for(const p of scene.extent){const q=cam.point(...p);for(const [a,b] of [[-8,-8],[8,8],[-8,8],[8,-8]])add(q[0]+a,q[1]+b);}
 for(const t of scene.ruler?.ticks??[]){const q=rulerLabel(cam,scene.ruler,t.x);for(let a=-24;a<=24;a+=6){add(q[0]+a,q[1]-10);add(q[0]+a,q[1]+4);}}
 const over=(line,pick,none)=>(x0,x1)=>{let v=none;for(let c=Math.max(0,Math.floor(x0/cell)+reach),e=Math.min(2*reach-1,Math.ceil(x1/cell)+reach);c<=e;c++)v=pick(v,line[c]);return v===none?null:v;};
 return {top:over(high,Math.min,Infinity),bottom:over(low,Math.max,-Infinity),box};
}
const rulerPoint=(cam,ruler,x,out=0)=>{ // under the lowest line of the device as it is seen
 if(ruler.z)return cam.point(x,-(ruler.R+8+out),ruler.z);
 const h=(ruler.R+8+out)/Math.hypot(cam.cb,cam.ca*cam.sb);return cam.point(x,-cam.cb*h,cam.ca*cam.sb*h);
};
const rulerLabel=(cam,ruler,x)=>{const p=rulerPoint(cam,ruler,x,7);return [p[0]-cam.near*24*Math.min(1,Math.abs(cam.sa*cam.sb/cam.ca)/.35),p[1]+13];};
const overlap=(a,b,gap=5)=>a[0]<b[2]+gap&&b[0]<a[2]+gap&&a[1]<b[3]+gap&&b[1]<a[3]+gap;
const hasLeader=note=>note.leader||['inlet','outlet','junction'].includes(note.role);
const leaderOf=(box,target,above)=>[Math.max(box[0]+6,Math.min(box[2]-6,target[0])),above?box[3]:box[1],...target];
const crosses=([x0,y0,x1,y1],b)=>Array.from({length:15},(_,i)=>i/14).some(f=>{const x=x0+(x1-x0)*f,y=y0+(y1-y0)*f;return x>b[0]-3&&x<b[2]+3&&y>b[1]&&y<b[3];});
// A scene with a frame keeps its notes at fixed places around it.
function framed(cam,scene,[W,H]){
 const shade=envelope(cam,scene);
 return {box:shade.box,placed:scene.notes.map(note=>{const [x,y]=note.fixed==='caption'?[cam.near>0?76:12,H-26]:note.fixed;return {note,box:[x,y,x+note.w,y+note.h],target:note.target&&cam.point(...note.target)};})};
}
// Every note takes the nearest free place above or below its station, outside the outline of the device.
function arrange(cam,scene,[W,H],around){
 const shade=envelope(cam,scene,around),placed=[{note:null,box:cam.near>0?[4,H-62,64,H-4]:[W-64,H-62,W-4,H-4]}],far=cam.near>0?'inlet':'outlet',order=['outlet','inlet','junction','over','under','title'];
 for(const note of [...scene.notes].sort((a,b)=>order.indexOf(a.role)-order.indexOf(b.role))){
  if(note.role==='title')continue;
  let best=null;
  const above=note.role===far?false:note.role==='under'?false:true,target=cam.point(note.at.x,above?note.at.R:-note.at.R,above?0:scene.frontOf?.(note.at)??0);
  const price=note.role==='over'||note.role==='under'?1.4:.55;
  for(let shift=0;shift<=260&&!(best&&best.cost<=shift*price);shift+=8)for(const s of shift?[-shift,shift]:[0]){
   const x=target[0]-note.w/2+s;if(x<4||x+note.w>W-4)continue;
   let y=above?(shade.top(x-4,x+note.w+4)??target[1])-9-note.h:(shade.bottom(x-4,x+note.w+4)??target[1])+9;
   for(let guard=0;guard<60;guard++){const hit=placed.find(p=>overlap([x,y,x+note.w,y+note.h],p.box));if(!hit)break;y=above?hit.box[1]-6-note.h:hit.box[3]+6;}
   const box=[x,y,x+note.w,y+note.h],line=hasLeader(note)?leaderOf(box,target,above):null,through=placed.filter(p=>p.line&&crosses(p.line,box)||line&&crosses(line,p.box)).length;
   const cost=Math.abs(s)*price+Math.abs((above?y+note.h:y)-target[1])+150*through;
   if(!best||cost<best.cost)best={cost,box,target,above,line};
  }
  if(best)placed.push({note,...best});
 }
 // the headings stand in the upper corner over the end that is turned away
 const titles=scene.notes.filter(n=>n.role==='title'),block=y=>titles.map((note,i)=>{const x=cam.near>0?W-10-note.w:10,t=y+titles.slice(0,i).reduce((h,n)=>h+n.h,0);return {note,box:[x,t,x+note.w,t+note.h]};});
 let y=6;while(y>-400&&block(y).some(t=>placed.some(p=>overlap(t.box,p.box))||(shade.top(t.box[0],t.box[2])??1e9)<t.box[3]+6))y-=6;
 placed.shift();
 const enclose=(list,box)=>list.reduce((b,p)=>[Math.min(b[0],p.box[0]),Math.min(b[1],p.box[1]),Math.max(b[2],p.box[2]),Math.max(b[3],p.box[3])],box),middle=enclose(placed,shade.box),above=block(y);
 return {placed:[...placed,...above],middle,box:enclose(above,middle)};
}
export function buildScene(svg,options={}){
 shownAs=options.words??(text=>text);
 const d=readDrawing(svg),scene=ductScene(d,options)??systemScene(d,options)??tubeScene(d,options)??normalScene(d,options)??coneScene(d,options)??jetScene(d,options)??nozzleScene(d,options);
 if(scene&&options.narrow&&!scene.frame)scene.size=[600,Math.min(scene.size[1]+12,392)]; // on a phone the words need more of the width
 if(scene)scene.style=d.leaves.filter(l=>l.tag==='style').map(l=>`<defs><style>${l.content}</style></defs>`).join('');
 return scene;
}
export function drawScene(scene,camera=homeCamera,options={}){
 const [W,H]=scene.size,resting={...scene,notes:scene.notes.filter(n=>!n.moving)};let scale=1.25,at=[W/2,H/2],cam,plan;
 if(scene.frame){
  const [x0,y0,x1,y1]=scene.frame,first=envelope(createCamera(camera,scene.centre,1,[0,0]),scene).box;
  scale=Math.min((x1-x0)/(first[2]-first[0]),(y1-y0)/(first[3]-first[1]),2);
  at=[(x0+x1)/2-scale*(first[0]+first[2])/2,(y0+y1)/2-scale*(first[1]+first[3])/2];cam=createCamera(camera,scene.centre,scale,at);plan=framed(cam,scene,scene.size);
 }else{
  const around=silhouette(camera,scene);let kept=options.keep;
  if(kept&&!kept.playing&&!alike(kept.form,formOf(scene)))kept=null;
  if(kept){ // the same device stays where it is when only the flow changes, as long as everything finds its place
   const place=by=>{cam=createCamera(camera,scene.centre,kept.scale,kept.at.map((v,i)=>v+by[i]));plan=arrange(cam,resting,scene.size,around);const [x0,y0,x1,y1]=plan.box;return [Math.max(4-x0,Math.min(W-4-x1,0)),Math.max(4-y0,Math.min(H-4-y1,0))];};
   const by=place([0,0]);if(by.some(v=>v)&&place(by).some(v=>Math.abs(v)>1e-6))kept=null; // it moves no further than it must
  }
  if(!kept)for(let pass=0,floor=-Infinity;pass<10;pass++){ // the device is made as large as its notes allow; the ones that move do not count, or the picture would jump
   cam=createCamera(camera,scene.centre,scale,at);plan=arrange(cam,resting,scene.size,around);
   const [x0,y0,x1,y1]=plan.box,k=Math.min((W-12)/(x1-x0),(H-12)/(y1-y0));
   if(k<.995&&pass<9){scale*=Math.max(.7,k);floor=-Infinity;continue;}
   if(y0<6)floor=Math.max(floor,at[1]+6-y0); // the heading keeps its place at the top, and the rest stands in the middle
   const to=[at[0]+Math.max(6-x0,Math.min(W-6-x1,0)),Math.max(floor,at[1]+(H-plan.middle[1]-plan.middle[3])/2)];
   if(Math.hypot(to[0]-at[0],to[1]-at[1])<1.5)break;
   at=to;
  }
  if(resting.notes.length<scene.notes.length)plan=arrange(cam,scene,scene.size,around);
 }
 const painted=scene.paint?scene.paint(cam,options.id):paintDevice(scene.device,cam,options.id),part=list=>(list??[]).map(f=>f(cam,options.id??'solid')).join('');
 const leader=p=>{
  if(p.note.fixed){if(!p.target)return '';const [x0,y0,x1,y1]=p.box,x=p.target[0]<x0?x0-3:x1+3,d=p.note.drop?`M${n2((x0+x1)/2)} ${n2(y1)}L${xy(p.target)}`:`M${n2(x)} ${n2((y0+y1)/2)}h${p.target[0]<x0?-14:14}L${xy(p.target)}`;
   return stroke(d,'#ffffff',2.6,'stroke-opacity=".8"')+stroke(d,'#4a5a68',1)+`<circle cx="${n2(p.target[0])}" cy="${n2(p.target[1])}" r="2.6" fill="#35434f" stroke="#ffffff" stroke-width=".8"/>`;}
  if(!p.line)return '';
  const [x,y]=p.line;
  if((scene.ruler?.ticks??[]).some(t=>{const q=rulerLabel(cam,scene.ruler,t.x);return Math.abs(q[0]-(x+p.target[0])/2)<26&&(q[1]-y)*(q[1]-14-p.target[1])<0;}))return '';
  return stroke(`M${n2(x)} ${n2(y)}L${xy(p.target)}`,'#5b6b79',1)+`<circle cx="${n2(p.target[0])}" cy="${n2(p.target[1])}" r="2.4" fill="#5b6b79"/>`;};
 const ruler=scene.ruler&&(()=>{const z=scene.ruler,ticks=Array.from({length:11},(_,i)=>z.from+(z.to-z.from)*i/10);
  return stroke('M'+xy(rulerPoint(cam,z,z.from))+'L'+xy(rulerPoint(cam,z,z.to))+ticks.map((x,i)=>'M'+xy(rulerPoint(cam,z,x))+'L'+xy(rulerPoint(cam,z,x,i%5?3:7))).join(''),'#6b7a88',1)+z.ticks.map(t=>words(t.text,...rulerLabel(cam,z,t.x),{anchor:'middle'})).join('');})();
 const notes=plan.placed.map(leader).join('')+plan.placed.map(p=>`<g${p.note.name?' '+p.note.name:''}>${p.note.draw(p.box[0],p.box[1],p.note.colour,p.note.role==='title'?cam.near:p.note.fixed==='caption'?-1:0)}</g>`).join('');
 return {cam,defs:painted.defs,body:part(cam.near>0?scene.leftEnd:scene.rightEnd)+painted.svg+part(cam.near>0?scene.rightEnd:scene.leftEnd)+part(scene.overlay)+(ruler||'')+triad(cam,scene)+notes};
}
// The station on the axis whose wall lies under the pointer. Only the part of the coloured wall that is seen answers.
function stationAt(cam,scene,X,Y){
 const {line,shape}=scene.device,U=(X-cam.at[0])/cam.scale,V=(Y-cam.at[1])/cam.scale,{ca,sa,cb,sb}=cam,K=-V-U*sa*sb/ca,A=Math.hypot(cb,sb/ca),turn=Math.atan2(sb/ca,cb),from=line[0].x,to=line.at(-1).x;
 let x=cam.cx+U/ca,y,z,beside;
 for(let i=0;i<60;i++){ // half steps, because the line of sight can be flatter than the wall
  const r=radiusAt(line,Math.max(from,Math.min(to,x)));
  if(shape.name==='round'){const q=K/(r*A),a=turn+Math.PI-Math.asin(Math.max(-1,Math.min(1,q)));beside=Math.abs(q)>1;y=r*Math.sin(a);z=r*Math.cos(a);}
  else{const b=shape.half(r);z=-b;y=(K+z*sb/ca)/cb;beside=y>r;if(y<-r){y=-r;z=(y*cb-K)*ca/sb;beside=z>b;z=Math.min(z,b);}}
  const next=cam.cx+(U-z*sa)/ca;if(Math.abs(next-x)<1e-4){x=next;break;}x=i?(x+next)/2:next;
 }
 if(beside||!(x>=from&&x<=to))return null;
 for(let s=1.5;s<4e3;s+=1.5){ // along the line of sight: out through the opening or an open end, or into the metal
  const a=x-s*cb*sa,h=y+s*sb,d=z+s*cb*ca;if(a<from||a>to)break;
  const r=radiusAt(line,a)+.4;if(shape.name==='round'?Math.hypot(h,d)<r:Math.abs(h)<r&&Math.abs(d)<shape.half(r))continue;
  if(h>0&&d>0)break;return null;
 }
 return x;
}
// The same view with a solid picture: null when the drawing shows no device that can stand in space.
export function solidView(view,camera=homeCamera,options={}){
 const scene=buildScene(view.svg,options);if(!scene)return null;
 const [W,H]=scene.size,label=(readAttributes(/<svg\b([^>]*)>/.exec(view.svg)[1])['aria-label']??'').replace(/"/g,'&quot;');let picture=drawScene(scene,camera,options);
 const inner=()=>`<defs>${picture.defs}</defs>${picture.body}`;
 return {...view,solid:true,
  svg:`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" data-solid-view="" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}"><title>${label}</title>${scene.style}<rect width="${W}" height="${H}" fill="#fcfdfc"/><g data-solid-picture="">${inner()}</g>${scene.section?'<circle id="fieldProbePoint" r="4" fill="#17212b" stroke="white" stroke-width="1.5" visibility="hidden" pointer-events="none"/>':''}</svg>`,
  probe:view.probe&&scene.device&&((X,Y)=>{
   const point=scene.beyond?.(picture.cam,X,Y);if(point)return view.probe(...point);
   const x=stationAt(picture.cam,scene,X,Y);return x===null?null:view.probe(x,scene.centre[1]);}),
  section:scene.section?(X,Y)=>scene.section(picture.cam,X,Y):null,
  get size(){return {scale:picture.cam.scale,at:picture.cam.at,form:formOf(scene)};},
  turn(next){picture=drawScene(scene,next,{...options,keep:null});return inner();}};
}
export function triad(cam,{size:[W,H]}){
 const l=20,axes=[['x',cam.turn(1,0,0),'#b3392c'],['y',cam.turn(0,1,0),'#2e7d3a'],['z',cam.turn(0,0,1),'#1f5fae']].sort((a,b)=>a[1][2]-b[1][2]);
 const o=[cam.near>0?30:W-44,H-Math.max(26,9-(l+8)*Math.min(...axes.map(([,v])=>v[1])))]; // seen from far above, the lowest name needs more room
 return `<g data-solid="axes" font-family="Segoe UI, Arial, sans-serif" font-size="11">${axes.map(([name,v,colour])=>{const p=[o[0]+l*v[0],o[1]-l*v[1]],q=[o[0]+(l+8)*v[0],o[1]-(l+8)*v[1]];return stroke(`M${xy(o)}L${xy(p)}`,colour,2,'stroke-linecap="round"')+`<text x="${n2(q[0])}" y="${n2(q[1]+4)}" text-anchor="middle" fill="${colour}">${name}</text>`;}).join('')}<circle cx="${n2(o[0])}" cy="${n2(o[1])}" r="2.2" fill="#35434f"/></g>`;
}
export function scene3D(svg,camera=homeCamera,options={}){const view=solidView({svg},camera,options);return view&&{svg:view.svg};}
