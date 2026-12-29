import {coneStreamline,validCone3D} from './cone-3d.js?v=20261229';
import {coneGeometry} from './cone-probe.js';

// Four meridional streamlines, with equal physical scales on both axes.
// A white halo keeps direction arrows legible over every contour palette.
export function coneStreamlinePaths(s){
 if(!validCone3D(s))return [];
 const {x,y,length:L}=coneGeometry(s);
 return [-1,1].flatMap(sign=>[.22,.65].map(shockX=>{
  const points=coneStreamline(s,shockX).map(([a,r])=>[x+L*a,y+sign*L*r]);
  if(!points.length)return null;
  points[0][0]=128; // Keep the freestream condition labels unobstructed.
  return {sign,shockX,points};
 }).filter(Boolean));
}
export function coneStreamlinesSVG(s){
 const paths=coneStreamlinePaths(s);if(!paths.length)return '';
 const xy=p=>p.map(v=>v.toFixed(3)).join(' ');
 const stroke=d=>`<path d="${d}" fill="none" stroke="#fff" stroke-width="4.2"/><path d="${d}" fill="none" stroke="#143e52" stroke-width="2"/>`;
 const arrow=(a,b,t)=>{
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);if(l<1e-8)return '';
  const ux=dx/l,uy=dy/l,p=[a[0]+t*dx,a[1]+t*dy];
  return `<g data-cone-flow-arrow="true">${stroke(`M ${xy([p[0]-6*ux+3*uy,p[1]-6*uy-3*ux])} L ${xy(p)} L ${xy([p[0]-6*ux-3*uy,p[1]-6*uy+3*ux])}`)}</g>`;
 };
 return `<g data-cone-streamlines="true" pointer-events="none" stroke-linecap="round" stroke-linejoin="round" aria-label="Four computed streamlines with arrows pointing downstream">${paths.map(({points:p})=>{
  const d=p.map((q,i)=>(i?'L ':'M ')+xy(q)).join(' '),j=Math.floor(p.length*.65);
  return `<g data-cone-streamline="true">${stroke(d)}${arrow(p[0],p[1],.45)}${arrow(p[j-1],p[j],1)}</g>`;
 }).join('')}<text x="18" y="288" fill="#143e52" font-size="12">Arrows show flow direction · Taylor–Maccoll streamlines</text></g>`;
}
