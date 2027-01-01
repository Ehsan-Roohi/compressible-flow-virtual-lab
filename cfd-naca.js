// CFD of the critical Mach number: subsonic flow about a NACA section on a mesh that runs around it. The speed of the
// stream is changed until the gas just reaches the speed of sound at one place of the surface.
import {state,isentropic,rad,deg} from './physics.js';
import {nacaPanelContour,normalizeNacaSection} from './wing-naca-geometry.js';
import {automaticPressure} from './critical-mach-pressure.js?v=20261201-panel-symmetric-minimum';
import {cfdRun} from './cfd-solver.js?v=20261231-measures';
import {refineStart} from './cfd-mesh.js?v=20261231-compare';
import {scaled} from './cfd-shapes.js?v=20261231-measures';

export function criticalCase(x,data){
 const section=normalizeNacaSection(String(x.criticalNacaCode??'0012')),alpha=rad(x.criticalAlpha??0),gamma=x.gamma??1.4,own=x.criticalPressureSource===automaticPressure,list=own?data?.result?.corrections??(data?.result?.mach?[{method:data.result.method,mach:data.result.mach}]:[]):[];
 const guess=list.find(c=>/Tsien/.test(c.method))?.mach??list[0]?.mach??.7,M=Math.min(.9,Math.max(.25,guess)),ref={...state(M,300,101325,gamma,287),gamma,R:287,theta:alpha};
 const high=.62;
 return {gamma,ref,title:`NACA ${section.code} at ${+deg(alpha).toFixed(2)}°`,length:'c',search:{alpha},mesh:{ring:{contour:nacaPanelContour(section,240),around:64,out:22,radius:60,grade:5}},patches:{free:{type:'fixed',state:scaled(ref,ref,alpha)}},start:scaled(ref,ref,alpha),
  window:[-.4,-high,1.4,high],limit:1200,cfl:150,surface:true,critical:list.map(({method,mach})=>({method,mach})),...own&&{first:data?.result?.pressureInput?.side},main:[[`critical.${Math.max(0,list.findIndex(c=>/Tsien/.test(c.method)))}`,`Critical Mach number${list.length>1?', analytical after Kármán–Tsien':''}`],['first','Surface that becomes sonic first']],regions:[],waves:[],
  setup:['Far away, 60 chords from the airfoil: a uniform stream','Surface: no friction, no heat','The Mach number of the stream is changed until the highest local Mach number on the surface is 1','Gas properties of the inputs; the result does not depend on pressure and temperature'],
  notes:own?['The analytical values correct the pressure of slow flow for the speed. The CFD solution calculates the compressible flow itself.']:[`A pressure coefficient alone has no shape. The calculation takes the section NACA ${section.code} at ${+deg(alpha).toFixed(2)}° and is not compared with the value that was entered. Choose “NACA airfoil · automatic” in the inputs for another section.`]};
}

// surface pressure coefficients [{x,y,cp,upper}], the highest local Mach number (isentropic from the wall pressure) and its side
export function surfaceOf({mesh,wallPressure},gamma,M){
 const out=[],q=.5*M*M;
 for(let e=0;e<mesh.edges;e++)if(!mesh.patch[e]){const {nj,X,Y}=mesh.parts[0],i=mesh.column[e],k=i*(nj+1);out.push({x:(X[k]+X[k+nj+1])/2,y:(Y[k]+Y[k+nj+1])/2,cp:(wallPressure[e]-1/gamma)/q,upper:i>=mesh.ni/2});}
 const total=isentropic(M,gamma).p0p/gamma,lowest=list=>list.reduce((a,b)=>b.cp<a.cp?b:a),fastest=({cp})=>Math.sqrt(2/(gamma-1)*((total/(1/gamma+cp*q))**((gamma-1)/gamma)-1)),least=lowest(out),sides=[true,false].map(upper=>fastest(lowest(out.filter(p=>p.upper===upper))));
 return {points:out,least,highest:fastest(least),first:Math.abs(sides[0]-sides[1])<.003?'both':sides[0]>sides[1]?'upper':'lower'}; // `first`: the surface with the fastest gas
}

// Several runs with different speeds of the stream on every mesh. It yields what `cfdRun` yields, and with it `search`: the
// Mach numbers so far, each with the highest local Mach number and whether it was a run on the final mesh, and the state of
// the reference stream.
export function* criticalRun(problem,level=1,{every=10}={}){
 const {gamma:g,search:{alpha}}=problem,runs=[];let M=problem.ref.M,field=null,total=0,slope=2.2;const history=[];
 for(let l=0;l<=level;l++){
  const tried=[];
  for(let k=0;k<6;k++){
   const at=[1,M*Math.cos(alpha),M*Math.sin(alpha),1/g],before=field;let last;
   for(last of cfdRun({...problem,patches:{free:{type:'fixed',state:at}},start:at,near:!!before},l,{every,first:l,field:before&&(mesh=>before(mesh,M))})){
    const {highest,least}=surfaceOf(last.solver,g,M);last={...last,total:total+last.iteration,history:[...history,...last.history.map(([n,e])=>[total+n,e])],search:{mach:M,highest,cp:least.cp,x:least.x,runs,final:l===level}};
    if(!last.done)yield {...last,settled:false};
   }
   const {solver}=last,old=M;field=(mesh,now)=>{const s=now/old,list=[solver.r,solver.u.map(v=>v*s),solver.v.map(v=>v*s),solver.p];return mesh.cells===solver.n?list:refineStart(solver.mesh,mesh,list);};
   total=last.total;history.length=0;history.push(...last.history);tried.push([M,last.search.highest]);runs.push([M,last.search.highest,l===level]);
   const off=last.search.highest-1,close=Math.abs(off)<(l<level?.01:.0015);
   if(close||k===5){yield {...last,done:l===level,settled:last.settled&&close};break;}
   // the next speed: along the line through the last two results on this mesh, or with the slope found before
   const [a,b]=tried.slice(-2);if(b&&Math.abs(b[0]-a[0])>1e-3)slope=Math.max(.8,Math.min(8,(b[1]-a[1])/(b[0]-a[0])));
   M=Math.min(.97,Math.max(.1,M-Math.max(-.12,Math.min(.12,off/slope))));yield {...last,done:false,settled:false};
  }
 }
}
