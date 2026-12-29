import test from 'node:test';
import assert from 'node:assert/strict';
import {cone} from './cone.js';
import {coneGeometry} from './cone-probe.js';
import {coneStreamlinePaths,coneStreamlinesSVG} from './cone-streamlines.js';
import {sceneSVG} from './graphics.js';
for(const [M,thetaCone] of [[2,9],[3,15],[8,5],[2,35]])test(`Four symmetric physical streamlines at M=${M}, θc=${thetaCone}`,()=>{
 const s=cone({M,thetaCone}),g=coneGeometry(s),paths=coneStreamlinePaths(s);
 assert.equal(paths.length,4);
 for(let j=0;j<2;j++)for(let i=0;i<paths[j].points.length;i++){
  const a=paths[j].points[i],b=paths[j+2].points[i];
  assert.ok(Math.abs(a[0]-b[0])<1e-10);assert.ok(Math.abs(a[1]+b[1]-2*g.y)<1e-10);
 }
 for(const {points:p,shockX} of paths){
  assert.equal(p[0][0],128);assert.equal(p[0][1],p[1][1]);
  assert.ok(Math.abs(p[1][0]-g.x-g.length*shockX)<1e-10);
  for(const [x,y] of p.slice(1))assert.ok(Math.abs(y-g.y)>=(x-g.x)*Math.tan(s.thetaCone)-1e-8);
 }
 for(const quantity of ['pressure','mach','temperature','schlieren']){
  const svg=sceneSVG({kind:'cone',...s},{M,thetaCone,gamma:1.4,T1:217,p1:7},.001,quantity).svg;
  assert.equal((svg.match(/data-cone-streamline="true"/g)||[]).length,4);
  assert.equal((svg.match(/data-cone-flow-arrow="true"/g)||[]).length,8);
  assert.doesNotMatch(svg,/NaN|Infinity/);assert.match(svg,/pointer-events="none"/);
 }
});
test('Detached fields do not fabricate streamline paths',()=>assert.equal(coneStreamlinesSVG({status:'detached'}),''));
