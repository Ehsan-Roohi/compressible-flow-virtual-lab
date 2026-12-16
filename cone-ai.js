// Educational weak attached axisymmetric cone neural surrogate. Independent
// learned shock angle and normalized polar velocity profile; no ODE march.
import * as p from './physics.js';
import {cone} from './cone.js';
const G=1.4,R=287;
export const coneModelNames=['cone-shock','cone-field'];
export const coneTrainingBounds={mach:[1.8,4],theta:[7,20]};
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
export function coneNeuralProfile(x,models,mlp){
 const M=x.M,angle=x.thetaCone,c=p.rad(angle),mu=Math.asin(1/M);
 assert(x.bodyGeometry==='Cone'&&Math.abs(x.alpha??0)<1e-12,'The neural model supports only an axisymmetric cone at zero incidence.');
 assert(Number.isFinite(M)&&M>=1.8&&M<=4&&Number.isFinite(angle)&&angle>=7&&angle<=20,'Trained cone range: 1.8 ≤ freestream Mach ≤ 4 and 7° ≤ half-angle ≤ 20°. Use Analytical outside this range.');
 assert(models['cone-shock']&&models['cone-field'],'Trained cone model unavailable.');
 const beta=mu+Math.exp(mlp(models['cone-shock'],[M,Math.log(angle)])[0]);
 assert(beta>Math.max(mu,c)&&beta<Math.PI/2,'Predicted wave angle is outside the attached cone domain.');
 const shock=p.normalShock(M*Math.sin(beta),G),V=M/Math.sqrt(M*M+5);
 const v0=V*Math.cos(beta),w0=-V*Math.sin(beta)/shock.rho;
 const logFactorAtShock=mlp(models['cone-field'],[M,Math.log(angle),0])[1];
 const velocity=z=>{
  const [a,b]=mlp(models['cone-field'],[M,Math.log(angle),z]);
  return [v0+z*a,z===1?0:w0*(1-z)*Math.exp(b-logFactorAtShock*(1-z)**8)];
 };
 const iso=p.isentropic(M,G),T0=x.T1*iso.T0T;
 assert(Number.isFinite(x.p1)&&x.p1>0&&Number.isFinite(x.T1)&&x.T1>0,'Freestream pressure and temperature must be positive.');
 const freestream=p.state(M,x.T1,x.p1*1000,G,R);
 const at=z=>{
  const theta=beta+(c-beta)*z,[vr,vt]=velocity(z),v2=vr*vr+vt*vt;
  assert(vr>0&&vt<=1e-12&&v2>0&&v2<1,'The predicted conical velocity is nonphysical.');
  const m=Math.sqrt(5*v2/(1-v2)),T=T0/p.isentropic(m,G).T0T,
   pr=shock.p*((T/x.T1)/shock.T)**(G/(G-1)),rho=pr/(T/x.T1);
  return {theta,vr,vt,M:m,p:pr,T:T/x.T1,rho,u:m/M*Math.sqrt(T/x.T1),state:p.state(m,T,pr*x.p1*1000,G,R)};
 };
 const history=Array.from({length:121},(_,i)=>at(i/120)),surface=history.at(-1),post=history[0];
 let radialResidual=0,angularResidual=0;
 const n=120,h=.0001;
 for(let i=1;i<n;i++){
  const z=i/n,t=beta+(c-beta)*z,[v,w]=velocity(z),[vm,wm]=velocity(z-h),[vp,wp]=velocity(z+h),dv=(vp-vm)/(2*h*(c-beta)),dw=(wp-wm)/(2*h*(c-beta));
  const a=.2*(1-v*v-w*w);
  radialResidual=Math.max(radialResidual,Math.abs(dv-w));
  angularResidual=Math.max(angularResidual,Math.abs((a-w*w)*dw-v*w*w+a*(2*v+w/Math.tan(t))));
 }
 const stations=[{name:'Freestream',state:freestream},{name:'Behind shock',state:post.state},{name:'Cone surface',state:surface.state}];
 return {kind:'cone',scene:{kind:'cone',beta,thetaCone:c,thetaConeDeg:angle,history,surface,Mpost:post.M,freestream},
  stations,samples:history.map(z=>({x:p.deg(z.theta),state:z.state,...z})),radialResidual,angularResidual,
  note:'Axisymmetric conical similarity field · weak attached shock · zero incidence.'};
}
export function coneNeuralExperiment(d,models,mlp){
 const x=d.inputs,pr=coneNeuralProfile(x,models,mlp);
 const ai=pr.scene,aiShock=p.normalShock(x.M*Math.sin(ai.beta),G);
 const val=(label,exact,ai,unit='')=>({label,exact,ai,unit});
 function formatRows({result:r}){
  assert(!r||r.status==='ok'&&r.history?.length,'The numerical reference has no attached cone solution; use Analytical to inspect the physical limit.');
  const refShock=r?p.normalShock(x.M*Math.sin(r.beta),G):null;
  const rows=[val('Conical shock angle β',r?p.deg(r.beta):null,p.deg(ai.beta),'°'),val('Flow deflection across shock δ',r?p.deg(p.turnAngle(x.M,r.beta,G)):null,p.deg(p.turnAngle(x.M,ai.beta,G)),'°')];
  for(const [name,ref,z] of [['Behind shock',r?.history?.[0],ai.history[0]],['Cone surface',r?.surface,ai.surface]]){
   const a=ref?p.state(ref.M,ref.T*x.T1,ref.p*x.p1*1000,G,R):null,b=p.state(z.M,z.T*x.T1,z.p*x.p1*1000,G,R);
   for(const [label,k,u,s] of [['Mach number','M','',1],['Static pressure','p','kPa',1000],['Static temperature','T','K',1],['Density','rho','kg/m³',1],['Flow speed','u','m/s',1],['Stagnation pressure','p0','kPa',1000]])
    rows.push(val(name+' · '+label,a?a[k]/s:null,b[k]/s,u));
  }
  for(const [label,k] of [['Pressure ratio','p'],['Temperature ratio','T'],['Density ratio','rho']]){
   rows.push(val(label+' · shock',refShock?.[k]??null,aiShock[k]),val(label+' · cone surface',r?.surface?.[k]??null,ai.surface[k]));
  }
  rows.push(val('Stagnation-pressure ratio',refShock?.p0??null,aiShock.p0));
  return rows;
 }
 const residuals=[{label:'Radial ODE residual (max)',value:pr.radialResidual},{label:'Polar ODE residual (max)',value:pr.angularResidual},{label:'Surface tangency residual (imposed)',value:Math.abs(ai.surface.vt)}];
 return {title:'Axisymmetric cone · neural angular field',task:'Forward',modelKey:'Cone field',metrics:models['cone-field'].metrics,shockMetrics:models['cone-shock'].metrics,
  rows:formatRows(d),formatRows,inputs:[val('Freestream Mach M∞',x.M,x.M),val('Cone half-angle θc',x.thetaCone,x.thetaCone,'°')],prediction:pr,residuals,
  bounds:'Air; 1.8–4 freestream Mach; cone half-angle 7–20°; weak attached shock, zero incidence.',note:pr.note};
}

// An opt-in local benchmark measures the actual kernels on the same device.
// Exclude fetching weights, reference attachment-limit search, drawing and DOM.
export function benchmarkCone(x,models,mlp,{repeats=5,clock=()=>performance.now()}={}){
 const reference=()=>cone({M:x.M,thetaCone:x.thetaCone,gamma:G});
 const neural=()=>coneNeuralProfile(x,models,mlp);
 reference();neural();
 const rt=[],nt=[];
 const measure=(fn,arr)=>{const start=clock();fn();arr.push(clock()-start);};
 for(let i=0;i<repeats;i++)if(i%2===0){measure(reference,rt);measure(neural,nt);}else{measure(neural,nt);measure(reference,rt);}
 const median=a=>a.sort((x,y)=>x-y)[Math.floor(a.length/2)];
 const numericalMs=median(rt),neuralMs=median(nt);
 return {numericalMs,neuralMs,speedup:neuralMs>0?numericalMs/neuralMs:null,repeats};
}
