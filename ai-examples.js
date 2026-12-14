// Curated examples within the trained canonical problem domains.
// Filtering after numbering preserves existing analytical example references.
const supported={
 rayleigh:new Set(['4-1','4-2','4-3','4-5','4-8','ai-rayleigh-heating']),
 fanno:new Set(['5-1','5-2','5-7','ai-fanno-friction']),
 wall:new Set(['6-1','6-2','6-3','ai-wall-wave','ai-wall-pressure','ai-wall-downstream']),
 nozzle:new Set(['ai-nozzle-internal-shock','ai-nozzle-known-shock']),
 tube:new Set(['7-13','moving-normal-shock-speed']),
};
export const aiExampleAllowed=(id,value)=>supported[id]?.has(String(value).replace(/[–−]/g,'-'))??false;
const ductBase={fluid:'Air',gamma:1.4,R:287,ductProblem:'Single duct',T1:300,p1:100,
 temperatureInput:'Static temperature',inletPressureType:'Static pressure'};
export const aiRayleighBenchmark={
 value:'ai-rayleigh-heating',label:'AI Example 1 · Subsonic heating · Known heat transfer',numbered:false,aiBenchmark:true,
 note:'Air enters a frictionless constant-area duct at M₁ = 0.5, p₁ = 100 kPa and T₁ = 300 K. Add 100 kJ/kg of heat and find the outlet state.',
 inputs:{...ductBase,rayleighInput:'Heat transfer + Inlet Mach',M1:.5,q:100,velocityInput:'Mach number'},
};
export const aiFannoBenchmark={
 value:'ai-fanno-friction',label:'AI Example 1 · Supersonic duct · Known friction',numbered:false,aiBenchmark:true,
 note:'Air enters an adiabatic constant-area duct at M₁ = 2, p₁ = 100 kPa and T₁ = 300 K. The dimensionless friction parameter is 0.2. Find the outlet state.',
 inputs:{...ductBase,fannoInput:'Friction length',frictionInput:'Dimensionless',M1:2,lambda:.2},
};
export const aiNozzleExample={
 value:'ai-nozzle-internal-shock',label:'AI Example 1 · Internal normal shock',numbered:false,aiBenchmark:true,
 note:'A canonical C–D laboratory nozzle with Aₑ/Aₜ = 3 and pᵦ/p₀ = 0.6. Predict the internal shock section and compare with the analytical reference.',
 inputs:{fluid:'Air',gamma:1.4,R:287,nozzleType:'Converging–diverging',nozzleSolve:'Specified back pressure',
  nozzleBackPressureInput:'Pressure ratio',areaRatio:3,backRatio:.6,p0:500,T0:300,minAreaCm2:6,
  nozzleView:'Internal flow',nozzlePressureType:'Stagnation pressure',nozzleTemperatureType:'Stagnation temperature'},
};

export const aiNozzleKnownShockExample={...aiNozzleExample,value:'ai-nozzle-known-shock',label:'AI Example 2 · Back pressure from known shock section',
 note:'A canonical laboratory nozzle with prescribed Aₛ/Aₜ = 2 and Aₑ/Aₜ = 3. Infer the back pressure by inverting the trained neural relation.',
 inputs:{...aiNozzleExample.inputs,nozzleBackPressureInput:'Flow regime',nozzleFlowRegime:'Internal normal shock · specified section',nozzleShockAreaRatio:2}};
const wallBase={fluid:'Air',gamma:1.4,R:287,M1:3,T1:300,p1:101,wallShape:'Compression ramp',boundaryMode:'Single wall',channelSolver:'Shock–Expansion',wallSide:'Gas above wall'};
export const aiWallExamples=[
 {value:'ai-wall-wave',label:'AI Example 1 · Specified wave angle',note:'Find the flow turn from the known 40° wave angle.',inputs:{...wallBase,compressionCornerInput:'Wave angle',compressionWaveAngle:40}},
 {value:'ai-wall-pressure',label:'AI Example 2 · Specified pressure ratio',note:'Find the flow turn from the specified static pressure ratio of 3.',inputs:{...wallBase,compressionCornerInput:'Static pressure ratio',compressionPressureRatio:3}},
 {value:'ai-wall-downstream',label:'AI Example 3 · Specified downstream Mach',note:'Infer the wave angle and turn from the specified downstream Mach of 2.',inputs:{...wallBase,compressionCornerInput:'Downstream Mach',compressionDownstreamMach:2}},
].map(e=>({...e,numbered:false,aiBenchmark:true}));
export const aiNozzleExamples=[aiNozzleExample,aiNozzleKnownShockExample];
