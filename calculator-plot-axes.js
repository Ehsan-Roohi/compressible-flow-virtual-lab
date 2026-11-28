export const parameterAxis='calculator-parameter';
export const coneFreestreamAxis='cone-freestream-mach';
export const coneAngleAxis='cone-half-angle';
export const obliqueMachAxis='oblique-upstream-mach';

export function calculatorAxisFamily(axis){
 if(axis===coneFreestreamAxis||axis?.startsWith('cone-sweep-'))return 'cone-mach';
 if(axis===coneAngleAxis||axis?.startsWith('cone-angle-sweep-'))return 'cone-angle';
 if(axis===obliqueMachAxis||axis?.startsWith('oblique-mach-sweep-'))return 'oblique-mach';
 return 'profile';
}

export function calculatorXAxisOptions(plots){
 const original=plots[0];
 if(!original)return [];
 return [{key:parameterAxis,label:original.chart.xlabel},...plots
  .filter(({chart})=>chart.series.some(({points})=>points.some(([,y])=>Number.isFinite(y)&&y!==points[0][1])))
  .map(({key,label})=>({key,label}))];
}

export function calculatorPlotsOnAxis(plots,axis){
 const horizontal=plots.find(p=>p.key===axis);
 if(!horizontal)return plots;
 const {chart:xChart}=horizontal;
 const xValues=xChart.series.map(s=>new Map(s.points));
 const parameter={
  key:parameterAxis,label:xChart.xlabel,
  chart:{title:xChart.xlabel,ylabel:xChart.xlabel,series:xChart.series.map(s=>({
   ...s,name:xChart.series.length===1?xChart.xlabel:s.name,points:s.points.map(([x])=>[x,x]),
  }))},
 };
 const axisLabel=xChart.ylabel==='M'?horizontal.label:xChart.ylabel;
 const invertXAxis=xChart.invertXAxis&&xChart.series[0].points[0][1]>xChart.series[0].points.at(-1)[1];
 return [...plots,parameter].filter(p=>p!==horizontal).map(option=>{
  const series=option.chart.series.map((s,i)=>({...s,points:s.points.flatMap(([sample,y])=>{
   const x=xValues[i]?.get(sample);
   return Number.isFinite(x)&&Number.isFinite(y)?[[x,y]]:[];
  })})).filter(s=>s.points.length);
  return {...option,note:xChart.invertXAxis
   ?'The plotted values come from the same conical flow solution between the shock and the cone surface.'
   :option.note,
   chart:{title:option.label,xlabel:axisLabel,ylabel:option.chart.ylabel,series,invertXAxis,
    zeroBaseline:false,yRange:option.chart.yRange}};
 }).filter(({chart})=>chart.series.some(({points})=>points.length>1));
}
