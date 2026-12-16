import {compressionModes,compressionFromInputs} from './compression-input.js?v=20261214-sciml-more-modes';
import {calculateAppendix,calculatorMachRange,calculatorModes,isentropicCalculatorOutput,obliqueInputs,conicalInputs,calculatorKnownDefaults,calculatorKnownFields,calculatorObliqueRatioField,obliqueRatioInput,resolveCalculatorMach} from './appendix-calculator.js?v=20261206-oblique-downstream-mach';
import {solveSingleWall} from './single-wall-interaction.js';
import {hasWallMethodChoice,wallMethodDomain} from './wall-methods.js?v=20261120-moc-slip-angle';
import {designMinimumLengthNozzle,nozzleMocExamples,nozzleMocMethods,nozzleMocStarts,nozzleMocTargets,nozzleMocTargetValues,nozzleMocPlots} from './nozzle-moc.js?v=20261212-moc-fan-guide';
import {nozzleDesignTargets,nozzlePressureTargets,nozzleSizingInputs,nozzleSolveModes,normalizeNozzleSolveMode,resolveNozzleCase} from './nozzle-book.js?v=20261206-converging-outlet';
import {nozzleBackPressureInputs,nozzleBackPressureBranches,nozzleHasSpecifiedBackPressure,nozzleUsesAbsoluteBackPressure,nozzleFlowRegimes,nozzleUsesFlowRegime,nozzleUsesKnownShock,nozzleUsesInletMach} from './nozzle-back-pressure.js?v=20261206-converging-inlet-mach';
import {linearizedTube,movingShockSonicMach,tubeSolutionMethods} from './linearized-tube.js?v=20261206-stagnation-enthalpy';
import {finiteTubeMode,finiteTubeFields,solveFiniteTube,closedPistonMode,closedPistonFields,solveClosedPiston,solveSingleStagePiston,solveClosedValve,expansionRaySpeeds,sinusoidalExperiment,sinusoidalFields,solveSinusoidalPiston} from './finite-tube.js?v=20261212-display-precision';
import {tubeEndFields,tubeEndKeys,hasOpenEnd,beforeOpenEnd} from './tube-boundary-preview.js?v=20261201-shock-tube-gases';
import {valveExperiment,valveInfo,solveValveClosure} from './valve-closure.js';
import {pistonExperiment,singlePistonExperiment,pistonFields,solvePistonShocks} from './piston-shocks.js?v=20261212-display-precision';
import {tubeFields,tubeModes,tubeShockSpeedMode,tubeGasDefaults,isShockTube,tubeGasFields,resolveTubeInputs,solveTube,postShockMachRows} from './tube-input.js?v=20261208-tube-mach-frames';
import {multiRampMode,multiRampPreset,solveMultiRamp,multiRampPlot,inletFlowSides,inletLowerDefinitions,inletGeometryModes,useAutomaticInletGeometry,canSizeInletGeometry,inletWallDimensions} from './multi-ramp-inlet.js?v=20261212-display-precision';
import {spikeInletGeometry,spikeInletMode} from './spike-inlet.js?v=20261207-supercritical-spike';
import {airfoilRegionLabel} from './airfoil-region-labels.js';
import {shockFanMode,shockFanPreset,solveShockFan} from './shock-fan-example.js?v=20261212-display-precision';
import {ramjetMode,ramjetOrientations,solveRamjetInlet,ramjetPlots} from './ramjet-inlet.js?v=20261113-inlet-clearance';
import {ductProfile} from './duct-contours.js?v=20261212-display-precision';
import {stateInputFields,stateInputDefaults,normalizeStateInputs} from './state-inputs.js?v=20261206-converging-inlet-mach';
import {systemFields,systemDefaults,solveDuctSystem} from './duct-systems.js?v=20261207-fanno-vacuum';
import {heatedFrictionMode,heatedFrictionPreset,heatedFrictionInfo} from './heated-friction-duct.js?v=20261124-heated-example-label';
import {ductInputs,fannoInletMachModes} from './duct-input.js?v=20261124-fanno-inverse-ratios';
import {rayleighHeatFromInput,solveRayleighInlet} from './rayleigh-input.js?v=20261205-rayleigh-inlet-adjustment';
import {solveBodyLab,bodyPlots,dimensionalWedgeState,resolveWedgeInput,wedgeKnownInputs,wedgeShockFaces,wedgePressureSolutions,wedgeBaseModels,wedgeBaseExpansionEnabled} from './wedge-cone.js?v=20261210-reflection-limit-message';
import {solveChannelComparison,comparisonPlots,comparisonExportRows} from './channel-comparison.js?v=20261210-reflected-local-state';
import {channelSolverName,solveShockExpansionChannel} from './channel-solver.js?v=20261210-reflected-local-state';
import {isWallCornerReflection,solveWallCornerReflection,wallCornerReflectionMode} from './wall-corner-reflection.js?v=20261210-reflected-local-state';
import {channelHeightModes,channelHeightLimits,channelSupportsHeightDesign,countShockReflections,solveChannelHeight} from './channel-height.js?v=20261203-channel-height-by-reflections';
import {solveWaveTracker,trackingPlots} from './wave-tracker.js?v=20261210-reflected-local-state';
import {defaultTrackingEvent,reflectedShockAngleToWall,selectTrackingEvent,trackingCoordinate,trackingSummaryRows} from './wave-tracker-tables.js?v=20261210-reflected-local-state';
import {solveRegularChannel,regularChannelPlots} from './regular-channel.js?v=20261120-moc-slip-angle';
import {solveChannelMOC,mocProfilePlots} from './channel-moc.js?v=20261210-reflection-limit-message';
import {fittedShockFanSlipLayer} from './channel-moc-shocks.js?v=20261210-reflection-limit-message';
import {solveWaveChannel} from './wave-channel.js?v=20261109-wedge-cone';
import {solveWaveWall,wallPlots,wallGeometry} from './wave-wall.js?v=20261210-wide-expansion';
import {solveAirfoil,airfoilPlots} from './airfoil.js?v=20261121-airfoil-forces';
import {compareCriticalMach,criticalMachMethods,solveCriticalMach} from './critical-mach.js?v=20261124-critical-mach-comparison';
import {automaticPressure,manualPressure,resolveCriticalPressure} from './critical-mach-pressure.js?v=20261201-panel-symmetric-minimum';
import {ductReferenceTable,conicalRelations,coneReferenceTable} from './reference-relations.js?v=20261119-cone-limit-help';
import {solveInteraction,interactionPair} from './wave-interaction.js?v=20261109-wedge-cone';
import {expandedInput,validateMachInputs} from './input-ranges.js?v=20261215-expansion-neural';
import {gasInputFields,gasInfo} from './gas-properties.js?v=20261128-normal-shock-labels';
import {controlVolume,controlVolumePreset} from './control-volume.js?v=20261109-wedge-cone';
import {externalJet} from './jet.js?v=20261109-wedge-cone';
import * as p from './physics.js?v=20261210-wide-expansion';
import {cone} from './cone.js?v=20261109-wedge-cone';
import {coneLimits} from './cone-limits.js?v=20261109-wedge-cone';
const input=(key,label,value,min,max,step=1,unit='')=>({key,label,value,min,max,step,unit});
import {expansionModes as expansionCornerInputs,expansionFromInputs} from './expansion-input.js';
export function expansionAngleLimit(x){
 const M=x.expansionCornerInput===expansionCornerInputs.upstream?x.expansionOutletMach:(x.M1??2),g=x.gamma??1.4;
 return Number.isFinite(M)&&M>=1&&Number.isFinite(g)&&g>1?p.deg(x.expansionCornerInput===expansionCornerInputs.upstream?p.prandtlMeyer(M,g):p.expansionTurnLimit(M,g)):undefined;
}
const nozzleMocTargetFields={
 [nozzleMocTargets.mach]:'mocExitMach',
 [nozzleMocTargets.pressure]:'mocExitPressureRatio',
 [nozzleMocTargets.area]:'mocExitAreaRatio'
};
const defaultMocTargets=nozzleMocTargetValues(nozzleMocExamples[0].inputs);
const g=input('gamma','Specific heat ratio',1.4,1.1,1.67,.01,'γ');
const wedgeInverseFields=[
 {key:'wedgeKnownInput',label:'Known input',value:wedgeKnownInputs.mach,options:Object.values(wedgeKnownInputs)},
 {key:'wedgeShockFace',label:'Shock face',value:wedgeShockFaces[0],options:wedgeShockFaces},
 {...input('wedgeShockBeta','Shock angle β',36.9449,0,90,.01,'°'),slider:false},
 {...input('wedgeShockPressureRatio','Static pressure ratio',2.4675,1,150,.01,'p₂/p₁'),slider:false},
 {key:'wedgePressureSolution',label:'Shock-angle solution',value:wedgePressureSolutions[0],options:wedgePressureSolutions},
];
const M=(key='M1',value=2)=>input(key,'Inlet Mach number',value,.1,8,.01,'M');
const inletVelocity={key:'velocityInput',label:'Inlet velocity',value:'Mach number',options:['Mach number','Flow speed']};
const T=input('T1','Inlet temperature',300,100,1500,1,'K');
const P=input('p1','Inlet pressure',101,1,1000,1,'kPa');
const row=(label,value,unit='')=>({label,value,unit});
function addTubeDiagnostics(x,result,incident,rows){
 if(x.tubeSolutionMethod==='Compare both'){
  result.tubeComparison=linearizedTube(x,incident);
  for(const r of result.tubeComparison.rows)for(const [label,key] of [['Nonlinear','nonlinear'],['Linearized','linear']])
   rows.push({...row(`${label} · ${r.label}`,r[key],r.unit),panel:'tube-comparison'});
 }
 if(x.tubeInitialVelocity===0)rows.unshift(row('Critical shock Mach Mₛ · downstream sonic in laboratory',movingShockSonicMach(x.gamma??1.4)));
}
function movingShockPropertyRows(name,before,after,gamma,R){
 const cp=gamma*R/(gamma-1);
 const h0=({T,u})=>(cp*T+u*u/2)/1000;
 return [
  row(`${name} · h₀ ahead (laboratory)`,h0(before),'kJ/kg'),
  row(`${name} · h₀ behind (laboratory)`,h0(after),'kJ/kg'),
  row(`${name} · Δh₀ (behind − ahead)`,h0(after)-h0(before),'kJ/kg')
 ];
}
function shockStateSection({kind,title,location,before,after,gamma,R,extra=[]}){
 const upstream=p.state(before.M,before.T,before.P??before.p,gamma,R);
 const downstream=p.state(after.M,after.T,after.P??after.p,gamma,R);
 const ratio=(a,b)=>b/a;
 const rows=[
  {label:'Mach number M',before:upstream.M,after:downstream.M,ratio:ratio(upstream.M,downstream.M),unit:''},
  {label:'Static pressure p',before:upstream.p/1000,after:downstream.p/1000,ratio:ratio(upstream.p,downstream.p),unit:'kPa'},
  {label:'Static temperature T',before:upstream.T,after:downstream.T,ratio:ratio(upstream.T,downstream.T),unit:'K'},
  {label:'Density ρ',before:upstream.rho,after:downstream.rho,ratio:ratio(upstream.rho,downstream.rho),unit:'kg/m³'},
  {label:'Flow speed u',before:upstream.u,after:downstream.u,ratio:ratio(upstream.u,downstream.u),unit:'m/s'},
  {label:'Stagnation pressure p₀',before:upstream.p0/1000,after:downstream.p0/1000,ratio:ratio(upstream.p0,downstream.p0),unit:'kPa'},
  {label:'Stagnation temperature T₀',before:upstream.T0,after:downstream.T0,ratio:ratio(upstream.T0,downstream.T0),unit:'K'}
 ];
 if(Number.isFinite(before.massFlow)&&Number.isFinite(after.massFlow))rows.push({label:'Mass flow rate ṁ',before:before.massFlow,after:after.massFlow,ratio:ratio(before.massFlow,after.massFlow),unit:'kg/s'});
 const ds=R*(gamma/(gamma-1)*Math.log(downstream.T/upstream.T)-Math.log(downstream.p/upstream.p));
 return {kind,title,location,rows,extra:[...extra,{label:'Entropy rise Δs',value:ds,unit:'J/(kg·K)'}]};
}
export const chapters=[
 [1,'Calculator','Isentropic flow, shocks, duct flow and expansion relations',['foundations']],
 [3,'Normal shock','Sound, compression & entropy',['normal']],
 [4,'Rayleigh flow','Heat transfer & thermal choking',['rayleigh']],
 [5,'Fanno flow','Friction & sonic length',['fanno']],
 ['heat-friction','Heat & Friction','Simultaneous heat transfer and wall friction',['heat-friction']],
 [6,'Supersonic Wave Lab','Oblique shocks, expansion & interaction',['wall','collision']],
 [7,'Unsteady waves','Shock-tube wave system',['tube']],
 [8,'Nozzle flow','Flow regimes and method-of-characteristics design',['nozzle','nozzle-design']],
 [9,'Airfoils','Supersonic airfoil analysis and critical Mach number',['airfoil','critical-mach']],
 [10,'Wedge & Cone Lab','Taylor–Maccoll similarity solution',['cone']]
];
export const labs={
 foundations:{chapter:1,title:'Calculator',tag:'GAS-DYNAMIC RELATIONS',description:'Select a book appendix and evaluate its relations for a specified inlet state.',inputs:[
  {key:'calculatorMode',label:'Calculation type',value:calculatorModes.isentropic,options:Object.values(calculatorModes)},
  M('M',2),T,P,g,
  ...calculatorKnownDefaults,
  {key:'calculatorObliqueGiven',label:'Known input',value:obliqueInputs.weak,options:Object.values(obliqueInputs)},
  obliqueRatioInput,
  input('calculatorTurn','Flow deflection angle',10,0,90,.1,'θ (°)'),
  input('calculatorObliqueBeta','Wave angle',40,0,90,.1,'β (°)'),
  input('calculatorObliqueNormalMach','Upstream normal Mach number',1.3,1,50,.01,'M₁ₙ'),
  input('calculatorObliqueDownstreamMach','Downstream Mach number',1.5,0,50,.01,'M₂'),
  {key:'calculatorConeGiven',label:'Known input',value:conicalInputs.cone,options:Object.values(conicalInputs)},
  input('calculatorConeAngle','Cone half-angle',20,.1,69.9,.1,'θ꜀ (°)'),
  input('calculatorConeBeta','Wave angle',45,.1,89.9,.1,'β (°)'),
  input('calculatorConeSurfaceMach','Surface Mach number',1.5,.001,10,.01,'M꜀'),
 ],model:'Calorically perfect ideal gas · local isentropic deceleration to rest',equation:'T₀/T = 1 + (γ − 1)M²/2',limitations:'It does not assert that an entire flow field is isentropic.'},
 balances:{chapter:2,title:'Control-volume balance lab',tag:'MASS · MOMENTUM · ENERGY',description:'Change a proposed outlet state and inspect the mass, force and energy balances. Solve outlet speed from continuity or load a consistent example.',inputs:[
 {key:'balanceMode',label:'Experiment mode',value:'Check proposed outlet',options:['Check proposed outlet','Solve outlet speed']},
 {...M('M1',.3),section:'Inlet state'},T,{...P,value:200},input('A1','Inlet area',10,.1,100, .1,'cm²'),
 {...M('M2',.7),label:'Proposed outlet Mach',section:'Outlet state'},input('T2','Outlet temperature',280,50,3000,1,'K'),input('p2','Outlet pressure',150,.1,3000,1,'kPa'),input('A2','Outlet area',5,.1,100,.1,'cm²'),
 {...input('Qdot','Heat into fluid',0,-100,100,.1,'kW'),section:'Heat, work and force'},input('Wdot','Shaft work out',0,-100,100,.1,'kW'),input('Fx','Wall / support force on fluid',0,-2000,2000,1,'N'),g,input('R','Gas constant',287,100,2200,1,'J/(kg·K)')
 ],model:'Steady one-inlet / one-outlet control volume · ideal gas · uniform sections',equation:'ṁ = ρuA · p₁A₁ − p₂A₂ + Fₓ = ṁ₂u₂ − ṁ₁u₁ · Q̇ − Ẇ + ṁ₁h₀₁ − ṁ₂h₀₂ = 0',limitations:'Both velocities point in +x. Fₓ is the net non-port axial force on the fluid, including wall / support effects; force on the hardware is its opposite. Port pressures are absolute. Heat into the fluid and shaft work out are positive. Potential energy is neglected. Endpoint colors show prescribed states, not a solved interior field. Passing balances is necessary but does not establish an internal flow solution. An entropy-decrease check applies to adiabatic, mass-balanced cases.'},
 normal:{chapter:3,title:'Normal shock wave',tag:'RANKINE–HUGONIOT',description:'Resolve the jump in pressure, temperature, density and Mach number across a compression shock.',inputs:[inletVelocity,M(),{...input('inletSpeed','Inlet flow speed',2*Math.sqrt(1.4*287*300),0,Number.MAX_VALUE,.1,'m/s'),slider:false},T,P,g],model:'Stationary normal shock · calorically perfect gas',equation:'M₂² = [1 + (γ − 1)M₁²/2] / [γM₁² − (γ − 1)/2]',limitations:'Shock thickness is schematic. Molecular structure, viscosity and real-gas effects are not resolved.'},
 rayleigh:{chapter:4,title:'Rayleigh heat-transfer lab',tag:'THERMAL CHOKING',description:'Add or remove heat, follow the correct Mach branch, and locate the sonic heat limit.',inputs:[M('M1',.5),T,P,input('q','Heat transfer per unit mass',100,-100,1000,1,'kJ/kg'),g],model:'Steady, constant-area, frictionless flow · fixed inlet · q positive for heating',equation:'T₀₂ = T₀₁ + q/cₚ   ·   qmax = cₚ(T₀* − T₀₁)',limitations:'The numerical reference is authoritative. Neural-network predictions are not enabled. A sonic inlet under cooling requires an explicit branch; use a slightly subsonic/supersonic inlet here.'},
 fanno:{chapter:5,title:'Fanno friction lab',tag:'FRICTIONAL CHOKING',description:'Explore how wall friction drives either Mach branch toward the sonic state.',inputs:[M('M1',.5),T,P,input('lambda','Friction length fᴅ L / D',.2,0,3,.01,''),g],model:'Steady, adiabatic, constant-area flow · Darcy friction convention',equation:'F(M₂) = F(M₁) − fᴅL/D   ·   fᴅ = 4fꜰ',limitations:'Momentum flux decreases through wall shear. Constant gas properties and an imposed total friction parameter are assumed.'},
 'heat-friction':{chapter:'heat-friction',title:'Simultaneous heat transfer and friction',tag:'HEAT TRANSFER · WALL FRICTION',inputs:[],...heatedFrictionInfo},
 wall:{chapter:6,title:'Supersonic Wave Lab',tag:'BUILD · TURN · INSPECT',description:'Build a piecewise-straight wall from segment angles and lengths, then inspect its compression shocks, expansion fans and local flow states.',inputs:[
 {key:'wallShape',label:'Wall template',value:'Compression ramp',options:['Compression ramp','Expansion corner','Custom wall']},
 {key:'expansionCornerInput',label:'Known input',value:expansionCornerInputs.angle,options:Object.values(expansionCornerInputs)},
 {key:'compressionCornerInput',label:'Known input',value:compressionModes.turn,options:Object.values(compressionModes)},
 {...input('compressionWaveAngle','Wave angle',40,0,90,.1,'°'),slider:false},
 {...input('compressionPressureRatio','Static pressure ratio',3,1,1000,.01,'p₂/p₁'),slider:false},
 {...input('compressionDownstreamMach','Downstream Mach',2,0,50,.01,'M₂'),slider:false},

 {...input('expansionPressureRatio','Static pressure ratio',.5,0,1,'any','p₂/p₁'),slider:false},
 {...input('expansionOutletMach','Outlet Mach number',3,1,1e6,.01,'M₂'),slider:false},
 input('theta','Turn angle',12,0,60,.1,'°'),{key:'branch',label:'Shock branch',value:'weak',options:['weak','strong']},
 {key:'boundaryMode',label:'Boundary layout',value:'Single wall',options:['Single wall','Channel']},
 {key:'channelSolver',label:'Solution method',value:'Shock–Expansion',options:['Shock–Expansion','Method of characteristics','Compare both']},
 input('trackingStep','Fan angular step Δθfan',.5,.25,2,.25,'°'),
 input('comparisonStation','Comparison station x/L',1,0,1,.01,''),
 input('trackingStation','Profile station x/L',1,0,1,.01,''),
 {key:'trackingRefine',label:'Check front refinement',value:'Off',options:['Off','On']},
 input('mocResolution','Characteristic resolution',81,31,201,10,'points'),
 input('mocStation','Profile station x/L',1,0,1,.01,''),
 {key:'mocLines',label:'Characteristic lines',value:'Shown',options:['Shown','Hidden']},
 {key:'channelHeightInput',label:'Known input',value:channelHeightModes.height,options:[...Object.values(channelHeightModes),wallCornerReflectionMode]},
 input('wallCornerRampAngle','Lower ramp angle θ₁',14,.1,45,.1,'°'),
 input('wallCornerUpperAngle','Upper wall downward turn θ₂',10,0,45,.1,'°'),
 input('channelHeight','Channel inlet height',1,channelHeightLimits.min,channelHeightLimits.max,.01,'m'),
 {...input('targetShockReflections','Target shock reflections',1,0,channelHeightLimits.maxReflections,1,''),slider:false},
 {key:'upperWallSegments',label:'Upper wall segments',type:'wall-segments',value:[{angle:0,length:3}]},
 {key:'wallSide',label:'Gas side',value:'Gas above wall',options:['Gas above wall','Gas below wall']},
 {key:'wallSegments',label:'Wall segments',type:'wall-segments',value:[{angle:12,length:1}]},M('M1',3),T,P,g
 ],model:'Steady 2D piecewise wall · weak attached shocks and centered expansions · horizontal inlet',equation:'δᵢ = θᵢ − θᵢ₋₁ · ν₂ − ν₁ = |δ| for expansion',limitations:'Local surface marching stops at the first sampled wave intersection or encounter with a later wall. Subsequent reflected waves, detached shocks and subsonic continuation are not solved. Lengths are actual segment lengths in metres; angles are signed absolute directions from horizontal. Gas side reverses compression/expansion selection.'},
 oblique:{chapter:6,title:'Oblique shock wave',tag:'COMPRESSION CORNER',description:'Change the wedge angle and watch the shock geometry and post-shock state respond.',inputs:[M('M1',3),input('theta','Ramp turn angle θ',15,0,40,.1,'°'),g,{key:'branch',label:'Shock branch',value:'weak',options:['weak','strong']}],model:'Attached, two-dimensional oblique shock · uniform downstream region',equation:'tan θ = 2 cot β (M₁² sin²β − 1) / [M₁²(γ + cos 2β) + 2]',limitations:'The attached-shock limit is checked. Detached-shock geometry is not approximated by a normal line.'},
 expansion:{chapter:6,title:'Prandtl–Meyer expansion',tag:'CENTERED EXPANSION FAN',description:'Turn a supersonic flow away from a wall through an isentropic expansion fan.',inputs:[M('M1',2),input('theta','Expansion turn angle θ',15,0,expansionAngleLimit({M1:2,gamma:1.4}),.1,'°'),g],model:'Steady, isentropic, centered expansion · calorically perfect gas',equation:'ν(M₂) = ν(M₁) + |θ|   ·   p₀₂ = p₀₁',limitations:'The infinite-Mach expansion limit is enforced. Displayed rays sample the continuous analytical fan.'},
 collision:{chapter:6,title:'Wave Interaction',tag:'PRESSURE · DIRECTION · SLIP LINE',description:'Solve opposing or same-direction shock interactions, including reflected expansion fans. Set the corner geometry and inspect the direct two-shock interaction.',inputs:[
 {key:'interactionType',label:'Interaction type',value:'Opposing shocks',options:['Opposing shocks','Same-direction shocks']},
 {key:'geometryMode',label:'Geometry mode',value:'Custom geometry',options:['Custom geometry']},
 M('M1',3),T,{...P,value:100},input('thetaUpper','First corner turn',10,.1,30,.1,'°'),input('thetaLower','Second corner turn',10,.1,30,.1,'°'),
 input('channelHeight','Channel height / upper clearance',2,.01,100,.01,'m'),input('cornerSpacing','Axial corner separation',1,0,100,.01,'m'),g
 ],model:'Steady planar perfect-gas flow · weak attached shocks and centered expansions · pressure and direction matching',equation:'p₄ = p₅ · θ₄ = θ₅ = φ',limitations:'Angles are positive upward. In opposing mode, the first corner is on the lower wall and the second on the upper wall. In same-direction mode both turns are additional upward turns on the lower wall. The view ends before the first downstream wall encounter; later reflections, Mach reflection, detached shocks and mixing are not solved. Dimensions are in metres. If a wall encounter precedes the direct interaction, use Custom wall / Channel / Shock–Expansion in Supersonic Wave Lab.'},
 tube:{chapter:7,title:'Shock tube',tag:'MOVING-WAVE SYSTEM',description:'Enter chamber pressures, a pressure ratio, the incident-shock speed or the induced gas speed. Explore the shock, contact surface and expansion fan.',inputs:[...pistonFields,...tubeEndFields,...sinusoidalFields,...closedPistonFields,input('valveInletSpeed','Initial gas speed',60,.001,10000,1,'m/s'),{key:'tubeSolutionMethod',label:'Solution method',value:tubeSolutionMethods[0],options:tubeSolutionMethods},...tubeFields,...finiteTubeFields,input('p1','Driven pressure',5,.1,200,1,'kPa'),input('p4','Driver pressure',200,1,2000,1,'kPa'),input('T1','Driven temperature',298.15,100,1500,1,'K'),input('T4','Driver temperature',293.15,100,1500,1,'K'),g],model:'Selected ideal gas and common initial velocity on both sides · before any end-wall reflection',equation:'p₂ = p₃   ·   u₂ = u₃',limitations:'Time animation shows the infinite-tube similarity solution. End walls and reflected waves are not included. Each chamber uses its selected ideal-gas properties.'},
 nozzle:{chapter:8,title:'Nozzle flow laboratory',tag:'QUASI-1D FLOW',description:'Choose a converging, diverging or converging–diverging passage and inspect its flow regime.',inputs:[
  {key:'nozzleView',label:'Nozzle view',value:'Internal flow',options:['Nozzle + external waves','Internal flow','External waves']},
  {key:'nozzleType',label:'Nozzle geometry',value:'Converging–diverging',options:['Converging–diverging','Converging','Diverging']},
  {key:'nozzleSolve',label:'Solve for',value:nozzleSolveModes[0],options:nozzleSolveModes,
   optionLabels:{[nozzleSolveModes[0]]:'Nozzle flow state',[nozzleSolveModes[2]]:'Design exit condition'}},
  {key:'nozzlePressureTarget',label:'Target condition',value:nozzlePressureTargets.onset,options:Object.values(nozzlePressureTargets)},
  {key:'nozzleDesignTarget',label:'Design target',value:nozzleDesignTargets[0],options:nozzleDesignTargets},
  {key:'nozzleSizingInput',label:'Known sizing input',value:nozzleSizingInputs[0],options:nozzleSizingInputs},
  input('nozzleExitPressure','Back pressure',47.42,.001,10000,.01,'kPa'),
  input('nozzleDesignMach','Design exit Mach',3.5,1.0001,20,.01,'Mₑ'),
  {...input('nozzleDesignAreaRatio','Design exit-to-throat area ratio',p.areaMach(3.5,1.4),1,Number.MAX_VALUE,'any','Aₑ/Aₜ'),slider:false},
  input('nozzleDesignPressureRatio','Exit-to-stagnation pressure ratio',1/p.isentropic(3.5,1.4).p0p,0,1,'any','pₑ/p₀'),
  {...input('nozzleTargetMassFlow','Target mass flow',.5,.000001,1e6,'any','kg/s'),slider:false},
  input('areaRatio','Exit-to-throat area',2,1.01,12,.01,'Aₑ/Aₜ'),
  input('contractionRatio','Inlet-to-exit area',2,1.01,12,.01,'Aᵢ/Aₑ'),
  {key:'outletCondition',label:'Outlet condition',value:'Matched isentropic',options:['Matched isentropic','Specified back pressure']},
  input('MIn','Inlet Mach number',.3,.01,8,.01,'Mᵢ'),
  {key:'sonicBranch',label:'Flow after sonic inlet',value:'supersonic',options:['supersonic','subsonic']},
  {key:'nozzleBackPressureInput',label:'Back pressure input',value:nozzleBackPressureInputs.ratio,options:Object.values(nozzleBackPressureInputs)},
  {key:'nozzleFlowRegime',label:'Flow regime',value:nozzleFlowRegimes.design,options:Object.values(nozzleFlowRegimes)},
  input('nozzleShockAreaRatio','Shock section',2,1,12,'any','Aₛ/Aₜ'),
  {...input('nozzleAbsoluteBackPressure','Back pressure (absolute)',101.325,.001,10000,'any','kPa'),slider:false},
  {key:'nozzleBackPressureBranch',label:'Flow regime at specified pressures',value:nozzleBackPressureBranches.choked,options:Object.values(nozzleBackPressureBranches)},
  input('backRatio','Back-to-reservoir pressure',.8,.001,1,.001,'pᵦ/p₀'),
  input('ambientRatio','External ambient pressure',.1,.00001,1,.00001,'pₐ/p₀'),
  input('p0','Stagnation pressure',500,1,10000,1,'kPa'),input('T0','Stagnation temperature',400,100,4000,1,'K'),
  input('minAreaCm2','Minimum flow area',6,.01,10000,.01,'cm²'),g,input('R','Gas constant',287,100,2200,1,'J/(kg·K)'),
  {key:'plotProperty',label:'Chart property',value:'Pressure',options:['Pressure','Mach number','Temperature']}
 ],model:'Steady, adiabatic quasi-1D ideal-gas flow · isentropic sections',equation:'A/A* = M⁻¹ [2(1 + (γ − 1)M²/2)/(γ + 1)]^[(γ + 1)/(2(γ − 1))]',limitations:'Cross-section-averaged analytical model. Full external jets and flow separation are not resolved.'},
 'nozzle-design':{chapter:8,title:'Method of Characteristics',tag:'MINIMUM-LENGTH NOZZLE',
  description:'Design the diverging contour of a planar minimum-length nozzle and compare two ways to march the characteristics.',
  inputs:[
   {key:'nozzleMocMethod',label:'Solution method',value:nozzleMocMethods.point,options:Object.values(nozzleMocMethods)},
   {key:'nozzleMocStart',label:'Starting section',value:nozzleMocStarts.sonic,options:Object.values(nozzleMocStarts)},
   input('mocInletMach','Inlet Mach number',1.5,1.000001,8,.01,'Mᵢ'),
   {key:'nozzleMocTarget',label:'Design target',value:nozzleMocTargets.mach,options:Object.values(nozzleMocTargets)},
   input('mocExitMach','Design exit Mach number',defaultMocTargets.mocExitMach,1.01,8,.01,'Mₑ'),
   {...input('mocExitPressureRatio','Exit-to-stagnation pressure ratio',defaultMocTargets.mocExitPressureRatio,0,1,'any','pₑ/p₀'),slider:false},
   {...input('mocExitAreaRatio','Exit-to-throat area ratio',defaultMocTargets.mocExitAreaRatio,1,p.areaMach(8,1.1),'any','Aₑ/Aₜ'),slider:false},
   {...input('mocThroatHalfHeight','Throat half-height',.05,.001,100,.001,'m'),sliderMax:1},
   input('mocFanRays','Number of fan rays',nozzleMocExamples[0].inputs.mocFanRays,4,400,1)
  ],
  model:'Steady, isentropic planar flow · method of characteristics',
  equation:'θmax = [ν(Mₑ) − ν(Mᵢ)]/2 · C−: ν + θ = constant · C+: ν − θ = constant',
  limitations:'Planar symmetric expansion from a sharp corner, with constant specific heats and uniform, axial flow at the starting section. The maximum wall angle is θmax = [ν(Me) − ν(Mi)]/2. The number of fan rays N sets the calculated angular step Δθ = θmax/N; it is a numerical resolution control.'},
 airfoil:{chapter:9,title:'Supersonic Airfoil Lab',tag:'CHAPTER 9 · TWO METHODS',description:'Compare shock–expansion and linearized predictions on the same sharp airfoil, inspect panel states and recover the linearized surface potential.',inputs:[
 {key:'airfoilMethod',label:'Solution method',value:'Compare both',options:['Compare both','Shock–Expansion','Linearized theory']},
 {key:'airfoilFieldMode',label:'Contour model',value:'Before first wave interaction',options:['Before first wave interaction','Schematic · independent waves','Local analytical · resolved regions']},
 {key:'airfoilShape',label:'Airfoil geometry',value:'Diamond',options:['Flat plate','Connected flat plates','Diamond','Asymmetric double wedge','Custom panels']},
 {key:'geometryInput',label:'Geometry definition',value:'Angles & lengths',options:['Angles & lengths','Dimensions']},
 {key:'upperSegments',label:'Upper surface segments',type:'segments',value:[{angle:4.573921259900861,length:0.5015974481593781}]},
 {key:'lowerSegments',label:'Lower surface segments',type:'segments',value:[{angle:-4.573921259900861,length:0.5015974481593781}]},
 input('bookAirfoilChord','Reference chord',1,.01,100,.01,'m'),
 input('airfoilSpan','Reference span',1,.01,100,.01,'m'),
 input('M','Freestream Mach',3,1.1,20,.01,'M∞'),input('alpha','Angle of attack α',4,-30,30,.1,'°'),
 {key:'plateLengthMode',label:'Length adjustment',value:'Adjust all lengths',options:['Adjust all lengths','Keep earlier lengths']},
 {key:'plateDefinition',label:'Plate geometry',value:'Two panels',options:['Two panels','Multiple panels']},
 input('bendHeight','Bend height / chord',.12,-.3,.3,.001,'h/c'),input('bendPosition','Bend location',.5,.05,.95,.01,'xᵦ/c'),
 input('diamondFrontAngle','Front-panel angle magnitude',4.573921259900861,.05,84,.05,'°'),input('diamondRearAngle','Rear-panel angle magnitude',4.573921259900861,.05,84,.05,'°'),input('diamondFrontLength','Front-panel length / chord',.5015974481593781,.001,2,.001,'Lf/c'),input('diamondRearLength','Rear-panel length / chord',.5015974481593781,.001,2,.001,'Lr/c'),
 input('thickness','Maximum thickness',.08,0,.2,.001,'t/c'),input('peak','Peak location',.5,.15,.85,.01,'x/c'),input('camber','Peak camber',0,-.08,.08,.001,'y/c'),
 {key:'upperProfile',label:'Upper vertices · x/c,y/c',type:'textarea',value:'0,0; 0.3,0.04; 0.7,0.03; 1,0'},
 {key:'lowerProfile',label:'Lower vertices · x/c,y/c',type:'textarea',value:'0,0; 0.3,-0.04; 0.7,-0.03; 1,0'},T,P,g
 ],model:'Steady 2D sharp airfoil · sequential weak shocks and centered expansions · small-disturbance comparison',equation:'Cp = (p − p∞)/q∞ · φ/(U∞c) = −½ ∫ Cp d(x/c)',limitations:'Surface panels and local trailing-edge pressure/direction matching are solved. Upstream wave intersections, subsequent downstream interactions, viscous wake thickness and mixing are not resolved. Shock–expansion requires attached shocks and supersonic surface states. Linearized potential is first order and uses zero perturbation potential at the leading edge.'},
 'critical-mach':{chapter:9,title:'Critical Mach Number',tag:'CHAPTER 9 · SONIC ONSET',
  description:'Estimate the freestream Mach number at which the flow first reaches Mach 1 on the airfoil surface.',
  inputs:[
   input('gamma','Specific heat ratio',1.4,1.01,2,.001,'γ'),
   {key:'criticalPressureSource',label:'Pressure input',value:manualPressure,options:[automaticPressure,manualPressure]},
   {key:'criticalNacaCode',label:'NACA airfoil code',value:'0012',type:'text'},
   input('criticalAlpha','Angle of attack',0,-15,15,.1,'°'),
   input('minimumIncompressibleCp','Minimum incompressible pressure coefficient',-.43,-3,-.01,.01,'Cₚ,₀ min'),
   {key:'compressibilityCorrection',label:'Compressibility correction',value:compareCriticalMach,options:[...criticalMachMethods,compareCriticalMach]},
  ],
  model:'Two-dimensional subsonic airfoil flow · constant specific heat ratio',
  equation:'Find where the corrected minimum surface Cp equals the sonic Cp from Eq. (9–115).',
  limitations:'Automatic mode matches low-speed measurements to the entered two-dimensional angle, using the effective angle when the wind-tunnel report provides it. Otherwise, the Wing AeroStruct 2D vortex panel solution uses the entered angle and assumes inviscid, attached flow. Manual mode needs the minimum incompressible Cp for the same airfoil and angle.'},
 linear:{chapter:9,title:'Linearized diamond airfoil',tag:'SMALL-DISTURBANCE THEORY',description:'Inspect surface pressure, lift and wave drag for a thin, symmetric double-wedge airfoil.',inputs:[input('M','Freestream Mach',3,1.1,8,.01,'M∞'),input('alpha','Angle of attack',4,-10,10,.1,'°'),input('thickness','Thickness-to-chord ratio',.08,0,.2,.005,'t/c')],model:'Linearized supersonic flow · small slopes and angle of attack',equation:'Cᴸ = 4α/√(M∞² − 1)   ·   Cᴰ = 4[α² + (t/c)²]/√(M∞² − 1)',limitations:'Angles in the equations are radians. This is an approximation, especially near Mach 1. Viscous drag and finite-span effects are absent.'},
 cone:{chapter:10,title:'Wedge & Cone Lab',tag:'AXISYMMETRIC SIMILARITY',description:'Compare two-dimensional wedge flow with axisymmetric cone flow; inspect shock angles and surface properties.',inputs:[{key:'bodyGeometry',label:'Geometry',value:'Cone',options:['Cone','Wedge','Compare both']},{key:'nearbyWall',label:'Nearby wall',value:'None',options:['None','Below wedge','Above wedge','Both walls']},
 {key:'wedgeBaseModel',label:'Base pressure model',value:wedgeBaseModels.freestream,options:Object.values(wedgeBaseModels)},
 input('wedgeWakeAngle','Separated streamline angle to axis',15,0,45,.1,'°'),
 input('wallDistance','Tip-to-wall distance',1,.001,100,.01,'m'),input('wedgeAlpha','Wedge angle of attack α',0,-20,20,.1,'°'),...wedgeInverseFields,input('M','Freestream Mach',2,1.2,6,.0001,'M∞'),input('thetaCone','Cone half-angle',10,1,35,.1,'°'),T,P,g],model:'Steady, inviscid, axisymmetric sharp cone · zero angle of attack',equation:'dVᵣ/dθ = Vθ   ·   Vθ(θc) = 0',limitations:'Adaptive RK4 step doubling and a bracketed shock-angle search. Strong branches and detached cones are outside this release. Full book-example acceptance is pending.'}
};
const wallSolverKeys=['channelSolver','comparisonStation','trackingStep','trackingStation','trackingRefine','mocResolution','mocStation','mocLines'];
function wallSolverFields(x,channel=false){
 if(!hasWallMethodChoice(x))return [];
 const method=channelSolverName(x.channelSolver),keys=['channelSolver'];
 if(method==='Compare both')keys.push('comparisonStation','trackingStep','trackingRefine','mocResolution','mocLines');
 if(method==='Method of characteristics')keys.push('mocResolution','mocStation','mocLines');
 if(method==='Shock–Expansion'&&channel)keys.push('trackingStep','trackingStation','trackingRefine');
 return labs.wall.inputs.filter(f=>keys.includes(f.key));
}
const inletBranchField={key:'inletBranch',label:'Inlet branch (sonic outlet)',value:'Subsonic',options:['Subsonic','Supersonic']};
function experimentInputs(id,x={}){
 if(id==='tube'&&x.unsteadyExperiment===sinusoidalExperiment){
  const keys=['unsteadyExperiment',...tubeEndKeys,'pistonEpsilon','pistonFrequency','pistonCycles','pistonTubeLength','finiteEndTime','finiteCells','p1','T1'];
  return labs.tube.inputs.filter(f=>keys.includes(f.key)).map(f=>f.key==='finiteEndTime'?{...f,max:100000,sliderMax:Math.max(100,x.finiteEndTime??0)}:f);
 }
 if(id==='tube'&&x.unsteadyExperiment===valveExperiment){
  const keys=['unsteadyExperiment',...tubeEndKeys,'valveInletSpeed','p1','T1'];
  if(x.tubeDomain===finiteTubeMode)keys.push('finiteValveLength','finiteEndTime','finiteCells');
  return labs.tube.inputs.filter(f=>keys.includes(f.key)).map(f=>f.key==='p1'?{...f,label:'Initial gas pressure'}:
   f.key==='T1'?{...f,label:'Initial gas temperature'}:f.key==='finiteEndTime'?{...f,max:10000,sliderMax:100}:f);
 }
 if(id==='tube'&&x.unsteadyExperiment===singlePistonExperiment){
  const keys=['unsteadyExperiment',...tubeEndKeys,'pistonSpeed1','pistonTubeLength','finiteEndTime','finiteCells','p1','T1'];
  return labs.tube.inputs.filter(f=>keys.includes(f.key)).map(f=>f.key==='pistonSpeed1'?{...f,label:'Piston speed'}:
   f.key==='p1'?{...f,label:'Initial gas pressure'}:f.key==='T1'?{...f,label:'Initial gas temperature'}:
   f.key==='finiteEndTime'?{...f,max:100000,sliderMax:Math.max(100,x.finiteEndTime??0)}:f);
 }
 if(id==='tube'&&x.unsteadyExperiment===pistonExperiment){
  const closed=x.pistonDomain===closedPistonMode;
  const keys=['unsteadyExperiment',...tubeEndKeys,'pistonDomain','pistonSpeed1','pistonSpeed2','pistonDelay','p1','T1'];
  if(closed)keys.push('pistonTubeLength','finiteEndTime','finiteCells');
  return labs.tube.inputs.filter(f=>keys.includes(f.key)).map(f=>f.key==='p1'?{...f,label:'Initial gas pressure'}:f.key==='T1'?{...f,label:'Initial gas temperature'}:
   f.key==='finiteEndTime'?{...f,max:100000,sliderMax:Math.max(100,x.finiteEndTime??0)}:f.key==='pistonDelay'&&closed?{...f,step:.001,sliderMax:1}:f);
 }
 if(id==='tube'){
  const finite=x.tubeDomain===finiteTubeMode;
  const knownFields={p4:tubeModes[0],driverRatio:tubeModes[1],shockRatio:tubeModes[2],
   inducedSpeed:tubeModes[3],tubeShockSpeed:tubeShockSpeedMode};
  const knownInput=x.tubeInput??tubeModes[0];
  return labs.tube.inputs.filter(f=>!['pistonSpeed1','pistonSpeed2','pistonDelay','valveInletSpeed','pistonDomain','pistonTubeLength','finiteValveLength','pistonEpsilon','pistonFrequency','pistonCycles'].includes(f.key))
   .filter(f=>finite||!f.key.startsWith('finite'))
   .filter(f=>x.tubeSolutionMethod!=='Linearized'||f.key!=='finiteCells')
   .filter(f=>!Object.hasOwn(knownFields,f.key)||knownFields[f.key]===knownInput);
 }
 if(['rayleigh','fanno'].includes(id)&&(x.ductProblem??'Single duct')!=='Single duct')return systemFields(id,x); 
 if(id==='fanno'){
  const mode=x.fannoInput??'Friction length';
  const {friction,temperature,pressure}=fannoInletMachModes;
  const inverse=Object.values(fannoInletMachModes).includes(mode);
  return [{key:'fannoInput',label:'Solve from',value:'Friction length',options:['Friction length','Outlet Mach',...Object.values(fannoInletMachModes)]},
   ...labs.fanno.inputs.filter(f=>f.key==='lambda'?mode==='Friction length'||mode===friction:!inverse||!['M1','T1'].includes(f.key)),
   ...(mode==='Friction length'?[]:[input('targetMach','Outlet Mach number',.8,.00001,100,.01,'M₂')]),
   ...(mode===temperature?[{...input('fannoTemperatureRatio','Outlet / inlet static temperature',1.5,.000001,1e12,.001,'T₂/T₁'),stationInput:true,sliderMax:3}]:[]),
   ...(mode===pressure?[{...input('fannoPressureRatio','Outlet / inlet static pressure',2,.000001,1e12,.001,'p₂/p₁'),stationInput:true,sliderMax:5}]:[]),
   ...(inverse?[input('inletT0','Inlet stagnation temperature',350,1,100000,.1,'K')]:[]),
   ...(mode===friction?[{...inletBranchField,sonicOutletOnly:true}]:[])];
 }

 if(id==='rayleigh'&&['Heat transfer + Inlet Mach','Heat transfer + Outlet Mach'].includes(x.rayleighInput)){const outlet=x.rayleighInput==='Heat transfer + Outlet Mach';return [{key:'rayleighInput',label:'Solve from',value:'Heat transfer',options:['Heat transfer + Inlet Mach','Heat transfer + Outlet Mach','Outlet Mach','Outlet pressure','Sonic outlet']},...labs.rayleigh.inputs.filter(f=>!outlet||!['M1','T1'].includes(f.key)),...(outlet?[{...input('targetMach','Outlet Mach',.8,.00001,50,.01,'M₂'),sliderMin:.01},input('inletT0','Inlet stagnation temperature',350,1,100000,.1,'K'),{...inletBranchField,sonicOutletOnly:true}]:[])];}
 if(id==='rayleigh'){const mode=x.rayleighInput??'Heat transfer';return [{key:'rayleighInput',label:'Solve from',value:'Heat transfer',options:['Heat transfer + Inlet Mach','Heat transfer + Outlet Mach','Outlet Mach','Outlet pressure','Sonic outlet']},...(mode==='Inlet Mach + outlet stagnation temperature'?[input('outletT0','Outlet stagnation temperature',400,1,100000,.1,'K')]:[]),...labs.rayleigh.inputs.filter(f=>(f.key!=='q'||mode==='Heat transfer')&&(!['M1','T1'].includes(f.key)||mode!=='Outlet Mach + stagnation temperatures')),...(['Outlet Mach','Outlet Mach + stagnation temperatures'].includes(mode)?[input('targetMach','Outlet Mach',.8,.00001,100,.01,'M₂')]:mode==='Outlet pressure'?[input('targetPressure','Outlet static pressure',80,.000001,1000000000,.1,'kPa')]:[])];}

 if(id==='wall'&&x.wallShape==='Custom wall'&&x.customInteraction===multiRampMode){
  const solution={key:'inletTerminal',label:'Inlet solution',value:'Wall reflections',
   options:['Wall reflections','Compression only','Normal shock',spikeInletMode],optionLabels:{'Normal shock':'Ramps + terminal shock'}};
  if(x.inletTerminal===spikeInletMode)return [solution,
   {...input('spikeHalfAngle','Spike half-angle',spikeInletGeometry.spikeHalfAngle,.01,45,.01,'°'),geometrySetting:true},
   {...input('spikeCowlArea','Cowl inlet area normal to region 2 flow, A₂',spikeInletGeometry.spikeCowlArea,.000001,10000,.001,'m²'),geometrySetting:true},
   {...input('spikeShockArea','Total area at the shock A₃ = A₄',spikeInletGeometry.spikeShockArea,.000001,10000,.001,'m²'),geometrySetting:true},
   M('M1',3),T,P,g];
  const flow=x.inletFlowSide??inletFlowSides[0],lower=flow!==inletFlowSides[0],independent=lower&&x.inletLowerDefinition===inletLowerDefinitions[1],reference=flow!=='Flow below wedge'||!independent;
  const terminal=x.inletTerminal==='Normal shock',automatic=useAutomaticInletGeometry(x);
  const fields=[
   {key:'inletFlowSide',label:'Flow side',value:inletFlowSides[0],options:inletFlowSides},
   solution,
   ...(lower?[{key:'inletLowerDefinition',label:'Lower-side geometry',value:inletLowerDefinitions[0],options:inletLowerDefinitions}]:[]),
   ...(canSizeInletGeometry(x)?[{key:'inletGeometryMode',label:'Geometry sizing',value:inletGeometryModes[0],options:inletGeometryModes,geometrySetting:true}]:[]),
  ];
  if(reference)fields.push({key:'inletLowerSegments',label:flow==='Flow below wedge'?'Reference ramps · mirrored below':'Upper ramps',type:'wall-segments'});
  if(independent)fields.push({key:'inletBottomSegments',label:'Lower ramps',type:'wall-segments'});
  if(!automatic){
   const wallFields=(side,[distance,length,start,shock])=>[
    input(distance,side+' wall distance',.5,.00001,10000,.01,'m'),
    input(length,side+' wall length',1,.00000005,8000000,.01,'m'),
    input(start,side+' wall start x',0,0,8000000,.01,'m'),
    ...(terminal?[input(shock,side+' terminal shock x',1,.00001,10000,.01,'m')]:[]),
   ];
   if(reference)fields.push(...wallFields(flow==='Flow below wedge'?'Upper reference':'Upper',inletWallDimensions.upper));
   if(independent)fields.push(...wallFields('Lower',inletWallDimensions.lower));
  }
  return [...fields,M('M1',2),T,P,g];
 }
 if(id==='wall'&&x.wallShape===ramjetMode)return [{key:'ramjetOrientation',label:'Inlet orientation',value:ramjetOrientations[0],options:ramjetOrientations},input('theta','Ramp turn angle',8,.01,40,.1,'°'),input('channelHeight','Inlet channel height',1,.01,100,.01,'m'),...wallSolverFields(x),M('M1',2),T,P,g];
 if(id==='wall'&&x.wallShape===shockFanMode)return [...labs.wall.inputs.filter(f=>['M1','T1','p1'].includes(f.key)),input('fanShockAngle','Lower-wall angle θₗ',10,.1,30,.1,'°'),input('fanExpansionAngle','Upper-wall angle θᵤ',10,.1,30,.1,'°'),...wallSolverFields(x)];
 if(id==='wall'){
  if(isWallCornerReflection(x))return labs.wall.inputs.filter(f=>['boundaryMode','channelHeightInput','wallCornerRampAngle','wallCornerUpperAngle','M1','T1','p1'].includes(f.key));
  const channel=x.wallShape==='Custom wall'&&x.boundaryMode==='Channel';
  const expansionCorner=x.wallShape==='Expansion corner';
  const compressionCorner=x.wallShape==='Compression ramp',compressionMode=x.compressionCornerInput??compressionModes.turn;
  const byPressure=expansionCorner&&x.expansionCornerInput===expansionCornerInputs.pressure,byDownstream=expansionCorner&&x.expansionCornerInput===expansionCornerInputs.downstream,byUpstream=expansionCorner&&x.expansionCornerInput===expansionCornerInputs.upstream;
  const keys=wallSolverFields(x,channel).map(f=>f.key);
  const heightDesign=channelSupportsHeightDesign(x);
  const fromReflections=heightDesign&&x.channelHeightInput===channelHeightModes.reflections;
  return labs.wall.inputs.filter(f=>!['wallCornerRampAngle','wallCornerUpperAngle'].includes(f.key)&&(!wallSolverKeys.includes(f.key)||keys.includes(f.key))&&f.key!=='wallShape'&&(f.key!=='theta'||x.wallShape!=='Custom wall'&&!byPressure&&!byDownstream&&(!compressionCorner||compressionMode===compressionModes.turn))&&(f.key!=='branch'||compressionCorner&&compressionMode===compressionModes.turn)&&(!['wallSegments','boundaryMode'].includes(f.key)||x.wallShape==='Custom wall')&&(!['channelHeight','upperWallSegments'].includes(f.key)||channel)&&
   (f.key!=='expansionCornerInput'||expansionCorner)&&(f.key!=='expansionPressureRatio'||byPressure)&&(f.key!=='expansionOutletMach'||byDownstream||byUpstream)&&(f.key!=='M1'||!byUpstream)&&
   (f.key!=='compressionCornerInput'||compressionCorner)&&
   (f.key!=='compressionWaveAngle'||compressionCorner&&compressionMode===compressionModes.wave)&&
   (f.key!=='compressionPressureRatio'||compressionCorner&&compressionMode===compressionModes.pressure)&&
   (f.key!=='compressionDownstreamMach'||compressionCorner&&compressionMode===compressionModes.downstream)&&
   (f.key!=='channelHeightInput'||heightDesign)&&(f.key!=='channelHeight'||!fromReflections)&&
   (f.key!=='targetShockReflections'||fromReflections)&&(f.key!=='wallSide'||!channel)).map(f=>f.key==='theta'?{...f,label:x.wallShape==='Expansion corner'?'Expansion turn angle':'Ramp turn angle',max:expansionCorner?expansionAngleLimit(x):40}:f.key==='wallSegments'?{...f,label:channel?'Lower wall segments':'Wall segments'}:f);
 }
 if(id==='airfoil')return labs.airfoil.inputs.filter(f=>{
  const flat=['Flat plate','Bent flat plate','Connected flat plates'].includes(x.airfoilShape),custom=x.airfoilShape==='Custom panels',angles=x.geometryInput==='Angles & lengths';
  if(['plateLengthMode','plateDefinition','bendHeight','bendPosition'].includes(f.key))return false;
  if(f.key==='bookAirfoilChord')return x.airfoilShape!=='Connected flat plates';
  if(f.key==='airfoilFieldMode')return x.airfoilMethod!=='Linearized theory';
  if(f.key==='geometryInput')return custom||x.airfoilShape==='Diamond';
  if(f.key.startsWith('diamond')){if(x.airfoilShape!=='Diamond')return false;const mode=x.geometryInput==='Angles & lengths'?'Angle & length ratio':x.geometryInput;return mode==='Angles'?['diamondFrontAngle','diamondRearAngle'].includes(f.key):mode==='Length ratios'?['diamondFrontLength','diamondRearLength'].includes(f.key):['diamondFrontAngle','diamondFrontLength'].includes(f.key);}
  if(f.key==='upperSegments'&&x.airfoilShape==='Connected flat plates')return true;
  if(f.key==='upperSegments'&&x.airfoilShape==='Bent flat plate')return x.plateDefinition==='Multiple panels';
  if(f.key==='upperSegments')return !flat&&angles&&x.airfoilShape!=='Diamond';
  if(f.key==='lowerSegments')return custom&&angles;
  if(['thickness','peak'].includes(f.key))return false;
  if(f.key==='camber')return false;
  if(['upperProfile','lowerProfile'].includes(f.key))return custom&&!angles;
  return true;
 }).map(f=>f.key==='alpha'&&x.airfoilShape==='Connected flat plates'?{...f,label:'Inlet flow angle α'}:f.key==='upperSegments'&&x.airfoilShape==='Connected flat plates'?{...f,label:'Connected plate segments'}:f.key==='upperSegments'&&x.airfoilShape==='Bent flat plate'?{...f,label:'Plate segments'}:f.key==='upperSegments'&&x.airfoilShape==='Diamond'?{...f,label:'Upper segments · lower mirrored'}:f.key==='geometryInput'?{...f,options:x.airfoilShape==='Diamond'?['Angles','Length ratios','Angle & length ratio']:x.airfoilShape==='Custom panels'?['Angles & lengths','Coordinates']:['Angles & lengths','Dimensions']}:f.key==='T1'?{...f,label:'Freestream temperature'}:f.key==='p1'?{...f,label:'Freestream pressure'}:f);

 if(id==='collision')return labs.collision.inputs.filter(f=>f.key!=='geometryMode').map(f=>f.key==='thetaUpper'?{...f,label:x.interactionType==='Same-direction shocks'?'First wall angle θ₁':'Lower-wall angle θₗ'}:f.key==='thetaLower'?(x.interactionType==='Same-direction shocks'?{...f,label:'Second-wall angle θ₂',min:(x.thetaUpper??10)+f.min,max:(x.thetaUpper??10)+f.max,displayOffset:x.thetaUpper??10,help:'Absolute wall angle measured from the horizontal.'}:{...f,label:'Upper-wall angle θᵤ',min:-f.max,max:-f.min,displayScale:-1,help:'Signed wall angle measured from the horizontal; clockwise is negative.'}):f.key==='cornerSpacing'?{...f,help:x.interactionType==='Same-direction shocks'?'Axial distance between the two lower-wall corners.':'Upper corner x minus lower corner x. The lower corner is at x = 0.'}:f);
 if(id==='balances')return labs.balances.inputs.filter(f=>f.key!=='M2'||x.balanceMode!=='Solve outlet speed').map(f=>f.key==='p2'&&x.balanceMode==='Solve outlet speed'?{...f,section:'Outlet state'}:f);
 if(id==='cone'){
  const wedge=x.bodyGeometry==='Wedge',baseExpansion=wedgeBaseExpansionEnabled(x);
  const byAngle=wedge&&x.wedgeKnownInput===wedgeKnownInputs.angle;
  const byPressure=wedge&&x.wedgeKnownInput===wedgeKnownInputs.pressure;
  const show={
   nearbyWall:wedge,wallDistance:wedge&&x.nearbyWall&&x.nearbyWall!=='None',
   wedgeBaseModel:wedge&&(!x.nearbyWall||x.nearbyWall==='None'),wedgeWakeAngle:baseExpansion,
   wedgeAlpha:wedge&&!baseExpansion||x.bodyGeometry==='Compare both',wedgeKnownInput:wedge,
   wedgeShockFace:byAngle||byPressure,wedgeShockBeta:byAngle,
   wedgeShockPressureRatio:byPressure,wedgePressureSolution:byPressure,M:!byAngle&&!byPressure,
  };
  return labs.cone.inputs.filter(f=>!Object.hasOwn(show,f.key)||show[f.key])
   .map(f=>f.key==='thetaCone'?{...f,label:wedge?'Wedge half-angle':x.bodyGeometry==='Compare both'?'Common body half-angle':'Cone half-angle'}:
    f.key==='T1'?{...f,label:'Freestream temperature'}:f.key==='p1'?{...f,label:'Freestream pressure'}:f);
 }
 if(id==='normal'){
  const unused=x.velocityInput==='Flow speed'?'M1':'inletSpeed';
  return labs.normal.inputs.filter(f=>f.key!==unused);
 }
 if(id==='expansion')return labs.expansion.inputs.map(f=>f.key==='theta'?{...f,max:expansionAngleLimit(x)}:f);
 if(id!=='nozzle')return labs[id].inputs;
 x=normalizeNozzleSolveMode(x);
 const type=x.nozzleType??'Converging–diverging';
 const cd=type==='Converging–diverging';
 const inverse=cd&&x.nozzleSolve===nozzleSolveModes[1];
 const design=cd&&x.nozzleSolve===nozzleSolveModes[2];
 const supply=inverse&&x.nozzlePressureTarget===nozzlePressureTargets.massFlow;
 const specified=nozzleHasSpecifiedBackPressure(x),absolute=nozzleUsesAbsoluteBackPressure(x);
 const byRegime=nozzleUsesFlowRegime(x),byMach=nozzleUsesInletMach(x);
 const sizeByFlow=design&&x.nozzleSizingInput===nozzleSizingInputs[1];
 const target=x.nozzleDesignTarget??nozzleDesignTargets[0];
 return labs.nozzle.inputs.filter(f=>{
  if(f.key==='nozzleSolve')return cd;
  if(['nozzleDesignTarget','nozzleSizingInput'].includes(f.key))return design;
  if(f.key==='nozzlePressureTarget')return inverse;
  if(f.key==='nozzleExitPressure')return inverse&&!supply;
  if(f.key==='nozzleDesignMach')return design&&target===nozzleDesignTargets[0];
  if(f.key==='nozzleDesignAreaRatio')return design&&target===nozzleDesignTargets[1];
  if(f.key==='nozzleDesignPressureRatio')return design&&target===nozzleDesignTargets[2];
  if(f.key==='nozzleTargetMassFlow')return supply||sizeByFlow;
  if(f.key==='nozzleAbsoluteBackPressure')return supply||absolute;
  if(f.key==='nozzleBackPressureInput')return specified&&!byMach;
  if(f.key==='nozzleFlowRegime')return byRegime;
  if(f.key==='nozzleShockAreaRatio')return nozzleUsesKnownShock(x);
  if(f.key==='nozzleBackPressureBranch')return cd&&absolute&&x.nozzlePressureType==='Static pressure';
  if(f.key==='p0'&&inverse)return false;
  if(f.key==='minAreaCm2'&&sizeByFlow)return false;
  if(f.key==='backRatio')return specified&&!absolute&&!byRegime&&!byMach;
  if(f.key==='areaRatio'&&design)return false;
  if(f.key==='ambientRatio')return ['External waves','Nozzle + external waves'].includes(x.nozzleView)&&type==='Diverging'&&x.outletCondition!=='Specified back pressure';
  if(f.key==='areaRatio')return type!=='Converging';
  if(f.key==='contractionRatio')return type==='Converging';
  if(f.key==='outletCondition')return type==='Diverging'||type==='Converging';
  if(f.key==='MIn')return type==='Diverging'||byMach;
  if(f.key==='sonicBranch')return type==='Diverging';
  return true;
 }).map(f=>{
  if(f.key==='outletCondition'&&type==='Converging')
   return {...f,selection:byMach?'Matched isentropic':'Specified back pressure'};
  if(f.key==='nozzleBackPressureInput')return {...f,options:f.options.filter(option=>
   option!==nozzleBackPressureInputs.inletMach&&(cd||option!==nozzleBackPressureInputs.regime))};
  if(f.key==='MIn'&&byMach)return {...f,min:0,max:1,step:'any'};
  if(f.key==='nozzleShockAreaRatio')return {...f,max:x.areaRatio??f.max};
  if((sizeByFlow||supply)&&['p0','T0'].includes(f.key))return {...f,stagnationOnly:true};
  if(f.key==='minAreaCm2')return {...f,label:type==='Converging'?'Exit area':type==='Diverging'?'Inlet area':'Throat area'};
  if(type==='Diverging'&&f.key==='backRatio')return {...f,label:'Back-to-inlet stagnation pressure'};
  if(type==='Diverging'&&f.key==='areaRatio')return {...f,label:'Exit-to-inlet area',unit:'Aₑ/Aᵢ'};
  return f;
 });
}
function rawInputDefinitions(id,x={}){return [...(id==='tube'&&isShockTube(x)?tubeGasFields(x):gasInputFields(x,id==='tube'?undefined:id)),...(['rayleigh','fanno'].includes(id)&&(x.ductProblem??'Single duct')==='Single duct'?systemFields(id,x):[]),...(id==='rayleigh'&&(x.ductProblem??'Single duct')==='Single duct'&&x.rayleighInput==='Outlet Mach + stagnation temperatures'?[input('inletT0','Inlet stagnation temperature',350,1,100000,.1,'K'),input('outletT0','Outlet stagnation temperature',400,1,100000,.1,'K'),{...inletBranchField,sonicOutletOnly:true}]:[]),...experimentInputs(id,x).filter(f=>!['gamma','R'].includes(f.key)).map(f=>expandedInput(id==='wall'&&x.wallShape==='Expansion corner'?'expansion':id,f))];}
function singleFannoFrictionFields(x,includeLength){
 return [{key:'ductSection',label:'Cross section',value:'Circular',options:['Circular','Rectangular']},
  ...(x.ductSection==='Rectangular'?[input('ductWidth','Width',.05,.000001,1000,.001,'m'),input('ductHeight','Height',.05,.000001,1000,.001,'m')]:
   [input('hydraulicDiameter','Hydraulic diameter',.05,.000001,1000,.001,'m')]),
  ...(includeLength?[input('ductLength','Duct length',1,0,1e6,.01,'m')]:[]),
  input('frictionFactor','Friction factor',.005,.000001,1,.0001,''),
  {key:'frictionConvention',label:'Friction convention',value:'Fanning',options:['Fanning','Darcy']},
 ];
}
function ductInputDefinitions(id,x={}){let fields=rawInputDefinitions(id,x);if(id==='rayleigh'&&x.ductProblem!=='Upstream adjustment to sonic outlet'&&x.ductSolve!=='Upstream reference + sonic outlet')fields=fields.flatMap(f=>f.key==='p1'?[{key:'inletPressureType',label:'Inlet pressure type',value:'Static pressure',options:['Static pressure','Stagnation pressure']},{...f,label:x.inletPressureType==='Stagnation pressure'?'Inlet stagnation pressure':'Inlet static pressure'}]:f.key==='reservoirP0'?[{key:'reservoirPressureType',label:'Supply pressure type',value:'Stagnation pressure',options:['Stagnation pressure','Static pressure']},...(x.reservoirPressureType==='Static pressure'&&x.ductProblem==='Reservoir-fed duct'?[input('supplyReferenceMach','Supply reference Mach (static pressure)',.4,.000001,.999999,.01,'Mref')]:[]),{...f,label:x.reservoirPressureType==='Static pressure'?'Supply reference static pressure':f.label}]:[f]);if(!['rayleigh','fanno'].includes(id)||(x.ductProblem??'Single duct')!=='Single duct')return fields;
const choices=[inletVelocity,{key:'temperatureInput',label:'Inlet temperature specified as',value:'Static temperature',options:['Static temperature','Stagnation temperature']}];
if(fields.some(f=>f.key==='M1'))fields=fields.flatMap(f=>f.key==='M1'?[choices[0],x.velocityInput==='Flow speed'?input('inletSpeed','Inlet flow speed',200,.000001,100000,.1,'m/s'):f]:[f]);
if(fields.some(f=>f.key==='T1'))fields=fields.flatMap(f=>f.key==='T1'?[choices[1],x.temperatureInput==='Stagnation temperature'?input('inletT0','Inlet stagnation temperature',350,1,100000,.1,'K'):f]:[f]);
if(id!=='fanno')return fields;
if(x.fannoInput==='Outlet Mach')return [...fields,...singleFannoFrictionFields(x,false)];
return fields.flatMap(f=>f.key==='lambda'?[{key:'frictionInput',label:'Friction input',value:'Dimensionless',options:['Dimensionless','Length and friction factor']},
 ...(x.frictionInput==='Length and friction factor'?singleFannoFrictionFields(x,true):[f])]:[f]);}
// Keep each station's known data together, including the selectors attached to it.
const stationInputGroups=[
 ['velocityInput','M','calculatorConeGiven','calculatorConeAngle','calculatorConeBeta','calculatorConeSurfaceMach','M1','inletSpeed','inletPressureType','referencePressureType','p1','temperatureInput','inverseTemperatureType','referenceTemperatureType','T1','inletT0','inletBranch'],
 ['driverPressureType','p4','driverTemperatureType','T4'],
 ['supplyReferenceMach','reservoirPressureType','reservoirP0','supplyTemperatureType','reservoirT0'],
 ['MIn','nozzlePressureType','p0','nozzleTemperatureType','T0'],
 ['M2','targetMach','outletPressureType','p2','targetPressure','fannoTemperatureRatio','fannoPressureRatio','backPressure','nozzleBackPressureInput','nozzleAbsoluteBackPressure','backRatio','nozzleBackPressureBranch','nozzleFlowRegime','nozzleShockAreaRatio','outletTemperatureType','T2','outletT0'],
];
const stationGroupByKey=new Map(stationInputGroups.flatMap(group=>group.map(key=>[key,group])));
function groupStationInputs(fields){
 const byKey=new Map(fields.map(field=>[field.key,field]));
 const emitted=new Set();
 return fields.flatMap(field=>{
  const group=stationGroupByKey.get(field.key);
  if(!group)return [field];
  if(emitted.has(group))return [];
  emitted.add(group);
  return group.map(key=>byKey.get(key)).filter(Boolean).map(member=>({...member,stationInput:true}));
 });
}
export function inputDefinitions(id,x={}){
 if(id==='heat-friction')return inputDefinitions('rayleigh',{...heatedFrictionPreset,...x,ductProblem:heatedFrictionMode}).filter(f=>f.key!=='ductProblem');
 if(id==='nozzle-design'){
  const [fluid,gamma]=gasInputFields(x,id);
  const supersonic=x.nozzleMocStart===nozzleMocStarts.supersonic;
  const targetKey=nozzleMocTargetFields[x.nozzleMocTarget??nozzleMocTargets.mach];
  const fields=labs[id].inputs
   .filter(field=>field.key!=='mocInletMach'||supersonic)
   .filter(field=>!Object.values(nozzleMocTargetFields).includes(field.key)||field.key===targetKey)
   .map(field=>{
    if(!supersonic)return field;
    if(field.key==='mocThroatHalfHeight')return {...field,label:'Inlet half-height'};
    if(field.key==='mocExitAreaRatio')return {...field,label:'Exit-to-inlet area ratio',unit:'Aₑ/Aᵢ'};
    return field;
   });
  return [
   {...fluid,help:'Select a working gas to set γ, or choose Custom gas to enter it directly.'},
   {...gamma,min:1.1,max:1.67},
   ...fields
  ];
 }
 if(id==='foundations'){
  const mode=x.calculatorMode??calculatorModes.isentropic,range=calculatorMachRange(mode);
  const ratioField=mode===calculatorModes.oblique?calculatorObliqueRatioField(x):null;
  const obliqueField={
   [obliqueInputs.wave]:'calculatorObliqueBeta',[obliqueInputs.normalMach]:'calculatorObliqueNormalMach',
   [obliqueInputs.downstreamMach]:'calculatorObliqueDownstreamMach',
  }[x.calculatorObliqueGiven]??'calculatorTurn';
  const coneField={
   [conicalInputs.wave]:'calculatorConeBeta',[conicalInputs.surfaceMach]:'calculatorConeSurfaceMach',
  }[x.calculatorConeGiven]??'calculatorConeAngle';
  const visibleFields=mode===calculatorModes.oblique?['calculatorObliqueGiven',
   ...(ratioField?['calculatorObliqueRatio','calculatorObliqueBeta']:[obliqueField])]:
   mode===calculatorModes.conical?['calculatorConeGiven',coneField]:[];
  const knownFields=calculatorKnownFields(x);
  const inverse=ratioField||knownFields.some(f=>f.key==='calculatorKnownValue');
  const fields=labs.foundations.inputs
   .filter(f=>f.key==='calculatorMode'||f.key==='T1'||f.key==='p1'||visibleFields.includes(f.key)||f.key==='M'&&!inverse)
   .map(f=>f.key===ratioField?.key?ratioField:f.key==='M'?{...expandedInput(id,f),...range,sliderMin:range.min,sliderMax:range.max,
      ...([calculatorModes.normal,calculatorModes.oblique].includes(mode)?{label:'Upstream Mach number',unit:'M₁'}:{})}:f);
  const [calculation,...remaining]=fields;
  const obliqueFields=mode===calculatorModes.oblique?remaining.filter(f=>visibleFields.includes(f.key)):[];
  return groupStationInputs(stateInputFields(id,x,[calculation,
   ...gasInputFields(x,id).map(f=>f.key==='gamma'?{...f,readOnly:false}:f),
   ...obliqueFields,...knownFields,...remaining.filter(f=>!obliqueFields.includes(f))]));
 }
 if(id==='critical-mach'){
  const automatic=(x.criticalPressureSource??automaticPressure)===automaticPressure;
  const [fluid,gamma]=gasInputFields(x,id);
  return [
   {...fluid,help:'Choose Custom gas to enter a different specific heat ratio.'},gamma,
   ...labs[id].inputs.filter(field=>field.key!=='gamma').filter(field=>field.key==='minimumIncompressibleCp'?!automatic:
    !['criticalNacaCode','criticalAlpha'].includes(field.key)||automatic)
  ];
 }
 const fields=stateInputFields(id,x,ductInputDefinitions(id,x)).map(f=>id==='rayleigh'&&f.key==='M1'&&(x.ductSolve==='Upstream reference + sonic outlet'||x.ductProblem==='Upstream adjustment to sonic outlet')?{...f,min:.00001,max:.999999,sliderMin:.00001,sliderMax:.999999}:f);
 const ordered=id==='rayleigh'?
  ['ductProblem','fluid','ductSolve','rayleighInput'].flatMap(key=>fields.filter(f=>f.key===key))
   .concat(fields.filter(f=>!['ductProblem','fluid','ductSolve','rayleighInput'].includes(f.key))):
  fields;
 return groupStationInputs(ordered);
}
export function nozzleInfo(x){
 x=normalizeNozzleSolveMode(x);
 const base=labs.nozzle,type=x.nozzleType??'Converging–diverging';
 if(type==='Converging–diverging'&&x.nozzleSolve===nozzleSolveModes[1]&&x.nozzlePressureTarget===nozzlePressureTargets.massFlow)return {...base,
  description:'Find the reservoir stagnation pressure that delivers the target mass flow at the specified back pressure.'};
 if(type==='Converging–diverging'&&x.nozzleSolve===nozzleSolveModes[2]&&x.nozzleSizingInput===nozzleSizingInputs[1])
  return {...base,description:'Find the throat and exit areas for the target mass flow and a perfectly expanded supersonic exit.'};
 if(['External waves','Nozzle + external waves'].includes(x.nozzleView))return {description:x.nozzleView==='Nozzle + external waves'?'Follow the complete schematic planar nozzle and the first pair of waves from its exit lips.':'Match the local jet pressure to the ambient through a centered expansion or a weak attached oblique shock.',model:'Local planar upper-lip model · uniform axial exit · pressure-matched free jet boundary',equation:'p₂ = pₐ   ·   expansion: Δθ = ν(M₂) − ν(Mₑ)   ·   shock: θ–β–M',limitations:'External waves shows a local upper lip. Nozzle + external waves shows the complete schematic planar nozzle and mirrored first lip waves, ending at their first centerline interaction. A sonic-exit fan is schematic in the combined view; use the local view for its simple-wave details. This is not a full interacting or axisymmetric jet solution. Opposite-lip interactions, reflections, shock cells, Mach disks, separation and mixing are not computed. Ambient is treated as a constant-pressure boundary.'};
 if(type==='Converging')return {description:'Accelerate reservoir air through a converging nozzle and find its sonic exit-pressure limit.',model:'Converging nozzle · reservoir inlet · isentropic internal flow',equation:'p*/p₀ = [2/(γ + 1)]^[γ/(γ − 1)]   ·   pₑ = max(pᵦ, p*)',limitations:'The minimum area is the exit. Once choked, reducing back pressure changes the external jet, not the internal exit Mach or pressure. Use External waves for a local planar lip expansion; the full jet is not resolved.'};
 if(type==='Diverging')return x.outletCondition==='Specified back pressure'?{description:'Prescribe the inlet Mach and back pressure to locate a normal shock or identify external pressure adjustment.',model:'Diverging passage · prescribed inlet state and back pressure · isentropic sections with up to one normal shock',equation:'pₑ(Aₛ/Aᵢ) = pᵦ   ·   T₀₂ = T₀₁   ·   p₀₂ < p₀₁ across a shock',limitations:'A normal shock requires a supersonic upstream stream. Pressure above the shock-at-inlet limit cannot preserve the prescribed inlet Mach. A subsonic inlet permits only its matched outlet pressure. Use External waves for local lip adjustment. Separation and unstart are not resolved; x/L follows the schematic area distribution.'}:{description:'Prescribe the inlet Mach number: a diverging passage decelerates subsonic flow and accelerates supersonic flow.',model:'Diverging passage · prescribed inlet Mach and stagnation state · isentropic branch',equation:'Aₑ/A* = (Aₑ/Aᵢ)(Aᵢ/A*)   ·   choose the inlet Mach branch',limitations:'The inlet Mach and area ratio fix the matched outlet pressure. Select Specified back pressure to test a normal shock on the supersonic branch. Local lip waves are available in External waves; separation is not resolved; a sonic inlet requires a downstream branch.'};
 return {description:'Vary back pressure to find subsonic flow, choking, an internal normal shock and external pressure adjustment.',model:'Converging–diverging nozzle · reservoir inlet · isentropic sections with up to one normal shock',equation:base.equation,limitations:'The divergent area increases monotonically. Shock location Aₛ/Aₜ is calculated; x/L uses the displayed schematic area distribution. Use External waves for local lip adjustment. Full jets and flow separation are not resolved.'};
}

export function defaults(id){if(id==='heat-friction')return {...defaults('rayleigh'),...heatedFrictionPreset};return {...(id==='wall'?{...spikeInletGeometry,customInteraction:'',inletFlowSide:inletFlowSides[0],inletLowerDefinition:inletLowerDefinitions[0],inletLowerHeightRatio:.5,inletLowerWallLengthRatio:1,inletLowerStartRatio:0,inletLowerCowlRatio:1,inletBottomSegments:[{angle:-8,length:1}],inletSolutionVersion:2,inletGeometryMode:inletGeometryModes[0],inletReference:2,inletHeightRatio:.5,inletCowlRatio:1,inletTerminal:'Wall reflections',inletLowerSegments:multiRampPreset.inletLowerSegments.map(p=>({...p})),inletUpperWallRatio:1,inletUpperStartRatio:0}:{}),...(id==='wall'?{fanShockAngle:10,fanExpansionAngle:10}:{}),...(id==='wall'?{ramjetOrientation:ramjetOrientations[0]}:{}),...(['airfoil','fanno','wall','tube','cone','rayleigh'].includes(id)?{bookExample:''}:{}),...stateInputDefaults,...systemDefaults,...(id==='tube'?tubeGasDefaults:{}),...Object.fromEntries(labs[id].inputs.map(x=>[x.key,x.value])),...(id==='fanno'?{fannoTemperatureRatio:1.5,fannoPressureRatio:2}:{}),...(id==='rayleigh'?{rayleighInput:'Heat transfer + Inlet Mach',targetMach:.8,targetPressure:80}:{}),...(id==='balances'?controlVolumePreset():{}),inletT0:350,outletT0:400,inletBranch:'Subsonic',targetMach:.8,fannoInput:'Friction length',fluid:'Air',gamma:1.4,R:287,...(id==='nozzle-design'?{...nozzleMocExamples[0].inputs,bookExample:nozzleMocExamples[0].value}:{}),...(['wall','oblique','expansion'].includes(id)?{cornerView:'Analytical contours',cornerColorVersion:1}:{})};}
export function calculate(id,x,publishedPressure){
 if(id==='heat-friction')return solveDuctSystem(id,{...x,ductProblem:heatedFrictionMode});
 if(id==='nozzle-design'){
  const method=x.nozzleMocMethod??nozzleMocMethods.point;
  const compare=method===nozzleMocMethods.compare;
  const methods=compare?[nozzleMocMethods.point,nozzleMocMethods.region]:[method];
  const designs=methods.map(nozzleMocMethod=>{
   try{return designMinimumLengthNozzle({...x,nozzleMocMethod});}
   catch(error){
    if(!compare)throw error;
    throw new p.PhysicsError(error.code??'solver-error',`${nozzleMocMethod} · ${error.message}`);
   }
  });
  const first=designs[0],supersonic=first.inletMach>1;
  const areaUnit=supersonic?'Aₑ/Aᵢ':'Aₑ/Aₜ';
  const metrics=[
   ['Diverging section length','m','length'],
   ['Exit height','m','exitHeight'],
   [supersonic?'Exit-to-inlet area ratio':'Exit-to-throat area ratio',areaUnit,'areaRatio'],
   ['Relative area difference','%','areaErrorPct']
  ];
  const common=[
   ...(supersonic?[row('Inlet Mach number',first.inletMach,'Mᵢ')]:[]),
   row('Exit Mach number',first.exitMach,'Mₑ'),
   row('Exit flow angle',first.exitAngle,'°'),
   row(supersonic?'Wall angle at inlet corner':'Wall angle at throat',first.wallAngle,'°'),
   row('Isentropic area ratio',first.isentropicAreaRatio,areaUnit),
   row('Exit pressure ratio',first.exitPressureRatio,'pₑ/p₀'),
   row('Exit temperature ratio',first.exitTemperatureRatio,'Tₑ/T₀')
  ];
  const table=compare?metrics.map(([label,unit,key])=>{
   const [point,region]=designs.map(design=>design[key]);
   return {label,unit,values:[point,region,region-point]};
  }):null;
  const rows=compare?[...common,...table.flatMap(({label,unit,values})=>
   [...methods,'Region − Point'].map((column,i)=>({...row(`${label} · ${column}`,values[i],unit),panel:'nozzleComparison'}))
  )]:[...common,...metrics.map(([label,unit,key])=>row(label,first[key],unit))];
  const notice=designs.some(design=>Math.abs(design.areaErrorPct)>1)?
   'The exit area differs by more than 1% from the isentropic value. Increase the number of fan rays to check mesh convergence.':null;
  const {name,gamma}=gasInfo(x);
  const result=compare?{nozzleComparison:{methods,table},designs}:first;
  const scene=compare?{kind:'nozzleMocComparison',designs}:{kind:'nozzleMoc',...first};
  const chart=nozzleMocPlots(designs)[0].chart;
  return {id,inputs:x,gas:{name,gamma},model:labs[id].model,result,rows,chart,scene,
   checks:{},notice,shockDetails:[],version:'0.1.0'};
 }
 if(id==='critical-mach'){
  const {minimumIncompressibleCp,gamma,compressibilityCorrection}=x;
  const pressureInput=resolveCriticalPressure(x,publishedPressure);
  const result={...solveCriticalMach(pressureInput?.cp??minimumIncompressibleCp,gamma,compressibilityCorrection),pressureInput};
  const rows=result.corrections
   ?result.corrections.flatMap(({method,mach,pressureCoefficient})=>[
    row(`Critical Mach number · ${method}`,mach,'Mcr'),
    row(`Sonic pressure coefficient · ${method}`,pressureCoefficient,'Cp,cr'),
   ])
   :[row('Critical Mach number',result.mach,'Mcr'),row('Sonic pressure coefficient',result.pressureCoefficient,'Cp,cr')];
  const workingGas=gasInfo(x);
  return {id,inputs:x,gas:{name:workingGas.name,gamma:workingGas.gamma},model:labs[id].model,
   result,chart:result.chart,scene:null,rows,checks:{},shockDetails:[],notice:null,version:'0.1.0'};
 }
 const finite=id==='tube'&&x.tubeDomain===finiteTubeMode&&![pistonExperiment,singlePistonExperiment,valveExperiment,sinusoidalExperiment].includes(x.unsteadyExperiment);
 if(id==='foundations')x={...x,M:resolveCalculatorMach(x)};
 if(id==='cone'&&wedgeBaseExpansionEnabled(x))x={...x,wedgeAlpha:0};
 const wedgeShock=id==='cone'&&x.bodyGeometry==='Wedge'?resolveWedgeInput(x):null;
 if(wedgeShock){
  const {min,max}=expandedInput('cone',{key:'M'});
  const tolerance=1e-8;
  if(wedgeShock.M>=min-tolerance&&wedgeShock.M<=max+tolerance)
   wedgeShock.M=Math.max(min,Math.min(max,wedgeShock.M));
  x={...x,M:wedgeShock.M};
 }
 // The inlet Mach is unknown in this expansion inverse. Convert prescribed
 // stagnation quantities at the *solved* inlet Mach, not a stale UI value.
 if(!x._stateInputsResolved&&(id==='expansion'||id==='wall'&&x.wallShape==='Expansion corner')&&
    x.expansionCornerInput===expansionCornerInputs.upstream&&
    (x.inletPressureType==='Stagnation pressure'||x.temperatureInput==='Stagnation temperature')){
  x={...x,M1:expansionFromInputs(x,x.gamma??1.4).M1};
 }
 x=normalizeStateInputs(id,id==='nozzle'?resolveNozzleCase(x):x);
 if(id==='foundations'&&x.calculatorMode&&x.calculatorMode!==calculatorModes.isentropic)
  return calculateAppendix(x,gasInfo(x));
 const closed=id==='tube'&&x.unsteadyExperiment===pistonExperiment&&x.pistonDomain===closedPistonMode;
 const closedValve=id==='tube'&&x.unsteadyExperiment===valveExperiment&&x.tubeDomain===finiteTubeMode;
 const single=id==='tube'&&x.unsteadyExperiment===singlePistonExperiment;
 const sinusoidal=id==='tube'&&x.unsteadyExperiment===sinusoidalExperiment;
 const shockTube=id==='tube'&&isShockTube(x);
 if(shockTube&&x.tubeSolutionMethod==='Linearized'){
  x=resolveTubeInputs(x);
  const acoustic=linearizedTube(x);
  const rows=acoustic.rows.map(r=>row(r.label,r.linear,r.unit));
  const driven=gasInfo(x),driver=acoustic.driverGas;
  const model=driven.gamma===driver.gamma&&driven.R===driver.R?'Linear acoustics · common reference state':'Linear acoustics · separate chamber impedances';
  return {id,inputs:x,gas:driven,model,result:{status:'ok',acoustic,driverGas:driver},
   rows,chart:acoustic.chart,scene:{kind:'linearizedTube',...acoustic},checks:{},notice:hasOpenEnd(x)?'The linearized reference describes the initial waves only; end interactions and post-exit flow are not calculated.':null,shockDetails:[],version:'0.1.0'};
 }
 if(finite||closed||closedValve||single||sinusoidal){
  const full=single?solveSingleStagePiston(x):sinusoidal?solveSinusoidalPiston(x):closedValve?solveClosedValve(x):closed?solveClosedPiston(x):solveFiniteTube(x);
  const solved=beforeOpenEnd(full,x),result=solved.result;
  const interaction=result.contactInteraction;
  const notice=result.mixedNumerical
   ?'The numerical field follows repeated reflections and interactions through the selected end time. The moving material contact keeps each gas on its own side. Early wave paths and first-interaction values are analytical references.'
   :interaction
   ?`Waves after contact. Driver side · ${interaction.left.type}. Driven side · ${interaction.right.type}. The field ends at the next wave encounter, arrival at a tube end, or the selected end time.`
   :result.analyticalReflection
   ?'The analytical profiles include the first reflection at the driven end. Region 5 is the gas behind the reflected shock. The field ends at the shock–contact encounter, the arrival of the expansion head at the driver end, or the selected end time, whichever comes first.'
   :result.analyticalPreview
   ?`The analytical profiles show the initial waves until the first wave reaches a tube end. ${result.reflected?'The reflected-shock state is an estimate based on the undisturbed first incident shock.':'The profiles use the uniform initial velocity and free propagation of the diaphragm waves.'}`
   :result.endPreview?`Before-interaction preview of the existing closed-domain history. ${result.boundaryPreviewTruncated?'The view ends before a response is detected at the selected open end.':'No response is detected at the selected open end during the displayed interval.'} No open-end reflection or post-exit flow is calculated.${closedValve?' The left edge is the moving upstream reference of the valve model.':''}`:sinusoidal
   ?'The linear comparison uses a fixed origin and a small-amplitude sinusoidal piston velocity. The comparison curves apply before reflected waves return. Numerical fields include the moving piston and repeated reflections.'
   :result.movingPiston
   ?(closedValve?'The upstream piston continues at the initial gas speed after the valve closes. Initial shock values are analytical; the field includes later reflections.':single?'The piston moves at constant speed into initially stationary gas. The launch shock speed is analytical. The finite tube shows wall reflections if they occur during the simulation.':'Reflections are computed at the fixed wall and the moving piston.')+
    (result.stoppedAtGap?' The solve stops at 10% of the initial gas gap to avoid full closure.':'')+
    (closed&&result.end<result.motion.delay?' The second speed change is after the simulated interval.':'')
   :result.incident.initialVelocity===0
    ?'First-wave values use the analytical incident and reflected shocks. The numerical profiles and x–t maps include later interactions at both closed walls.'
    :'Incident values describe the analytical diaphragm wave before wall influence. The closed walls also produce waves from t = 0 because the gas starts in motion. The numerical field includes all these waves.';
  const rows=solved.rows.map(([label,value,unit])=>row(label,value,unit));
  if(finite&&!result.endPreview)addTubeDiagnostics(solved.inputs,result,result.incident,rows);
  return {id,inputs:solved.inputs,gas:gasInfo(x),result,rows,
   chart:result.chart,scene:{kind:'finiteTube'},model:result.mixedNumerical?'One-dimensional Euler equations · tracked two-gas interface':interaction?'Exact shock–contact interaction · separate ideal gases':result.analyticalReflection?'Exact initial waves and first reflection · separate ideal gases':result.analyticalPreview?'Exact initial waves · separate ideal gases':result.endPreview?'Before-interaction preview · no open-end continuation':result.movingPiston?'One-dimensional Euler equations · moving piston and reflecting wall':'One-dimensional Euler equations · two reflecting walls',notice,
   checks:result.checks,shockDetails:[],version:'0.1.0'};
 }
 if(id==='tube'&&x.unsteadyExperiment===valveExperiment){
  const result=solveValveClosure(x),rows=[
   row('Shock speed · upstream',result.speed,'m/s'),
   row('Pressure behind shock',result.downstream.p/1000,'kPa'),
   row('Temperature behind shock',result.downstream.T,'K'),
   row('Static temperature ratio',result.ratios.T,'T₂/T₁'),
   row('Gas speed behind shock',result.downstream.u,'m/s'),
   row('Upstream Mach · shock frame',result.mach),
   row('Downstream Mach · shock frame',result.ratios.M2),
   row('Shock pressure ratio',result.ratios.p,'p₂/p₁'),
   ...movingShockPropertyRows('Valve shock',result.upstream,result.downstream,x.gamma,x.R)
  ];
  for(const r of result.referenceTable.rows)r.values.forEach((v,i)=>rows.push({...row(`${result.referenceTable.columns[i]} · ${r.label}`,v),panel:'reference'}));
  return {id,inputs:x,gas:gasInfo(x),model:valveInfo.model,result,rows,chart:result.chart,scene:{kind:'valveClosure',...result},checks:result.checks,shockDetails:[],notice:valveInfo.limitations,version:'0.1.0'};
 }
 if(id==='tube'&&x.unsteadyExperiment===pistonExperiment){
  const result=solvePistonShocks(x),rows=[row('Shock 1 speed · laboratory',result.first.speed,'m/s'),row('Shock 2 speed · laboratory',result.second.speed,'m/s'),row('Shock 1 Mach · relative to region 1',result.first.relativeMach),row('Shock 2 Mach · relative to region 2',result.second.relativeMach),row('Catch-up time · from initial motion',result.catchTime,'s'),row('Catch-up position · from initial piston',result.catchX,'m'),row('Time after second speed increase',result.catchTime-result.delay,'s'),row('Second-shock launch position',result.launchX,'m'),row('Shock 1 pressure ratio',result.first.ratios.p,'p₂/p₁'),row('Shock 2 pressure ratio',result.second.ratios.p,'p₃/p₂'),...movingShockPropertyRows('Shock 1',result.first.before,result.first.after,result.gamma,result.R),...movingShockPropertyRows('Shock 2',result.second.before,result.second.after,result.gamma,result.R)];
  for(const r of result.referenceTable.rows)r.values.forEach((v,i)=>rows.push({...row(`${result.referenceTable.columns[i]} · ${r.label}`,v),panel:'reference'}));
  return {id,inputs:x,gas:gasInfo(x),model:'Two successive piston-generated shocks · constant heat capacities · before catch-up',result,rows,chart:result.chart,scene:{kind:'pistonShocks',...result},checks:result.checks,shockDetails:[],notice:'Both shock speeds are in the laboratory frame. Shock 2 propagates through the moving, heated gas behind shock 1. The model ends at catch-up; post-interaction waves and end-wall reflections are not solved.',version:'0.1.0'};
 }
 if(['rayleigh','fanno'].includes(id)&&(x.ductProblem??'Single duct')!=='Single duct'){
  const solved=solveDuctSystem(id,x);
  if(!solved.result.fullSystem)return solved;
  const {shock,shockY}=solved.result;
  if(!shock)return {...solved,shockDetails:[]};
  const location=Math.abs(shockY-1)<1e-7?'Nozzle exit · duct inlet':Math.abs(shockY-2)<1e-7?'Duct exit':
   shockY<1?'Inside the diverging nozzle':'Inside the duct';
  const positionLabels=['Shock position from nozzle inlet','Shock position in duct','Shock area / throat area'];
  const details=shockStateSection({kind:'normal',title:'Normal shock',location,...shock,gamma:solved.gas.gamma,R:solved.gas.R,
   extra:solved.rows.filter(({label})=>positionLabels.includes(label))});
  return {...solved,shockDetails:[details]};
 }
 if(['rayleigh','fanno'].includes(id)){x={...x};const gas=gasInfo(x),g=gas.gamma,R=gas.R,cp=g*R/(g-1);const inverseFanno=id==='fanno'&&Object.values(fannoInletMachModes).includes(x.fannoInput);if(!inverseFanno&&x.velocityInput==='Flow speed'){if(x.temperatureInput==='Stagnation temperature')x.T1=x.inletT0-x.inletSpeed*x.inletSpeed/(2*cp);if(!(x.T1>0))throw Error('Inlet speed exceeds the available stagnation enthalpy.');x.M1=x.inletSpeed/Math.sqrt(g*R*x.T1);}else if(!inverseFanno&&x.temperatureInput==='Stagnation temperature')x.T1=x.inletT0/(1+(g-1)*x.M1*x.M1/2);if(id==='fanno'&&['Friction length',fannoInletMachModes.friction,undefined].includes(x.fannoInput)&&x.frictionInput==='Length and friction factor'){const D=x.ductSection==='Rectangular'?2*x.ductWidth*x.ductHeight/(x.ductWidth+x.ductHeight):x.hydraulicDiameter;x.lambda=x.frictionFactor*(x.frictionConvention==='Fanning'?4:1)*x.ductLength/D;}x=ductInputs(id,x);if(x.inletPressureType==='Stagnation pressure')x.p1/=p.isentropic(x.M1,g).p0p;}const workingGas=gasInfo(x);validateMachInputs(id==='wall'&&x.wallShape==='Expansion corner'?'expansion':id,x);let g=workingGas.gamma,R=workingGas.R,result,rows=[],chart,scene,checks={},notice=null,shockDetails=[];const bodyInlet=id==='cone'?p.state(x.M,x.T1??300,(x.p1??101)*1000,g,R):null;
 if(id==='wall'&&x.wallShape==='Custom wall'&&x.customInteraction===multiRampMode){
  result=solveMultiRamp({...x,gamma:g,R});scene={kind:'multiRampInlet',...result};chart=multiRampPlot(result);checks=result.checks;
  if(result.spikeInlet){
   const {waves:[incident],pre,final,s1,normal,areaRatio,massFlow}=result;
   rows.push(row('Mass flow rate',massFlow,'kg/s'),row('Shock-to-cowl area ratio',areaRatio,'A₃/A₂'),
    row('Mach before the normal shock M₃',pre.M),row('Mach after the normal shock M₄',final.M),
    row('Normal-shock stagnation-pressure recovery',normal.p0,'p₀,₄/p₀,₃'),
    row('Overall stagnation-pressure recovery',final.p0/s1.p0,'p₀,₄/p₀,₁'));
   shockDetails=[
    {...shockStateSection({kind:'oblique',title:'Spike oblique shock · 1 → 2',location:'Spike leading edge',
     before:s1,after:incident.after,gamma:g,R,extra:[{label:'Shock angle β',value:p.deg(incident.beta),unit:'°'}]}),
     upstreamRegion:1,downstreamRegion:2},
    {...shockStateSection({kind:'normal',title:'Terminal normal shock · 3 → 4',location:'Inside the diverging passage',
     before:pre,after:final,gamma:g,R}),upstreamRegion:3,downstreamRegion:4},
   ];
   return {id,inputs:x,gas:workingGas,model:'Symmetric spike inlet · inviscid area change and shocks',
    result,rows,shockDetails,chart,scene,checks};
  }
  const sideParts=result.inletSides?Object.entries(result.sides).map(([name,p])=>[name==='upper'?'Upper':'Lower',p.physical]):[['',result]];
  for(const [side,r] of sideParts){const label=t=>side?side+' · '+t:t,wall=side==='Lower'?'lower':'upper';
   const recovery=r.final.p0/r.s1.p0;
   rows.push(row(label(!r.normal?'Last-wave downstream Mach number':'Diffuser-entry Mach number'),r.final.M),row(label(!r.normal?'Last-wave downstream static pressure':'Diffuser-entry static pressure'),r.final.p/1000,'kPa'),row(label(!r.normal?'Last-wave downstream static temperature':'Diffuser-entry static temperature'),r.final.T,'K'),row(label('Total-pressure recovery'),recovery,'p₀,out/p₀,1'),...(r.normal?[row(label('Total-pressure loss'),100*(1-recovery),'%')]:[]),row(label('Final flow direction · to horizontal'),p.deg(r.final.theta),'°'));
   for(const w of r.waves)if(w.kind==='Oblique shock')shockDetails.push(shockStateSection({kind:'oblique',title:label(`Wave shock · ${w.parentId??Number(w.id)-1} → ${w.id}`),location:r.wallReflections?'Computed wall-wave event · β relative to upstream flow':'Sequential wall state · β relative to local upstream flow',before:w.before,after:w.after,gamma:g,R,extra:[{label:'Shock angle β',value:p.deg(w.beta),unit:'°'},{label:'Flow turn',value:p.deg(w.turn),unit:'°'}]}));
   if(r.wallReflections)rows.push(row(label(`Computed ${wall}-wall reflections`),r.reflections.length),...(r.reflections.length?[row(label(`First ${wall}-wall reflection x`),r.reflections[0].x,'m'),row(label(`Last ${wall}-wall reflection x`),r.reflections.at(-1).x,'m')]:[]));
   if(r.normal)shockDetails.push(shockStateSection({kind:'normal',title:label(`Terminal normal shock · ${Object.keys(r.regions).at(-2)} → ${r.terminalRegion}`),location:'Normal to the final upstream stream · diffuser entry',before:r.pre,after:r.final,gamma:g,R}));
  }
  const notice=result.inletSides||result.wallReflections?result.note:'Independent-wave inlet estimate. '+(result.overlap?'Ramp waves intersect before the cowl; interactions are not solved. ':'')+'Downstream colour denotes the entry state only.';
  const geometryNote=result.automaticGeometry?'The schematic uses automatically sized ramp and wall geometry.':'';
  return {id,inputs:x,gas:workingGas,model:result.wallReflections?'Computed supersonic wall waves and regular reflections':'Sequential wall shocks/expansions + optional terminal normal shock',result,rows,shockDetails,chart,scene,checks,notice:[notice,geometryNote].filter(Boolean).join(' ')};
 }
 if(id==='wall'&&x.wallShape==='Compression ramp'&&x.compressionCornerInput&&x.compressionCornerInput!==compressionModes.turn){
  const jump=compressionFromInputs(x,g);
  x={...x,theta:p.deg(jump.theta),branch:jump.branch};
 }
 const wallMethod=id==='wall'&&hasWallMethodChoice(x)&&!isWallCornerReflection(x)?channelSolverName(x.channelSolver):'Shock–Expansion';
 const derivedWall=id==='wall'&&wallMethod!=='Shock–Expansion'&&!(x.wallShape==='Custom wall'&&x.boundaryMode==='Channel');
 if(id==='wall'&&x.wallShape===shockFanMode&&!derivedWall){const solved=solveShockFan(x),r=solved.result;const rows=[row('Slip-line angle φ · to horizontal',r.slipAngle,'°'),row('Common pressure p₄ = p₅',r.regions[4].p/1000,'kPa')];return {id,inputs:x,gas:workingGas,model:'Uniform-stream shock–expansion matching',result:r,rows,shockDetails:[],chart:{title:'Pressure–deflection diagram',xlabel:'θ (°)',ylabel:'p/p₁',series:[]},scene:{kind:'shockFanReference',...r},checks:{pressure:Math.abs(r.residual)},notice:solved.notice};}
 if(id==='wall'&&!derivedWall&&['Compression ramp','Expansion corner'].includes(x.wallShape)){
  const cornerKind=x.wallShape==='Compression ramp'?'oblique':'expansion';
  const d=calculate(cornerKind,{...x,theta:x.theta??Math.abs(x.wallSegments?.[0]?.angle??12),alpha:0});
  x={...x,M1:d.inputs.M1};
  const theta=d.inputs.theta,side=x.wallSide==='Gas below wall'?-1:1,turn=side*(cornerKind==='oblique'?theta:-theta),ratios=d.result;
  const s1={...p.state(x.M1,x.T1,x.p1*1000,g,R),theta:0},s2={...p.state(ratios.M2,x.T1*ratios.T,x.p1*1000*ratios.p,g,R),theta:p.rad(turn)};
  const ramp=cornerKind==='oblique';
  const geometry=ramp||theta<180?wallGeometry({...x,wallSegments:[{angle:turn,length:x.wallSegments?.[0]?.length??1}]},{analyticalCorner:!ramp}):null;
  if(ramp){
   s1.normalMach=s1.M*Math.sin(ratios.beta);
   s2.normalMach=s2.M*Math.sin(ratios.beta-p.rad(theta));
  }
  const result={...ratios,simpleCorner:true,cornerKind,s1,regions:{1:s1,2:s2},geometry,panels:geometry?[{...geometry.panels[0],state:s2}]:[],waves:[],gamma:g,R};
  const properties=[['Mach',z=>z.M,''],['Pressure',z=>z.p/1000,'kPa'],['Temperature',z=>z.T,'K'],['Density',z=>z.rho,'kg/m³'],['Speed',z=>z.u,'m/s'],['Flow angle',z=>p.deg(z.theta),'°'],['Stagnation pressure',z=>z.p0/1000,'kPa'],['Stagnation temperature',z=>z.T0,'K']];
  if(ramp)properties.splice(1,0,['Mach normal to shock',z=>z.normalMach,'']);
  const dimensionalRows=Object.entries(result.regions).flatMap(([n,z])=>properties.map(([label,value,unit])=>({...row(`Region ${result.regionLabels?.[n]??n} · ${label}`,value(z),unit),panel:'wall'})));
  const shockDetails=ramp?[shockStateSection({
   kind:'oblique',title:`${x.branch??'weak'} oblique shock · 1 → 2`,location:'Compression ramp · direct relations',
   before:s1,after:s2,gamma:g,R,extra:[
    row('Shock angle β',p.deg(ratios.beta),'°'),row('Flow-turn magnitude',theta,'°'),
   ],
  })]:[];
  const [firstCornerRow,...otherCornerRows]=d.rows;
  const summaryRows=ramp?[
   firstCornerRow,
   row('Downstream Mach number M₂',s2.M),
   ...otherCornerRows.filter(r=>r.label!=='Downstream Mach'),
   row('Downstream density',s2.rho,'kg/m³'),
   row('Downstream stagnation pressure',s2.p0/1000,'kPa'),
   row('Downstream stagnation temperature',s2.T0,'K'),
   row('Entropy rise Δs',R*ratios.ds_R,'J/(kg·K)'),
  ]:d.rows;
  return {...d,id:'wall',inputs:{...x,theta},result,rows:[...summaryRows,...dimensionalRows],shockDetails,scene:{...d.scene,mirrorCorner:side<0},
   notice:geometry?d.notice:'Analytical expansion states only. A single convex wall cannot turn through 180° or more.'};
 }
 // Chapter 6 uses horizontal incident flow; discard legacy saved incidence.
 if(['oblique','expansion','collision'].includes(id)){x={...x};delete x.alpha;}
 if(id==='foundations'){
  result=p.state(x.M,x.T1,x.p1*1000,g,R);
  result.relations=p.isentropicRelations(x.M,g);
  const {rows:calculatorRows,...output}=isentropicCalculatorOutput(result,g,R);
  rows=calculatorRows;
  Object.assign(result,output);
  chart={title:'Static-to-stagnation ratios',xlabel:'Mach number',ylabel:'Ratio',series:[{name:'T₀/T',points:p.linspace(0,4).map(m=>[m,p.isentropic(m,g).T0T])},{name:'p₀/p',points:p.linspace(0,4).map(m=>[m,p.isentropic(m,g).p0p])}]};
  scene=null;
 }
 else if(id==='balances'){
  result=controlVolume(x);const r=result;scene={kind:'balance',...r};
  rows=[row('Inlet mass flow',r.m1,'kg/s'),row('Outlet mass flow',r.m2,'kg/s'),row('Outlet Mach',r.b.M),row('Mass residual',r.terms.mass.residual,'kg/s'),row('Momentum residual',r.terms.momentum.residual,'N'),row('Energy residual',r.terms.energy.residual/1000,'kW'),row('Force on fluid required by momentum',r.forceRequired,'N'),row('Inlet stagnation temperature',r.a.T0,'K'),row('Outlet stagnation temperature',r.b.T0,'K')];
  checks=Object.fromEntries(Object.entries(r.terms).map(([k,v])=>[k,v.relative]));
  notice=r.entropyViolation?'The adiabatic state pair decreases entropy and cannot represent a physical steady process.':r.balanced?'All three balances close. Endpoint states are consistent with these integral equations; the internal flow is not resolved.':'This proposed state pair does not satisfy all steady balances. Inspect the signed residuals below. Solving outlet speed enforces continuity only.';
  chart={title:'Enthalpy and kinetic energy per unit mass',xlabel:'Station: 1 inlet · 2 outlet',ylabel:'Specific energy (kJ/kg)',series:[{name:'Enthalpy h',points:[[1,r.cp*r.a.T/1000],[2,r.cp*r.b.T/1000]]},{name:'Kinetic energy u²/2',points:[[1,r.a.u**2/2000],[2,r.b.u**2/2000]]},{name:'Total h₀',points:[[1,r.cp*r.a.T0/1000],[2,r.cp*r.b.T0/1000]]}]};
 }
 else if(id==='normal'){result=p.normalShock(x.M1,g);let s1=p.state(x.M1,x.T1,x.p1*1000,g,R),s2=p.state(result.M2,x.T1*result.T,x.p1*1000*result.p,g,R);checks=p.conservation(s1,s2,g,R);rows=[row('Downstream Mach',result.M2),row('Pressure ratio',result.p,'p₂/p₁'),row('Temperature ratio',result.T,'T₂/T₁'),row('Density ratio',result.rho,'ρ₂/ρ₁'),row('Total-pressure recovery',result.p0,'p₀₂/p₀₁'),row('Pitot pressure ratio',s2.p0/s1.p,'p₀₂/p₁'),row('Entropy increase',result.ds_R,'Δs/R'),row('Downstream pressure',s2.p/1000,'kPa'),row('Downstream temperature',s2.T,'K'),row('Upstream stagnation pressure',s1.p0/1000,'kPa'),row('Downstream stagnation pressure',s2.p0/1000,'kPa'),row('Specific entropy increase',R*result.ds_R/1000,'kJ/(kg·K)'),row('Upstream speed',s1.u,'m/s'),row('Downstream speed',s2.u,'m/s'),row('Downstream density',s2.rho,'kg/m³')];scene={kind:'normal',s1,s2};chart={title:'Normal-shock property map',xlabel:'Upstream Mach number',ylabel:'Property ratio',series:['p','T','rho'].map((key,i)=>({name:['p₂/p₁','T₂/T₁','ρ₂/ρ₁'][i],points:p.linspace(1,5).map(m=>[m,p.normalShock(m,g)[key]])}))};}
 else if(id==='rayleigh'||id==='fanno'){
  const params={...x,p1:x.p1*1000,q:id==='rayleigh'?rayleighHeatFromInput(x):(x.q??0)*1000};
  result=id==='rayleigh'?solveRayleighInlet(params):p.fanno(params);
  const {s1,s2,inletAdjustment}=result;
  notice=result.message;
  checks=result.checks??{};
  rows=[row(id==='rayleigh'?'Maximum heat to sonic state':x.fannoInput==='Outlet Mach'?'Maximum friction parameter (sonic exit)':'Available sonic friction length',id==='rayleigh'?result.qmax/1000:result.limit,id==='rayleigh'?'kJ/kg':'fᴅ L*/D')];
  if(inletAdjustment){
   const {initialState,heatLimit}=inletAdjustment;
   rows=[
    row('Initial inlet Mach',initialState.M),
    row('Heat limit at initial inlet',heatLimit/1000,'kJ/kg'),
    row('Adjusted inlet Mach',s1.M),
   ];
  }else if(id==='rayleigh'&&s2){
   rows.push(row('Remaining heat to sonic state',(result.qmax-params.q)/1000,'kJ/kg'));
  }
  if(id==='fanno'){rows.push(row(x.fannoInput==='Outlet Mach'?'Required friction parameter':'Friction length',params.lambda,'fᴅL/D'));const D=x.ductSection==='Rectangular'?2*x.ductWidth*x.ductHeight/(x.ductWidth+x.ductHeight):x.hydraulicDiameter;if(D>0&&x.frictionFactor>0&&(x.fannoInput==='Outlet Mach'||x.frictionInput==='Length and friction factor')){const fd=x.frictionFactor*(x.frictionConvention==='Fanning'?4:1);rows.push(row('Required duct length',params.lambda*D/fd,'m'),row('Maximum duct length',result.limit*D/fd,'m'));}}if(id==='fanno'&&s2&&Object.values(fannoInletMachModes).includes(x.fannoInput))rows.unshift(row('Inlet Mach number',s1.M),row('Static-temperature ratio',s2.T/s1.T,'T₂/T₁'));if(s2){
   const totalPressureRatio=row('Total-pressure ratio',s2.p0/s1.p0,'p₀₂/p₀₁');
   rows.unshift(
    row('Static-pressure ratio',s2.p/s1.p,'p₂/p₁'),
    ...(id==='rayleigh'?[
     row('Static-temperature ratio',s2.T/s1.T,'T₂/T₁'),
     row('Density ratio',s2.rho/s1.rho,'ρ₂/ρ₁'),
     totalPressureRatio,
     row('Heat transfer',params.q/1000,'kJ/kg'),
    ]:[]),
    row('Outlet Mach',s2.M),
    row('Outlet temperature',s2.T,'K'),
    row('Outlet pressure',s2.p/1000,'kPa'),
    ...(id==='fanno'?[totalPressureRatio]:[]),
    row('Entropy change',result.ds_R,'Δs/R'),
   );
  }
  let fn=id==='rayleigh'?p.rayleighRatios:p.fannoRatios;chart={title:id==='rayleigh'?'Rayleigh temperature & stagnation temperature':'Fanno temperature & pressure',xlabel:'Mach number',ylabel:'Ratio to sonic state',series:(id==='rayleigh'?['T','T0']:['T','p']).map(k=>({name:k==='T'?'T/T*':k==='T0'?'T₀/T₀*':'p/p*',points:p.linspace(.12,Math.max(4,s1.M*1.1,(s2?.M??0)*1.1)).map(m=>[m,fn(m,g)[k]])})),markers:[{name:'Inlet',x:s1.M,y:fn(s1.M,g).T},...(s2?[{name:'Outlet',x:s2.M,y:fn(s2.M,g).T}]:[])]};scene={kind:'duct',s1,s2,process:id,q:params.q/1000};if(id==='rayleigh')result.heatAdded=params.q/1000;if(s2){result.longitudinal=ductProfile(id,result,x);scene.longitudinal=result.longitudinal;}}
 else if(id==='oblique'||id==='expansion'){
  const oblique=id==='oblique';
  const mode=x.expansionCornerInput??expansionCornerInputs.angle;
  const prescribedTurn=!oblique&&[expansionCornerInputs.angle,expansionCornerInputs.upstream].includes(mode);
  if((prescribedTurn||oblique&&(!x.compressionCornerInput||x.compressionCornerInput===compressionModes.turn))&&x.theta<0)throw new p.PhysicsError('wrong-wave',oblique?'The lower face turns away from the incident flow. Use the expansion experiment.':'The lower face compresses the incident flow. Use the oblique-shock experiment.');
  if(oblique)result=compressionFromInputs(x,g);
  else{const solved=expansionFromInputs(x,g);result=solved.result;x={...x,M1:solved.M1};}
  const effective=oblique&&x.compressionCornerInput&&x.compressionCornerInput!==compressionModes.turn?p.deg(result.theta):!oblique&&!prescribedTurn?p.deg(result.nu2-result.nu1):x.theta;
  x={...x,theta:effective,...(oblique?{branch:result.branch}:{})};
  result.alpha=0;
  result.effectiveTurn=effective;
  rows=[
   row('Flow-turn magnitude',effective,'°'),row('Downstream Mach',result.M2),
   row('Pressure ratio',result.p,'p₂/p₁'),row('Temperature ratio',result.T,'T₂/T₁'),
   row('Total-pressure ratio',result.p0,'p₀₂/p₀₁'),
  ];
  if(oblique){
   rows.unshift(row('Shock angle β',p.deg(result.beta),'°'),row('Maximum attached turn',p.deg(result.thetaMax),'°'));
  }else{
   result.mu1=p.deg(Math.asin(1/x.M1));
   result.mu2=p.deg(Math.asin(1/result.M2));
   rows.unshift(row('Maximum expansion turn (M₂ → ∞)',p.deg(p.expansionTurnLimit(x.M1,g)),'°'));
  }
  rows.push(row('Speed ratio',(result.M2/x.M1)*Math.sqrt(result.T),'u₂/u₁'));
  checks={turning:Math.abs(result.residual??0)};
  scene={kind:id,M:x.M1,...result,alpha:0,bodyAngle:p.rad(oblique?effective:-effective),theta:p.rad(effective)};
  chart=id==='oblique'?{title:'θ–β–M relation',xlabel:'Shock angle β (°)',ylabel:'Flow deflection θ (°)',series:[{name:`M₁ = ${x.M1}`,points:p.linspace(p.deg(Math.asin(1/x.M1)),90).map(b=>[b,p.deg(p.turnAngle(x.M1,p.rad(b),g))])}],markers:[{name:x.branch,x:p.deg(result.beta),y:effective}]}:{title:'Prandtl–Meyer function',xlabel:'Mach number',ylabel:'ν (°)',series:[{name:'ν(M)',points:p.linspace(1,Math.max(5,result.M2*1.1)).map(m=>[m,p.deg(p.prandtlMeyer(m,g))])}],markers:[{name:'Inlet',x:x.M1,y:p.deg(result.nu1)},{name:'Outlet',x:result.M2,y:p.deg(result.nu2)}]};
 }
 else if(id==='collision'){
  result=solveInteraction({...x,geometryMode:'Custom geometry',gamma:g,R});result.regionLabels=result.same?{1:'1',2:'2',3:'3',4:'4',5:'5'}:{1:'1',2:'2',3:'3',4:'4′',5:'4'};for(const w of result.waves)w.title=w.title.replace(/([1-5]) → ([1-5])/,(_,a,b)=>result.regionLabels[a]+' → '+result.regionLabels[b]);checks={pressure:Math.abs(result.residual),direction:Math.abs(result.regions[4].theta-result.regions[5].theta)};
  rows=[row('Signed slip-line angle φ',result.slipAngle,'°'),row('Interaction location x',result.geometry.B[0],'m'),row('Interaction location y',result.geometry.B[1],'m'),row('Displayed height',result.geometry.H,'m'),row('Pressure-matching residual',Math.abs(result.residual),'ln(p₄/p₅)')];
  for(const [n,z] of Object.entries(result.regions))rows.push(row(`Region ${result.regionLabels?.[n]??n} · Mach`,z.M),row(`Region ${result.regionLabels?.[n]??n} · pressure`,z.p/1000,'kPa'),row(`Region ${result.regionLabels?.[n]??n} · temperature`,z.T,'K'),row(`Region ${result.regionLabels?.[n]??n} · density`,z.rho,'kg/m³'),row(`Region ${result.regionLabels?.[n]??n} · speed`,z.u,'m/s'),row(`Region ${result.regionLabels?.[n]??n} · flow angle`,p.deg(z.theta),'°'),row(`Region ${result.regionLabels?.[n]??n} · stagnation pressure`,z.p0/1000,'kPa'),row(`Region ${result.regionLabels?.[n]??n} · stagnation temperature`,z.T0,'K'));
  for(const w of result.waves)if(w.kind==='Oblique shock')shockDetails.push(shockStateSection({kind:'oblique',title:w.title,location:'Local planar interaction · weak attached branch',before:w.before,after:w.after,gamma:g,R,extra:[{label:'Shock angle relative to upstream flow',value:p.deg(w.beta),unit:'°'},{label:'Flow-turn magnitude',value:p.deg(Math.abs(w.after.theta-w.before.theta)),unit:'°'}]}));
  for(const n of [4,5])shockDetails.push(shockStateSection({kind:'cumulative',title:`Overall change · 1 → ${result.regionLabels?.[n]??n}`,location:'Cumulative change along the wave sequence',before:result.regions[1],after:result.regions[n],gamma:g,R,extra:[{label:'Net flow turn Δθ',value:p.deg(result.regions[n].theta-result.regions[1].theta),unit:'°'}]}));
  notice=`${result.same?'Reflected wave':'Lower outgoing wave'}: ${result.a.kind}. ${result.same?'Resultant wave':'Upper outgoing wave'}: ${result.b.kind}. View stops before downstream wall reflections. Both wall angles are measured from the horizontal; counterclockwise is positive.`;
  scene={kind:'collision',...result};chart={title:'Pressure matching · common slip direction',zeroBaseline:false,xlabel:'Common flow angle φ (°)',ylabel:'Static pressure (kPa)',series:[{name:'Lower stream → region 4',points:[]},{name:'Upper stream → region 5',points:[]}],markers:[{x:result.slipAngle,y:result.regions[4].p/1000,name:'Matched state'}]};
  const span=p.rad(3),left=Math.max(result.interval[0]+1e-9,result.delta-span),right=Math.min(result.interval[1]-1e-9,result.delta+span);
  for(const d of p.linspace(left,right,101)){const {a,b}=interactionPair(result,d);chart.series[0].points.push([p.deg(d),a.after.p/1000]);chart.series[1].points.push([p.deg(d),b.after.p/1000]);}
 }
 else if(id==='tube'){const solved=solveTube(x);x=solved.inputs;result={...solved.result,driverGas:solved.driverGas};checks={contactVelocity:Math.abs(result.residual)/result.a1};rows=[row('Shock pressure ratio',result.p2p1,'p₂/p₁'),row('Initial pressure ratio',x.p4/x.p1,'p₄/p₁'),row('Required driver pressure',x.p4,'kPa'),row('Shock temperature ratio',result.T2/x.T1,'T₂/T₁'),row('Incident shock Mach · relative to upstream gas',result.Ms),row('Incident shock speed',result.shockSpeed,'m/s'),row('Shock speed relative to upstream gas',result.relativeShockSpeed,'m/s'),row('Initial gas velocity · laboratory',result.initialVelocity,'m/s'),row('Contact velocity / gas velocity behind shock',result.u,'m/s'),...postShockMachRows('Gas Mach behind shock',result.initialVelocity,result.u,Math.sqrt(g*R*result.T2)).map(([label,value])=>row(label,value)),row('Contact pressure',result.p/1000,'kPa'),row('Driven post-shock T₂',result.T2,'K'),row('Expanded driver T₃',result.T3,'K'),row('Expansion head speed · laboratory',result.head,'m/s'),row('Expansion tail speed · laboratory',result.tail,'m/s'),...movingShockPropertyRows('Incident shock',{T:x.T1,u:result.initialVelocity},{T:result.T2,u:result.u},g,R),row('Expansion fan · Δh₀',(solved.driverGas.cp*(result.T3-x.T4)+(result.u**2-result.initialVelocity**2)/2)/1000,'kJ/kg')];scene={kind:'tube',...result,...x};chart={title:'Wave trajectories · before reflection',xlabel:'Position x (m)',ylabel:'Time t (ms)',series:[['Expansion head',result.head],...expansionRaySpeeds(result).map((speed,i)=>[`Expansion characteristic ${i+1}`,speed]),['Expansion tail',result.tail],['Contact',result.contact],['Shock',result.shockSpeed]].map(([name,v])=>({name,points:[[0,0],[v*.002,2]],...(name.startsWith('Expansion')?{color:'#4e8f94',...(name.startsWith('Expansion characteristic')?{width:.75,hideLegend:true}:{width:2.2})}:name==='Shock'?{color:'#000000'}:{color:'#b36536',dash:'6 3'})}))};
  addTubeDiagnostics(x,result,result,rows);
 }
 else if(id==='nozzle'){
  const type=x.nozzleType??'Converging–diverging';
  const knownShock=nozzleUsesKnownShock(x),byMach=nozzleUsesInletMach(x);
  result=p.nozzle({...x,p0:x.p0===undefined?500000:x.p0*1000,minArea:x.minAreaCm2===undefined?.0006:x.minAreaCm2*1e-4,
   shockAreaRatio:knownShock?x.nozzleShockAreaRatio:undefined,convergingInletMach:byMach?x.MIn??NaN:undefined});
  const backPressureKnown=result.backRatio!==null;
  result.backPressure=backPressureKnown?result.p0*result.backRatio:null;
  if(type==='Converging')result.outletCondition=x.outletCondition;
  if(byMach)x.backRatio=result.backRatio;
  const specified=nozzleHasSpecifiedBackPressure(x);
  const externalView=['External waves','Nozzle + external waves'].includes(x.nozzleView);
  if(!backPressureKnown)notice='The prescribed inlet Mach gives a sonic exit. Back pressure may be at or below the choking limit.'+
   (externalView?' Select a back-pressure input to show the external jet.':'');
  const exitMach=row('Exit Mach',result.Me);
  const exitPressure=row('Exit static pressure',result.exitPressure/1000,'kPa');
  const exitSummary=specified?[
   row(type==='Diverging'?'Inlet stagnation pressure':'Reservoir stagnation pressure',result.p0/1000,'kPa'),
   ...(backPressureKnown?[row(byMach?'Matched back pressure':'Back pressure',result.backPressure/1000,'kPa')]:[]),
   exitPressure,
   ...(knownShock||byMach?[row('Exit-to-reservoir pressure ratio',result.exitPressure/result.p0,'pₑ/p₀')]:
    [row(type==='Diverging'?'Back-to-inlet stagnation pressure ratio':'Back-to-reservoir pressure ratio',result.backRatio,'pᵦ/p₀')]),
   exitMach,
  ]:[exitMach,exitPressure];
  const exitProperties=[row('Exit temperature',result.exitTemperature,'K'),row('Mass flow rate',result.massFlow,'kg/s')];
  rows=[...exitSummary,...exitProperties,
   row(type==='Converging'||type==='Diverging'?'Inlet Mach':'Throat Mach',type==='Converging'?result.points[0].M:result.minimumMach),
   row('Total-pressure recovery',result.p02p01,'p₀₂/p₀₁'),
  ];
  const inlet=result.points[0],throat=result.points.find(z=>z.A===1),exit=result.points.at(-1);
  const stations=[inlet,throat,exit];
  const pressureDesign=x.nozzleSolve===nozzleSolveModes[2]&&x.nozzleDesignTarget===nozzleDesignTargets[2];
  result.referenceTable={title:'Nozzle station properties',columns:['Inlet','Throat','Exit'],rows:[
   {label:'Mach number',values:stations.map(z=>z.M)},
   {label:'Static pressure (kPa)',values:stations.map(z=>z.P/1000)},
   {label:'Static temperature (K)',values:stations.map(z=>z.T)},
   ...(pressureDesign?[{label:'Flow speed (m/s)',values:stations.map(z=>z.u)}]:[]),
   {label:'Stagnation pressure (kPa)',values:stations.map(z=>z.P*p.isentropic(z.M,g).p0p/1000)},
   {label:'Stagnation temperature (K)',values:stations.map(()=>result.T0)},
  ]};
  if(nozzleUsesFlowRegime(x)&&x.nozzleFlowRegime===nozzleFlowRegimes.internalShock)
   result.referenceTable.note='The back-pressure ratio is set at the midpoint of the internal-shock range.';
  if(type==='Converging'){
   rows.push(row(backPressureKnown?'Critical exit pressure':'Maximum back pressure for choked flow',result.onset*result.p0/1000,'kPa'),
    row('Choking pressure ratio',result.onset,'pᵦ/p₀'));
   if(byMach)rows.push(row('Maximum inlet Mach number',result.inletMachLimit));
  }
  else if(type==='Diverging'){
   if(!specified)rows.push(row('Matched outlet pressure',result.backRatio,'pₑ/p₀'));
   rows.push(row('Exit area',result.exitArea*1e4,'cm²'));
   if(result.exitShock!==null)rows.push(row('Shock-at-exit pressure',result.exitShock,'pᵦ/p₀'),row('Shock-at-inlet pressure',result.inletShock,'pᵦ/p₀'));
   if(result.shock){rows.push(row('Shock section Aₛ/Aᵢ',result.AsAt),row('Shock position xₛ/L',result.shockX),row('Mach before shock',result.shock.upstreamMach),row('Mach after shock',result.shock.downstreamMach),row('Shock pressure jump',result.shock.pressureRatio,'p₂/p₁'));}
   if(!result.pressureMatched)notice='The internal flow remains supersonic to the exit. Exit pressure differs from back pressure; external jet adjustment is not resolved.';
  }
  else rows.push(row('Shock section Aₛ/Aₜ',result.AsAt),row('Choking onset',result.onset,'pᵦ/p₀'),row('Shock-at-exit threshold',result.exitShock,'pᵦ/p₀'),row('Design pressure ratio',result.design,'pₑ/p₀'));
  if(type==='Converging–diverging'&&result.AsAt!==null){
   rows.push(row('Shock position xₛ/L',result.shockX));
  }
  if(result.shockX!==null&&result.shockX!==undefined){
   const pair=result.points.filter(z=>Math.abs(z.x-result.shockX)<1e-10).sort((a,b)=>b.M-a.M);
   if(pair.length>=2&&pair[0].M>pair[1].M+1e-9){
    const areaRatioLabel=type==='Diverging'?'Aₛ/Aᵢ':'Aₛ/Aₜ';
    shockDetails.push(shockStateSection({kind:'normal',title:'Internal normal shock · upstream and downstream states',location:`xₛ/L = ${Number(result.shockX.toPrecision(6))} · ${areaRatioLabel} = ${Number(result.AsAt.toPrecision(6))} · Aₛ = ${Number((pair[0].area*1e4).toPrecision(6))} cm²`,before:pair[0],after:pair[1],gamma:g,R:x.R??287}));
   }
  }
  scene={kind:'nozzle',...result};
  const prop=x.plotProperty??'Pressure',field=prop==='Mach number'?'M':prop==='Temperature'?'T':'p';
  chart={title:prop==='Pressure'?'Section-averaged pressure':prop==='Mach number'?'Section-averaged Mach number':'Section-averaged temperature',xlabel:'Axial position x/L',ylabel:prop==='Pressure'?'p/p₀':prop==='Mach number'?'Mach number':'Temperature (K)',series:[{name:prop,points:result.points.map(s=>[s.x,s[field]])}]};
  if(prop==='Pressure'&&backPressureKnown)chart.series.push({name:result.outletCondition==='Matched isentropic'?'Matched outlet pressure':'Back pressure',points:[[0,result.backRatio],[1,result.backRatio]]});
  checks={massConservation:result.massResidual,...(result.pressureMatched?{pressureClosure:result.pressureResidual}:{}),...(result.shockChecks?{shockMass:result.shockChecks.mass,shockMomentum:result.shockChecks.momentum,shockEnergy:result.shockChecks.energy}:{})};
  if(externalView&&backPressureKnown){
   const ambient=type==='Diverging'&&result.outletCondition!=='Specified back pressure'?(x.ambientRatio??.1)*result.p0:result.backRatio*result.p0;
   const jet=externalJet({M:result.Me,p:result.exitPressure,T:result.exitTemperature,pb:ambient,gamma:g,R:result.R});result.external=jet;
   rows=specified?[...exitSummary]:[...exitSummary,...exitProperties];
   rows.push(row('Ambient pressure',ambient/1000,'kPa'),row('Ambient-to-exit pressure',jet.ratio,'pₐ/pₑ'));
   if(jet.outlet){
    const outlet=jet.outlet,inletStagnationDensity=result.p0/(result.R*result.T0);
    rows.push(
     row('External flow turn · upper lip',p.deg(jet.theta),'°'),
     row('External Mach',outlet.M),
     row('External static pressure',outlet.p/1000,'kPa'),
     row('External static pressure ratio',outlet.p/result.p0,'p/p₀, inlet'),
     row('External temperature',outlet.T,'K'),
     row('External static temperature ratio',outlet.T/result.T0,'T/T₀, inlet'),
     row('External density',outlet.rho,'kg/m³'),
     row('External density ratio',outlet.rho/inletStagnationDensity,'ρ/ρ₀, inlet'),
     row('External speed',outlet.u,'m/s'),
     row('External total-pressure recovery',jet.p02p01,'p₀₂/p₀ₑ'),
     row('Overall total-pressure recovery',result.p02p01*jet.p02p01,'p₀₂/p₀, inlet'));
   }
   if(jet.beta!==null)rows.push(row('External shock angle β',p.deg(jet.beta),'°'));
   if(jet.status==='expansion')rows.push(row('Fan head angle · upper lip',p.deg(jet.head),'°'),row('Fan tail angle · upper lip',p.deg(jet.tail),'°'));
   if(jet.weakPressureLimit)rows.push(row('Weak attached pressure limit',jet.weakPressureLimit,'pₐ/pₑ'));
   if(jet.status==='shock'&&jet.outlet){
    const mn1=jet.inlet.M*Math.sin(jet.beta),mn2=jet.outlet.M*Math.sin(jet.beta-Math.abs(jet.theta));
    shockDetails.push(shockStateSection({kind:'oblique',title:'External oblique shock · upstream and downstream states',location:'At the upper nozzle lip · local planar model',before:jet.inlet,after:jet.outlet,gamma:g,R:result.R,extra:[{label:'Shock angle β',value:p.deg(jet.beta),unit:'°'},{label:'Flow-turn magnitude |θ|',value:p.deg(Math.abs(jet.theta)),unit:'°'},{label:'Upstream normal Mach Mₙ₁',value:mn1,unit:''},{label:'Downstream normal Mach Mₙ₂',value:mn2,unit:''}]}));
   }
   scene={kind:x.nozzleView==='Nozzle + external waves'?'nozzleJet':'jet',...jet,...(x.nozzleView==='Nozzle + external waves'?{nozzle:{points:result.points,shockX:result.shockX,AsAt:result.AsAt,choked:result.choked,nozzleType:result.nozzleType,p0:result.p0,regime:result.regime}}:{})};notice=jet.message;checks={...checks,...Object.fromEntries(Object.entries(jet.checks).map(([k,v])=>['external'+k[0].toUpperCase()+k.slice(1),v]))};
   const val=z=>prop==='Pressure'?z.p/result.p0:prop==='Temperature'?z.T:z.M;
   let pts=jet.status==='expansion'?jet.samples.map(z=>[p.deg(z.theta),val(z)]):jet.status==='shock'?[[0,val(jet.inlet)],[.5,val(jet.inlet)],[.5,val(jet.outlet)],[1,val(jet.outlet)]]:[[0,val(jet.inlet)],[1,val(jet.inlet)]];
   chart={title:jet.status==='expansion'?`Expansion fan · ${prop.toLowerCase()}`:jet.status==='shock'?`Across external shock · ${prop.toLowerCase()}`:`Exit state · ${prop.toLowerCase()}`,xlabel:jet.status==='expansion'?'Upper-lip flow turn θ (°)':jet.status==='shock'?'Across shock · schematic coordinate':'Reference coordinate',ylabel:prop==='Pressure'?'p/p₀, inlet':prop==='Mach number'?'Mach number':'Temperature (K)',series:[{name:prop,points:pts}]};
   if(prop==='Pressure')chart.series.push({name:'Ambient pressure',points:[[pts[0][0],ambient/result.p0],[pts.at(-1)[0],ambient/result.p0]]});
  }
  if(type==='Converging–diverging'&&x.nozzleSolve===nozzleSolveModes[1]){
   rows.unshift(row('Required reservoir stagnation pressure',result.p0/1000,'kPa'));
   if(x.nozzlePressureTarget===nozzlePressureTargets.massFlow){
    rows.splice(1,0,row('Back pressure',x.nozzleAbsoluteBackPressure,'kPa'),
     {...row('Pressure difference p₀ − pᵦ',x.nozzleSupplyPressureDifference,'Pa'),pressureDifference:true});
    rows.push(row('Back-to-reservoir pressure ratio',result.backRatio,'pᵦ/p₀'));
   }else result.referenceTable.note=`Target condition · ${x.nozzlePressureTarget}`;
  }
  if(type==='Converging–diverging'&&x.nozzleSolve===nozzleSolveModes[2]){
   rows.unshift(row('Exit area',result.exitArea,'m²'),row('Exit-to-throat area ratio',result.exitAreaRatio,'Aₑ/Aₜ'));
   if(x.nozzleSizingInput===nozzleSizingInputs[1])rows.unshift(row('Throat area',result.minArea,'m²'));
   const pressure=ratio=>Number((ratio*result.p0/1000).toPrecision(6));
   result.referenceTable.note=`An internal normal shock occurs for ${pressure(result.exitShock)} < pᵦ < ${pressure(result.onset)} kPa. The nozzle is overexpanded for ${pressure(result.design)} < pᵦ < ${pressure(result.exitShock)} kPa and underexpanded for pᵦ < ${pressure(result.design)} kPa.`;
   rows.push(row('Back pressure for perfect expansion',result.design*result.p0/1000,'kPa'),
    row('Back pressure for normal shock at exit',result.exitShock*result.p0/1000,'kPa'),
    row('Back pressure at onset of choking',result.onset*result.p0/1000,'kPa'));
  }

 }
 else if(id==='wall'&&x.wallShape===ramjetMode&&!derivedWall){
  result=solveRamjetInlet({...x,gamma:g,R});scene={kind:'ramjetInlet',...result};chart=ramjetPlots(result)[0].chart;checks=result.checks;
  const {a,b,regions:z}=result;
  rows=[row('Incident shock angle β₁',p.deg(a.beta),'°'),row('Reflected shock angle β₂',p.deg(b.beta),'°'),row('Mach number after incident shock',z[2].M),row('Mach number after reflected shock',z[3].M),row('Incident pressure ratio',a.p,'p₂/p₁'),row('Reflected pressure ratio',b.p,'p₃/p₂'),row('Overall pressure ratio',z[3].p/z[1].p,'p₃/p₁'),row('Total-pressure recovery',z[3].p0/z[1].p0,'p₀₃/p₀₁'),row('Reflected-shock flow direction',0,'°'),row('Reflection location x',result.geometry.hit,'m')];
  for(const [title,before,after,n]of [['Incident shock · 1 → 2',z[1],z[2],a],['Reflected shock · 2 → 3',z[2],z[3],b]])shockDetails.push(shockStateSection({kind:'oblique',title,location:'Weak regular reflection · β measured from local upstream flow',before,after,gamma:g,R,extra:[{label:'Shock angle β',value:p.deg(n.beta),unit:'°'},{label:'Flow turn',value:p.deg(after.theta-before.theta),unit:'°'}]}));
 }
 else if(id==='wall'){
  let config={...x,gamma:g,R},reference,domainNote;
  if(derivedWall){
   reference=calculate(id,{...x,channelSolver:'Shock–Expansion'});
   if(x.wallShape==='Expansion corner'&&(reference.result.effectiveTurn>=75||reference.result.M2>=50)){
    const limit='The spatial characteristic solver is outside its wall-angle or Mach range. Showing the analytical Prandtl–Meyer fan and states.';
    return {...reference,inputs:{...reference.inputs,channelSolver:x.channelSolver},notice:[limit,reference.notice].filter(Boolean).join(' ')};
   }
   ({config,note:domainNote}=wallMethodDomain(config,reference.result));
  }
  const channel=config.wallShape==='Custom wall'&&config.boundaryMode==='Channel';
  const heightDesign=channelSupportsHeightDesign(x)&&x.channelHeightInput===channelHeightModes.reflections?solveChannelHeight(config):null;
  if(heightDesign){
   config.channelHeight=heightDesign.height;
   x={...x,channelHeight:heightDesign.height};
  }
  const solve=wallMethod==='Compare both'?solveChannelComparison:wallMethod==='Method of characteristics'?solveChannelMOC:solveShockExpansionChannel;
  result=isWallCornerReflection(x)?solveWallCornerReflection(config):(channel?solve:solveSingleWall)(config);
  if(channelSupportsHeightDesign(x)){
   const shockExpansion=result.comparison?.se??result;
   if(shockExpansion.tracking){
    const countLabel=shockExpansion.normalizedCoordinates?'Shock reflections shown':
     shockExpansion.status==='ok'?'Shock reflections before exit':'Shock reflections in solved length';
    const heightRows=[row(countLabel,countShockReflections(shockExpansion.tracking))];
    if(heightDesign){
     result.channelHeightDesign=heightDesign;
     heightRows.unshift(row('Selected inlet height',heightDesign.height,'m'));
    }
    rows.push(...heightRows.map(r=>({...r,panel:'channel-height'})));
   }
  }
  if(result.normalizedCoordinates)domainNote=result.tracking.events.at(-1)?.stopsTracking?'Coordinates are scaled by the inlet height H.':'Coordinates are scaled by the inlet height H. The view ends before the reflected shock reaches the lower wall.';
  notice=[result.reason,domainNote].filter(Boolean).join(' ')||null;
  if(reference){
   result.wallReference=reference.result;
   if(reference.result.shockFan){
    const moc=result.comparison?.moc??result;
    const estimate=fittedShockFanSlipLayer(moc,p.rad(x.fanExpansionAngle??10),result.comparison?.end);
    result.slipLayer=estimate;
    rows.push(row('MOC · Equivalent slip-line angle φ',estimate?p.deg(estimate.angle):null,'°'));
    if(estimate){
     rows.push(row('MOC · Measurement station x',estimate.x,'m'));
     notice+=' The MOC angle is measured from the horizontal at the entropy layer’s midpoint.';
    }else notice+=' The MOC angle requires a completed shock–fan crossing and a resolved entropy layer.';
    rows.push(...reference.rows.map(r=>({...r,label:'Shock–Expansion · '+r.label})));
   }else if(reference.result.ramjet||reference.result.simpleCorner)
    rows.push(...reference.rows.filter(r=>!r.panel).map(r=>({...r,label:'Analytical reference · '+r.label})));
  }
  if(result.tracking)selectTrackingEvent(result,defaultTrackingEvent(result));
  for(const [n,z]of Object.entries(result.regions))rows.push(...[['Mach',z.M,''],['Pressure',z.p/1000,'kPa'],['Temperature',z.T,'K'],['Density',z.rho,'kg/m³'],['Speed',z.u,'m/s'],['Flow angle',p.deg(z.theta),'°'],['Stagnation pressure',z.p0/1000,'kPa'],['Stagnation temperature',z.T0,'K']].map(([label,value,unit])=>({...row(`${result.tracking?n:'Region '+(result.regionLabels?.[n]??n)} · ${label}`,value,unit),panel:'wall'})));
  for(const w of result.waves)if(w.kind==='Oblique shock'){
   const title=result.moc?.fitted?w.title:result.interaction?(result.same?w.title:w.title.replace('2 → 4','2 → 4′').replace('3 → 5','3 → 4')):`Wall shock · ${w.parentId??Number(w.id)-1} → ${w.id}`;
   const location=result.interaction?'Regular shock interaction · '+(/incident/i.test(w.title)?'incident wave':'matched outgoing wave'):`x = ${w.origin.x.toPrecision(6)} m`;
   shockDetails.push(shockStateSection({kind:'oblique',title,location,before:w.before,after:w.after,gamma:g,R,extra:[{label:'Shock angle β',value:p.deg(w.beta),unit:'°'},{label:'Flow turn',value:p.deg(w.after.theta-w.before.theta),unit:'°'}]}));
  }
  if(result.interaction){rows.unshift(row('Common downstream pressure',result.regions[4].p/1000,'kPa'));if(Number.isFinite(result.slipAngle))rows.unshift(row('Signed slip-line angle φ',result.slipAngle,'°'));rows.push(row('Interaction x',result.geometry.B[0],'m'),row('Interaction y',result.geometry.B[1],'m'));checks={pressureMatch:Math.abs(result.residual),directionMatch:Math.abs(result.regions[4].theta-result.regions[5].theta)};}
  if(result.limitX!==null)rows.push(row(result.interaction?'View limit before next reflection':'Local-solution limit',result.limitX,'m'));
  if(result.comparison)rows.push(row('Common accepted length',result.comparison.end,'m'),...comparisonExportRows(result,x.comparisonStation));
  if(result.tracking){rows.push(...trackingSummaryRows(result));shockDetails=trackingShockDetails(result);checks={trackingPressure:result.tracking.maxPressureResidual,trackingMass:result.tracking.maxMassResidual};}
  if(result.moc?.slip){
   const slip=result.moc.slip;
   rows.unshift(row('Signed slip-line angle φ',p.deg(slip.angle),'°'),row('Common downstream pressure',slip.pressure/1000,'kPa'));
   rows.push(row('Interaction x',slip.points[0].x,'m'),row('Interaction y',slip.points[0].y,'m'));
  }
  if(result.moc?.massResidual!==undefined)rows.push(row('Mass-flow residual',result.moc.massResidual*100,'%'));
  if(result.moc?.fitted){rows.push(row('Maximum cross-section mass residual',result.moc.maxMassResidual*100,'%'),row('Fitted shocks',result.moc.traces.length,''),row('Maximum shock-jump residual',result.moc.maxJumpResidual,''));checks={mocMass:result.moc.maxMassResidual,shockJump:result.moc.maxJumpResidual};}
  scene={kind:result.interaction?'collision':'wall',...result};chart=(result.comparison?comparisonPlots(result,x.comparisonStation):result.tracking?trackingPlots(result,x.trackingStation):result.interaction?regularChannelPlots(result):result.moc?mocProfilePlots(result,x.mocStation):wallPlots(result))[0]?.chart??{title:'No accepted characteristic field',xlabel:'Height y (m)',ylabel:'M',series:[]};
 }
 else if(id==='airfoil'){
  result=solveAirfoil({...x,gamma:g,R});notice=result.warning;rows=[];
  for(const model of result.models){const z=result[model];if(z.status!=='ok')continue;const name=model==='linear'?'Linearized':'Shock–Expansion';rows.push(row(`${name} · lift coefficient`,z.CL,'CL'),row(`${name} · wave-drag coefficient`,z.CD,'CD,w'),row(`${name} · quarter-chord moment`,z.CM,'CM,c/4'));if(Math.abs(z.CD)>1e-12)rows.push(row(`${name} · lift-to-drag ratio`,z.CL/z.CD,'L/D'));}
  rows.push(row('Reference chord',result.forces.referenceChord,'m'),row('Reference span',result.forces.referenceSpan,'m'),row('Reference area',result.forces.referenceArea,'m²'));
  for(const model of result.models){
   const load=result.forces[model],name=model==='linear'?'Linearized':'Shock–Expansion';
   if(load)rows.push(row(`${name} · lift`,load.lift/1000,'kN'),row(`${name} · wave drag`,load.waveDrag/1000,'kN'),
    row(`${name} · lift per unit span`,load.liftPerSpan/1000,'kN/m'),row(`${name} · wave drag per unit span`,load.waveDragPerSpan/1000,'kN/m'));
  }
  if(result.models.length===2&&result.nonlinear.status==='ok')rows.push(row('Lift coefficient difference',result.nonlinear.CL-result.linear.CL,'ΔCL · SE − linear'),row('Drag coefficient difference',result.nonlinear.CD-result.linear.CD,'ΔCD · SE − linear'));
  for(const model of result.models)if(result[model].status==='ok')for(const panel of result[model].panels){
   const values=[['x start',panel.a.x,'x/c'],['x end',panel.b.x,'x/c'],['Flow angle',p.deg(panel.theta),'°'],['Segment length',panel.length,'L/c'],['Pressure coefficient',panel.Cp,'Cp'],...(model==='nonlinear'?[['Mach',panel.M,'M'],['Pressure',panel.p/1000,'kPa'],['Temperature',panel.T,'K'],['Density',panel.rho,'kg/m³'],['Speed',panel.u,'m/s'],['Stagnation pressure',panel.p0/1000,'kPa']]:[])];
   rows.push(...values.map(([label,value,unit])=>({...row(`${model} · ${panel.id} · ${label}`,value,unit),panel:'airfoil'})));
  }
  if(result.models.includes('linear'))for(const panel of result.linear.potential)rows.push({...row(`Linear potential · ${panel.id} · derivative`,panel.derivative,'dψ/dξ'),panel:'airfoil'},{...row(`Linear potential · ${panel.id} · intercept`,panel.intercept,'ψ'),panel:'airfoil'});
  if(result.models.includes('nonlinear')&&result.trailingEdge.status==='ok'){
   const t=result.trailingEdge;
   rows.push(row('Trailing-edge slip-line angle',t.slipAngle,'°'),row('Trailing-edge common pressure',t.pressure/1000,'kPa'));
   checks={trailingPressure:t.pressureResidual,trailingDirection:t.directionResidual};
   for(const w of t.waves){
    for(const [label,z]of [['before',w.before],['after',w.after]])for(const [key,value,unit]of [['Mach',z.M,''],['Pressure',z.p/1000,'kPa'],['Temperature',z.T,'K'],['Density',z.rho,'kg/m³'],['Speed',z.u,'m/s'],['Flow angle',p.deg(z.theta),'°'],['Stagnation pressure',z.p0/1000,'kPa'],['Stagnation temperature',z.T0,'K']])rows.push({...row(`${w.id} · ${label} · ${key}`,value,unit),panel:'airfoil'});
    if(w.kind==='Oblique shock')shockDetails.push(shockStateSection({kind:'oblique',title:`${airfoilRegionLabel(result,w.id+'+')} · ${w.side.toLowerCase()} trailing-edge shock`,location:'x/c = 1 · local two-stream matching',before:w.before,after:w.after,gamma:g,R,extra:[{label:'Turn magnitude',value:Math.abs(w.turn),unit:'°'},{label:'Shock angle β',value:p.deg(w.beta),unit:'°'}]}));
   }
  }
  scene={kind:'airfoil',...result};chart=airfoilPlots(result)[0]?.chart??{title:'No accepted surface solution',xlabel:'x/c',ylabel:'Cp',series:[]};
  if(result.models.includes('nonlinear')&&result.nonlinear.status==='ok')for(const w of result.nonlinear.waves.filter(w=>w.kind==='Oblique shock'))shockDetails.push(shockStateSection({kind:'Oblique shock',title:`${airfoilRegionLabel(result,w.id)} · ${w.side.toLowerCase()} surface shock`,location:`x/c = ${w.origin.x}`,before:w.before,after:w.after,gamma:g,R,extra:[{label:'Turn magnitude',value:Math.abs(w.turn),unit:'°'},{label:'Shock angle β',value:p.deg(w.beta),unit:'°'}]}));
 }
 else if(id==='linear'){result=p.linearAirfoil(x);notice=result.warning;rows=[row('Lift coefficient',result.CL,'Cᴸ'),row('Wave-drag coefficient',result.CD,'Cᴰ,wave'),row('Upper front Cp',result.CpUF),row('Upper rear Cp',result.CpUR),row('Lower front Cp',result.CpLF),row('Lower rear Cp',result.CpLR)];scene={kind:'linear',...result,...x};chart={title:'Piecewise surface pressure',xlabel:'Chord position x/c',ylabel:'Pressure coefficient Cp',series:[{name:'Upper surface',points:[[0,result.CpUF],[.5,result.CpUF],[.5,result.CpUR],[1,result.CpUR]]},{name:'Lower surface',points:[[0,result.CpLF],[.5,result.CpLF],[.5,result.CpLR],[1,result.CpLR]]}]};}

 else if(id==='cone'&&['Wedge','Compare both'].includes(x.bodyGeometry)){
  result=solveBodyLab({...x,gamma:g,R},wedgeShock,bodyInlet);notice=result.reason;rows=result.bodyTable.rows.flatMap(r=>r.values.map((v,i)=>({...row(`${result.bodyTable.columns[i]} · ${r.label}`,v,r.unit),panel:'body'})));
  if(wedgeShock)rows.unshift(row('Recovered freestream Mach number M∞',wedgeShock.M));
  const aero=result.wedge.aerodynamics;
  const base=result.wedge.baseExpansion;
  if(base)rows.push(
   row('Pressure-drag coefficient C_D · with base pressure',base.CD??null),
   row('Pressure-drag coefficient C_D · base at freestream pressure',aero.CD),
   row('Base pressure ratio',base.pressureRatio??null,'pᵦ/p₁'),
   row('Pressure-drag change',base.CD!=null&&aero.CD>0?100*base.dragIncrement/aero.CD:null,'%'),
   row('Base-corner expansion turn',base.turn==null?null:p.deg(base.turn),'°')
  );
  else rows.push(row('Wedge pressure-drag coefficient C_D',aero.CD),row('Wedge lift coefficient C_L',aero.CL),row('Wedge upper C_p',aero.Cpu),row('Wedge lower C_p',aero.Cpl));
  rows.push(row('Maximum attached wedge turn',p.deg(result.wedge.thetaMax),'°'),
   row('Maximum wedge half-angle at this incidence',Math.max(0,p.deg(result.wedge.thetaMax)-Math.abs(x.wedgeAlpha??0)),'°'));
  if(result.cone?.limits)rows.push(row('Maximum attached cone half-angle',result.cone.limits.thetaMaxDeg,'°'),
   row('Minimum cone Mach for attached shock',result.cone.limits.critical.M,'Mcrit'));

  if(x.bodyGeometry==='Wedge'){
   const dim=z=>dimensionalWedgeState(z,bodyInlet,g,R);
   const reportShock=(name,location,[upstreamRegion,downstreamRegion],before,after,beta)=>{
    const title=`${name} · ${upstreamRegion} → ${downstreamRegion}`;
    const details=shockStateSection({kind:'oblique',title,location,before,after,gamma:g,R,
     extra:[{label:'Shock angle β',value:p.deg(beta),unit:'°'}]});
    shockDetails.push({...details,upstreamRegion,downstreamRegion});
   };
   if(result.wallReflection){
    const q=result.wallReflection,z=q.regions;
    rows.push(row('Reflected shock angle β',p.deg(q.shock.beta),'°'),row('Reflection location x',q.hit,'m'),
     row('Reflected pressure ratio',q.shock.p,'p₃/p₂'));
    reportShock('Wall-side incident shock','Wedge leading edge',[1,2],bodyInlet,dim(z[2]),q.face.beta);
    reportShock('Opposite-face incident shock','Wedge leading edge',[1,4],bodyInlet,dim(z[4]),q.other.beta);
    reportShock('Reflected shock',x.nearbyWall,[2,3],dim(z[2]),dim(z[3]),q.shock.beta);
    if(q.both){
     const u=q.upperReflection;
     rows.push(row('Upper reflected shock angle β',p.deg(u.shock.beta),'°'),row('Upper reflection location x',u.hit,'m'));
     reportShock('Upper reflected shock','Upper wall',[4,5],dim(z[4]),dim(z[5]),u.shock.beta);
    }
   }else{
    const faces=base?result.wedge.faces.slice(0,1):result.wedge.faces;
    for(const face of faces)if(face.status==='ok'&&face.kind==='Oblique shock'){
     const name=base?'Leading-edge shock':face.side+' · Oblique shock';
     reportShock(name,'Wedge leading edge',[1,face.region],bodyInlet,dim(face.surface),face.beta);
    }
   }
  }
  scene={kind:result.bodyComparison?'bodyCompare':'wedge',...result};
  chart=bodyPlots(result)[0]?.chart??{title:'No accepted flow states',xlabel:'η',ylabel:'M',series:[]};
 }
 else if(id==='cone'){
  if(!Number.isFinite(x.alpha??0)||Math.abs(x.alpha??0)>1e-12)throw new p.PhysicsError('unsupported-incidence','Taylor–Maccoll requires zero angle of attack.');
  const limits=coneLimits(x.M,x.thetaCone,g),boundaryRows=[row('Maximum attached cone half-angle',limits.thetaMaxDeg,'θc,max (°)'),row('Minimum Mach for attached shock',limits.critical.M,'Mcrit')];
  if(p.rad(x.thetaCone)>limits.thetaMax+2e-8){
   result={status:'detached',limits};rows=boundaryRows;notice='The cone half-angle exceeds the attached-shock limit at this Mach number. Increase Mach or reduce the cone half-angle. The detached-shock field is not solved.';
   scene={kind:'coneDetached',limits};chart={title:'No attached-flow profile',xlabel:'Polar angle θ (°)',ylabel:'',series:[]};
  }else{
   result={...cone({...x,betaLimit:limits.betaAtLimit}),limits};checks={surfaceTangency:Math.abs(result.eventResidual),coneAngle:Math.abs(result.residual)};
   rows=[...boundaryRows,row('Conical shock angle β',p.deg(result.beta),'°'),row('Recovered cone angle',result.thetaConeDeg,'°'),row('Surface Mach',result.surface.M),row('Surface pressure',result.surface.p,'p꜀/p∞'),row('Surface temperature',result.surface.T,'T꜀/T∞')];
   scene={kind:'cone',...result};chart={title:'Angular similarity solution',zeroBaseline:false,xlabel:'Polar angle θ (°)',ylabel:'Mach number',series:[{name:'M(θ)',points:result.history.map(s=>[p.deg(s.theta),s.M]).reverse()}]};
  }
 }

 else throw new Error('Unknown laboratory.');
 if(id==='cone'){result.freestream=bodyInlet;scene.freestream=bodyInlet;if(result.surface)result.surfaceDimensional=p.state(result.surface.M,bodyInlet.T*result.surface.T,bodyInlet.p*result.surface.p,g,R);if(result.bodyComparison){for(const [label,source,unit,factor]of [['Static pressure','Pressure ratio','kPa',bodyInlet.p/1000],['Static temperature','Temperature ratio','K',bodyInlet.T]]){const values=result.bodyTable.rows.find(r=>r.label===source).values.map(v=>v==null?null:v*factor);result.bodyTable.rows.push({label,unit,values});rows.push(...values.map((v,i)=>({...row(`${result.bodyTable.columns[i]} · ${label}`,v,unit),panel:'body'})));}}}
 if(id==='rayleigh'||id==='fanno')result.referenceTable=ductReferenceTable(id,result,g);
 if(id==='cone'&&!result.bodyLab&&result.status==='ok'){result.relations=conicalRelations(result,x.M,g);result.referenceTable=coneReferenceTable(result.relations);result.referenceTable.rows.splice(1,0,{label:'Surface static pressure (kPa)',values:[result.surfaceDimensional.p/1000]},{label:'Surface static temperature (K)',values:[result.surfaceDimensional.T]});}
 if(result.referenceTable)for(const r of result.referenceTable.rows)r.values.forEach((v,i)=>rows.push({...row(`${result.referenceTable.title} · ${r.label} · ${result.referenceTable.columns[i]}`,v),panel:'reference'}));

 return {id,inputs:x,gas:workingGas,model:result.inletAdjustment?'Steady Rayleigh flow · adjusted subsonic inlet and sonic outlet':result.ramjet?'Two successive weak oblique shocks · regular reflection from a horizontal wall':result.bodyLab?(result.bodyComparison?'2D wedge at selected incidence · axisymmetric cone at zero incidence':'2D symmetric wedge · weak attached shocks and centered expansions'):result.comparison?'Shock–Expansion and numerical MOC · common-domain comparison':id==='nozzle'?nozzleInfo(result.backRatio===null?{...x,nozzleView:'Internal flow'}:x).model:id==='wall'&&result.tracking?'Shock–Expansion · direct jump/polar relations · downstream propagation with finite expansion fronts':id==='wall'&&result.interaction?'Regular shock interaction · exact shock/expansion relations · matched pressure and slip direction':id==='wall'&&result.moc?.fitted?'Rotational numerical MOC · fitted regular shocks · streamline stagnation-pressure transport':id==='wall'&&result.moc?'Numerical isentropic 2D method of characteristics · shock-free expanding channels':id==='wall'&&result.channel?'Steady 2D custom channel · local wall streams · first-interaction limit':labs[id].model,result,rows,shockDetails,chart,scene,checks,notice,version:'0.1.0'};
}

export function trackingShockDetails(r,{all=false}={}){
 const events=r.tracking?.events??[];
 const selected=all?events:events.filter(e=>e.index===r.selectedTrackingEvent);
 const regionNumbers=new Map(Object.entries(r.regions).map(([name,z])=>[z.stateId,name.replace(/^Region /,'')]));
 return selected.flatMap(e=>e.waves.filter(w=>w.kind==='Oblique shock').map((w,i)=>{
  const before=regionNumbers.get(w.before.stateId),after=regionNumbers.get(w.after.stateId);
  const name=e.type==='Wall corner'?'Incident shock':e.type==='Wall reflection'?'Reflected shock':`Interaction shock ${i+1}`;
  const title=all?(before&&after?`${name} · ${before} → ${after}`:`E${e.index} · ${name}`):`E${e.index} · ${e.type} · shock ${i+1}`;
  const wallAngle=all?reflectedShockAngleToWall(e):null;
  const extra=[
   {label:all?'Shock angle β to upstream flow':'Shock angle β',value:p.deg(w.beta),unit:'°'},
   ...(wallAngle===null?[]:[{label:'Reflected shock angle Φ to wall',value:wallAngle,unit:'°'}]),
   {label:'Flow turn',value:p.deg(w.after.theta-w.before.theta),unit:'°'},
  ];
  return {...shockStateSection({kind:'oblique',title,location:`${trackingCoordinate(r,'x',e.x)} · ${trackingCoordinate(r,'y',e.y)}`,
   before:w.before,after:w.after,gamma:r.gamma,R:r.R,extra}),eventIndex:e.index,stopsTracking:e.stopsTracking,
   upstreamRegion:before,downstreamRegion:after};
 }));
}
