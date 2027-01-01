import {regionNumber} from './region-labels.js?v=20261120-region-numbers';
import {linspace,expansion,deg} from './physics.js?v=20261210-wide-expansion';
import {evenly,framed,streamlinesSVG} from './streamlines.js?v=20261231-streams';
export const cornerPalette=['#2536c7','#0879f5','#00c8dc','#16bf59','#efe51b','#ff9718','#ee2727'];
export function cornerContourColor(t){const v=Math.max(0,Math.min(1,t))*(cornerPalette.length-1),i=Math.min(cornerPalette.length-2,Math.floor(v)),f=v-i;const a=cornerPalette[i].match(/[a-f0-9]{2}/gi).map(v=>parseInt(v,16)),b=cornerPalette[i+1].match(/[a-f0-9]{2}/gi).map(v=>parseInt(v,16));return '#'+a.map((v,k)=>Math.round(v+(b[k]-v)*f).toString(16).padStart(2,'0')).join('');}
const streamlineColor='#376451';
// Arrowheads follow the local tangent of each analytical streamline.
const arrows=points=>{
 const lengths=points.slice(1).map((b,i)=>Math.hypot(b[0]-points[i][0],b[1]-points[i][1]));
 const total=lengths.reduce((a,b)=>a+b,0);
 let out='';
 for(const fraction of [.23,.78]){
  let distance=total*fraction;
  for(const [i,length] of lengths.entries()){
   if(distance>length){distance-=length;continue;}
   if(length<1e-9)continue;
   const a=points[i],b=points[i+1],dx=(b[0]-a[0])/length,dy=(b[1]-a[1])/length;
   const cx=a[0]+dx*distance,cy=a[1]+dy*distance;
   out+=`<polygon data-stream-arrow="true" points="${cx+4*dx},${cy+4*dy} ${cx-4*dx-2.8*dy},${cy-4*dy+2.8*dx} ${cx-4*dx+2.8*dy},${cy-4*dy-2.8*dx}" fill="${streamlineColor}"/>`;
   break;
  }
 }
 return out;
};
const hatch=(a,b,line)=>{
 const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy),nx=-dy/length,ny=dx/length;
 let h='';
 for(let d=8;d<length;d+=13){
  const xx=a[0]+dx*d/length,yy=a[1]+dy*d/length;
  h+=line(xx,yy,xx-4*dx/length+7*nx,yy-4*dy/length+7*ny,'#8895a0',.8);
 }
 return h;
};

// A flow-aligned local corner: horizontal approach wall, one ramp, no vertical face.
export function cornerDrawing(s,inputs,{txt,line,poly,shade,fmt}){
 if(s.kind==='expansion')return expansionDrawing(s,inputs,{txt,line,poly,shade,fmt});
 const turn=s.theta,angle=turn;
 const colored=inputs.cornerView!=='Textbook schematic';
 const x=245,y=242,L=Math.min(365,140/Math.max(1e-12,Math.abs(Math.tan(angle)))),right=x+L;
 const wallY=y-L*Math.tan(angle),domain=[[20,52],[right,52],[right,wallY],[x,y],[20,y]];
 const end=a=>{const dx=Math.cos(a),dy=-Math.sin(a),times=[];if(dx>1e-12)times.push((right-x)/dx);if(dy< -1e-12)times.push((52-y)/dy);if(dy>1e-12)times.push((292-y)/dy);const t=Math.min(...times.filter(t=>t>=0));return [x+t*dx,y+t*dy];};
 const densityCells=[];
 const paint=(points,value)=>{if(inputs._cornerQuantity==='density'&&!s.neuralField)densityCells.push({points,rho:value,mask:domain});return poly(points,shade(value));};
 const region=(cx,cy,n)=>regionNumber([cx,cy],n,colored?shade(n==='1'?inputs._cornerUp:inputs._cornerDown):'#f8fbf6');
 const annotation=colored?'#ffffff':'#263c4d';
 const arc=(a,b,r,label)=>{if(Math.abs(b-a)<1e-7)return '';const points=linspace(a,b,28).map(t=>[x+r*Math.cos(t),y-r*Math.sin(t)]),mid=(a+b)/2;return `<polyline points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${annotation}" stroke-width="1"/>`+txt(x+(r+10)*Math.cos(mid),y-(r+10)*Math.sin(mid)+4,label,annotation,14,'middle');};
 let inner=`<defs><clipPath id="cornerGas"><polygon points="${domain.map(p=>p.join(',')).join(' ')}"/></clipPath></defs>`;
 inner+=`<g clip-path="url(#cornerGas)" data-corner-fluid="true">`;
 if(colored)inner+=paint(domain,inputs._cornerUp);
 const e=end(s.beta),m=Math.tan(s.beta);
 if(colored)inner+=paint([[x,y],e,[right,e[1]],[right,wallY]],inputs._cornerDown);
 const past=h=>{const yy=y-h,xs=m>1e-12?x+h/m:Infinity;return xs<right?[[20,yy],[xs,yy],[right,yy-(right-xs)*Math.tan(turn)]]:[[20,yy],[right,yy]];};
 const lines=inputs.showStreamlines===undefined?null:framed(evenly(0,y-52,8).map(past),[20,52,right,y]);
 if(lines)inner+=inputs.showStreamlines?streamlinesSVG(lines):'';
 else for(const h of [24,49,74,99,124,149]){
  const yy=y-h,xs=m>1e-12?x+h/m:Infinity;
  const points=xs<right?[[20,yy],[xs,yy],[right,yy-(right-xs)*Math.tan(turn)]]:[[20,yy],[right,yy]];
  inner+=`<polyline data-streamline="shock" points="${points.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${streamlineColor}" stroke-width="1.15"/>`+arrows(points);
 }
 inner+=line(x,y,...e,'#000000',2.2)+'</g>';
 // The wall is a polyline with short solid-side hatching, never a filled block.
 inner+=`<polyline data-corner-wall="true" points="20,${y} ${x},${y} ${right},${wallY}" fill="none" stroke="#263c4d" stroke-width="2.2"/>`;

 inner+=hatch([20,y],[x,y],line)+hatch([x,y],[right,wallY],line)+line(x,y,Math.min(right,x+145),y,'#8b99a5',.8,'3 4')+txt(x,y+22,'A',annotation,14,'middle');
 inner+=arc(0,angle,30,'θ');
 inner+=arc(0,s.beta,65,'β');

 inner+=region(123,155,'1');
 const r2x=x+.78*L,wally=y-(r2x-x)*Math.tan(angle),wavey=Math.max(55,y-(r2x-x)*Math.tan(s.beta));
 inner+=region(r2x,(wally+Math.max(55,wavey))/2,'2');
 // Horizontal incident flow is the chapter 6 angular reference.
 const ix=40,iy=77,incident=inputs.showStreamlines?'':`<g data-flow-angle="0">${line(ix,iy,ix+58,iy,'#344e61',1.8)}${poly([[ix+58,iy],[ix+50,iy-4],[ix+50,iy+4]],'#344e61')}</g>`;
 inner+=`<g data-view-frame="flow-aligned">${incident}${txt(incident?ix+67:ix,iy+5,`M₁ = ${fmt(s.M,4)}`,'#263c4d',15)}`;
 inner+='</g>';
 return {inner,densityCells,streamlines:lines?.length,label:'Oblique shock · horizontal surface and compression ramp',meta:'Flow-aligned view · angles to scale · analytical streamlines'};
}

// Clip each angular sector to the same rectangular view. Unlike a tan(θ)
// graph, this remains valid when the downstream wall is vertical or retreats.
function expansionDrawing(s,inputs,{txt,line,poly,shade,fmt}){
 const turn=s.theta,g=inputs.gamma??1.4;
 const label='Prandtl–Meyer fan · horizontal surface and opening corner';
 const meta='Flow-aligned view · angles to scale · analytical streamlines';
 if(turn>=Math.PI)return {inner:txt(320,144,'Analytical states only · a single convex corner requires a turn below 180°','#263c4d',15,'middle'),
  densityCells:[],label,meta:'Analytical expansion relations',fieldUnavailable:true};

 const colored=inputs.cornerView!=='Textbook schematic';
 const left=20,top=42,right=620,bottom=276,x=255,y=144,origin=[x,y];
 const mu1=Math.asin(1/s.M),mu2=Math.asin(1/s.M2),head=mu1,tail=mu2-turn;
 const at=(angle,r)=>[x+r*Math.cos(angle),y-r*Math.sin(angle)];
 const distance=(angle,from=origin)=>{
  const dx=Math.cos(angle),dy=-Math.sin(angle);
  const tx=dx>1e-12?(right-from[0])/dx:dx< -1e-12?(left-from[0])/dx:Infinity;
  const ty=dy>1e-12?(bottom-from[1])/dy:dy< -1e-12?(top-from[1])/dy:Infinity;
  return Math.max(0,Math.min(tx,ty));
 };
 const end=angle=>at(angle,distance(angle));
 const corners=[[left,bottom],[right,bottom],[right,top],[left,top]]
  .map(point=>({point,angle:Math.atan2(y-point[1],point[0]-x)}))
  .sort((a,b)=>a.angle-b.angle);
 const sector=(a,b)=>[origin,end(a),...corners.filter(c=>c.angle>a&&c.angle<b).map(c=>c.point),end(b)];
 const domain=sector(-turn,Math.PI),downstream=sector(-turn,tail),densityCells=[];
 const paint=(points,value)=>{
  if(inputs._cornerQuantity==='density'&&!s.neuralField)densityCells.push({points,rho:value,mask:domain});
  const fill=shade(value);
  return poly(points,fill,fill,.45);
 };
 // Sample uniformly in flow-turn angle. Even a very large outlet Mach number
 // must not collapse the entire intermediate fan into one band.
 const samples=linspace(0,turn,97).map((omega,i)=>{
  const M=i===0?s.M:i===96?s.M2:s.neuralMachAt?s.neuralMachAt(omega):expansion(s.M,omega,g).M2;
  const tr=(1+(g-1)*s.M*s.M/2)/(1+(g-1)*M*M/2);
  const value=s.neuralValueAt?s.neuralValueAt(omega):inputs._cornerQuantity==='mach'?M:inputs._cornerQuantity==='temperature'?tr:
   inputs._cornerQuantity==='density'?tr**(1/(g-1)):inputs._cornerQuantity==='speed'?(M/s.M)*Math.sqrt(tr):tr**(g/(g-1));
  return {omega,M,phi:Math.asin(1/M)-omega,tr,value};
 });
 const pointsAttr=points=>points.map(p=>p.join(',')).join(' ');
 let inner=`<defs><clipPath id="cornerGas"><polygon points="${pointsAttr(domain)}"/></clipPath></defs><g clip-path="url(#cornerGas)" data-corner-fluid="true">`;
 if(colored){
  inner+=paint(sector(head,Math.PI),inputs._cornerUp);
  for(let i=1;i<samples.length;i++){
   const previous=samples[i-1],current=samples[i];
   inner+=paint(sector(current.phi,previous.phi),(previous.value+current.value)/2);
  }
  inner+=paint(downstream,inputs._cornerDown);
 }

 // Along a fan streamline r/r_head = (T_head/T)^(γ+1)/(2(γ−1)).
 // Stop each curve at the view boundary before its radius can become unbounded.
 const exponent=(g+1)/(2*(g-1));
 const inside=([px,py])=>px>=left-1e-8&&px<=right+1e-8&&py>=top-1e-8&&py<=bottom+1e-8;
 const cappedRadius=Math.hypot(right-left,bottom-top)*2;
 // Place the five inlet streamlines at equal intervals across the view.
 // Each subsequently follows its analytical expansion curve.
 const heights=linspace(.1*(y-top),.9*(y-top),5);
 // The same lines go on above the picture: behind the fan they come down into it.
 const beyond=h=>{
  const r0=h/Math.sin(head),bent=samples.map(z=>at(z.phi,Math.min(1e5,Math.exp(Math.log(r0)-exponent*Math.log(z.tr))))),last=bent.at(-1);
  return [[left,y-h],...bent,[last[0]+2000*Math.cos(turn),last[1]+2000*Math.sin(turn)]];
 };
 let lines=null;
 if(inputs.showStreamlines!==undefined)for(let i=0,part=lines=[];i<200&&(i<5||part.length);i++)lines.push(...part=framed([beyond((.1+.2*i)*(y-top))],[left,top,right,bottom]));
 if(lines)inner+=inputs.showStreamlines?streamlinesSVG(lines):'';
 else for(const h of heights){
  const r0=h/Math.sin(head),first=at(head,r0);
  const points=[[left,y-h]];
  if(first[0]>=right||!inside(first))points.push([right,y-h]);
  else{
   points.push(first);
   let exits=false;
   for(const sample of samples.slice(1)){
    const radius=Math.min(cappedRadius,Math.exp(Math.log(r0)-exponent*Math.log(sample.tr)));
    const point=at(sample.phi,radius);
    if(!inside(point)){
     const prev=points.at(-1),direction=Math.atan2(prev[1]-point[1],point[0]-prev[0]);
     const d=distance(direction,prev);
     points.push([prev[0]+d*Math.cos(direction),prev[1]-d*Math.sin(direction)]);
     exits=true;
     break;
    }
    points.push(point);
   }
   if(!exits){
    const last=points.at(-1),d=distance(-turn,last);
    points.push([last[0]+d*Math.cos(turn),last[1]+d*Math.sin(turn)]);
   }
  }
  inner+=`<polyline data-streamline="expansion" points="${pointsAttr(points)}" fill="none" stroke="${streamlineColor}" stroke-width="1.15"/>`+arrows(points);
 }
 for(let i=0;i<=96;i+=12){
  const z=samples[i];
  if(turn===0&&i>0)break;
  inner+=line(x,y,...end(z.phi),'#2563aa',i===0||i===96?1.65:.85);
 }
 inner+='</g>';

 // Draw the actual signed wall vector, including the left-pointing part for θ>90°.
 const wallStart=[left,y],wallEnd=end(-turn);
 inner+=`<polyline data-corner-wall="true" points="${pointsAttr([wallStart,origin,wallEnd])}" fill="none" stroke="#263c4d" stroke-width="2.2"/>`;
 inner+=hatch(wallStart,origin,line)+hatch(origin,wallEnd,line);
 inner+=line(x,y,x+95,y,'#8895a0',.8,'3 4');
 const arc=(a,b,r)=>{
  if(Math.abs(b-a)<1e-8)return '';
  const points=pointsAttr(linspace(a,b,28).map(t=>at(t,r)));
  return (colored?`<polyline data-angle-rim="true" points="${points}" fill="none" stroke="#ffffff" stroke-width="2.8" stroke-opacity=".6"/>`:'')+`<polyline points="${points}" fill="none" stroke="#263c4d" stroke-width="1.1"/>`;
 };
 inner+=arc(-turn,0,28)+arc(0,head,56)+arc(-turn,tail,72);
 const mid=-turn+mu2/2,r=.82*distance(mid),p2=at(mid,r);
 // Every arc has its name, the Mach angles where there is room for them. The names stand on the colours of the gas, dark ones
 // too, so they get a light rim.
 const taken=[p2],name=(a,b,r,text,always)=>{
  const p=[.5,.3,.7].map(part=>at(a+part*(b-a),r)).find(p=>always||2*r*Math.sin((b-a)/2)>17&&taken.every(q=>Math.hypot(q[0]-p[0],q[1]-p[1])>20));
  if(!p)return '';
  taken.push(p);
  return txt(p[0],p[1]+4,text,'#263c4d',14,'middle').replace('<text ',colored?'<text style="stroke:#ffffff;stroke-width:3.4px;stroke-opacity:.85;stroke-linejoin:round;paint-order:stroke" ':'<text ');
 };
 if(turn>1e-8)inner+=name(-turn,0,44,'θ',true);
 inner+=name(0,head,70,'μ₁')+name(-turn,tail,87,'μ₂');
 inner+=regionNumber([108,y-34],'1',colored?shade(inputs._cornerUp):'#f8fbf6');
 if(r*Math.sin(mu2/2)>11)inner+=regionNumber(p2,'2',colored?shade(inputs._cornerDown):'#f8fbf6');
 else{
  // A high-Mach downstream sector can be thinner than a readable region number.
  const lx=Math.max(32,Math.min(608,p2[0]-32*Math.sin(turn)));
  const ly=Math.max(54,Math.min(266,p2[1]+32*Math.cos(turn)));
  inner+=line(p2[0],p2[1],lx,ly,'#263c4d',1.1)+regionNumber([lx,ly-5],'2','#f8fbf6');
 }
 inner+=`<g data-view-frame="flow-aligned">${txt(left,26,`M₁ = ${fmt(s.M,4)} · μ₁ = ${fmt(deg(mu1),4)}°`,'#263c4d',15)}${txt(right,26,`M₂ = ${fmt(s.M2,5)} · μ₂ = ${fmt(deg(mu2),4)}°`,'#263c4d',15,'end')}</g>`;
 return {inner,densityCells,streamlines:lines?.length,label,meta};
}
