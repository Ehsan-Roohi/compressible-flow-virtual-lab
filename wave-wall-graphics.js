import {channelDrawing} from './wave-channel-graphics.js?v=20261231-measures';
import {cornerContourColor,cornerPalette} from './corner-graphics.js?v=20261231-measures';
import {evenly,framed,streamlinesSVG,throughAreas} from './streamlines.js?v=20261231-streams';
// The gas beside the wall. Up to the place where the solution ends no wave meets another one, so the flow is uniform between
// two waves and turns from ray to ray in a fan. The lines fill the picture up to `edge`. The wall lies below; `sign` turns
// one with the gas below it over. `reached` tells how far a wave has to go on in the picture to meet the highest line.
function wallStreamlines(s,{sign,start,limit,edge,apart}){
 const size=limit-start,rays=s.waves.flatMap(w=>{const {x,y}=w.origin,[from,to]=[w.before,w.after].map(z=>sign*z.theta),last=w.rays.length-1;
  return w.rays.map((ray,k)=>({x,y:sign*y,m:Math.tan(sign*ray),theta:k===last?to:from+(to-from)*(k+.5)/last}));});
 const areas=[{poly:[[start,-9*size],[limit,-9*size],[limit,9*size],[start,9*size]],theta:0},...rays.map(({x,y,m,theta})=>({poly:[[x,y],[limit,y+m*(limit-x)],[limit,-9*size],[x,-9*size]],theta}))];
 const follow=y=>throughAreas(areas,[[start,y]])[0],inside=y=>follow(y).every(p=>p[1]<=edge);
 let low=0,high=edge;if(!inside(high)){for(let i=0;i<20;i++){const y=(low+high)/2;if(inside(y))low=y;else high=y;}high=low;}
 const paths=evenly(0,high,Math.max(3,Math.min(6,Math.round(high/apart)))).map(follow),above=([a,b],x,y,m)=>b-y-m*(a-x);
 return {paths:paths.map(path=>path.map(([x,y])=>[x,sign*y])),reached:({x,y},ray)=>{
  const at=[x,sign*y,Math.tan(sign*ray)],path=paths.at(-1),i=path.findIndex(p=>p[0]>x&&above(p,...at)<=1e-9*size);if(i<1)return limit;
  const p=path[i-1],q=path[i],f=above(p,...at)/(above(p,...at)-above(q,...at)||1);return p[0]+f*(q[0]-p[0]);
 }};
}
export function wallDrawing(s,{txt,line,poly,fmt,quantity,range,showCharacteristics,streamlines}){
 if(s.channel)return channelDrawing(s,{txt,line,poly,fmt,quantity,range,showCharacteristics,streamlines});
 const g=s.geometry,L=g.end,sign=g.side==='Gas above wall'?1:-1,start=-.2*L,end=L*1.04;
 const ys=g.points.map(p=>p.y),ymin=Math.min(...ys)-L*.12,ymax=Math.max(...ys)+L*.12,scale=Math.min(570/(end-start),177/(ymax-ymin));
 const X=x=>35+(x-start)*scale,Y=y=>145-((ymin+ymax)/2-y)*-scale,V=p=>[X(p.x),Y(p.y)];
 const vals=Object.values(s.regions).map(z=>z.p/1000),min=Math.min(...vals),max=Math.max(...vals),color=p=>cornerContourColor(max-min<1e-10?.5:(p/1000-min)/(max-min));
 let inner='<rect width="640" height="300" fill="#fcfdfc"/><defs><clipPath id="wall-view"><rect x="24" y="44" width="592" height="200"/></clipPath></defs>';
 inner+=txt(24,27,'WAVE GEOMETRY LAB','#263c4d',14)+txt(616,27,g.side,'#53616b',13,'end');
 inner+='<g clip-path="url(#wall-view)" stroke-linecap="round" stroke-linejoin="round">';
 const wall=[{x:start,y:0},...g.points,{x:end,y:g.points.at(-1).y+(end-L)*Math.tan(g.panels.at(-1).theta)}],solid=[...wall.map(V),[X(end),sign>0?260:38],[X(start),sign>0?260:38]];
 inner+=poly(solid,'#edf0f2');
 const limit=Math.min(s.limitX??end,end),flow=streamlines===undefined?null:wallStreamlines(s,{sign,start,limit,edge:sign*(ymin+ymax)/2+91/scale,apart:17/scale});
 for(const w of s.waves){const origin=V(w.origin),radius=L*.32;for(const [i,a]of w.rays.entries()){
  let dx=radius*Math.cos(a);if(streamlines)dx=Math.max(dx,Math.min(flow.reached(w.origin,a)+9/scale,limit)-w.origin.x);if(s.limitX!==null)dx=Math.min(dx,Math.max(0,s.limitX-w.origin.x));const q={x:w.origin.x+dx,y:w.origin.y+dx*Math.tan(a)};
  inner+=line(...origin,...V(q),w.kind==='Oblique shock'?'#000000':i===0||i===w.rays.length-1?'#477caa':'#91b2cd',w.kind==='Oblique shock'?1.35:.7);
 }}
 const lines=flow&&framed(flow.paths.map(path=>path.map(([x,y])=>[X(x),Y(y)])),[24,44,616,244]);
 if(lines&&streamlines)inner+=streamlinesSVG(lines,{dark:true});
 for(let i=0;i<wall.length-1;i++)inner+=line(...V(wall[i]),...V(wall[i+1]),'#17212b',1.8);
 for(const p of s.panels){const stop=Math.min(p.b.x,s.limitX??Infinity),q={x:stop,y:p.a.y+(stop-p.a.x)*Math.tan(p.theta)};inner+=line(...V(p.a),...V(q),color(p.state.p),2.3);const m={x:(p.a.x+q.x)/2,y:(p.a.y+q.y)/2},[mx,my]=V(m),nx=-Math.sin(p.theta)*sign,ny=-Math.cos(p.theta)*sign;
  inner+=txt(mx+nx*24,my+ny*24+4,p.id,'#263c4d',14,'middle');
  const cx=mx+nx*40,cy=my+ny*40,dx=Math.cos(p.theta),dy=-Math.sin(p.theta);if(!streamlines)inner+=line(cx-12*dx,cy-12*dy,cx+12*dx,cy+12*dy,'#536977',1)+poly([[cx+12*dx,cy+12*dy],[cx+7*dx-2*dy,cy+7*dy+2*dx],[cx+7*dx+2*dy,cy+7*dy-2*dx]],'#536977');
 }
 const [ix,iy]=V({x:start+.04*L,y:0});inner+=(streamlines?'':line(ix,iy-sign*35,ix+35,iy-sign*35,'#536977',1.3)+poly([[ix+35,iy-sign*35],[ix+29,iy-sign*38],[ix+29,iy-sign*32]],'#536977'))+txt(ix+18,iy-sign*50,'1','#263c4d',14,'middle');
 if(s.limitX!==null){const xx=X(s.limitX);inner+=`<rect x="${xx}" y="44" width="${Math.max(0,616-xx)}" height="200" fill="#ffffff" opacity=".65"/>`+line(xx,44,xx,244,'#8e6d42',1,'4 4');}
 inner+='</g>';
 inner+=txt(24,272,s.limitX!==null?`Local solution ends at x = ${fmt(s.limitX,5)} m`:'Horizontal inlet · segment angles measured from horizontal','#53616b',13)+txt(616,293,`Solid black: shocks · blue: expansions${streamlines?' · with arrows: streamlines':''}`,'#53616b',12,'end');
 return {inner,streamlines:lines?.length,label:'Piecewise wall · local shock–expansion solution',meta:'Colored wall: pressure · local wave rays · no resolved interaction field',field:{quantity:'pressure',options:['pressure'],min,max,units:'kPa',label:'Surface pressure',note:'Uniform local surface state on each segment',palette:cornerPalette}};
}
