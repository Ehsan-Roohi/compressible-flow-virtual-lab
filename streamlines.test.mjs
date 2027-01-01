// Streamlines of the analytical pictures: first the tracers against exact solutions, then the finished drawings.
import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {expansion,rad} from './physics.js';
import {sceneSVG} from './graphics.js';
import {clipPolygon} from './wave-interaction.js';
import {chapter6BookExamples,supercriticalSpikeExample,regularObliqueReflectionExamples} from './chapter6-book.js';
import {trackingPreset,regularReflectionExample} from './wave-tracker.js';
import {wallCornerReflectionPreset} from './wall-corner-reflection.js';
import {multiRampProblemPreset} from './multi-ramp-inlet.js';
import {nozzleMocExamples} from './nozzle-moc.js';
import {wedgeBaseModels} from './wedge-cone.js';
import {homeCamera,solidView} from './scene-3d.js';
import {modelOf,shapes,sectionView} from './section-scene.js';
import {evenly,besides,throughAreas,throughStrips,throughSections,throughDuct,throughField,framed,streamlinesSVG,rimmedLabels} from './streamlines.js';

const close=(a,b,t,text='')=>assert.ok(Math.abs(a-b)<=t,`${text} ${a} is not ${b}`),tan=Math.tan,gap=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const heightAt=(path,x)=>{const i=Math.max(1,path.findIndex(p=>p[0]>=x-1e-9)),[a,b]=[path[i-1],path[i]];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);};

test('Through areas with one direction each a line is exact, with few areas and with thousands of them',()=>{
 const beta=rad(40),turn=rad(12),far=4,ahead=[[-1,0],[0,0],[far,far*tan(beta)],[far,6],[-1,6]],behind=[[0,0],[far,far*tan(turn)],[far,far*tan(beta)]],starts=evenly(0,3,8).map(y=>[-1,y]);
 const plain=[{poly:ahead,theta:0},{poly:behind,theta:turn}],cells=plain.flatMap(({poly,theta})=>Array.from({length:900},(_,i)=>{const x0=-1+5*i/900,x1=x0+5/900;return {poly:clipPolygon(clipPolygon(poly,([x])=>x-x0),([x])=>x1-x),theta};})).filter(a=>a.poly.length>2);
 for(const areas of [plain,cells])for(const [i,path] of throughAreas(areas,starts).entries()){
  const y=starts[i][1],bend=y/tan(beta);assert.ok(path.length<=3||areas===cells);
  close(heightAt(path,Math.min(bend,far)),y,1e-9);close(path.at(-1)[0],far,1e-6);close(path.at(-1)[1],bend<far?y+(far-bend)*tan(turn):y,1e-5);
 }
 // areas painted later lie on top; one whose state is not known ends the line at its edge
 const lid=[[2,-1],[3,-1],[3,9],[2,9]];
 for(const path of throughAreas([...plain,{poly:lid,theta:null}],starts))close(path.at(-1)[0],2,1e-6);
 const over=throughAreas([...plain,{poly:lid,theta:rad(30)}],[[-1,3.5]])[0];close(heightAt(over,3)-heightAt(over,2),tan(rad(30)),1e-6);close(heightAt(over,3.9),heightAt(over,3),1e-6);
});
test('In a centred expansion a line follows the exact streamline',()=>{
 const g=1.4,M=2,turn=rad(20),mu=M=>Math.asin(1/M),behind=expansion(M,turn,g),hot=M=>1+(g-1)/2*M*M,steps=Array.from({length:401},(_,i)=>{const t=turn*i/400;return {t,phi:mu(expansion(M,t,g).M2)-t};});
 const angle=(x,y)=>{if(x>3)return null;const phi=Math.atan2(y,x);if(phi>=mu(M))return 0;if(phi<=mu(behind.M2)-turn)return -turn;const i=steps.findIndex(s=>s.phi<=phi),[a,b]=[steps[i-1],steps[i]];return -(a.t+(b.t-a.t)*(phi-a.phi)/(b.phi-a.phi));};
 for(const h of [.2,.5,.9]){
  const [path]=throughField(angle,[[-1,h]],.015),last=mu(behind.M2)-turn,grown=(hot(behind.M2)/hot(M))**((g+1)/(2*(g-1))),end=[h/Math.sin(mu(M))*grown].flatMap(r=>[r*Math.cos(last),r*Math.sin(last)]);
  close(path.at(-1)[0],3,1e-6);if(end[0]>2.9)continue;
  close(heightAt(path,end[0]),end[1],2e-3*h,'end of the fan');close((path.at(-1)[1]-path.at(-2)[1])/(path.at(-1)[0]-path.at(-2)[0]),-tan(turn),1e-6);
 }
 // a jump of the direction is found at its own place, also after the long steps of a uniform stream
 const [bent]=throughField((x,y)=>x>5?null:x<Math.PI?0:.3,[[0,0]],.1);close(bent.find(p=>p[1]>1e-9)&&bent.findLast(p=>p[1]<1e-9)[0],Math.PI,1e-6);close(bent.at(-1)[1],(5-Math.PI)*tan(.3),1e-5);
 assert.deepEqual(throughField(()=>null,[[0,0]],1),[[[0,0]]]);
});
test('On the sections of a channel every line keeps its share of the mass',()=>{
 const y=Array.from({length:201},(_,i)=>i/200),section={x:0,y,flux:y.map(v=>1+v)};
 for(const [i,path] of throughSections([section,{x:1,y:[0,2],flux:[1,1]}],[.1,.5,.9]).entries()){const f=[.1,.5,.9][i];close(path[0][1],Math.sqrt(1+3*f)-1,1e-5);close(path[1][1],2*f,1e-12);}
 // strips of straight cells, as the event-driven channel has them
 const [path]=throughStrips([{left:-1,right:0,bottoms:[0,1],tops:[0,1],states:[{theta:0}]},{left:0,right:1,bottoms:[0,.5,1],tops:[0,.8,1],states:[{theta:.2},{theta:0}]}],[[-1,.6]]);
 const x=.1/.3+0*tan(.2);close(path[2][0],x,1e-9);close(path[2][1],.6,1e-9);close(path.at(-1)[1],.6+(1-x)*tan(.2),1e-9);
});
test('Lines in a throat stay apart, and the ones at the wall never end',()=>{
 for(const n of [3,4,6]){
  const sections=Array.from({length:81},(_,i)=>({x:i,h:2+60*(i/40-1)**2})),lines=throughDuct(sections,n);assert.equal(lines.length,n);
  for(const {x,h} of sections){
   const here=lines.flatMap(parts=>parts.filter(p=>p[0][0]<=x&&p.at(-1)[0]>=x).map(p=>heightAt(p,x))).sort((a,b)=>a-b),both=[...here.map(v=>-v).reverse(),...here];
   close(both.at(-1),h*(1-.5/n),1e-9);if(both.length>2)for(let i=1;i<both.length;i++)assert.ok(both[i]-both[i-1]>=4.4,`${n} lines at ${x}: ${both.map(v=>v.toFixed(1))}`);
  }
 }
});
test('Heads show the direction, words under a line get a rim, and a window cuts the lines',()=>{
 assert.deepEqual(evenly(0,4,4),[.5,1.5,2.5,3.5]);assert.deepEqual(besides(1,0,3,1),[.5,1.5,2.5]);
 assert.deepEqual(framed([[[-5,1],[5,1],[15,11]]],[0,0,10,10]),[[[0,1],[5,1],[10,6]]]);
 const svg=streamlinesSVG([[[0,10],[400,10]],[[0,0],[4,0]]]);assert.match(svg,/data-streamlines="1"/);assert.equal(streamlinesSVG([]),'');
 const d=/ d="([^"]+)"/.exec(svg)[1],heads=d.split('M').slice(2).map(t=>t.split('L').map(p=>p.split(' ').map(Number)));assert.equal(heads.length,3);
 for(const [a,b,c] of heads){assert.ok(b[0]>a[0]&&b[0]>c[0]);close(b[1],10,1e-9);}
 const words=rimmedLabels(`<svg>${svg}<text x="50" y="14" fill="#000000" font-size="16">M = 2</text><text x="50" y="14" style="fill:#ffffff">2</text><text x="50" y="60">free</text></svg>`);
 assert.match(words,/<text x="50" y="14" fill="#000000" font-size="16" style="stroke:#ffffff;[^"]*paint-order:stroke">M = 2/);assert.match(words,/<text x="50" y="14" style="fill:#ffffff;stroke:#14202b;[^"]*">2/);assert.match(words,/<text x="50" y="60">free/);
});

// ---- the finished drawings
const book=lab=>chapter6BookExamples.filter(e=>e.lab===lab).map(e=>[lab,e.inputs]),ramps=(more={})=>['wall',{...multiRampProblemPreset,inletLowerSegments:[{angle:7,length:.5},{angle:15,length:.5}],...more}];
const channel={wallShape:'Custom wall',boundaryMode:'Channel',channelSolver:'Method of characteristics',M1:3,channelHeight:1,wallSegments:[{angle:-8,length:6}],upperWallSegments:[{angle:8,length:6}],mocResolution:61,mocStation:1,mocLines:'Shown'},fitted=name=>['wall',{...trackingPreset(name),channelSolver:'Method of characteristics',mocResolution:61}];
const wedge={bodyGeometry:'Wedge',fluid:'Air',M:3,thetaCone:15,p1:7,T1:217,temperatureInput:'Static temperature',inletPressureType:'Static pressure',wedgeAlpha:0,nearbyWall:'None'},beside=(nearbyWall,more)=>['cone',{...regularObliqueReflectionExamples.cone.inputs,nearbyWall,...more}],corner=(i,wallSide)=>['wall',{...book('wall')[i][1],wallSide}];
const piecewise=(angles,more)=>['wall',{wallShape:'Custom wall',boundaryMode:'Single wall',wallSide:'Gas above wall',M1:3,wallSegments:angles.map(angle=>({angle,length:1})),...more}];
const cases=[
 piecewise([0,10,-5]),piecewise([8,20,4],{wallSide:'Gas below wall',M1:2.2}),piecewise([8,12,0],{M1:4}),piecewise([-6,-14,-4,-12],{M1:6}),piecewise([10,40]),
 ...book('wall'),...['reflection','shock-fan','fans',regularReflectionExample].map(name=>['wall',trackingPreset(name)]),['wall',regularObliqueReflectionExamples.wall.inputs],['wall',wallCornerReflectionPreset],corner(1,'Gas below wall'),corner(5,'Gas below wall'),
 ['wall',supercriticalSpikeExample.inputs],ramps(),ramps({inletTerminal:'Wall reflections'}),ramps({inletFlowSide:'Flow below wedge'}),ramps({inletFlowSide:'Both sides'}),['wall',channel],fitted('reflection'),fitted('shock-fan'),
 ['collision',{}],['collision',{interactionType:'Same-direction shocks',thetaUpper:8,thetaLower:8}],['collision',{thetaUpper:15,thetaLower:5}],
 ...book('airfoil'),['airfoil',{}],['cone',wedge],['cone',{...wedge,wedgeAlpha:8}],['cone',{...wedge,thetaCone:6,wedgeAlpha:-10}],['cone',{...wedge,wedgeBaseModel:wedgeBaseModels.expansion,wedgeWakeAngle:15}],['cone',{...wedge,M:1.6,thetaCone:20}],
 beside('Below wedge'),beside('Above wedge',{wedgeAlpha:3}),beside('Both walls'),beside('Below wedge',{wedgeAlpha:-3}),...nozzleMocExamples.slice(0,3).map(e=>['nozzle-design',e.inputs]),['nozzle-design',{}],
 ...[.0473,.02,.1067].map(backRatio=>['nozzle',{nozzleView:'External waves',backRatio}]),
];
const run=([lab,x],more={},quantity='pressure')=>{
 const inputs={...defaults(lab),...x},d=calculate(lab,inputs),scene=d.result.tracking?d.result.finalStreamMatch?{kind:'shockFanReference',...d.result.finalStreamMatch}:{kind:'wall',...d.result}:d.scene,own=d.inputs??inputs;
 return {name:`${lab} ${scene.kind}${x.bookExample?' '+x.bookExample:''}`,kind:scene.kind,scene,inputs:own,view:sceneSVG(scene,{...own,...more},.001,quantity)};
};
const inside=([x,y],list)=>{let odd=false;for(let i=0,j=list.length-1;i<list.length;j=i++){const [a,b]=list[i],[c,d]=list[j];if(b>y!==d>y&&x<(c-a)*(y-b)/(d-b)+a)odd=!odd;}return odd;};
const away=(p,list)=>Math.min(...list.map((a,i)=>{const b=list[(i+1)%list.length],d=[b[0]-a[0],b[1]-a[1]],f=Math.max(0,Math.min(1,((p[0]-a[0])*d[0]+(p[1]-a[1])*d[1])/(d[0]**2+d[1]**2||1)));return Math.hypot(p[0]-a[0]-f*d[0],p[1]-a[1]-f*d[1]);}));
const head=l=>l.length===3&&[0,1].every(i=>Math.abs(gap(l[i],l[i+1])-6.8)<.05),crossing=([a,b],[c,d])=>{const side=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]),e=1e-3;return side(a,b,c)*side(a,b,d)<-e&&side(c,d,a)*side(c,d,b)<-e;};
const linesOf=model=>model.d.leaves.filter(p=>p.tag==='path'&&p.own.stroke==='#ffffff'&&p.under('data-streamlines')).flatMap(leaf=>shapes(leaf).filter(l=>!head(l)).map(l=>l.map(p=>leaf.at(p))));
const pictures=cases.map(c=>run(c,{showStreamlines:true}));

test('Lines run through the gas of every plane drawing, never through metal or through each other, and as far as the solution goes',()=>{
 const seen=new Set();
 for(const {name,kind,view} of pictures){
  assert.ok(view.streamlines>=3,`${name}: ${view.streamlines} lines`);assert.doesNotMatch(view.svg,/NaN|Infinity|undefined/);seen.add(kind);
  const model=modelOf(view,{kind});assert.ok(model,`${name} can be read`);const lines=linesOf(model),{window,solids}=model;assert.equal(lines.length,[...view.svg.matchAll(/data-streamlines="(\d+)"/g)].reduce((n,m)=>n+Number(m[1]),0),name);assert.ok(lines.length>=3&&lines.length<=view.streamlines,name);
  const [x0,y0,x1,y1]=window.reduce((b,[x,y])=>[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)],[1e9,1e9,-1e9,-1e9]);
  for(const line of lines)for(let i=1;i<line.length;i++)for(let k=0;k<=8;k++){
   const p=[0,1].map(j=>line[i-1][j]+(line[i][j]-line[i-1][j])*k/8);assert.ok(p[0]>x0-.6&&p[0]<x1+.6&&p[1]>y0-.6&&p[1]<y1+.6,`${name}: ${p.map(v=>v.toFixed(1))} is outside the section`);
   for(const s of solids)assert.ok(!inside(p,s.points)||away(p,s.points)<.4,`${name}: ${p.map(v=>v.toFixed(1))} is in the metal`);
  }
  for(let i=0;i<lines.length;i++)for(let j=0;j<i;j++)for(let a=1;a<lines[i].length;a++)for(let b=1;b<lines[j].length;b++)assert.ok(!crossing([lines[i][a-1],lines[i][a]],[lines[j][b-1],lines[j][b]]),`${name}: two lines cross near ${lines[i][a].map(v=>v.toFixed(1))}`);
  if(!['multiRampInlet','airfoil'].includes(kind)&&!/1\.6/.test(String(view.meta)))for(const line of lines)assert.ok(away(line[0],window)<1.2||line[0][0]<x0+1,`${name} begins at ${line[0].map(v=>v.toFixed(1))}`);
 }
 assert.deepEqual([...seen].sort(),['airfoil','collision','expansion','jet','multiRampInlet','nozzleMoc','oblique','ramjetInlet','shockFanReference','wall','wedge']);
});

// p M / √T is the mass flux; heights are measured upright and turned by the direction of the stream
const flux=z=>(z.p??1)*z.M/Math.sqrt(z.T??1),slope=(l,i)=>(l.at(i)[1]-l.at(i-1)[1])/(l.at(i)[0]-l.at(i-1)[0]);
function sameMass(name,lines,front,behind,least=2,t=.004){
 lines.sort((a,b)=>a[0][1]-b[0][1]);let n=0;
 for(let i=1;i<lines.length;i++){
  const pair=[lines[i-1],lines[i]],first=Math.max(...pair.map(l=>l[0][0]))+.01,last=Math.min(...pair.map(l=>l.at(-1)[0]))-.01;if(pair.some(l=>l[1][0]<first||l.at(-2)[0]>last))continue; // side by side in front of the wave, and once more behind it
  const apart=(x,k)=>Math.abs(heightAt(pair[0],x)-heightAt(pair[1],x))*Math.cos(Math.atan(slope(pair[0],k)));
  close(apart(last,-1)*flux(behind)/(apart(first,1)*flux(front)),1,t,name);n++;
 }
 assert.ok(n>=least,`${name}: ${n} pairs`);
}
const drawn=p=>linesOf(modelOf(p.view,{kind:p.kind})),walls=pictures.filter(p=>p.kind==='wall'&&!p.scene.channel&&!p.scene.tracking);
test('Between two neighbouring lines flows the same mass in front of a wave and behind it',()=>{
 for(const p of pictures.filter(p=>['oblique','expansion'].includes(p.kind))){
  const s=p.scene,down=p.kind==='expansion'!==!!s.mirrorCorner?1:-1; // only lines that reach the uniform stream behind the wave
  sameMass(p.name,drawn(p).filter(l=>l.length>2&&Math.abs(slope(l,-1)-down*tan(s.theta))<2e-3),{M:s.M},{M:s.M2,p:s.p,T:s.T});
 }
 for(const p of pictures.filter(p=>p.kind==='wedge'&&p.scene.wedge.faces.every(f=>f.surface)&&!p.scene.wedge.baseExpansion&&p.inputs.nearbyWall==='None')){
  const w=p.scene.wedge;for(const f of w.faces)sameMass(`${p.name} ${f.side}`,drawn(p).filter(l=>l.length>2&&Math.abs(slope(l,-1)+tan(f.wall))<2e-3),{M:w.M},f.surface);
 }
 // crossing shocks: behind the first one, and in the symmetric case also behind both
 for(const p of pictures.filter(p=>p.kind==='collision'&&!p.scene.same&&p.name.startsWith('collision'))){
  const {1:front,2:low,3:high,4:after}=p.scene.regions,l=drawn(p),one=z=>l.filter(q=>q.length===3&&Math.abs(slope(q,-1)+tan(z.theta))<2e-3);
  for(const z of [low,high])if(one(z).length>1)sameMass(`${p.name} θ = ${z.theta}`,one(z),front,z,1);
  if(low.theta===-high.theta)sameMass(`${p.name} behind both`,l.filter(q=>q.length===4),front,after,1);
 }
 for(const p of walls){const {s1,panels}=p.scene,last=panels.at(-1).state;if(p.scene.limitX===null)sameMass(p.name,drawn(p).filter(l=>Math.abs(slope(l,-1)+tan(last.theta))<2e-3),s1,last,1);}
});
test('Along a wall of several pieces the waves of the picture go on as far as the lines need them',()=>{
 assert.equal(walls.length,5);
 for(const p of walls){
  const waves=modelOf(p.view,{kind:p.kind}).d.leaves.filter(l=>['#000000','#477caa','#91b2cd'].includes(l.own.stroke)&&!l.under('data-streamlines')).flatMap(l=>shapes(l).map(s=>s.map(q=>l.at(q)))),bends=drawn(p).flatMap(l=>l.slice(1,-1));
  assert.ok(bends.length>=3,p.name);for(const at of bends)assert.ok(Math.min(...waves.map(w=>away(at,w)))<.3,`${p.name}: no wave at ${at.map(v=>v.toFixed(1))}`);
 }
});
test('In a characteristic field the line of constant mass share runs along the local direction',()=>{
 const {scene}=run(['wall',{...channel,mocResolution:121}]),rows=scene.moc.rows,g=scene.gamma,N=rows[0].M.length,thrust=(M,theta)=>M*(1+(g-1)*M*M/2)**(-(g+1)/(2*(g-1)))*Math.cos(theta),shares=[.1,.3,.5,.8];
 const byMass=throughSections(rows.map(r=>({x:r.x,y:r.M.map((_,j)=>r.lower+(r.upper-r.lower)*j/(N-1)),flux:r.M.map((M,j)=>thrust(M,r.theta[j]))})),shares);
 const angle=(x,y)=>{let i=rows.findIndex(r=>r.x>x);if(i<0)return null;i=Math.max(1,i);const at=r=>{const f=Math.max(0,Math.min(N-1.001,(y-r.lower)/(r.upper-r.lower)*(N-1))),j=Math.floor(f);return r.theta[j]+(f-j)*(r.theta[j+1]-r.theta[j]);},f=(x-rows[i-1].x)/(rows[i].x-rows[i-1].x);return at(rows[i-1])+f*(at(rows[i])-at(rows[i-1]));};
 const byAngle=throughField(angle,byMass.map(p=>p[0].map((v,k)=>k?v:v+1e-9)),.01),end=rows.at(-1),high=end.upper-end.lower;
 for(const [i,p] of byAngle.entries())close(p.at(-1)[1],heightAt(byMass[i],p.at(-1)[0]),.01*high,`share ${shares[i]}`);
});
test('In a minimum-length nozzle the lines leave at the height of their share, as uniform flow demands',()=>{
 for(const p of pictures.filter(p=>p.kind==='nozzleMoc')){
  const lines=drawn(p).sort((a,b)=>a[0][1]-b[0][1]),middle=(lines[3][0][1]+lines[4][0][1])/2;assert.equal(lines.length,8);
  const [there,here]=[0,-1].map(i=>lines.map(l=>(l.at(i)[1]-middle)));for(const h of [there,here])for(let i=0;i<8;i++)close(h[i]/h[7],(2*i-7)/7,.012,p.name);
 }
});
test('A jet turns with its free edge, and in the nozzle every line keeps its share of the height',()=>{
 for(const p of pictures.filter(p=>p.kind==='jet')){const s=p.scene,l=drawn(p).filter(l=>l.length>2);assert.ok(l.length>=1,p.name);for(const q of l.slice(0,2))if(s.status==='shock'||q.at(-1)[1]<q[0][1]-20)close(slope(q,-1),-tan(s.theta),.03,p.name);}
 const {view}=run(['nozzle',{}],{showStreamlines:true});assert.equal(view.streamlines,8);
});
test('The choice decides: lines, the arrows of before, or the drawing of before; schlieren pictures show waves only',()=>{
 const more=[['nozzle',{}],['nozzle',{nozzleView:'Nozzle + external waves',backRatio:.02}],['nozzle',{nozzleView:'Nozzle + external waves',backRatio:.1067}],['cone',{...wedge,bodyGeometry:'Compare both'}],['wall',{...channel,channelSolver:'Compare both'}]];
 for(const [n,c] of [...cases,...more].entries()){
  const alike=p=>p.kind===pictures[n].kind&&!p.scene.tracking===!pictures[n].scene.tracking;if(pictures[n]&&pictures.slice(0,n).filter(alike).length>2)continue; // three of a kind are enough
  const on=pictures[n]??run(c,{showStreamlines:true}),off=run(c,{showStreamlines:false}),old=run(c),lines=v=>/data-streamlines=/.test(v.svg);
  assert.ok(lines(on.view)&&on.view.streamlines>=3,on.name);assert.ok(!lines(off.view)&&off.view.streamlines,off.name);assert.ok(!lines(old.view)&&(on.kind==='bodyCompare'||!old.view.streamlines),old.name); // the cone of a comparison always has its lines
  if(!['ramjetInlet','oblique','expansion','bodyCompare'].includes(on.kind))assert.equal(off.view.svg,old.view.svg,off.name);
 }
 for(const c of [ramps(),book('wall').at(-1),['cone',wedge],['cone',{...wedge,bodyGeometry:'Compare both'}]]){const v=run(c,{showStreamlines:true},'schlieren').view;assert.match(v.svg,/data-schlieren/);assert.ok(!/data-streamlines=/.test(v.svg)&&(c[1].bodyGeometry==='Compare both'||!v.streamlines));}
 const cone=['cone',{}];assert.equal(run(cone).view.svg,run(cone,{showStreamlines:true}).view.svg);assert.equal(run(cone,{showStreamlines:true}).view.streamlines,4);assert.doesNotMatch(run(cone,{showStreamlines:false}).view.svg,/data-cone-streamline/);
 for(const c of [['rayleigh',{}],['fanno',{}],['normal',{}]])assert.ok(!run(c,{showStreamlines:true}).view.streamlines); // straight ducts have none to show
});
test('The solid models carry the lines on their section',()=>{
 for(const {name,kind,view} of pictures){const solid=sectionView(view,homeCamera,{kind});assert.ok(solid,name);assert.match(solid.svg.split('data-solid-part="plane"')[1],/data-streamlines=/,name);}
 for(const c of [['nozzle',{}],['nozzle',{backRatio:.75}],['nozzle',{nozzleView:'Nozzle + external waves',backRatio:.02}]]){
  const on=run(c,{showStreamlines:true}),off=run(c,{showStreamlines:false}),count=p=>(solidView(p.view,homeCamera,{kind:p.kind}).svg.match(/data-streamlines="true"/g)??[]).length;assert.equal(count(off),0);assert.equal(count(on),on.kind==='nozzleJet'?2:1);
  assert.doesNotMatch(solidView(on.view,homeCamera,{kind:on.kind}).svg,/NaN|undefined/);
 }
});
