import {requireValue} from './numerics.js';
import {wallGeometry} from './wave-wall.js';
import {channelOrdinate} from './wave-channel.js';
import {solveWaveTracker} from './wave-tracker.js';

export const channelHeightModes = {height:'Inlet height',reflections:'Number of shock reflections'};
export const channelHeightLimits = {min:.01,max:100,maxReflections:1600};

export function channelSupportsHeightDesign(x){
  return x.wallShape==='Custom wall'&&x.boundaryMode==='Channel'&&x.channelSolver!=='Method of characteristics';
}

export function countShockReflections(tracking){
  return tracking.events.filter(e=>e.type==='Wall reflection'&&e.incoming.includes('Oblique shock')).length;
}

export function solveChannelHeight(x){
  const target=x.targetShockReflections;
  const {min,max,maxReflections}=channelHeightLimits;
  requireValue(Number.isInteger(target)&&target>=0&&target<=maxReflections,
    `Enter a whole number of shock reflections between 0 and ${maxReflections}.`);

  const lower=wallGeometry(x),upper=wallGeometry({...x,wallSegments:x.upperWallSegments});
  const end=Math.min(lower.end,upper.end);
  const stations=[end,...lower.points.map(p=>p.x),...upper.points.map(p=>p.x)].filter(s=>s<=end);
  const clearance=Math.max(...stations.map(s=>channelOrdinate(lower,s)-channelOrdinate(upper,s)));
  const start=Math.max(min,clearance+1.01e-8);
  requireValue(start<=max,'The channel walls cannot stay open through the outlet within the inlet-height limits.');

  const matches=height=>{
    const solution=solveWaveTracker({...x,channelHeight:height,trackingRefine:'Off'});
    return solution.status==='ok'&&countShockReflections(solution.tracking)===target;
  };
  // Sample the whole height domain and concentrate extra samples near the minimum
  // clearance. Reflection counts can change in either direction when the pattern changes.
  const heights=[start,max];
  for(let i=1;i<96;i++)heights.push(start*(max/start)**(i/96));
  const span=Math.min(max-start,end);
  for(let i=1;i<=32;i++)heights.push(start+span*(i/32)**2);
  if(Number.isFinite(x.channelHeight)&&x.channelHeight>=start&&x.channelHeight<=max)heights.push(x.channelHeight);
  const samples=[...new Set(heights)].sort((a,b)=>a-b).map(height=>({height,match:matches(height)}));
  const refine=(inside,outside)=>{
    for(let i=0;i<20&&Math.abs(outside-inside)>1e-8;i++){
      const mid=(inside+outside)/2;
      if(matches(mid))inside=mid;
      else outside=mid;
    }
    return inside;
  };
  const ranges=[];
  let widest=null,backup;
  for(let i=0;i<samples.length;i++){
    if(!samples[i].match)continue;
    const first=i;
    while(samples[i+1]?.match)i++;
    const a=samples[first].height,b=samples[i].height;
    const low=first>0?refine(a,samples[first-1].height):a;
    const high=i+1<samples.length?refine(b,samples[i+1].height):b;
    const range={min:low,max:high};
    ranges.push(range);
    if(!widest||high-low>widest.max-widest.min){
      widest=range;
      backup=samples[Math.floor((first+i)/2)].height;
    }
  }
  requireValue(widest,
    'No height for the requested reflection count was found in the sampled range with a solution through the channel exit. Adjust the target, geometry or inlet Mach number.',
    'height-search-limit');
  const current=x.channelHeight;
  const margin=Math.min((widest.max-widest.min)/2,.05*end);
  const preferred=Number.isFinite(current)?current:(widest.min+widest.max)/2;
  const choice=Math.max(widest.min+margin,Math.min(widest.max-margin,preferred));
  const height=Number.isFinite(current)&&current>=start&&current<=max&&matches(current)
    ?current:matches(choice)?choice:backup;
  return {height,ranges};
}
