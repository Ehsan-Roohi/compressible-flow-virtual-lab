import {expansion,deg} from './physics.js';
import {clipPolygon} from './wave-interaction.js';
import {regionLabelPosition} from './region-labels.js';
import {besides,throughAreas,framed,streamlinesSVG} from './streamlines.js?v=20261231-streams';
export function wedgeGeometry(w){
 const x=145,y=150,right=640;
 const slope=Math.tan(w.theta),length=Math.min(250,88/slope);
 return {x,y,length,baseX:x+length,halfHeight:length*slope,right};
}
export function wedgeBaseGeometry(w){
 const geometry=wedgeGeometry(w),{length,halfHeight,baseX,right}=geometry;
 const base=w.baseExpansion,shockSlope=Math.tan(w.faces[0].beta),headSlope=Math.tan(base.samples[0].ray);
 const toShock=headSlope>shockSlope?length*(shockSlope-Math.tan(w.theta))/(headSlope-shockSlope):Infinity;
 const wakeSlope=Math.tan(base.separation),toCenter=wakeSlope>0?halfHeight/wakeSlope:Infinity;
 return {...geometry,right:baseX+Math.min(right-baseX,0.9*toCenter,0.9*toShock)};
}

// Streamlines on both sides of the one that ends at the nose, through the painted areas {points, angle} behind the free stream.
// The picture counts downwards. An angle of null marks an area without a solution.
function wedgeStreamlines(w,right,areas,apart){ // beside the cone, in half the size, they are twice as far apart
 const rise=Math.tan(w.alpha),middle=150+145*rise,far=640*Math.abs(rise)+260,starts=besides(middle,32-far,268+far,apart).map(y=>[0,y]);
 return framed(throughAreas([{poly:[[0,-2000],[right,-2000],[right,2300],[0,2300]],theta:-w.alpha},...areas.map(([poly,angle])=>({poly,theta:angle===null?null:-angle}))],starts),[0,32,right,268]);
}
function wedgeBaseDrawing(s,{txt,line,poly,fmt,quantity='pressure',inputs={},color}){
 const w=s.wedge,base=w.baseExpansion,geometry=wedgeBaseGeometry(w);
 const {x,y,baseX,halfHeight,right}=geometry,face=w.faces[0],top=32,bottom=268;
 const inset=4,options=['mach','pressure','temperature','density'],key=options.includes(quantity)?quantity:'pressure';
 const [label,unit,prop]={
  mach:['Mach number M','M','M'],pressure:['Static pressure','p/p∞','p'],
  temperature:['Static temperature','T/T∞','T'],density:['Density','ρ/ρ∞','rho'],
 }[key];
 const inlet={M:w.M,p:1,T:1,rho:1},values=[inlet[prop],...base.samples.map(z=>z[prop])],min=Math.min(...values),max=Math.max(...values);
 const fill=z=>color((z[prop]-min)/(max-min||1));
 const wakeHalf=halfHeight-(right-baseX)*Math.tan(base.separation),tip=[x,y],upper=[baseX,y-halfHeight],lower=[baseX,y+halfHeight];
 const labelRegion=(cells,n)=>{
  const visible=cells.map(cell=>clipPolygon(clipPolygon(cell,([,py])=>py-top-inset),([,py])=>bottom-inset-py));
  const position=regionLabelPosition(visible,9);
  return position&&!position.callout?txt(position.point[0],position.point[1]+5,n,undefined,15,'middle'):'';
 };
 let inner='<defs><clipPath id="wedge-base-field"><rect x="0" y="32" width="'+right+'" height="236"/></clipPath></defs>';
 inner+='<g clip-path="url(#wedge-base-field)">'+poly([[0,top],[right,top],[right,bottom],[0,bottom]],fill(inlet));
 const areas=[];
 for(const side of [1,-1]){
  const corner=side>0?upper:lower,ray=angle=>[right,corner[1]-side*(right-baseX)*Math.tan(angle)];
  const shockEnd=[right,y-side*(right-x)*Math.tan(face.beta)],wakeEnd=[right,y-side*wakeHalf];
  const fore=[tip,corner,ray(base.samples[0].ray),shockEnd];
  inner+=poly(fore,fill(face.surface));areas.push([fore,side*w.theta]);
  const tail=ray(base.after.ray),expanded=[corner,tail,wakeEnd];
  inner+=poly(expanded,fill(base.after));areas.push([expanded,side*base.after.theta]);
  for(let i=0;i<base.samples.length-1;i++){
   const a=base.samples[i],b=base.samples[i+1],end=ray(a.ray);
   inner+=poly([corner,end,ray(b.ray)],fill(a));areas.push([[corner,end,ray(b.ray)],side*(a.theta+b.theta)/2]);
  }
  for(const sample of base.samples.filter((_,i)=>i%4===0))inner+=line(...corner,...ray(sample.ray),'#304b64',0.8,'2 3');
  inner+=line(...tip,...shockEnd,'#000',2);
  if(side>0)inner+=labelRegion([fore],'2')+labelRegion([expanded],'3');
 }
 const wakeUpper=[right,y-wakeHalf],wakeLower=[right,y+wakeHalf],lines=inputs.showStreamlines===undefined?null:wedgeStreamlines(w,right,areas,inputs.bodyRange?44:22);
 inner+=(lines&&inputs.showStreamlines?streamlinesSVG(lines):'')+poly([upper,wakeUpper,wakeLower,lower],'#e9edf0')
  +line(...upper,...wakeUpper,'#58636b',1.1,'6 4')
  +line(...lower,...wakeLower,'#58636b',1.1,'6 4')
  +poly([tip,upper,lower],'#d7d9d5','#283943',1.7)
  +txt(32,68,`M∞ = ${fmt(w.M,5)}`,undefined,14)
  +txt(32,87,`p∞ = ${fmt(inputs.p1??101,5)} kPa`,undefined,14)
  +txt(32,106,`T∞ = ${fmt(inputs.T1??300,5)} K`,undefined,14)
  +txt(82,157,'1',undefined,15,'middle')+'</g>';
 return {inner,streamlines:lines?.length,label:'Symmetric wedge · leading shocks and base-corner expansions',
  meta:'Solid: shock · dotted: expansion · dashed: separated streamline',
  field:{quantity:key,options,min,max,label,units:unit,note:'Freestream reference · grey wake is schematic'}};
}

export function wedgeDrawing(s,{txt,line,poly,fmt,quantity='pressure',inputs={},color,range,arrow,incidence}){
 if(s.wedge.baseExpansion?.status==='ok')return wedgeBaseDrawing(s,{txt,line,poly,fmt,quantity,inputs,color});
 const w=s.wedge,{x,y,length,baseX,halfHeight,right}=wedgeGeometry(w);
 const options=['mach','pressure','temperature','density'],key=options.includes(quantity)?quantity:'pressure';
 const value=z=>key==='mach'?z.M:key==='temperature'?z.T:key==='density'?z.rho:z.p;
 const inlet={M:w.M,p:1,T:1,rho:1},values=[value(inlet),...w.faces.filter(f=>f.surface).map(f=>value(f.surface))];
 const min=range?.min??Math.min(...values),max=range?.max??Math.max(...values);
 const fill=z=>color((value(z)-min)/(max-min||1)),at=angle=>[right,y-(right-x)*Math.tan(angle)];
 const upper=[baseX,y-halfHeight],lower=[baseX,y+halfHeight];
 let inner='<defs><clipPath id="wedge-field"><rect x="0" y="32" width="640" height="236"/></clipPath></defs><g clip-path="url(#wedge-field)">'+poly([[0,32],[right,32],[right,268],[0,268]],fill(inlet));
 const areas=[],labels=[],name=text=>{if(inputs.showStreamlines)labels.push(text);else inner+=text;};
 for(const f of w.faces){
  const mach=f.sign>0?'M₂':'M₃';
  if(!f.surface){
   const edge=f.sign>0?32:268;
   inner+=poly([[x,y],[right,y],[right,edge],[x,edge]],'#edf0f2');areas.push([[[x,y],[right,y],[right,edge+f.sign*-2000],[x,edge+f.sign*-2000]],null]);
   name(txt(390,f.sign>0?68:250,`${mach} = —`,undefined,14,'middle'));
   continue;
  }
  const wall=at(f.wall);let waveAngle=w.alpha+f.sign*(f.beta??Math.asin(1/w.M));
  if(f.kind==='Expansion fan'){
   const N=32;for(let j=0;j<N;j++){const t=j/N,u=(j+1)/N,z=expansion(w.M,Math.abs(f.turn)*t,w.gamma),q=expansion(w.M,Math.abs(f.turn)*u,w.gamma),a=w.alpha+f.turn*t+f.sign*Math.asin(1/z.M2),b=w.alpha+f.turn*u+f.sign*Math.asin(1/q.M2);inner+=poly([[x,y],at(a),at(b)],fill({M:z.M2,p:z.p,T:z.T,rho:z.rho}));areas.push([[[x,y],at(a),at(b)],w.alpha+f.turn*(t+u)/2]);if(j%5===0)inner+=line(x,y,...at(a),'#345c7c',.55);waveAngle=b;}
  }
  const region=[[x,y],wall,at(waveAngle)];
  inner+=poly(region,fill(f.surface));areas.push([region,f.wall]);
  if(f.kind==='Oblique shock')inner+=line(x,y,...at(waveAngle),'#000',2);
  if(!inputs.showStreamlines)inner+=arrow(x+length*.55,y-f.sign*(halfHeight*.55+18),45,f.wall);
  const visibleRegion=clipPolygon(clipPolygon(region,([,py])=>py-32),([,py])=>268-py);
  const [labelX,labelY]=regionLabelPosition([visibleRegion])?.point??[560,f.sign>0?65:239];
  name(txt(labelX,labelY+5,`${mach} = ${fmt(f.surface.M,4)}`,undefined,14,'middle'));
 }
 const lines=inputs.showStreamlines===undefined?null:wedgeStreamlines(w,right,areas,inputs.bodyRange?44:22);
 if(lines&&inputs.showStreamlines)inner+=streamlinesSVG(lines);
 inner+=poly([upper,at(w.theta),at(-w.theta),lower],'#e9edf0')
  +poly([[x,y],upper,lower],'#d7d9d5','#283943',1.7)+labels.join('');
 const angleLabel=txt(x+length*.65,halfHeight>=18?y+5:289,`θ = ${fmt(deg(w.theta))}°`,undefined,14,'middle');
 if(halfHeight>=18)inner+=angleLabel;
 const inletX=32;
 inner+='<g data-wedge-freestream="true">'+txt(inletX,68,`M∞ = ${fmt(w.M,5)}`,undefined,14)
  +txt(inletX,87,`p∞ = ${fmt(inputs.p1??101,5)} kPa`,undefined,14)
  +txt(inletX,106,`T∞ = ${fmt(inputs.T1??300,5)} K`,undefined,14)
  +incidence(inletX,153,w.alpha,76)+'</g></g>';
 if(halfHeight<18)inner+=angleLabel;
 return {inner,streamlines:lines?.length,label:'Wedge · upper and lower surface states',meta:'α is signed inlet-flow direction relative to the horizontal body axis · black: shocks',field:{quantity:key,options,min,max,label:{mach:'Mach number M',pressure:'Static pressure',temperature:'Static temperature',density:'Density'}[key],units:{mach:'M',pressure:'p/p∞',temperature:'T/T∞',density:'ρ/ρ∞'}[key],note:'Freestream reference · shaded area behind the base is schematic'}};
}
