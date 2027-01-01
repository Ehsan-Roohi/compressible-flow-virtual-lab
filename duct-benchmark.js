// Independent, reproducible, same-output benchmarks for the single-duct labs.
// Training, model fetch, chart construction, display and CSV are untimed.
import * as p from './physics.js';
import {ductInputs,fannoInletMachModes} from './duct-input.js';
import {rayleighHeatFromInput} from './rayleigh-input.js';
import {ductProfile} from './duct-contours.js?v=20261231-measures';
import {ductNeuralContext,independentDuctExperiment,forwardDuct} from './ai-surrogates.js?v=20261231-measures';
const G=1.4,R=287,CP=G*R/(G-1);
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};
const wait=()=>new Promise(resolve=>setTimeout(resolve,0));
const refRatios=(id,M)=>id==='rayleigh'?p.rayleighRatios(M,G):p.fannoRatios(M,G);
const unknown=(id,x)=>id==='rayleigh'?['Heat transfer + Outlet Mach','Outlet Mach + stagnation temperatures'].includes(x.rayleighInput):Object.values(fannoInletMachModes).includes(x.fannoInput);

export function referenceDuct(id,raw,{profile=true,task='inverse'}={}){
 const ctx=ductNeuralContext(id,raw,{profile:false,charts:false});
 if(task==='forward')return refRatios(id,unknown(id,raw)?raw.targetMach:ctx.inlet.M);
 const x=ductInputs(id,ctx.inputs);
 // Known inlet already converted by the common raw-input normalization.
 // Unknown inlet is now obtained by the classical inverse.
 if(unknown(id,raw)&&raw.inletPressureType==='Stagnation pressure')x.p1/=p.isentropic(x.M1,G).p0p;
 const params={...x,p1:x.p1*1000,q:id==='rayleigh'?rayleighHeatFromInput(x):0,gamma:G,R};
 const r=id==='rayleigh'?p.rayleigh(params):p.fanno(params);
 assert(r.s2,'No steady outlet on the selected physical branch.');
 if(id==='rayleigh')r.heatAdded=params.q/1000;
 return {stations:[{name:'Inlet',state:r.s1},{name:'Outlet',state:r.s2}],...(profile?{samples:ductProfile(id,r,params)}:{})};
}
export function neuralDuct(id,raw,models,{profile=true,task='inverse'}={}){
 if(task==='forward'){
  const ctx=ductNeuralContext(id,raw,{profile:false,charts:false});
  return forwardDuct(id,unknown(id,raw)?raw.targetMach:ctx.inlet.M,models);
 }
 const exp=independentDuctExperiment(id,raw,models,{profile,charts:false});
 assert(exp.prediction?.stations?.length===2,'No finite neural endpoint prediction.');
 assert(!profile||exp.prediction.kind==='duct'&&exp.prediction.samples?.length===121,'No admissible complete neural field.');
 return exp.prediction;
}
export const batchSizes=[100,1000,10000];
export const batchSeed=20261216;
export function generateDuctCases(id,count,seed=batchSeed){
 assert(['rayleigh','fanno'].includes(id),'Batch benchmark supports Rayleigh and Fanno.');
 assert(batchSizes.includes(count),'Choose 100, 1000 or 10000 cases.');
 // Deterministic stratification over both branches, away from the sonic
 // singularity and learned interval edge. Cases depend ONLY on prescribed data.
 let st=seed>>>0;
 const rng=()=>{st=(Math.imul(st,1664525)+1013904223)>>>0;return st/4294967296;};
 return Array.from({length:count},(_,i)=>{
  const M1=i%2===0?.30+.50*rng():1.35+2.85*rng(),T1=230+420*rng(),p1=60+240*rng(),fraction=.08+.64*rng();
  const base={M1,T1,p1,gamma:G,R,fluid:'Air',ductProblem:'Single duct',velocityInput:'Mach number',temperatureInput:'Static temperature',inletPressureType:'Static pressure'};
  if(id==='rayleigh'){
   const T0=T1*p.isentropic(M1,G).T0T,qmax=CP*T0*(1/p.rayleighRatios(M1,G).T0-1)/1000;
   return {...base,rayleighInput:'Heat transfer',q:qmax*fraction};
  }
  return {...base,fannoInput:'Friction length',frictionInput:'Dimensionless',lambda:p.fannoRatios(M1,G).F*fraction};
 });
}
const props=['M','p','T','rho','u','p0','T0'];
const relative=(a,b)=>Math.abs(a-b)/Math.max(Math.abs(a),1e-12);
function residual(id,x,pred){
 const a=pred.stations[0].state,b=pred.stations[1].state,c=p.conservation(a,b,G,R,id==='rayleigh'?x.q*1000:0);
 // A Fanno wall exerts force, so the inviscid momentum-flux difference
 // is not a conservation residual; only mass and total enthalpy are used.
 return Math.max(c.mass,c.energy,...(id==='rayleigh'?[c.momentum]:[]));
}
export async function runDuctBatch(id,models,{count=1000,profile=false,seed=batchSeed,clock=()=>performance.now(),yieldControl=wait,onProgress=()=>{},cancelled=()=>false}={}){
 const cases=generateDuctCases(id,count,seed),results=[],err=Object.fromEntries(props.map(k=>[k,{sum:0,max:0}]));
 let classicalMs=0,neuralMs=0,maxClassicalClosure=0,maxNeuralClosure=0,fieldMachMax=0;
 const ref=x=>referenceDuct(id,x,{profile}),net=x=>neuralDuct(id,x,models,{profile});
 // Warm both paths on identical cases; not part of any timed sample.
 for(const x of cases.slice(0,2)){ref(x);net(x);}
 const chunk=profile?8:32;
 for(let start=0;start<count;start+=chunk){
  await yieldControl();
  if(cancelled())throw Error('Batch cancelled.');
  const group=cases.slice(start,start+chunk),reference=[],neural=[];
  const timed=(fn,out)=>{const t=clock();for(const x of group){try{out.push({value:fn(x)});}catch(e){out.push({error:e.message});}}return Math.max(0,clock()-t);};
  if((start/chunk)%2){neuralMs+=timed(net,neural);classicalMs+=timed(ref,reference);}
  else{classicalMs+=timed(ref,reference);neuralMs+=timed(net,neural);}
  group.forEach((x,i)=>{
   const ar=reference[i],nr=neural[i],row={case:start+i+1,M1:x.M1,T1:x.T1,p1:x.p1,q:x.q,lambda:x.lambda,referenceError:ar.error??'',neuralError:nr.error??''};
   if(ar.value&&nr.value){
    const a=ar.value.stations[1].state,b=nr.value.stations[1].state;
    for(const k of props){const e=relative(a[k],b[k]);err[k].sum+=e;err[k].max=Math.max(err[k].max,e);row[k+'_reference']=a[k];row[k+'_neural']=b[k];}
    row.referenceClosure=residual(id,x,ar.value);row.neuralClosure=residual(id,x,nr.value);
    maxClassicalClosure=Math.max(maxClassicalClosure,row.referenceClosure);
    maxNeuralClosure=Math.max(maxNeuralClosure,row.neuralClosure);
    if(profile){row.fieldMachMax=Math.max(...ar.value.samples.map((z,j)=>relative(z.state.M,nr.value.samples[j].state.M)));fieldMachMax=Math.max(fieldMachMax,row.fieldMachMax);}
   }
   results.push(row);
  });
  onProgress(Math.min(start+chunk,count),count);
 }
 const comparable=results.filter(r=>!r.referenceError&&!r.neuralError).length;
 return {id,count,seed,profile,classicalMs,neuralMs,speedup:comparable===count&&classicalMs>0&&neuralMs>0?classicalMs/neuralMs:null,
  classicalAccepted:results.filter(r=>!r.referenceError).length,neuralAccepted:results.filter(r=>!r.neuralError).length,comparable,
  error:Object.fromEntries(props.map(k=>[k,{mean:comparable?err[k].sum/comparable:null,max:comparable?err[k].max:null}])),
  maxClassicalClosure:comparable?maxClassicalClosure:null,maxNeuralClosure:comparable?maxNeuralClosure:null,fieldMachMax:profile&&comparable?fieldMachMax:null,rows:results};
}
export function batchCSV(result){
 const keys=['case','M1','T1','p1',result.id==='rayleigh'?'q':'lambda','referenceError','neuralError',...props.flatMap(k=>[k+'_reference',k+'_neural']),'referenceClosure','neuralClosure',...(result.profile?['fieldMachMax']:[])];
 const cell=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 // The metadata is constant across exported cases, convenient for analysis.
 const header=['seed','profile','classical_total_ms','neural_total_ms',...keys];
 return [header.map(cell).join(','),...result.rows.map(r=>[result.seed,result.profile,result.classicalMs,result.neuralMs,...keys.map(k=>r[k])].map(cell).join(','))].join('\r\n');
}
