// Curated examples within the trained canonical problem domains.
import {nozzleExamples} from './nozzle-book.js?v=20261206-converging-outlet';
import {nozzleFlowRegimes} from './nozzle-back-pressure.js?v=20261206-converging-inlet-mach';
// Filtering after numbering preserves existing analytical example references.
const supported={
 cone:new Set(['10-1','cone-ai-example']),
 'heat-friction':new Set(['shapiro-8-9','heated-ai-sub-flux','heated-ai-sup-flux','heated-ai-sup-wall']),
 rayleigh:new Set(['4-1','4-2','4-3','4-5','4-8','ai-rayleigh-heating']),
 fanno:new Set(['5-1','5-2','5-7','ai-fanno-friction']),
 wall:new Set(['6-1','6-2','6-3','6-6','ai-wall-wave','ai-wall-pressure','ai-wall-downstream','ai-expansion-pressure','ai-expansion-downstream','ai-expansion-upstream']),
 nozzle:new Set(['ai-nozzle-internal-shock','ai-nozzle-known-shock','ai-nozzle-example-2-shock']),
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
const expansionBase={...wallBase,wallShape:'Expansion corner',M1:2,theta:20,expansionOutletMach:3};
export const aiExpansionExamples=[
 {value:'ai-expansion-pressure',label:'AI Example 4 · Expansion · Specified pressure ratio',note:'Air at inlet Mach 2 expands to half its inlet static pressure. Find the Mach number and turn.',inputs:{...expansionBase,expansionCornerInput:'Static pressure ratio',expansionPressureRatio:.5}},
 {value:'ai-expansion-downstream',label:'AI Example 5 · Expansion · Specified outlet Mach',note:'Air at inlet Mach 2 expands to Mach 3. Find the flow turn.',inputs:{...expansionBase,expansionCornerInput:'Downstream Mach'}},
 {value:'ai-expansion-upstream',label:'AI Example 6 · Expansion · Find inlet Mach',note:'Air expands through 20 degrees to Mach 3. Find the inlet Mach.',inputs:{...expansionBase,expansionCornerInput:'Outlet Mach + turn angle'}},
].map(e=>({...e,numbered:false,aiBenchmark:true}));
// Example 2 explores multiple regimes analytically. Only its internal-shock
// subcase is in the trained domain; retain the original geometry and gas state.
export const aiNozzleFlowRegimeExample={
 value:'ai-nozzle-example-2-shock',label:'Example 2 · C–D nozzle · Internal normal shock',numbered:false,aiBenchmark:true,
 note:'The internal-normal-shock case of analytical Example 2. Use the same area ratio and reservoir conditions, with the back pressure selected for an internal shock.',
 inputs:{...aiNozzleExample.inputs,...nozzleExamples.find(e=>e.value==='10-2').inputs,
  nozzleFlowRegime:nozzleFlowRegimes.internalShock},
};
export const aiNozzleExamples=[aiNozzleExample,aiNozzleKnownShockExample,aiNozzleFlowRegimeExample];

// These cases are also useful with the numerical reference.
export const heatedAIExamples=[
 {value:'heated-ai-sub-flux',label:'Subsonic · Uniform heat flux',note:'Air enters at M₁ = 0.5, p₁ = 100 kPa and T₁ = 300 K. The duct friction parameter is 0.1 and heat addition is 25 kJ/kg.',inputs:{...ductBase,heatedDuctModel:'Uniform heat flux',heatedFluxInput:'Total heat per unit mass',heatedTotalHeat:25,heatedFrictionInput:'Friction parameter',heatedFrictionParameter:.1,M1:.5}},
 {value:'heated-ai-sup-flux',label:'Supersonic · Uniform heat flux',note:'Air enters at M₁ = 2, p₁ = 100 kPa and T₁ = 300 K. The duct friction parameter is 0.05 and heat addition is 20 kJ/kg.',inputs:{...ductBase,heatedDuctModel:'Uniform heat flux',heatedFluxInput:'Total heat per unit mass',heatedTotalHeat:20,heatedFrictionInput:'Friction parameter',heatedFrictionParameter:.05,M1:2}},
 {value:'heated-ai-sup-wall',label:'Supersonic · Constant wall temperature',note:'Air enters at M₁ = 2, p₁ = 100 kPa and T₁ = 300 K. The wall-to-inlet stagnation temperature ratio is 2 and the friction parameter is 0.05.',inputs:{...ductBase,heatedDuctModel:'Constant wall temperature',heatedWallInput:'Wall temperature ratio',heatedWallRatio:2,heatedFrictionInput:'Friction parameter',heatedFrictionParameter:.05,M1:2}},
];

export const coneAIExample={value:'cone-ai-example',label:'AI Example · Axisymmetric similarity',numbered:false,aiBenchmark:true,note:'Air at Mach 3 and a 15° cone half-angle. Compare the angular Mach and pressure field with the numerical Taylor–Maccoll reference.',inputs:{bodyGeometry:'Cone',fluid:'Air',gamma:1.4,R:287,M:3,thetaCone:15,p1:100,T1:300,inletPressureType:'Static pressure',temperatureInput:'Static temperature'}};
