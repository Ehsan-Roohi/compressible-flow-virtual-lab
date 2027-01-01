import {regionLabelPosition,regionNumber} from './region-labels.js?v=20261120-region-numbers';
import {channelOrdinate} from './wave-channel.js';
import {trackingProfile} from './wave-tracker.js';
import {selectTrackingEvent} from './wave-tracker-tables.js?v=20261210-reflected-local-state';
import {flowArrow} from './flow-arrows.js';
import {cornerContourColor,cornerPalette} from './corner-graphics.js?v=20261231-measures';
import {evenly,throughStrips,streamlinesSVG} from './streamlines.js?v=20261231-streams';
export function trackingCoordinates(s){
 const g=s.geometry,end=g.end,start=-.12*end,xs=[0,end,...g.lower.points.map(p=>p.x),...g.upper.points.map(p=>p.x)].filter(x=>x<=end+1e-9),ys=xs.flatMap(x=>[channelOrdinate(g.lower,x),channelOrdinate(g.upper,x)]),lo=Math.min(...ys),hi=Math.max(...ys),height=Math.min(520,Math.max(300,110+560*(hi-lo)/(end-start))),centerY=(height-17)/2,scale=Math.min(560/(end-start),(height-110)/Math.max(hi-lo,.1*end));
 return {end,start,lo,hi,height,centerY,scale,X:x=>320+(x-(start+end)/2)*scale,Y:y=>centerY+((lo+hi)/2-y)*scale};
}
export function probeTracking(s,px,py){
 const c=trackingCoordinates(s);
 if(py>=c.height)return null;
 const x=(px-320)/c.scale+(c.start+c.end)/2,y=(c.centerY-py)/c.scale+(c.lo+c.hi)/2;
 if(x<0||x>s.tracking.endX)return null;
 const p=trackingProfile(s,x/s.geometry.end);if(!p||y<p.ys[0]||y>p.ys.at(-1))return null;
 const i=p.ys.findIndex((v,i)=>i>0&&y<=v);return {x,y,...p.states[Math.max(0,i-1)]};
}
const reflectionSchematicHeight=215;
function reflectionPoint(x,y){
 return `<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="#8e6d42" stroke-width="2"/>`;
}
function reflectionSchematic(s,event,wave,{txt,line,poly,fmt,offset}){
 const selection={tracking:s.tracking,s1:s.s1};
 selectTrackingEvent(selection,event.index);
 const nameOf=state=>Object.keys(selection.regions).find(name=>selection.regions[name].stateId===state.stateId);
 const left=36,right=385,top=58,bottom=155,side=wave.side;
 const wallY=side>0?bottom:top,oppositeY=side>0?top:bottom;
 const origin=[left,wallY],width=right-left,depth=bottom-top;
 // Resolve the shock ray in coordinates tangent and normal to the reflecting wall.
 const angle=wave.beta+side*(wave.before.theta-wave.after.theta);
 const dx=Math.cos(angle),dy=Math.sin(angle),hitsFarEdge=width*dy>=depth*dx;
 const front=hitsFarEdge?[left+depth*dx/dy,oppositeY]:[right,wallY-side*width*dy/dx];
 const upstream=[origin,[left,oppositeY],...(hitsFarEdge?[]:[[right,oppositeY]]),front];
 const downstream=[origin,front,...(hitsFarEdge?[[right,oppositeY]]:[]),[right,wallY]];
 const beforeTint='#e1ecf5',afterTint='#a2d8ca',ink='#263c4d';
 const zones=[[upstream,wave.before,beforeTint],[downstream,wave.after,afterTint]];
 const regionLabels=zones.map(([polygon,state,tint])=>{
  const place=regionLabelPosition([polygon]);
  return place&&!place.callout?regionNumber(place.point,nameOf(state).replace(/^Region /,''),tint):'';
 }).join('');
 const key=(y,name,state,tint)=>poly([[411,y-13],[429,y-13],[429,y+5],[411,y+5]],tint)
  +txt(439,y,name,ink,15)+txt(439,y+20,`M = ${fmt(state.M,6)}`,ink,14);
 const arrowOffset=Math.min(17,(width-56)*dy/(2*dx));
 return `<g transform="translate(0 ${offset})" data-local-reflection-schematic="${event.side}" role="img" aria-label="Local reflection schematic">
 <title>Local reflection schematic</title>
 <desc>The reflected shock separates the local states on either side. The computed channel field ends at the reflection.</desc>
 <rect x="18" y="6" width="604" height="198" rx="8" fill="#fcfdfc" stroke="#d8e4de"/>
 ${txt(36,33,'Local reflection schematic',ink,18)}
 ${zones.map(([polygon,,tint])=>poly(polygon,tint)).join('')}
 ${line(...origin,...front,'#000000',2)}
 ${line(...origin,right,wallY,ink,2)}
 ${reflectionPoint(...origin)}
 ${flowArrow(right-37,wallY-side*arrowOffset,27)}
 ${regionLabels}
 ${txt(right,side>0?173:51,'Reflecting wall',ink,13,'end')}
 ${line(411,61,429,61,'#000000',2)}${txt(439,66,'Reflected shock',ink,15)}
 ${key(91,`${nameOf(wave.before)} · upstream`,wave.before,beforeTint)}
 ${key(134,`${nameOf(wave.after)} · downstream`,wave.after,afterTint)}
 ${txt(36,195,'Colors show the states immediately across the reflected shock.',ink,14)}
 </g>`;
}
export function trackingDrawing(s,{txt,line,poly,fmt,range=null,quantity='mach',showOutgoingWaves=false,showLocalSchematic=true,streamlines}){
 const {X,Y,end,start,height}=trackingCoordinates(s),g=s.geometry,t=s.tracking,options=['mach','pressure','temperature','density','speed'],key=options.includes(quantity)?quantity:'mach',value=z=>key==='mach'?z.M:key==='temperature'?z.T:key==='density'?z.rho:key==='speed'?z.u:z.p/1000,label={mach:'Mach number',pressure:'Static pressure',temperature:'Static temperature',density:'Density',speed:'Flow speed'}[key],units={mach:'M',pressure:'kPa',temperature:'K',density:'kg/m³',speed:'m/s'}[key];
 let min=Infinity,max=-Infinity;for(const slab of t.slabs)for(const z of slab.states){const v=value(z);min=Math.min(min,v);max=Math.max(max,v);}if(!Number.isFinite(min))min=max=value(s.s1);
 if(range){min=range.min;max=range.max;}
 const color=v=>cornerContourColor(max-min<1e-10?.5:(v-min)/(max-min)),boundary=(wall,initial)=>[{x:start,y:initial},...wall.points.filter(p=>p.x<end-1e-9),{x:end,y:channelOrdinate(wall,end)}],lower=boundary(g.lower,0),upper=boundary(g.upper,g.height),V=p=>[X(p.x),Y(p.y)],point=(x,y)=>`${Number(X(x).toFixed(3))},${Number(Y(y).toFixed(3))}`;
 let inner=`<rect width="640" height="${height}" fill="#fcfdfc"/>`+txt(24,27,'SHOCK–EXPANSION','#263c4d',14);if(s.finalStreamMatch)inner+=txt(616,27,`Final-stream φ = ${fmt(s.finalStreamMatch.slipAngle,6)}°`,'#263c4d',14,'end');
 inner+=poly([...lower.map(V),[X(end),height-54],[X(start),height-54]],'#edf0f2')+poly([...upper.map(V),[X(end),43],[X(start),43]],'#edf0f2');
 inner+='<defs><clipPath id="tracking-domain">'+poly([...lower.map(V),...upper.slice().reverse().map(V)],'#fff')+'</clipPath></defs><g clip-path="url(#tracking-domain)">';
 const densityCells=[];
 if(key==='density')densityCells.push({points:[[X(start),Y(0)],[X(0),Y(0)],[X(0),Y(g.height)],[X(start),Y(g.height)]],rho:s.s1.rho});
 inner+=poly([[X(start),Y(0)],[X(0),Y(0)],[X(0),Y(g.height)],[X(start),Y(g.height)]],color(value(s.s1)));
 const event=t.events.find(e=>e.index===s.selectedTrackingEvent);
 const referenceRegions=event?s.regions:t.events.find(e=>e.bookRegions)?.bookRegions??s.regions;
 const labels=new Map(Object.entries(referenceRegions??{}).flatMap(([name,state])=>{
  const id=/^(?:Region )?([0-9]+[′]?)$/.exec(name)?.[1];
  return id&&state?.stateId!=null?[[state.stateId,{id,state,cells:[]}]]:[];
 }));
 const upstream=labels.get(s.s1.stateId);
 if(upstream)upstream.cells.push([[X(start),Y(0)],[X(0),Y(0)],[X(0),Y(g.height)],[X(start),Y(g.height)]]);
 const paths=new Map();for(const slab of t.slabs)for(let i=0;i<slab.states.length;i++){
  const bucket=Math.round((max-min<1e-10?.5:(value(slab.states[i])-min)/(max-min))*255),d=`M${point(slab.left,slab.bottoms[i])}L${point(slab.right,slab.tops[i])}L${point(slab.right,slab.tops[i+1])}L${point(slab.left,slab.bottoms[i+1])}Z`;
  const region=labels.get(slab.states[i].stateId);
  if(key==='density'||region){
   const polygon=[[X(slab.left),Y(slab.bottoms[i])],[X(slab.right),Y(slab.tops[i])],[X(slab.right),Y(slab.tops[i+1])],[X(slab.left),Y(slab.bottoms[i+1])]];
   if(key==='density')densityCells.push({points:polygon,rho:slab.states[i].rho});
   if(region)region.cells.push(polygon);
  }
  paths.set(bucket,(paths.get(bucket)??'')+d);
 }
 for(const [bucket,d]of paths)inner+=`<path d="${d}" fill="${cornerContourColor(bucket/255)}" shape-rendering="crispEdges"/>`;
 const interaction=t.events.find(e=>e.type==='Wave interaction'),lineEnd=interaction?.x??end;
 const outgoingInteraction=showOutgoingWaves?interaction:null;
 for(const kind of ['Expansion front','Slip line','Oblique shock']){
  const segments=[];
  for(const f of t.traces){
   if(f.kind!==kind)continue;
   const outgoing=outgoingInteraction&&Math.abs(f.origin.x-outgoingInteraction.x)<1e-9&&Math.abs(f.origin.y-outgoingInteraction.y)<1e-9;
   if(!outgoing&&f.origin.x>=lineEnd-1e-9)continue;
   const stop=Math.min(f.end.x,outgoing?end:lineEnd);
   if(stop<=f.origin.x)continue;
   const fraction=(stop-f.origin.x)/(f.end.x-f.origin.x),y=f.origin.y+fraction*(f.end.y-f.origin.y);
   segments.push(`M${point(f.origin.x,f.origin.y)}L${point(stop,y)}`);
  }
  const d=segments.join('');
  if(d)inner+=`<path d="${d}" fill="none" stroke="${kind==='Oblique shock'?'#000000':kind==='Slip line'?'#273746':'#35638d'}" stroke-width="${kind==='Oblique shock'?1.35:kind==='Slip line'?.8:.45}" ${kind==='Slip line'?'stroke-dasharray="4 3"':''} stroke-opacity="${kind==='Expansion front'?.48:1}"/>`;
 }
 const lines=streamlines===undefined?null:throughStrips([{left:start,right:0,bottoms:[0,g.height],tops:[0,g.height],states:[{theta:0}]},...t.slabs],evenly(0,g.height,Math.max(4,Math.min(9,Math.round((Y(0)-Y(g.height))/21)))).map(y=>[start,y])).map(path=>path.map(([x,y])=>[X(x),Y(y)]));
 if(lines&&streamlines)inner+=streamlinesSVG(lines);
 else for(const fraction of [.15,.45,.75,.97]){const p=trackingProfile(s,fraction*t.endX/end);if(!p)continue;for(const eta of [.2,.5,.8]){
  const y=p.ys[0]+eta*(p.ys.at(-1)-p.ys[0]),z=p.states[Math.max(0,p.ys.findIndex((v,i)=>i>0&&y<=v)-1)],a=z.theta,dx=Math.cos(a),dy=-Math.sin(a),cx=X(p.x),cy=Y(y),c='#172f45';
  inner+=`<g data-flow-angle="${a*180/Math.PI}">`+line(cx-9*dx,cy-9*dy,cx+9*dx,cy+9*dy,c,1)+poly([[cx+9*dx,cy+9*dy],[cx+4*dx-2*dy,cy+4*dy+2*dx],[cx+4*dx+2*dy,cy+4*dy-2*dx]],c)+'</g>';
 }}
 for(const {id,state,cells}of labels.values()){
  // Limit the placement search in finely subdivided fields.
  const area=([a,b,c,d])=>Math.abs((b[0]-a[0])*(Math.abs(a[1]-d[1])+Math.abs(b[1]-c[1])));
  const position=regionLabelPosition(cells.sort((a,b)=>area(b)-area(a)).slice(0,12));
  if(position)inner+=regionNumber(position.point,id,color(value(state)));
 }
 if(t.endX<end-1e-8)inner+=`<rect x="${X(t.endX)}" y="40" width="${Math.max(0,X(end)-X(t.endX))}" height="${height-90}" fill="#fff" opacity=".88"/>`;
 inner+='</g>';
 for(const wall of [lower,upper])for(let i=0;i<wall.length-1;i++)inner+=line(...V(wall[i]),...V(wall[i+1]),'#111',1.6);
 if(s.limitX!==null)inner+=line(X(t.endX),43,X(t.endX),height-54,'#8e6d42',1,'4 4');
 const shownLength=s.normalizedCoordinates?`Shown length / inlet height: ${fmt(t.endX,5)}`:`Solved distance from inlet: ${fmt(t.endX,5)} m`;
 inner+=txt(24,height-31,shownLength,'#53616b',12);
 if(!s.normalizedCoordinates)inner+=txt(616,height-31,`Channel length: ${fmt(end,5)} m`,'#53616b',12,'end');
 inner+=txt(24,height-8,t.hasFanApproximation?'Direct relations + approximate fan interactions':'Direct shock relations · inspect events below','#53616b',12);
 const terminal=showLocalSchematic?t.events.at(-1):null;
 const reflected=terminal?.stopsTracking&&terminal.waves.find(w=>w.kind==='Oblique shock');
 if(reflected)inner+=reflectionPoint(X(terminal.x),Y(terminal.y))+reflectionSchematic(s,terminal,reflected,{txt,line,poly,fmt,offset:height});
 return {inner,densityCells,streamlines:lines?.length,height:height+(reflected?reflectionSchematicHeight:0),
  label:reflected?'Computed channel and local reflection schematic':'Attached shocks, expansion fronts and slip-line interactions',
  meta:'Computed event-driven field · region properties are listed in the table',
  field:{quantity:key,options,label,min,max,units,note:t.hasFanApproximation?'Direct relations + finite-fan approximation':'Direct shock–expansion states',palette:cornerPalette}};
}
