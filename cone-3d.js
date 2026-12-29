// Axisymmetric geometry from the accepted Taylor–Maccoll solution.
// Coordinates are normalized by a display length, not a finite-cone wake model.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function validCone3D(s){
 return s?.status==='ok'&&Number.isFinite(s.beta)&&Number.isFinite(s.thetaCone)&&
  s.thetaCone>0&&s.beta>s.thetaCone&&s.beta<Math.PI/2&&s.history?.length>1&&
  s.history.every(p=>[p.theta,p.vr,p.vt,p.M,p.p,p.T].every(Number.isFinite));
}
export function coneSample(s,theta){
 const h=s.history,t=clamp(theta,s.thetaCone,s.beta);
 let lo=0,hi=h.length-1;
 while(hi-lo>1){const mid=(lo+hi)>>1;if(h[mid].theta>t)lo=mid;else hi=mid;}
 const a=h[lo],b=h[hi],f=clamp((a.theta-t)/(a.theta-b.theta),0,1),p={theta:t};
 for(const k of ['vr','vt','M','p','T'])p[k]=a[k]+f*(b[k]-a[k]);
 return p;
}
export function coneStreamline(s,shockX,{steps=100}={}){
 if(!validCone3D(s)||!(shockX>0&&shockX<1)||!Number.isInteger(steps)||steps<2)return [];
 const radius=shockX*Math.tan(s.beta),points=[[-.2,radius],[shockX,radius]],dx=(1-shockX)/steps;
 const slope=(x,r)=>{
  const t=Math.atan2(r,x),v=coneSample(s,t),axial=v.vr*Math.cos(t)-v.vt*Math.sin(t);
  return (v.vr*Math.sin(t)+v.vt*Math.cos(t))/axial;
 };
 let r=radius;
 for(let i=0;i<steps;i++){
  const x=shockX+i*dx,k1=slope(x,r),k2=slope(x+dx/2,r+k1*dx/2),
   k3=slope(x+dx/2,r+k2*dx/2),k4=slope(x+dx,r+k3*dx);
  r+=dx*(k1+2*k2+2*k3+k4)/6;
  if(!Number.isFinite(r))return [];
  points.push([x+dx,r]);
 }
 return points;
}
export const revolvePoint=([x,r],phi)=>[x,r*Math.cos(phi),r*Math.sin(phi)];
export function cone3DGeometry(s,{section=false,shock=true,streamlines=true}={}){
 if(!validCone3D(s))return [];
 const items=[],N=48,start=section?Math.PI:0,span=section?Math.PI:2*Math.PI;
 const surface=(angle,kind)=>{
  const radius=Math.tan(angle);
  for(let i=0;i<N;i++){
   const a=start+span*i/N,b=start+span*(i+1)/N;
   // Axial strips improve depth sorting against streamline segments.
   for(let j=0;j<8;j++){
    const x=j/8,y=(j+1)/8;
    items.push({kind,points:[revolvePoint([x,x*radius],a),revolvePoint([y,y*radius],a),revolvePoint([y,y*radius],b),revolvePoint([x,x*radius],b)],shade:.55+.35*Math.cos((a+b)/2-.8)});
   }
  }
  const rim=Array.from({length:N+1},(_,i)=>revolvePoint([1,radius],start+span*i/N));
  for(let i=1;i<rim.length;i++)items.push({kind:kind+'-edge',points:[rim[i-1],rim[i]]});
  if(section)for(const phi of [start,start+span])items.push({kind:kind+'-edge',points:[[0,0,0],revolvePoint([1,radius],phi)]});
 };
 surface(s.thetaCone,'body');if(shock)surface(s.beta,'shock');
 if(streamlines){
  const phis=section?[0,Math.PI]:Array.from({length:8},(_,i)=>i*Math.PI/4);
  for(const x of [.18,.43,.72])for(const phi of phis){
   const p=coneStreamline(s,x).map(q=>revolvePoint(q,phi));
   for(let i=1;i<p.length;i++)items.push({kind:'stream',points:[p[i-1],p[i]],arrow:i===Math.floor(p.length*.65)});
  }
 }
 items.push({kind:'axis',points:[[-.25,0,0],[1.18,0,0]]});
 return items;
}
export function projectConePoint([x,y,z],{yaw=-.45,pitch=.3,zoom=1}={},extent=1){
 const a=x-.4,X=a*Math.cos(yaw)+z*Math.sin(yaw),Z=-a*Math.sin(yaw)+z*Math.cos(yaw),
  Y=y*Math.cos(pitch)-Z*Math.sin(pitch),depth=y*Math.sin(pitch)+Z*Math.cos(pitch),scale=150*zoom/extent;
 return [360+X*scale,220-Y*scale,depth];
}
