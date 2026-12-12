import {formatFigure} from './display-precision.js?v=20261212-display-precision';
import {contourColor} from './contour-raster.js?v=20261117-closed-piston';
import {gas, positive, requireValue} from './numerics.js';
import {normalShock,state} from './physics.js';
import {pistonShockJump,solvePistonShocks} from './piston-shocks.js?v=20261212-display-precision';
import {solveValveClosure} from './valve-closure.js';
import {solveTube,tubeExpansionSound,tubeSimilarityProfile,tubeShockSpeedMode,postShockMachRows} from './tube-input.js?v=20261208-tube-mach-frames';
import {endSelection,hasOpenEnd,closedEnd} from './tube-boundary-preview.js?v=20261201-shock-tube-gases';
import {solveTubeContact,tubeContactState} from './tube-contact.js?v=20261201-full-two-gas-tube';
import {mixedTubeFace,simulateMixedTube} from './tube-multigas.js?v=20261201-full-two-gas-tube';
import {writeHllcFlux} from './tube-flux.js';

export const finiteTubeMode = 'Finite tube · closed ends';
export const finiteTubeFields = [
 {key:'tubeDomain',label:'Tube model',value:'Before wall reflections',options:['Before wall reflections',finiteTubeMode]},
 {key:'finiteDriverLength',label:'Driver length',value:4,min:.1,max:20,step:.1,unit:'m'},
 {key:'finiteDrivenLength',label:'Driven length',value:6,min:.1,max:20,step:.1,unit:'m'},
 {key:'finiteValveLength',label:'Initial valve tube length',value:6,min:.1,max:100000,sliderMax:30,step:.1,unit:'m'},
 {key:'finiteEndTime',label:'Simulation end time',value:30,min:1,max:100,step:1,unit:'ms'},
 {key:'finiteCells',label:'Computational cells',value:600,min:160,max:1200,step:20,unit:'cells',help:'Number of cells used to divide the gas along the tube. More cells resolve wave fronts more sharply and take longer to compute.'}
];

export const closedPistonMode='Finite tube · closed far end';
export const closedPistonFields=[
 {key:'pistonDomain',label:'Piston tube model',value:'Before shock catch-up',options:['Before shock catch-up',closedPistonMode]},
 {key:'pistonTubeLength',label:'Initial tube length',value:6,min:.1,max:100000,sliderMax:30,step:.1,unit:'m'}
];

export const sinusoidalExperiment='Sinusoidal piston';
export const sinusoidalFields=[
 {key:'pistonEpsilon',label:'Velocity amplitude / initial sound speed ε',value:.01,min:.0001,max:.3,step:.001,unit:'ε'},
 {key:'pistonFrequency',label:'Piston frequency',value:100,min:.1,max:10000,step:1,unit:'Hz'},
 {key:'pistonCycles',label:'Number of cycles',value:1,min:1,max:20,step:1,unit:'cycles'}
];

export function sinusoidalPosition(motion,t){
 const phase=motion.omega*Math.min(Math.max(0,t),motion.duration);
 return motion.amplitude/motion.omega*(1-Math.cos(phase));
}

export function sinusoidalVelocity(motion,t){
 return t>0&&t<motion.duration?motion.amplitude*Math.sin(motion.omega*t):0;
}

export function sinusoidalReference(r,x,t){
 const retarded=t-x/r.a1;
 const u=sinusoidalVelocity(r.motion,retarded);
 return {u,p:r.initialPressure+r.initialDensity*r.a1*u};
}

// C− characteristics are straight in the initial centered simple wave.
export function expansionRaySpeeds({head,tail}){
 return Array.from({length:6},(_,i)=>head+(tail-head)*(i+1)/7);
}

function wallReflection(incident,gamma,R){
 const a2=Math.sqrt(gamma*R*incident.T2);
 const q=(gamma+1)*incident.u/(4*a2);
 const mach=q+Math.hypot(1,q),jump=normalShock(mach,gamma);
 return {mach,speed:mach*a2-incident.u,p:incident.p*jump.p,T:incident.T2*jump.T,rho:incident.rho2*jump.rho,pressureRatio:jump.p,temperatureRatio:jump.T};
}

// Conservative finite-volume update. The HLLC flux is evaluated in each
// face's frame. A piston moves the left wall and deforms the mesh uniformly.
function simulate(x,left,right,end,gamma,R,motion){
 const n=x.finiteCells, size=3*n, gm=gamma-1;
 let dx=(right-left)/n, pistonWork=0;
 const initialVelocity=x.tubeInitialVelocity??0;
 let U=new Float64Array(size), next=new Float64Array(size);
 const flux=new Float64Array(size+3), rho=new Float64Array(n), u=new Float64Array(n);
 const p=new Float64Array(n), a=new Float64Array(n);
 const rhoL=x.p4*1000/(R*x.T4),rhoR=x.p1*1000/(R*x.T1);
 const centers=Array.from({length:n},(_,i)=>left+(i+.5)*dx);
 for(let i=0;i<n;i++){
  const fraction=Math.min(1,Math.max(0,-(left+i*dx)/dx));
  U[3*i]=fraction*rhoL+(1-fraction)*rhoR;
  U[3*i+1]=U[3*i]*initialVelocity;
  U[3*i+2]=(fraction*x.p4+(1-fraction)*x.p1)*1000/gm+.5*U[3*i]*initialVelocity**2;
 }
 const totals=V=>{
  let mass=0,energy=0;
  for(let i=0;i<size;i+=3){mass+=V[i];energy+=V[i+2];}
  return {mass:mass*dx,energy:energy*dx};
 };
 const initial=totals(U), frames=[];
 let t=0,steps=0;
 const intervals=motion?.sinusoidal?240:end>10?300:120;
 for(let frame=0;frame<=intervals;frame++){
  const target=end*(frame/intervals);
  while(t<target){
   requireValue(++steps<=40000,'Simulation exceeds the step budget. Reduce the end time or grid resolution.');
   let wallSpeed=motion?.sinusoidal?sinusoidalVelocity(motion,t):motion?(t<motion.delay?motion.speed1:motion.speed2):0;
   const switchTime=motion?.sinusoidal?(t<motion.duration?motion.duration:Infinity):motion&&t<motion.delay?motion.delay:Infinity;
   const stepEnd=Math.min(target,switchTime);
   let maxSpeed=0;
   for(let i=0;i<n;i++){
    rho[i]=U[3*i];u[i]=U[3*i+1]/rho[i];p[i]=gm*(U[3*i+2]-.5*rho[i]*u[i]**2);
    a[i]=Math.sqrt(gamma*p[i]/rho[i]);
    maxSpeed=Math.max(maxSpeed,Math.abs(u[i]-wallSpeed*(1-i/n))+a[i]);
   }
   const plannedDt=motion?.sinusoidal?Math.min(.4*dx/(maxSpeed+2*motion.amplitude),stepEnd-t,Math.PI/(100*motion.omega)):null;
   if(motion?.sinusoidal)wallSpeed=(sinusoidalPosition(motion,t+plannedDt)-sinusoidalPosition(motion,t))/plannedDt;
   for(let j=0;j<=n;j++){
    const l=Math.max(0,j-1), r=Math.min(n-1,j), k=3*j;
    const w=wallSpeed*(1-j/n),dL=rho[l],dR=rho[r];
    const vL=j===0?w-u[l]:u[l]-w,vR=j===n?-u[r]:u[r]-w;
    const pL=p[l],pR=p[r];
    const eL=w===0?U[3*l+2]:pL/gm+.5*dL*vL**2;
    const eR=w===0?U[3*r+2]:pR/gm+.5*dR*vR**2;
    writeHllcFlux(flux,k,dL,vL,pL,eL,a[l],dR,vR,pR,eR,a[r]);
   }
   flux[0]=flux[size]=0;
   flux[2]=wallSpeed*flux[1];flux[size+2]=0;
   if(wallSpeed!==0){
    for(let j=1;j<n;j++){
     const k=3*j,w=wallSpeed*(1-j/n);
     flux[k+2]+=w*flux[k+1]+.5*w*w*flux[k];
     flux[k+1]+=w*flux[k];
    }
   }
   let dt=plannedDt??Math.min(.45*dx/maxSpeed,stepEnd-t),valid=false,nextDx=dx;
   for(let attempt=0;attempt<12;attempt++){
    nextDx=dx-wallSpeed*dt/n;
    const scale=dt/dx,volumeRatio=dx/nextDx;
    for(let i=0;i<size;i++)next[i]=(U[i]-scale*(flux[i+3]-flux[i]))*volumeRatio;
    valid=true;
    for(let i=0;i<size;i+=3){
     if(!(next[i]>0&&next[i+2]>.5*next[i+1]**2/next[i]&&Number.isFinite(next[i+2]))){valid=false;break;}
    }
    if(valid)break;
    dt/=2;
   }
   requireValue(valid&&dt>0,'Numerical step could not preserve a physical gas state.');
   pistonWork+=dt*flux[2];dx=nextDx;
   t=dt===stepEnd-t?stepEnd:t+dt;
   [U,next]=[next,U];
  }
  const pressure=[],density=[],velocity=[];
  for(let i=0;i<size;i+=3){
   const d=U[i],v=U[i+1]/d;
   density.push(d);velocity.push(v);pressure.push(gm*(U[i+2]-.5*d*v*v));
  }
  frames.push({time:target,left:motion?Math.max(left,right-n*dx):left,pressure,density,velocity});
 }
 const final=totals(U);
 return {frames,centers,steps,pistonWork,massPerArea:initial.mass,checks:{mass:Math.abs(final.mass/initial.mass-1),energy:Math.abs(final.energy-initial.energy-pistonWork)/(initial.energy+pistonWork)}};
}

function reflectedShockPosition(right,reflection,time){
 return right-reflection.speed*(time-reflection.start);
}

function analyticalTubeFrames(x,incident,driver,left,right,end,reflection,interaction){
 const sample=tubeSimilarityProfile(x,incident,driver);
 const centers=Array.from({length:x.finiteCells},(_,i)=>left+(right-left)*(i+.5)/x.finiteCells);
 const frames=Array.from({length:121},(_,i)=>{
  const time=end*(i/120),pressure=[],density=[],velocity=[];
  const elapsed=interaction?time-interaction.start:0;
  const interactionHead=elapsed>0?interaction.x+interaction.left.head*elapsed:Infinity;
  const shock=elapsed<=0&&reflection&&time>=reflection.start?reflectedShockPosition(right,reflection,time):Infinity;
  for(const position of centers){
   const xi=time>0?position/time:position<0?-Infinity:Infinity;
   const state=position>=interactionHead
    ?tubeContactState(interaction,(position-interaction.x)/elapsed)
    :position>=shock?reflection:sample(xi);
   const {p,rho,u}=state;
   pressure.push(p);density.push(rho);velocity.push(u);
  }
  return {time,left,pressure,density,velocity};
 });
 const checks={contactVelocity:Math.abs(incident.residual)/Math.max(incident.a1,incident.a4)};
 if(interaction)checks.interactionVelocity=Math.abs(interaction.velocityResidual)/Math.max(interaction.left.before.a,interaction.right.before.a);
 return {frames,centers,massPerArea:right*sample(Infinity).rho-left*sample(-Infinity).rho,checks};
}

export function solveFiniteTube(raw){
 const {inputs:x,result:incident,driverGas}=solveTube(raw);
 const {gamma,R,cp}=gas(x.gamma??1.4,x.R??287);
 for(const [v,label] of [[x.finiteDriverLength,'Driver length'],[x.finiteDrivenLength,'Driven length'],[x.finiteEndTime,'End time']])positive(v,label);
 requireValue(x.finiteEndTime<=100,'Set the simulation end time to 100 ms or less.');
 requireValue(Number.isInteger(x.finiteCells)&&x.finiteCells>=160&&x.finiteCells<=1200,'Use an integer grid size from 160 to 1200 cells.');
 const left=-x.finiteDriverLength,right=x.finiteDrivenLength;
 const mixedGas=driverGas.gamma!==gamma||driverGas.R!==R;
 const mixedNumerical=mixedGas&&!hasOpenEnd(x);
 const analyticalPreview=mixedGas&&!mixedNumerical;
 const arrival=speed=>speed<0?left/speed:speed>0?right/speed:Infinity;
 const firstArrival=Math.min(arrival(incident.head),arrival(incident.shockSpeed));
 const stationary=incident.initialVelocity===0;
 const reflected=stationary&&(!analyticalPreview||endSelection(x).right===closedEnd)?wallReflection(incident,gamma,R):null;
 const wallTime=stationary?right/incident.shockSpeed:null, driverWallTime=stationary?left/incident.head:null;
 const contactTime=reflected?(right+reflected.speed*wallTime)/(incident.u+reflected.speed):null;
 const reflectionAllowed=mixedGas&&reflected&&wallTime<driverWallTime;
 const requestedEnd=x.finiteEndTime/1000;
 let analyticalEnd=reflectionAllowed?Math.min(contactTime,driverWallTime):firstArrival;
 let contactInteraction=null;
 if(reflectionAllowed&&contactTime<Math.min(requestedEnd,driverWallTime)){
  const position=incident.contact*contactTime;
  const interaction=solveTubeContact(
   {p:incident.p,rho:incident.rho3,u:incident.u,gamma:driverGas.gamma},
   {p:reflected.p,rho:reflected.rho,u:0,gamma});
  const leftSpeed=interaction.left.head,rightSpeed=interaction.right.head;
  const tailEncounter=leftSpeed<incident.tail?contactTime+(position-incident.tail*contactTime)/(incident.tail-leftSpeed):Infinity;
  const leftArrival=leftSpeed<0?contactTime+(left-position)/leftSpeed:Infinity;
  const rightArrival=rightSpeed>0?contactTime+(right-position)/rightSpeed:Infinity;
  analyticalEnd=Math.min(driverWallTime,tailEncounter,leftArrival,rightArrival);
  contactInteraction={...interaction,start:contactTime,x:position};
 }
 const referenceEnd=mixedGas?Math.min(requestedEnd,analyticalEnd):stationary?Math.min(contactTime,driverWallTime):0;
 const end=analyticalPreview?referenceEnd:requestedEnd;
 const analyticalReflection=reflectionAllowed&&referenceEnd>wallTime?{...reflected,start:wallTime,u:0}:null;
 const domain=mixedNumerical?simulateMixedTube(x,left,right,end,driverGas,{gamma,R})
  :analyticalPreview?analyticalTubeFrames(x,incident,driverGas,left,right,end,analyticalReflection,contactInteraction)
  :simulate(x,left,right,end,gamma,R);
 const trajectory=(name,t0,x0,speed,stop,color,dash)=>{
  const last=Math.min(end,stop);
  return {name,color,legendColor:color==='#fff'?'#627586':color,dash,hideLegend:last<t0,points:last>=t0?[[x0,t0*1000],[x0+(last-t0)*speed,last*1000]]:[]};
 };
 const firstContactEnd=contactInteraction?.start??referenceEnd;
 const contactWaves=contactInteraction?[['Driver',contactInteraction.left],['Driven',contactInteraction.right]]:[];
 const interactionSeries=contactWaves.flatMap(([label,wave])=>{
  const {start,x}=contactInteraction;
  if(wave.type==='Shock')return [trajectory(`${label}-side shock after contact`,start,x,wave.head,referenceEnd,'#fff')];
  if(wave.type==='No wave')return [];
  return [
   trajectory(`${label}-side expansion head after contact`,start,x,wave.head,referenceEnd,'#fff','1 4'),
   trajectory(`${label}-side expansion tail after contact`,start,x,wave.tail,referenceEnd,'#fff','6 3 1 3')
  ];
 });
 // Example 13 places the sample 3 m downstream of the diaphragm.
 const sample=x.bookExample==='7–13'&&right>=3?3:null;
 const shockSample=sample===null?null:sample/incident.shockSpeed;
 const contactSample=sample===null?null:sample/incident.u;
 const sampleValid=sample!==null&&stationary&&contactSample<=referenceEnd;
 const chart={title:contactInteraction&&!mixedNumerical?'Shock–contact interaction · pressure in the x–t plane':analyticalPreview&&!analyticalReflection?'Initial waves · pressure in the x–t plane':'Wave reflections · pressure in the x–t plane',xlabel:'Position from diaphragm x (m)',ylabel:'Time t (ms)',
  series:[
   {name:'Domain',hideLegend:true,points:[[left,0],[right,end*1000]],width:0},
   ...(stationary||analyticalPreview?[trajectory('Incident shock',0,0,incident.shockSpeed,mixedGas&&!analyticalReflection?referenceEnd:Math.min(wallTime,driverWallTime),'#fff'),
   ...(!mixedNumerical?[trajectory('Contact surface',0,0,incident.u,firstContactEnd,'#fff','8 4')]:[]),
   ...(!mixedGas||analyticalReflection?[trajectory('Reflected shock',wallTime,right,-reflected.speed,firstContactEnd,'#fff')]:[]),
   trajectory('Expansion head',0,0,incident.head,referenceEnd,'#fff','1 4'),
   trajectory('Expansion tail',0,0,incident.tail,referenceEnd,'#fff','6 3 1 3')]:[]),
   ...(contactInteraction?[
    ...(!mixedNumerical?[trajectory('Contact after interaction',contactInteraction.start,contactInteraction.x,contactInteraction.u,referenceEnd,'#fff','8 4')]:[]),
    ...interactionSeries
   ]:[]),
   ...(mixedNumerical?[{name:'Material contact · numerical',color:'#fff',legendColor:'#627586',dash:'8 4',
    points:domain.frames.map(frame=>[frame.contact,frame.time*1000])}]:[]),
   ...(sample===null?[]:[trajectory('Sample · 3 m',0,sample,0,end,'#ffd06b','4 3')])
  ]};
 const specifiedShockSpeed=x.tubeInput===tubeShockSpeedMode;
 const rows=[
  ['Incident shock speed',incident.shockSpeed,'m/s'],['Incident pressure ratio',incident.p2p1,'p₂/p₁'],
  ['Incident temperature ratio',incident.T2/x.T1,'T₂/T₁'],
  ['Incident density ratio',incident.rho2/(x.p1*1000/(R*x.T1)),'ρ₂/ρ₁'],
  ['Contact surface speed',incident.u,'m/s'],
  ...postShockMachRows('Mach behind incident shock',incident.initialVelocity,incident.u,Math.sqrt(gamma*R*incident.T2)),
  ['Initial gas velocity · laboratory',incident.initialVelocity,'m/s'],
  ['Gas velocity behind incident shock',incident.u,'m/s'],
  ...(specifiedShockSpeed?[['Pressure behind incident shock',incident.p/1000,'kPa']]:[]),
  ['Temperature behind incident shock',incident.T2,'K'],
  ['Incident shock Mach · relative to upstream gas',incident.Ms],
  ...(reflected?[
   ['Reflected shock speed · upstream',reflected.speed,'m/s'],['Reflected shock Mach · relative to zone 2',reflected.mach],
   ['Reflected pressure ratio',reflected.pressureRatio,'p₅/p₂'],
   ['Reflected temperature ratio',reflected.temperatureRatio,'T₅/T₂'],
   ...postShockMachRows('Mach behind reflected shock',incident.u,0,Math.sqrt(gamma*R*reflected.T)),
   ['Pressure behind reflected shock',reflected.p/1000,'kPa'],
   ['Temperature behind reflected shock',reflected.T,'K']
  ]:[]),
  ['Expansion head speed · laboratory',incident.head,'m/s'],
  ['Expansion tail speed · laboratory',incident.tail,'m/s'],
  ['Expansion pressure ratio',incident.p/(x.p4*1000),'p₃/p₄'],
  ['Expansion temperature ratio',incident.T3/x.T4,'T₃/T₄'],
  ['Expansion density ratio',incident.rho3/(x.p4*1000/(driverGas.R*x.T4)),'ρ₃/ρ₄'],
  ['Expansion fan · Δh₀',(driverGas.cp*(incident.T3-x.T4)+(incident.u**2-incident.initialVelocity**2)/2)/1000,'kJ/kg'],
  ...(mixedGas?[
   ['Initial pressure ratio',x.p4/x.p1,'p₄/p₁'],['Required driver pressure',x.p4,'kPa'],
   ...(!specifiedShockSpeed?[['Contact pressure',incident.p/1000,'kPa']]:[]),['Expanded driver T₃',incident.T3,'K']
  ]:[]),
  ...(stationary?[
   ['Incident shock reaches driven wall · estimate',wallTime*1000,'ms'],['Expansion head reaches driver wall',driverWallTime*1000,'ms']
  ]:[]),
  ...(reflected?[['Reflected shock meets contact · first-wave estimate',contactTime*1000,'ms']]:[]),
  ...(contactInteraction?[
   ['Contact interaction · position',contactInteraction.x,'m'],
   ['Contact interaction · pressure',contactInteraction.p/1000,'kPa'],
   ['Contact interaction · velocity',contactInteraction.u,'m/s'],
   ...contactWaves.flatMap(([label,wave])=>{
    if(wave.type==='No wave')return [];
    const side=`Contact interaction · ${label.toLowerCase()}-side`;
    const {before,after}=wave;
    const dh0=(before.gamma/(before.gamma-1)*(after.p/after.rho-before.p/before.rho)+(after.u**2-before.u**2)/2)/1000;
    if(wave.type==='Shock')return [
     [`${side} shock speed`,wave.head,'m/s'],
     ...postShockMachRows(`${side} Mach behind shock`,before.u,after.u,Math.sqrt(before.gamma*after.p/after.rho)),
     [`${side} shock · Δh₀`,dh0,'kJ/kg']
    ];
    return [
     [`${side} expansion head speed`,wave.head,'m/s'],[`${side} expansion tail speed`,wave.tail,'m/s'],
     [`${side} expansion · Δh₀`,dh0,'kJ/kg']
    ];
   })
  ]:[]),
  ...(sample===null?[]:[['Sample position from diaphragm',sample,'m']]),
  ...(sampleValid?[
   ['Incident shock reaches sample · analytical',shockSample*1000,'ms'],
   ['Contact surface reaches sample · analytical',contactSample*1000,'ms'],
   ['Time between shock and contact at sample',(contactSample-shockSample)*1000,'ms']
  ]:[]),
  ['Initial gas mass per unit area',domain.massPerArea,'kg/m²'],
  ...(analyticalPreview?[['Displayed time',end*1000,'ms']]:[['Simulated time',end*1000,'ms'],['Numerical time steps',domain.steps]])
 ];
 const h02=(cp*incident.T2+.5*incident.u**2)/1000;
 const h01=(cp*x.T1+.5*incident.initialVelocity**2)/1000;
 const h05=reflected?cp*reflected.T/1000:0;
 rows.push(
  ['Incident shock · h₀ ahead',h01,'kJ/kg'],['Incident shock · h₀ behind',h02,'kJ/kg'],
  ['Incident shock · Δh₀',h02-h01,'kJ/kg'],
  ...(reflected?[
   ['First reflected shock · h₀ ahead',h02,'kJ/kg'],['First reflected shock · h₀ behind',h05,'kJ/kg'],
   ['First reflected shock · Δh₀',h05-h02,'kJ/kg']
  ]:[])
 );
 return {inputs:x,result:{status:'ok',finiteTube:true,mixedNumerical,analyticalPreview,analyticalReflection,contactInteraction,left,right,end,gamma,R,cp,driverGas,incident,reflected,
  sample,wallTime,driverWallTime,contactTime,referenceEnd,chart,driverMassPerArea:-left*x.p4*1000/(driverGas.R*x.T4),...domain},rows};
}

export function solveSingleStagePiston(x){
 const {gamma,R,cp}=gas(x.gamma??1.4,x.R??287);
 const length=x.pistonTubeLength,speed=x.pistonSpeed1;
 for(const [value,label] of [[length,'Initial piston tube length'],[speed,'Piston speed'],[x.p1,'Initial pressure'],[x.T1,'Initial temperature'],[x.finiteEndTime,'End time']])positive(value,label);
 requireValue(x.finiteEndTime<=100000,'Set the piston simulation end time to 100000 ms or less.');
 requireValue(Number.isInteger(x.finiteCells)&&x.finiteCells>=160&&x.finiteCells<=1200,'Use an integer grid size from 160 to 1200 cells.');
 const shock=pistonShockJump(state(0,x.T1,x.p1*1000,gamma,R),speed,gamma,R);
 const gapLimit=.9*length/speed,end=Math.min(x.finiteEndTime/1000,gapLimit);
 const motion={delay:0,speed1:speed,speed2:speed};
 const domain=simulate({...x,p4:x.p1,T4:x.T1,tubeInitialVelocity:0},0,length,end,gamma,R,motion);
 const arrival=length/shock.speed,isolatedEnd=Math.min(end,arrival);
 const chart={title:'Single-stage piston and shock trajectories',xlabel:'Position from initial piston face x (m)',ylabel:'Time t (ms)',series:[
  {name:'Domain',hideLegend:true,width:0,points:[[0,0],[length,end*1000]]},
  {name:'Moving piston',color:'#192737',points:[[0,0],[speed*end,end*1000]]},
  {name:'Fixed wall',color:'#192737',points:[[length,0],[length,end*1000]]},
  {name:'Incident shock · analytical',color:'#fff',legendColor:'#627586',points:[[0,0],[shock.speed*isolatedEnd,isolatedEnd*1000]]}
 ]};
 const rows=[
  ['Shock speed · laboratory',shock.speed,'m/s'],['Incident shock Mach · relative to upstream gas',shock.relativeMach],
  ['Pressure behind shock',shock.after.p/1000,'kPa'],['Temperature behind shock',shock.after.T,'K'],
  ['Gas speed behind shock',shock.after.u,'m/s'],['Shock pressure ratio',shock.ratios.p,'p₂/p₁'],
  ['Incident shock · h₀ ahead',cp*shock.before.T/1000,'kJ/kg'],
  ['Incident shock · h₀ behind',(cp*shock.after.T+.5*shock.after.u**2)/1000,'kJ/kg'],
  ['Incident shock · Δh₀',(cp*(shock.after.T-shock.before.T)+.5*shock.after.u**2)/1000,'kJ/kg'],
  ['First shock reaches fixed wall · analytical',arrival*1000,'ms'],
  ['Simulated time',end*1000,'ms']
 ];
 return {inputs:x,result:{status:'ok',finiteTube:true,movingPiston:true,singleStagePiston:true,left:0,right:length,
  end,gamma,R,cp,chart,motion,initialShocks:{firstSpeed:shock.speed,end:isolatedEnd},stoppedAtGap:end===gapLimit,...domain},rows};
}

export function solveClosedPiston(x){
 const free=solvePistonShocks(x),{gamma,R,cp}=free;
 const length=x.pistonTubeLength;
 positive(length,'Initial piston tube length');positive(x.finiteEndTime,'End time');
 requireValue(x.finiteEndTime<=100000,'Set the piston simulation end time to 100000 ms or less.');
 requireValue(Number.isInteger(x.finiteCells)&&x.finiteCells>=160&&x.finiteCells<=1200,'Use an integer grid size from 160 to 1200 cells.');
 const motion={delay:x.pistonDelay,speed1:x.pistonSpeed1,speed2:x.pistonSpeed2};
 const pistonAt=t=>motion.speed1*Math.min(t,motion.delay)+motion.speed2*Math.max(0,t-motion.delay);
 // A nonzero gas gap is needed to avoid the singularity at full closure.
 const travel=.9*length;
 const gapLimit=travel<=free.launchX?travel/motion.speed1:motion.delay+(travel-free.launchX)/motion.speed2;
 const end=Math.min(x.finiteEndTime/1000,gapLimit);
 const domain=simulate({...x,p4:x.p1,T4:x.T1},0,length,end,gamma,R,motion);
 const firstHit=length/free.first.speed,secondHit=motion.delay+(length-free.launchX)/free.second.speed;
 const isolatedEnd=Math.min(end,firstHit,secondHit,free.catchTime);
 const series=[
  {name:'Domain',hideLegend:true,width:0,points:[[0,0],[length,end*1000]]},
  {name:'Moving piston',color:'#192737',points:[...new Set([0,Math.min(end,motion.delay),end])].map(t=>[pistonAt(t),1000*t])},
  {name:'Fixed wall',color:'#192737',points:[[length,0],[length,end*1000]]},
  {name:'First shock · analytical',color:'#fff',legendColor:'#627586',points:[[0,0],[free.first.speed*isolatedEnd,isolatedEnd*1000]]}
 ];
 if(isolatedEnd>motion.delay)series.push({name:'Second shock · analytical',color:'#fff',legendColor:'#627586',dash:'5 2',
  points:[[free.launchX,motion.delay*1000],[free.launchX+free.second.speed*(isolatedEnd-motion.delay),isolatedEnd*1000]]});
 const chart={title:'Piston and wave reflections in the x–t plane',xlabel:'Position from initial piston face x (m)',ylabel:'Time t (ms)',series};
 const last=domain.frames.at(-1);
 const rows=[
  ['First shock launch speed',free.first.speed,'m/s'],
  ['Second piston speed begins',motion.delay*1000,'ms'],
  ['Final piston position',pistonAt(end),'m'],['Final gas gap',length-pistonAt(end),'m'],
  ['Final pressure at piston',last.pressure[0]/1000,'kPa'],['Final pressure at fixed wall',last.pressure.at(-1)/1000,'kPa'],
  ['Piston work per tube area',domain.pistonWork/1000,'kJ/m²'],
  ['Simulated time',end*1000,'ms'],['Numerical time steps',domain.steps]
 ];
 if(free.catchTime<=Math.min(firstHit,secondHit))rows.splice(2,0,
  ['Launch shocks merge · analytical time',free.catchTime,'s'],
  ['Launch shocks merge · analytical position',free.catchX,'m'],
  ['Time from second speed increase to merger',free.catchTime-free.delay,'s']);
 if(isolatedEnd>motion.delay)rows.splice(1,0,['Second shock launch speed',free.second.speed,'m/s']);
 if(firstHit<=isolatedEnd)rows.splice(1,0,['First shock reaches fixed wall · analytical',firstHit*1000,'ms']);
 const h0=s=>(cp*s.T+.5*s.u*s.u)/1000;
 for(const [name,shock] of [['First launch shock',free.first],...(isolatedEnd>motion.delay?[['Second launch shock',free.second]]:[])]){
  rows.push([`${name} · h₀ ahead`,h0(shock.before),'kJ/kg'],[`${name} · h₀ behind`,h0(shock.after),'kJ/kg'],
   [`${name} · Δh₀`,h0(shock.after)-h0(shock.before),'kJ/kg']);
 }
 return {inputs:x,result:{status:'ok',finiteTube:true,movingPiston:true,left:0,right:length,end,gamma,R,cp,chart,
  motion,initialShocks:{firstSpeed:free.first.speed,secondSpeed:free.second.speed,
   launchX:free.launchX,end:isolatedEnd,mergeTime:free.catchTime<=isolatedEnd?free.catchTime:null},
  stoppedAtGap:end===gapLimit,...domain},rows};
}

export function solveClosedValve(x){
 const valve=solveValveClosure(x),{gamma,R,cp}=gas(x.gamma,x.R);
 const length=x.finiteValveLength;
 positive(length,'Initial valve tube length');positive(x.finiteEndTime,'End time');
 requireValue(x.finiteEndTime<=10000,'Set the valve simulation end time to 10000 ms or less.');
 requireValue(Number.isInteger(x.finiteCells)&&x.finiteCells>=160&&x.finiteCells<=1200,'Use an integer grid size from 160 to 1200 cells.');
 const speed=x.valveInletSpeed,motion={delay:0,speed1:speed,speed2:speed};
 const gapLimit=.9*length/speed,end=Math.min(x.finiteEndTime/1000,gapLimit);
 const domain=simulate({...x,p4:x.p1,T4:x.T1,tubeInitialVelocity:speed},0,length,end,gamma,R,motion);
 const encounter=length/(valve.speed+speed),last=Math.min(encounter,end);
 const chart={title:'Valve closure and wave reflections in the x–t plane',xlabel:'Position from initial piston face x (m)',ylabel:'Time t (ms)',series:[
  {name:'Domain',hideLegend:true,width:0,points:[[0,0],[length,end*1000]]},
  {name:'Moving piston',color:'#192737',points:[[0,0],[speed*end,end*1000]]},
  {name:'Closed valve',color:'#192737',points:[[length,0],[length,end*1000]]},
  {name:'Valve shock · analytical',color:'#fff',legendColor:'#627586',points:[[length,0],[length-valve.speed*last,last*1000]]}
 ]};
 const h0=state=>(cp*state.T+.5*state.u**2)/1000;
 const before=h0(valve.upstream),after=h0(valve.downstream);
 const rows=[
  ['Shock speed · upstream',valve.speed,'m/s'],['Pressure behind shock',valve.downstream.p/1000,'kPa'],
  ['Temperature behind shock',valve.downstream.T,'K'],['Static temperature ratio',valve.ratios.T,'T₂/T₁'],
  ['Gas speed behind shock',valve.downstream.u,'m/s'],['Upstream Mach · shock frame',valve.mach],
  ['Downstream Mach · shock frame',valve.ratios.M2],['Shock pressure ratio',valve.ratios.p,'p₂/p₁'],
  ['Valve shock · h₀ ahead',before,'kJ/kg'],['Valve shock · h₀ behind',after,'kJ/kg'],['Valve shock · Δh₀',after-before,'kJ/kg'],
  ['First shock reaches piston · estimate',encounter*1000,'ms'],
  ['Simulated time',end*1000,'ms'],['Final gas gap',length-speed*end,'m']
 ];
 return {inputs:x,result:{status:'ok',finiteTube:true,movingPiston:true,closedValve:true,left:0,right:length,end,gamma,R,cp,chart,
  valveSpeed:valve.speed,valveEncounter:encounter,motion,stoppedAtGap:end===gapLimit,...domain},rows};
}

export function solveSinusoidalPiston(x){
 const {gamma,R,cp}=gas(x.gamma,x.R);
 for(const [value,label] of [[x.p1,'Initial pressure'],[x.T1,'Initial temperature'],[x.pistonTubeLength,'Tube length'],
  [x.pistonFrequency,'Frequency'],[x.pistonEpsilon,'Velocity amplitude'],[x.finiteEndTime,'End time']])positive(value,label);
 requireValue(x.pistonEpsilon<=.3,'Use ε ≤ 0.3.');
 requireValue(Number.isInteger(x.pistonCycles)&&x.pistonCycles>=1&&x.pistonCycles<=20,'Use 1 to 20 complete cycles.');
 requireValue(Number.isInteger(x.finiteCells)&&x.finiteCells>=160&&x.finiteCells<=1200,'Use 160 to 1200 integer cells.');
 requireValue(x.finiteEndTime<=100000,'Use an end time up to 100000 ms.');
 const a1=Math.sqrt(gamma*R*x.T1),omega=2*Math.PI*x.pistonFrequency;
 const motion={sinusoidal:true,amplitude:x.pistonEpsilon*a1,omega,duration:x.pistonCycles/x.pistonFrequency};
 const length=x.pistonTubeLength,end=x.finiteEndTime/1000;
 requireValue(2*motion.amplitude/omega<.9*length,'Reduce the amplitude or increase the tube length to retain a gas gap.');
 const domain=simulate({...x,p4:x.p1,T4:x.T1,tubeInitialVelocity:0},0,length,end,gamma,R,motion);
 const initialPressure=x.p1*1000,initialDensity=initialPressure/(R*x.T1);
 const r={status:'ok',finiteTube:true,movingPiston:true,sinusoidal:true,left:0,right:length,end,gamma,R,cp,a1,
  initialPressure,initialDensity,motion,comparisonTime:Math.min(.75/x.pistonFrequency,.8*length/a1,end),...domain};
 // Compare only cells that cannot yet have received a wave reflected by the far wall.
 const frame=finiteTubeFrame(r,r.comparisonTime),dx=(length-frame.left)/x.finiteCells;
 let velocityError=0,pressureError=0,count=0;
 let maxNumericalDh0=0,maxLinearDh0=0;
 for(let i=0;i<x.finiteCells;i++){
  const position=frame.left+(i+.5)*dx;
  if(frame.time>=(2*length-position)/a1)continue;
  const exact=sinusoidalReference(r,position,frame.time);
  const temperature=frame.pressure[i]/(R*frame.density[i]);
  const dh0=(cp*(temperature-x.T1)+frame.velocity[i]**2/2)/1000;
  maxNumericalDh0=Math.max(maxNumericalDh0,Math.abs(dh0));
  maxLinearDh0=Math.max(maxLinearDh0,Math.abs(exact.p-initialPressure)/(1000*initialDensity));
  velocityError+=(frame.velocity[i]-exact.u)**2;
  pressureError+=(frame.pressure[i]-exact.p)**2;
  count++;
 }
 const rows=[
  ['Peak piston velocity',motion.amplitude,'m/s'],['Period',1000/x.pistonFrequency,'ms'],
  ['Piston stops after',motion.duration*1000,'ms'],['Maximum piston displacement',2*motion.amplitude/omega,'m'],
  ['Linear wavelength',a1/x.pistonFrequency,'m'],['Initial sound speed',a1,'m/s'],
  ['First acoustic arrival at fixed wall',length/a1*1000,'ms'],['Comparison time',frame.time*1000,'ms'],
  ['Velocity RMS error / peak piston velocity',Math.sqrt(velocityError/count)/motion.amplitude],
  ['Pressure RMS error / linear pressure amplitude',Math.sqrt(pressureError/count)/(initialDensity*a1*motion.amplitude)],
  ['Peak |Δh₀| · numerical at comparison time',maxNumericalDh0,'kJ/kg'],
  ['Peak |Δh₀| · linearized at comparison time',maxLinearDh0,'kJ/kg'],
  ['Piston work per tube area',domain.pistonWork/1000,'kJ/m²'],['Simulated time',end*1000,'ms'],['Numerical time steps',domain.steps]
 ];
 r.chart={title:'Sinusoidal piston · wave reflections in the x–t plane',xlabel:'Position from initial piston face x (m)',ylabel:'Time t (ms)',
  series:[
   {name:'Domain',width:0,hideLegend:true,points:[[0,0],[length,end*1000]]},
   {name:'Moving piston',color:'#192737',points:r.frames.map(f=>[f.left,f.time*1000])},
   {name:'Fixed wall',color:'#192737',points:[[length,0],[length,end*1000]]}
  ]};
 return {inputs:x,result:r,rows};
}

export function finiteTubeFrame(r,time){
 return r.frames[Math.round(Math.max(0,Math.min(1,time/r.end))*(r.frames.length-1))];
}

const fieldScales=new WeakMap();
export function finiteTubeScale(frames,property){
 let scales=fieldScales.get(frames);
 if(!scales){scales={};fieldScales.set(frames,scales);}
 if(scales[property])return scales[property];
 let min=Infinity,max=0;
 for(const frame of frames)for(const value of frame[property]){min=Math.min(min,value);max=Math.max(max,value);}
 const span=Math.log(max/min)||1;
 const normalize=value=>Math.min(1,Math.max(0,Math.log(value/min)/span));
 return scales[property]={normalize,min,max};
}

function tubeCellFace(r,frame,j){
 const n=frame.pressure.length;
 return r.mixedNumerical?mixedTubeFace(frame.left,r.right,frame.contact,r.driverCells,n,j)
  :frame.left+j*(r.right-frame.left)/n;
}

export function tubeCellCenter(r,frame,i){
 return (tubeCellFace(r,frame,i)+tubeCellFace(r,frame,i+1))/2;
}

export function resolvedShockFronts(r,frame){
 const n=frame.pressure.length,window=6;
 const candidates=[];
 // A resolved compression front has coincident pressure/density changes,
 // decreasing velocity and a localized pressure gradient.
 for(let i=window;i<n-window-1;i++){
  if(r.mixedNumerical&&i-window<r.driverCells&&i+window>=r.driverCells)continue;
  const p=frame.pressure,d=frame.density,u=frame.velocity;
  const gradient=Math.abs(p[i+1]-p[i])/Math.min(p[i],p[i+1]);
  if(gradient<.0025)continue;
  let peak=true;
  for(let j=i-3;j<=i+3;j++){
   if(Math.abs(p[j+1]-p[j])/Math.min(p[j],p[j+1])>gradient){peak=false;break;}
  }
  if(!peak)continue;
  const l=i-window,h=i+window;
  const dp=p[h]-p[l],densityJump=d[h]-d[l],du=u[l]-u[h];
  const gamma=r.mixedNumerical&&i<r.driverCells?r.driverGas.gamma:r.gamma;
  const sound=Math.sqrt(gamma*.5*(p[l]/d[l]+p[h]/d[h]));
  if(dp*densityJump<=0||du<.002*sound||Math.abs(dp)/Math.min(p[l],p[h])<.025)continue;
  // The mass jump gives the front speed in the laboratory frame.
  const speed=(d[h]*u[h]-d[l]*u[l])/densityJump;
  candidates.push({x:tubeCellFace(r,frame,i+1),gradient,index:i,direction:Math.sign(speed)});
 }
 candidates.sort((a,b)=>b.gradient-a.gradient);
 const peaks=[];
 for(const c of candidates)if(peaks.every(p=>Math.abs(p.index-c.index)>2*window))peaks.push(c);
 return peaks.sort((a,b)=>a.x-b.x);
}

function waveDirectionArrows(arrows){
 // Use a single lane above the tube. Hide both markers if their tips or shafts would overlap.
 return arrows.filter(({x,direction},i)=>direction&&arrows.every((other,j)=>
  i===j||!other.direction||Math.abs(other.x-x)>=22
 )).map(({x,direction})=>{
  const start=x-8*direction,tip=x+8*direction,back=tip-4*direction;
  return `<path data-wave-direction="${direction}" d="M${start} 82H${tip} M${back} 79L${tip} 82L${back} 85" fill="none" stroke="#20394a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
 }).join('');
}

function resolvedShockMarks(r,frame,X,arrows){
 return resolvedShockFronts(r,frame).map((front,i)=>{
  const x=X(front.x);
  arrows.push({x,direction:front.direction});
  return `<path data-numerical-shock="${i+1}" d="M${x} 92V197" stroke="#111" stroke-width="1.7"/>`;
 }).join('');
}

function pistonShockMarks(r,t,X,arrows){
 if(r.sinusoidal){
  const velocity=sinusoidalVelocity(r.motion,t),position=sinusoidalPosition(r.motion,t);
  return `<text x="320" y="245" text-anchor="middle" font-size="11">Piston · u = ${formatFigure(velocity)} m/s · x = ${formatFigure(position)} m</text>`;
 }
 if(r.closedValve){
  if(t>=r.valveEncounter)return '';
  const x=X(r.right-r.valveSpeed*t);
  arrows.push({x,direction:Math.sign(-r.valveSpeed)});
  return `<path data-valve-shock="" d="M${x} 92V197" stroke="#20394a" stroke-width="1.25"/>`;
 }
 const shocks=r.initialShocks;
 if(t===0||t>=shocks.end)return '';
 const marker=(position,speed,number)=>{
  const x=X(position);
  arrows.push({x,direction:Math.sign(speed)});
  return `<path data-launch-shock="${number}" d="M${x} 92V197" stroke="#20394a" stroke-width="1.25"/>`;
 };
 const first=marker(shocks.firstSpeed*t,shocks.firstSpeed,1);
 return r.singleStagePiston||t<r.motion.delay?first:first+marker(shocks.launchX+shocks.secondSpeed*(t-r.motion.delay),shocks.secondSpeed,2);
}

export function tubeSampleMark(x,top,bottom){
 return `<g data-tube-sample=""><path d="M${x} ${top}V${bottom+10}" stroke="#ffd06b" stroke-width="2" stroke-dasharray="4 3"/>
 <text x="${x}" y="${bottom+24}" text-anchor="middle" font-size="11" fill="#7a4921">Sample</text></g>`;
}

function analyticalTubePressure(r,t,shock,region5,interaction,X,color){
 const {incident}=r,gamma=r.driverGas?.gamma??r.gamma;
 const head=incident.head*t,tail=incident.tail*t;
 const initial=r.frames[0].pressure;
 const driverPressure=initial[0],drivenPressure=initial.at(-1);
 const band=(left,right,pressure,fan=false)=>`<polygon ${fan?'data-expansion-band ':''}points="${X(left)},92 ${X(right)},92 ${X(right)},197 ${X(left)},197" fill="${color(pressure)}"/>`;
 const expansion=Array.from({length:50},(_,i)=>{
  const a=head+(tail-head)*i/50,b=head+(tail-head)*(i+1)/50;
  const xi=(a+b)/(2*t);
  const sound=tubeExpansionSound(incident,gamma,xi);
  return band(a,b,driverPressure*(sound/incident.a4)**(2*gamma/(gamma-1)),true);
 });
 const upstream=band(r.left,head,driverPressure)+expansion.join('');
 if(interaction){
  const elapsed=t-interaction.start,position=speed=>interaction.x+speed*elapsed;
  const L=interaction.left,R=interaction.right;
  const segments=[
   [L.head,L.tail,L.type==='Expansion fan'],[L.tail,interaction.u,false],
   [interaction.u,R.tail,false],[R.tail,R.head,R.type==='Expansion fan']
  ];
  const interactionBands=segments.map(([a,b,fan])=>{
   const count=fan?32:1;
   const bands=Array.from({length:count},(_,i)=>{
    const start=a+(b-a)*i/count,end=a+(b-a)*(i+1)/count;
    return band(position(start),position(end),tubeContactState(interaction,(start+end)/2).p,fan);
   }).join('');
   return fan?`<g data-contact-expansion=""><title>Expansion fan after contact</title>${bands}</g>`:bands;
  }).join('');
  return upstream+band(tail,position(L.head),incident.p)+interactionBands+band(position(R.head),r.right,R.before.p);
 }
 const downstream=region5
  ?`<g data-region-5=""><title>Region 5 · behind the reflected shock</title>${band(shock,r.right,region5.p)}</g>`
  :band(shock,r.right,drivenPressure);
 return upstream+band(tail,shock,incident.p)+downstream;
}

function expansionBoundaryMarks(boundaries){
 return boundaries.map(([left,right])=>{
  const path=`M${left} 94V195 M${right} 94V195`;
  return `<g data-expansion-boundaries="" fill="none" stroke-dasharray="0 5" stroke-linecap="round">
   <path d="${path}" stroke="#20394a" stroke-width="3.2" opacity=".65"/>
   <path d="${path}" stroke="#fff" stroke-width="2"/>
  </g>`;
 }).join('');
}

function numericalExpansionFans(r,frame,X,color,arrows,boundaries){
 if(frame.time<=0)return '';
 const {pressure,density,velocity}=frame,n=pressure.length;
 const families=[[],[]];
 for(let i=1;i<n;i++){
  if(r.mixedNumerical&&i===r.driverCells)continue;
  const dp=pressure[i]-pressure[i-1],du=velocity[i]-velocity[i-1];
  const gamma=r.mixedNumerical&&i<r.driverCells?r.driverGas.gamma:r.gamma;
  const rho=(density[i]+density[i-1])/2,a=Math.sqrt(gamma*(pressure[i]+pressure[i-1])/(2*rho));
  const u=(velocity[i]+velocity[i-1])/2;
  // Project onto each acoustic family, so overlapping fans can be marked independently.
  for(const [index,sign] of [[0,-1],[1,1]]){
   const strength=(sign*dp+rho*a*du)/pressure[i];
   if(strength<(r.sinusoidal?.000025:.0003))continue;
   const direction=Math.sign(u+sign*a);
   if(!direction)continue;
   const bands=families[index],previous=bands.at(-1);
   if(previous?.end===i-1&&previous.direction===direction){previous.end=i;previous.strength+=strength;}
   else bands.push({start:i-1,end:i,direction,strength});
  }
 }
 return families.flat().filter(({start,end,strength})=>end-start>=5&&strength>=(r.sinusoidal?.001:.004))
  .sort((a,b)=>a.start-b.start)
  .map(({start,end,direction})=>{
   const left=tubeCellCenter(r,frame,start),right=tubeCellCenter(r,frame,end);
   arrows.push({x:X((left+right)/2),direction});
   boundaries.push([X(left),X(right)]);
   const stripes=Array.from({length:50},(_,i)=>{
    const a=X(left+(right-left)*i/50),b=X(left+(right-left)*(i+1)/50);
    const position=start+(end-start)*(i+.5)/50,j=Math.floor(position);
    const p=pressure[j]+(position-j)*(pressure[j+1]-pressure[j]);
    return `<polygon points="${a},92 ${b},92 ${b},197 ${a},197" fill="${color(p)}"/>`;
   }).join('');
   const reflected=!r.movingPiston&&r.driverWallTime!=null&&frame.time>r.driverWallTime&&direction>0&&left<0;
   return `<g data-${reflected?'reflected':'numerical'}-expansion="">${stripes}</g>`;
  }).join('');
}

export function analyticalTubeContactPosition(r,time){
 const event=r.contactInteraction;
 return event&&time>event.start?event.x+event.u*(time-event.start):r.incident.contact*time;
}

function contactPosition(r,frame,analytical){
 if(r.mixedNumerical)return frame.contact;
 if(analytical)return analyticalTubeContactPosition(r,frame.time);
 // Closed ends conserve the gas mass on the driver side of the material interface.
 const dx=(r.right-frame.left)/frame.density.length;
 let remaining=r.driverMassPerArea;
 for(let i=0;i<frame.density.length;i++){
  const mass=frame.density[i]*dx;
  if(remaining<=mass)return frame.left+i*dx+remaining/frame.density[i];
  remaining-=mass;
 }
 return r.right;
}

export function finiteTubeDrawing(r,time){
 const frame=finiteTubeFrame(r,time),{normalize}=finiteTubeScale(r.frames,'pressure');
 const X=x=>40+(x-r.left)/(r.right-r.left)*560;
 const color=p=>`rgb(${contourColor(normalize(p)).join(',')})`;
 const analytical=!r.mixedNumerical&&!r.movingPiston&&frame.time>0&&(r.analyticalPreview||frame.time<Math.min(r.wallTime,r.driverWallTime));
 const stops=analytical?'':frame.pressure.map((p,i)=>{
  const fraction=(tubeCellCenter(r,frame,i)-frame.left)/(r.right-frame.left);
  return `<stop offset="${fraction}" stop-color="${color(p)}"/>`;
 }).join('');
 const gasX=r.movingPiston?X(frame.left):40;
 const contactX=r.movingPiston?null:X(contactPosition(r,frame,analytical));
 const initial=r.movingPiston&&!r.sinusoidal&&(r.closedValve?frame.time<r.valveEncounter:frame.time<r.initialShocks.end);
 const event=r.contactInteraction;
 const interaction=analytical&&event&&frame.time>event.start?event:null;
 const reflected=analytical&&!interaction&&r.analyticalReflection&&frame.time>=r.analyticalReflection.start?r.analyticalReflection:null;
 const shock=analytical&&!interaction?(reflected?reflectedShockPosition(r.right,reflected,frame.time):r.incident.shockSpeed*frame.time):null;
 const shockX=shock===null?null:X(shock);
 const arrows=[],boundaries=[];
 if(analytical){
  const {shockSpeed,head,tail}=r.incident;
  if(!interaction)arrows.push({x:shockX,direction:reflected?-1:Math.sign(shockSpeed)});
  if(head!==tail){
   const left=X(head*frame.time),right=X(tail*frame.time);
   arrows.push({x:(left+right)/2,direction:Math.sign(head+tail)});
   boundaries.push([left,right]);
  }
 }
 const interactionMarks=interaction?[
  ['driver',interaction.left],['driven',interaction.right]
 ].map(([side,wave])=>{
  if(wave.type==='No wave')return '';
  const elapsed=frame.time-interaction.start;
  const head=X(interaction.x+wave.head*elapsed),tail=X(interaction.x+wave.tail*elapsed);
  if(wave.type==='Expansion fan'){
   boundaries.push([head,tail]);
   arrows.push({x:(head+tail)/2,direction:Math.sign(wave.head+wave.tail)});
   return '';
  }
  arrows.push({x:head,direction:Math.sign(wave.head)});
  return `<g data-contact-shock="${side}"><title>${side}-side shock after contact</title><path d="M${head} 92V197" stroke="#111" stroke-width="1.7"/></g>`;
 }).join(''):'';
 const overlay=interaction?interactionMarks:analytical?`<g data-${reflected?'reflected':'incident'}-shock=""><path d="M${shockX} 92V197" stroke="#111" stroke-width="1.7"/></g>`
  :initial?pistonShockMarks(r,frame.time,X,arrows):resolvedShockMarks(r,frame,X,arrows);
 const expansion=analytical?'':numericalExpansionFans(r,frame,X,color,arrows,boundaries);
 const motionCaption=r.sinusoidal?pistonShockMarks(r,frame.time,X,arrows):'';
 const leftOpen=r.endPreview?.left==='Open end',rightOpen=r.endPreview?.right==='Open end';
 const tubeOutline=r.endPreview?`M${leftOpen?gasX:40} 92H600 M${leftOpen?gasX:40} 197H600${leftOpen?'':' M40 92V197'}${rightOpen?'':' M600 92V197'}`:'M40 92H600V197H40Z';
 const cells=analytical?analyticalTubePressure(r,frame.time,shock,reflected,interaction,X,color):`<defs><linearGradient id="finitePressure">${stops}</linearGradient></defs><rect x="${gasX}" y="92" width="${600-gasX}" height="105" fill="url(#finitePressure)"/>`;
 return {label:r.analyticalPreview?'Analytical pressure field':'Numerical pressure field',meta:r.mixedNumerical?'Material contact · closed walls':interaction?'Shock–contact interaction':r.analyticalReflection?'Analytical first reflection':r.analyticalPreview?'Initial waves before wall arrival':r.endPreview?'Before open-end interaction':'Closed walls',svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 250" role="img" aria-label="Pressure distribution in the tube">
 <text x="320" y="35" text-anchor="middle">Pressure field · t = ${formatFigure(frame.time*1000)} ms</text>
 ${interaction?'<text x="600" y="64" text-anchor="end" font-size="12">Waves after contact interaction</text>':reflected?'<text x="600" y="64" text-anchor="end" font-size="12">Region 5 · reflected shock</text>':''}
 ${cells}${expansion}${expansionBoundaryMarks(boundaries)}${motionCaption}${overlay}${waveDirectionArrows(arrows)}${r.sample==null?'':tubeSampleMark(X(r.sample),92,197)}<path d="${tubeOutline}" fill="none" stroke="#20394a" stroke-width="3"/>
 ${r.movingPiston?(leftOpen?'':`<path d="M${gasX} 88V202" stroke="#20394a" stroke-width="5"/>`):`<path data-contact-surface="" d="M${contactX} 92V197" stroke="#fff" stroke-width="1.5" stroke-dasharray="8 5"/>`}
 <text x="${gasX}" y="226" text-anchor="${gasX>420?'end':'start'}">${leftOpen?'Open end':r.movingPiston?'Piston':'Driver wall'}</text><text x="600" y="226" text-anchor="end">${rightOpen?'Open end':r.closedValve?'Closed valve':r.movingPiston?'Fixed wall':'Driven wall'}</text>
 </svg>`};
}
