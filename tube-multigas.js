import {requireValue} from './numerics.js';
import {matchTubeContact} from './tube-contact.js?v=20261201-full-two-gas-tube';
import {writeHllcFlux} from './tube-flux.js';

export function mixedTubeFace(left,right,contact,driverCells,totalCells,face){
 return face<=driverCells
  ?left+(contact-left)*face/driverCells
  :contact+(right-contact)*(face-driverCells)/(totalCells-driverCells);
}

export function mixedTubeCellAt(left,right,contact,driverCells,totalCells,x){
 if(x<contact)return Math.max(0,Math.min(driverCells-1,Math.floor(driverCells*(x-left)/(contact-left))));
 const drivenCells=totalCells-driverCells;
 return driverCells+Math.max(0,Math.min(drivenCells-1,Math.floor(drivenCells*(x-contact)/(right-contact))));
}

// Keep the material interface on a moving face. Each side has a uniform
// grid that contracts or expands with the interface. Its exact Riemann
// pressure supplies one shared momentum and pressure-work flux.
export function simulateMixedTube(x,left,right,end,driver,driven){
 const n=x.finiteCells,length=right-left;
 const driverCells=Math.min(n-16,Math.max(16,Math.round(n*(-left)/length)));
 const drivenCells=n-driverCells,size=3*n;
 const velocity=x.tubeInitialVelocity??0;
 const p4=x.p4*1000,p1=x.p1*1000;
 const density4=p4/(driver.R*x.T4),density1=p1/(driven.R*x.T1);
 const centers=Array.from({length:n},(_,i)=>left+(i+.5)*length/n);
 const flux=new Float64Array(size+3),rho=new Float64Array(n),u=new Float64Array(n);
 const p=new Float64Array(n),sound=new Float64Array(n),gm=new Float64Array(n);
 let U=new Float64Array(size),next=new Float64Array(size);
 for(let i=0;i<n;i++){
  const driverSide=i<driverCells,density=driverSide?density4:density1;
  gm[i]=(driverSide?driver.gamma:driven.gamma)-1;
  U[3*i]=density;
  U[3*i+1]=density*velocity;
  U[3*i+2]=(driverSide?p4:p1)/gm[i]+.5*density*velocity**2;
 }
 const totals=(values,contact)=>{
  const leftWidth=(contact-left)/driverCells,rightWidth=(right-contact)/drivenCells;
  let driverMass=0,drivenMass=0,energy=0;
  for(let i=0;i<n;i++){
   const width=i<driverCells?leftWidth:rightWidth;
   const mass=width*values[3*i];
   if(i<driverCells)driverMass+=mass;
   else drivenMass+=mass;
   energy+=width*values[3*i+2];
  }
  return {driverMass,drivenMass,energy,mass:driverMass+drivenMass};
 };
 let time=0,contact=0,steps=0;
 const initial=totals(U,contact),frames=[];
 const intervals=300;
 for(let frame=0;frame<=intervals;frame++){
  const target=end*(frame/intervals);
  while(time<target){
   requireValue(++steps<=180000,'The two-gas tube exceeds the step budget. Reduce the end time or grid resolution.');
   for(let i=0;i<n;i++){
    rho[i]=U[3*i];
    u[i]=U[3*i+1]/rho[i];
    p[i]=gm[i]*(U[3*i+2]-.5*rho[i]*u[i]**2);
    sound[i]=Math.sqrt((gm[i]+1)*p[i]/rho[i]);
   }
   const lastDriver=driverCells-1,firstDriven=driverCells;
   const match=matchTubeContact(
    {p:p[lastDriver],rho:rho[lastDriver],u:u[lastDriver],gamma:driver.gamma},
    {p:p[firstDriven],rho:rho[firstDriven],u:u[firstDriven],gamma:driven.gamma});
   const leftWidth=(contact-left)/driverCells,rightWidth=(right-contact)/drivenCells;
   let dt=target-time;
   for(let j=0;j<=n;j++){
    const k=3*j;
    if(j===driverCells){
     flux[k]=0;flux[k+1]=match.p;flux[k+2]=match.p*match.u;
     dt=Math.min(dt,.42*leftWidth/(Math.abs(u[lastDriver]-match.u)+sound[lastDriver]),
      .42*rightWidth/(Math.abs(u[firstDriven]-match.u)+sound[firstDriven]));
     continue;
    }
    const w=match.u*(j<driverCells?j/driverCells:(n-j)/drivenCells);
    const a=Math.max(j-1,0),b=Math.min(j,n-1);
    const vA=j===0?-u[a]:u[a]-w,vB=j===n?-u[b]:u[b]-w;
    const eA=p[a]/gm[a]+.5*rho[a]*vA*vA,eB=p[b]/gm[b]+.5*rho[b]*vB*vB;
    writeHllcFlux(flux,k,rho[a],vA,p[a],eA,sound[a],rho[b],vB,p[b],eB,sound[b]);
    if(j===0||j===n){
     flux[k]=0;flux[k+2]=0;
    }else{
     flux[k+2]+=w*flux[k+1]+.5*w*w*flux[k];
     flux[k+1]+=w*flux[k];
    }
    const fastest=Math.max(Math.abs(vA)+sound[a],Math.abs(vB)+sound[b]);
    dt=Math.min(dt,.42*(j<driverCells?leftWidth:rightWidth)/fastest);
   }
   const contactLimit=match.u<0?(contact-left)/(-match.u):match.u>0?(right-contact)/match.u:Infinity;
   dt=Math.min(dt,.15*contactLimit);
   let nextContact,valid=false;
   for(let attempt=0;attempt<12;attempt++){
    nextContact=contact+dt*match.u;
    const nextLeft=(nextContact-left)/driverCells,nextRight=(right-nextContact)/drivenCells;
    valid=nextLeft>0&&nextRight>0;
    if(valid)for(let i=0;i<n;i++){
     const k=3*i,oldWidth=i<driverCells?leftWidth:rightWidth,newWidth=i<driverCells?nextLeft:nextRight;
     for(let m=k;m<k+3;m++)next[m]=(oldWidth*U[m]-dt*(flux[m+3]-flux[m]))/newWidth;
     if(!(next[k]>0&&next[k+2]>.5*next[k+1]**2/next[k]&&Number.isFinite(next[k+2]))){
      valid=false;break;
     }
    }
    if(valid)break;
    dt/=2;
   }
   requireValue(valid&&time+dt>time,'The two-gas time step could not preserve a physical flow state.');
   contact=nextContact;
   time=dt===target-time?target:time+dt;
   [U,next]=[next,U];
  }
  const pressure=[],density=[],flowVelocity=[];
  for(let i=0;i<n;i++){
   const k=3*i,d=U[k],v=U[k+1]/d;
   pressure.push(gm[i]*(U[k+2]-.5*d*v*v));density.push(d);flowVelocity.push(v);
  }
  frames.push({time:target,left,contact,pressure,density,velocity:flowVelocity});
 }
 const final=totals(U,contact);
 return {frames,centers,steps,driverCells,massPerArea:initial.mass,checks:{
  mass:Math.abs(final.mass/initial.mass-1),
  driverMass:Math.abs(final.driverMass/initial.driverMass-1),
  drivenMass:Math.abs(final.drivenMass/initial.drivenMass-1),
  energy:Math.abs(final.energy/initial.energy-1)
 }};
}
