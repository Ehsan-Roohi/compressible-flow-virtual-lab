// Independently trained moderate-heating networks for constant-area ducts.
// Inputs are dimensionless cumulative friction and heating; only Mach is
// learned. All dimensional states come from the prescribed inlet and local T0.
import * as p from './physics.js';
import {ductHeatingModes,ductHeatInputs,ductFrictionInputs} from './heated-friction-duct.js?v=20261231-measures';
const G=1.4,R=287,CP=G*R/(G-1),LIMIT=.55;
export const heatedModelNames=['heated-sub-flux','heated-sub-wall','heated-sup-flux','heated-sup-wall'];
const fail=message=>{throw Error(message);};
const finitePositive=(v,label)=>{if(!Number.isFinite(v)||v<=0)fail(label+' must be positive.');return v;};
export function heatedNetworkInputs(x){
 const M=finitePositive(x.M1,'Inlet Mach'),sub=M<1;
 if(!(sub?M>=.3&&M<=.8:M>=1.3&&M<=4))fail('Trained inlet Mach ranges: 0.3–0.8 (subsonic) or 1.3–4 (supersonic). Use Analytical for other values.');
 const iso=p.isentropic(M,G);
 const T=finitePositive(x.T1,'Inlet temperature')/(x.temperatureInput==='Stagnation temperature'?iso.T0T:1);
 const P=finitePositive(x.p1,'Inlet pressure')*1000/(x.inletPressureType==='Stagnation pressure'?iso.p0p:1);
 const a=p.state(M,T,P,G,R),wall=x.heatedDuctModel!==ductHeatingModes.uniform;
 const lambda=x.heatedFrictionInput===ductFrictionInputs.parameter?x.heatedFrictionParameter:
   (x.frictionConvention==='Fanning'?4:1)*x.frictionFactor*finitePositive(x.ductLength,'Duct length')/finitePositive(x.hydraulicDiameter,'Hydraulic diameter');
 if(!Number.isFinite(lambda)||lambda<0)fail('A finite nonnegative friction parameter is required.');
 const tw=wall?(x.heatedWallInput===ductHeatInputs.wallTemperature?x.heatedWallTemperature:x.heatedWallRatio*a.T0):null;
 const q=wall?null:(x.heatedFluxInput===ductHeatInputs.perLength?x.heatedHeatRate*finitePositive(x.ductLength,'Duct length'):x.heatedTotalHeat)*1000;
 const wallRatio=wall?finitePositive(tw,'Wall temperature')/a.T0:null;
 if(wall?wallRatio<1-1e-12:!Number.isFinite(q)||q<0)fail('This first neural model supports heating, not cooling. Use Analytical for cooling.');
 const heatAt=z=>wall?Math.max(0,wallRatio-1)*(-Math.expm1(-lambda*z/2)):q*z/(CP*a.T0);
 const F=p.fannoRatios(M,G).F,H=1/p.rayleighRatios(M,G).T0-1;
 const features=z=>{
  const f=lambda*z/F,h=heatAt(z)/H,total=f+h;
  return [M,total,total>0?f/total:0];
 };
 const budget=features(1)[1];
 if(!Number.isFinite(budget)||budget>LIMIT+1e-12)fail('Combined heating/friction lies outside the trained nonchoking domain (normalized budget ≤ 0.55). Reduce heat or friction, or use Analytical.');
 return {a,wall,tw,lambda,heatAt,features,budget,key:'heated-'+(sub?'sub':'sup')+'-'+(wall?'wall':'flux')};
}
export function heatedNeuralProfile(x,models,mlp){
 const v=heatedNetworkInputs(x),{a,features,key,heatAt,lambda,wall}=v;
 if(!models[key])fail('Trained heat-and-friction model unavailable.');
 const mass=a.rho*a.u;
 const samples=Array.from({length:121},(_,i)=>{
  const z=i/120,[M,t,mix]=features(z);
  if(i===0||t===0)return {x:z,state:a};
  const m=M*Math.exp(t*mlp(models[key],[M,t,mix])[0]);
  if(!Number.isFinite(m)||m<=0||(M<1?m>=1:m<=1))fail('Neural profile leaves the trained Mach branch. Use Analytical.');
  const T=a.T0*(1+heatAt(z))/p.isentropic(m,G).T0T,u=m*Math.sqrt(G*R*T);
  return {x:z,state:p.state(m,T,mass*R*T/u,G,R)};
 });
 const b=samples.at(-1).state,heatAdded=CP*(b.T0-a.T0)/1000;
 const momentum=s=>s.p+s.rho*s.u*s.u,dynamic=s=>s.rho*s.u*s.u;
 let drag=0,momentumResidual=0;
 for(let i=1;i<samples.length;i++){
  const s=samples[i],prev=samples[i-1];
  drag+=lambda/4*(dynamic(s.state)+dynamic(prev.state))*(s.x-prev.x);
  momentumResidual=Math.max(momentumResidual,Math.abs((momentum(s.state)-momentum(a)+drag)/momentum(a)));
 }
 const massResidual=Math.max(...samples.map(z=>Math.abs(z.state.rho*z.state.u/mass-1)));
 const energyResidual=Math.max(...samples.map(z=>Math.abs(z.state.T0/(a.T0*(1+heatAt(z.x)))-1)));
 const note=wall?'Constant wall temperature; heat transfer follows the Reynolds analogy.':'Uniform heat transfer per unit duct length.';
 return {...v,b,heatAdded,samples,stations:[{name:'Inlet',x:0,state:a},{name:'Outlet',x:1,state:b}],note,momentumResidual,massResidual,energyResidual};
}
export function heatedNeuralExperiment(d,models,mlp){
 const n=heatedNeuralProfile(d.inputs,models,mlp);
 const {a,b,samples,stations,key,lambda,heatAdded,note}=n;
 const val=(label,exact,ai,unit='')=>({label,exact,ai,unit});
 function formatRows({result:r}){
  if(r&&(!r.s2||r.status!=='ok'))fail('The reference does not reach the outlet on a continuous branch. Use Analytical to inspect the physical limit.');
  return [...[
   ['Mach number','M','',1],['Static pressure','p','kPa',1000],['Static temperature','T','K',1],
   ['Density','rho','kg/m³',1],['Flow speed','u','m/s',1],['Stagnation pressure','p0','kPa',1000],['Stagnation temperature','T0','K',1]
  ].map(([label,k,u,s])=>val('Outlet '+label,r?r.s2[k]/s:null,b[k]/s,u)),
  ...[['Static-pressure ratio p₂/p₁','p'],['Static-temperature ratio T₂/T₁','T'],['Density ratio ρ₂/ρ₁','rho'],
      ['Stagnation-pressure ratio p₀₂/p₀₁','p0'],['Stagnation-temperature ratio T₀₂/T₀₁','T0']].map(([l,k])=>val(l,r?r.s2[k]/r.s1[k]:null,b[k]/a[k])),
  val('Net heat transfer',r?.heatAdded??null,heatAdded,'kJ/kg')];
 }
 const [M,budget,share]=n.features(1);
 const inputs=[val('Inlet Mach M₁',M,M),val('Cumulative normalized budget',budget,budget),val('Friction share',share,share)];
 const residuals=[{label:'Maximum relative momentum residual',value:n.momentumResidual,unit:''},
  {label:'Maximum relative mass residual',value:n.massResidual,unit:''},{label:'Maximum relative energy residual',value:n.energyResidual,unit:''}];
 return {title:'Simultaneous heat and friction · neural axial solution',task:'Forward',modelKey:'Heat + friction',metrics:models[key].metrics,inputs,rows:formatRows(d),formatRows,residuals,
  bounds:'Air; 0.3–0.8 or 1.3–4 inlet Mach; moderate heating; normalized budget ≤ 0.55.',note,
  prediction:{kind:'duct',process:'heat-friction',samples,stations,note,heatAdded,frictionLength:lambda},
 };
}
