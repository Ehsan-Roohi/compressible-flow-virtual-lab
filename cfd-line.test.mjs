import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,defaults} from './labs.js';
import {multiRampProblemPreset} from './multi-ramp-inlet.js';
import {cfdCase} from './cfd-cases.js';
import {buildMesh} from './cfd-mesh.js';
import {cfdRun} from './cfd-solver.js';
import {alongLine,distance,gasAlong,openParts,solutionAlong} from './cfd-line.js';
import {joined,overWalls,solutionOf,together,waveAt} from './cfd-solution.js';
import {cutChart} from './cfd-charts.js';
import {cutLine} from './cfd-view.js';
import {chartSVG} from './graphics.js';
import {obliqueShock,state} from './physics.js';

const setup=(lab,x={},level=1)=>{const inputs={...defaults(lab),...x};let data=null;try{data=calculate(lab,inputs);}catch{}const problem=cfdCase(lab,inputs,data);return {problem,mesh:buildMesh(problem.mesh,level)};};
const ramp=setup('wall',{wallShape:'Compression ramp',theta:20,M1:3}),wedge=setup('cone',{bodyGeometry:'Wedge',M:3,thetaCone:15}),cone=setup('cone'),inlet=setup('wall',multiRampProblemPreset),foil=setup('critical-mach');
const rad=Math.PI/180,close=(a,b,most,text)=>assert.ok(Math.abs(a-b)<=most,`${text??''} ${a} is not ${b}`),ways=pieces=>pieces.flat().reduce((sum,c)=>sum+c[2],0);
const boxOf=({mesh:{parts},problem:{double}})=>{let box=[Infinity,Infinity,-Infinity,-Infinity];for(const {X,Y} of parts)for(let k=0;k<X.length;k++)if(X[k]===X[k])box=[Math.min(box[0],X[k]),Math.min(box[1],Y[k]),Math.max(box[2],X[k]),Math.max(box[3],Y[k])];return double?[box[0],-box[3],box[2],box[3]]:box;};

test('a linear field stays linear along every line, with one point in each cell',()=>{
 for(const [name,most,one] of [['ramp',.03,ramp],['wedge',.03,wedge],['cone',.03,cone],['inlet',.03,inlet],['critical Mach number',.06,foil]]){
  const {mesh,problem}=one,[x0,y0,x1,y1]=boxOf(one),w=x1-x0,h=y1-y0,field=([x,y])=>1+x/w-.8*Math.abs(y)/h*(problem.double?1:Math.sign(y));
  for(const [a,b] of [[[.05,.1],[.95,.9]],[[.1,.95],[.8,.3]],[[.4,.02],[.45,.98]],[[.03,.77],[.97,.77]]].map(l=>l.map(([f,g])=>[x0+f*w,y0+g*h]))){
   const pieces=alongLine(mesh,c=>field([mesh.cx[c],mesh.cy[c]]),a,b,problem.double),L=Math.hypot(b[0]-a[0],b[1]-a[1]);assert.ok(pieces.length,name);
   for(const [s,v] of pieces.flat())close(v,field([a[0]+(b[0]-a[0])*s/L,a[1]+(b[1]-a[1])*s/L]),most*1.8,name);
   const all=pieces.flat();assert.ok(all.every(([s,,way],i)=>way>0&&(!i||s>all[i-1][0]))&&ways(pieces)<=L*(1+1e-9),`${name}: the ways follow each other`);
  }
 }
});

test('a jump between two columns of cells is not spread',()=>{
 const {mesh}=ramp,value=c=>mesh.cx[c]<0?1:2,between=(a,b)=>alongLine(mesh,value,a,b).flat().filter(([,v])=>v>1+1e-9&&v<2-1e-9).length;
 assert.ok(between([-.4,.5],[.4,.5])<=1);assert.ok(between([-.4,.2],[.4,.7])<=2);
});

test('a body on the way leaves a gap of its own width',()=>{
 for(const {mesh,problem} of [wedge,cone]){
  const angle=problem===wedge.problem?15:defaults('cone').thetaCone,parts=gasAlong(mesh,[.5,-.4],[.5,.4],problem.double);assert.equal(parts.length,2);
  close((parts[1][0]-parts[0][1])*.8,Math.tan(angle*rad),1e-3,problem.title);close(parts[0][0],0,1e-6);close(parts[1][1],1,1e-6);
 }
 const {mesh}=foil,parts=gasAlong(mesh,[.3,-.4],[.3,.4]);assert.equal(parts.length,2,'above and below the airfoil');close(parts[1][0]-parts[0][1],.12/.8,.003);
 assert.equal(gasAlong(ramp.mesh,[-.4,.3],[.9,.6]).length,1);
});

test('the lower half of a mirrored picture has the values of the upper one',()=>{
 const {mesh}=cone,value=c=>mesh.cx[c]+3*mesh.cy[c],along=(a,b)=>alongLine(mesh,value,a,b,true);
 assert.deepEqual(along([.2,-.5],[.9,-.3]),along([.2,.5],[.9,.3]));
 const both=along([.6,-.55],[.6,.55]).flat(),n=both.length;assert.equal(n%2,0);both.forEach(([s,v,way],i)=>{const [t,u,other]=both[n-1-i];close(s+t,1.1,1e-7);close(v,u,1e-7);close(way,other,1e-7);});
});

test('lines without a length, in metal, on a wall, on the axis and through nodes are no problem',()=>{
 const {mesh}=ramp,part=mesh.parts[0],n=part.nj+1,node=(i,j)=>[part.X[(part.from+i)*n+j],part.Y[(part.from+i)*n+j]],one=()=>1,L=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
 assert.deepEqual(alongLine(mesh,one,[.3,.4],[.3,.4]),[]);assert.deepEqual(alongLine(mesh,one,[.5,.02],[.9,.1]),[],'in the ramp');assert.deepEqual(alongLine(mesh,one,[5,5],[6,5]),[],'beside the picture');
 for(const [a,b] of [[node(2,3),node(9,3)],[node(5,1),node(5,9)],[node(3,2),node(9,8)],[[-.4,0],[-.1,0]]]){const pieces=alongLine(mesh,one,a,b);assert.equal(pieces.length,1);close(ways(pieces),L(a,b),1e-6*L(a,b),'every place counts once');}
 const axis=alongLine(setup('nozzle').mesh,one,[.1,0],[.9,0],true);assert.equal(axis.length,1);close(ways(axis),.8,1e-6);
});

test('the parts in sight are found to a thousandth',()=>{
 const [[a,b],[c,d],...none]=openParts([[0,1]],s=>s<.313||s>.6);assert.equal(none.length,0);close(a,0,0);close(b,.313,1e-3);close(c,.6,1e-3);close(d,1,0);
 assert.deepEqual(openParts([[.1,.2],[.3,.9]],()=>true),[[.1,.2],[.3,.9]]);assert.deepEqual(openParts([[0,1]],()=>false),[]);
});

test('the line is drawn with both letters, solid in the gas and dashed in the metal',()=>{
 const svg=cutLine([[10,20],[110,70]],{open:[[0,.4],[.6,1]],unit:2});assert.doesNotMatch(svg,/NaN|undefined/);assert.equal(svg.match(/<circle/g).length,2);assert.equal(svg.match(/stroke-dasharray/g).length,1);assert.match(svg,/M10,20L50,40M70,50L110,70/);assert.match(svg,/r="17"/);
 assert.equal(cutLine([[0,0],[9,9]],{open:[]}).match(/<path/g).length,3,'behind metal only the dashes and the letters');
});

test('the analytical values along a line jump where the shock is',()=>{
 const {problem}=ramp,{beta,p:p2p1}=obliqueShock(3,20*rad,1.4),x=.5/Math.tan(beta),{pieces,range}=solutionAlong(problem,'p',[-.3,.5],[.9,.5]);
 assert.equal(pieces.length,1);const [first,before,after,last]=pieces[0];assert.equal(pieces[0].length,4);close(first[0],0,1e-9);close(last[0],1.2,1e-6);close(before[0],x+.3,1e-6);close(after[0],before[0],1e-9);
 assert.equal(first[1],before[1]);close(last[1]/first[1],p2p1,1e-9);assert.deepEqual(range,[first[1],last[1]]);
 assert.deepEqual(solutionAlong(problem,'p',[.5,.02],[.9,.1]).pieces,[],'nothing in the metal');assert.deepEqual(solutionAlong({},'p',[0,0],[1,1]).pieces,[],'a case without an analytical solution');
});

test('behind the meeting of two waves nothing is said',()=>{
 const front={...state(3,300,1e5,1.4,287),theta:0},step=(s,turn)=>{const r=obliqueShock(s.M,turn,1.4);return {beta:r.beta,after:{...state(r.M2,s.T*r.T,s.p*r.p,1.4,287),theta:s.theta+turn}};},one=step(front,10*rad),two=step(one.after,10*rad),t=Math.tan(10*rad),floor=[[-1,0],[0,0],[1,t],[4,t+3*Math.tan(20*rad)]];
 const waves=[...waveAt([0,0],1,{kind:'Oblique shock',beta:one.beta,before:front,after:one.after}),...waveAt([1,t],1,{kind:'Oblique shock',beta:two.beta,before:one.after,after:two.after})],solution=solutionOf(overWalls({floor,roof:[[-1,4],[4,4]],waves,front,gas:{gamma:1.4,R:287}}));
 const on=y=>solutionAlong({solution},'p',[-1,y],[4,y]).pieces,low=on(.6);assert.equal(low.length,1);assert.equal(new Set(low[0].map(p=>p[1])).size,3,'three states below the meeting');
 const high=on(2),n=Math.tan(20*rad-10*rad+two.beta),m=Math.tan(one.beta),x=(t-n)/(m-n);assert.ok(high.flat().every(p=>p[1]===front.p),'above the meeting only the free stream is known');close(high.reduce((sum,l)=>sum+l.at(-1)[0]-l[0][0],0),1+x+(2-m*x)/n,1e-6,'up to the steepest wave that can leave the meeting:');
});

test('strips of one state are joined, and two solutions keep their own states',()=>{
 const a={...state(3,300,1e5,1.4,287),theta:0,stateId:'a'},b={...state(2,400,2e5,1.4,287),theta:.1,stateId:'b'},strip=(state,x)=>({state,poly:[[x,0],[x+1,0],[x+1,1],[x,1]]});
 assert.equal(joined([strip(a,0),strip(a,1),strip(b,2),strip(a,4)]).length,3);
 const left=solutionOf([strip(a,0)]),both=together(left,solutionOf([strip(b,2)])),{pieces}=solutionAlong({solution:both},'M',[0,.5],[3,.5]);assert.deepEqual(pieces.map(l=>l.map(p=>[Math.round(1e6*p[0])/1e6,p[1]])),[[[0,3],[1,3]],[[2,2],[3,2]]]);assert.equal(together(undefined,left),left);
});

test('the mean distance of two curves is their area over the common way',()=>{
 const line=[[[0,1],[1,1],[1,2],[2,2]]],cells=v=>[Array.from({length:20},(_,i)=>[.05+.1*i,v(.05+.1*i),.1])];
 close(distance(cells(x=>x<1?1:2),line).mean,0,1e-9);close(distance(cells(x=>x<1?1.2:2.2),line).mean,.2,1e-9);close(distance(cells(()=>1),line).mean,.5,1e-9);
 const half=distance(cells(()=>1),[[[0,1],[1,1]]]);close(half.mean,0,1e-9);close(half.share,.5,1e-9);assert.ok(Number.isNaN(distance(cells(()=>1),[]).mean));
});

test('the chart of a line names the runs with their distances from the analytical curve',()=>{
 const {problem}=setup('wall',{wallShape:'Compression ramp',theta:20,M1:3},0);let last;for(last of cfdRun(problem,0));const {mesh,r,u,v,p}=last.solver,line={field:{mesh,r,u,v,p},done:true,problem},ends=[[.4,.2],[.4,.8]],two=[{...line,name:'Roe',color:'#1d4ed8'},{...line,name:'HLLC',color:'#c2410c'}];
 const {data,note,picks}=cutChart(problem,two,'pressure',ends),names=data.series.filter(s=>!s.hideLegend).map(s=>s.name);assert.deepEqual(names,['Roe','HLLC','Analytical']);assert.match(data.title,/^Static pressure along the line A–B$/);close(data.xRange[1],.6,1e-9);assert.match(note,/^In percent/);
 for(const s of data.series.slice(0,2)){const far=Number(/^([\d.]+) %$/.exec(s.far)[1]);assert.ok(far>.2&&far<12,s.far);}
 const exact=data.series.find(s=>s.name==='Analytical').points,[start,end]=[0,-1].map(i=>data.series[0].points.at(i)[1]);close(start/exact[0][1],1,.02);close(end/exact.at(-1)[1],1,.01);
 assert.deepEqual(picks[0].options.map(o=>o[0]),['','0']);const near=cutChart(problem,two,'pressure',ends,'0');assert.ok(near.data.xRange[0]<exact[1][0]&&near.data.xRange[1]>exact[1][0]&&near.data.xRange[1]-near.data.xRange[0]<.5);assert.match(near.note,/^Every point is a cell/);
 const moved=cutChart(problem,two,'pressure',[[.5,.2],[.5,.8]],'0');assert.equal(moved.picks[0].value,'0','the enlarged part follows its jump');
 for(const chart of [data,near.data,moved.data])assert.doesNotMatch(chartSVG(chart).svg,/NaN|undefined|Infinity/);
 assert.deepEqual(cutChart(problem,two,'pressure',[[.5,.02],[.9,.1]]),{place:'line',note:'There is no gas on this line.'});
 assert.ok(cutChart(problem,two,'total',[[-.4,.2],[-.4,.6]]).data.series.every(s=>s.name==='Analytical'||/%$/.test(s.far??'0 %')));
});
