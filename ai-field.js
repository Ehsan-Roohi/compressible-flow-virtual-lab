// Reuse the analytical diagram renderer and typography with neural states only.
// No reference solution state enters these reconstructed contours.
import {probeCone} from './cone-probe.js';
import {sceneSVG} from './graphics.js?v=20261215-expansion-neural';
import {ductPalette} from './duct-contours.js?v=20261215-ai-shared-graphics';
import {contourRamp,contourColor} from './contour-raster.js';
import {uniformDiagramText} from './diagram-typography.js';
export const neuralProperties={
 pressure:{label:'Static pressure',symbol:'p',unit:'kPa',value:s=>s.p/1000},
 mach:{label:'Mach number',symbol:'M',unit:'',value:s=>s.M},
 temperature:{label:'Static temperature',symbol:'T',unit:'K',value:s=>s.T},
 density:{label:'Density',symbol:'ρ',unit:'kg/m³',value:s=>s.rho},
 speed:{label:'Flow speed',symbol:'u',unit:'m/s',value:s=>s.u},
 stagnationPressure:{label:'Stagnation pressure',symbol:'p₀',unit:'kPa',value:s=>s.p0/1000},
 stagnationTemperature:{label:'Stagnation temperature',symbol:'T₀',unit:'K',value:s=>s.T0},
};
export const coneNeuralProperties={
 pressure:{label:'Static pressure ratio',symbol:'p/p∞',unit:'p/p∞',value:s=>s.p},
 mach:{label:'Mach number',symbol:'M',unit:'',value:s=>s.M},
 temperature:{label:'Static temperature ratio',symbol:'T/T∞',unit:'T/T∞',value:s=>s.T},
 density:{label:'Density ratio',symbol:'ρ/ρ∞',unit:'ρ/ρ∞',value:s=>s.rho},
};
const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const sampleAt=(samples,x)=>{
 let i=samples.findIndex(z=>z.x>x);if(i===0)return samples[0];if(i<0)return samples.at(-1);
 return samples[i-1];
};
const namespace=svg=>svg.replace(/id="([^"]+)"/g,(_,n)=>'id="ai-field-'+n+'"').replace(/url\(#([^)]*)\)/g,(_,n)=>'url(#ai-field-'+n+')');
export function renderNeuralField(prediction,key='pressure',unitView,caseInputs={}){
 if(!prediction||prediction.kind==='unavailable')return null;
 if(prediction.kind==='cone'){
  const s=prediction.scene,a=prediction.stations[0].state,inputs={M:a.M,p1:a.p/1000,T1:a.T,gamma:1.4,R:287};
  const k=key in coneNeuralProperties?key:'pressure',p=coneNeuralProperties[k];
  const view=sceneSVG(s,inputs,.001,k),values=s.history.map(p.value);
  return {svg:namespace(view.svg).replace('<svg ','<svg data-neural-contour="cone" ').replace(/Taylor–Maccoll analytical field/g,'Neural conical field'),min:Math.min(...values),
   max:Math.max(...values),unit:p.unit,label:p.label,palette:view.field?.palette??contourRamp,
   probe:(x,y)=>{const z=probeCone(s,inputs,x,y);return z?p.value(z):null;}};
 }
 const prop=neuralProperties[key]??neuralProperties.pressure;
 const convert=v=>unitView.value(v,prop.unit),unit=unitView.label(prop.unit)??'';
 const states=prediction.kind==='corner'?prediction.stations.map(z=>z.state):prediction.samples.map(z=>z.state);
 const values=states.map(prop.value);if(!values.length||!values.every(Number.isFinite))return null;
 const min=Math.min(...values),max=Math.max(...values);
 const neuralField={label:prop.label,units:prop.unit,values,note:'Neural / hybrid reconstructed field'};
 const {kind,samples,stations}=prediction;
 const inputs={gamma:1.4,R:287,ductProblem:'Single duct',cornerView:'Analytical contours',bookExample:caseInputs.bookExample};
 let view,probe,palette=ductPalette;
 if(kind==='duct'){
  if(prediction.process==='heat-friction'){
   const system={heatedFriction:true,stations,longitudinal:samples,s1:stations[0].state,s2:stations[1].state,
    endFraction:1,heatAdded:prediction.heatAdded,shockAt:null};
   view=sceneSVG({kind:'ductSystem',process:'heat-friction',system,neuralProperty:{label:prop.label,symbol:prop.symbol,units:prop.unit,get:prop.value}},inputs,.001,key);
   probe=(x,y)=>view.probe?.(x,y)?.value??null;
  }else {
  view=sceneSVG({kind:'duct',process:prediction.process,s1:stations[0].state,s2:stations[1].state,longitudinal:samples,
   neuralProperty:{label:prop.label,symbol:prop.symbol,units:prop.unit,get:prop.value}},inputs,.001,key);
  // The book's upstream-boundary illustration has a special geometry.
  // Keep that exact illustration while filling the duct with the learned profile.
  if(!view.field&&prediction.process==='rayleigh'&&inputs.bookExample==='4–5'){
   const color=v=>'#'+contourColor(max-min<1e-12?.5:(v-min)/(max-min)).map(n=>n.toString(16).padStart(2,'0')).join('');
   const stops=samples.map(z=>`<stop offset="${z.x}" stop-color="${color(prop.value(z.state))}"/>`).join('');
   view.svg=view.svg.replace(/(<svg\b[^>]*>)/,`$1<defs><linearGradient id="neuralBoundaryFill">${stops}</linearGradient></defs>`).replace('fill="#d8e8e6"','fill="url(#neuralBoundaryFill)"');
   palette=contourRamp;
   probe=(px,py)=>px<185||px>690||py<105||py>205?null:prop.value(sampleAt(samples,(px-185)/505).state);
  }else probe=(x,y)=>view.probe?.(x,y)?.value??null;
  }
 }else if(kind==='nozzle'){
  const a=prediction.nozzle;
  if(!a)return null;
  view=sceneSVG({kind:'nozzle',...a,neuralField},inputs,.001,key);palette=contourRamp;
  const scale=104/Math.max(...samples.map(z=>z.h));
  probe=(px,py)=>{const x=(px-35)/570;if(x<0||x>1)return null;const z=sampleAt(samples,x);return Math.abs(py-150)<=scale*z.h?prop.value(z.state):null;};
 }else if(kind==='corner'){
  const {beta,theta,mirror}=prediction,a=stations[0].state,b=stations[1].state;
  view=sceneSVG({kind:'oblique',M:a.M,M2:b.M,beta,theta,mirrorCorner:mirror,p:b.p/a.p,T:b.T/a.T,rho:b.rho/a.rho,neuralField},inputs,.001,key);
  probe=(px,py)=>{if(mirror)py=300-py;
   const right=245+Math.min(365,140/Math.max(1e-12,Math.abs(Math.tan(theta))));
   if(px<20||px>right||py<52||py>242-Math.max(0,px-245)*Math.tan(theta))return null;
   return prop.value(Math.cos(beta)*(py-242)+Math.sin(beta)*(px-245)>=0?b:a);
  };
 }else if(kind==='expansion'){
  const {theta,mirror,atFraction}=prediction,a=stations[0].state,b=stations[1].state;
  view=sceneSVG({kind:'expansion',M:a.M,M2:b.M,theta,mirrorCorner:mirror,
   T:b.T/a.T,p:b.p/a.p,rho:b.rho/a.rho,
   neuralField,neuralMachAt:omega=>atFraction(theta===0?0:omega/theta).M,
   neuralValueAt:omega=>prop.value(atFraction(theta===0?0:omega/theta))},inputs,.001,key);
  // Same angular sectors as the native fan; report the selected property's
  // reconstructed value only, with no exact inverse in neural mode.
  probe=(px,py)=>{
   if(mirror)py=300-py;
   if(px<20||px>620||py<42||py>276)return null;
   const phi=Math.atan2(144-py,px-255);
   if(phi<-theta)return null;
   const head=Math.asin(1/a.M),tail=Math.asin(1/b.M)-theta;
   if(phi>=head)return prop.value(a);if(phi<=tail)return prop.value(b);
   let lo=0,hi=1;
   for(let i=0;i<32;i++){const f=(lo+hi)/2,z=atFraction(f);if(Math.asin(1/z.M)-theta*f>phi)lo=f;else hi=f;}
   return prop.value(atFraction((lo+hi)/2));
  };
 }else if(kind==='tube'){
  // Match the native tube drawing dimensions, but retain the similarity coordinate
  // and independent predicted contact velocities (no artificial reflecting walls).
  palette=contourRamp;
  const X=x=>40+(x-prediction.left)/(prediction.right-prediction.left)*560;
  const col=v=>'#'+contourColor(max-min<1e-12?.5:(v-min)/(max-min)).map(n=>n.toString(16).padStart(2,'0')).join('');
  const cells=samples.map(z=>`<rect x="${X(z.x)}" y="92" width="${X(z.end)-X(z.x)+.1}" height="105" fill="${col(prop.value(z.state))}"/>`).join('');
  const waves=prediction.waves.map(w=>`<path d="M${X(w.x)} 92V197" stroke="${w.name==='Contact'?'#fff':'#111'}" stroke-width="${w.name==='Shock'?1.7:1.3}" ${w.name==='Contact'?'stroke-dasharray="8 5"':w.name==='Shock'?'':'stroke-dasharray="2 4"'}/>`).join('');
  view={svg:uniformDiagramText(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 250" role="img"><rect width="640" height="250" fill="#f8fbf8"/><text x="320" y="35" text-anchor="middle" font-size="16">Initial waves · before wall interaction</text>${cells}${waves}<path d="M40 92H600M40 197H600" fill="none" stroke="#20394a" stroke-width="3"/><text x="40" y="226" font-size="14">x/t (m/s)</text><text x="600" y="226" text-anchor="end" font-size="14">Similarity field</text></svg>`)};
  probe=(px,py)=>px<40||px>600||py<92||py>197?null:prop.value(sampleAt(samples,prediction.left+(px-40)/560*(prediction.right-prediction.left)).state);
 }else return null;
 const svg=namespace(view.svg).replace('<svg ','<svg data-neural-contour="'+kind+'" ').replace(/aria-label="[^"]*"/,'aria-label="Neural hybrid '+esc(prop.label)+' contour"');
 return {svg,min:convert(min),max:convert(max),unit,label:prop.label,palette:view.field?.palette??palette,
  probe:(x,y)=>{const v=probe?.(x,y);return Number.isFinite(v)?convert(v):null;}};
}
