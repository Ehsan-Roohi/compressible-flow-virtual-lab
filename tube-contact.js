import {bisect,requireValue} from './numerics.js';

// Exact pressure and velocity match at an ideal-gas material interface.
export function matchTubeContact(left,right){
 const withSound=s=>({...s,a:Math.sqrt(s.gamma*s.p/s.rho)});
 const L=withSound(left),R=withSound(right);
 const pressureScale=Math.max(L.p,R.p);
 const velocityScale=Math.max(L.a,R.a,Math.abs(L.u-R.u));
 const waveFunction=(p,s)=>{
  const g=s.gamma,ratio=p/s.p;
  return ratio>1
   ?(p-s.p)*Math.sqrt(2/((g+1)*s.rho*(p+(g-1)/(g+1)*s.p)))
   :2*s.a/(g-1)*(ratio**((g-1)/(2*g))-1);
 };
 const balance=q=>(waveFunction(q*pressureScale,L)+waveFunction(q*pressureScale,R)+R.u-L.u)/velocityScale;
 requireValue(balance(0)<0,'The contact interaction creates a vacuum between the two gases.');
 let upper=1;
 while(balance(upper)<0){
  upper*=2;
  requireValue(Number.isFinite(upper),'No finite pressure balances the contact interaction.');
 }
 const p=pressureScale*bisect(balance,0,upper,{xtol:1e-14,ftol:1e-13}).value;
 const u=(L.u+R.u+waveFunction(p,R)-waveFunction(p,L))/2;
 return {p,u,velocityResidual:balance(p/pressureScale)*velocityScale,left:L,right:R};
}

export function solveTubeContact(left,right){
 const {p,u,velocityResidual,left:L,right:R}=matchTubeContact(left,right);
 const wave=(before,sign)=>{
  const g=before.gamma,ratio=p/before.p,beta=(g-1)/(g+1);
  if(Math.abs(ratio-1)<1e-11){
   return {type:'No wave',head:u,tail:u,before,after:{...before,p,u}};
  }
  if(ratio>1){
   const speed=before.u+sign*before.a*Math.sqrt(((g+1)*ratio+g-1)/(2*g));
   const rho=before.rho*(ratio+beta)/(beta*ratio+1);
   return {type:'Shock',head:speed,tail:speed,before,after:{p,u,rho}};
  }
  const rho=before.rho*ratio**(1/g);
  const head=before.u+sign*before.a,tail=u+sign*Math.sqrt(g*p/rho);
  return {type:'Expansion fan',head,tail,before,after:{p,u,rho}};
 };
 return {p,u,left:wave(L,-1),right:wave(R,1),velocityResidual};
}

export function tubeContactState(interaction,xi){
 const sign=xi<interaction.u?-1:1;
 const {type,head,tail,before,after}=sign<0?interaction.left:interaction.right;
 if(sign*(xi-head)>=0)return before;
 if(type==='Expansion fan'&&sign*(xi-tail)>0){
  const g=before.gamma;
  const sound=(2*before.a+sign*(g-1)*(xi-before.u))/(g+1),ratio=sound/before.a;
  return {p:before.p*ratio**(2*g/(g-1)),rho:before.rho*ratio**(2/(g-1)),u:xi-sign*sound};
 }
 return after;
}
