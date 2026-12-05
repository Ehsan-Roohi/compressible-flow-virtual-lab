import {probeCone} from './cone-probe.js?v=20261110-cone-conditions';
import {wedgeGeometry,wedgeBaseGeometry} from './wedge-graphics.js?v=20261205-wedge-base-expansion';
import {expansion,deg} from './physics.js';
function probeWedgeBase(w,x,y){
 const g=wedgeBaseGeometry(w),base=w.baseExpansion,side=y<=g.y?1:-1,z=Math.abs(y-g.y),dx=x-g.x;
 if(x<0||x>g.right||y<32||y>268)return null;
 if(dx<=0||z>=dx*Math.tan(w.faces[0].beta))return {M:w.M,p:1,T:1,rho:1,theta:0};
 if(x<=g.baseX&&z<dx*Math.tan(w.theta))return null;
 const face=w.faces[0].surface;
 if(x<=g.baseX)return {...face,theta:side*deg(face.theta)};
 const ray=Math.atan2(z-g.halfHeight,x-g.baseX);
 if(ray<-base.separation)return null;
 if(ray>=base.samples[0].ray)return {...face,theta:side*deg(face.theta)};
 const sample=base.samples.find((_,i)=>base.samples[i+1]?.ray<=ray)??base.after;
 return {...sample,theta:side*deg(sample.theta)};
}
export function probeWedge(w,x,y){
 if(w.baseExpansion?.status==='ok')return probeWedgeBase(w,x,y);
 const g=wedgeGeometry(w),dx=x-g.x;if(dx<=1e-8||dx>g.length)return null;const a=Math.atan2(g.y-y,dx);if(Math.abs(a)<w.theta-1e-10)return null;
 const f=w.faces[a>=0?0:1];if(!f.surface)return null;
 const head=w.alpha+f.sign*(f.beta??Math.asin(1/w.M));if(f.sign*(a-head)>1e-10)return null;
 if(f.kind==='Expansion fan'){
  const tail=f.wall+f.sign*Math.asin(1/f.surface.M);
  if(f.sign*(a-tail)>0){let lo=0,hi=1;for(let i=0;i<45;i++){const t=(lo+hi)/2,z=expansion(w.M,Math.abs(f.turn)*t,w.gamma),ray=w.alpha+f.turn*t+f.sign*Math.asin(1/z.M2);if(f.sign*(ray-a)>0)lo=t;else hi=t;}const t=(lo+hi)/2,z=expansion(w.M,Math.abs(f.turn)*t,w.gamma);return {theta:deg(a),M:z.M2,p:z.p,T:z.T,rho:z.rho,u:z.M2/w.M*Math.sqrt(z.T)};}
 }
 return {...f.surface,theta:deg(a)};
}
export function probeBody(s,inputs,x,y){if(s.kind==='bodyCompare')return x<640?probeWedge(s.wedge,x,y-30):s.cone?.status==='ok'?probeCone(s.cone,inputs,x-640,y-30):null;return s.kind==='wedge'?probeWedge(s.wedge,x,y):probeCone(s,inputs,x,y);}
