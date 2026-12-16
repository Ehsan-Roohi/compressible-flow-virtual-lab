// Profile/characteristic data for the neural and comparison views. Every
// neural series is built from learned values or their physical reconstruction.
import * as p from './physics.js';
import {colors} from './graphics.js?v=20261215-expansion-neural';
import {forwardDuct,inverseOblique} from './ai-surrogates.js?v=20261217-neural-independent';
import {tubePrediction} from './ai-prediction.js?v=20261215-ai-shared-graphics';
import {neuralProperties} from './ai-field.js?v=20261216-cone-boundary';
const dimAxes=Object.fromEntries(Object.entries(neuralProperties).map(([k,v])=>[k,{label:v.label,axis:v.symbol+(v.unit?' ('+v.unit+')':'')}]));
const axis=(label,axis=label)=>({label,axis});
const position=axis('Relative position x/L','Relative position x/L');
const entropy=axis('Entropy change relative to inlet','Δs/R');
const g=1.4,R=287;
const srow=(state)=>Object.fromEntries(Object.entries(neuralProperties).map(([key,prop])=>[key,prop.value(state)]));
const ds=(a,b)=>g/(g-1)*Math.log(b.T/a.T)-Math.log(b.p/a.p);
function axial(points){if(!points?.length)return [];
 const a=points[0].state;
 return points.map(z=>({x:z.x,...srow(z.state),entropy:ds(a,z.state),...(Number.isFinite(z.area)?{area:z.area*1e4}:{}),...(Number.isFinite(z.massFlow)?{mass:z.massFlow}:{})}));
}
function tubeRows(prediction,left,right){
 if(prediction?.kind!=='tube')return [];
 const rows=[],add=(x,state)=>rows.push({x,...srow(state)});
 add(left,prediction.stations[3].state);
 for(const z of prediction.samples){add(z.x,z.state);add(z.end,z.state);}
 add(right,prediction.stations[0].state);
 return rows;
}
function ratios(kind,M,models,inferred){
 const f=inferred?forwardDuct(kind,M,models):kind==='rayleigh'?p.rayleighRatios(M,g):p.fannoRatios(M,g);
 if(kind==='fanno'){f.u=M*Math.sqrt(f.T);f.T0=1;}
 return {M,...f,entropy:Math.log(f.p0)-g/(g-1)*Math.log(f.T0)};
}
const shockState=(M,T,P,beta,theta)=>{
 const n=p.normalShock(Math.max(1,M*Math.sin(beta)),g);
 const m=n.M2/Math.sin(beta-theta),state=p.state(m,T*n.T,P*n.p,g,R);
 return {beta:p.deg(beta),theta:p.deg(theta),...srow(state),pressureRatio:n.p,temperatureRatio:n.T,densityRatio:n.rho,pressureRecovery:n.p0,speedRatio:m/M*Math.sqrt(n.T)};
};
export function aiPlotFamilies(d,exp,models){
 const {id,result:r,inputs:x}=d,pr=exp.prediction,output=[];
 const add=(key,label,axes,reference,neural,defaultX,defaultY,note='',markStations=false)=>{
  if(neural?.length>1&&(d.neuralOnly||reference?.length>1))output.push({key,label,axes,reference,neural,defaultX,defaultY,note,markStations});
 };
 if(['rayleigh','fanno'].includes(id)){
  if(pr.kind==='duct'){
   add('profile','Axial flow profiles',{x:position,...dimAxes,entropy},axial(r.longitudinal),axial(pr.samples),'x','pressure',
    id==='rayleigh'?'Uniform heat transfer per unit duct length.':'Constant friction factor and hydraulic diameter; reconstructed neural profile.',true);
   add('entropy','Temperature–entropy diagram',{entropy,temperature:dimAxes.temperature},axial(r.longitudinal),axial(pr.samples),'entropy','temperature','Entropy change is relative to each method’s inlet state.',true);
  }
  const ms=p.linspace(.2,5,181),axes={M:axis('Mach number','Mach number M'),p:axis('Static pressure ratio','p/p*'),T:axis('Static temperature ratio','T/T*'),rho:axis('Density ratio','ρ/ρ*'),u:axis('Speed ratio','u/u*'),T0:axis('Stagnation-temperature ratio','T₀/T₀*'),p0:axis('Stagnation-pressure ratio','p₀/p₀*'),entropy:axis('Entropy deficit to sonic state','(s* − s)/R')};
  const reference=d.neuralOnly?[]:ms.map(M=>ratios(id,M,models,false)),neural=ms.map(M=>ratios(id,M,models,true));
  if(id==='fanno')axes.F=axis('Available friction parameter','fᴅL*/D');
  add('relations','Sonic-reference relations',axes,reference,neural,'M','p','Forward-network predictions on the trained Mach interval.'+(id==='fanno'?' Speed and stagnation-temperature ratios are reconstructed.':''));
 }else if(id==='heat-friction'&&pr.kind==='duct'){
  add('profile','Axial flow profiles',{x:position,...dimAxes,entropy},axial(r.longitudinal),axial(pr.samples),'x','pressure',pr.note,true);
  add('entropy','Temperature–entropy diagram',{entropy,temperature:dimAxes.temperature},axial(r.longitudinal),axial(pr.samples),'entropy','temperature','Entropy change is relative to the inlet state.',true);
 }else if(id==='cone'&&pr.kind==='cone'){
  const rows=h=>(h??[]).map(z=>({theta:p.deg(z.theta),M:z.M,p:z.p,T:z.T,rho:z.rho})).reverse();
  add('cone','Angular similarity profiles',{theta:axis('Polar angle','Polar angle θ (°)'),M:axis('Mach number','M'),p:axis('Static pressure ratio','p/p∞'),T:axis('Static temperature ratio','T/T∞'),rho:axis('Density ratio','ρ/ρ∞')},rows(r.history),rows(pr.scene.history),'theta','M','Conical similarity field between cone surface and attached shock.');
 }else if(pr.kind==='expansion'){
  const rows=samples=>{if(!samples?.length)return [];const a=samples[0].state;return samples.map(z=>({theta:-p.deg(z.omega),...srow(z.state),
   pressureRatio:z.state.p/a.p,temperatureRatio:z.state.T/a.T,densityRatio:z.state.rho/a.rho,speedRatio:z.state.u/a.u,
   pressureRecovery:z.state.p0/a.p0,nu:p.deg(p.prandtlMeyer(z.state.M,g)),mu:p.deg(Math.asin(1/z.state.M))}));};
  const axes={theta:axis('Flow direction','Flow direction θ (°)'),pressureRatio:axis('Static-pressure ratio','p/p₁'),
   ...dimAxes,temperatureRatio:axis('Static-temperature ratio','T/T₁'),densityRatio:axis('Density ratio','ρ/ρ₁'),
   speedRatio:axis('Speed ratio','u/u₁'),pressureRecovery:axis('Stagnation-pressure ratio','p₀/p₀₁'),
   nu:axis('Prandtl–Meyer angle','ν (°)'),mu:axis('Mach angle','μ (°)')};
  add('expansion','Centered expansion',axes,rows(exp.refSamples),rows(pr.samples),'pressureRatio','theta','State along the reconstructed expansion fan.');
 }else if(id==='wall'||id==='oblique'){
  const inlet=pr.stations?.[0]?.state,M=inlet?.M??x.M1,T=inlet?.T??x.T1,P=inlet?.p??x.p1*1000,lim=p.shockLimit(M,g),branch=x.branch==='strong'?'strong':'weak';
  const axes={theta:axis('Flow turn','Flow turn θ (°)'),beta:axis('Wave angle','β (°)'),...dimAxes,
   pressureRatio:axis('Static-pressure ratio','p₂/p₁'),temperatureRatio:axis('Static-temperature ratio','T₂/T₁'),densityRatio:axis('Density ratio','ρ₂/ρ₁'),pressureRecovery:axis('Stagnation-pressure recovery','p₀₂/p₀₁'),speedRatio:axis('Speed ratio','u₂/u₁')};
  if(exp.modelKey==='Oblique inverse'){
   const ts=p.linspace(.02,.96,151);
   const neural=ts.map(t=>shockState(M,T,P,inverseOblique(M,t,models)[branch==='strong'?1:0],lim.theta*t));
   const reference=d.neuralOnly?[]:ts.map(t=>shockState(M,T,P,p.obliqueShock(M,lim.theta*t,g,branch).beta,lim.theta*t));
   add('branch','Selected shock branch',axes,reference,neural,'theta','beta','Both curves use the selected shock branch within the inverse network’s trained turn range.');
  }
  const ref=exp.chart?.series.find(s=>s.name==='Analytical reference'),ai=exp.chart?.series.find(s=>s.name==='Neural surrogate');
  const rows=s=>(s?.points??[]).map(([beta,theta])=>shockState(M,T,P,p.rad(beta),p.rad(theta))).filter(z=>Object.values(z).every(Number.isFinite));
  add('manifold','Shock-angle / deflection relations',axes,rows(ref),rows(ai),'beta','theta','Direct learned manifold at fixed inlet Mach, including both attached-shock branches.');
 }else if(id==='nozzle'&&pr.kind==='nozzle'){
  const rows=a=>axial((a?.points??[]).map(z=>({x:z.x,area:z.area,massFlow:z.massFlow,state:p.state(z.M,z.T,z.P,g,R)})));
  const axes={x:position,...dimAxes,entropy,area:axis('Cross-sectional area','A (cm²)'),mass:axis('Mass flow rate','ṁ (kg/s)')};
  add('profile','Axial flow profiles',axes,rows(r),rows(pr.nozzle),'x','pressure','Profiles reconstructed at each method’s shock section. The normal-shock jump is retained.');
  if(exp.chart?.xlabel.includes('Shock section')){
   add('shock','Internal-shock pressure manifold',{section:axis('Shock section','Aₛ/Aₜ'),back:axis('Back-pressure ratio','pᵦ/p₀')},
    ...['Analytical reference','Neural surrogate'].map(name=>(exp.chart.series.find(s=>s.name===name)?.points??[]).map(([section,back])=>({section,back}))),'section','back','Learned inverse pressure relation.');
  }
 }else if(id==='tube'&&pr.kind==='tube'){
  const ref=r.incident??r,reference=d.neuralOnly?null:tubePrediction(ref,x,ref.u,R);
  if(d.neuralOnly||reference.kind==='tube'){
   const left=Math.min(reference?.left??pr.left,pr.left),right=Math.max(reference?.right??pr.right,pr.right);
   add('initial','Initial-wave similarity profiles',{x:axis('Similarity coordinate x/t','x/t (m/s)'),...dimAxes},
    tubeRows(reference,left,right),tubeRows(pr,left,right),'x','pressure','Initial waves only, before wall interaction. Finite-tube reflections are not predicted by the network.');
  }
 }
 return output;
}
export function aiPlotChart(family,x,y,compare){
 const ax=family.axes[x],ay=family.axes[y];if(!ax||!ay)return null;
 const series=(name,rows,color,dash)=>({name,color,...(dash?{dash}:{}),points:rows.map(z=>[z[x],z[y]]).filter(z=>z.every(Number.isFinite))});
 const neural=series('Neural surrogate',family.neural,compare?colors[1]:colors[0],compare?'6 4':undefined),ref=series('Analytical reference',family.reference,colors[0]);
 if(!neural.points.length||(compare&&!ref.points.length))return null;
 const markers=family.markStations?[
  {name:'Inlet',x:neural.points[0][0],y:neural.points[0][1],...(compare?{color:colors[1]}:{})},
  {name:'Outlet',x:neural.points.at(-1)[0],y:neural.points.at(-1)[1],anchor:'end',...(compare?{color:colors[1]}:{})},
  ...(compare?[{x:ref.points[0][0],y:ref.points[0][1],color:colors[0]},{x:ref.points.at(-1)[0],y:ref.points.at(-1)[1],color:colors[0]}]:[])
 ]:undefined;
 // Single-method plots use the analytical plot's exact stroke convention.
 // Only the comparison adds the contrasting dashed stroke for the network.
 const title=family.key==='profile'&&x==='x'?ay.label+(family.markStations?' along the duct':' along the nozzle'):ay.label+' vs '+ax.label;
 return {title,xlabel:ax.axis,ylabel:ay.axis,zeroBaseline:false,series:compare?[ref,neural]:[neural],...(markers?{markers}:{})};
}
