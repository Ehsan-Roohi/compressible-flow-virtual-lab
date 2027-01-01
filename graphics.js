import {coneStreamlinesSVG} from './cone-streamlines.js?v=20261229-clear-flow';
import {formatFigure as fmt,formatSvgLabels,formatNumericText} from './display-precision.js?v=20261212-display-precision';
import {schlierenOutline} from './schlieren.js?v=20261118-schlieren-outline';
import {finiteTubeDrawing,tubeSampleMark} from './finite-tube.js?v=20261212-display-precision';
import {contourColor as rasterColor,contourRamp as ramp,contourRasterURL} from './contour-raster.js?v=20261212-tube-field-probe';
import {nozzleMocDrawing,compareNozzleMocDrawing} from './nozzle-moc-graphics.js?v=20261231-streams';
import {valveClosureDrawing} from './valve-closure.js?v=20261128-wave-direction';
import {pistonShocksDrawing} from './piston-shocks.js?v=20261212-display-precision';
import {multiRampDrawing} from './multi-ramp-inlet.js?v=20261231-measures';
import {shockFanDrawing} from './shock-fan-example.js?v=20261231-measures';
import {wedgeWallDrawing} from './wedge-wall.js?v=20261231-measures';
import {ramjetInletDrawing} from './ramjet-inlet-graphics.js?v=20261231-measures';
import {fannoSystemDrawing} from './fanno-system-graphics.js?v=20261231-measures';
import {ductContourDrawing} from './duct-contours.js?v=20261231-measures';
import {uniformDiagramText,backPressureHTML,coefficientHTML} from './diagram-typography.js?v=20261212-darcy-subscript';
import {ductSystemSVG,rayleighBoundarySVG} from './duct-system-graphics.js?v=20261212-display-precision';
import {coneAnnotations} from './cone-annotations.js?v=20261119-cone-clean-diagram';
import {wedgeDrawing} from './wedge-graphics.js?v=20261231-streams';
import {trackingDrawing} from './wave-tracker-graphics.js?v=20261231-measures';
import {wallDrawing} from './wave-wall-graphics.js?v=20261231-measures';
import {airfoilDrawing} from './airfoil-graphics.js?v=20261231-streams';
import {evenly,throughAreas,throughDuct,throughField,framed,streamlinesSVG,rimmedLabels} from './streamlines.js?v=20261231-streams';
import {flowArrow,axialFlowArrow} from './flow-arrows.js';
import {coneGeometry} from './cone-probe.js?v=20261110-cone-conditions';
import {diagramFontFamily,diagramFontStyle} from './diagram-font.js?v=20261109-wedge-cone';
import {cornerDrawing,cornerPalette,cornerContourColor} from './corner-graphics.js?v=20261231-measures';
import {regionLabelPosition,calloutSlot} from './region-labels.js?v=20261109-wedge-cone';
import {readableSceneLabels} from './scene-labels.js?v=20261112-diagram-labels';
import {rad,deg,linspace,prandtlMeyer} from './physics.js?v=20261110-rayleigh-audit';
export const colors=['#167c70','#dc9b52','#779bb7','#9c84b4'];
export {formatResult as fmt} from './display-precision.js?v=20261212-display-precision';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const txt=(x,y,s,fill='#24313c',size=11,anchor='start')=>`<text x="${x}" y="${y}" fill="${fill}" font-size="${Math.max(12,size)}" text-anchor="${anchor}" font-family="${diagramFontFamily}">${esc(s)}</text>`;
const line=(x1,y1,x2,y2,color='#739889',width=1,dash='')=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${color}" stroke-width="${width}" ${dash?`stroke-dasharray="${dash}"`:''}/>`;
const poly=(pts,fill,stroke='none',width=1)=>`<polygon points="${pts.map(p=>p.join(',')).join(' ')}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const arrow=(x,y,l=50)=>line(x,y,x+l,y,'#6f9a88',1.4)+poly([[x+l,y],[x+l-6,y-3],[x+l-6,y+3]],'#6f9a88');
const directedArrow=(x,y,length,angle,color='#344e61')=>{
 const dx=Math.cos(angle),dy=-Math.sin(angle),ex=x+length*dx,ey=y+length*dy;
 return `<g data-flow-angle="${deg(angle)}">${line(x,y,ex,ey,color,1.8)}${poly([[ex,ey],[ex-7*dx-3*dy,ey-7*dy+3*dx],[ex-7*dx+3*dy,ey-7*dy-3*dx]],color)}</g>`;
};
const jetFanAngle=state=>state.theta-Math.asin(1/state.M);
function jetFieldValue(jet,read,dx,dy){
 const angle=Math.atan2(dy,dx);
 if(jet.status==='shock')return read(angle>=jet.tail?jet.outlet:jet.inlet);
 if(jet.status!=='expansion'||angle<=jet.head)return read(jet.inlet);
 if(angle>=jet.tail)return read(jet.outlet);
 const i=jet.samples.findIndex(state=>jetFanAngle(state)>angle);
 return i>0?(read(jet.samples[i-1])+read(jet.samples[i]))/2:read(jet.outlet);
}
// The direction of a jet above its axis; dx and dy lead from the lip to the point, dy away from the axis.
function jetDirection(jet,dx,dy){
 const angle=Math.atan2(dy,dx);
 if(dx<=0||jet.status==='matched'||angle<=(jet.status==='shock'?jet.tail:jet.head))return 0;
 if(jet.status==='shock'||angle>=jet.tail)return jet.theta;
 const i=Math.max(1,jet.samples.findIndex(z=>jetFanAngle(z)>angle)),[a,b]=[jet.samples[i-1],jet.samples[i]],f=(angle-jetFanAngle(a))/(jetFanAngle(b)-jetFanAngle(a));
 return a.theta+f*(b.theta-a.theta);
}
function jetFlowArrow({theta,tail},[x,y],side,width,top,bottom){
 const boundarySlope=Math.tan(theta),waveSlope=Math.tan(tail);
 const slope=side*(boundarySlope+waveSlope)/2;
 const verticalRoom=slope>0?bottom-y:y-top;
 const dx=.7*Math.min(width,verticalRoom/Math.abs(slope));
 const clearance=dx*(boundarySlope-waveSlope)*Math.min(Math.cos(theta),Math.cos(tail))/2;
 const length=Math.min(26,dx,1.6*clearance);
 return length>=12?flowArrow(x+dx,y+dx*slope,length,-side*theta):'';
}
const incidenceGlyph=(alpha,x=32,y=115,length=68,color='#344e61')=>{
 const arc=linspace(0,alpha,20).map(a=>[x+25*Math.cos(a),y-25*Math.sin(a)]);
 return `<g data-incidence="${deg(alpha)}">${line(x,y,x+length,y,color,1,'4 3')}${directedArrow(x,y,length,alpha,color)}<polyline points="${arc.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="1.2"/>${txt(x,y-28,`α = ${fmt(deg(alpha),4)}°`,'#17212b',14)}</g>`;
};
const rayEnd=(x,y,a)=>{const dx=Math.cos(a),dy=-Math.sin(a),hits=[];if(dx>1e-12)hits.push((635-x)/dx);if(dx< -1e-12)hits.push((5-x)/dx);if(dy>1e-12)hits.push((295-y)/dy);if(dy< -1e-12)hits.push((45-y)/dy);const t=Math.min(...hits.filter(t=>t>0));return [x+t*dx,y+t*dy];};
const dot=(x,y,i=0)=>`<circle class="flow-particle" cx="${x}" cy="${y}" r="2" fill="#427b63" style="animation-delay:${i*.25}s"/>`;
const clamp=x=>Math.min(1,Math.max(0,x));
const fieldColor=t=>contourColor(t);
const contourColor=t=>'#'+rasterColor(t).map(channel=>channel.toString(16).padStart(2,'0')).join('');
const fieldValues=(s,kind,key)=>{
 if(kind==='nozzle')return s.points.map(z=>key==='mach'?z.M:key==='temperature'?z.T/s.T0:key==='density'?z.rho/(s.p0/(s.R*s.T0)):z.p);
 return s.history.map(z=>key==='mach'?z.M:key==='temperature'?z.T:key==='density'?z.rho:key==='speed'?z.u:z.p);
};
const quantityLabel=(key,kind)=>({pressure:kind==='nozzle'?'Static pressure p/p₀':'Static pressure p/p∞',mach:'Mach number M',temperature:kind==='nozzle'?'Temperature T/T₀':'Temperature T/T∞',density:kind==='nozzle'?'Density ρ/ρ₀':'Density ρ/ρ∞'}[key]??'Static pressure');
const allQuantities=['pressure','mach','temperature','density'];
function regionalField(s,inputs,quantity){
 if(s.neuralField)return {key:quantity,options:[quantity],...s.neuralField};
 const full=['balance','state','normal','duct','oblique','expansion','nozzle','cone','collision'].includes(s.kind);
 const options=s.kind==='airfoil'?(s.models.includes('nonlinear')&&s.nonlinear.status==='ok'?['pressure','mach','temperature','density','speed','cp']:['cp']):s.kind==='wall'&&(s.moc?.rows.length||s.tracking)?[...allQuantities,'speed']:s.kind==='linear'?['cp']:full?(['oblique','expansion','collision'].includes(s.kind)?[...allQuantities,'speed']:allQuantities):['pressure'];
 if(['jet','nozzleJet'].includes(s.kind))options.push('density');
 const key=options.includes(quantity)?quantity:options[0],g=inputs.gamma??1.4;
 let values=[],units='',note='Analytical uniform regions';
 const pressureScale=s.kind==='collision'?1000:1;
 const read=z=>key==='mach'?z.M:key==='temperature'?z.T:key==='density'?z.rho:key==='speed'?z.u:z.p/pressureScale;
 if(['balance','state','normal','duct'].includes(s.kind)){
  const a=s.kind==='balance'?s.a:s.s1,b=s.kind==='balance'?s.b:s.kind==='state'?{M:0,p:a.p0,T:a.T0,rho:a.rho*(a.p0/a.p)*(a.T/a.T0)}:s.s2;
  values=[read(a),...(b?[read(b)]:[])];units=key==='mach'?'M':key==='temperature'?'K':key==='density'?'kg/m³':'Pa';
  if(s.kind==='balance')note='Endpoint states only · interior schematic';
  if(s.kind==='duct')note='Inlet / outlet states only · interior distribution not resolved';
 }else if(s.kind==='oblique'){
  values=key==='mach'?[s.M,s.M2]:key==='speed'?[1,(s.M2/s.M)*Math.sqrt(s.T)]:[1,key==='temperature'?s.T:key==='density'?s.rho:s.p];units=key==='mach'?'M':key==='temperature'?'T/T₁':key==='density'?'ρ/ρ₁':key==='speed'?'u/u₁':'p/p₁';
 }else if(s.kind==='expansion'){
  const at=m=>{const t=(1+(g-1)*s.M*s.M/2)/(1+(g-1)*m*m/2);return key==='mach'?m:key==='temperature'?t:key==='density'?t**(1/(g-1)):key==='speed'?(m/s.M)*Math.sqrt(t):t**(g/(g-1));};
  values=linspace(s.M,s.M2,45).map(at);units=key==='mach'?'M':key==='temperature'?'T/T₁':key==='density'?'ρ/ρ₁':key==='speed'?'u/u₁':'p/p₁';return {key,options,values,units,note:'Analytical centered expansion',at,read};
 }else if(s.kind==='linear'){values=[s.CpUF,s.CpUR,s.CpLF,s.CpLR];units='Cp';note='Surface pressure only · linearized theory';
 }else if(s.kind==='collision'){values=s.geometry.fields.map(c=>read(c.state));units=key==='mach'?'M':key==='temperature'?'K':key==='density'?'kg/m³':key==='speed'?'m/s':'kPa';note='Analytical states · sampled centered fans · equal geometric scale';
 }else if(s.kind==='tube'){values=[inputs.p1*1000,inputs.p4*1000,s.p];units='Pa';note='Analytical pressure · before wall reflection';
 }else if(['jet','nozzleJet'].includes(s.kind)){
  const jetRead=key==='density'?z=>z.rho:z=>(z.P??z.p)/1000;
  values=[s.inlet,s.outlet??s.inlet,...s.samples,...(s.nozzle?.points??[])].map(jetRead);
  return {key,options,values,label:key==='density'?'Density':'Static pressure',units:key==='density'?'kg/m³':'kPa',
   note:'Local analytical field · external solution limited to the first waves',read:jetRead};
 }
 return {key,options,values,units,note,read};
}
// Equal-position stops preserve the two one-sided states at a normal shock.
function nozzleDensityFill(top,bottom,points,shade){
 const stops=points.map(p=>`<stop offset="${p.x}" stop-color="${shade(p.rho)}"/>`).join('');
 return `<defs><linearGradient id="nozzleDensityFill" x2="100%" y2="0%">${stops}</linearGradient></defs>`
  +poly([...top,...bottom.slice().reverse()],'url(#nozzleDensityFill)');
}
// Differentiate the solved density samples in x/L before mapping to display tones.
function nozzleAxialSchlieren(top,bottom,points){
 const slopes=points.slice(1).map((right,i)=>{
  const left=points[i],dx=right.x-left.x;
  return dx>1e-12?(right.rho-left.rho)/dx:null;
 });
 const limit=Math.max(0,...slopes.map(s=>Math.abs(s??0)));
 const stops=points.map((p,i)=>{
  const adjacent=[slopes[i-1],slopes[i]].filter(Number.isFinite);
  const slope=adjacent.length?adjacent.reduce((a,b)=>a+b,0)/adjacent.length:0;
  const strength=limit>0?Math.sign(slope)*Math.sqrt(Math.abs(slope)/limit):0;
  const gray=Math.round(144-(strength>=0?118:88)*strength);
  return `<stop offset="${p.x}" stop-color="rgb(${gray},${gray},${gray})"/>`;
 }).join('');
 return `<defs><linearGradient id="nozzleAxialSchlieren" x2="100%" y2="0%">${stops}</linearGradient></defs>`
  +poly([...top,...bottom.slice().reverse()],'url(#nozzleAxialSchlieren)');
}
function renderSceneSVG(s,inputs,time=.001,quantity='pressure',showSchlieren=false){if((s.kind==='ductSystem'&&s.process==='rayleigh'||s.kind==='duct'&&s.process==='rayleigh'&&inputs.bookExample==='4–5')&&s.system?.stations[0]?.x!==-.2){const view=rayleighBoundarySVG(s,inputs);if(view)return view;}if(s.kind==='ductSystem')return ductSystemSVG(s);if(s.kind==='bodyCompare'){
 const states=[{kind:'wedge',wedge:s.wedge},s.cone?.status==='ok'?{kind:'cone',...s.cone}:null],views=states.map(z=>z?sceneSVG(z,inputs,time,quantity):null),fields=views.map(v=>v?.field).filter(Boolean),range={min:Math.min(...fields.map(f=>f.min)),max:Math.max(...fields.map(f=>f.max))};
 const cards=states.map((z,i)=>{const view=z?sceneSVG(z,{...inputs,bodyRange:range},time,quantity):null;let svg=view?.svg??`<svg viewBox="0 0 640 300">${txt(28,145,'Cone: no accepted attached field')}</svg>`;svg=svg.replace('<svg ','<svg width="640" height="300" ').replaceAll(/id="([^"]+)"/g,(_,id)=>`id="body${i}-${id}"`).replaceAll(/url\(#([^)]*)\)/g,(_,id)=>`url(#body${i}-${id})`);return `<g transform="translate(${i*640},30)">${txt(320,-9,i?'Cone · α = 0°':`Wedge · α = ${fmt(deg(s.wedge.alpha))}°`,undefined,16,'middle')}${svg}</g>`;}).join('');
 return {streamlines:views.reduce((n,v)=>n+(v?.streamlines??0),0),label:'Wedge and cone · matched Mach, gas and half-angle',meta:'Shared freestream ratios and color range · cone incidence is always zero',field:{...fields[0],...range,note:'Common range · each ratio references the same freestream'},svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 330" role="img" aria-label="Wedge and cone comparison">${diagramFontStyle}${cards}</svg>`};
 }
 if(s.kind==='wedge'){
 const view=wedgeDrawing(s,{txt,line,poly,fmt,quantity,color:cornerContourColor,range:inputs.bodyRange,arrow:directedArrow,inputs,incidence:(x,y,a,l)=>incidenceGlyph(a,x,y,l)});
 return {...view,field:{...view.field,palette:cornerPalette},svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300" role="img" aria-label="${view.label}">${diagramFontStyle}${readableSceneLabels(view.inner)}</svg>`};
 }
if(s.comparison){
 const c=s.comparison,valid=z=>z?.tracking?.slabs?.length||z?.moc?.rows?.length;
 let views=[c.se,c.moc].map(z=>valid(z)?sceneSVG({kind:'wall',...z},inputs,time,quantity):null);
 const fields=views.map(v=>v?.field).filter(Boolean),range=fields.length?{min:Math.min(...fields.map(f=>f.min)),max:Math.max(...fields.map(f=>f.max))}:null;
 views=[c.se,c.moc].map(z=>valid(z)?sceneSVG({kind:'wall',...z},{...inputs,comparisonRange:range},time,quantity):null);
 const cards=views.map((v,i)=>{const label=i?'Method of characteristics':'Shock–Expansion';let svg=v?.svg??`<svg viewBox="0 0 640 300">${txt(25,130,'No accepted downstream field')}</svg>`;svg=svg.replace('<svg ','<svg width="640" height="300" ').replaceAll(/id="([^"]+)"/g,(_,id)=>`id="compare${i}-${id}"`).replaceAll(/url\(#([^)]*)\)/g,(_,id)=>`url(#compare${i}-${id})`);return `<g transform="translate(${i*640},30)">${txt(320,-8,label,undefined,17,'middle')}${svg}</g>`;}).join('');
 const densityCells=views.flatMap((v,i)=>{
  const box=v?.svg.match(/\bviewBox="([^"]+)"/)?.[1].split(/\s+/).map(Number);
  if(!box)return [];
  const [x0,y0,w,h]=box,scale=Math.min(640/w,300/h);
  const translate=points=>points.map(([x,y])=>[i*640+(640-w*scale)/2+(x-x0)*scale,30+(300-h*scale)/2+(y-y0)*scale]);
  const masks=new Map();
  return (v?.densityCells??[]).map(c=>{
   if(c.mask&&!masks.has(c.mask))masks.set(c.mask,translate(c.mask));
   return {...c,points:translate(c.points),mask:masks.get(c.mask)};
  });
 });
 return {densityCells,streamlines:views.reduce((n,v)=>n+(v?.streamlines??0),0),label:'Shock–Expansion vs method of characteristics',meta:'Same geometry and color scale · quantitative comparison uses only the common accepted domain',field:fields.length?{...fields[0],...range,note:'Shared range across both accepted fields'}:null,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 330" role="img" aria-label="Two methods on the same geometry">${diagramFontStyle}${cards}</svg>`};
 }let inner='',label='Schematic geometry · analytical states',meta='Ideal gas · no CFD',field=null,nozzleAxial=null,densityCells=null,probe,streamlines;
 const f=regionalField(s,inputs,quantity);quantity=f.key;const vals=f.values.filter(Number.isFinite),lo=Math.min(...vals),hi=Math.max(...vals),shade=v=>(['oblique','expansion','collision'].includes(s.kind)?cornerContourColor:contourColor)(hi-lo<1e-14?.5:(v-lo)/(hi-lo));if(vals.length)field={quantity,options:f.options,label:f.label??(quantity==='cp'?'Surface pressure coefficient':quantity),units:f.units,min:lo,max:hi,note:f.note};
 const W=640;let H=300;
 if(s.kind==='balance'){
  const H=55,ratio=Math.sqrt(s.A2/s.A1),h1=H/Math.max(1,ratio),h2=h1*ratio;
  inner+=`<defs><pattern id="cvInterior" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 9 L9 0" stroke="#ccd3da" stroke-width=".8"/></pattern></defs>`;
  inner+=poly([[160,150-h1],[480,150-h2],[480,150+h2],[160,150+h1]],'url(#cvInterior)','#52616c',2);
  inner+=poly([[160,150-h1],[187,150-h1],[187,150+h1],[160,150+h1]],shade(f.values[0]))+poly([[453,150-h2],[480,150-h2],[480,150+h2],[453,150+h2]],shade(f.values[1]));
  inner+=`<rect x="140" y="72" width="360" height="157" rx="10" fill="none" stroke="#516376" stroke-width="1.3" stroke-dasharray="6 4"/>`;
  inner+=arrow(35,150,110)+arrow(495,150,110)+txt(37,125,`ṁ₁ ${fmt(s.m1,4)} kg/s`)+txt(488,125,`ṁ₂ ${fmt(s.m2,4)} kg/s`);
  inner+=txt(35,35,'INLET · 1','#24313c',13)+txt(440,35,'OUTLET · 2','#24313c',13)+txt(35,57,`M ${fmt(s.a.M,4)} · A ${fmt(s.A1*1e4,4)} cm²`)+txt(440,57,`M ${fmt(s.b.M,4)} · A ${fmt(s.A2*1e4,4)} cm²`);
  inner+=txt(320,144,'INTERIOR NOT RESOLVED','#40505d',12,'middle')+txt(320,169,s.entropyViolation?'ENTROPY DECREASE':s.balanced?'BALANCES CLOSE':'PROPOSED STATES · MISMATCH',s.balanced?'#216446':'#9c3d26',12,'middle');
  inner+=txt(320,92,`Q̇in = ${fmt(s.Q/1000,4)} kW · Ẇout = ${fmt(s.W/1000,4)} kW`,'#24313c',12,'middle');
  const fx=s.Fx>=0?1:-1;inner+=line(320-35*fx,245,320+35*fx,245,'#263e55',2)+poly([[320+35*fx,245],[320+28*fx,241],[320+28*fx,249]],'#263e55')+txt(320,270,`Fₓ = ${fmt(s.Fx,5)} N`,'#24313c',12,'middle');
  inner+=txt(35,198,`p ${fmt(s.a.p/1000,4)} kPa`)+txt(35,220,`T ${fmt(s.a.T,4)} K`)+txt(490,198,`p ${fmt(s.b.p/1000,4)} kPa`)+txt(490,220,`T ${fmt(s.b.T,4)} K`);
  label='Prescribed endpoint states · steady integral balances';meta='No spatial flow solution · positive flow to the right';
 }
 else if(s.kind==='state'){inner+=poly([[95,80],[360,80],[360,220],[95,220]],'#ddf4f1')+poly([[360,80],[590,80],[590,220],[360,220]],'#aee1d7');inner+=directedArrow(40,125,40,0)+directedArrow(40,175,40,0);inner+=txt(120,103,'STATIC STATE','#17383b',9)+txt(120,142,`M = ${fmt(s.s1.M)}`,'#17383b',21)+txt(120,169,`T = ${fmt(s.s1.T)} K  ·  p = ${fmt(s.s1.p/1000)} kPa`,'#17383b',13)
   +txt(120,196,`ρ = ${fmt(s.s1.rho)} kg/m³`,'#17383b',14);inner+=line(360,105,360,205,'#a4bbab',1,'4 4')+txt(390,131,s.reference?.label??'AT REST','#17383b',9)
   +txt(390,163,`T${s.reference?'*':'₀'} = ${fmt(s.reference?.temperature??s.s1.T0)} K`,'#17383b',17)
   +txt(390,193,`p${s.reference?'*':'₀'} = ${fmt((s.reference?.pressure??s.s1.p0)/1000)} kPa`,'#17383b');}
 else if(s.kind==='normal'){
  const color='#17383b';
  inner+=poly([[20,70],[315,70],[315,230],[20,230]],'#ddf4f1')+
   poly([[315,70],[620,70],[620,230],[315,230]],'#ffd1c6')+
   line(315,53,315,245,'#000000',3)+txt(315,45,'Normal shock',color,14,'middle');
  for(const [side,index,x,state] of [['Upstream','₁',167,s.s1],['Downstream','₂',468,s.s2]]){
   inner+=`<g data-normal-side="${side.toLowerCase()}">`+
    txt(x,95,side,color,14,'middle')+directedArrow(x-49,115,98,0,'#000000')+
    txt(x,151,`M${index} = ${fmt(state.M)}`,color,17,'middle')+
    txt(x,179,`p${index} = ${fmt(state.p/1000)} kPa`,color,17,'middle')+
    txt(x,207,`T${index} = ${fmt(state.T)} K`,color,17,'middle')+'</g>';
  }
  label='Flow direction and states across a normal shock';
 }
 else if(s.kind==='duct'){inner+=poly([[40,85],[600,85],[600,215],[40,215]],'#e5efe2');if(s.s2){inner+=poly([[40,86],[320,86],[320,214],[40,214]],['rayleigh','fanno'].includes(s.process)?'#d8e8e6':shade(f.values[0]))+poly([[320,86],[600,86],[600,214],[320,214]],['rayleigh','fanno'].includes(s.process)?'#eddfca':shade(f.values[1]));inner+=txt(68,130,'INLET',undefined,9)+txt(68,158,`M₁ = ${fmt(s.s1.M)}`,undefined,19)+txt(398,130,'OUTLET',undefined,9)+txt(398,158,`M₂ = ${fmt(s.s2.M)}`,undefined,19);for(let x=90;x<590;x+=80)inner+=arrow(x,187,35)+dot(x+10,187,x);if(s.process==='rayleigh'){for(let x=220;x<420;x+=42)inner+=line(x,44,x,77,'#cb9b60',1.4)+((s.q??inputs.q)>=0?poly([[x,79],[x-3,73],[x+3,73]],'#cb9b60'):poly([[x,42],[x-3,48],[x+3,48]],'#cb9b60'));inner+=txt(320,33,`${(s.q??inputs.q)>=0?'HEATING':'COOLING'}  q = ${fmt(s.q??inputs.q)} kJ/kg`,'#a77944',10,'middle');}else inner+=txt(320,50,`WALL FRICTION · fᴅL/D = ${fmt(inputs.lambda)}`,'#8a7862',10,'middle');label='Illustration of endpoint states · shading is schematic';}else inner+=txt(320,152,'NO STEADY OUTLET FOR THIS INLET','#a3784c',14,'middle');inner+=line(40,85,600,85,'#819a85',3)+line(40,215,600,215,'#819a85',3);}
 else if(s.kind==='oblique'||s.kind==='expansion'){
  const view=cornerDrawing(s,{...inputs,_cornerQuantity:quantity,_cornerUp:f.values[0],_cornerDown:f.values.at(-1)},{txt,line,poly,shade,fmt});streamlines=view.streamlines;if(view.densityCells.length){
   const mirror=points=>points.map(([x,y])=>[x,300-y]);
   const mask=view.densityCells[0].mask;
   densityCells=s.mirrorCorner?view.densityCells.map(c=>({...c,points:mirror(c.points),mask:null})):view.densityCells;
   if(s.mirrorCorner){const mirroredMask=mirror(mask);for(const cell of densityCells)cell.mask=mirroredMask;}
  }
  inner+=s.mirrorCorner?`<g transform="translate(0 300) scale(1 -1)">${view.inner.replace(/<text ([^>]*?)x="([^"]+)" y="([^"]+)"([^>]*)>/g,(_,pre,x,y,post)=>`<text ${pre}x="${x}" y="${y}"${post} transform="translate(${x} ${y}) scale(1 -1) translate(${-Number(x)} ${-Number(y)})">`)}</g>`:view.inner;label=view.label;meta=view.meta;
  if(view.fieldUnavailable||inputs.cornerView==='Textbook schematic')field=null;
 }
 else if(s.kind==='nozzle'){
  const a=s.points,scale=104/Math.max(...a.map(z=>z.h)),top=a.map(z=>[35+570*z.x,150-scale*z.h]),bottom=a.map(z=>[35+570*z.x,150+scale*z.h]);
  const vals=s.neuralField?.values??fieldValues(s,'nozzle',quantity),lo=inputs.bodyRange?.min??Math.min(...vals),hi=inputs.bodyRange?.max??Math.max(...vals),norm=v=>hi-lo<1e-14?.5:(v-lo)/(hi-lo);
  field=s.neuralField?{quantity,label:s.neuralField.label,min:lo,max:hi,units:s.neuralField.units,palette:ramp}: {quantity,label:quantityLabel(quantity,'nozzle'),min:lo,max:hi,units:quantity==='mach'?'M':quantity==='pressure'?'p/p₀':quantity==='temperature'?'T/T₀':'ρ/ρ₀'};
  if(showSchlieren)nozzleAxial=nozzleAxialSchlieren(top,bottom,a);
  if(quantity==='density'&&!s.neuralField)inner+=nozzleDensityFill(top,bottom,a,v=>contourColor(norm(v/(s.p0/(s.R*s.T0)))));
  else for(let i=0;i<a.length-1;i++){let z=a[i],q=a[i+1],v=vals[i];inner+=poly([[35+570*z.x,150-scale*z.h],[35+570*q.x,150-scale*q.h],[35+570*q.x,150+scale*q.h],[35+570*z.x,150+scale*z.h]],contourColor(norm(v)),contourColor(norm(v)),.6);}
  inner+=`<polyline points="${top.map(z=>z.join(',')).join(' ')}" fill="none" stroke="#657d68" stroke-width="3"/><polyline points="${bottom.map(z=>z.join(',')).join(' ')}" fill="none" stroke="#657d68" stroke-width="3"/>`;
  if(s.shockX!==null){const x=35+570*s.shockX,h=.12*Math.sqrt(s.AsAt)*scale;inner+=line(x,150-h,x,150+h,'#000000',3)+txt(x,258,s.shock?.upstreamMach===1?'SONIC LIMIT':'NORMAL SHOCK','#b47d39',9,x>520?'end':'middle');}
  if(s.choked){const x=s.nozzleType==='converging'?605:s.nozzleType==='diverging'?35:35+570*.28,h=.12*scale;inner+=`<line x1="${x}" x2="${x}" y1="${150-h}" y2="${150+h}" stroke="#137d73" stroke-width="1.5" stroke-dasharray="4 3"/>`+txt(x,s.nozzleType==='cd'||s.shockX===0?244:258,s.nozzleType==='converging'?'SONIC EXIT':s.nozzleType==='diverging'?'SONIC INLET':'SONIC THROAT','#137d73',9,s.nozzleType==='converging'?'end':s.nozzleType==='diverging'?'start':'middle');}
  // The averaged flow follows the walls: a streamline keeps its share of the radius.
  if(inputs.showStreamlines!==undefined&&s.massFlow>0){const lines=throughDuct(top.map(([x,y])=>({x,h:150-y})),4).flat().flatMap(p=>[-1,1].map(side=>p.map(([x,h])=>[x,150+side*h])));streamlines=lines.length;if(inputs.showStreamlines)inner+=streamlinesSVG(lines);}
  if(s.massFlow>0&&!inputs.showStreamlines)for(let x=55;x<610;x+=75)inner+=arrow(x,150,25)+dot(x+9,150,x);
  inner+=txt(320,280,s.regime,undefined,11,'middle');
  const inletLabel=s.nozzleType==='diverging'||s.inletMachLimit!==undefined?`INLET M = ${fmt(s.points[0].M)}`:'RESERVOIR';
  const pressureLabel=s.backRatio===null?'CHOKING LIMIT':s.outletCondition==='Matched isentropic'?'MATCHED OUTLET':'BACK PRESSURE';
  const pressureValue=s.backRatio===null?`pᵦ/p₀ ≤ ${fmt(s.onset)}`:`p/p₀ = ${fmt(s.backRatio)}`;
  inner+=txt(40,18,inletLabel,undefined,9)+txt(40,35,`p₀ = ${fmt(s.p0/1000)} kPa`,undefined,10)+txt(600,18,pressureLabel,undefined,9,'end')+txt(600,35,pressureValue,undefined,10,'end');
  label=`Quasi-1D analytical field · ${field.label}`;meta='Cross-section averaged · auto-scaled range · no CFD';
 }
 else if(s.kind==='nozzleJet'){
  const n=s.nozzle,a=n.points,x0=30,xe=275,cy=150,scale=56/Math.max(...a.map(z=>z.A)),he=a.at(-1).A*scale;
  const wave=s.status==='expansion'||s.status==='shock',sonic=wave&&s.inlet.M===1;
  const distance=wave?he/Math.tan(Math.abs(s.head)):Infinity,interaction=xe+distance,end=Math.min(610,interaction),resolved=!!s.outlet;
  const color=shade,top=a.map(z=>[x0+(xe-x0)*z.x,cy-scale*z.A]),bottom=a.map(z=>[x0+(xe-x0)*z.x,cy+scale*z.A]);
  probe=(x,y)=>{
   if(x<x0||x>end||y<58||y>242)return null;
   const offset=Math.abs(y-cy);
   if(x<=xe){
    const t=(x-x0)/(xe-x0),i=a.findLastIndex(state=>state.x<=t),left=a[i],right=a[i+1];
    if(!left)return null;
    const fraction=right?(t-left.x)/(right.x-left.x):0;
    const area=right?left.A+fraction*(right.A-left.A):left.A;
    if(offset>area*scale)return null;
    const value=quantity==='density'&&right?left.rho+fraction*(right.rho-left.rho):f.read(left);
    return {value};
   }
   const dx=x-xe;
   if(!resolved||sonic||offset>he+dx*Math.tan(s.theta))return null;
   return {value:jetFieldValue(s,f.read,dx,offset-he)};
  };
  inner+=`<defs><pattern id="unsolvedHatch" width="9" height="9" patternUnits="userSpaceOnUse"><path d="M0 9 L9 0" stroke="#cbd5ca" stroke-width=".6"/></pattern><clipPath id="fullWindow"><rect x="20" y="58" width="600" height="184"/></clipPath></defs><g clip-path="url(#fullWindow)">`;
  if(showSchlieren)nozzleAxial=nozzleAxialSchlieren(top,bottom,a);
  if(quantity==='density'&&!s.neuralField)inner+=nozzleDensityFill(top,bottom,a,color);
  else for(let i=0;i<a.length-1;i++){const c=color(f.read(a[i]));inner+=poly([[top[i][0],top[i][1]],[top[i+1][0],top[i+1][1]],[bottom[i+1][0],bottom[i+1][1]],[bottom[i][0],bottom[i][1]]],c,c,.5);}
  // Constant-span planar schematic: the half-height follows A, not sqrt(A).
  inner+=poly([...top,...top.map(([x,y])=>[x,y-6]).reverse()],'#ced7cc','#72836e',.5)+poly([...bottom,...bottom.map(([x,y])=>[x,y+6]).reverse()],'#ced7cc','#72836e',.5);
  inner+=`<polyline points="${top.map(z=>z.join(',')).join(' ')}" fill="none" stroke="#4f6d59" stroke-width="2"/><polyline points="${bottom.map(z=>z.join(',')).join(' ')}" fill="none" stroke="#4f6d59" stroke-width="2"/>`;
  if(n.shockX!==null){let x=x0+(xe-x0)*n.shockX,h=scale*n.AsAt;inner+=line(x,cy-h,x,cy+h,'#000000',2.5);}
  if(n.choked){let x=n.nozzleType==='cd'?x0+(xe-x0)*.28:n.nozzleType==='converging'?xe:x0;const section=a.find(z=>Math.abs(x0+(xe-x0)*z.x-x)<1e-8),h=section?scale*section.A:scale;inner+=line(x,cy-h,x,cy+h,'#438a80',1,'3 3');}
  inner+=line(x0-5,cy,610,cy,'#9cafa0',.7,'6 4')+line(xe,68,xe,232,'#97aba0',.8,'3 3');
  if(resolved&&!sonic){
   const L=end-xe,bend=L*Math.tan(s.theta),gasShape=[[xe,cy-he],[end,cy-he-bend],[end,cy+he+bend],[xe,cy+he]];
   inner+=`<defs><clipPath id="fullJetGas"><polygon points="${gasShape.map(z=>z.join(',')).join(' ')}"/></clipPath></defs><g clip-path="url(#fullJetGas)">`+poly(gasShape,color(f.read(s.inlet)));
   for(const sign of [-1,1]){
    const o=[xe,cy+sign*he],ray=phi=>[xe+2000*Math.cos(phi),o[1]+sign*2000*Math.sin(phi)];
    if(wave){inner+=poly([o,ray(s.theta),ray(s.tail)],color(f.read(s.outlet)));}
    if(s.status==='expansion'){
     for(let i=0;i<s.samples.length-1;i++){const u=s.samples[i],v=s.samples[i+1],c=color((f.read(u)+f.read(v))/2);inner+=poly([o,ray(jetFanAngle(u)),ray(jetFanAngle(v))],c,c,.3);}
     for(let i=0;i<s.samples.length;i+=8){const z=s.samples[i];inner+=line(...o,...ray(z.theta-Math.asin(1/z.M)),'#4a8d7d',.7);}
    }else if(s.status==='shock')inner+=line(...o,...ray(-s.beta),'#000000',2);
    if(wave&&!inputs.showStreamlines)inner+=jetFlowArrow(s,o,sign,L,65,235);
   }
   if(!wave&&!inputs.showStreamlines)inner+=axialFlowArrow(xe,end,cy,s.outlet.u);
   inner+='</g>';
   for(const sign of [-1,1])inner+=line(xe,cy+sign*he,end,cy+sign*(he+bend),'#57858a',1.4,'4 3');
  }
  if(wave&&interaction<610&&!sonic){inner+=`<rect x="${end}" y="58" width="${610-end}" height="184" fill="#f2f5f0"/><rect x="${end}" y="58" width="${610-end}" height="184" fill="url(#unsolvedHatch)"/>`+line(end,58,end,242,'#a2977d',1,'4 3');if(610-end>90)inner+=txt((end+610)/2,135,'WAVE INTERACTION','#8b8d7a',9,'middle')+txt((end+610)/2,154,'NOT SOLVED','#8b8d7a',10,'middle');inner+=`<circle cx="${end}" cy="${cy}" r="3" fill="#a2977d"/>`;}
  if(sonic){
   // Only a schematic of the local lip fans; no finite-jet field is claimed.
   inner+=`<rect x="${xe}" y="58" width="${610-xe}" height="184" fill="url(#unsolvedHatch)"/>`;
   for(const sign of [-1,1]){const o=[xe,cy+sign*he];for(let i=0;i<s.samples.length;i+=8){let z=s.samples[i],phi=z.theta-Math.asin(1/z.M);inner+=line(...o,xe+42*Math.cos(phi),o[1]+sign*42*Math.sin(phi),'#438a80',.8);}inner+=line(...o,xe+55*Math.cos(s.theta),o[1]+sign*55*Math.sin(s.theta),'#57858a',1.3,'4 3');}
   inner+=txt(475,132,'SONIC-LIP FANS · SCHEMATIC','#7c8c79',9,'middle')+txt(475,153,'INTERACTING JET NOT SOLVED','#7c8c79',9,'middle');
  }else if(!resolved)inner+=txt(445,148,s.status==='no-flow'?'NO FLOW · pᵦ = p₀':'EXTERNAL MODEL LIMIT','#a77944',11,'middle');
  // Through the nozzle at a constant share of its height, behind the exit through the waves of the lip.
  if(inputs.showStreamlines!==undefined&&s.inlet.M>0){
   const behind=resolved&&!sonic?throughField((x,h)=>x<end?jetDirection(s,x-xe,h-he):null,evenly(0,he,3).map(h=>[xe,h]),1.5):[];
   const half=throughDuct(a.map((z,k)=>({x:top[k][0],h:z.A*scale})),3).flatMap((parts,i)=>{const last=parts.at(-1);if(!behind[i])return parts;return last?.at(-1)[0]>xe-1e-6?[...parts.slice(0,-1),[...last,...behind[i].slice(1)]]:[...parts,behind[i]];}),lines=framed([-1,1].flatMap(sign=>half.map(path=>path.map(([x,h])=>[x,cy+sign*h]))),[x0,58,610,242]);
   streamlines=lines.length;if(inputs.showStreamlines)inner+=streamlinesSVG(lines);
  }
  if(s.inlet.M>0&&!inputs.showStreamlines)for(const x of [48,130,212])inner+=arrow(x,cy,27);
  inner+='</g>';
  inner+=txt(30,22,'COMPLETE NOZZLE · PLANAR SCHEMATIC',undefined,10)+txt(30,43,`p₀ = ${fmt(n.p0/1000)} kPa`,undefined,10)+txt(610,43,`pₐ = ${fmt(s.inlet.p*s.ratio/1000)} kPa`,undefined,10,'end');
  inner+=txt(x0,257,'INLET',undefined,9,'middle')+txt(xe,257,'EXIT',undefined,9,'middle');
  if(n.nozzleType==='cd')inner+=txt(x0+(xe-x0)*.28,257,'THROAT',undefined,9,'middle');
  inner+=txt(30,284,`Mₑ = ${fmt(s.inlet.M)}${resolved?`  →  M₂ = ${fmt(s.outlet.M)}`:''}`,undefined,11)+txt(610,284,resolved?`θ = ${fmt(deg(s.theta),4)}°`:'NO RESOLVED EXTERNAL STATE',undefined,10,'end');
  label=sonic?'Complete nozzle + schematic sonic-lip fans':wave?'Complete nozzle + first external waves':'Complete nozzle + exit state';
  meta=sonic?'Local view gives fan details · interacting jet unresolved':'Geometry schematic · wave angles to scale · stop at first interaction';
 }
 else if(s.kind==='jet'){
  const o=[100,135],extent=4000,ray=phi=>[o[0]+extent*Math.cos(phi),o[1]-extent*Math.sin(phi)],resolved=!!s.outlet;
  const boundary=ray(s.theta),gasBoundary=[[25,135],o,boundary,[4100,4100],[25,4100]],color=shade;
  probe=(x,y)=>{
   if(x<25||x>615||y<80||y>242)return null;
   const dx=x-o[0],dy=o[1]-y;
   if(dx<=0)return dy<=0?{value:f.read(s.inlet)}:null;
   if(!resolved||dy>dx*Math.tan(s.theta))return null;
   return {value:jetFieldValue(s,f.read,dx,dy)};
  };
  inner+=`<defs><clipPath id="jetWindow"><rect x="25" y="80" width="590" height="162"/></clipPath><clipPath id="jetGas"><polygon points="${gasBoundary.map(p=>p.join(',')).join(' ')}"/></clipPath></defs>`;
  inner+=`<g clip-path="url(#jetWindow)"><g clip-path="url(#jetGas)"><rect x="25" y="80" width="590" height="162" fill="${color(f.read(s.inlet))}"/>`;
  if(s.status==='expansion'){
   inner+=poly([o,boundary,ray(s.tail)],color(f.read(s.outlet)));
   for(let i=0;i<s.samples.length-1;i++){const a=s.samples[i],b=s.samples[i+1];inner+=poly([o,ray(jetFanAngle(a)),ray(jetFanAngle(b))],color((f.read(a)+f.read(b))/2),color((f.read(a)+f.read(b))/2),.3);}
   for(let i=0;i<s.samples.length;i+=8){const z=s.samples[i],e=ray(z.theta-Math.asin(1/z.M));inner+=line(...o,...e,'#729e8c',.8);}
  }else if(s.status==='shock'){inner+=poly([o,boundary,ray(-s.beta)],color(f.read(s.outlet)));}
  inner+='</g>';
  inner+=line(25,135,100,135,'#52745f',3);
  if(resolved)inner+=line(...o,...boundary,'#5b8082',1.7,'5 4');
  if(s.status==='shock')inner+=line(...o,...ray(-s.beta),'#000000',2.5);
  if(s.status==='expansion'){inner+=line(...o,...ray(s.head),'#387f71',1.2)+line(...o,...ray(s.tail),'#387f71',1.2);}
  if(inputs.showStreamlines!==undefined&&s.inlet.M>0){ // from the exit upwards; the first ones come from below the picture
   const lines=framed(throughField((x,y)=>x>620||y>80||!resolved&&x>=0?null:jetDirection(s,x,y),evenly(0,-600,25).map(y=>[25-o[0],y]),1.5).map(path=>path.map(([x,y])=>[o[0]+x,o[1]-y])),[25,80,615,242]);
   streamlines=lines.length;if(inputs.showStreamlines)inner+=streamlinesSVG(lines);
  }
  if(resolved&&!inputs.showStreamlines)inner+=s.status==='matched'?axialFlowArrow(120,615,190,s.outlet.u):jetFlowArrow(s,o,-1,515,86,236);
  if(s.inlet.M>0&&!inputs.showStreamlines)inner+=arrow(34,195,43);
  inner+='</g>';
  inner+=txt(28,22,'LOCAL UPPER LIP · PLANAR JET',undefined,10)+txt(28,45,`EXIT  M = ${fmt(s.inlet.M)} · p = ${fmt(s.inlet.p/1000)} kPa`,undefined,10)+txt(610,67,`pₐ = ${fmt(s.inlet.p*s.ratio/1000)} kPa`,'#4b5563',9,'end');
  inner+=txt(100,122,'LIP',undefined,9,'middle');
  if(resolved)inner+=txt(28,263,`AFTER WAVE  M = ${fmt(s.outlet.M)} · p = ${fmt(s.outlet.p/1000)} kPa`,undefined,10)+txt(610,283,`θ = ${fmt(deg(s.theta),4)}°`,undefined,9,'end');
  else inner+=txt(320,266,'EXIT STATE ONLY · NO RESOLVED EXTERNAL WAVE','#a77944',10,'middle');
  label=s.status==='expansion'?'Analytical Prandtl–Meyer fan · local contour':s.status==='shock'?'Analytical oblique shock · uniform states':resolved?'Pressure-matched exit · no adjustment wave':'External model limit · exit state only';
  meta='Angles to scale · local construction · reflections and mixing absent';
 }
 else if(s.kind==='coneDetached'){inner+=txt(320,135,'Detached shock · no attached solution','#17212b',18,'middle')+txt(320,175,`θc,max = ${fmt(s.limits.thetaMaxDeg,6)}°`,'#17212b',16,'middle');label='Attached-shock limit exceeded';meta='Detached flow field is not computed';}
 else if(s.kind==='cone'){let {x,y,length:L}=coneGeometry(s),b=s.beta,c=s.thetaCone;let h=s.history,vals=fieldValues(s,'cone',quantity),lo=inputs.bodyRange?.min??Math.min(...vals),hi=inputs.bodyRange?.max??Math.max(...vals),norm=v=>hi-lo<1e-14?.5:(v-lo)/(hi-lo);field={quantity,label:quantityLabel(quantity,'cone'),min:lo,max:hi,units:quantity==='mach'?'M':quantity==='pressure'?'p/p∞':quantity==='temperature'?'T/T∞':'ρ/ρ∞'};for(let i=0;i<h.length-1;i++){let a=h[i],d=h[i+1],v=vals[i];for(let sign of [-1,1])inner+=poly([[x,y],[x+L,y+sign*L*Math.tan(a.theta)],[x+L,y+sign*L*Math.tan(d.theta)]],(inputs.bodyRange?cornerContourColor:contourColor)(norm(v)));}inner+=poly([[x,y],[x+L,y-L*Math.tan(c)],[x+L,y+L*Math.tan(c)]],'#d7d9d5','#56636b',1.5);for(let sign of [-1,1])inner+=line(x,y,x+L,y+sign*L*Math.tan(b),'#000000',2);inner+=coneAnnotations(s,inputs,{txt,line,fmt});label=`Taylor–Maccoll analytical field · ${field.label}`;meta='Conical similarity · meridional plane · no CFD';}
 else if(s.kind==='linearizedTube'){
  const left=-(inputs.finiteDriverLength??4),right=inputs.finiteDrivenLength??6,time=s.end/2;
  const X=x=>35+(x-left)/(right-left)*570;
  const boundaries=[left,s.leftSpeed*time,s.rightSpeed*time,right];
  const labels=['Driver','Intermediate region','Driven'];
  const pressures=[inputs.p4*1000,s.pressure,inputs.p1*1000];
  const color=v=>contourColor((v-pressures[2])/(pressures[0]-pressures[2]));
  for(let i=0;i<3;i++){
   const a=X(boundaries[i]),b=X(boundaries[i+1]),mid=(a+b)/2,ink=i===1?'#17212b':'#ffffff';
   inner+=poly([[a,103],[b,103],[b,205],[a,205]],color(pressures[i]));
   if(b-a>77)inner+=txt(mid,150,labels[i],ink,14,'middle')+txt(mid,176,`${fmt(pressures[i]/1000,6)} kPa`,ink,13,'middle');
  }
  for(const x of boundaries.slice(1,-1))inner+=line(X(x),92,X(x),216,'#29394b',1.7,'5 4');
  inner+=line(35,103,605,103,'#29394b',1.4)+line(35,205,605,205,'#29394b',1.4)+txt(320,52,`Linear acoustics · t = ${fmt(time*1000,5)} ms`,'#17212b',16,'middle');
  inner+=txt(35,242,`x = ${fmt(left)} m`,undefined,13)+txt(605,242,`x = ${fmt(right)} m`,undefined,13,'end');
  label='Linearized shock-tube pressure';meta='Two acoustic waves · before wall reflections';
 }
 else if(s.kind==='tube'){const head=s.head*time,tail=s.tail*time,contact=s.contact*time,shock=s.shockSpeed*time;const xmin=s.closedBounds?.[0]??Math.min(-1,head*1.1),xmax=s.closedBounds?.[1]??Math.max(1.8,shock*1.1),X=x=>35+(x-xmin)/(xmax-xmin)*570;
  const driverGamma=s.driverGas?.gamma??inputs.gamma??1.4;
  inner+=poly([[35,92],[X(head),92],[X(head),213],[35,213]],shade(inputs.p4*1000));for(let i=0;i<50;i++){let a=head+(tail-head)*i/50,b=head+(tail-head)*(i+1)/50,xi=(a+b)/(2*time)-(s.initialVelocity??0),sound=2*s.a4/(driverGamma+1)-(driverGamma-1)*xi/(driverGamma+1),pressure=inputs.p4*1000*(sound/s.a4)**(2*driverGamma/(driverGamma-1));inner+=poly([[X(a),92],[X(b),92],[X(b),213],[X(a),213]],shade(pressure)).replace('<polygon ','<polygon data-expansion-band ');}inner+=poly([[X(tail),92],[X(shock),92],[X(shock),213],[X(tail),213]],shade(s.p))+poly([[X(shock),92],[605,92],[605,213],[X(shock),213]],shade(inputs.p1*1000));for(let [x,name,col,dash] of [[head,'head','#7a9a80',''],[tail,'tail','#7a9a80',''],[contact,'contact','#62858e','5 4'],[shock,'shock','#000000','']]){inner+=line(X(x),83,X(x),223,col,1.5,dash)+txt(X(x),name==='contact'?250:69,name,col,9,'middle');}inner+=line(35,92,605,92,'#819783',2)+line(35,213,605,213,'#819783',2)+txt(320,34,`t = ${fmt(time*1000,3)} ms · before wall reflection`,undefined,11,'middle')+txt(320,162,`u₂ = u₃ = ${fmt(s.u)} m/s`,'#ffffff',14,'middle')+txt(35,281,`x = ${fmt(xmin)} m`,undefined,9)+txt(605,281,`x = ${fmt(xmax)} m`,undefined,9,'end');if(s.closedBounds)inner+=line(35,92,35,213,'#20394a',2)+line(605,92,605,213,'#20394a',2);
  if(s.sample!=null)inner+=tubeSampleMark(X(s.sample),92,213);
  label='Analytical similarity field · pressure shading';meta='Expansion fan + uniform regions';}
 else if(s.kind==='wall'){
  const view=(s.tracking?trackingDrawing:wallDrawing)(s,{txt,line,poly,fmt,quantity,range:inputs.comparisonRange,
   showLocalSchematic:!inputs.comparisonRange,showOutgoingWaves:/^6[-–](?:[1-9]|1[0-5]|P1[ab])$/.test(inputs.bookExample??''),
   showCharacteristics:inputs.mocLines!=='Hidden',streamlines:inputs.showStreamlines});
  inner+=view.inner;({label,meta,field,densityCells,streamlines}=view);
  if(s.tracking)H=view.height;
 }
 else if(s.kind==='airfoil'){const view=airfoilDrawing(s,{txt,line,poly,fmt,incidenceGlyph,quantity,showInletRegion:/^6[-–]/.test(inputs.bookExample??''),streamlines:inputs.showStreamlines});inner+=view.inner;({label,meta,field,streamlines}=view);}
 else if(s.kind==='linear'){let t=inputs.thickness*440/2,x=90,y=150;inner+=poly([[x,y],[x+220,y-t],[x+440,y],[x+220,y+t]],'#b4c7ad','#66806a',2);for(const [a,b,v] of [[[x,y],[x+220,y-t],s.CpUF],[[x+220,y-t],[x+440,y],s.CpUR],[[x,y],[x+220,y+t],s.CpLF],[[x+220,y+t],[x+440,y],s.CpLR]])inner+=line(...a,...b,shade(v),9);inner+=incidenceGlyph(rad(inputs.alpha??0),20,150,60)+txt(320,65,`UPPER  Cₚ,f ${fmt(s.CpUF)}   Cₚ,r ${fmt(s.CpUR)}`,undefined,11,'middle')+txt(320,234,`LOWER  Cₚ,f ${fmt(s.CpLF)}   Cₚ,r ${fmt(s.CpLR)}`,undefined,11,'middle')+txt(320,267,`α = ${inputs.alpha}° · t/c = ${inputs.thickness}`,undefined,10,'middle');label='Linearized surface Cp · specified angle of attack';meta='Body-fixed chord · incident arrows at α · linearized theory';}
 else if(s.kind==='collision'){
  const z=s.geometry,points=z.domain,x0=z.startX,x1=z.endX,y0=Math.min(...points.map(p=>p[1])),y1=Math.max(...points.map(p=>p[1])),scale=Math.min(500/(x1-x0),190/(y1-y0));
  const ox=285-(x0+x1)*scale/2,oy=153+(y0+y1)*scale/2,V=([x,y])=>[ox+x*scale,oy-y*scale];
  if(quantity==='density')densityCells=z.fields.map(c=>({points:c.poly.map(V),rho:c.state.rho}));
  for(const c of z.fields){const color=shade(f.read(c.state));inner+=poly(c.poly.map(V),color,color,.35);}
  for(const wall of Object.values(z.walls))for(let i=1;i<wall.length;i++)inner+=line(...V(wall[i-1]),...V(wall[i]),'#52616c',3);
  for(const w of z.incident)inner+=line(...V(w.origin),...V(w.end),'#000000',2.2);
  for(const w of z.outgoing)if(w.kind!=='No wave')inner+=line(...V(w.origin),...V(w.end),w.kind==='Oblique shock'?'#000000':'#52616c',w.kind==='Oblique shock'?2.2:.65);
  if(z.slip)inner+=`<g data-slip-line="true">${line(...V(z.slip.origin),...V(z.slip.end),'#000000',1.8,'6 4')}</g>`;
  if(inputs.showStreamlines!==undefined){
   const inlet=points.filter(p=>p[0]-x0<1e-9*(x1-x0)).map(p=>p[1]),low=Math.min(...inlet),high=Math.max(...inlet),n=Math.max(4,Math.min(9,Math.round((high-low)*scale/21)));
   const lines=throughAreas(z.fields.map(c=>({poly:c.poly,theta:c.state.theta})),evenly(low,high,n).map(y=>[x0,y])).map(path=>path.map(V));
   streamlines=lines.length;if(inputs.showStreamlines)inner+=streamlinesSVG(lines);
  }
  const callouts=[];
  for(const [n,state] of Object.entries(s.regions)){
   const polygons=z.fields.filter(c=>c.state===state).map(c=>c.poly.map(V));
   const position=regionLabelPosition(polygons);if(!position)continue;
   const [xx,yy]=position.point,regionName=s.regionLabels?.[n]??n;
   if(position.callout||n==='4'||n==='5'){callouts.push({n,point:position.point});continue;}
   inner+=`<g data-region-label="${n}" data-flow-region-number="${regionName}" data-clearance="${position.clearance}">${txt(xx,yy+6,regionName,undefined,18,'middle')}</g>`;
  }
  const used=[];
  for(const {n,point:[xx,yy]} of callouts){
   const downstream=n==='4'||n==='5';
   let lx=downstream?602:Math.max(48,Math.min(530,xx));
   if(!downstream){lx=calloutSlot(lx,used);used.push(lx);}
   const ly=downstream?(n==='5'?110:200):45;
   inner+=line(lx-(downstream?12:0),ly+(downstream?-6:4),xx,yy,'#263c4d',1.3)+`<circle cx="${xx}" cy="${yy}" r="2.4" fill="#263c4d"/>`+`<g data-region-callout="${n}" data-flow-region-number="${s.regionLabels?.[n]??n}" data-target-x="${xx}" data-target-y="${yy}">${txt(lx,ly,s.regionLabels?.[n]??n,'#17212b',20,'middle')}</g>`;
  }
  if(!inputs.showStreamlines){const [gx,gy]=V([z.startX+.04*z.H,(s.mirroredWall?-1:1)*z.H*.6]);inner+=directedArrow(gx,gy,55,0,'#263c4d');}
  const [bx,by]=V(z.B);if(s.interaction&&z.slip){inner+=incidenceGlyph(s.delta,520,156,62,'#263c4d').replaceAll('α =','φ =');}inner+=`<circle cx="${bx}" cy="${by}" r="3" fill="#000000"/>`;
  if(!s.interaction)inner+=txt(616,24,`φ = ${fmt(s.slipAngle,6)}°`,undefined,17,'end');
  inner+=txt(24,273,`B: x = ${fmt(z.B[0],5)}, y = ${fmt(z.B[1],5)} ${s.geometryMode==='Custom geometry'?'m':'(normalized)'}`,undefined,14)+txt(616,273,s.a.kind,undefined,14,'end');
  label='Analytical wave interaction · signed slip angle · equal geometric scale';meta='Dashed: slip line · solid black: shocks · view ends before wall reflections';
 }

 if(s.kind!=='airfoil'&&(s.kind!=='expansion'||inputs.cornerView==='Textbook schematic'))inner=readableSceneLabels(inner);
 if(s.kind==='cone')inner+='<circle id="fieldProbePoint" r="3.5" fill="#17212b" stroke="white" stroke-width="1.5" visibility="hidden" pointer-events="none"/>';
 if(field){if(['oblique','expansion','collision'].includes(s.kind))field.palette=cornerPalette;field.options??=f.options;field.note??='Range scaled to this solution';}
 return {label,meta,field,nozzleAxial,densityCells,probe,streamlines,svg:`<svg xmlns="http://www.w3.org/2000/svg" ${s.tracking?'data-custom-wall="true"':''} viewBox="${s.kind==='state'?'0 65 640 170':s.kind==='normal'?'0 27 640 228':`0 0 ${W} ${H}`}" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>${diagramFontStyle}<defs><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="#e4ece1" stroke-width=".5"/></pattern></defs><rect width="640" height="${H}" fill="#f8fbf6"/><rect width="640" height="${H}" fill="url(#grid)"/>${inner}</svg>`};
}
function chartHeatmap(map,X,Y){
 if(!map)return '';
 const x=X(map.left),y=Y(map.end),width=X(map.right)-x,height=Y(0)-y;
 const url=contourRasterURL(map);
 if(url)return `<image href="${url}" x="${x}" y="${y}" width="${width}" height="${height}" preserveAspectRatio="none"/>`;
 // Retain a vector representation for SVG rendering without a browser canvas.
 const columns=Math.min(100,map.rows[0].length), bands=map.rows.length;
 return map.rows.map((row,i)=>{
  const stops=Array.from({length:columns},(_,j)=>{
   const fraction=(j+.5)/columns;
   const color=rasterColor(row[Math.floor(fraction*row.length)]);
   return `<stop offset="${fraction}" stop-color="rgb(${color.join(',')})"/>`;
  }).join('');
  const offset=(map.leftFractions?.[i]??0)*width;
  return `<defs><linearGradient id="contourRow${i}">${stops}</linearGradient></defs><rect x="${x+offset}" y="${Y(0)-(i+1)*height/bands}" width="${width-offset}" height="${height/bands+.03}" fill="url(#contourRow${i})"/>`;
 }).join('');
}
function renderChartSVG(c){
 const yAxes=c.yAxes??[],axisSpacing=86,extraAxisWidth=Math.max(0,yAxes.length-1)*axisSpacing;
 const W=640+extraAxisWidth,H=266,L=c.leftMargin??100,R=23+extraAxisWidth,T=15,B=c.xReference?72:49;
 const all=[...c.series.flatMap(s=>s.points),...(c.regionMarkers?(c.markers??[]).map(m=>[m.x,m.y]):[])].filter(s=>s.every(Number.isFinite));if(!all.length)return{svg:'',legend:''};let xmin=Math.min(...all.map(p=>p[0])),xmax=Math.max(...all.map(p=>p[0])),ymin=c.zeroBaseline===false?Math.min(...all.map(p=>p[1])):Math.min(0,...all.map(p=>p[1])),ymax=Math.max(...all.map(p=>p[1]));if(xmax===xmin)xmax=xmin+1;
 if(c.xRange)[xmin,xmax]=c.xRange;
 if(c.invertXAxis)[xmin,xmax]=[xmax,xmin];
 if(ymax===ymin)ymax=ymin+1;let pad=c.heatmap?0:(ymax-ymin)*.08;ymax+=pad;if(ymin<0||c.zeroBaseline===false)ymin-=pad*.3;if(all.every(p=>p[1]>=0))ymin=Math.max(0,ymin);if(c.yRange)[ymin,ymax]=c.yRange;if(c.invertYAxis)[ymin,ymax]=[ymax,ymin];const X=x=>L+(x-xmin)/(xmax-xmin)*(W-L-R),Y=y=>H-B-(y-ymin)/(ymax-ymin)*(H-B-T);let inner=c.heatmap?.transposed
  ?`<g transform="matrix(0 -1 -1 0 0 0)">${chartHeatmap(c.heatmap,p=>-Y(p),t=>-X(t))}</g>`
  :chartHeatmap(c.heatmap,X,Y);
 const primaryAxis=yAxes[0],primaryColor=primaryAxis?.color??'#4b5563';
 const tickValue=(axis,fraction)=>axis.range[0]+(axis.range[1]-axis.range[0])*fraction;
 const verticalLabel=(label,x,color)=>{
  const size=yAxes.length?Math.min(12,315/Math.max(1,label.length)):12;
  return `<text transform="translate(${x} ${(T+H-B)/2}) rotate(-90)" fill="${color}" font-size="${size}" font-family="${diagramFontFamily}" text-anchor="middle">${esc(label)}</text>`;
 };
 for(let i=0;i<=4;i++){
  const fraction=i/4,y=ymin+(ymax-ymin)*fraction;
  inner+=(c.heatmap?'':line(L,Y(y),W-R,Y(y),'#e8eee5'))+
   txt(L-10,Y(y)+3,fmt(primaryAxis?tickValue(primaryAxis,fraction):y,3),primaryColor,9,'end');
 }
 for(let i=0;i<=5;i++){
  const x=xmin+(xmax-xmin)*i/5;
  inner+=txt(X(x),H-B+18,fmt(x,3),'#4b5563',9,'middle');
 }
 inner+=line(L,T,L,H-B,primaryAxis?.color??'#c8d4c5')+line(L,H-B,W-R,H-B,'#c8d4c5');
 yAxes.slice(1).forEach((axis,index)=>{
  const x=W-R+index*axisSpacing;
  inner+=`<g data-chart-y-axis="${esc(axis.label)}">`+line(x,T,x,H-B,axis.color);
  for(let i=0;i<=4;i++){
   const fraction=i/4,py=Y(fraction);
   inner+=line(x,py,x+4,py,axis.color)+txt(x+8,py+3,fmt(tickValue(axis,fraction),3),axis.color,9,'start');
  }
  inner+=verticalLabel(axis.label,x+axisSpacing-15,axis.color)+'</g>';
 });
 if(c.xReference){
 const {x,y,label}=c.xReference,px=X(x),axis=H-B;
 const labelX=Math.max(L+44,Math.min(W-R-44,px)),color='#17383b';
 inner+=`<g ${label?"data-chart-axis-reference":"data-slip-angle-axis"}="true">`+line(px,Y(y),px,axis,color,1,'4 3')+
  line(px,axis,px,axis+6,color,1.4)+txt(labelX,axis+38,label??`φ = ${fmt(x)}°`,color,14,'middle')+'</g>';
 }
 // places along the axis: a dotted line with a name, or with a triangle at the upper or the lower edge
 for(const {x,label,edge} of c.verticals??[]){
  const px=X(x),left=Math.min(X(xmin),X(xmax)),right=Math.max(X(xmin),X(xmax));if(px<left-.5||px>right+.5)continue;
  const near=px>right-90,y=edge==='bottom'?H-B:T,way=edge==='bottom'?-1:1;
  inner+=`<g data-chart-vertical="${esc(label??edge)}">`+line(px,T,px,H-B,'#7d8b98',1,'2 3')+(edge?`<path d="M${px-5} ${y+way*8.5}L${px+5} ${y+way*8.5}L${px} ${y+way*.5}Z" fill="#45535f"/>`:'')+
   (label?`<text x="${px+(near?-6:6)}" y="${T+14}" text-anchor="${near?'end':'start'}" fill="#17212b" font-size="14" style="stroke:#ffffff;stroke-width:4px;paint-order:stroke">${esc(label)}</text>`:'')+'</g>';
 }
 c.series.forEach((s,i)=>{
  const points=s.points.filter(p=>p.every(Number.isFinite));
  const color=s.color??colors[i%colors.length];
  if(s.scatter??c.scatter){
   for(const [x,y] of points)inner+=`<circle cx="${X(x)}" cy="${Y(y)}" r="4" fill="${s.color??colors[i%colors.length]}"/>`;
   return;
  }
  inner+=`<polyline points="${points.map(([x,y])=>[X(x),Y(y)].join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${s.width??2.2}" ${s.dash?`stroke-dasharray="${s.dash}"`:""} stroke-linejoin="round"/>`;
  if(s.vertexRadius){
   inner+=`<g data-chart-vertices="true" fill="white" stroke="${color}" stroke-width="1">${points.map(([x,y])=>
    `<circle cx="${X(x)}" cy="${Y(y)}" r="${s.vertexRadius}"/>`).join('')}</g>`;
  }
 });
 if(c.regionMarkers){
 const occupied=[];
 for(const m of c.markers??[]){const label=m.detail?`${m.name} · ${m.detail}`:m.name,px=X(m.x),py=Y(m.y),width=Math.min(260,String(label).length*8+8),candidates=[...[-13,22,-35,44,-57,66,-79,88,-101,110].flatMap(dy=>[[9,dy],[-9,dy]]),...[-13,22,-35,44,-57,66].flatMap(dy=>[[-120,dy],[-230,dy]])].map(([dx,dy])=>{const anchor=dx<0?'end':'start',xx=px+dx,left=Math.max(L+3,Math.min(W-R-width-3,anchor==='end'?xx-width:xx)),yy=Math.max(T+15,Math.min(H-B-5,py+dy));return {x:anchor==='end'?left+width:left,y:yy,anchor,left,top:yy-16,right:left+width,bottom:yy+5};});
 const overlaps=q=>occupied.filter(z=>q.left<z.right+4&&q.right>z.left-4&&q.top<z.bottom+4&&q.bottom>z.top-4).length;
 candidates.sort((a,b)=>overlaps(a)-overlaps(b));const q=candidates[0];occupied.push(q);
 inner+=line(px,py,q.anchor==='end'?q.x+3:q.x-3,q.y-5,'#64748b',.8)+`<g data-region-marker="${esc(m.name)}"><circle cx="${px}" cy="${py}" r="4.5" fill="white" stroke="#17212b" stroke-width="1.8"/>`+txt(q.x,q.y,label,'#17212b',14,q.anchor)+'</g>';
 }
 }else for(const [i,m]of(c.markers??[]).entries()){
  const stroke=m.color??(i?'#dc9b52':'#167c70'),fill=m.color??(i?'#fff':'#167c70');
  inner+=`<circle cx="${X(m.x)}" cy="${Y(m.y)}" r="4.5" fill="${fill}" stroke="${stroke}" stroke-width="2">${m.title?`<title>${esc(m.title)}</title>`:''}</circle>`;
  if(m.name)inner+=txt(X(m.x)+(m.anchor==='end'?-7:7),Y(m.y)-9,m.name,i?'#ae7b3d':'#397661',9,m.anchor??'start');
 }
 inner+=txt((L+W-R)/2,H-9,c.xlabel,'#4b5563',10,'middle')+verticalLabel(c.ylabel,14,primaryColor);
 const showLineKeys=c.heatmap||c.series.some(s=>s.dash);
 const timeFraction=c.timeCursorFraction??0;
 const timeX=L+timeFraction*(W-R-L),timeY=H-B-timeFraction*(H-B-T);
 const timeCursor=c.heatmap?.transposed
  ? `x1="${timeX}" x2="${timeX}" y1="${T}" y2="${H-B}"`
  : `x1="${L}" x2="${W-R}" y1="${timeY}" y2="${timeY}"`;
 return {svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(c.title)}"><title>${esc(c.title)}</title>${diagramFontStyle}${inner}<line id="cursorLine" x1="0" y1="${T}" x2="0" y2="${H-B}" stroke="#8caa8d" stroke-dasharray="3 3" opacity="0"/><circle id="cursorPoint" r="4" fill="#17212b" stroke="#fff" stroke-width="1.5" opacity="0" pointer-events="none"/>${c.heatmap?`<line id="finiteTimeCursor" ${timeCursor} stroke="#29394b" stroke-width="1.2" opacity=".8"/>`:''}<rect id="chartHit" x="${L}" y="${T}" width="${W-L-R}" height="${H-T-B}" fill="transparent"/></svg>`,legend:c.series.map((s,i)=>s.hideLegend?'':`<span>${showLineKeys?`<svg width="26" height="10" aria-hidden="true"><line x1="0" x2="26" y1="5" y2="5" stroke="${s.legendColor??s.color??colors[i%colors.length]}" stroke-width="2" stroke-dasharray="${s.dash??''}"/></svg>`:`<i style="background:${s.legendColor??s.color??colors[i%colors.length]}"></i>`}${backPressureHTML(coefficientHTML(esc(s.name)))}</span>`).join(''),axis:{xmin,xmax,ymin,ymax,L,R,W,H,T,B}};
}

export function sceneSVG(scene,inputs,time=.001,quantity='pressure',rasterScale){
 // Old case links can contain the retired schematic-only display preference.
 if(inputs.cornerView==='Textbook schematic')inputs={...inputs,cornerView:'Analytical contours'};
 const supportsSchlieren=['ramjetInlet','multiRampInlet','wedge','cone','bodyCompare'].includes(scene.kind);
 const schlieren=supportsSchlieren&&quantity==='schlieren';
 if(quantity==='schlieren')quantity='pressure';
 // Such a picture shows waves only; a cone keeps its four lines, unless they are switched off.
 if(schlieren)inputs={...inputs,showStreamlines:inputs.showStreamlines===false&&['cone','bodyCompare'].includes(scene.kind)?false:undefined};
 let view;
 if(scene.kind==='nozzleMoc')view=nozzleMocDrawing(scene,inputs.gamma,quantity,inputs.showNozzleCharacteristics!==false,{rasterScale,streamlines:inputs.showStreamlines});
 else if(scene.kind==='nozzleMocComparison')view=compareNozzleMocDrawing(scene,inputs.gamma,quantity,inputs.showNozzleCharacteristics!==false,rasterScale,inputs.showStreamlines);
 else if(scene.kind==='valveClosure')view=valveClosureDrawing();
 else if(scene.kind==='pistonShocks')view=pistonShocksDrawing(scene);
 else if(scene.kind==='multiRampInlet')view=multiRampDrawing(scene,inputs,quantity);
 else if(scene.kind==='shockFanReference')view=shockFanDrawing(scene,quantity,inputs.showStreamlines);
 else if(scene.wallReflection)view=wedgeWallDrawing(scene,inputs,quantity);
 else if(scene.kind==='ramjetInlet')view=ramjetInletDrawing(scene,inputs,quantity);
 else if(scene.kind==='fannoSystem')view=fannoSystemDrawing(scene,inputs,quantity);
 else view=ductContourDrawing(scene,inputs,quantity)??renderSceneSVG(scene,inputs,time,quantity,schlieren);
 if(supportsSchlieren&&view.field?.options?.includes('density')){
  view.field={...view.field,options:[...new Set([...view.field.options,'schlieren'])]};
  if(schlieren)view=schlierenOutline(view)??view;
 }
 if(scene.kind==='cone'){
  const lines=coneStreamlinesSVG(scene);if(lines)view.streamlines=4;
  if(inputs.showStreamlines!==false)view.svg=view.svg.replace('</svg>',lines+'</svg>');
 }
 const svg=uniformDiagramText(formatSvgLabels(view.svg));
 return {...view,svg:inputs.showStreamlines&&!scene.comparison&&scene.kind!=='bodyCompare'?rimmedLabels(svg):svg}; // two pictures side by side have theirs already
}
export function chartSVG(...args){const view=renderChartSVG(...args);return {...view,svg:uniformDiagramText(formatSvgLabels(view.svg)),legend:view.legend?.replace(/>([^<>]+)</g,(_,label)=>'>'+formatNumericText(label,fmt)+'<')??view.legend};}


export function finiteTubeFlowView(result,_inputs,time){
 const view=finiteTubeDrawing(result,time);return {...view,svg:uniformDiagramText(formatSvgLabels(view.svg))};
}



