import {sampleContour} from './contour-raster.js?v=20261212-tube-field-probe';

// Select the closest plotted sample in screen-scaled chart coordinates.
export function nearestChartPoint(chart,a,x,y){
 let best=null;
 for(const series of chart.series)for(const p of series.points){
  if(!p.every(Number.isFinite))continue;
  const cx=a.L+(p[0]-a.xmin)/(a.xmax-a.xmin)*(a.W-a.L-a.R),cy=a.H-a.B-(p[1]-a.ymin)/(a.ymax-a.ymin)*(a.H-a.T-a.B),distance=(cx-x)**2+(cy-y)**2;
  if(!best||distance<best.distance)best={x:p[0],y:p[1],cx,cy,name:series.name,distance};
 }
 return best;
}

export function chartProbePoint(chart,a,cx,cy){
 const map=chart.heatmap;
 if(!map?.field)return nearestChartPoint(chart,a,cx,cy);
 const x=a.xmin+(cx-a.L)/(a.W-a.L-a.R)*(a.xmax-a.xmin);
 const y=a.ymin+(a.H-a.B-cy)/(a.H-a.T-a.B)*(a.ymax-a.ymin);
 const [position,time]=map.transposed?[y,x]:[x,y];
 const sample=sampleContour(map.rows,(position-map.left)/(map.right-map.left),time/map.end,map.leftFractions);
 if(sample===null)return null;
 const {label,unit,min,max}=map.field;
 // The raster interpolates the normalized logarithmic scale rather than the physical values.
 return {x,y,cx,cy,field:{label,unit,value:min*Math.exp(sample*Math.log(max/min))}};
}
