import test from 'node:test';
import assert from 'node:assert/strict';
import {cone} from './cone.js';
import {coneSample,coneStreamline,cone3DGeometry,validCone3D,projectConePoint} from './cone-3d.js';
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);
for(const [M,thetaCone] of [[2,9],[3,15],[8,5],[2,35]]){
 test(`3D streamlines follow Taylor–Maccoll and stay outside cone: M=${M}, θc=${thetaCone}`,()=>{
  const s=cone({M,thetaCone});assert.ok(validCone3D(s));
  near(coneSample(s,s.beta).p,s.history[0].p);near(coneSample(s,s.thetaCone).vt,0);
  for(const x of [.18,.43,.72]){
   const path=coneStreamline(s,x);assert.equal(path.length,102);
   near(path[0][1],path[1][1]);near(path[1][1]/path[1][0],Math.tan(s.beta));
   for(let i=2;i<path.length;i++){
    const [X,R]=path[i],a=path[i-1],theta=Math.atan2(R,X);
    assert.ok(theta>=s.thetaCone-1e-8&&theta<=s.beta+1e-8);
    const midTheta=Math.atan2((R+a[1])/2,(X+a[0])/2),z=coneSample(s,midTheta);
    const expected=(z.vr*Math.sin(midTheta)+z.vt*Math.cos(midTheta))/(z.vr*Math.cos(midTheta)-z.vt*Math.sin(midTheta));
    near((R-a[1])/(X-a[0]),expected,5e-4);
   }
   const refined=coneStreamline(s,x,{steps:200});near(path.at(-1)[1],refined.at(-1)[1],2e-6);
  }
  for(const section of [false,true])for(const item of cone3DGeometry(s,{section}))for(const p of item.points)assert.ok(projectConePoint(p).every(Number.isFinite));
 });
}
test('Detached and invalid states cannot produce a field',()=>{
 for(const s of [null,{status:'detached'},{status:'ok',beta:NaN}]){assert.ok(!validCone3D(s));assert.deepEqual(cone3DGeometry(s),[]);}
});
test('Visibility controls and cutaway affect only display geometry',()=>{
 const s=cone(),before=JSON.stringify(s),items=cone3DGeometry(s,{section:true,shock:false,streamlines:false});
 assert.ok(items.every(p=>!['shock','shock-edge','stream'].includes(p.kind)));
 assert.ok(items.filter(p=>p.kind==='body').every(p=>p.points.every(q=>q[2]<1e-12)));
 assert.equal(JSON.stringify(s),before);
});
