// Contours for the actual predicted/reconstructed states. Every filled cell
// carries the selected property only; there is no analytical-state fallback.
import {ductPalette} from './duct-contours.js';
import {formatFigure} from './display-precision.js';
export const neuralProperties={
 pressure:{label:'Static pressure',unit:'kPa',value:s=>s.p/1000},
 mach:{label:'Mach number',unit:'',value:s=>s.M},
 temperature:{label:'Static temperature',unit:'K',value:s=>s.T},
 density:{label:'Density',unit:'kg/m³',value:s=>s.rho},
 speed:{label:'Flow velocity',unit:'m/s',value:s=>s.u},
 stagnationPressure:{label:'Stagnation pressure',unit:'kPa',value:s=>s.p0/1000},
 stagnationTemperature:{label:'Stagnation temperature',unit:'K',value:s=>s.T0},
};
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const fmt=formatFigure;
const W=800,H=270,ink='#17383b';
const text=(x,y,t,anchor='middle',size=13)=>`<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" fill="${ink}">${esc(t)}</text>`;
const line=(a,b,color='#40575d',width=2,dash='')=>`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${color}" stroke-width="${width}" ${dash?'stroke-dasharray="'+dash+'"':''}/>`;
const polyline=(ps,color='#40575d',width=2)=>`<polyline points="${ps.map(z=>z.join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
const area=ps=>Math.abs(ps.reduce((sum,a,i)=>{const b=ps[(i+1)%ps.length];return sum+a[0]*b[1]-a[1]*b[0];},0))/2;
function clip(ps,signed,positive){
 const out=[];for(let i=0;i<ps.length;i++){
  const a=ps[i],b=ps[(i+1)%ps.length],fa=signed(a)*(positive?1:-1),fb=signed(b)*(positive?1:-1);
  if(fa>=0)out.push(a);
  if((fa>=0)!==(fb>=0)){const t=fa/(fa-fb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
 }return out;
}
function palette(t){
 const x=Math.max(0,Math.min(1,t))*(ductPalette.length-1),i=Math.min(ductPalette.length-2,Math.floor(x)),a=x-i;
 const rgb=h=>h.slice(1).match(/../g).map(s=>parseInt(s,16));
 const l=rgb(ductPalette[i]),r=rgb(ductPalette[i+1]);
 return '#'+l.map((v,k)=>Math.round(v+(r[k]-v)*a).toString(16).padStart(2,'0')).join('');
}
export function renderNeuralField(prediction,key='pressure',unitView){
 if(!prediction||prediction.kind==='unavailable')return null;
 const prop=neuralProperties[key]??neuralProperties.pressure;
 const convert=s=>unitView.value(prop.value(s),prop.unit),unit=unitView.label(prop.unit)??'';
 const states=prediction.kind==='corner'?prediction.stations.map(z=>z.state):prediction.samples.map(z=>z.state);
 const values=states.map(convert);if(!values.length||!values.every(Number.isFinite))return null;
 const min=Math.min(...values),max=Math.max(...values),color=v=>palette(max-min<1e-12?.5:(v-min)/(max-min));
 const cell=(ps,s)=>{
  const v=convert(s),fill=color(v),label=prop.label+': '+fmt(v)+(unit?' '+unit:'');
  return `<polygon points="${ps.map(z=>z.join(',')).join(' ')}" fill="${fill}" stroke="${fill}" stroke-width=".5" data-ai-probe="${v}"><title>${esc(label)}</title></polygon>`;
 };
 const labelMach=(x,y,s,anchor='middle')=>text(x,y,'M = '+fmt(s.M),anchor,14);
 let body=`<rect width="${W}" height="${H}" fill="#f8fbf8"/>`;
 if(prediction.kind==='duct'||prediction.kind==='nozzle'){
  const samples=prediction.samples,left=38,right=762,cy=128,X=x=>left+x*(right-left);
  const nozzle=prediction.kind==='nozzle',maxH=nozzle?Math.max(...samples.map(z=>z.h)):1;
  const h=z=>nozzle?78*z.h/maxH:57;
  const top=samples.map(z=>[X(z.x),cy-h(z)]),bottom=samples.map(z=>[X(z.x),cy+h(z)]);
  for(let i=0;i<samples.length-1;i++){
   const a=samples[i],b=samples[i+1];if(b.x<=a.x)continue;
   body+=cell([top[i],top[i+1],bottom[i+1],bottom[i]],a.state);
  }
  body+=polyline(top)+polyline(bottom);
  if(nozzle){
   const shock=prediction.shockX,at=samples.find(z=>Math.abs(z.x-shock)<1e-9),sx=X(shock),tx=X(prediction.throatX);
   if(at){body+=line([sx,cy-h(at)],[sx,cy+h(at)],'#111',3)+text(sx,224,'Shock','middle',12);}
   body+=text(tx,34,'Throat','middle',12);
  }
  body+=labelMach(left+4,30,prediction.stations[0].state,'start')+labelMach(right-4,30,prediction.stations.at(-1).state,'end');
  for(const x of [.2,.45,.7]){const a=X(x);body+=line([a-12,cy],[a+12,cy],'#40575d',1.5)+line([a+6,cy-5],[a+12,cy],'#40575d',1.5)+line([a+6,cy+5],[a+12,cy],'#40575d',1.5);}
  body+=line([left,238],[right,238],'#91a3a1',1);
  for(const x of [0,.5,1])body+=line([X(x),234],[X(x),242],'#91a3a1',1)+text(X(x),257,'x/L = '+x,x===0?'start':x===1?'end':'middle',12);
 }else if(prediction.kind==='tube'){
  const left=38,right=762,top=70,bottom=194,X=x=>left+(right-left)*(x-prediction.left)/(prediction.right-prediction.left);
  for(const z of prediction.samples)body+=cell([[X(z.x),top],[X(z.end),top],[X(z.end),bottom],[X(z.x),bottom]],z.state);
  body+=line([left,top],[right,top])+line([left,bottom],[right,bottom]);
  prediction.waves.forEach((w,i)=>{const x=X(w.x);body+=line([x,top-5],[x,bottom+5],w.name==='Shock'?'#111':'#48696b',w.name==='Shock'?3:1.4,w.name==='Contact'?'5 4':'')+text(x,i%2?48:29,w.name,'middle',12);});
  body+=text(left,214,'4','start')+text(right,214,'1','end');
  const tail=prediction.waves[1].x,contact=prediction.waves[2].x,shock=prediction.waves[3].x;
  if(X(contact)-X(tail)>28)body+=text((X(tail)+X(contact))/2,214,'3');
  if(X(shock)-X(contact)>28)body+=text((X(contact)+X(shock))/2,214,'2');
  body+=line([left,238],[right,238],'#91a3a1',1)+text(400,257,'Similarity coordinate x/t · initial waves only','middle',12);
 }else if(prediction.kind==='corner'){
  const l=35,r=765,t=28,y=222,tip=225,theta=prediction.theta,beta=prediction.beta;
  const wallEnd=theta>1e-8?Math.min(r,tip+(y-t)/Math.tan(theta)):r,endY=y-(wallEnd-tip)*Math.tan(theta);
  const points=[[l,t],[wallEnd,t],[wallEnd,endY],[tip,y],[l,y]];
  const signed=([x,Y])=>Math.cos(beta)*(Y-y)+Math.sin(beta)*(x-tip),mirror=ps=>prediction.mirror?ps.map(([x,Y])=>[x,H-Y]):ps;
  const [a,b]=prediction.stations;
  const upstream=mirror(clip(points,signed,false)),downstream=mirror(clip(points,signed,true));
  for(const [ps,z] of [[upstream,a],[downstream,b]])if(ps.length>=3&&area(ps)>1){
   body+=cell(ps,z.state);
   if(area(ps)>1700){const cx=ps.reduce((v,q)=>v+q[0],0)/ps.length,cy=ps.reduce((v,q)=>v+q[1],0)/ps.length;
    body+=`<text x="${cx}" y="${cy}" text-anchor="middle" font-size="17" fill="#fff" stroke="#17383b" stroke-width=".8" paint-order="stroke">${z.name} · M = ${fmt(z.state.M)}</text>`;}
  }
  const wall=mirror([[l,y],[tip,y],[wallEnd,endY]]);
  body+=polyline(wall,'#40575d',3);
  const dx=Math.cos(beta),dy=-Math.sin(beta),length=Math.min(dx>1e-10?(wallEnd-tip)/dx:Infinity,(t-y)/dy);
  if(Number.isFinite(length)&&length>=0){const [c,d]=mirror([[tip,y],[tip+dx*length,y+dy*length]]);body+=line(c,d,'#111',2.5);}
  body+=text(43,prediction.mirror?253:16,'β = '+fmt(beta*180/Math.PI)+'° · θ = '+fmt(theta*180/Math.PI)+'°','start',12);
 }else return null;
 return {svg:`<svg xmlns="http://www.w3.org/2000/svg" data-neural-contour="${prediction.kind}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Neural hybrid ${esc(prop.label)} contour">${body}</svg>`,min,max,unit,label:prop.label,palette:ductPalette};
}
