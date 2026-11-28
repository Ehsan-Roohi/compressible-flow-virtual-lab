export function flowArrow(x,y,length,angle=0){
 const dx=Math.cos(angle),dy=-Math.sin(angle);
 const start=[x-length/2*dx,y-length/2*dy];
 const tip=[x+length/2*dx,y+length/2*dy];
 const head=[tip,[tip[0]-6*dx-3*dy,tip[1]-6*dy+3*dx],
  [tip[0]-6*dx+3*dy,tip[1]-6*dy-3*dx]];
 const shaft=`M${start.join(',')}L${tip.join(',')}`;
 return `<g data-flow-angle="${angle*180/Math.PI}" pointer-events="none">
  <path d="${shaft}" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>
  <polygon points="${head.map(p=>p.join(',')).join(' ')}" fill="#fff" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
  <path d="${shaft}" stroke="#20394a" stroke-width="1.6" stroke-linecap="round"/>
  <polygon points="${head.map(p=>p.join(',')).join(' ')}" fill="#20394a"/>
 </g>`;
}

export function axialFlowArrow(left,right,y,velocity){
 const length=Math.min(26,right-left-10);
 if(length<12||!Number.isFinite(velocity)||Math.abs(velocity)<1e-6)return '';
 return flowArrow((left+right)/2,y,length,velocity<0?Math.PI:0);
}
