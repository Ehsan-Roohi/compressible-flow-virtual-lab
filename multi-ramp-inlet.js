import {formatFigure} from './display-precision.js?v=20261212-display-precision';
import {solveSupercriticalSpike, spikeInletMode, supercriticalSpikeDrawing} from './spike-inlet.js?v=20261231-measures';
import {solveInletReflections} from './multi-ramp-reflection.js?v=20261207-inlet-dimensional-inputs';
import {state,normalShock,obliqueShock,regularReflectedShock,expansion,shockLimit,rad,deg} from './physics.js';
import {requireValue} from './numerics.js';
import {clipPolygon} from './wave-interaction.js';
import {cornerContourColor,cornerPalette} from './corner-graphics.js?v=20261231-measures';
import {regionLabelPosition,regionNumber} from './region-labels.js?v=20261120-region-numbers';
import {evenly,throughAreas,streamlinesSVG} from './streamlines.js?v=20261231-streams';
export const multiRampMode='Ramjet inlet · multiple ramps';
export const inletGeometryModes=['Automatic','Manual'];
export const canSizeInletGeometry=x=>['Normal shock','Compression only'].includes(x.inletTerminal);
export const useAutomaticInletGeometry=x=>canSizeInletGeometry(x)&&x.inletGeometryMode===inletGeometryModes[0];
export const inletWallDimensions={
 upper:['inletUpperWallDistance','inletUpperWallLength','inletUpperWallStart','inletUpperShockPosition'],
 lower:['inletLowerWallDistance','inletLowerWallLength','inletLowerWallStart','inletLowerShockPosition'],
};

export const multiRampProblemPreset={wallShape:'Custom wall',customInteraction:multiRampMode,inletFlowSide:'Flow above wedge',inletLowerDefinition:'Mirror upper side',inletSolutionVersion:2,inletGeometryMode:inletGeometryModes[0],inletReference:1,inletHeightRatio:.3,inletCowlRatio:1,inletTerminal:'Normal shock',inletLowerSegments:[{angle:7,length:.5},{angle:15,length:.5}],inletUpperWallRatio:1,inletUpperStartRatio:0,M1:2.5,T1:216.65,p1:11.6,inletPressureType:'Static pressure',temperatureInput:'Static temperature',bookExample:'6–P1b'};
export const multiRampPreset={...multiRampProblemPreset,inletTerminal:'Wall reflections',inletReference:2,inletHeightRatio:.5,M1:2,inletLowerSegments:[{angle:8,length:1}],p1:101.325,T1:300,bookExample:'6–9'};
export function inletDimensionsInMeters(x){
 if(x.inletUpperWallLength!==undefined||x.inletLowerWallLength!==undefined)return x;
 const {inletReference,inletHeightRatio,inletUpperWallRatio,inletUpperStartRatio,inletCowlRatio,
  inletLowerHeightRatio,inletLowerWallLengthRatio,inletLowerStartRatio,inletLowerCowlRatio,...meters}=x;
 const scale=(value,length)=>Number.isFinite(value)&&Number.isFinite(length)?value*length:NaN;
 const reference=Number.isFinite(inletReference)&&inletReference>0?inletReference:NaN;
 const scales=[
  ['inletLowerSegments',inletWallDimensions.upper,inletHeightRatio,inletUpperWallRatio,inletUpperStartRatio,inletCowlRatio],
  ['inletBottomSegments',inletWallDimensions.lower,inletLowerHeightRatio,inletLowerWallLengthRatio,inletLowerStartRatio,inletLowerCowlRatio],
 ];
 for(const [key,[wallDistance,wallLength,wallStart,shockPosition],height,length=1,start=0,shock=1] of scales){
  const segments=Array.isArray(x[key])?x[key].map(segment=>({...segment,length:scale(segment.length,reference)})):x[key];
  const wedgeLength=Array.isArray(segments)?segments.reduce((sum,segment)=>sum+segment.length,0):NaN;
  Object.assign(meters,{[key]:segments,[wallDistance]:scale(height,reference),[wallLength]:scale(length,wedgeLength),
   [wallStart]:scale(start,wedgeLength),[shockPosition]:scale(shock,reference)});
 }
 return meters;
}

function inletPanels(segments){
 requireValue(Array.isArray(segments)&&segments.length>0&&segments.length<=8,'Use 1–8 segments per inlet wall.');
 let a=[0,0];
 return segments.map(s=>{
  requireValue(Number.isFinite(s.angle)&&Math.abs(s.angle)<75&&Number.isFinite(s.length)&&s.length>0,'Each ramp requires a positive length and |θ| < 75°.');
  const theta=rad(s.angle),b=[a[0]+s.length*Math.cos(theta),a[1]+s.length*Math.sin(theta)],p={a,b,theta};
  a=b;return p;
 });
}
function inletGeometry(H,cowl,lower,wedgeLength,upperStart,upperEnd){
 const tip=lower.at(-1).b,upperWall={a:[upperStart,H],b:[upperEnd,H]};
 const end=Math.max(upperEnd,tip[0]+.15*wedgeLength);
 const ymax=H+.22*wedgeLength,start=-.18*wedgeLength;
 const domain=[[start,0],[0,0],...lower.map(p=>p.b),[end,tip[1]],[end,H],[upperStart,H],[upperStart,ymax],[start,ymax]];
 return {H,cowl:cowl??end,lower,upper:[{...upperWall,theta:0}],upperWall,wedgeLength,tip,start,end,ymax,domain,shockFoot:null};
}

function manualInletGeometry(x,lower,wedgeLength,terminal){
 const H=x.inletUpperWallDistance,cowl=terminal?x.inletUpperShockPosition:undefined;
 const length=x.inletUpperWallLength,start=x.inletUpperWallStart;
 requireValue(Number.isFinite(H)&&H>0,'Enter a positive wall distance from the wedge tip.');
 requireValue(Number.isFinite(length)&&length>0&&Number.isFinite(start)&&start>=0,'Enter a positive wall length and a nonnegative wall start position.');
 if(terminal){
  requireValue(Number.isFinite(cowl)&&cowl>=lower.at(-1).b[0]-1e-9,'Place the terminal shock at or beyond the wedge end. Increase its axial position or shorten the ramps.');
  requireValue(H>Math.max(0,...lower.map(p=>p.b[1])),'The horizontal upper wall intersects the wedge. Increase the wall distance.');
 }
 return inletGeometry(H,cowl,lower,wedgeLength,start,start+length);
}

function automaticInletGeometry(lower,wedgeLength,waves,theta,terminal){
 const tip=lower.at(-1).b,margin=.1*wedgeLength;
 const H=Math.max(0,...lower.map(p=>p.b[1]))+margin;
 if(!terminal)return inletGeometry(H,undefined,lower,wedgeLength,0,tip[0]+.35*wedgeLength);
 const footOffset=(H-tip[1])*Math.tan(theta);
 let station=tip[0]+Math.max(0,-footOffset);
 for(const wave of waves){
  if(!wave.rays.length)continue;
  const slope=Math.tan(wave.rays.at(-1)),[x,y]=wave.origin;
  requireValue(slope>0,'A ramp wave does not reach the upper wall. A uniform terminal-shock section cannot be placed in this geometry.');
  station=Math.max(station,x+(H-y)/slope,x+(tip[1]-y)/slope-footOffset);
 }
 const cowl=station+margin;
 requireValue(Number.isFinite(cowl),'The automatic terminal shock position could not be resolved.');
 return inletGeometry(H,cowl,lower,wedgeLength,0,cowl+Math.max(0,footOffset)+.35*wedgeLength);
}

export function solveMultiRamp(x){
 if(x.inletTerminal===spikeInletMode)return solveSupercriticalSpike(x);
 const automatic=useAutomaticInletGeometry(x);
 if(!automatic)x=inletDimensionsInMeters(x);
 if(x.inletFlowSide&&x.inletFlowSide!=='Flow above wedge')return solveInletSides(x);
 const terminal=x.inletTerminal==='Normal shock',reflect=x.inletTerminal==='Wall reflections'||!x.inletTerminal,g=x.gamma??1.4,R=x.R??287;
 requireValue([x.M1,x.T1,x.p1].every(Number.isFinite)&&x.M1>1&&x.T1>0&&x.p1>0,'Require positive inlet pressure and temperature, and M > 1.');
 const segments=automatic&&Array.isArray(x.inletLowerSegments)
  ?x.inletLowerSegments.map(({angle},_,all)=>({angle,length:1/all.length}))
  :x.inletLowerSegments;
 const lower=inletPanels(segments),wedgeLength=segments.reduce((sum,p)=>sum+p.length,0);
 const manual=automatic?null:manualInletGeometry(x,lower,wedgeLength,terminal);
 if(reflect)return solveInletReflections({...x,gamma:g,R},manual);
 const s1={...state(x.M1,x.T1,x.p1*1000,g,R),theta:0},regions={1:s1},waves=[];let before=s1;
 for(const [i,p] of lower.entries()){
  requireValue(before.M>1,'A ramp has a sonic/subsonic upstream state; supersonic wall marching cannot continue.');
  const turn=p.theta-before.theta,a=Math.abs(turn),kind=a<1e-10?'No wave':turn>0?'Oblique shock':'Expansion fan',n=kind==='No wave'?{M2:before.M,p:1,T:1}:kind==='Oblique shock'?obliqueShock(before.M,a,g):expansion(before.M,a,g),after={...state(n.M2,before.T*n.T,before.p*n.p,g,R),theta:p.theta};
  const rays=kind==='No wave'?[]:kind==='Oblique shock'?[before.theta+n.beta]:[before.theta+Math.asin(1/before.M),after.theta+Math.asin(1/after.M)];
  requireValue(rays.every(t=>Math.cos(t)>1e-8),'An emitted wave points upstream; this inlet model cannot march it.');
  waves.push({id:i+2,origin:p.a,before,after,kind,beta:n.beta,rays,turn});regions[i+2]=after;before=after;
 }
 const pre=before,terminalRegion=lower.length+2;
 requireValue(!terminal||pre.M>1,'The terminal normal shock needs a supersonic incoming stream.');
 const geometry=manual??automaticInletGeometry(lower,wedgeLength,waves,pre.theta,terminal);
 const {cowl,H,tip,end}=geometry;
 const n=terminal?normalShock(pre.M,g):null,final=terminal?{...state(n.M2,pre.T*n.T,pre.p*n.p,g,R),theta:pre.theta}:pre;
 if(terminal)regions[terminalRegion]=final;
 // A normal shock is perpendicular to the final local stream. Its upper endpoint is the cowl lip.
 const m=Math.tan(pre.theta),shockFoot=[cowl+(H-tip[1])*m,tip[1]];
 if(terminal)requireValue(cowl<end&&shockFoot[0]<end&&H>tip[1],'No open inlet section remains at the terminal shock.');
 if(terminal)for(const w of waves)if(w.kind==='Oblique shock')for(const a of [[cowl,H],shockFoot])requireValue(a[1]<=w.origin[1]+Math.tan(w.rays[0])*(a[0]-w.origin[0])+1e-8,'The cowl entry is above an upstream shock: it does not receive the final ramp state uniformly. Lower the cowl height or move the cowl downstream.');
 let overlap=false;
 for(let i=0;i<waves.length;i++)for(let j=i+1;j<waves.length;j++)for(const ai of waves[i].rays)for(const aj of waves[j].rays){const a=waves[i],b=waves[j],mi=Math.tan(ai),mj=Math.tan(aj);if(Math.abs(mi-mj)>1e-12){const xx=(b.origin[1]-a.origin[1]+mi*a.origin[0]-mj*b.origin[0])/(mi-mj);if(xx>Math.max(a.origin[0],b.origin[0])+1e-8&&xx<cowl)overlap=true;}}

 return {multiRamp:true,automaticGeometry:automatic,regions,s1,waves,pre,final,normal:n,terminalRegion:terminal?terminalRegion:null,gamma:g,R,geometry:{...geometry,shockFoot},overlap,checks:{stagnationTemperature:Math.abs(final.T0/s1.T0-1)}};
}
export function multiRampPlot(r){
 if(r.inletSides){const charts=Object.entries(r.sides).map(([name,p])=>({name,p,chart:multiRampPlot(p.canonical)}));return {...charts[0].chart,series:charts.flatMap(({name,p,chart})=>chart.series.map(s=>({...s,name:name+' · '+s.name,points:s.points.map(([a,b])=>[p.sign*a,b])}))),markers:charts.flatMap(({p,chart})=>chart.markers.map(m=>({...m,name:p.prefix+m.name,x:p.sign*m.x})))};}
 const series=[],markers=[{name:'1',x:0,y:1}];
 for(const w of r.waves){if(w.kind==='No wave'){markers.push({name:String(w.id),x:deg(w.after.theta),y:w.after.p/r.s1.p});continue;}const sign=Math.sign(w.turn),max=w.kind==='Oblique shock'?shockLimit(w.before.M,r.gamma).theta:Math.abs(w.turn),points=Array.from({length:81},(_,i)=>{const a=max*i/80,n=w.kind==='Oblique shock'?obliqueShock(w.before.M,a,r.gamma):expansion(w.before.M,a,r.gamma);return [deg(w.before.theta+sign*a),w.before.p*n.p/r.s1.p];});series.push({name:`${w.id-1} → ${w.id} · ${w.kind}`,points});markers.push({name:String(w.id),x:deg(w.after.theta),y:w.after.p/r.s1.p});}
 if(r.spikeInlet)markers.push({name:'3',x:deg(r.pre.theta),y:r.pre.p/r.s1.p});
 if(r.normal)markers.push({name:String(r.terminalRegion),x:deg(r.final.theta),y:r.final.p/r.s1.p});
 series.push({name:'Selected region states',points:Object.values(r.regions).map(s=>[deg(s.theta),s.p/r.s1.p])});
 return {title:'Pressure–deflection diagram',xlabel:'Flow direction θ to horizontal (°)',ylabel:'p/p₁',zeroBaseline:false,series,markers};
}
// Fit only the accepted flow domain. Independent display axes keep very long or
// tall geometries readable; numerical angles and dimensional lengths are unchanged.
export function inletDisplayGeometry(r){
 const g=r.geometry,end=r.wallReflections?Math.min(g.upperWall.b[0],r.reflectionField.end):g.end,start=-.10*Math.max(end,.01*g.wedgeLength),lower=[];
 for(const p of g.lower){if(p.a[0]>=end)break;const stop=Math.min(end,p.b[0]),b=[stop,p.a[1]+Math.tan(p.theta)*(stop-p.a[0])];lower.push({...p,b});}
 const tip=lower.at(-1)?.b??[0,0],base=Math.min(0,...lower.flatMap(p=>[p.a[1],p.b[1]])),pad=.025*Math.max(g.H-base,.05*g.wedgeLength),domain=[[start,0],[0,0],...lower.map(p=>p.b),[end,tip[1]],[end,g.H],[start,g.H]];
 return {...g,start,end,lower,tip,base,pad,domain,lo:Math.min(base,tip[1]),hi:g.H+pad};
}
function inletFrame(parts){
 const left=Math.min(...parts.map(p=>p.display.start)),right=Math.max(...parts.map(p=>p.display.end)),low=Math.min(0,...parts.map(p=>p.sign<0?-p.display.hi:p.display.lo)),high=Math.max(0,...parts.map(p=>p.sign<0?-p.display.lo:p.display.hi));
 const scaleX=730/Math.max(right-left,1e-9),height=Math.max(280,Math.min(620,80+(high-low)*scaleX)),scaleY=(height-80)/Math.max(high-low,1e-9);
 return {scaleX,scaleY,ox:35-left*scaleX,oy:40+high*scaleY,height,fitted:Math.abs(scaleX/scaleY-1)>.02};
}
const streamlineEnds='Streamlines end at the terminal shock and where the wave reflected by the opposite wall would arrive.';
function inletDisplayNote(r,fitted){
 const scale=fitted?'Display axes fitted independently; labelled angles are physical values.':'';
 const shock=r.normal?'Terminal shock is shown vertical in the schematic.':'';
 return [scale,shock].filter(Boolean).join(' ')||'Geometry shown to scale.';
}
function inletUncomputedBackdrop(frame,id){
 return `<defs><pattern id="${id}inletUncomputed" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#eef1f2"/><path d="M-3,3L3,-3M0,12L12,0M9,15L15,9" stroke="#d3dadd" stroke-width=".7"/></pattern></defs><rect data-uncomputed-background="true" x="35" y="40" width="730" height="${frame.height-80}" fill="url(#${id}inletUncomputed)"/>`;
}
// The estimate without wall reflections leaves out the wave that the upper wall sends back, from where the first wave of the
// ramps meets it, or from its lip when the gas does not arrive there along the wall. Behind that wave the state is not known.
function behindWall(r,g){
 const mach=z=>z.theta-Math.asin(1/z.M),shock=z=>z.theta-regularReflectedShock(z.M,z.theta,r.gamma).beta,back=z=>z.theta>0?shock(z):mach(z);
 let lip=r.s1,first=null;
 for(const w of r.waves){
  if(!w.rays.length)continue;
  const m=Math.tan(w.rays[0]),x=m>0?w.origin[0]+(g.H-w.origin[1])/m:Infinity;
  if(x<=g.upperWall.a[0])lip=w.after;else if(Number.isFinite(x)&&!(first?.x<=x))first={x,angle:()=>w.kind==='Expansion fan'?Math.min(mach(w.before),mach(w.after)):back(w.after)};
 }
 if(Math.abs(lip.theta)>1e-9)first={x:g.upperWall.a[0],angle:()=>back(lip)};
 if(!first||first.x>=g.end)return [];
 let angle=-Math.PI/2;try{angle=first.angle();}catch{} // without an attached reflection the whole height behind the wave is open
 const down=2*(g.hi-g.lo),foot=angle>-Math.PI/2+1e-3?first.x+down/Math.tan(-angle):first.x,far=Math.max(foot,g.end)+down;
 return [{poly:[[first.x,g.H+down],[first.x,g.H],[foot,g.H-down],[far,g.H-down],[far,g.H+down]],theta:null}];
}
export function multiRampDrawing(r,x,quantity='pressure',frame=null){
 if(r.spikeInlet)return supercriticalSpikeDrawing(r,quantity,x.showStreamlines);
 if(r.inletSides)return inletSidesDrawing(r,x,quantity);
 const q={pressure:['Static pressure','kPa',s=>s.p/1000],mach:['Mach number','M',s=>s.M],temperature:['Static temperature','K',s=>s.T],density:['Density','kg/m³',s=>s.rho],speed:['Flow speed','m/s',s=>s.u]},key=q[quantity]?quantity:'pressure',[label,units,read]=q[key],vals=Object.values(r.regions).map(read),min=frame?.min??Math.min(...vals),max=frame?.max??Math.max(...vals),g=inletDisplayGeometry(r),f=frame??inletFrame([{display:g,sign:1}]),V=p=>[f.ox+p[0]*f.scaleX,f.oy+(f.mirror?1:-1)*p[1]*f.scaleY],color=s=>cornerContourColor((read(s)-min)/(max-min||1));
 const path=p=>p.length<3?'':`M${p.map(V).map(p=>p.map(v=>+v.toFixed(6)).join(',')).join('L')}Z`,poly=(p,fill)=>`<path d="${path(p)}" fill="${fill}"/>`,line=(a,b,c='#101820',width=2)=>`<path d="M${V(a).join(',')} L${V(b).join(',')}" fill="none" stroke="${c}" stroke-width="${width}"/>`,text=(p,t)=>`<text x="${V(p)[0]}" y="${V(p)[1]}" fill="white" font-size="18" font-weight="600" text-anchor="middle">${t}</text>`;
 const half=(p,w,a)=>p[1]-w.origin[1]-Math.tan(a)*(p[0]-w.origin[0]);
 const densityCells=[],mask=g.domain.map(V);
 const record=(points,z)=>{if(key==='density')densityCells.push({points:points.map(V),rho:z.rho,mask});};
 const areas=[],paint=(points,z)=>{areas.push({poly:points,theta:z.theta});record(points,z);return poly(points,color(z));};
 let content='',cells=[{poly:g.domain,state:r.s1,region:1}];
 if(r.wallReflections){
  cells=[{poly:[[g.start,0],[0,0],[0,g.H],[g.start,g.H]],state:r.s1,region:'1'},...r.reflectionField.cells];
  // Batch adjacent cells in one path per colour, avoiding hairline background seams.
  const paths=new Map();for(const c of cells){areas.push({poly:c.poly,theta:c.state.theta});record(c.poly,c.state);const fill=color(c.state);paths.set(fill,(paths.get(fill)??'')+path(c.poly));}
  for(const [fill,d] of paths)content+=`<path d="${d}" fill="${fill}" shape-rendering="crispEdges"/>`;
 }else{
  content=paint(g.domain,r.s1);
  for(const w of r.waves){if(!w.rays.length)continue;const a=w.rays.at(-1);cells=cells.map(c=>({...c,poly:clipPolygon(c.poly,p=>half(p,w,a))}));const p=clipPolygon(g.domain,p=>-half(p,w,a));cells.push({poly:p,state:w.after,region:w.id});
   content+=paint(p,w.after);
   if(w.kind==='Expansion fan'){
    const N=100;for(let i=0;i<N;i++){const d=Math.abs(w.turn)*(i+.5)/N,n=expansion(w.before.M,d,r.gamma),s={...state(n.M2,w.before.T*n.T,w.before.p*n.p,r.gamma,r.R),theta:w.before.theta-d},a1=w.before.theta-Math.abs(w.turn)*i/N+Math.asin(1/(i?expansion(w.before.M,Math.abs(w.turn)*i/N,r.gamma).M2:w.before.M)),a2=w.before.theta-Math.abs(w.turn)*(i+1)/N+Math.asin(1/expansion(w.before.M,Math.abs(w.turn)*(i+1)/N,r.gamma).M2);content+=`<g data-expansion-band="${i}">`+paint(clipPolygon(clipPolygon(g.domain,p=>-half(p,w,a1)),p=>half(p,w,a2)),s)+'</g>';}
   }
  }
  if(r.normal){
   // Use a single axial station for the terminal shock and its contour jump in the schematic.
   for(const c of cells)c.poly=clipPolygon(c.poly,p=>g.cowl-p[0]);
   const p=clipPolygon(g.domain,p=>p[0]-g.cowl);
   cells.push({poly:p,state:r.final,region:r.terminalRegion});
   content+='<g data-terminal-shock-downstream="true">'+paint(p,r.final)+'</g>';
  }
 }
 if(r.wallReflections)for(const w of r.reflectionField.traces)content+=line([w.origin.x,w.origin.y],[w.end.x,w.end.y],w.kind==='Oblique shock'?'black':'#8dc6dd',w.kind==='Oblique shock'?2:.45);
 if(!r.wallReflections){
  const limit=r.normal?g.cowl:g.end;
  for(const w of r.waves)for(const a of w.rays)content+=line(w.origin,[limit,w.origin[1]+Math.tan(a)*(limit-w.origin[0])],w.kind==='Oblique shock'?'black':'#a5d4e8',w.kind==='Oblique shock'?2:.65);
 }
 if(r.normal)content+='<g data-terminal-normal-shock="true">'+line([g.cowl,g.H],[g.cowl,g.tip[1]],'black',3)+'</g>';
 // Streamlines start at equal heights across the inlet and end at a terminal shock: the passage behind it is not calculated.
 const known=r.normal?[{poly:[[g.cowl,g.lo-g.hi],[2*g.end,g.lo-g.hi],[2*g.end,2*g.hi],[g.cowl,2*g.hi]],theta:null}]:[],tall=Math.abs(V([0,g.H])[1]-V([0,0])[1]);
 const lines=x.showStreamlines===undefined?null:throughAreas([...areas,...known,...r.wallReflections?[]:behindWall(r,g)],evenly(0,g.H,Math.max(4,Math.min(9,Math.round(tall/21)))).map(y=>[g.start,y])).map(path=>path.map(V));
 if(lines&&x.showStreamlines)content+=streamlinesSVG(lines);
 // Number and wave labels stay inside the clipped, computed field.
 for(const w of r.waves)if(w.beta&&w.origin[0]<g.end){const xx=Math.min(g.end-.04*(g.end-g.start),w.origin[0]+.20*g.wedgeLength),yy=w.origin[1]+Math.tan(w.rays[0])*(xx-w.origin[0]);if(xx>w.origin[0])content+=text([xx,Math.min(g.H-.04*(g.hi-g.lo),yy+.03*(g.hi-g.lo))],`β = ${formatFigure(deg(w.beta))}°`);}
 // Label a bounded number of substantial regions. Searching the union of every
 // tiny fan cell was quadratic and could freeze the picture after a valid solve.
 const labels=new Map();for(const c of cells){const polygon=clipPolygon(clipPolygon(c.poly,p=>p[0]-g.start),p=>g.end-p[0]).map(V);if(polygon.length<3)continue;const area=Math.abs(polygon.reduce((sum,p,i)=>{const n=polygon[(i+1)%polygon.length];return sum+p[0]*n[1]-n[0]*p[1];},0))/2,previous=labels.get(String(c.region));if(!previous||area>previous.area)labels.set(String(c.region),{polygon,area,state:c.state});}
 for(const [region,{polygon,state}] of [...labels].sort((a,b)=>b[1].area-a[1].area).slice(0,24)){const label=regionLabelPosition([polygon]);if(label&&label.clearance>=8)content+=regionNumber(label.point,(f.prefix??'')+region,color(state));}

 let walls='';const wallEnd=Math.min(g.end,g.upperWall.b[0]);
 if(wallEnd>g.upperWall.a[0]){const a=g.upperWall.a,b=[wallEnd,g.H];walls+=`<g data-solid="${f.mirror?'lower-horizontal-wall':'upper-horizontal-wall'}">${poly([a,b,[b[0],g.H+g.pad],[a[0],g.H+g.pad]],'#a8adb3')}${line(a,b,'#56616a',3)}</g>`;}
 walls+=`<g data-solid="segmented-wedge">${poly([[0,0],...g.lower.map(p=>p.b),[g.tip[0],0]],'#d5b488')}`;
 for(const p of g.lower)walls+=line(p.a,p.b,'#4c5964',3);
 walls+=line(g.tip,[g.tip[0],0],'#4c5964',1)+'</g>';
 for(const [i,p] of g.lower.entries()){const q=[(p.a[0]+p.b[0])/2,(p.a[1]+p.b[1])/2+.045*(g.hi-g.lo)];walls+=text(q,`θ${i+1} = ${formatFigure((f.mirror?-1:1)*deg(p.theta))}°`);}
 const clip=f.prefix??'';
 const extent=r.automaticGeometry?'Illustrative geometry':`Computed field: x ≤ ${formatFigure(g.end)} m`;
 const fitNote=inletDisplayNote(r,f.fitted);
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" data-custom-wall="inlet" viewBox="0 0 800 ${f.height}" data-display-end="${g.end}" data-scale-x="${f.scaleX}" data-scale-y="${f.scaleY}" role="img" aria-label="Custom multi-ramp ramjet inlet">${frame?'':inletUncomputedBackdrop(f,clip)}<defs><clipPath id="${clip}multiInletGas">${poly(g.domain,'white')}</clipPath></defs><g clip-path="url(#${clip}multiInletGas)">${content}</g>${walls}${frame?'':`<text x="35" y="24" fill="#24313c" font-size="16">M₁ = ${formatFigure(x.M1)} · ${extent}</text><text x="35" y="${f.height-10}" fill="#24313c" font-size="14">${fitNote}</text>`}</svg>`;
 const note=[r.wallReflections?r.note:'Sequential compression estimate; wall interactions and diffuser evolution are not included.',lines&&x.showStreamlines&&!r.wallReflections?streamlineEnds:'',r.reflectionField?.partial?'The view ends at the last accepted station; no downstream state is invented.':'',fitNote].filter(Boolean).join(' ')+' Hatched areas are outside the computed flow (including an unmatched trailing-edge wake); they have no reported contour value.';
 return {svg,streamlines:lines?.length,densityCells,label:r.wallReflections?'Computed inlet wall-wave field':'Multi-ramp inlet · sequential wave states',meta:r.wallReflections?'Computed regular reflections and supported wave interactions':'Independent wall waves; schematic spatial field',field:{quantity:key,label,min,max,units,options:Object.keys(q),palette:cornerPalette,note},display:{...g,...f}};
}

export const inletFlowSides=['Flow above wedge','Flow below wedge','Both sides'];
export const inletLowerDefinitions=['Mirror upper side','Independent lower side'];
function inletSideInput(x){
 if(x.inletLowerDefinition!=='Independent lower side')return {...x,inletFlowSide:inletFlowSides[0]};
 requireValue(Array.isArray(x.inletBottomSegments)&&x.inletBottomSegments.length>0,'Enter at least one lower wedge segment. Lower-face angles are signed relative to horizontal.');
 const upperDimensions=Object.fromEntries(inletWallDimensions.upper.map((key,i)=>[key,x[inletWallDimensions.lower[i]]]));
 return {...x,...upperDimensions,inletFlowSide:inletFlowSides[0],inletLowerSegments:x.inletBottomSegments.map(p=>({...p,angle:-p.angle}))};
}
function physicalInletSide(r,sign,prefix){
 const states=new Map(),state=s=>{if(!states.has(s))states.set(s,{...s,theta:sign*s.theta});return states.get(s);};
 const id=n=>prefix+String(n);
 return {...r,note:sign<0?r.note?.replaceAll('upper-wall','lower-wall').replace('The lower boundary is open','The upper boundary is open'):r.note,regions:Object.fromEntries(Object.entries(r.regions).map(([n,s])=>[id(n),state(s)])),s1:state(r.s1),pre:state(r.pre),final:state(r.final),terminalRegion:r.terminalRegion?id(r.terminalRegion):null,
 waves:r.waves.map(w=>({...w,id:id(w.id),parentId:id(w.parentId??Number(w.id)-1),before:state(w.before),after:state(w.after),turn:sign*w.turn})),reflections:r.reflections?.map(e=>({...e,y:sign*e.y,region:id(e.region),before:state(e.before),after:state(e.after)}))};
}
function solveInletSides(x){
 requireValue(inletFlowSides.includes(x.inletFlowSide),'Choose flow above, below, or on both sides of the wedge.');
 const sides={};if(x.inletFlowSide==='Both sides'){const canonical=solveMultiRamp({...x,inletFlowSide:inletFlowSides[0]});sides.upper={canonical,physical:physicalInletSide(canonical,1,'U'),inputs:{...x,inletFlowSide:inletFlowSides[0]},sign:1,prefix:'U'};}
 const lowerInput=inletSideInput(x),canonical=solveMultiRamp(lowerInput);sides.lower={canonical,physical:physicalInletSide(canonical,-1,'L'),inputs:lowerInput,sign:-1,prefix:'L'};
 const parts=Object.values(sides),first=parts[0].physical;
 return {...first,inletSides:true,sides,regions:Object.assign({},...parts.map(p=>p.physical.regions)),waves:parts.flatMap(p=>p.physical.waves),checks:Object.assign({},...Object.entries(sides).flatMap(([name,p])=>Object.entries(p.physical.checks).map(([k,v])=>({[name+'-'+k]:v})))),note:parts.map(p=>`${p.prefix}: ${p.physical.note??'Sequential compression estimate.'}`).join(' ')+' The two side fields are independent; interaction of the streams behind the trailing edge is not matched.'};
}
function inletSidesDrawing(r,x,quantity){
 const parts=Object.values(r.sides).map(p=>({...p,display:inletDisplayGeometry(p.canonical)})),both=parts.length===2,frame=inletFrame(parts);
 const read={pressure:s=>s.p/1000,mach:s=>s.M,temperature:s=>s.T,density:s=>s.rho,speed:s=>s.u},key=read[quantity]?quantity:'pressure',values=Object.values(r.regions).map(read[key]),min=Math.min(...values),max=Math.max(...values);
 const views=parts.map(p=>multiRampDrawing(p.canonical,{...p.inputs,showStreamlines:x.showStreamlines},key,{...frame,mirror:p.sign<0,prefix:p.prefix,min,max}));
 const inner=views.map(v=>v.svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'' )).join(''),fitNote=inletDisplayNote(r,frame.fitted);
 return {...views[0],streamlines:views[0].streamlines===undefined?undefined:views.reduce((n,v)=>n+v.streamlines,0),densityCells:views.flatMap(v=>v.densityCells),svg:`<svg xmlns="http://www.w3.org/2000/svg" data-custom-wall="inlet" viewBox="0 0 800 ${frame.height}" data-scale-x="${frame.scaleX}" data-scale-y="${frame.scaleY}" role="img" aria-label="${both?'Both wedge sides':'Flow below wedge'} · multi-ramp ramjet inlet">${inletUncomputedBackdrop(frame,'shared')}${inner}<text x="35" y="24" fill="#24313c" font-size="17">${both?'Upper (U) and lower (L) flow':'Lower flow (L)'} · M₁ = ${formatFigure(x.M1)}${r.automaticGeometry?' · Illustrative geometry':''}</text><text x="35" y="${frame.height-10}" fill="#24313c" font-size="14">${fitNote}</text></svg>`,field:{...views[0].field,min,max,note:r.note+' '+(x.showStreamlines&&parts.some(p=>!p.canonical.wallReflections)?streamlineEnds+' ':'')+fitNote+' Each side ends at its last computed station; downstream fields are not extrapolated. Hatched areas, including the unmatched wake, are outside the computed flow and carry no contour value.'},display:frame};
}
