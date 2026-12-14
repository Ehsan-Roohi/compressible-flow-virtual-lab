// Curated examples within the trained canonical problem domains.
// Filtering after numbering preserves existing analytical example references.
const supported={
 rayleigh:new Set(['4-1','4-2','4-3','4-5','4-8']),
 fanno:new Set(['5-1']),
 wall:new Set(['6-1','6-2','6-3']),
 nozzle:new Set(['ai-nozzle-internal-shock']),
 tube:new Set(['7-13']),
};
export const aiExampleAllowed=(id,value)=>supported[id]?.has(String(value).replace(/[–−]/g,'-'))??false;
export const aiNozzleExample={
 value:'ai-nozzle-internal-shock',label:'AI Example 1 · Internal normal shock',numbered:false,aiBenchmark:true,
 note:'A canonical C–D laboratory nozzle with Aₑ/Aₜ = 3 and pᵦ/p₀ = 0.6. Predict the internal shock section and compare with the analytical reference.',
 inputs:{fluid:'Air',gamma:1.4,R:287,nozzleType:'Converging–diverging',nozzleSolve:'Specified back pressure',
  nozzleBackPressureInput:'Pressure ratio',areaRatio:3,backRatio:.6,p0:500,T0:300,minAreaCm2:6,
  nozzleView:'Internal flow',nozzlePressureType:'Stagnation pressure',nozzleTemperatureType:'Stagnation temperature'},
};
