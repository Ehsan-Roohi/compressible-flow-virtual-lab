import {guideHref} from './guide-routing.js?v=20261231-measures';
import {aiLabs} from './ai-surrogates.js?v=20261231-measures';
import {createAIView} from './ai-panel.js?v=20261231-measures';
import {createAIInputPolicy,normalizeAIInputs,restrictAIInputFields,renderFixedAIChoices,aiWallGeometryOptions,initialTubeDomain,aiNozzleSweepPlan} from './ai-inputs.js?v=20261218-compare';
import {aiGasKeys,createAIGasPolicy,aiGasSummary} from './ai-gas.js?v=20261215-ai-rayleigh-only';
import {aiExampleAllowed,aiNozzleExample,aiNozzleExamples,aiWallExamples,aiExpansionExamples,aiRayleighBenchmark,aiFannoBenchmark,heatedAIExamples,coneAIExample} from './ai-examples.js?v=20261216-cone-boundary';
import {formatResult,formatFigure,formatInput,exactNumber,formatNumericText} from './display-precision.js?v=20261212-display-precision';
import {makeCaseLink,readCaseLink,restoreCaseInputs} from './case-link.js?v=20261128-calculator-axes';
import {calculatorMachRange,calculatorModes,conicalInputs,shockCalculatorLabs,calculatorHasMachChoice,changeCalculatorKnownInput,changeCalculatorObliqueGiven,restoreCalculatorPitotInputs} from './appendix-calculator.js?v=20261206-oblique-downstream-mach';
import {calculatorXAxisOptions,calculatorPlotsOnAxis,calculatorAxisFamily,parameterAxis,coneFreestreamAxis,coneAngleAxis,obliqueMachAxis} from './calculator-plot-axes.js?v=20261128-shock-cone-axes';
import {experimentXAxisOptions,experimentPlotsOnAxis,plotCoordinateAxis} from './experiment-plot-axes.js?v=20261128-lab-axes';
import {createUnitView,labelWithRatio,unitForValue} from './unit-system.js?v=20261231-measures';
import {changeWedgeInput,wedgeKnownInputs,wedgeBaseModels} from './wedge-cone.js?v=20261231-measures';
import {groupTubeResults} from './tube-result-groups.js?v=20261208-tube-mach-frames';
import {tubeComparisonNote} from './linearized-tube.js?v=20261206-stagnation-enthalpy';
import {finiteTubeMode,finiteTubeFrame,closedPistonMode,sinusoidalExperiment} from './finite-tube.js?v=20261212-display-precision';
import {endSelection,hasOpenEnd,tubeEndField,tubeEndKeys,tubeEndTooltip} from './tube-boundary-preview.js?v=20261215-open-end-tooltip';
import {tubeDriverGas,tubeShockSpeedMode} from './tube-input.js?v=20261206-specified-shock-speed';
import {valveExperiment} from './valve-closure.js';
import {multiRampMode,multiRampProblemPreset,inletGeometryModes,useAutomaticInletGeometry,inletWallDimensions,inletDimensionsInMeters} from './multi-ramp-inlet.js?v=20261231-measures';
import {spikeInletMode} from './spike-inlet.js?v=20261231-measures';
import {probeAirfoilField} from './airfoil-field.js?v=20261121-airfoil-local-field';
import {shockFanMode} from './shock-fan-example.js?v=20261231-measures';
import {hasWallMethodChoice} from './wall-methods.js?v=20261231-measures';
import {changeNormalVelocityInput} from './state-inputs.js?v=20261206-converging-inlet-mach';
import {compactTypedInputs} from './typed-inputs.js?v=20261114-compact-inputs';
import {probeWedgeWall} from './wedge-wall.js?v=20261231-measures';
import {ramjetMode,ramjetLimit} from './ramjet-inlet.js?v=20261114-restored-inlet-text';
import {probeInlet} from './ramjet-inlet-graphics.js?v=20261231-measures';
import {fannoExamples} from './fanno-examples.js?v=20261208-fanno-textbook-defaults';
import {fannoRayleighMode,fannoRayleighPreset,fannoRayleighExample,fannoRayleighInfo,rayleighFannoPreset,rayleighFannoExample,stagedDuctDefaults,changeDuctStageOrder,changeDuctStageData,stagedRayleighCoolingChoice} from './fanno-rayleigh.js?v=20261231-measures';
import {heatedFrictionMode,heatedFrictionExample,heatedFrictionPreset,heatedFrictionInfo,changeHeatedDuctInput} from './heated-friction-duct.js?v=20261231-measures';
import {fannoModeDefaults,fannoModeSelection} from './fanno-defaults.js?v=20261208-fanno-textbook-defaults';
import {fannoInletMachModes} from './duct-input.js?v=20261124-fanno-inverse-ratios';
import {fannoSystemMode,fannoSolves,fannoConditions,fannoPressurePlan,migrateFannoInputs,changeFannoSystemFrictionInput} from './fanno-system.js?v=20261207-fanno-vacuum';
import {rayleighDistributionNote,fannoDistributionNote} from './duct-contours.js?v=20261231-measures';
import {uniformDiagramText,backPressureHTML,coefficientHTML,coefficientText,frictionHTML,frictionText} from './diagram-typography.js?v=20261212-darcy-subscript';
import {rayleighHeatBounds} from './rayleigh-input.js?v=20261205-rayleigh-inlet-adjustment';
import {reservoirExamples} from './reservoir-examples.js?v=20261119-open-intake';
import {chartWorkbook} from './chart-export.js';
import {contourRasterURL} from './contour-raster.js?v=20261212-tube-field-probe';
import {pinnedChartPanels,pinnedChartFigure} from './pinned-charts.js?v=20261231-measures';
import {probeBody} from './body-probe.js?v=20261231-streams';
import {comparisonHTML} from './channel-comparison.js?v=20261231-measures';
import {fittedInspectionHTML,fittedPointHTML,selectedFittedPoint,fittedExportRows} from './channel-moc-shocks-tables.js?v=20261206-numeric-inputs';
import {probeFittedMOC} from './channel-moc-shocks-graphics.js?v=20261231-measures';
import {channelSolverName} from './channel-solver.js?v=20261231-measures';
import {isWallCornerReflection,wallCornerReflectionExample,wallCornerReflectionMode,wallCornerReflectionPreset} from './wall-corner-reflection.js?v=20261205-wall-corner-reflection';
import {regularReflectionExample,trackingPreset} from './wave-tracker.js?v=20261205-wall-corner-reflection';
import {trackingInspectionHTML,inspectableTrackingEvents,defaultTrackingEvent,selectTrackingEvent,trackingCoordinate,trackingExportRows,trackingSummaryRows} from './wave-tracker-tables.js?v=20261210-reflected-local-state';
import {probeTracking} from './wave-tracker-graphics.js?v=20261231-measures';
import {chapter6BookExamples,getChapter6BookExample,chapter6WallGeometries,activeChapter6WallGeometry,chapter6ResetExample,chapter6BookResult,regularObliqueReflectionExamples,supercriticalSpikeExample} from './chapter6-book.js?v=20261231-measures';
import {wallPresets} from './wave-wall.js?v=20261109-wedge-cone';
import {airfoilTables,airfoilWaveChanges,airfoilWaveDetails} from './airfoil-tables.js?v=20261205-airfoil-wave-ratios';
import {isFlatPlate} from './airfoil-region-labels.js?v=20261115-plate-regions';
import {airfoilGeometry,migrateAirfoilGeometry,diamondModes,diamondInputValues,segmentSurface,constrainedSurface,automaticSurface,connectedSurface,surfaceSegments,presetSegments} from './airfoil.js?v=20261117-multi-inlet';
import {chartProbePoint} from './chart-probe.js?v=20261212-tube-field-probe';
import {probeCone} from './cone-probe.js?v=20261109-wedge-cone';
import {plotOptions,experimentPlotSetups,isCustomWall} from './plot-options.js?v=20261231-measures';
import {opposingShockSlipAngle} from './pressure-turning.js?v=20261231-measures';
import {nozzleMocExamples,nozzleMocStarts,nozzleMocTargetValues,resolveNozzleMocExitMach} from './nozzle-moc.js?v=20261212-moc-fan-guide';
import {nozzleExamples,nozzleModeDefaults,nozzleSolveModes,nozzleDesignTargets,nozzlePressureTargets,nozzleSizingInputs,normalizeNozzleSolveMode,resolveNozzleCase} from './nozzle-book.js?v=20261206-converging-outlet';
import {setChapterLayout,restoreChapterControls,refreshChapterLayout} from './chapter-layout.js?v=20261231-cfd';
import {arrangeCompactGeometry,geometryInputKeys} from './compact-geometry.js?v=20261212-contours-only';
import {rayleighBookInputs} from './rayleigh-book.js';
import {selectGas,gasInfo} from './gas-properties.js?v=20261128-normal-shock-labels';
import {controlVolumePreset} from './control-volume.js?v=20261109-wedge-cone';
import {nozzleBackPressureInputs,nozzleBackPressureBranches,nozzleFlowRegimes,nozzleUsesAbsoluteBackPressure,nozzleUsesFlowRegime,nozzleUsesInletMach} from './nozzle-back-pressure.js?v=20261206-converging-inlet-mach';
import {pressureSweepPlan,advancePressure} from './sweep.js?v=20261129-absolute-back-pressure';
import {labs,chapters,defaults as experimentDefaults,inputDefinitions,expansionAngleLimit,nozzleInfo,trackingShockDetails} from './labs.js?v=20261231-measures';
import {sceneSVG,chartSVG,finiteTubeFlowView} from './graphics.js?v=20261231-measures';
import {createSolidScene} from './solid-scene.js?v=20261231-measures';
import {createCFDView} from './cfd-panel.js?v=20261231-measures';
import {pressureAirfoilCode,publishedPressureAngles} from './critical-mach-data.js?v=20261124-expanded-airfoil-bank';
import {automaticPressure,manualPressure} from './critical-mach-pressure.js?v=20261201-panel-symmetric-minimum';
const normalBookPreset={bookExample:'3-1',M1:2,p1:137.9,T1:277.78};
const coneBookPreset={
 bodyGeometry:'Cone',fluid:'Air',M:2,thetaCone:9,p1:7,T1:217,
 temperatureInput:'Static temperature',inletPressureType:'Static pressure',
};
const wedgeDragPreset={
 ...coneBookPreset,bookExample:'wedge-drag',bodyGeometry:'Wedge',M:5,thetaCone:15,
 wedgeAlpha:0,nearbyWall:'None',
};
const wedgeBasePreset={
 ...wedgeDragPreset,bookExample:'wedge-base-expansion',M:3,p1:100,T1:300,
 wedgeBaseModel:wedgeBaseModels.expansion,wedgeWakeAngle:15,
};
const rayleighBookExamples={
 '4–1':rayleighBookInputs,
 '4–2':{ductProblem:'Single duct',rayleighInput:'Outlet Mach',M1:1.5,targetMach:3,p1:68.95,T1:300},
 '4–3':{ductProblem:'Single duct',rayleighInput:'Outlet Mach + stagnation temperatures',targetMach:.93,inletT0:373.15,outletT0:573.15,p1:101},
 '4–4':{ductProblem:'Reservoir-fed duct',ductSolve:'Upstream reference + sonic outlet',M1:.41,p1:68.95,inletT0:229.4,outletT0:1666.7},
 '4–5':{ductProblem:'Single duct',rayleighInput:'Heat transfer + Inlet Mach',velocityInput:'Flow speed',inletSpeed:122.5,T1:222.2,p1:68.95,q:116.3},
 '4–7':{ductProblem:'Heat + shock + converging nozzle',systemInletType:'Static duct inlet',M1:1.6,T1:200,p1:56,backPressure:120},
 '4–8':{ductProblem:'Single duct',rayleighInput:'Outlet pressure',fluid:'Air',velocityInput:'Mach number',inletPressureType:'Static pressure',temperatureInput:'Static temperature',M1:.5,p1:100,T1:300,targetPressure:80},
};
function rayleighModeDefaults(base,selection){
 const {ductProblem,ductSolve,rayleighInput,systemInletType}=selection;
 if(ductProblem==='Reservoir-fed duct'){
  const preset=ductSolve==='Upstream reference + sonic outlet'?rayleighBookExamples['4–4']:
   reservoirExamples.find(([,preset])=>preset.ductSolve===ductSolve)?.[1]??reservoirExamples[0][1];
  return {...base,...preset};
 }
 if(ductProblem==='Heat + shock + converging nozzle'){
  const preset=rayleighBookExamples['4–7'];
  const temperatureRatio=1+(base.gamma-1)*preset.M1**2/2;
  return {...base,...preset,systemInletType:systemInletType??preset.systemInletType,
   reservoirT0:preset.T1*temperatureRatio,reservoirP0:preset.p1*temperatureRatio**(base.gamma/(base.gamma-1)),
  };
 }
 const machExample=rayleighBookExamples['4–2'];
 if(rayleighInput==='Outlet pressure'){
  return {...base,...rayleighBookExamples['4–8'],bookExample:'4–8'};
 }
 if(rayleighInput==='Outlet Mach'||rayleighInput==='Sonic outlet'){
  return {...base,...machExample,targetMach:rayleighInput==='Sonic outlet'?1:machExample.targetMach};
 }
 if(rayleighInput==='Heat transfer + Outlet Mach'||rayleighInput==='Outlet Mach + stagnation temperatures'){
  const preset=rayleighBookExamples['4–3'];
  const q=base.gamma*base.R/(base.gamma-1)*(preset.outletT0-preset.inletT0)/1000;
  return {...base,...preset,rayleighInput:'Heat transfer + Outlet Mach',q};
 }
 return {...base,...rayleighBookExamples['4–1']};
}
const tubeExamples=[
 {value:'7–1',label:'Moving normal shock',
  note:'Air is initially at rest at 300 K and the shock pressure ratio is 10. Find the shock and induced gas speeds, then follow the reflection at the closed end.',
  inputs:{unsteadyExperiment:'Shock tube',tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10,p1:100,T1:300,T4:300}},
 {value:'7–2',label:'Single-stage piston',
  note:'A piston moving at 150 m/s compresses stationary air at 298 K. Find the resulting shock speed.',
  inputs:{unsteadyExperiment:'Single-stage piston',pistonSpeed1:150,p1:100,T1:298,pistonTubeLength:6,finiteEndTime:10}},
 {value:'7–3',label:'Two successive shocks',timeFraction:.067,
  note:'The piston speed in helium rises from 25 to 50 m/s after 1 s. Find where and when the shocks merge, then follow the reflected wave.',
  inputs:{unsteadyExperiment:'Two-stage piston',fluid:'Custom gas',gamma:1.667,R:2077,pistonSpeed1:25,pistonSpeed2:50,pistonDelay:1,T1:300,p1:100,pistonTubeLength:40000,finiteEndTime:90000,finiteCells:1200}},
 {value:'7–4',label:'Sudden valve closure',
  note:'Close the valve on air flowing at 60 m/s, 101 kPa and 300 K. Follow the upstream-moving shock and the reflected waves.',
  inputs:{unsteadyExperiment:valveExperiment,valveInletSpeed:60,p1:101,T1:300}},
 {value:'7–7',label:'Shock into moving gas',
  note:'Air at 300 K approaches the shock at 200 m/s. Use p₂/p₁ = 10 to find the wave speeds and post-shock laboratory-frame state.',
  inputs:{tubeInput:'Shock pressure ratio p₂/p₁',shockRatio:10,tubeInitialVelocity:-200,p1:100,T1:300,T4:300}},
 {value:'7–10',label:'Sinusoidal piston',timeFraction:.1875,plot:'tube-profile-sine-u',
  note:'A piston drives one 100 Hz cycle in a 6 m closed tube with ε = 0.01. Compare the numerical and small-disturbance solutions before reflections.',
  inputs:{unsteadyExperiment:sinusoidalExperiment,pistonEpsilon:.01,pistonFrequency:100,pistonCycles:1,pistonTubeLength:6,finiteEndTime:40,finiteCells:1200,p1:100,T1:300}},
 {value:'7–13',label:'Finite shock tube',
  note:'The driver is 4 m long at 200 kPa and 20 °C. The driven chamber is 6 m long at 5 kPa and 25 °C. Find the wave arrival times 3 m downstream of the diaphragm.',
  inputs:{tubeInput:'Chamber pressures',p4:200,p1:5,T4:293.15,T1:298.15,finiteDriverLength:4,finiteDrivenLength:6}},
 {value:'tube-helium-air',label:'Helium driver, air driven',timeFraction:.5,
  note:'Helium at 200 kPa drives air at 5 kPa. Both gases start at 300 K. The driver and driven chambers are 8 m and 4 m long. Follow the wall reflections and the changing motion of the material contact.',
  inputs:{tubeInput:'Chamber pressures',driverGas:'Helium (He)',fluid:'Air',p4:200,p1:5,T4:300,T1:300,finiteDriverLength:8,finiteDrivenLength:4}},
 {value:'moving-normal-shock-speed',label:'Moving normal shock from specified speed',
  note:'A normal shock travels at 600 m/s into still air at 101.3 kPa and 293.15 K. Find the downstream laboratory-frame velocity, static pressure and static temperature before wall reflections.',
  inputs:{tubeInput:tubeShockSpeedMode,tubeShockSpeed:600,p1:101.3,T1:293.15,T4:293.15,finiteEndTime:8}},
];
const defaultTubeExamples=new Map(tubeExamples
 .filter(example=>example.inputs.unsteadyExperiment)
 .map(example=>[example.inputs.unsteadyExperiment,example]));
const pistonTypes=[...defaultTubeExamples.keys()].filter(type=>type!=='Shock tube'&&type!==valveExperiment);
function setTubeExampleView(value){
 const example=tubeExamples.find(entry=>entry.value===value);
 stopAnimation();
 experimentXSelections.delete('tube');
 profileTimeFraction=example?.timeFraction??.133;
 plotSelection.tube=example?.plot;
}
function openTubeExperiment(experiment){
 inputs=defaults('tube',{unsteadyExperiment:experiment});
 setTubeExampleView(inputs.bookExample);
 clearTimeout(timer);
 renderInputs();
 solve();
}
function defaults(id,selection={}){
 const inputs=experimentDefaults(id);
 if(['rayleigh','fanno'].includes(id)&&selection.ductProblem===heatedFrictionMode)
  return {...inputs,...heatedFrictionPreset};
 if(['rayleigh','fanno'].includes(id)&&selection.ductProblem===fannoRayleighMode)
  return {...inputs,...stagedDuctDefaults(selection.ductStageOrder)};
 if(id==='wall'){
  const preset=chapter6WallDefaults(selection);
  return {...inputs,...preset,channelSolver:isWallCornerReflection(preset??{})?preset.channelSolver:channelSolverName(selection.channelSolver)};
 }
 if(id==='airfoil'){
  const geometry={...inputs,airfoilShape:selection.airfoilShape??inputs.airfoilShape,bookAirfoilChord:1};
  if(selection.bookExample==='9-7'&&selection.airfoilShape===chapter9Triangle.airfoilShape)return {...geometry,...chapter9Triangle};
  return {...geometry,...chapter6ResetExample(id,selection)?.inputs};
 }
 if(id==='foundations'&&selection.calculatorMode)return {...inputs,calculatorMode:selection.calculatorMode};
 if(id==='rayleigh')return rayleighModeDefaults(inputs,selection);
 if(id==='fanno')return fannoModeDefaults(inputs,selection);
 if(id==='nozzle'){const aiPreset=aiNozzleExamples.find(e=>e.value===selection.bookExample);return aiPreset?{...inputs,...aiPreset.inputs,bookExample:aiPreset.value}:nozzleModeDefaults(inputs,selection);}
 if(id==='nozzle-design'){
  const preset=nozzleMocExamples.find(entry=>entry.value===selection.bookExample);
  const example=preset??nozzleMocExamples.find(entry=>entry.inputs.nozzleMocStart===selection.nozzleMocStart)??nozzleMocExamples[0];
  const exampleInputs={...inputs,...example.inputs};
  return {...exampleInputs,...nozzleMocTargetValues(exampleInputs),bookExample:example.value,
   nozzleMocMethod:selection.nozzleMocMethod??inputs.nozzleMocMethod,
   nozzleMocTarget:selection.nozzleMocTarget??inputs.nozzleMocTarget};
 }
 if(id==='normal')return {...inputs,...normalBookPreset};
 if(id==='cone')return selection.bodyGeometry==='Wedge'
  ?{...inputs,...(selection.wedgeBaseModel===wedgeBaseModels.expansion&&selection.nearbyWall==='None'?wedgeBasePreset:wedgeDragPreset)}
  :{...inputs,...coneBookPreset,bookExample:'10-1'};
 if(id==='tube'){
  const example=defaultTubeExamples.get(selection.unsteadyExperiment)??tubeExamples[0];
  return {...inputs,tubeDomain:finiteTubeMode,pistonDomain:closedPistonMode,pistonDelay:.001,...example.inputs,bookExample:example.value};
 }
 return inputs;
}
const tubeChamberLabels={
 p1:'Driven pressure p₁',T1:'Driven temperature T₁',
 p4:'Driver pressure p₄',T4:'Driver temperature T₄'
};
const tubeInputOrder=[
 'fluid','gamma','R','driverGas','driverGamma','driverR','unsteadyExperiment','tubeLeftBoundary','tubeRightBoundary','tubeSolutionMethod','tubeInput',
 'driverRatio','shockRatio','inducedSpeed','tubeShockSpeed','p4','T4','p1','T1','tubeInitialVelocity',
 'finiteDriverLength','finiteDrivenLength','finiteCells','finiteEndTime'
];
const $=id=>document.getElementById(id);
const solidScene=createSolidScene($('scene'),{redraw:()=>renderScene(),words:text=>unitView.system==='SI'?text:unitView.text(text,4),drawn:()=>displayMeasurements($('scene')),moving:()=>{clearTouchProbe($('fieldProbe'));$('fieldProbe').hidden=true;}});
const unitView=createUnitView();
try{unitView.setSystem(localStorage.getItem('gdvl-units'));}catch{}
let preferredUnits=unitView.system;
const unitSelector=$('unitSystem');
unitSelector.value=unitView.system;
unitSelector.onchange=()=>{
 unitView.setSystem(unitSelector.value);
 preferredUnits=unitView.system;
 try{localStorage.setItem('gdvl-units',unitView.system);}catch{}
 renderInputs();
 if(current)renderResult();
 else if($('status').textContent==='Check inputs')showSolveRangeHint();
 cfdView.render();
};
const setCoefficientText=(element,text)=>{element.innerHTML=coefficientHTML(String(text).replaceAll('&','&amp;').replaceAll('<','&lt;'));};
// Result tables are built from exact values. Round only their visible text, keeping
// the unrounded text for the table-specific CSV/JSON exports.
let renderingExactResults=false;
const exactOutputText=new WeakMap();
const fmt=number=>renderingExactResults?exactNumber(number):formatResult(number);
const displayValue=(number,unit,digits)=>fmt(unitView.value(number,unit));
const figureValue=(number,unit)=>formatFigure(unitView.value(number,unit));
function formatOutputNumbers(...containers){
 for(const container of containers){
  if(!container)continue;
  const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
   const node=walker.currentNode;
   if(node.parentElement?.closest('style,script,textarea,math,.export-disclosure,[data-distinct-regime-limits]'))continue;
   const raw=exactOutputText.get(node)??node.textContent,next=formatNumericText(raw);
   if(next!==raw){exactOutputText.set(node,raw);node.textContent=next;}
  }
 }
}
const propertyLabelHTML=(label,unit)=>backPressureHTML(coefficientHTML(labelWithRatio(label,unit)));
const valueUnit=(unit,options)=>unitView.label(unitForValue(unit),options);
const valueUnitHTML=(unit,options)=>backPressureHTML(coefficientHTML(valueUnit(unit,options)));
const measure=(number,unit,digits)=>`${displayValue(number,unit,digits)} ${valueUnit(unit)}`.trimEnd();
function renderGasSummary(gas,driverGas,hide){
 const summary=$('gasResultSummary');
 summary.replaceChildren();
 summary.hidden=hide||!gas;
 if(summary.hidden)return;
 if(aiView.mode(id)!=='analytical'){summary.textContent=aiGasSummary(unitView);return;}
 const appendNumber=text=>{
  const span=document.createElement('span');
  span.className='gas-number';
  span.textContent=text;
  summary.append(span);
 };
 const appendGas=g=>{
  summary.append(g.name,' · γ = ');
  appendNumber(fmt(g.gamma,5));
 };
 const separateDriver=driverGas&&(driverGas.name!==gas.name||driverGas.gamma!==gas.gamma||driverGas.R!==gas.R);
 if(separateDriver){
  summary.append('Driver: ');
  appendGas(driverGas);
  summary.append(' · Driven: ');
 }
 appendGas(gas);
 if(!separateDriver&&Number.isFinite(gas.cp)&&Number.isFinite(gas.cv)){
  const unit='J/(kg·K)';
  summary.append(' · cₚ = ');
  appendNumber(displayValue(gas.cp,unit,6));
  summary.append(', cᵥ = ');
  appendNumber(displayValue(gas.cv,unit,6));
  summary.append(' '+unitView.label(unit));
 }
}
const fieldNumber=(number,field)=>unitView.fieldValue(number,field);
const fieldLimit=(number,field)=>unitView.label(field.unit)===field.unit?number:unitView.round(unitView.value(number,field.unit),10);
const displayProbe=([label,number])=>[unitView.axisLabel(label),unitView.value(number,unitView.axisUnit(label))];
const nozzleWallPlotKey='nozzle-moc-wall';
const sharedWallDetailKey='nozzle-moc-wall-segments';
const expandNozzleWall=$('expandNozzleWall');
const surfacePlotsEnabled=new Set();
function flowPlots(result,time){
 const plots=plotOptions(result,time,{
  expandNozzleWall:expandNozzleWall.checked,includeSurfacePlots:surfacePlotsEnabled.has(result.id),
 });
 return result.result.ductSystem
  ? plots.map(plot=>plot.ductSetup==='profile'?{...plot,sampleFamily:'duct-system-profile'}:plot)
  : plots;
}

// Some analytical views render tables with the unit shared by the entire row.
function displayMeasuredTable(container){
 if(unitView.system==='SI')return;
 const displayHeader=(head,unit)=>{
  const walker=document.createTreeWalker(head,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
   const node=walker.currentNode,part=node.textContent;
   node.textContent=part.trim()===unit?part.replace(unit,unitView.label(unit)):unitView.axisLabel(part);
  }
 };
 for(const table of container.querySelectorAll('table')){
  const headers=Array.from(table.tHead?.rows?.[0]?.cells??[]);
  const columnUnits=headers.map(head=>unitView.axisUnit(head.textContent.trim()));
  const ratioColumns=headers.map(head=>/ratio|\s\/\s/i.test(head.textContent));
  headers.forEach((head,i)=>{if(columnUnits[i])displayHeader(head,columnUnits[i]);});
  for(const group of table.tBodies)for(const tr of group.rows){
   const head=tr.querySelector('th')??tr.cells[0];
   const rowUnit=unitView.axisUnit(head?.textContent.trim());
   if(rowUnit)displayHeader(head,rowUnit);
   for(const [i,cell]of Array.from(tr.cells).entries()){
    if(cell.tagName!=='TD')continue;
    const unit=columnUnits[i]||(head&&i>head.cellIndex&&!ratioColumns[i]?rowUnit:'');
    const raw=cell.textContent.trim().replace('−','-');
    if(unit&&raw&&Number.isFinite(Number(raw)))cell.textContent=exactNumber(unitView.value(Number(raw),unit));
   }
  }
 }
}
function displayMeasurements(...containers){
 if(unitView.system==='SI')return;
 for(const container of containers){
  const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
   const node=walker.currentNode;
   if(node.parentElement?.closest('style,script,select,textarea'))continue;
   const digits=renderingExactResults?null:container.id==='scene'?4:6;
   const next=unitView.text(node.textContent,digits);
   if(next!==node.textContent)node.textContent=next;
  }
 }
}let id='rayleigh',inputs={},request=0,current=null,pinned=null,timer,animation=false,frame,lastFrame=0,sceneTime=.001,fieldQuantity='pressure';
let pendingCustomChannel=false,pendingLegacyCorner=null;
let updateExampleSelection;
let displayedChart=null,chartChoices=[],plotSelection={};
const chartPins=[];
let nextChartPin=1,pinnedFigure;
const calculatorSetupSelections=new Map(),calculatorXSelections=new Map(),calculatorYSelections=new Map();
const experimentXSelections=new Map();
let activeExperimentXAxis;
let calculatorPlotFamily='';
const coneSweeps=new Map();
const calculatorMode=d=>d?.inputs.calculatorMode??calculatorModes.isentropic;
let openedSharedCase=false,copyCaseTimer;
let incompleteDecimalControl=null,deferredDraftSolve=false;
let acceptedAIInputs=null, independentAICase=null;
const aiGasPolicy=createAIGasPolicy();
const aiInputPolicy=createAIInputPolicy(experimentDefaults);
const worker=new Worker(new URL('./worker.js?v=20261231-measures',import.meta.url),{type:'module'});
const aiView=createAIView({getLab:()=>id,getCurrent:()=>current??independentAICase,getRawInputs:()=>acceptedAIInputs??inputs,getGuideInputs:()=>inputs,unitView,bindChartProbe:(axis,root,data,box)=>bindProbe(axis,root,data,'ai-plot-',box),onModeChange:()=>{stopSweep();clearTimeout(timer);renderInputs();solve();}});
const cfdView=createCFDView({getLab:()=>id,getInputs:()=>inputs,getCurrent:()=>current,isPending:()=>solvePending,unitView,display:displayMeasurements,bindPointer:bindProbePointer,
 bindChart:(axis,root,data,prefix,box)=>bindProbe(axis,root,data,prefix,box),onToggle:()=>{restoreChapterControls();refreshChapterLayout();},
 savePicture:(button,svg,stem,format)=>{if(svg)saveChartImage(button,exportFilename(button,stem,format),format,{svg:new XMLSerializer().serializeToString(svg),width:svg.viewBox.baseVal.width,height:svg.viewBox.baseVal.height});}});
function renderNav(){
 $('chapters').innerHTML=chapters.map(([,title,,ids])=>{
  const active=ids.includes(id);
  return `<a href="#${ids[0]}" class="${active?'active':''}" ${active?'aria-current="page"':''}><span class="nav-title">${title}</span></a>`;
 }).join('');
}
function canonicalExample(value){
 const code=String(value??'').replace(/[–−]/g,'-');
 return code==='6-8'?'6-7':code;
}
const expansionChannelPreset={wallShape:'Custom wall',boundaryMode:'Channel',channelSolver:'Method of characteristics',M1:3,channelHeight:1,wallSegments:[{angle:-8,length:6}],upperWallSegments:[{angle:8,length:6}],mocResolution:81,mocStation:1,mocLines:'Shown',bookExample:'expansion'};
const trackedChannelExamples=[
 {value:'reflection',label:'Shock reflections'},
 {value:'shock-fan',label:'Shock + expansion'},
 {value:'fans',label:'Two expansion fans'},
 {value:regularReflectionExample,label:'Regular shock reflection',
  note:'Air at Mach 3.6 and standard sea-level conditions encounters a 10° ramp. Find the reflected shock angle to the horizontal wall and the flow state behind the reflected shock.'},
];
const chapter9TriangleGeometry={airfoilShape:'Asymmetric double wedge',thickness:.1,peak:.5,camber:.05};
const chapter9TriangleSegments=presetSegments(chapter9TriangleGeometry);
const chapter9Triangle={...chapter9TriangleGeometry,geometryInput:'Angles & lengths',upperSegments:chapter9TriangleSegments.upper,
 lowerSegments:chapter9TriangleSegments.lower,airfoilMethod:'Linearized theory',M:2,alpha:0,bookExample:'9-7'};
function chapter6WallDefaults(selection){
 if(isWallCornerReflection(selection))return wallCornerReflectionPreset;
 if(selection.customInteraction===multiRampMode)return !selection.inletTerminal||selection.inletTerminal===spikeInletMode
  ?supercriticalSpikeExample.inputs:multiRampProblemPreset;
 if(selection.wallShape==='Custom wall'){
  if(selection.bookExample==='expansion')return expansionChannelPreset;
  if(trackedChannelExamples.some(example=>example.value===selection.bookExample))return {...trackingPreset(selection.bookExample),bookExample:selection.bookExample};
  const selected=getChapter6BookExample(selection.bookExample);
  if(selected?.inputs.wallShape===selection.wallShape&&selected.inputs.boundaryMode===selection.boundaryMode)return selected.inputs;
  if(selection.boundaryMode==='Single wall')return {wallShape:'Custom wall',wallSegments:wallPresets['Custom wall']};
  return {...trackingPreset(regularReflectionExample),bookExample:regularReflectionExample};
 }
 return chapter6ResetExample('wall',selection)?.inputs;
}
function chapter6ExampleHash(value){return '#'+(getChapter6BookExample(value)?.lab??'wall')+'?example='+canonicalExample(value);}
function openChapter6Example(value){
 const hash=chapter6ExampleHash(value);
 if(location.hash===hash)openLab();else location.hash=hash;
}
function legacyHeatFrictionHash(lab,query,shared,example){
 // Preserve the old combined-model shared cases and example URLs.
 if(['rayleigh','fanno'].includes(lab)&&(shared?.inputs.ductProblem===heatedFrictionMode||example===heatedFrictionExample))
  return 'heat-friction'+(query?'?'+query:'');
 return null;
}
function savedLabInputs(lab,storage){
 const key=id=>'gdvl-inputs-'+id+(id==='balances'?'-cv2':'');
 const read=id=>{try{return JSON.parse(storage.getItem(key(id)));}catch{return null;}};
 let stored=read(lab);
 // Saved simultaneous-flow inputs now belong to their independent section.
 if(lab==='heat-friction'&&!stored){
  for(const legacy of ['rayleigh','fanno']){
   const candidate=read(legacy);
   if(candidate?.ductProblem===heatedFrictionMode){stored=candidate;break;}
  }
 }
 if(['rayleigh','fanno'].includes(lab)&&stored?.ductProblem===heatedFrictionMode){
  if(!read('heat-friction'))try{storage.setItem(key('heat-friction'),JSON.stringify(stored));}catch{}
  return null;
 }
 return stored;
}
function openLab(){
 cancelDecimalDraft(false);
 stopSweep();clearTimeout(timer);sweepPositioned=false;sweepFinished=false;
 if(openedSharedCase){
  unitView.setSystem(preferredUnits);
  unitSelector.value=unitView.system;
 }
 openedSharedCase=false;
 clearTimeout(copyCaseTimer);
 $('copyCaseLink').textContent='Copy case link';
 $('caseLinkStatus').hidden=true;
 const [section,query]=location.hash.slice(1).split('?',2);
 const next=section||'rayleigh';
 const params=new URLSearchParams(query);
 const caseToken=params.get('case'),shared=readCaseLink(caseToken);
 const requestedExample=shared?null:canonicalExample(params.get('example'));
 const movedHeatCase=legacyHeatFrictionHash(next,query,shared,requestedExample);
 if(movedHeatCase){location.hash=movedHeatCase;return;}
 let example=next==='wall'&&requestedExample==='mach-3-two-ramp-diffuser'?'6-P1b':requestedExample;
 if(next==='tube'){
  if(requestedExample==='7-12')example='7-1';
  if(requestedExample==='sinusoidal-ten-cycles')example='7-10';
 }
 let wallSolver=id==='wall'&&next==='wall'?inputs.channelSolver:undefined;
 const chapter6Target=getChapter6BookExample(example)?.lab;
 if(['wall','airfoil','collision'].includes(next)&&chapter6Target&&chapter6Target!==next){location.hash=chapter6ExampleHash(example);return;}
 if(['oblique','expansion'].includes(next)){pendingLegacyCorner=next;location.hash='wall';return;}
 if(next==='balances'){location.hash='foundations';return;}
 if(next==='linear'){location.hash='airfoil';return;}
 if(!Object.hasOwn(labs,next)){location.hash='rayleigh';return;}
 id=next;document.body.dataset.lab=id;setChapterLayout(id);independentAICase=null;current=null;aiView.render();cfdView.reset();stopAnimation();inputs=defaults(id);
 $('scene').closest('.scene-card').hidden=['critical-mach','foundations'].includes(id);
 try{
  const stored=savedLabInputs(id,localStorage);
  if(stored&&typeof stored==='object'){
   const saved=id==='foundations'?restoreCalculatorPitotInputs(stored):stored;
   if(id==='tube')inputs=defaults(id,saved);
   else{
    if(id==='wall'&&saved.customInteraction===multiRampMode&&Object.hasOwn(saved,'inletUpperWallLength'))inputs=inletDimensionsInMeters(inputs);
    for(const key in inputs)if(key in saved)inputs[key]=saved[key];
   }
   if(id==='critical-mach'&&!Object.hasOwn(saved,'criticalPressureSource')&&
      typeof saved.minimumIncompressibleCp==='number'){
    inputs.criticalPressureSource=saved.minimumIncompressibleCp===-.9?automaticPressure:manualPressure;
    if(!Object.hasOwn(saved,'criticalNacaCode'))inputs.criticalNacaCode='4412';
   }
   if(id==='wall'&&canonicalExample(saved.bookExample)==='6-7')inputs.bookExample='6–7';
   if(id==='nozzle'){
    if(!Object.hasOwn(saved,'bookExample'))inputs.bookExample='';
    if(saved.bookExample==='8-1b')inputs.bookExample='8-1a';
   }
   if(id==='wall'&&saved.customInteraction===multiRampMode){
    if(!Object.hasOwn(saved,'inletGeometryMode')||!Object.hasOwn(saved,'inletUpperWallLength')&&saved.inletTerminal==='Compression only')inputs.inletGeometryMode=inletGeometryModes[1];
    if(saved.inletSolutionVersion!==2){inputs.inletTerminal='Wall reflections';inputs.inletSolutionVersion=2;}
   }
   if(id==='wall'&&saved.theta===undefined&&saved.wallSegments?.length)inputs.theta=Math.abs(saved.wallSegments[0].angle);
   if(id==='airfoil'&&!saved.geometryInput){
    const old=airfoilGeometry({...inputs,geometryInput:inputs.airfoilShape==='Custom panels'?'Coordinates':'Dimensions'});
    inputs.upperSegments=surfaceSegments(old.upper,inputs.airfoilShape==='Custom panels');
    inputs.lowerSegments=surfaceSegments(old.lower,inputs.airfoilShape==='Custom panels');
    inputs.geometryInput='Angles & lengths';
   }
  }
 }catch{}
 if(pendingLegacyCorner&&id==='wall'){
  const type=pendingLegacyCorner;
  const shape=type==='oblique'?'Compression ramp':'Expansion corner';
  inputs=defaults('wall',{wallShape:shape});
  let saved;
  try{saved=JSON.parse(localStorage.getItem('gdvl-inputs-'+type));}catch{}
  if(saved&&typeof saved==='object'){
   for(const key of ['M1','T1','p1','gamma','R','fluid','branch','theta'])if(saved[key]!==undefined)inputs[key]=saved[key];
   inputs.bookExample='';
  }
  pendingLegacyCorner=null;
 }
 if(id==='wall'&&(pendingCustomChannel||(params.get('geometry')==='custom-wall'&&activeChapter6WallGeometry(inputs)!=='Custom wall'))){
  inputs=defaults('wall',{wallShape:'Custom wall'});
  wallSolver=undefined;
  pendingCustomChannel=false;
 }
 if(caseToken!==null){
  try{
   if(!shared)throw Error('Invalid case link.');
   const base=defaults(id);
   let sharedInputs=id==='foundations'?restoreCalculatorPitotInputs(shared.inputs):shared.inputs;
   if(id==='wall'&&sharedInputs.customInteraction===multiRampMode&&
    (!Object.hasOwn(sharedInputs,'inletGeometryMode')||!Object.hasOwn(sharedInputs,'inletUpperWallLength')&&sharedInputs.inletTerminal==='Compression only')){
    sharedInputs={...sharedInputs,inletGeometryMode:inletGeometryModes[1]};
   }
   const mode=restoreCaseInputs(base,sharedInputs);
   let schema={...base,...defaults(id,mode)};
   if(id==='wall'&&sharedInputs.customInteraction===multiRampMode&&Object.hasOwn(sharedInputs,'inletUpperWallLength')){
    schema=inletDimensionsInMeters(schema);
   }
   const fields=inputDefinitions(id,restoreCaseInputs(schema,sharedInputs));
   inputs=restoreCaseInputs(schema,sharedInputs,fields);
   openedSharedCase=true;
   unitView.setSystem(shared.units);
   unitSelector.value=unitView.system;
  }catch{
   $('caseLinkStatus').textContent='This case link could not be opened. Showing your saved or default inputs.';
   $('caseLinkStatus').hidden=false;
  }
 }
 if(aiView.mode(id)!=='analytical'&&!openedSharedCase&&!requestedExample&&!params.has('geometry')&&aiInputPolicy.activeCase(id))inputs={...aiInputPolicy.activeCase(id)};
 if(id==='nozzle')inputs=normalizeNozzleSolveMode(inputs);
 if(id==='heat-friction')inputs.ductProblem=heatedFrictionMode;
 if(id==='wall')inputs.cornerView='Analytical contours';
 inputs.fluid=gasInfo(inputs).name;
 if(id==='collision')inputs.geometryMode='Custom geometry';
 if(id==='wall')inputs.channelSolver=channelSolverName(openedSharedCase?inputs.channelSolver:wallSolver??inputs.channelSolver);
 const l=labs[id],chapter=chapters.find(x=>x[0]===l.chapter);
 $('modelGuideLink').href=guideHref(id,inputs,aiView.mode(id));
 $('labTitle').textContent=l.chapter===6?'Supersonic Wave Lab':l.title;
 $('model').textContent=l.model;setCoefficientText($('limitations'),l.limitations);
 const hideTabs=l.chapter===6||chapter[3].length<2;
 $('labTabs').setAttribute('aria-label','Experiments');
 $('labTabs').hidden=hideTabs;
 $('labTabs').innerHTML=hideTabs?'':chapter[3].map(k=>`<button type="button" data-lab="${k}" class="${id===k?'active':''}">${labs[k].title}</button>`).join('');
 $('labTabs').querySelectorAll('button').forEach(b=>b.onclick=()=>{if(location.hash==='#'+b.dataset.lab)openLab();else location.hash=b.dataset.lab;});renderNav();

 if(id==='nozzle'){
  const code=example==='8-1'||example==='8-2'?example+'a':example;
  if(code==='8-1b'||nozzleExamples.some(entry=>entry.value===code)){loadNozzleExample({bookExample:code});return;}
  selectNozzleExamplePlot();
 }
 if(id==='tube'&&!openedSharedCase)setTubeExampleView(inputs.bookExample);
 if(openedSharedCase){
  if(id==='nozzle-design'){
   expandNozzleWall.checked=shared.plot===sharedWallDetailKey;
   plotSelection[id]=expandNozzleWall.checked?nozzleWallPlotKey:shared.plot;
  }else plotSelection[id]=shared.plot;
  if(shared.plotX&&(id==='airfoil'||id==='cone'))surfacePlotsEnabled.add(id);
  if(id==='foundations'){
   const mode=inputs.calculatorMode??calculatorModes.isentropic;
   const setup=calculatorAxisFamily(shared.plotX);
   const family=mode+':'+setup;
   calculatorSetupSelections.set(mode,setup);
   calculatorXSelections.set(family,shared.plotX??parameterAxis);
   calculatorYSelections.set(family,shared.plot);
  }
  else if(shared.plotX)experimentXSelections.set(id,shared.plotX);
  else experimentXSelections.delete(id);
 }
 renderInputs();
 const select=$('exampleSelect');
 const match=example&&select&&Array.from(select.options).find(option=>canonicalExample(option.value)===example);
 if(match){select.value=match.value;select.onchange({target:select});return;}
 solve();
}
function waveGeometrySelector(){
 if(labs[id].chapter!==6)return '';
 const aiOnly=aiView.mode(id)!=='analytical',value=id==='wall'?activeChapter6WallGeometry(inputs):inputs.interactionType;
 const geometries=aiOnly?aiWallGeometryOptions(chapter6WallGeometries):chapter6WallGeometries;
 return `<div class="input-group"><div class="input-top"><label for="waveGeometrySelect">Geometry</label></div><select id="waveGeometrySelect">${aiOnly?'':`<option value="" disabled ${!value?'selected':''}>Select geometry…</option>`}${geometries.map(g=>`<option ${g.name===value?'selected':''}>${g.name}</option>`).join('')}</select></div>`;
}
function bindWaveGeometrySelector(){
 const select=$('waveGeometrySelect');if(select?.tagName!=='SELECT')return;
 select.onchange=()=>{
  const geometries=aiView.mode(id)==='analytical'?chapter6WallGeometries:aiWallGeometryOptions(chapter6WallGeometries);
  const geometry=geometries.find(g=>g.name===select.value);
  if(!geometry)return;
  if(geometry.example){openChapter6Example(geometry.example);return;}
  const hash='#wall?geometry=custom-wall';
  if(location.hash===hash)openLab();else location.hash=hash;
 };
}
function inletRampEditor(key,segments,side){
 const showLength=!useAutomaticInletGeometry(inputs);
 const input=(p,i,property)=>`<input type="number" step="any" inputmode="decimal" value="${Number.isFinite(p[property])?unitView.value(p[property],property==='length'?'m':''):''}" data-index="${i}" data-property="${property}" aria-label="${side} segment ${i+1} ${property}">`;
 return `<div id="editor-${key}" class="segment-editor"><table><thead><tr><th>#</th><th>Angle to horizontal (°)</th>${showLength?`<th>${unitView.axisLabel('Length (m)')}</th>`:''}<th></th></tr></thead><tbody>${segments.map((p,i)=>`<tr><th>${i+1}</th><td>${input(p,i,'angle')}</td>${showLength?`<td>${input(p,i,'length')}</td>`:''}<td><button type="button" data-remove="${i}" aria-label="Remove ${side.toLowerCase()} segment ${i+1}" ${segments.length===1?'disabled':''}>×</button></td></tr>`).join('')}</tbody></table><button type="button" class="segment-add" ${segments.length>=8?'disabled':''}>+ Add segment</button></div>`;
}
function wallSegmentEditor(f){
 const key=f.key,segments=inputs[key];
 if(key==='inletLowerSegments'||key==='inletBottomSegments')return inletRampEditor(key,segments,key==='inletLowerSegments'?'Upper wedge':'Lower wedge');
 const relative=key.startsWith('inlet'),side=key==='inletUpperSegments'?'Upper inlet wall':key==='upperWallSegments'?'Upper wall':inputs.wallShape==='Custom wall'&&inputs.boundaryMode==='Channel'?'Lower wall':'Wall';
 return `<div id="editor-${key}" class="segment-editor"><table><thead><tr><th>#</th><th>Angle (°)</th><th>${relative?'Lᵢ/Lref':unitView.axisLabel('Length (m)')}</th><th></th></tr></thead><tbody>${segments.map((p,i)=>`<tr><th>${i+1}</th><td><input type="number" step="any" value="${p.angle}" data-index="${i}" data-property="angle" aria-label="${side} segment ${i+1} angle"></td><td><input type="number" step="any" value="${unitView.value(p.length,relative?'':'m')}" data-index="${i}" data-property="length" aria-label="${side} segment ${i+1} length"></td><td><button type="button" data-remove="${i}" aria-label="Remove ${side.toLowerCase()} segment ${i+1}" ${segments.length===1?'disabled':''}>×</button></td></tr>`).join('')}</tbody></table><button type="button" class="segment-add" aria-label="Add ${side.toLowerCase()} segment" ${segments.length>=8?'disabled':''}>+ Add segment</button></div>`;
}
function bindWallSegments(f){
 const key=f.key,box=$('editor-'+key);
 for(const n of box.querySelectorAll('input'))bindDecimalEdit(n,value=>{
  const wasPreset=inputs.wallShape!=='Custom wall',methodChoice=hasWallMethodChoice(inputs),{index,property}=n.dataset;
  inputs.wallShape='Custom wall';
  const unit=property==='length'&&key!=='inletUpperSegments'?'m':'';
  inputs[key]=inputs[key].map((p,i)=>i===Number(index)?{...p,[property]:unitView.input(value,unit)}:p);
  request++;schedule(true);
  if(wasPreset||methodChoice!==hasWallMethodChoice(inputs))renderInputsKeepingDecimal(n);
 });
 for(const b of box.querySelectorAll('[data-remove]'))b.onclick=()=>{inputs[key]=inputs[key].filter((_,i)=>i!==Number(b.dataset.remove));renderInputs();request++;schedule();};
 box.querySelector('.segment-add').onclick=()=>{if(inputs[key].length>=8)return;inputs[key]=[...inputs[key],{angle:inputs[key].at(-1).angle,length:1}];inputs.wallShape='Custom wall';renderInputs();request++;schedule();};
}

function segmentEditor(f){
 const values=inputs[f.key]??[],chain=inputs.airfoilShape==='Connected flat plates',max=['Custom panels','Bent flat plate','Connected flat plates'].includes(inputs.airfoilShape)?20:1,side=['Bent flat plate','Connected flat plates'].includes(inputs.airfoilShape)?'Plate':f.key==='upperSegments'?'Upper':'Lower',constrained=['Custom panels','Bent flat plate'].includes(inputs.airfoilShape)&&values.length>=2,adjustAll=inputs.airfoilShape==='Bent flat plate'&&inputs.plateLengthMode!=='Keep earlier lengths';
 return `<div id="value-${f.key}" class="segment-editor" role="group" aria-label="${side} segment geometry"><table><thead><tr><th>#</th><th>Angle (°)</th><th>${chain?unitView.axisLabel('Length (m)'):adjustAll?'Target L/c':'L/c'}</th>${adjustAll?'<th>Adjusted L/c</th>':''}<th></th></tr></thead><tbody>${values.map((p,i)=>`<tr><th>${i+1}</th><td><input type="number" step="any" inputmode="decimal" data-index="${i}" data-property="angle" value="${Number.isFinite(p.angle)?p.angle:''}" aria-label="${side} segment ${i+1} angle"></td><td><input type="number" step="any" inputmode="decimal" data-index="${i}" data-property="length" ${!chain&&!adjustAll&&(constrained||values.length===1&&Math.abs(p.angle)<1e-12)&&i>=values.length-2?'readonly title="Calculated to close at the trailing edge"':''} value="${Number.isFinite(p.length)?unitView.value(p.length,chain?'m':''):''}" aria-label="${side} segment ${i+1} length"></td>${adjustAll?`<td data-adjusted-length="${i}">—</td>`:''}<td><button type="button" data-remove="${i}" aria-label="Remove ${side.toLowerCase()} segment ${i+1}">×</button></td></tr>`).join('')}<tr class="segment-auto" data-closing-row><th>Closing</th><td data-closing-angle>—</td><td data-closing-length>—</td><td></td></tr></tbody></table><button type="button" class="segment-add" ${values.length>=max?'disabled':''}>+ Add segment</button><p class="control-hint" data-closure-message></p></div>`;
}
function updateClosingSegment(key){
 const box=$('value-'+key);if(!box)return;
 const chain=inputs.airfoilShape==='Connected flat plates',constrained=['Custom panels','Bent flat plate'].includes(inputs.airfoilShape)&&inputs[key].length>=2,adjustAll=inputs.airfoilShape==='Bent flat plate'&&inputs.plateLengthMode!=='Keep earlier lengths';
 let z,error;try{z=(chain?connectedSurface:adjustAll?automaticSurface:constrained?constrainedSurface:segmentSurface)(inputs[key],key==='upperSegments'?'Upper surface':'Lower surface',['Custom panels','Bent flat plate','Connected flat plates'].includes(inputs.airfoilShape)?20:1);}catch(e){error=e.message;}
 box.querySelector('[data-closing-row]').hidden=chain||adjustAll||constrained||!!z&&!z.closing;
 box.querySelector('[data-closing-angle]').textContent=z?.closing?fmt(z.closing.angle,6):'—';
 box.querySelector('[data-closing-length]').textContent=z?.closing?fmt(z.closing.length,6):'—';
 for(const input of box.querySelectorAll('input[data-property="length"]'))if(input.readOnly){
  const i=Number(input.dataset.index),value=z?.lengths?.[i];input.value=formatInput(Number.isFinite(value)?value:'');
  // A single flat segment displays a full chord; its entered length still defines the closing construction.
  if(constrained&&Number.isFinite(value))inputs[key][i]={...inputs[key][i],length:value};
 }
 for(const cell of box.querySelectorAll('[data-adjusted-length]')){const v=z?.lengths?.[Number(cell.dataset.adjustedLength)];cell.textContent=formatResult(v);}
 box.querySelector('[data-closure-message]').textContent=error??(chain?`Angles are measured from horizontal; lengths are in ${unitView.label('m')}. Panels connect exactly as entered. No automatic closure or length adjustment.`:adjustAll?'All target lengths are editable. Adjusted lengths satisfy trailing-edge closure while retaining the target proportions as closely as possible.':constrained?'The final two lengths are calculated from the angles to meet at x/c = 1, y/c = 0. No extra panel is added.':z?.closing?'The closing panel reaches x/c = 1, y/c = 0. Its angle and length are calculated.':'Surface ends at the trailing edge; no extra panel is added.');
}

function bindSegmentEditor(f){
 const box=$('value-'+f.key),changed=(live=false)=>{request++;updateClosingSegment(f.key);schedule(live);};updateClosingSegment(f.key);
 for(const n of box.querySelectorAll('input:not([readonly])'))bindDecimalEdit(n,value=>{
  const index=Number(n.dataset.index),property=n.dataset.property;
  inputs[f.key]=inputs[f.key].map((p,i)=>i===index?{...p,[property]:unitView.input(value,property==='length'&&inputs.airfoilShape==='Connected flat plates'?'m':'')}:p);
  changed(true);
 });
 for(const button of box.querySelectorAll('[data-remove]'))button.onclick=()=>{inputs[f.key]=inputs[f.key].filter((_,i)=>i!==Number(button.dataset.remove));renderInputs();changed();};
 box.querySelector('.segment-add').onclick=()=>{
  const values=inputs[f.key];if(values.length>=(['Custom panels','Bent flat plate','Connected flat plates'].includes(inputs.airfoilShape)?20:1))return;
  if(inputs.airfoilShape==='Connected flat plates'){const p=values.at(-1)??{angle:0,length:1};inputs[f.key]=[...values,{...p}];}
  else if(values.length>=2){const i=values.length-2,p=values[i];inputs[f.key]=[...values.slice(0,i),{...p,length:p.length/2},{...p,length:p.length/2},...values.slice(i+1)];}
  else if(values.length===1)inputs[f.key]=[...values,{angle:-values[0].angle,length:values[0].length}];
  else inputs[f.key]=[{angle:0,length:1}];
  renderInputs();changed();
 };

}
function changeAirfoilGeometry(key,value){
 if(key==='airfoilShape'){
  const example=chapter6ResetExample('airfoil',{airfoilShape:value});
  if(example){
   inputs={...inputs,...example.inputs};
   renderInputs();$('value-airfoilShape')?.focus({preventScroll:true});request++;schedule();return;
  }
  inputs.bookExample='';
 }
 let previous;try{previous=airfoilGeometry(inputs);}catch{}
 inputs[key]=value;
 if(key==='plateLengthMode'&&previous)inputs.upperSegments=surfaceSegments(previous.upper,true);
 if(key==='plateDefinition'&&value==='Multiple panels'&&previous){inputs.upperSegments=surfaceSegments(previous.upper,true);inputs.geometryInput='Angles & lengths';}
 if(key==='geometryInput'&&previous){
  if(inputs.airfoilShape==='Diamond'&&diamondModes.includes(value))Object.assign(inputs,diamondInputValues(previous));
  if(value==='Angles & lengths'){inputs.upperSegments=surfaceSegments(previous.upper,inputs.airfoilShape==='Custom panels');inputs.lowerSegments=surfaceSegments(previous.lower,inputs.airfoilShape==='Custom panels');}
  else{const encode=points=>points.map(p=>`${Number(p.x.toPrecision(13))},${Number(p.y.toPrecision(13))}`).join('; ');inputs.upperProfile=encode(previous.upper);inputs.lowerProfile=encode(previous.lower);}
 }
 if(key==='airfoilShape'){
  inputs.geometryInput='Angles & lengths';
  if(value==='Connected flat plates'&&previous)inputs.upperSegments=surfaceSegments(previous.upper,true);
  if(value==='Bent flat plate'&&inputs.plateDefinition==='Multiple panels'&&previous)inputs.upperSegments=surfaceSegments(previous.upper,true);
  if(value==='Custom panels'&&previous){inputs.upperSegments=surfaceSegments(previous.upper,inputs.airfoilShape==='Custom panels');inputs.lowerSegments=surfaceSegments(previous.lower,inputs.airfoilShape==='Custom panels');}
  else if(!['Flat plate','Bent flat plate','Connected flat plates'].includes(value)){const preset=presetSegments({...inputs,camber:value==='Asymmetric double wedge'?(inputs.camber||.01):0});inputs.upperSegments=preset.upper;inputs.lowerSegments=preset.lower;if(value==='Diamond'){Object.assign(inputs,diamondInputValues(airfoilGeometry(inputs)));inputs.geometryInput='Angle & length ratio';}}
 }
 renderInputs();request++;schedule();
}
function arrangeGeometryInputs(fields,{editorsOpen,settingsOpen}){
 const panel=$('wallSetupPanel');
 const groups=['wall','tube'].includes(id)&&aiView.mode(id)!=='analytical'?[]:geometryInputKeys(id,fields)
  .map(key=>$(key==='waveGeometrySelect'?key:'value-'+key)?.closest('.input-group'))
  .filter(Boolean);
 const active=groups.length>0;
 $('profileStationControls').innerHTML='';$('profileStationControls').hidden=true;
 panel.classList.toggle('cone-setup',id==='cone'&&inputs.bodyGeometry==='Cone');
 panel.hidden=!active;panel.classList.toggle('collision-setup',id==='collision'||id==='wall'&&inputs.customInteraction===multiRampMode);if(!active)return;
 panel.innerHTML=`${id==='cone'?'':`<div class="card-head"><h2>${['wall','airfoil'].includes(id)?'Geometry & solution':'Geometry'}</h2></div>`}<div id="wallSetupControls" class="wall-setup-grid"></div><div class="wall-setup-details"><details id="wallEditors" ${editorsOpen?'open':''}><summary>${id==='airfoil'?'Edit surface geometry':'Edit wall segments'}</summary><div id="wallEditorControls" class="wall-editor-grid"></div></details><details id="wallSolverSettings" ${settingsOpen?'open':''}><summary>Solver settings</summary><div id="wallSolverControls" class="wall-setup-grid"></div></details></div>`;
 $('wallSetupControls').append(...groups);
 if(id==='wall'&&inputs.customInteraction===multiRampMode&&inputs.inletTerminal!==spikeInletMode){
  const angles=document.createElement('div');angles.className='inlet-ramp-angles';
  for(const key of ['inletLowerSegments','inletBottomSegments']){
   const editor=$('editor-'+key);if(!editor)continue;
   angles.append(editor.closest('.input-group'));
  }
  $('wallSetupControls').append(angles);
  $('wallEditors').querySelector('summary').textContent='Wall geometry';
  for(const [title,keys] of [['Upper wall geometry',inletWallDimensions.upper],['Lower wall geometry',inletWallDimensions.lower]]){
   const controls=keys.map(k=>$('value-'+k)?.closest('.input-group')).filter(Boolean);if(!controls.length)continue;
   const group=document.createElement('fieldset');group.className='inlet-wall-geometry';group.style.cssText='grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px;border:1px solid #dce7e5;border-radius:6px;padding:12px;min-width:0';
   const legend=document.createElement('legend');legend.textContent=title+(inputs.inletFlowSide==='Flow below wedge'&&inputs.inletLowerDefinition!=='Independent lower side'?' · mirrored reference':'');group.append(legend,...controls);$('wallSetupControls').append(group);
  }
 }
 for(const key of ['wallSegments','upperWallSegments','inletUpperSegments']){const editor=$('editor-'+key);if(editor)$('wallEditorControls').append(editor.closest('.input-group'));}
 for(const key of ['upperSegments','lowerSegments','upperProfile','lowerProfile']){const control=$('value-'+key);if(control)$('wallEditorControls').append(control.closest('.input-group'));}
 for(const key of ['trackingStep','trackingRefine','mocResolution','mocLines']){const control=$('value-'+key);if(control)$('wallSolverControls').append(control.closest('.input-group'));}
 if(id==='airfoil'&&inputs.airfoilShape==='Connected flat plates'){const hint=document.createElement('p');hint.className='control-hint';hint.style.gridColumn='1 / -1';hint.textContent='Enter each absolute panel angle to horizontal and its length in metres. Panels connect end-to-end with zero thickness; the final point is free. No lengths are changed.';$('wallSetupControls').append(hint);}
 if(id==='airfoil'&&inputs.airfoilShape==='Bent flat plate'){const hint=document.createElement('p');hint.className='control-hint';hint.style.gridColumn='1 / -1';hint.textContent=inputs.plateDefinition==='Multiple panels'?'Zero thickness: both sides share the same plate. Add/remove up to 20 panels and set their absolute angles. Target lengths can be adjusted automatically to meet the trailing edge.':'Zero thickness: both sides follow the same two-panel path. h/c is camber height, not thickness. Panel angles and lengths are calculated; the trailing edge remains at x/c = 1, y/c = 0.';$('wallSetupControls').append(hint);}
 if(id==='airfoil'&&inputs.airfoilShape==='Diamond'){const hint=document.createElement('p');hint.className='control-hint';hint.style.gridColumn='1 / -1';hint.textContent='Upper and lower surfaces are mirrored. Angles are magnitudes relative to the chord; L/c is the actual inclined panel length divided by chord.';$('wallSetupControls').append(hint);}
 $('wallSolverSettings').hidden=!$('wallSolverControls').children.length;
 $('wallEditors').hidden=!$('wallEditorControls').children.length;
 panel.querySelector('.wall-setup-details').hidden=$('wallSolverSettings').hidden&&$('wallEditors').hidden;
 for(const control of panel.querySelectorAll('input,select,textarea'))control.setAttribute('form','inputs');
 for(const key of ['mocStation','comparisonStation']){const control=$('value-'+key);if(control){$('profileStationControls').append(control.closest('.input-group'));$('profileStationControls').hidden=false;}}
 const trackingStation=$('value-trackingStation')?.closest('.input-group');
 if(trackingStation)$('profileStationControls').append(trackingStation);
 if(id==='wall'&&$('value-trackingStep')&&channelSolverName(inputs.channelSolver)==='Shock–Expansion'){
  $('wallSolverSettings').querySelector('summary').textContent='Expansion fan settings';
 }
 const hints={
  nozzleDesignPressureRatio:'Use the exit static pressure divided by the reservoir stagnation pressure. For a perfectly expanded design, the exit pressure equals the back pressure.',
  nozzleShockAreaRatio:'Enter the area at the shock divided by the throat area. Aₛ/Aₜ = 1 gives the sonic-throat limit, and Aₛ/Aₜ = Aₑ/Aₜ places the shock at the exit.',
  wedgeShockBeta:'Measure β from the incoming flow to the attached leading-edge shock.',
  wedgeShockPressureRatio:'Static pressure immediately behind the selected leading-edge shock divided by freestream static pressure.',
  wedgePressureSolution:'The same pressure ratio and face turn may give two shock angles. Choose the angle that matches the observed shock.',
  targetShockReflections:'Counts incoming shocks that reach a wall before the channel exit in Shock–Expansion.',comparisonStation:'Shared cross-channel section for both methods; clipped to the common accepted domain.',trackingStep:'Maximum turning angle per expansion front; not the total fan angle. Smaller values give finer resolution and require more computation.',trackingRefine:'Repeat with half the fan step to check result sensitivity; this is not an absolute error estimate.',mocResolution:'Points across each smooth region. Increase to check sensitivity; fitted shocks retain separate states on each side.',mocLines:'Show or hide characteristic lines on the flow diagram.',trackingStation:'Position of the cross-channel plot: 0 = inlet, 1 = outlet.',mocStation:'Position of the cross-channel plot: 0 = inlet, 1 = outlet.'};
 for(const [key,note] of Object.entries(hints)){const control=$('value-'+key);if(!control)continue;const hint=document.createElement('p');hint.id='hint-'+key;hint.className='control-hint';hint.textContent=note;control.closest('.input-group').append(hint);control.setAttribute('aria-describedby',hint.id);}

}
function arrangeCollisionOutput(result){
 const notice=$('notice');
 const showWithFigure=result?.singleWallInteraction||id==='collision'||inputs.wallShape===shockFanMode||
  id==='wall'&&inputs.wallShape==='Custom wall'&&inputs.boundaryMode==='Channel'&&channelSolverName(inputs.channelSolver)==='Shock–Expansion';
 if(showWithFigure)$('scene').after(notice);
 else $('gasResultSummary').after(notice);
}
function arrangePropertyPanels(){
 arrangeCollisionOutput();
 const relations=$('flowRelationsPanel');
 if(id==='nozzle'){
  const caption=$('fieldLabel').closest('.scene-caption');
  if(caption.nextElementSibling!==relations)caption.after(relations);
 }else if(relations.nextElementSibling!==$('results'))$('results').before(relations);
 const table=$('regionTablePanel'),chart=$('chart').closest('.chart-card');
 if(table.nextElementSibling!==chart)chart.before(table);
}
const reservoirOutletModes={
 'Sonic outlet':{'Heat transfer':'Sonic outlet','Outlet temperature':'Upstream reference + sonic outlet'},
 'Back pressure':{'Heat transfer':'Specified back pressure'},
 'Outlet Mach number':{'Heat transfer':'Heat + outlet Mach','Outlet pressure':'Outlet Mach + outlet pressure'},
};
const singleDuctModes={
 'Inlet Mach or speed known':{'Heat transfer':'Heat transfer + Inlet Mach','Outlet Mach number':'Outlet Mach','Outlet static pressure':'Outlet pressure'},
 'Solve for inlet Mach':{'Heat transfer':'Heat transfer + Outlet Mach'},
};
function groupedInputFields(field,groups,mode,label,secondaryKey='rayleighKnownInput',secondaryLabel='Known data'){
 const [group,modes]=Object.entries(groups).find(([,modes])=>Object.values(modes).includes(mode));
 const choices=Object.keys(modes),selection=choices.find(choice=>modes[choice]===mode);
 const options=Object.keys(groups);
 const values=Object.fromEntries(options.map(option=>[option,Object.values(groups[option])[0]]));
 const primary={...field,label,options,selection:group,modeField:field.key,modes:values};
 return choices.length===1?[primary]:[primary,{
  key:secondaryKey,label:secondaryLabel,options:choices,selection,modeField:field.key,modes,
 }];
}
function rayleighModeSelect(field){
 const customPicker=CSS.supports('appearance','base-select');
 const options=field.options.map(option=>{
  const hint=knownRayleighData(field.modes[option],field.modeField===field.key?option:null);
  const hintAttribute=customPicker?'data-option-hint':'title';
  return `<option value="${option}" ${option===field.selection?'selected':''} ${hintAttribute}="${hint}">${option}</option>`;
 });
 return `<select id="value-${field.key}" name="${field.key}" data-rayleigh-mode>${options.join('')}</select>`;
}
function rayleighFormFields(fields,x){
 const movingSupply=fields.some(field=>field.key==='supplyReferenceMach');
 const supply=movingSupply?'Upstream reference':'Reservoir';
 const labels={
  ductProblem:'Problem', q:'Heat transfer per unit mass', targetMach:'Outlet Mach number',
  supplyReferenceMach:'Upstream reference Mach number',
  reservoirPressureType:`${supply} pressure`,
  reservoirP0:`${supply} ${x.reservoirPressureType==='Static pressure'?'static':'stagnation'} pressure`,
  supplyTemperatureType:`${supply} temperature`,
  reservoirT0:`${supply} ${x.supplyTemperatureType==='Static temperature'?'static':'stagnation'} temperature`,
 };
 if(x.ductSolve==='Specified back pressure'&&x.ductProblem==='Reservoir-fed duct')labels.backPressure='Back pressure (static)';
 if(x.ductSolve==='Upstream reference + sonic outlet'&&x.ductProblem==='Reservoir-fed duct')Object.assign(labels,{
  M1:'Initial upstream Mach number',referencePressureType:'Initial upstream pressure',
  p1:`Initial upstream ${x.referencePressureType==='Stagnation pressure'?'stagnation':'static'} pressure`,
  referenceTemperatureType:'Initial upstream temperature',T1:'Initial upstream static temperature',
  inletT0:'Initial upstream stagnation temperature',outletTemperatureType:'Sonic outlet temperature',
  outletT0:`Sonic outlet ${x.outletTemperatureType==='Static temperature'?'static':'stagnation'} temperature`,
 });
 return fields.flatMap(field=>{
  if(field.key==='ductSolve')return groupedInputFields(field,reservoirOutletModes,x.ductSolve,'Outlet condition');
  if(field.key==='rayleighInput')return groupedInputFields(field,singleDuctModes,x.rayleighInput,'Inlet condition');
  const supplyField=['reservoirP0','reservoirT0','reservoirPressureType','supplyTemperatureType'].includes(field.key);
  const label=(supplyField&&x.ductProblem!=='Reservoir-fed duct'?field.label:labels[field.key]??field.label)
   .replace(/ (?:type|specified as)$/i,'');
  return [{...field,label}];
 });
}
const fannoDuctModes={
 'Inlet Mach or speed known':{'Friction parameter':'Friction length','Outlet Mach':'Outlet Mach'},
 'Solve for inlet Mach':{
  'Outlet Mach + friction':fannoInletMachModes.friction,
  'Outlet Mach + temperature ratio':fannoInletMachModes.temperature,
  'Outlet Mach + pressure ratio':fannoInletMachModes.pressure,
 },
};
const fannoSystemConditions={
 'Back pressure known':{'Back pressure':fannoConditions[0]},
 'Shock position known':{
  'Sonic throat limit':fannoConditions[2],'Nozzle exit':fannoConditions[3],'Duct exit':fannoConditions[4],
 },
 'Shock-free flow':{'Matched supersonic exit':fannoConditions[1],'Sonic duct exit':fannoConditions[5]},
};
const fannoFrictionLabels={Dimensionless:'Friction parameter','Length and friction factor':'Length + friction factor'};
function fannoFormFields(fields,x){
 const labels={
  ductProblem:'Problem',frictionInput:'Friction data',
  lambda:'Friction parameter fᴅL/D',backRatio:'Back-pressure ratio',
  reservoirPressureType:'Reservoir pressure',supplyTemperatureType:'Reservoir temperature',
  reservoirP0:`Reservoir ${x.reservoirPressureType==='Static pressure'?'static':'stagnation'} pressure`,
  reservoirT0:`Reservoir ${x.supplyTemperatureType==='Static temperature'?'static':'stagnation'} temperature`,
  backPressure:x.fannoCondition===fannoConditions[5]?'Sonic exit pressure':'Back pressure',
 };
 return fields.flatMap(field=>{
  if(field.key==='fannoInput')return groupedInputFields(field,fannoDuctModes,
   x.fannoInput??'Friction length','Inlet condition','fannoKnownData');
  if(field.key==='fannoCondition'){
   const shock=[fannoConditions[2],fannoConditions[3],fannoConditions[4]].includes(x.fannoCondition);
   return groupedInputFields(field,fannoSystemConditions,x.fannoCondition??fannoConditions[4],
    'Operating condition','fannoFixedCondition',shock?'Shock position':'Outlet condition');
  }
  return [{...field,label:(labels[field.key]??field.label).replace(/ (?:type|specified as)$/i,''),
   optionLabels:field.key==='frictionInput'?fannoFrictionLabels:field.optionLabels}];
 });
}
function changeFannoMode(key,value,fieldKey){
 stopSweep();sweepFinished=false;sweepPositioned=false;request++;
 inputs=defaults('fanno',fannoModeSelection(inputs,key,value));
 renderInputs();$('value-'+fieldKey)?.focus({preventScroll:true});schedule();
}
function showCriticalMachDataAngles(){
 const field=$('value-criticalNacaCode');
 if(!field)return;
 let note=$('criticalMachDataAngles');
 if(!note){
  note=document.createElement('p');
  note.id='criticalMachDataAngles';
  note.className='control-hint';
  field.closest('.input-group').append(note);
  field.setAttribute('aria-describedby',note.id);
 }
 const angles=publishedPressureAngles(pressureAirfoilCode(inputs.criticalNacaCode));
 note.textContent=angles.length?`Published data at 2D angles of ${angles.map(angle=>angle+'°').join(', ')}.`
  :'No published cases connected for this code. The panel method is used.';
}
function renderInputs(){
 cancelDecimalDraft();
 const fixedAIGasView=aiView.mode(id)!=='analytical';
 inputs=aiInputPolicy.sync(id,inputs,fixedAIGasView);
 inputs=aiGasPolicy.sync(id,inputs,fixedAIGasView);
 $('modelGuideLink').href=guideHref(id,inputs,aiView.mode(id));
 const nozzleViewControl=$('nozzleViewControl');
 nozzleViewControl.replaceChildren();
 const calculatorMode=inputs.calculatorMode??calculatorModes.isentropic;
 $('resultsTitle').textContent=id==='foundations'?
  (calculatorMode===calculatorModes.isentropic?'Isentropic Flow Calculator':calculatorMode):'Computed state';
 restoreChapterControls();const samplingOpen=$('samplingSettings')?.open??false;if(id==='wall'&&inputs.customInteraction===multiRampMode){
  inputs=inletDimensionsInMeters(inputs);
  if(inputs.inletTerminal==='None')inputs.inletTerminal='Compression only';
 }if(id==='tube'){inputs.tubeDomain=fixedAIGasView?initialTubeDomain:finiteTubeMode;inputs.pistonDomain=closedPistonMode;const ends=endSelection(inputs);inputs.tubeLeftBoundary=ends.left;inputs.tubeRightBoundary=ends.right;
 if(['closed-piston-demo','sinusoidal-ten-cycles'].includes(inputs.bookExample))inputs.bookExample='';
 if(canonicalExample(inputs.bookExample)==='7-12')inputs.bookExample=tubeExamples[0].value;
 const sinusoidal=inputs.unsteadyExperiment===sinusoidalExperiment;const single=inputs.unsteadyExperiment==='Single-stage piston';const piston=pistonTypes.includes(inputs.unsteadyExperiment);const valve=inputs.unsteadyExperiment===valveExperiment;const finite=!piston&&!valve&&inputs.tubeDomain===finiteTubeMode,closed=piston&&inputs.pistonDomain===closedPistonMode;$('labTitle').textContent=sinusoidal?'Sinusoidal piston':single?'Single-stage piston':closed?'Two-stage piston · closed tube':finite?'Finite shock tube':valve?valveExperiment:piston?'Two-stage piston':'Shock tube';$('model').textContent=closed?'One-dimensional Euler equations · moving gas boundary and fixed end wall':finite?'One-dimensional Euler equations · uniform initial chamber velocities · reflecting walls':valve?'One-dimensional Euler equations · moving piston and closed valve':piston?'Initially stationary gas · two sudden piston speed increases · constant heat capacities':labs.tube.model;$('limitations').textContent=closed?'Initially stationary ideal gas. The numerical solve stops at a gas gap of 10% of the initial tube length, or at the selected end time, whichever comes first.':finite?'Inviscid constant-area tube with constant heat capacities. Numerical fronts spread across several cells.':valve?'The upstream piston continues at the gas inlet speed. The solve stops at the selected end time or when 10% of the initial gas gap remains.':piston?'Requires 0 < first speed < second speed and a positive delay. Ends at shock catch-up; post-interaction waves and end-wall reflections are not solved.':labs.tube.limitations;}if(id==='airfoil')inputs=migrateAirfoilGeometry(inputs);if(id==='airfoil'&&inputs.airfoilShape==='Diamond'&&!diamondModes.includes(inputs.geometryInput)){try{Object.assign(inputs,diamondInputValues(airfoilGeometry(inputs)));inputs.geometryInput='Angle & length ratio';}catch{}}arrangePropertyPanels();if(id==='fanno'&&![fannoRayleighMode,heatedFrictionMode].includes(inputs.ductProblem))inputs=migrateFannoInputs(inputs);if(id==='rayleigh'&&inputs.rayleighInput==='Inlet Mach + outlet stagnation temperature'){const cp=inputs.gamma*inputs.R/(inputs.gamma-1),T0=inputs.temperatureInput==='Stagnation temperature'?inputs.inletT0:inputs.T1*(1+(inputs.gamma-1)*inputs.M1*inputs.M1/2);inputs.q=cp*(inputs.outletT0-T0)/1000;inputs.rayleighInput='Heat transfer + Inlet Mach';}if(id==='rayleigh'&&inputs.ductProblem==='Reservoir-fed duct'&&!['Sonic outlet','Specified back pressure','Heat + outlet Mach','Outlet Mach + outlet pressure','Upstream reference + sonic outlet'].includes(inputs.ductSolve))inputs.ductSolve='Sonic outlet';if(id==='rayleigh'&&inputs.ductProblem==='Upstream adjustment to sonic outlet'){inputs.ductProblem='Reservoir-fed duct';inputs.ductSolve='Upstream reference + sonic outlet';}if(id==='rayleigh'&&inputs.ductProblem==='Two-stage heating to sonic outlet'){Object.assign(inputs,{ductProblem:'Single duct',rayleighInput:'Heat transfer + Inlet Mach',velocityInput:'Flow speed',temperatureInput:'Static temperature'});}if(id==='rayleigh'&&inputs.rayleighInput==='Heat transfer')inputs.rayleighInput='Heat transfer + Inlet Mach';if(id==='rayleigh'&&(inputs.ductProblem??'Single duct')==='Single duct'&&inputs.rayleighInput==='Sonic outlet'){inputs.rayleighInput='Outlet Mach';inputs.targetMach=1;}if(id==='rayleigh'&&inputs.rayleighInput==='Outlet Mach + stagnation temperatures'){inputs.q=inputs.gamma*inputs.R/(inputs.gamma-1)*(inputs.outletT0-inputs.inletT0)/1000;inputs.rayleighInput='Heat transfer + Outlet Mach';}if(id==='collision')inputs.geometryMode='Custom geometry';if(id==='wall'){inputs.channelSolver=channelSolverName(inputs.channelSolver);if(inputs.wallShape!=='Custom wall')inputs.boundaryMode='Single wall';}$('cvPresets').hidden=true;$('balancePanel').hidden=id!=='balances';$('isentropicPanel').hidden=true;if(id==='nozzle'){const info=nozzleInfo(inputs);$('model').textContent=info.model;$('limitations').textContent=info.limitations;}if(id==='cone')$('limitations').textContent=inputs.bodyGeometry==='Wedge'&&inputs.nearbyWall&&inputs.nearbyWall!=='None'?'Two attached wedge shocks and one regular wall reflection. The view ends before a further shock/body encounter. Trailing-edge waves, Mach reflection and expansion-side configurations are excluded.':inputs.bodyGeometry==='Cone'?labs.cone.limitations:'Weak attached shocks and centred expansions on the two wedge faces. Detached fields are omitted. The cone, when selected for comparison, remains at zero incidence.';if(id==='wall')$('limitations').textContent=inputs.wallShape===ramjetMode?ramjetLimit:inputs.channelSolver==='Method of characteristics'&&inputs.boundaryMode==='Channel'?'Numerical characteristics; regular fitted shocks and smooth shock–fan interactions are supported. Shock/shock/contact topology, Mach reflection and subsonic continuation stop the field. Refine resolution to assess sensitivity.':labs.wall.limitations;
 if(['rayleigh','fanno','heat-friction'].includes(id)){
  const info=id==='heat-friction'?heatedFrictionInfo:inputs.ductProblem===fannoRayleighMode?fannoRayleighInfo:labs[id];
  for(const key of ['model','limitations'])$(key).textContent=info[key];
  $('labTabs').hidden=true;
  $('labTabs').innerHTML='';
 }
 if(id==='tube'&&hasOpenEnd(inputs)){$('limitations').textContent='A clipped before-interaction preview, not a physical open-end boundary condition. The original closed-end model is unchanged.';}
 const definedFields=inputDefinitions(id,inputs);
 const shockTube=id==='tube'&&definedFields.some(field=>field.key==='tubeSolutionMethod');
 let mixedGasTube=false;
 if(shockTube){
  try{
   const driver=tubeDriverGas(inputs);
   mixedGasTube=driver.gamma!==inputs.gamma||driver.R!==inputs.R;
  }catch{/* The solver reports invalid gas properties. */}
 }
 if(mixedGasTube){
  $('labTitle').textContent='Shock tube · two gases';
  $('model').textContent='Calorically perfect gases · one set of properties per chamber';
  $('limitations').textContent=hasOpenEnd(inputs)?'The analytical preview ends at the next wave encounter or arrival at a tube end.':'Closed ends reflect waves throughout the run. Each gas keeps its own constant heat capacities and the numerical contact separates the inviscid gases.';
 }
 if(shockTube)Object.assign(inputs,{
  inletPressureType:'Static pressure',driverPressureType:'Static pressure',
  temperatureInput:'Static temperature',driverTemperatureType:'Static temperature'
 });
 const pistonType=id==='tube'&&pistonTypes.includes(inputs.unsteadyExperiment);
 let fields=(id==='rayleigh'?rayleighFormFields(definedFields,inputs):id==='fanno'?fannoFormFields(definedFields,inputs):definedFields).filter(field=>id!=='tube'||!['tubeDomain','pistonDomain'].includes(field.key))
 .filter(field=>!shockTube||!['inletPressureType','driverPressureType','temperatureInput','driverTemperatureType'].includes(field.key))
 .filter(field=>!shockTube||!['p1','p4'].includes(field.key)||inputs.tubeInput==='Chamber pressures'||
  field.key==='p1'&&inputs.tubeInput===tubeShockSpeedMode)
 .map(field=>id==='tube'?tubeEndField(field,inputs):field)
 .map(field=>mixedGasTube&&hasOpenEnd(inputs)&&field.key==='finiteCells'?{...field,label:'Profile sampling points',help:'More sample points resolve the analytical profiles more sharply.'}:field)
 .map(field=>shockTube&&Object.hasOwn(tubeChamberLabels,field.key)?{...field,label:tubeChamberLabels[field.key]}:field)
 .flatMap(field=>id==='tube'&&field.key==='unsteadyExperiment'?[
  {...field,options:['Shock tube','Piston',valveExperiment],selection:pistonType?'Piston':inputs.unsteadyExperiment},
  ...(pistonType?[{key:'pistonType',label:'Piston type',options:pistonTypes,selection:inputs.unsteadyExperiment,
   optionLabels:{'Single-stage piston':'Single-stage','Two-stage piston':'Two-stage','Sinusoidal piston':'Sinusoidal'}}]:[])
 ]:[field])
 .map(field=>/ type$/i.test(field.label)?{...field,label:field.label.replace(/ type$/i,'')}:field)
 .filter(f=>!fixedAIGasView||!aiGasKeys.includes(f.key))
 .filter(f=>f.key!=='gamma'||inputs.fluid==='Custom gas')
 .filter(f=>f.key!=='plotProperty'&&!(id==='fanno'&&f.key==='fannoUnknown'&&inputs.fannoCondition===fannoConditions[0])&&!(id==='collision'&&f.key==='interactionType')&&(!['gamma','R'].includes(f.key)||!f.readOnly));
 if(fixedAIGasView)fields=restrictAIInputFields(id,fields).filter(f=>!(f.key==='ductProblem'&&f.options?.length===1&&f.options[0]==='Single duct'));
 if(shockTube)fields.sort((a,b)=>tubeInputOrder.indexOf(a.key)-tubeInputOrder.indexOf(b.key));
 if(id==='collision')fields.sort((a,b)=>Number(b.key==='interactionType')-Number(a.key==='interactionType'));
 const geometryPanel=$('wallSetupPanel');
 const sameGeometryLab=geometryPanel.dataset.compactGeometry===id;
 const inletLayout=id==='wall'&&inputs.customInteraction===multiRampMode?`${inputs.inletTerminal}:${inputs.inletGeometryMode}`:'';
 const geometryDetails={
  editorsOpen:inletLayout&&geometryPanel.dataset.inletLayout!==inletLayout
   ?inputs.inletTerminal!=='Compression only':sameGeometryLab&&!!$('wallEditors')?.open,
  settingsOpen:sameGeometryLab&&!!$('wallSolverSettings')?.open,
 };
 geometryPanel.dataset.inletLayout=inletLayout;
 geometryPanel.replaceChildren();
 $('inputs').innerHTML=waveGeometrySelector()+fields.map(x=>`${x.section?`<h3 class="input-section">${x.section}</h3>`:''}<div class="input-group"${x.stationInput?' data-station-input':''}${x.key==='nozzleBackPressureBranch'||x.sonicOutletOnly&&inputs.targetMach!==1||x.key==='sonicBranch'&&inputs.MIn!==1?' hidden':''}><div class="input-top"><label for="value-${x.key}">${propertyLabelHTML(x.label,x.unit)}</label><span class="unit">${valueUnitHTML(x.unit)}</span></div>${id==='rayleigh'&&x.modeField?rayleighModeSelect(x):x.type==='wall-segments'?wallSegmentEditor(x):x.type==='segments'?segmentEditor(x):x.type==='textarea'?`<textarea id="value-${x.key}" name="${x.key}" rows="4" spellcheck="false">${String(inputs[x.key]??'').replaceAll('&','&amp;').replaceAll('<','&lt;')}</textarea>`:x.type==='text'?`<div class="number-wrap"><input id="value-${x.key}" name="${x.key}" type="text" inputmode="numeric" maxlength="12" autocomplete="off" spellcheck="false" required></div>`:x.options?`<select id="value-${x.key}" name="${x.key}">${x.options.map(v=>`<option value="${v}" ${(x.selection??inputs[x.key])===v?'selected':''}>${coefficientText(x.optionLabels?.[v]??v)}</option>`).join('')}</select>`:`<div class="number-wrap"><input id="value-${x.key}" name="${x.key}" type="number" value="${x.readOnly?formatInput(fieldNumber(inputs[x.key],x)):fieldNumber(inputs[x.key],x)}" min="${fieldLimit(x.min,x)}" max="${fieldLimit(x.max,x)}" step="any" inputmode="decimal" ${x.readOnly?'readonly':''} aria-label="${labelWithRatio(x.label,x.unit)} ${valueUnit(x.unit)}" required></div>`}</div>`).join('');
 if(fixedAIGasView)renderFixedAIChoices($('inputs'));
 if(id==='nozzle'&&inputs.nozzlePressureTarget===nozzlePressureTargets.exitShock){
  const backPressure=$('value-nozzleExitPressure');
  if(backPressure){
   const hint=document.createElement('p');
   hint.id='nozzleExitShockPressureHint';
   hint.className='control-hint';
   hint.textContent='Use the pressure immediately downstream of the exit shock.';
   backPressure.closest('.input-group').append(hint);
   backPressure.setAttribute('aria-describedby',hint.id);
  }
 }
 const nozzleViewGroup=$('inputs').querySelector('#value-nozzleView')?.closest('.input-group');
 nozzleViewControl.hidden=!nozzleViewGroup;
 if(nozzleViewGroup)nozzleViewControl.append(nozzleViewGroup);
 compactTypedInputs(fields);showCriticalMachDataAngles();
if(id==='tube'){
 // An explanation is a conditional hover hint, not an extra toolbar row.
 if(!fixedAIGasView)for(const key of tubeEndKeys){
  const control=$('value-'+key),hint=tubeEndTooltip(control?.value);
  if(!control||!hint)continue;
  control.title=hint;
  control.setAttribute('aria-description',hint);
  control.closest('.input-group').title=hint;
 }
 const gridField=fields.find(field=>field.key==='finiteCells');
 if(gridField){
  const control=$('value-finiteCells'),hint=document.createElement('p');
  hint.id='hint-finiteCells';hint.className='control-hint';hint.textContent=gridField.help;
  control.closest('.input-group').append(hint);
  control.setAttribute('aria-describedby',hint.id);
 }
 const samplingGroups=['finiteEndTime','finiteCells'].map(key=>$('value-'+key)?.closest('.input-group')).filter(Boolean);
 if(samplingGroups.length){
  const panel=document.createElement('details');
  panel.id='samplingSettings';panel.className='sampling-settings';panel.open=samplingOpen;
  const summary=document.createElement('summary');summary.textContent='Simulation time and resolution';
  panel.append(summary,...samplingGroups);
  $('inputs').append(panel);
 }
}
arrangeGeometryInputs(fields,geometryDetails);
arrangeCompactGeometry(id,geometryPanel);
if(id==='rayleigh'){const heatInput=$('value-q');if(heatInput)heatInput.closest('.input-group').title='Positive q means heat is added to the flow. Negative q means heat is removed. The limits depend on the known inputs.';const notes={supplyReferenceMach:'Mach number at the moving upstream reference. Entry preserves stagnation pressure and temperature.',reservoirT0:'The selected pressure and temperature types apply at the same upstream station.'};for(const [key,note] of Object.entries(notes)){const control=$('value-'+key);if(control){const hint=document.createElement('p');hint.className='control-hint';hint.textContent=note;control.closest('.input-group').append(hint);}}}$('inputs').onsubmit=e=>e.preventDefault();renderExamples();bindWaveGeometrySelector();for(let x of fields){if(x.type==='wall-segments'){bindWallSegments(x);continue;}if(x.type==='segments'){bindSegmentEditor(x);continue;}const n=$('value-'+x.key);
 if(n?.classList.contains('fixed-ai-value'))continue;
 if(x.type==='text')n.value=inputs[x.key];
 if(x.modeField){
 n.onchange=()=>{
  const mode=x.modes[n.value];
  if(mode===inputs[x.modeField])return;
  if(id==='fanno'){changeFannoMode(x.modeField,mode,x.key);return;}
  request++;
  inputs=defaults('rayleigh',{ductProblem:inputs.ductProblem,[x.modeField]:mode});
  renderInputs();
  $('value-'+x.key)?.focus({preventScroll:true});
  schedule();
 };
 continue;
}
if(id==='fanno'&&x.key==='backRatio'&&inputs.ductProblem===fannoSystemMode){
 bindBackPressureNumber(n);
 continue;
}
if(id==='fanno'&&x.key==='targetMach'){
 bindDecimalEdit(n,commitFannoOutletMach);
 continue;
}
const numeric=n.type==='number';
const applyInput=value=>{
if(id==='wall'&&x.key==='inletTerminal'&&n.value===spikeInletMode){
 request++;
 inputs=defaults('wall',{...inputs,inletTerminal:spikeInletMode});
 renderInputs();$('value-inletTerminal')?.focus({preventScroll:true});schedule();return;
}
if(id==='wall'&&x.key==='channelHeightInput'){
 if(n.value===wallCornerReflectionMode)inputs=defaults('wall',wallCornerReflectionPreset);
 else{
  if(current?.result.channelHeightDesign)inputs.channelHeight=current.result.channelHeightDesign.height;
  if(inputs.bookExample===wallCornerReflectionExample)inputs.bookExample='';
  inputs.channelHeightInput=n.value;
 }
 request++;
 renderInputs();
 $('value-channelHeightInput')?.focus({preventScroll:true});
 schedule();
 return;
}
if(id==='wall'&&x.key==='channelSolver'&&n.value==='Method of characteristics'&&current?.result.channelHeightDesign){
 inputs.channelHeight=current.result.channelHeightDesign.height;
}
if(id==='normal'&&x.key==='velocityInput'){
 inputs=changeNormalVelocityInput(inputs,n.value);
 request++;
 renderInputs();
 $('value-velocityInput')?.focus({preventScroll:true});
 schedule();
 return;
}
if(id==='cone'&&x.key==='wedgeKnownInput'){
 inputs=changeWedgeInput(inputs,n.value);
 request++;
 renderInputs();
 $('value-wedgeKnownInput')?.focus({preventScroll:true});
 schedule();
 return;
}
if(id==='cone'&&x.key==='wedgeBaseModel'){
 inputs.wedgeBaseModel=n.value;
 if(n.value===wedgeBaseModels.expansion)inputs.wedgeAlpha=0;
 request++;
 renderInputs();
 $('value-wedgeBaseModel')?.focus({preventScroll:true});
 schedule();
 return;
}
if(id==='cone'&&x.key==='bodyGeometry'&&n.value==='Wedge'){
 inputs=defaults(id,{bodyGeometry:n.value});
 request++;
 renderInputs();
 $('value-bodyGeometry')?.focus({preventScroll:true});
 schedule();
 return;
}
if(id==='foundations'&&x.key==='calculatorMode'){
 inputs={...changeCalculatorKnownInput(inputs,'mach'),calculatorMode:n.value};
 const {min,max}=calculatorMachRange(n.value);
 if(!Number.isFinite(inputs.M)||inputs.M<min||inputs.M>max)inputs.M=2;
 clearTimeout(timer);
 renderInputs();
 $('value-calculatorMode')?.focus({preventScroll:true});
 solve();
 return;
}
if(id==='foundations'&&['calculatorKnownInput','calculatorObliqueGiven','calculatorConeGiven'].includes(x.key)){
 if(x.key==='calculatorKnownInput')inputs=changeCalculatorKnownInput(inputs,n.value);
 else if(x.key==='calculatorObliqueGiven')inputs=changeCalculatorObliqueGiven(inputs,n.value);
 else inputs[x.key]=n.value;
 clearTimeout(timer);
 renderInputs();
 $('value-'+x.key)?.focus({preventScroll:true});
 solve();
 return;
}
if(id==='tube'&&['unsteadyExperiment','pistonType'].includes(x.key)){
 openTubeExperiment(n.value==='Piston'?pistonTypes[0]:n.value);
 $('value-'+x.key)?.focus({preventScroll:true});
 return;
}
if(id==='fanno'&&['ductProblem','fannoUnknown'].includes(x.key)){
 changeFannoMode(x.key,n.value,x.key);return;
}
if(id==='nozzle-design'&&['nozzleMocStart','nozzleMocTarget'].includes(x.key)){
 request++;
 let mach;
 try{mach=resolveNozzleMocExitMach(inputs);}catch{ /* Leave the other targets available if the current input is invalid. */ }
 inputs[x.key]=n.value;
 if(x.key==='nozzleMocStart'){
  inputs.bookExample='';
  const exitMach=mach??inputs.mocExitMach;
  if(n.value===nozzleMocStarts.supersonic&&!(inputs.mocInletMach>1&&inputs.mocInletMach<exitMach)){
   inputs.mocInletMach=1+(exitMach-1)/2;
  }
 }
 if(mach!==undefined)Object.assign(inputs,nozzleMocTargetValues(inputs,mach));
 renderInputs();$('value-'+x.key)?.focus({preventScroll:true});schedule();return;
}
if(id==='nozzle'&&x.key==='nozzleBackPressureInput'){
 stopSweep();request++;
 if(current?.id==='nozzle'&&!solvePending){
  const result=current.result;
  inputs.backRatio=result.backRatio??result.onset;
  inputs.nozzleAbsoluteBackPressure=result.p0*inputs.backRatio/1000;
  inputs.nozzleBackPressureBranch=result.choked?nozzleBackPressureBranches.choked:nozzleBackPressureBranches.unchoked;
 }
 inputs.nozzleBackPressureInput=n.value;
 renderInputs();$('value-'+x.key)?.focus({preventScroll:true});schedule();return;
}
if(id==='nozzle'&&x.key==='nozzleFlowRegime'){
 stopSweep();request++;
 if(n.value===nozzleFlowRegimes.knownShock){
  const result=current?.id==='nozzle'?current.result:null;
  inputs.nozzleShockAreaRatio=result?.exitAreaRatio===inputs.areaRatio&&result.AsAt!==null?
   result.AsAt:(1+inputs.areaRatio)/2;
 }
 inputs.nozzleFlowRegime=n.value;
 renderInputs();$('value-'+x.key)?.focus({preventScroll:true});schedule();return;
}
if(id==='nozzle'&&x.key==='nozzlePressureTarget'){
 stopSweep();request++;
 if(n.value===nozzlePressureTargets.massFlow){
  inputs.nozzleAbsoluteBackPressure=inputs.nozzleExitPressure;
  if(current?.id==='nozzle'&&!solvePending&&current.inputs.nozzlePressureTarget===inputs.nozzlePressureTarget){
   const result=current.result;
   if(result.massFlow>0)inputs.nozzleTargetMassFlow=result.massFlow;
   inputs.T0=result.T0;
  }
  inputs.nozzleTemperatureType='Stagnation temperature';
 }else if(inputs.nozzlePressureTarget===nozzlePressureTargets.massFlow){
  inputs.nozzleExitPressure=inputs.nozzleAbsoluteBackPressure;
 }
 inputs.nozzlePressureTarget=n.value;
 inputs.bookExample='';
 renderInputs();$('value-'+x.key)?.focus({preventScroll:true});schedule();return;
}
if(id==='nozzle'&&['nozzleDesignTarget','nozzleSizingInput'].includes(x.key)){
 stopSweep();request++;
 if(x.key==='nozzleDesignTarget'){
  if(n.value===nozzleDesignTargets[2]){
   const previousView=inputs.nozzleView;
   selectNozzleInputs({nozzleType:inputs.nozzleType,nozzleSolve:inputs.nozzleSolve,nozzleDesignTarget:n.value});
   inputs.nozzleView=previousView;
   renderInputs();$('value-'+x.key)?.focus({preventScroll:true});schedule();return;
  }
  try{
   const design=resolveNozzleCase(inputs);
   inputs.nozzleDesignMach=design.nozzleDesignMach;
   inputs.nozzleDesignAreaRatio=design.areaRatio;
  }catch{ /* Keep the last entry for each design target. */ }
 }else if(current?.id==='nozzle'&&!solvePending){
  const result=current.result;
  inputs.minAreaCm2=result.minArea*1e4;
  if(n.value===nozzleSizingInputs[1]&&result.massFlow>0){
   inputs.nozzleTargetMassFlow=result.massFlow;
   inputs.p0=result.p0/1000;
   inputs.T0=result.T0;
  }
 }
 if(x.key==='nozzleSizingInput'&&n.value===nozzleSizingInputs[1]){
  inputs.nozzlePressureType='Stagnation pressure';
  inputs.nozzleTemperatureType='Stagnation temperature';
 }
 inputs[x.key]=n.value;inputs.bookExample='';
 renderInputs();$('value-'+x.key)?.focus({preventScroll:true});schedule();return;
}
if(id==='nozzle'&&['nozzleType','nozzleSolve','outletCondition'].includes(x.key)){
 const previousNozzleView=inputs.nozzleView;
 stopSweep();request++;
 selectNozzleInputs({nozzleType:inputs.nozzleType,nozzleSolve:inputs.nozzleSolve,sonicBranch:inputs.sonicBranch,[x.key]:n.value});
 inputs.nozzleView=previousNozzleView;
 renderInputs();$('value-'+x.key)?.focus({preventScroll:true});schedule();return;
}
if(x.key==='frictionInput'&&inputs.ductProblem===fannoSystemMode){
 stopSweep();sweepPositioned=false;sweepFinished=false;request++;
 try{inputs=changeFannoSystemFrictionInput(inputs,n.value);}
 catch{inputs.frictionInput=n.value;}
 renderInputs();$('value-frictionInput')?.focus({preventScroll:true});schedule();return;
}
if(['heatedDuctModel','heatedWallInput','heatedFluxInput','heatedFrictionInput'].includes(x.key)){
 request++;
 inputs=changeHeatedDuctInput(inputs,x.key,n.value);
 renderInputs();$('value-'+x.key)?.focus({preventScroll:true});schedule();return;
}
if(['fannoStageData','rayleighStageData'].includes(x.key)){
 request++;
 inputs=changeDuctStageData(inputs,x.key,n.value,current?.id===id&&current.result.fannoRayleigh?current.result:null);
 renderInputs();$('value-'+x.key)?.focus({preventScroll:true});schedule();return;
}
if(['ductStageOrder','fannoRayleighOutlet','rayleighCoolingBranch','rayleighStaticTemperatureRoot'].includes(x.key)){
 request++;
 inputs=x.key==='ductStageOrder' ? changeDuctStageOrder(inputs,n.value) : {...inputs,[x.key]:n.value,bookExample:''};
 renderInputs();$('value-'+x.key)?.focus({preventScroll:true});schedule();return;
}
if([fannoRayleighMode,heatedFrictionMode].includes(inputs.ductProblem)&&x.key==='frictionConvention'){
 const scale=n.value===inputs.frictionConvention?1:n.value==='Darcy'?4:.25;
 inputs={...inputs,frictionConvention:n.value,frictionFactor:inputs.frictionFactor*scale,bookExample:''};
 renderInputs();$('value-frictionConvention')?.focus({preventScroll:true});schedule();return;
}
if(id==='rayleigh'&&x.key==='ductProblem'){
 stopSweep();request++;
 inputs=defaults('rayleigh',{ductProblem:n.value});
 renderInputs();$('value-ductProblem')?.focus({preventScroll:true});schedule();return;
}if(id==='airfoil'&&['airfoilShape','geometryInput','plateDefinition','plateLengthMode'].includes(x.key)){changeAirfoilGeometry(x.key,n.value);return;}stopSweep();sweepFinished=false;sweepPositioned=x.key==='backRatio';request++;if(id==='rayleigh'&&x.key==='referenceTemperatureType'){const factor=1+(inputs.gamma-1)*inputs.M1*inputs.M1/2;if(n.value==='Static temperature')inputs.T1=inputs.inletT0/factor;else inputs.inletT0=inputs.T1*factor;}const previousFirst=inputs.thetaUpper;inputs[x.key]=numeric?unitView.inputValue(value,x):n.value;if(id==='collision'&&inputs.interactionType==='Same-direction shocks'&&x.key==='thetaUpper')inputs.thetaLower+=previousFirst-inputs.thetaUpper;if(id==='foundations')syncCalculatorMachBranch();if(id==='tube'&&['tubeInput','tubeSolutionMethod','driverGas',...tubeEndKeys].includes(x.key)){
 if(x.key==='tubeSolutionMethod')plotSelection.tube=n.value==='Nonlinear'?undefined:'tube-method-waves';
 stopAnimation();renderInputs();$('value-'+x.key)?.focus();
}if(id==='critical-mach'&&x.key==='criticalPressureSource')renderInputs();if(id==='critical-mach'&&x.key==='criticalNacaCode')showCriticalMachDataAngles();if(x.key==='fluid'){inputs=selectGas(inputs,n.value);renderInputs();$('value-fluid').focus();}if(id==='nozzle'&&x.key==='nozzleView'){renderInputs();$('value-'+x.key)?.focus();}if(['temperatureInput','inletPressureType','nozzlePressureType','nozzleTemperatureType','driverPressureType','driverTemperatureType','supplyTemperatureType','reservoirPressureType','inverseTemperatureType','outletTemperatureType','outletPressureType'].includes(x.key))renderInputs();if(['rayleigh','fanno'].includes(id)&&['rayleighInput','fannoInput','ductProblem','ductSolve','shockCase','fannoSystemSolve','fannoCondition','fannoUnknown','systemInletType','referenceTemperatureType','referencePressureType','reservoirPressureType','inletPressureType','velocityInput','temperatureInput','frictionInput','ductSection','frictionConvention'].includes(x.key)){renderInputs();}if(id==='cone'&&['bodyGeometry','nearbyWall'].includes(x.key)){renderInputs();$('value-bodyGeometry')?.focus();}if(id==='wall'&&['inletTerminal','inletFlowSide','inletLowerDefinition','inletGeometryMode'].includes(x.key)){renderInputs();}if(id==='wall'&&['channelSolver','branch','expansionCornerInput','compressionCornerInput'].includes(x.key)){renderInputs();$('value-'+x.key)?.focus();}if(id==='wall'&&x.key==='boundaryMode'){if(inputs.boundaryMode==='Channel')inputs.wallShape='Custom wall';renderInputs();}if(id==='wall'&&x.key==='wallSide'){renderInputs();}if(id==='balances'&&x.key==='balanceMode'||id==='collision'&&['interactionType','geometryMode'].includes(x.key)||id==='airfoil'&&['airfoilShape','airfoilMethod'].includes(x.key))renderInputs();syncExpansionTurnLimit();syncRayleighHeat();schedule(numeric);};
if(numeric&&!n.readOnly){
 bindDecimalEdit(n,value=>{
  applyInput(value);
  if(id==='nozzle'&&x.key==='areaRatio'){
   const shockSection=$('value-nozzleShockAreaRatio');
   if(shockSection)shockSection.max=value;
  }
  if(id==='nozzle'&&x.key==='MIn'){
   const sonicBranch=$('value-sonicBranch');
   if(sonicBranch)sonicBranch.closest('.input-group').hidden=inputs.MIn!==1;
  }
  if(id==='collision'&&x.key==='thetaUpper'&&inputs.interactionType==='Same-direction shocks'||
   inputs.ductProblem===fannoRayleighMode&&['M1','gamma','ductLength','hydraulicDiameter','frictionFactor','fannoStageValue'].includes(x.key)&&
   stagedRayleighCoolingChoice(inputs)!==Boolean($('value-rayleighCoolingBranch')))renderInputsKeepingDecimal(n);
 });
}else if(!numeric)n.oninput=applyInput;
}syncCalculatorMachBranch();syncNozzleBackPressureBranch();syncSweep();syncRayleighHeat();refreshChapterLayout();}
function renderInputsKeepingDecimal(control){
 const {id,value,selectionStart,selectionEnd,selectionDirection}=control;
 const editorId=control.closest('.segment-editor')?.id;
 const {index,property}=control.dataset;
 const focused=document.activeElement===control;
 renderInputs();
 const replacement=id?$(id):$(editorId)?.querySelector(`input[data-index="${index}"][data-property="${property}"]`);
 if(!focused||!replacement||replacement.readOnly)return;
 replacement.dataset.decimalDraft='true';
 replacement.value=value;
 replacement.focus({preventScroll:true});
 replacement.setSelectionRange(selectionStart,selectionEnd,selectionDirection);
}
function schedule(stream=false){clearTimeout(timer);timer=setTimeout(()=>solve({stream}),id==='cone'?240:70);}
function pendingAirfoilScene(){
 if(id!=='airfoil')return '<div class="error-display" style="color:#7f927d">Solving the physical model…</div>';
 try{return sceneSVG({kind:'airfoil',geometry:airfoilGeometry(inputs),models:[],alpha:(inputs.alpha??0)*Math.PI/180},inputs).svg;}
 catch{return '<div class="error-display">Check airfoil geometry.</div>';}
}
function setCurrentResultActions(data){
 const available=!!data&&!incompleteDecimalControl,hasScene=available&&!!data.scene;
 $('exportJson').closest('details').hidden=!available;
 $('exportSvg').closest('details').hidden=!hasScene;
 for(const key of ['exportJson','exportCsv'])$(key).disabled=!available;
 for(const key of ['exportSvg','exportPng'])$(key).disabled=!hasScene;
 $('pin').hidden=!available;
 $('pin').disabled=!available||!!data?.result.endPreview;
}
function syncNozzleBackPressureBranch(){
 if(id!=='nozzle')return;
 const branch=$('value-nozzleBackPressureBranch');
 if(!branch)return;
 branch.closest('.input-group').hidden=!current?.inputs?.nozzleBackPressureAmbiguous;
 branch.value=inputs.nozzleBackPressureBranch;
}
function syncCalculatorMachBranch(){
 const branch=$('value-calculatorMachBranch');
 if(branch)branch.closest('.input-group').hidden=!calculatorHasMachChoice(inputs);
}
function clearCurrentResult(){
 clearTouchProbe();
 independentAICase=null;current=null;aiView.render();
 displayedChart=null;
 for(const key of ['fieldProbe','chartProbe','chartActions','surfacePlotToggle','tubePlotResults',
  'ductImageNote','waveKey','flowRelationsPanel','regionTablePanel','trackingEventPanel','calculatorTablePanel',
  'gasResultSummary','comparison','isentropicPanel','fieldControls','airfoilPanel','airfoilWavePanel',
  'balancePanel','shockResults'])$(key).hidden=true;
 for(const key of ['results','chart','legend','plotNote'])$(key).replaceChildren();
 $('chartTitle').textContent='Property map';
 const scene=$('scene');
 scene.onpointermove=scene.onpointerdown=scene.onpointerleave=scene.onpointercancel=null;
 delete scene.dataset.kind;
 setCurrentResultActions(null);
}
function clearSolveRangeHint(){
 const input=document.querySelector('[aria-errormessage="solveRangeHint"]');
 input?.removeAttribute('aria-invalid');
 input?.removeAttribute('aria-errormessage');
 $('solveRangeHint')?.remove();
}
function showSolveRangeHint(){
 const absolute=id==='nozzle'&&nozzleUsesAbsoluteBackPressure(inputs);
 const key=id==='rayleigh'?'q':id==='nozzle'?(absolute?'nozzleAbsoluteBackPressure':'backRatio'):null;
 if(!key)return;
 const input=$('value-'+key);
 if(!input)return;
 const value=parseDecimalInput(input.dataset.decimalDraft?input.value:input.dataset.decimalValue??input.value);
 if(!Number.isFinite(value))return;
 let message;
 if(key==='q'){
  if(value>=Number(input.min)&&value<=Number(input.max))return;
  message=`Allowed heat transfer is approximately ${fmt(Number(input.min),6)} to ${fmt(Number(input.max),6)} ${unitView.label('kJ/kg')}.`;
 }else if(inputs.nozzleType==='Converging'&&value===0){
  const minimum=fmt(Number(input.min),6);
  const unit=absolute?` ${unitView.label('kPa')}`:'';
  message=`Enter ${minimum}${unit} to model near-vacuum back pressure.`;
 }else{
  if(absolute||value>0&&value<=1)return;
  message='Enter a pressure ratio greater than 0 and at most 1.';
 }
 const hint=document.createElement('p');
 hint.id='solveRangeHint';
 hint.className='control-hint';
 hint.textContent=message;
 input.closest('.input-group').append(hint);
 input.setAttribute('aria-invalid','true');
 input.setAttribute('aria-errormessage',hint.id);
}
function showSolveFailure(status,message){
 solvePending=false;
 clearCurrentResult();
 stopAnimation();
 stopSweep();
 syncSweep();
 $('animate').hidden=true;
 $('sweepState').textContent='No accepted state for these inputs.';
 $('results').closest('.results').hidden=false;
 $('status').textContent=status;
 $('status').className='status error';
 $('notice').hidden=false;
 setCoefficientText($('notice'),message);
 $('scene').innerHTML='<div class="error-display">No field is displayed for these inputs.<br>The selected physical model has no accepted solution.</div>';
 $('fieldLabel').textContent='No accepted flow field';
 $('sceneMeta').textContent='';
 $('flowChartPanel').hidden=true;
 syncNozzleBackPressureBranch();
 if(status==='Check inputs')showSolveRangeHint();
 cfdView.update();
}
function solve({stream=false}={}){
 if(incompleteDecimalControl){deferredDraftSolve=true;return;}
 inputs=aiInputPolicy.sync(id,inputs,aiView.mode(id)!=='analytical');
 inputs=aiGasPolicy.sync(id,inputs,aiView.mode(id)!=='analytical');
 if(id==='fanno'&&inputs.ductProblem===fannoSystemMode&&inputs.fannoCondition===fannoConditions[0]&&Number.isFinite(inputs.backRatio)){
  inputs.backRatio=Math.max(0,Math.min(1,inputs.backRatio));
  syncDecimalValue($('value-backRatio'),inputs.backRatio);
 }
 updateExampleSelection?.();
 // Keep the accepted view mounted while a pressure-sweep frame is calculated.
 // Hiding tables/notes here collapses the page and triggers browser scroll anchoring.
 const keepView=stream&&current?.id===id;
 clearSolveRangeHint();
 $('fieldProbe').hidden=true;$('chartProbe').hidden=true;request++;solvePending=true;
 if(!keepView){
  clearCurrentResult();
  $('status').textContent='Solving…';$('status').className='status';
  $('results').innerHTML='<div class="result-row"><span class="result-label">Computing a new state…</span></div>';
  $('notice').hidden=true;$('scene').innerHTML=pendingAirfoilScene();
 }
 stopAnimation();
 // Every standalone neural lab bypasses the analytical calculation worker.
 if(aiView.mode(id)==='neural'&&aiLabs.includes(id)){
  solvePending=false;
  acceptedAIInputs={...inputs};
  independentAICase={id,inputs:acceptedAIInputs,gas:{gamma:1.4,R:287,cp:1004.5},result:{},neuralOnly:true};
  aiView.render();
  syncSweep();continueSweep();
  return;
 }
 independentAICase=null;
 worker.postMessage({request,id,inputs});
}

worker.onmessage=({data})=>{
 if(data.coneSweep){receiveConeSweep(data);return;}
 if(data.request!==request)return;
 solvePending=false;
 if(incompleteDecimalControl){deferredDraftSolve=true;return;}
 if(!data.ok){
  const status=data.code==='boundary-preview-limit'?'Preview unavailable':data.code==='detached'?'Detached':'Check inputs';
  showSolveFailure(status,data.error);
  if(id==='collision'&&data.code==='geometry-limit'){
   const link=document.createElement('button');
   link.type='button';link.className='text-btn';link.textContent='Open Custom wall / Channel';
   link.style.display='block';link.style.marginTop='12px';
   link.onclick=()=>{pendingCustomChannel=true;location.hash='wall';};
   $('notice').appendChild(link);
  }
  return;
 }
 current=data.data;
 acceptedAIInputs={...inputs};
 if(current.id==='cone'&&inputs.bodyGeometry==='Wedge'&&
    [wedgeKnownInputs.angle,wedgeKnownInputs.pressure].includes(inputs.wedgeKnownInput))inputs.M=current.result.wedge.M;
 if(current.id==='nozzle'&&nozzleUsesAbsoluteBackPressure(inputs)){
  inputs.backRatio=current.result.backRatio;
  if(aiView.mode(id)==='analytical'&&current.inputs.nozzleBackPressureBranch)inputs.nozzleBackPressureBranch=current.inputs.nozzleBackPressureBranch;
 }
 syncNozzleBackPressureBranch();
 const bookResult=chapter6BookResult(current);
 if(bookResult){
  current.chapter6Book=bookResult;
  current.rows.push(...(bookResult.rows??[]));
 }
 if(id==='fanno'&&inputs.fannoInterfaceVersion===2&&current.result.fullSystem){
  if(current.result.ductLengths?.[0]?.value>0)inputs.ductLength=current.result.geometry.ductLength;
  if(inputs.fannoCondition===fannoConditions[5]||inputs.fannoSystemSolve===fannoSolves[2]){
   inputs.lambda=current.result.lambda;
   inputs.frictionInput='Dimensionless';
  }
  if(inputs.fannoSystemSolve===fannoSolves[1])inputs.reservoirP0=current.result.supplyPressure/1000;
 }
 if(!openedSharedCase){
  const original=aiInputPolicy.forStorage(id,aiGasPolicy.forStorage(id,inputs));
  const saved=id==='tube'?{unsteadyExperiment:original.unsteadyExperiment}:original;
  try{localStorage.setItem('gdvl-inputs-'+id+(id==='balances'?'-cv2':''),JSON.stringify(saved));}catch{}
 }
 renderResult();
 syncSweep();
 continueSweep();
 cfdView.update();
};
worker.onerror=()=>showSolveFailure('Worker error','The calculation worker could not start. Serve this folder over HTTP(S) with module support.');
function shockDetailTable(group,{ratiosOnly,statesOnly}){
 const headings=ratiosOnly?['Property','After / before']:['Parameter','Before','After',...(statesOnly?[]:['After / before'])];
 const {upstreamRegion='up',downstreamRegion='down'}=group;
 const rows=group.rows.map(r=>{
  if(!ratiosOnly)return `<tr><th scope="row">${propertyLabelHTML(r.label,r.unit)}</th><td>${measure(r.before,r.unit)}</td><td>${measure(r.after,r.unit)}</td>${statesOnly?'':`<td>${fmt(r.ratio)}</td>`}</tr>`;
  const split=r.label.lastIndexOf(' '),name=r.label.slice(0,split),symbol=r.label.slice(split+1);
  const at=side=>symbol.endsWith('₀')?`${symbol.slice(0,-1)}<sub>0,${side}</sub>`:`${symbol}<sub>${side}</sub>`;
  return `<tr><th scope="row">${propertyLabelHTML(name)} <span class="shock-ratio-symbol">(${at(downstreamRegion)}/${at(upstreamRegion)})</span></th><td>${fmt(r.ratio)}</td></tr>`;
 });
 return `<div class="shock-table-wrap"><table${ratiosOnly?' class="shock-ratio-table"':statesOnly?' class="shock-values-table"':''}><thead><tr>${headings.map(label=>`<th scope="col">${label}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

function renderShockDetails(groups=[],{ratiosOnly=false,statesOnly=false}={}){
 const box=$('shockResults');
 if(!groups.length){box.hidden=true;box.innerHTML='';return;}
 const compact=id==='collision';
 const heading=compact?'WAVE ANGLES & ENTROPY':ratiosOnly?'SHOCK RATIOS':'SHOCK STATES · ONE-SIDED VALUES';
 box.hidden=false;
 box.innerHTML=`<h3>${heading}</h3>${groups.map(g=>`<section class="shock-state"><h4>${g.title}</h4>
  ${compact?'':`<p>${g.location}</p>${shockDetailTable(g,{ratiosOnly,statesOnly})}`}
  <dl>${g.extra.map(e=>`<div><dt>${propertyLabelHTML(e.label,e.unit)}</dt><dd>${measure(e.value,e.unit)}</dd></div>`).join('')}</dl></section>`).join('')}`;
 addDataExport(box,'shocks',()=>({
  shocks:groups.flatMap(g=>[
   ...(compact?[]:g.rows.map(r=>({shock:g.title,property:r.label,before:r.before,after:r.after,ratio:r.ratio,unit:r.unit}))),
   ...g.extra.map(r=>({shock:g.title,property:r.label,value:r.value,unit:r.unit}))
  ])
 }));
}

function renderTrackedShockDetails(result){
 const groups=trackingShockDetails(result,{all:true}),box=$('shockResults');
 if(!groups.length){renderShockDetails([]);return;}
 box.hidden=false;
 box.innerHTML=`<h3>Shock angles and ratios</h3>${groups.map(g=>{
  const ratios=g.rows.map(r=>({label:r.label.replace(/ \S+$/,' ratio'),value:r.ratio,unit:''}));
  const open=groups.length<=2||g.eventIndex===result.selectedTrackingEvent;
  return `<details class="shock-state tracked-shock-state" ${open?'open':''}><summary>${g.title}</summary>
   <p>${g.location}</p><dl>${(g.stopsTracking?g.extra:[...g.extra,...ratios]).map(({label,value,unit})=>
    `<div><dt>${propertyLabelHTML(label,unit)}</dt><dd>${measure(value,unit,6)}</dd></div>`).join('')}</dl>
   ${g.stopsTracking?shockDetailTable(g,{ratiosOnly:true}):''}</details>`;
 }).join('')}`;
}

function renderIsentropicRelations(d){
 const panel=$('isentropicPanel'),tablePanel=$('calculatorTablePanel');
 panel.hidden=tablePanel.hidden=d.id!=='foundations';if(panel.hidden)return;
 const {calculatorSections,calculatorComparisons,calculatorStateLabel}=d.result;
 const mode=d.inputs.calculatorMode??calculatorModes.isentropic;
 const isentropic=mode===calculatorModes.isentropic;
 const sections=calculatorSections.map(({title,rows})=>`<section aria-label="${title}"><h3 class="isentropic-group-title">${title}</h3><dl class="isentropic-grid">${rows.map(r=>`<div><dt>${propertyLabelHTML(r.label,r.unit)}</dt><dd>${r.display??displayValue(r.value,r.unit,8)}${valueUnit(r.unit)?` <small>${valueUnitHTML(r.unit)}</small>`:''}</dd></div>`).join('')}</dl></section>`);
 const [comparison]=calculatorComparisons;
 const title=calculatorComparisons.length===1&&comparison.title?`Flow properties · ${comparison.title}`:'Flow properties';
 const table=`
  <div class="region-table-scroll calculator-state-scroll">
   <table class="region-table calculator-state-table">
    <caption>${title}</caption>
    <thead><tr><th scope="col">Property</th><th scope="col">${calculatorStateLabel}</th>${calculatorComparisons.map(c=>`<th scope="col">${c.outletLabel}</th>`).join('')}</tr></thead>
    <tbody>${comparison.rows.map((r,index)=>`<tr><th scope="row">${r.label}${r.unit?` <span>${unitView.label(r.unit)}</span>`:''}</th>
      <td>${displayValue(r.inlet,r.unit,7)}</td>${calculatorComparisons.map(c=>`<td>${displayValue(c.rows[index].outlet,r.unit,7)}</td>`).join('')}</tr>`).join('')}</tbody>
   </table>
  </div>`;
 panel.innerHTML=sections.length?`<div class="calculator-groups">${sections.join('')}</div>`:'';
 tablePanel.innerHTML=table;
 if(isentropic)panel.insertAdjacentHTML('beforeend','<p class="isentropic-note">Subscript 0 denotes the stagnation state. An asterisk denotes the sonic reference at the same stagnation state. A* is the corresponding critical area at the same mass flow rate.</p>');
 const detailLab=shockCalculatorLabs[mode];
 if(detailLab){
  const note=document.createElement('p'),link=document.createElement('a');
  note.className='isentropic-note';
  link.href=detailLab.href;
  link.textContent=detailLab.label+' ↗';
  note.append('For flow visualization, open ',link,'.');
  panel.append(note);
 }
}
function renderBalanceDetails(){
 const panel=$('balancePanel');panel.hidden=current.id!=='balances';if(panel.hidden)return;
 const r=current.result;$('status').textContent=r.entropyViolation?'Entropy decreases':r.balanced?'Balances satisfied':'Not balanced';$('status').className='status'+(r.balanced&&!r.entropyViolation?'':' error');
 panel.innerHTML=`<div class="cv-summary"><strong>${r.entropyViolation?'Balances may close, but entropy decreases':r.balanced?'All integral balances close':'Proposed steady states do not balance'}</strong><p>Signed terms below sum to the residual. A positive residual means net excess input under the displayed convention. Closure tolerance: relative residual &lt; 10⁻⁷. The interior is schematic.</p></div><div class="cv-equations">${Object.entries(r.terms).map(([k,t])=>{const scale=k==='energy'?1000:1,unit=k==='energy'?'kW':t.unit;return `<article class="cv-equation ${t.passed?'closed':'open'}"><h3>${k==='mass'?'Mass':k==='momentum'?'Axial momentum':'Energy'} <span>${t.passed?'Balanced':'Mismatch'}</span></h3><table><thead><tr><th>Signed contribution</th><th>${unitView.label(unit)}</th></tr></thead><tbody>${t.terms.map(([name,value])=>`<tr><td>${name}</td><td>${value>0?'+':''}${displayValue(value/scale,unit,6)}</td></tr>`).join('')}<tr class="cv-residual"><th>Σ terms · residual</th><td>${t.residual>0?'+':''}${displayValue(t.residual/scale,unit,6)}</td></tr></tbody></table></article>`;}).join('')}</div><p class="cv-note">${inputs.balanceMode==='Solve outlet speed'?'Outlet speed is calculated from mass conservation; pressure, temperature, heat, work and axial force must still satisfy momentum and energy.':'Both endpoint states are prescribed; the program checks the balances without altering the outlet.'} ${r.entropyChecked?`Adiabatic entropy check: Δs = ${measure(r.ds,'J/(kg·K)',6)}. ${r.entropyViolation?'Entropy decrease is inadmissible.':'No entropy decrease detected.'}`:Math.abs(r.Q)<1e-10?'Entropy comparison is withheld until mass conservation closes.':'Heat-transfer entropy balance requires the heat-transfer boundary temperature and is not assessed here.'}</p>`;
 addDataExport(panel,'balances',()=>({
  balances:Object.entries(r.terms).flatMap(([balance,t])=>{
   const scale=balance==='energy'?1000:1,unit=balance==='energy'?'kW':t.unit;
   return [...t.terms,['Residual',t.residual]].map(([term,value])=>({balance,term,value:value/scale,unit}));
  })
 }));
}
function loadCVPreset(kind){if(id!=='balances')return;clearTimeout(timer);inputs={...defaults('balances'),...controlVolumePreset(kind,{gamma:inputs.gamma,R:inputs.R}),fluid:inputs.fluid};renderInputs();solve();}
$('cvNozzle').onclick=()=>loadCVPreset('nozzle');$('cvShock').onclick=()=>loadCVPreset('shock');$('cvPerturb').onclick=()=>{if(id!=='balances')return;inputs.p2*=1.1;renderInputs();solve();};
function opposingShockSlipRows(d){
 const angle=opposingShockSlipAngle(d.result);
 return angle===null?[]:[{label:'Slip-line angle φ',value:angle,unit:'°'}];
}
const sonicFirst={label:'Surface that becomes sonic first',upper:'Upper surface',lower:'Lower surface',both:'Both surfaces'}; // the one with the lowest pressure of slow flow
function csvDataRows(d){if(d.id==='critical-mach'&&d.result.pressureInput){const p=d.result.pressureInput;return [{label:'Minimum incompressible pressure coefficient',value:p.cp,unit:'Cp,0 min'},{label:'Minimum pressure location',value:p.x,unit:'x/c'},...sonicFirst[p.side]?[{label:sonicFirst.label,value:sonicFirst[p.side],unit:''}]:[],{label:'Pressure source',value:p.source.label,unit:''},...d.rows];}if(d.result.tracking||d.result.shockFan){const regions=(d.inspectTrackingEvent?null:d.result.finalStreamMatch)?.regions??d.result.regions;return opposingShockSlipRows(d).concat(d.rows.filter(r=>r.panel==='channel-height'),Object.entries(regions).flatMap(([n,z])=>[['Mach number',z.M,''],['Static pressure',z.p/1000,'kPa'],['Static temperature',z.T,'K'],['Density',z.rho,'kg/m³'],['Flow speed',z.u,'m/s'],['Flow angle',z.theta*180/Math.PI,'°'],['Stagnation pressure',z.p0/1000,'kPa'],['Stagnation temperature',z.T0,'K']].map(([label,value,unit])=>({label:`Region ${n.replace(/^Region /,'')} · ${label}`,value,unit}))));}return [...(d.result.moc?.slip?[]:opposingShockSlipRows(d)),...d.rows,...trackingExportRows(d.result),...fittedExportRows(d.result),...(Number.isFinite(d.gas?.cp)?[{label:'Specific heat cp',value:d.gas.cp,unit:'J/(kg·K)'}]:[]),...(d.id==='balances'?Object.entries(d.result.terms).flatMap(([k,t])=>[...t.terms.map(([label,value])=>({label:k+' · '+label,value,unit:t.unit})),{label:k+' · relative residual',value:t.relative,unit:''}]):[]),...(d.shockDetails??[]).flatMap(g=>[...g.rows.flatMap(r=>[{label:`${g.title} · ${r.label} · upstream`,value:r.before,unit:r.unit},{label:`${g.title} · ${r.label} · downstream`,value:r.after,unit:r.unit},{label:`${g.title} · ${r.label} · downstream/upstream`,value:r.ratio,unit:''}]),...g.extra.map(e=>({label:`${g.title} · ${e.label}`,value:e.value,unit:e.unit}))])]}
function renderTrackingPanel(d){
 if(!d.result.tracking){$('trackingViewControls')?.remove();$('chart').closest('.chart-card').hidden=false;}
 if(d.result.moc?.fitted){
  const panel=$('trackingEventPanel');panel.innerHTML=fittedInspectionHTML(d.result,fmt);panel.hidden=!panel.innerHTML;if(panel.hidden)return;
  const position=$('fittedShockPosition');
  const update=value=>{
   const fraction=Math.max(0,Math.min(1,value));
   syncDecimalValue(position,fraction);
   $('fittedShockValues').innerHTML=fittedPointHTML(selectedFittedPoint(d.result,$('fittedShockSelect').value,fraction),exactNumber,d.result.R);
   if(!renderingExactResults){
    renderingExactResults=true;
    try{displayMeasuredTable($('fittedShockValues'));displayMeasurements($('fittedShockValues'));formatOutputNumbers($('fittedShockValues'));}finally{renderingExactResults=false;}
   }
   addDisplayedExports($('fittedShockValues'),'fitted-shock');
  };
  $('fittedShockSelect').onchange=()=>update(0);
  bindDecimalEdit(position,update);
  update(0);return;
 }
 const panel=$('trackingEventPanel');panel.hidden=!d.result.tracking;
 if(panel.hidden){panel.innerHTML='';$('trackingViewControls')?.remove();return;}
 const final=d.result.finalStreamMatch;
 let views=$('trackingViewControls');
 if(!final){
  d.inspectTrackingEvent=true;
  views?.remove();
 }else{
  if(!views){
   views=document.createElement('div');views.id='trackingViewControls';views.className='tracking-view-controls';
   $('scene').before(views);
  }
  views.innerHTML=`<label for="trackingSolutionView">Solution view</label><select id="trackingSolutionView"><option value="matching" ${!d.inspectTrackingEvent?'selected':''}>Final-stream matching · schematic</option><option value="events" ${d.inspectTrackingEvent?'selected':''}>Event-driven solution · computed field</option></select><p>${d.inspectTrackingEvent?'Follows successive wave interactions in the actual channel. Expansion fans are discretized; the displayed field may stop before the channel exit.':'Matches pressure and direction of the fully turned uniform streams. This is a separate reference calculation, not a continuation of the event-driven field; its geometry is schematic.'}</p>`;
  $('trackingSolutionView').onchange=()=>{d.inspectTrackingEvent=$('trackingSolutionView').value==='events';renderResult();};
 }
 if(!d.inspectTrackingEvent){panel.innerHTML=`<div class="final-result-summary"><strong>Final-stream matching · schematic</strong><span>φ = ${fmt(final.slipAngle,6)}° to horizontal · p₄ = p₅ = ${fmt(final.regions[4].p/1000,6)} kPa</span><p>The table and pressure–deflection diagram below belong to this matching reference. Internal shock–fan interactions are not resolved.</p></div>`;return;}
 const events=d.result.tracking.events,inspectable=inspectableTrackingEvents(d.result);
 const selected=events.find(e=>e.index===d.result.selectedTrackingEvent);
 const hint=selected?.stopsTracking
  ?'The schematic and table show the local states across the reflected shock. The channel contour ends at the reflection.'
  :'Select an event to inspect its flow properties.';
 panel.innerHTML=`<div class="tracking-event-picker"><label for="trackingEventSelect">Inspect event</label><select id="trackingEventSelect">${events.map(e=>`<option value="${e.index}" ${!inspectable.has(e.index)?'disabled':''} ${e.index===d.result.selectedTrackingEvent?'selected':''}>E${e.index} · ${e.type}${e.side?' · '+e.side+' wall':''} · ${trackingCoordinate(d.result,'x',e.x,n=>measure(n,'m',5),n=>fmt(n,5))}${e.stopsTracking?' · local shock state':!inspectable.has(e.index)?' · downstream field not drawn':''}</option>`).join('')}</select><p class="control-hint">${hint}</p></div>`;
 $('trackingEventSelect').onchange=()=>{selectTrackingEvent(d.result,$('trackingEventSelect').value);d.scene={kind:'wall',...d.result,inspectEvent:true};d.shockDetails=trackingShockDetails(d.result);d.rows=[...d.rows.filter(r=>r.panel),...trackingSummaryRows(d.result)];renderResult();};
}
function hasFannoFrictionAnswer(d){
 return d.result.fullSystem&&(d.result.solvedFor==='Friction parameter'||d.inputs.fannoSystemSolve===fannoSolves[2]);
}
function resultSidebarRows(d){
 if(d.result.simpleCorner&&d.result.cornerKind==='oblique'){
  const {1:a,2:b}=d.result.regions;
  const properties=[
   ['Mach number ratio','M₂/M₁','M'],['Normal Mach number ratio','Mₙ₂/Mₙ₁','normalMach'],
   ['Static pressure ratio','p₂/p₁','p'],['Static temperature ratio','T₂/T₁','T'],
   ['Density ratio','ρ₂/ρ₁','rho'],['Speed ratio','u₂/u₁','u'],
   ['Stagnation pressure ratio','p₀₂/p₀₁','p0'],['Stagnation temperature ratio','T₀₂/T₀₁','T0']
  ];
  return properties.map(([label,unit,key])=>({label,unit,value:b[key]/a[key]}));
 }
 if(d.id==='nozzle'&&d.result.referenceTable){
  const stationRows=['Inlet Mach','Throat Mach','Exit Mach','Exit static pressure','Exit temperature'];
  const regimeRows=hasNozzleDesignRegimes(d)?[
   'Choking onset','Shock-at-exit threshold','Design pressure ratio',
   'Back pressure for perfect expansion','Back pressure for normal shock at exit','Back pressure at onset of choking',
  ]:[];
  return d.rows.filter(({label})=>!stationRows.includes(label)&&!regimeRows.includes(label));
 }
 const lengths=d.result.ductLengths;
 if(!lengths)return d.rows;
 if(!hasFannoFrictionAnswer(d))return lengths;
 return [{label:'Required friction parameter',value:d.result.lambda,unit:'4fꜰL/D = fᴅL/D'},...lengths];
}
function hasNozzleDesignRegimes(d){
 return d.id==='nozzle'&&d.result.nozzleType==='cd'&&d.inputs.nozzleSolve===nozzleSolveModes[2];
}
function nozzleRegimeTable(result){
 const {design,exitShock,onset,p0}=result;
 const formatLimits=scale=>{
  const limits=[design,exitShock,onset,1].map(ratio=>ratio*scale);
  let digits=6;
  while(digits<17&&new Set(limits.map(value=>value.toPrecision(digits))).size<limits.length)digits++;
  return limits.map(value=>`<span data-exact-value="${value}">${Number(value.toPrecision(digits))}</span>`);
 };
 const ratioLimits=formatLimits(1),pressureLimits=formatLimits(unitView.value(p0/1000,'kPa'));
 const ratio='p<sub>b</sub>/p<sub>0</sub>',pressure='p<sub>b</sub>';
 const regimes=[
  ['No flow',([,,,reservoir],p)=>`${p} = ${reservoir}`],
  ['Unchoked subsonic flow',([,,choke,reservoir],p)=>`${choke} &lt; ${p} &lt; ${reservoir}`],
  ['Onset of choking · sonic throat, subsonic exit',([,,choke],p)=>`${p} = ${choke}`],
  ['Normal shock inside the nozzle',([,shock,choke],p)=>`${shock} &lt; ${p} &lt; ${choke}`],
  ['Normal shock at the nozzle exit',([,shock],p)=>`${p} = ${shock}`],
  ['Supersonic exit · all expansion regimes',([,shock],p)=>`0 &lt; ${p} &lt; ${shock}`],
  ['Overexpanded · compression outside the nozzle',([matched,shock],p)=>`${matched} &lt; ${p} &lt; ${shock}`],
  ['Perfectly expanded',([matched],p)=>`${p} = ${matched}`],
  ['Underexpanded · expansion outside the nozzle',([matched],p)=>`0 &lt; ${p} &lt; ${matched}`],
 ];
 return `<div class="region-table-scroll" tabindex="0" role="region" aria-label="Nozzle back-pressure regimes; scroll horizontally on smaller screens">
  <table data-distinct-regime-limits class="region-table"><caption>p<sub>0</sub> is the reservoir stagnation pressure. The design operating point is perfectly expanded.</caption>
  <thead><tr><th scope="col">Flow regime</th><th scope="col">Back-pressure ratio</th><th scope="col">Back pressure (${unitView.label('kPa')})</th></tr></thead>
  <tbody>${regimes.map(([label,range])=>`<tr><th scope="row">${label}</th><td>${range(ratioLimits,ratio)}</td><td>${range(pressureLimits,pressure)}</td></tr>`).join('')}</tbody></table></div>`;
}
function renderRegionTable(d){
 if(d.result.nozzleComparison){
  const {methods,table}=d.result.nozzleComparison;
  $('regionTablePanel').hidden=false;
  $('regionTableTitle').textContent='Nozzle design method comparison';
  $('regionTable').innerHTML=`<div class="region-table-scroll" tabindex="0" role="region" aria-label="Nozzle design comparison">
   <table class="region-table"><thead><tr><th scope="col">Property</th>${methods.map(method=>`<th scope="col">${method}</th>`).join('')}<th scope="col">Region − Point</th></tr></thead>
   <tbody>${table.map(({label,unit,values})=>`<tr><th scope="row">${label} <span>${unitView.label(unit)}</span></th>${values.map(v=>`<td>${displayValue(v,unit,6)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  return;
 }
 if(hasNozzleDesignRegimes(d)){
  $('regionTablePanel').hidden=false;
  $('regionTableTitle').textContent='Nozzle back-pressure regimes';
  $('regionTable').innerHTML=nozzleRegimeTable(d.result);
  return;
 }
 const showShockGuide=d.id==='fanno'&&d.result.fullSystem&&d.inputs.fannoCondition===fannoConditions[0];
 const shockGuide=showShockGuide?'<p class="control-hint">Enter a back-pressure ratio above to set the shock location. The station properties in this table depend on the selected location.</p>':'';
 if(d.result.ductSystem||d.result.twoStagePiston||d.result.valveClosure){const t=d.result.referenceTable;$('regionTablePanel').hidden=false;$('regionTableTitle').textContent=d.result.valveClosure?'Flow properties across the shock':d.result.twoStagePiston?'Flow properties before catch-up':'Properties at every station';$('regionTable').innerHTML=`${shockGuide}<div class="region-table-scroll"><table class="region-table"><thead><tr><th>Property</th>${t.columns.map(c=>`<th>${c}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr><th>${frictionHTML(unitView.axisLabel(r.label))}</th>${r.values.map(v=>`<td>${displayValue(v,unitView.axisUnit(r.label),6)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${t.note?`<p class="control-hint">${frictionHTML(backPressureHTML(t.note))}</p>`:''}`;const highlights=hasFannoFrictionAnswer(d)?t.highlights?.filter(r=>r.label!=='Friction length'):t.highlights;if(highlights?.length){
  const summary=document.createElement('p');summary.className='control-hint';
  setCoefficientText(summary,highlights.map(r=>`${labelWithRatio(r.label,r.unit)} ${measure(r.value,r.unit,6)}`.trim()).join(' · '));
  $('regionTable').append(summary);
 }return;}

 if(['normal','rayleigh','fanno'].includes(d.id)&&!d.result.ductSystem){const rows=[['Mach number','',z=>z.M],['Static pressure','kPa',z=>z.p/1000],['Static temperature','K',z=>z.T],['Density','kg/m³',z=>z.rho],['Flow speed','m/s',z=>z.u],...(d.id==='normal'?[['Speed of sound','m/s',z=>z.a]]:[]),['Stagnation pressure','kPa',z=>z.p0/1000],['Stagnation temperature','K',z=>z.T0]];$('regionTablePanel').hidden=false;$('regionTableTitle').textContent=d.result.inletAdjustment?'Adjusted inlet and sonic outlet properties':['rayleigh','fanno'].includes(d.id)?'Inlet and outlet properties':'Upstream and downstream properties';$('regionTable').innerHTML=`<div class="region-table-scroll"><table class="region-table"><thead><tr><th>Property</th><th>${['rayleigh','fanno'].includes(d.id)?'Inlet':'Upstream'}</th><th>${['rayleigh','fanno'].includes(d.id)?'Outlet':'Downstream'}</th></tr></thead><tbody>${rows.map(([name,unit,get])=>`<tr><th>${name}<span>${unitView.label(unit)}</span></th><td>${displayValue(get(d.scene.s1),unit,6)}</td><td>${displayValue(d.scene.s2?get(d.scene.s2):NaN,unit,6)}</td></tr>`).join('')}</tbody></table></div>`;return;}

 if(d.result.tubeComparison){
  const {rows,note}=d.result.tubeComparison,table=$('regionTable');
  $('regionTablePanel').hidden=false;$('regionTableTitle').textContent='Shock-tube method comparison';
  table.innerHTML=`<div class="region-table-scroll"><table class="region-table"><thead><tr><th scope="col">Property</th><th scope="col">Nonlinear</th><th scope="col">Linearized</th></tr></thead><tbody>${rows.map(r=>`<tr><th scope="row">${r.label} <span>${unitView.label(r.unit)}</span></th><td>${displayValue(r.nonlinear,r.unit,6)}</td><td>${displayValue(r.linear,r.unit,6)}</td></tr>`).join('')}</tbody></table></div><p class="control-hint">${note??tubeComparisonNote}</p>`;
  addDataExport(table,'method-comparison',()=>({comparison:rows}));return;
 }
 if(d.result.bodyTable){const t=d.result.bodyTable;$('regionTablePanel').hidden=false;$('regionTableTitle').textContent=d.inputs.bodyGeometry==='Wedge'?'Flow properties by region':'Flow properties · freestream reference';$('regionTable').innerHTML=`<div class="region-table-scroll"><table class="region-table"><thead><tr><th>Property</th>${t.columns.map(c=>`<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr><th>${r.label} ${unitView.label(r.unit)}</th>${r.values.map(v=>`<td>${displayValue(v,r.unit,6)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;return;}

 if(d.result.comparison){$('regionTablePanel').hidden=false;$('regionTableTitle').textContent='Method comparison';$('regionTable').innerHTML=comparisonHTML(d.result,inputs.comparisonStation,fmt);return;}
 const panel=$('regionTablePanel');panel.hidden=!['collision','wall'].includes(d.id)||!d.result.regions;
 if(panel.hidden){$('regionTable').innerHTML='';return;}
 $('regionTableTitle').textContent=d.inspectTrackingEvent?'Flow properties by region':d.result.finalStreamMatch?'Final-stream region properties':d.result.tracking?(d.result.tracking.events.find(e=>e.index===d.result.selectedTrackingEvent)?.bookCase?'Interaction region properties':(d.result.status==='partial'?'Last accepted region properties':'Final accepted region properties')):d.result.moc&&!d.result.moc.slip?'Inlet and outlet samples':'Flow properties by region';
 const regions=Object.entries((d.inspectTrackingEvent?null:d.result.finalStreamMatch)?.regions??d.result.regions);if(d.id==='collision'&&!d.result.same)regions.sort(([a],[b])=>({1:0,2:1,3:2,5:3,4:4}[a])-({1:0,2:1,3:2,5:3,4:4}[b]));
 const properties=[['Mach number','M','',z=>z.M],['Static pressure','p','kPa',z=>z.p/1000],['Static temperature','T','K',z=>z.T],['Density','ρ','kg/m³',z=>z.rho],['Flow speed','u','m/s',z=>z.u],['Flow angle','θ','°',z=>z.theta*180/Math.PI],['Stagnation pressure','p₀','kPa',z=>z.p0/1000],['Stagnation temperature','T₀','K',z=>z.T0]];
 if(d.result.cornerKind==='oblique')properties.splice(1,0,['Mach normal to shock','Mₙ','',z=>z.normalMach]);
 if(d.result.interaction||d.result.tracking)properties.push(['Entropy rise from inlet','Δs','J/(kg·K)',z=>-(d.result.R??d.inputs.R??287)*Math.log(z.p0/d.result.s1.p0)]);
 $('regionTable').innerHTML=`<div class="region-table-scroll" tabindex="0" role="region" aria-label="Flow properties for all regions; scroll horizontally on smaller screens"><table class="region-table"${d.inspectTrackingEvent?' aria-label="Flow properties by region"':''}>${d.inspectTrackingEvent?'':`<caption>${d.result.finalStreamMatch?'Final-stream matching reference':d.result.tracking?(d.result.status==='partial'?'Last accepted states · incomplete field':'Final accepted states'):d.result.moc&&!d.result.moc.slip?'Inlet and outlet samples':'Analytical states · '+regions.length+' regions'}</caption>`}<thead><tr><th scope="col">Property</th>${regions.map(([n])=>`<th scope="col">${d.result.moc&&!d.result.moc.slip||d.result.tracking||d.result.spikeInlet?n:'Region '+(d.result.regionLabels?.[n]??n)}</th>`).join('')}</tr></thead><tbody>${properties.map(([name,symbol,unit,get])=>`<tr><th scope="row">${name} <span>${symbol}${unit?` · ${unitView.label(unit)}`:''}</span></th>${regions.map(([,z])=>`<td>${displayValue(get(z),unit,6)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
 if(d.result.simpleCorner&&d.result.cornerKind==='oblique'){
  const waveFacts=d.rows.filter(r=>!r.panel&&['Shock angle β','Maximum attached turn','Entropy rise Δs'].includes(r.label));
  $('regionTable').insertAdjacentHTML('beforeend',`<p class="control-hint" data-compression-wave-summary>${waveFacts.map(r=>`${propertyLabelHTML(r.label,r.unit)} = ${measure(r.value,r.unit,6)}`).join(' · ')}</p>`);
 }
}
function renderFlowRelations(d){
 const box=$('flowRelationsPanel'),t=d.result.fannoRelations??(d.result.ductSystem||d.result.twoStagePiston||d.result.valveClosure?null:d.result.referenceTable);box.hidden=!t;
 if(!t){box.innerHTML='';return;}
 const heading=d.id==='fanno'?'':`<h3>${t.title}</h3>`;
 box.innerHTML=`${heading}<div class="flow-relations-scroll"><table><thead><tr><th scope="col">Parameter</th>${t.columns.map(c=>`<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r=>`<tr><th scope="row">${frictionHTML(unitView.axisLabel(r.label))}</th>${r.values.map(v=>`<td>${displayValue(v,unitView.axisUnit(r.label),8)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${t.note&&!hasNozzleDesignRegimes(d)?`<p>${frictionHTML(t.note)}</p>`:''}`;
 addDataExport(box,'relations',()=>({
  relations:t.rows.map(r=>({property:unitView.axisLabel(r.label),unit:unitView.label(unitView.axisUnit(r.label)),...Object.fromEntries(t.columns.map((c,i)=>[c,unitView.value(r.values[i],unitView.axisUnit(r.label))]))}))
 }));
}
function renderAirfoilPanel(d,coefficientsOnly){
 const box=$('airfoilPanel'),regions=$('airfoilWavePanel'),panels=[box,regions];
 box.hidden=d.id!=='airfoil';
 const flat=!box.hidden&&isFlatPlate(d.result);
 const waves=!box.hidden?airfoilWaveChanges(d.result):[];
 regions.hidden=box.hidden||flat&&(!d.result.models.includes('nonlinear')||d.result.nonlinear.status!=='ok');
 if(regions.hidden)regions.replaceChildren();
 if(box.hidden){box.replaceChildren();delete box.dataset.caseKey;return;}
 const caseKey=[d.inputs.bookExample,d.inputs.airfoilShape,d.inputs.airfoilMethod].join('|');
 const openKeys=new Set(),sameCase=box.dataset.caseKey===caseKey;
 const focusedKey=sameCase&&panels.some(panel=>panel.contains(document.activeElement))
  ?document.activeElement.closest('[data-airfoil-detail]')?.dataset.airfoilDetail:null;
 if(sameCase)for(const panel of panels){
  for(const detail of panel.querySelectorAll('[data-airfoil-detail][open]'))openKeys.add(detail.dataset.airfoilDetail);
 }
 box.dataset.caseKey=caseKey;
 box.innerHTML=airfoilTables(d.result,fmt,{coefficientsOnly});
 const trailing=d.result.trailingEdge;
 const matched=trailing?.status==='ok';
 const angle=matched?(Math.abs(trailing.slipAngle)<1e-10?0:trailing.slipAngle):null;
 const angleLabel=trailing?.interfaceKind==='Common streamline'?'Common flow angle φ':'Slip-line angle φ';
 const method='Local Shock–Expansion match · angle to horizontal';
 if(!regions.hidden){
  const heading=flat||waves.length?'Wave property ratios':'Trailing edge';
  const summary=flat
   ?waves.length?'':'<p class="airfoil-empty">No shocks or expansion waves for this case.</p>'
   :`<div class="result-row" title="${method}"><span class="result-label">${angleLabel}</span><span class="result-value">${matched?fmt(angle,6):'Unavailable'}${matched?'<small>°</small>':''}</span></div>
     <p class="airfoil-empty">${matched?method:'No accepted trailing-edge match.'}</p>`;
  regions.innerHTML=`<div class="card-head"><h2 id="airfoilWaveTitle">${heading}</h2></div>`+summary+airfoilWaveDetails(waves,fmt);
  if(!flat||waves.length)addDataExport(regions,'waves',()=>({
   ...(!flat?{trailingEdge:{property:angleLabel,value:angle,unit:'°',interface:trailing?.interfaceKind??null,status:trailing?.status??'unavailable',method}}:{}),
   waves:waves.flatMap(({from,to,kind,beta,rows})=>rows.map(row=>({from,to,kind,beta,...row})))
  }));
 }
 const book=d.chapter6Book;
 if(book&&!coefficientsOnly){
  const section=box.querySelector('.card');
  if(book.notice)section.insertAdjacentHTML('beforeend',`<p class="control-hint">${book.notice}</p>`);
  else section.insertAdjacentHTML('beforeend',`<dl class="isentropic-grid">${book.rows.map(r=>`<div><dt>${propertyLabelHTML(r.label,r.unit)}</dt><dd>${displayValue(r.value,r.unit,6)} <small>${valueUnitHTML(r.unit)}</small></dd></div>`).join('')}</dl>`);
 }
 for(const panel of panels)for(const detail of panel.querySelectorAll('[data-airfoil-detail]')){
  detail.open=openKeys.has(detail.dataset.airfoilDetail);
  if(detail.dataset.airfoilDetail===focusedKey)detail.querySelector('summary')?.focus({preventScroll:true});
 }
}

const coneLimitHelp=new Map([
 ['Maximum attached cone half-angle','Largest cone half-angle that keeps the shock attached at the current freestream Mach number.'],
 ['Minimum Mach for attached shock','Lowest freestream Mach number that keeps the shock attached at the current cone half-angle.'],
 ['Minimum cone Mach for attached shock','Lowest freestream Mach number that keeps the shock attached at the current cone half-angle.'],
]);
function renderResult(){let d=current;renderingExactResults=true;try{const coefficientsOnly=d.id==='airfoil'&&d.result.models.length===2;
 if(d.inspectTrackingEvent===undefined&&d.result.tracking?.events.some(e=>e.stopsTracking&&e.index===d.result.selectedTrackingEvent))d.inspectTrackingEvent=true;
 $('results').closest('.results').hidden=coefficientsOnly;arrangeCollisionOutput(d.result);const matchingView=!!d.result.tracking&&!!d.result.finalStreamMatch&&!d.inspectTrackingEvent;if($('engineLabel'))$('engineLabel').textContent=d.result.mixedNumerical?'TWO-GAS FINITE VOLUME':d.result.contactInteraction?'ANALYTICAL CONTACT INTERACTION':d.result.analyticalReflection?'ANALYTICAL FIRST REFLECTION':d.result.analyticalPreview?'ANALYTICAL INITIAL WAVES':d.result.finiteTube?'FINITE-VOLUME EULER':d.result.bodyLab?(d.result.bodyComparison?'WEDGE vs CONE':'2D WEDGE'):d.result.comparison?'COMPARE BOTH':d.result.tracking?'SHOCK–EXPANSION':d.id==='heat-friction'?'NUMERICAL ODE':d.id==='nozzle-design'?'NUMERICAL MOC':d.result.moc?.fitted?'MOC · FITTED SHOCKS':d.result.moc?'NUMERICAL MOC':'ANALYTICAL ENGINE';if(d.result.tracking)$('limitations').textContent='Attached, downstream-supersonic waves only. Expansion fans use finite fronts; check refinement. The field stops at a physical, accuracy or event-budget limit.';else if(d.result.interaction)$('limitations').textContent='The regular shock interaction and slip direction are solved. The view ends before the next wall reflection. General shock–fan interactions and Mach reflections are outside this model.';$('model').textContent=d.model;
 renderGasSummary(d.gas,d.result.driverGas,coefficientsOnly);
 let notice=d.notice;
 if(d.result.inletAdjustment){
  const {initialState,heatLimit}=d.result.inletAdjustment;
  const heat=measure(d.result.heatAdded,'kJ/kg');
  const limit=measure(heatLimit/1000,'kJ/kg');
  const pressure=d.inputs.inletPressureType==='Stagnation pressure'?'inlet stagnation pressure':'inlet static pressure';
  notice=`The specified heat input (${heat}) exceeds the thermal choking limit (${limit}) for the initial supersonic inlet at M₁ = ${fmt(initialState.M)}. Assuming the inlet stagnation temperature stays at ${measure(initialState.T0,'K')}, the solver estimates the final steady state with an adjusted subsonic inlet and a sonic outlet (M₂ = 1). The specified ${pressure} serves as a reference for the dimensional results.`;
 }
 if(d.id==='fanno'&&d.inputs.ductProblem==='Single duct'&&d.result.status==='length-limit'){
  const maximumLength=d.rows.find(row=>row.label==='Maximum duct length');
  const inputLabel=maximumLength?'duct length':'friction parameter';
  const limit=maximumLength?measure(maximumLength.value,maximumLength.unit):fmt(d.result.limit);
  notice=`Reduce the ${inputLabel} to the sonic limit (about ${limit}) or below. The outlet is sonic at this limit.`;
 }
 $('status').textContent=d.result.endPreview?'Preview':['heat-limit','length-limit','cooling-limit'].includes(d.result.status)?'Limit exceeded':d.result.inletAdjustment?'Inlet adjusted':d.result.status==='sonic-limit'?'Sonic limit':d.result.status==='detached'?'Detached shock':d.result.status==='unsupported'?'Model limit':d.result.status==='partial'?'Local solution':d.result.tracking&&d.result.tracking.hasFanApproximation?'Mixed solution':'Solved';$('status').className='status'+(['heat-limit','length-limit','cooling-limit','detached','unsupported'].includes(d.result.status)?' error':'');if(d.result.external&&!d.result.external.outlet){$('status').textContent=d.result.external.status==='no-flow'?'No flow':'Model limit';$('status').className=d.result.external.status==='no-flow'?'status':'status error';}$('notice').hidden=matchingView||!notice;setCoefficientText($('notice'),d.result.tracking&&notice?'Event-driven solution: '+notice:notice??'');if(matchingView){$('status').textContent='Matched reference';$('status').className='status';$('model').textContent='Uniform final-stream matching · schematic reference';}renderIsentropicRelations(d);renderTrackingPanel(d);renderRegionTable(d);renderFlowRelations(d);renderAirfoilPanel(d,coefficientsOnly);const sidebar=resultSidebarRows(d);const slip=opposingShockSlipRows(d);
 const results=sidebar.filter(r=>(!slip.length||r.label!=='Signed slip-line angle φ')&&(d.result.ductSystem||!['rayleigh','fanno'].includes(d.id)||['Initial inlet Mach','Heat limit at initial inlet','Adjusted inlet Mach','Maximum heat to sonic state','Remaining heat to sonic state','Required duct length','Maximum duct length','Friction length','Available sonic friction length','Required friction parameter','Maximum friction parameter (sonic exit)','Inlet Mach number','Static-temperature ratio','Static-pressure ratio','Density ratio','Heat transfer','Total-pressure ratio','Entropy change'].includes(r.label))&&(d.id!=='normal'||['Pressure ratio','Temperature ratio','Density ratio','Total-pressure recovery','Pitot pressure ratio','Entropy increase'].includes(r.label))&&!['airfoil','foundations'].includes(d.id)&&!d.result.tracking&&!r.panel&&!(d.id==='collision'&&r.label!=='Signed slip-line angle φ')&&!(d.id==='cone'&&['Conical shock angle β','Recovered cone angle','Surface Mach','Surface pressure','Surface temperature'].includes(r.label)));
 if(slip.length)results.unshift(...slip);
 results.unshift(...d.rows.filter(r=>r.panel==='channel-height'));
 const renderRow=r=>`<div class="result-row"${d.id==='cone'&&coneLimitHelp.has(r.label)?` title="${coneLimitHelp.get(r.label)}"`:''}><span class="result-label">${propertyLabelHTML(r.label,r.unit)}</span><span class="result-value">${displayValue(r.value,r.unit)}<small>${valueUnitHTML(r.unit,r)}</small></span></div>`;
 $('tubePlotResults').hidden=true;
 if(d.id==='tube'){
  const grouped=groupTubeResults(results);
  $('results').innerHTML=grouped.sidebar.filter(({title})=>title!=='Simulation').map(({title,rows,collapsed})=>collapsed
   ?`<details class="tube-result-group" data-output-group><summary>${title}</summary>${rows.map(renderRow).join('')}</details>`
   :`<section class="tube-result-group" data-output-group><h3>${title}</h3>${rows.map(renderRow).join('')}</section>`).join('');
  if(d.result.incident||d.result.acoustic){
   const {p4,p1,T4,T1}=d.inputs;
   $('results').insertAdjacentHTML('afterbegin',`<details class="tube-result-group"><summary>Initial chamber conditions</summary>${[
    {label:'Driver pressure',value:p4,unit:'kPa'},{label:'Driver temperature',value:T4,unit:'K'},
    {label:'Driven pressure',value:p1,unit:'kPa'},{label:'Driven temperature',value:T1,unit:'K'}
   ].map(renderRow).join('')}</details>`);
  }
  const plotResults=$('tubePlotResults');
  plotResults.hidden=!grouped.belowPlot.length;
  plotResults.innerHTML=grouped.belowPlot.map(({title,rows})=>`<section><h3>${title}</h3><dl class="tube-plot-values">${rows.map(r=>`<div><dt>${propertyLabelHTML(r.label,r.unit)}</dt><dd>${displayValue(r.value,r.unit,6)} <small>${valueUnitHTML(r.unit)}</small></dd></div>`).join('')}</dl></section>`).join('');
 }else if(d.id==='critical-mach'&&d.result.corrections){
  $('results').innerHTML=`<div class="flow-relations-panel flow-relations-scroll">
   <table aria-label="Critical Mach number comparison"><thead><tr><th scope="col">Method</th><th scope="col">M<sub>cr</sub></th><th scope="col">C<sub>p,cr</sub></th></tr></thead>
   <tbody>${d.result.corrections.map(({method,mach,pressureCoefficient})=>`<tr><th scope="row">${method}</th><td>${fmt(mach)}</td><td>${fmt(pressureCoefficient)}</td></tr>`).join('')}</tbody></table></div>`;
 }else $('results').innerHTML=results.map(renderRow).join('');
 if(d.result.spikeInlet) {
  $('results').insertAdjacentHTML('beforeend',`<p class="control-hint"><math display="block">
   <mover accent="true"><mi>m</mi><mo>˙</mo></mover><mo>=</mo>
   <msub><mi>ρ</mi><mn>2</mn></msub><msub><mi>V</mi><mn>2</mn></msub><msub><mi>A</mi><mn>2</mn></msub>
  </math></p>`);
 }
 if(d.result.channelHeightDesign){
  const ranges=d.result.channelHeightDesign.ranges.map(({min,max})=>
   `${displayValue(min,'m',6)}–${measure(max,'m',6)}`).join(', ');
  $('results').insertAdjacentHTML('beforeend',`<p class="control-hint">Estimated compatible heights: ${ranges}</p>`);
 }
 if(d.id==='critical-mach'&&d.result.pressureInput){
  const {kind,cp,x,side,alpha,measuredCp,source,panelsPerSide}=d.result.pressureInput;
  const angles=source.tunnelAlpha===undefined?'':`Effective angle ${fmt(alpha)}° · tunnel angle ${fmt(source.tunnelAlpha)}° · `;
  const measuredPressure=source.digitized?`digitized ${source.surfaceCoverage==='upper'?'upper-surface ':''}Cp ≈`:'measured Cp =';
  const detail=kind==='published'
   ?`${angles}M∞ ${source.approximateMach?'≈':'='} ${fmt(source.mach)} · ${source.effectiveReynolds?'Effective Re':'Re'} = ${fmt(source.reynolds)} · ${measuredPressure} ${fmt(measuredCp)}, corrected to the incompressible limit`
   :`${panelsPerSide} panels per surface · incompressible, inviscid flow`;
  $('results').insertAdjacentHTML('afterbegin',
   renderRow({label:'Minimum incompressible pressure coefficient',value:cp,unit:'Cp,0 min'})+
   renderRow({label:`Minimum location · ${side==='both'?'both surfaces':side+' surface'}`,value:x,unit:'x/c'})+
   (sonicFirst[side]?`<div class="result-row" id="sonicFirst"><span class="result-label">${sonicFirst.label}</span><span class="result-value">${sonicFirst[side]}</span></div>`:'')+
   `<p class="control-hint"><a href="${source.url}" target="_blank" rel="noopener">${source.label}</a>${kind==='published'?` · <a href="${source.dataUrl}" target="_blank" rel="noopener">Pressure data</a>`:''}<br>${coefficientHTML(detail)}</p>`);
 }
 const shockPanel=$('shockResults');
 const shockAnchor=isCustomWall(d)?$('results'):$('airfoilWavePanel');
 if(shockAnchor.nextElementSibling!==shockPanel)shockAnchor.after(shockPanel);
 if(d.result.tracking&&d.inspectTrackingEvent)renderTrackedShockDetails(d.result);
 else {
  const hasRampSummary=d.result.cornerKind==='oblique';
  renderShockDetails(hasRampSummary||d.result.tracking||coefficientsOnly||!$('airfoilWavePanel').hidden?[]:d.shockDetails,
   {ratiosOnly:d.result.multiRamp===true||d.id==='cone'&&d.inputs.bodyGeometry==='Wedge',statesOnly:d.result.fullSystem===true});
 }
 renderBalanceDetails();displayMeasuredTable($('trackingEventPanel'));displayMeasuredTable($('regionTable'));displayMeasuredTable($('airfoilPanel'));displayMeasuredTable($('airfoilWavePanel'));displayMeasurements($('notice'),$('trackingEventPanel'),$('regionTable'),$('flowRelationsPanel'),$('airfoilPanel'),$('airfoilWavePanel'),$('shockResults'));formatOutputNumbers(...['notice','gasResultSummary','calculatorTablePanel','isentropicPanel','regionTablePanel','flowRelationsPanel','trackingEventPanel','airfoilPanel','airfoilWavePanel','shockResults','balancePanel','results','tubePlotResults'].map($));renderOutputExports();setCurrentResultActions(d);}finally{renderingExactResults=false;}if(d.scene)renderScene();updatePlotChoices();renderCompare();aiView.render();}
function renderWaveKey(result){
 const key=$('waveKey');
 key.hidden=!result.finiteTube;
 if(key.hidden)return;
 const contact=result.movingPiston?'':' Dashed white line: contact surface.';
 const text='Solid dark line: shock front. White dots: edges of an expansion fan.'+contact+' Arrows above the tube show wave travel.';
 if(key.textContent!==text)key.textContent=text;
}

// what the reader wants to see in the picture; it is no part of the case
const withDisplayChoices=x=>({...x,showStreamlines:$('streamlines').checked,...current.id==='nozzle-design'&&{showNozzleCharacteristics:$('nozzleMocCharacteristics').checked}});
function renderScene(){if(!current?.scene)return;
 const nozzleDesign=current.id==='nozzle-design';
 $('nozzleMocCharacteristicsLabel').hidden=!nozzleDesign;
 if(!nozzleDesign&&(/-ratio$/.test(fieldQuantity)||fieldQuantity==='flow-angle'))fieldQuantity='pressure';
 const drawingInputs=withDisplayChoices(current.inputs??inputs);
 if(current.result.tracking){if(current.inspectTrackingEvent)current.scene={kind:'wall',...current.result,inspectEvent:true};else if(current.result.finalStreamMatch)current.scene={kind:'shockFanReference',...current.result.finalStreamMatch};else current.scene={kind:'wall',...current.result};}updateDuctImageNote();let view=current.result.finiteTube?finiteTubeFlowView(current.result,current.inputs??inputs,currentPlotTime()):sceneSVG(current.scene,drawingInputs,sceneTime,fieldQuantity);$('streamlinesLabel').hidden=!view.streamlines;view=solidScene.show(view,{kind:current.scene.kind,result:current.result,inputs:drawingInputs,playing:animation||sweepPlaying});$('animate').hidden=!['nozzle','tube'].includes(current.id)||!!current.result.twoStagePiston||!!current.result.valveClosure||!!current.result.acoustic;if(current.result.finiteTube&&!animation)$('animate').textContent='▶ Play';$('scene').classList.toggle('method-comparison',!!(current.result.comparison||current.result.bodyComparison));$('scene').innerHTML=view.svg;displayMeasurements($('scene'));solidScene.bind();renderWaveKey(current.result);$('scene').dataset.kind=current.scene.kind;if(fieldQuantity==='schlieren'&&view.field?.quantity!=='schlieren')fieldQuantity=view.field?.quantity??'pressure';bindFieldProbe(view);$('fieldLabel').textContent=view.label;$('sceneMeta').textContent=view.meta;$('sceneTitle').textContent=current.scene.kind==='nozzleJet'&&['matched','no-flow'].includes(current.scene.status)?current.result.regime:['jet','nozzleJet'].includes(current.scene.kind)?current.scene.title:current.result.simpleCorner?(current.result.cornerKind==='oblique'?'Compression ramp · oblique shock':'Expansion corner · Prandtl–Meyer fan'):current.scene.kind==='cone'?'Cone · axisymmetric flow':current.result.bodyLab?(current.result.bodyComparison?'Wedge vs cone':'Wedge · flow at incidence'):current.result.comparison?'Shock–Expansion vs MOC':current.id==='wall'&&current.result.tracking?'Wave propagation and reflections':current.id==='wall'&&current.result.interaction?'Wave interaction and slip line':current.id==='wall'&&current.result.moc?'Characteristic field':current.id==='airfoil'?'Surface pressure coefficient':current.scene.kind==='coneDetached'?'Detached shock':current.id==='balances'?'Control volume · endpoint states':current.id==='nozzle'?current.result.regime:['oblique','expansion'].includes(current.id)?'Analytical contours':'Analytical field';const tools=$('fieldControls');tools.hidden=!view.field||current.id==='normal'||(['rayleigh','fanno','heat-friction'].includes(current.id)&&!current.result.longitudinal?.length);$('sceneTitle').hidden=true;$('fieldLabel').parentElement.hidden=true;$('fieldLabel').textContent='';$('sceneMeta').textContent='';if(view.field){$('fieldControls').querySelector('.field-scale').style.display=view.field.showScale===false?'none':'';fieldQuantity=view.field.quantity;for(const o of $('fieldQuantity').options)o.hidden=!view.field.options.includes(o.value);$('fieldQuantity').value=fieldQuantity;$('fieldQuantity').querySelector('[value="cp"]').textContent=current.id==='airfoil'?'Pressure coefficient Cₚ':'Surface pressure coefficient Cₚ';setCoefficientText($('fieldMin'),`${figureValue(view.field.min,view.field.units)} ${valueUnit(view.field.units)}`.trimEnd());setCoefficientText($('fieldMax'),`${figureValue(view.field.max,view.field.units)} ${valueUnit(view.field.units)}`.trimEnd());$('fieldControls').querySelector('.field-ramp').style.background=view.field.palette?`linear-gradient(to right,${view.field.palette.join(',')})`:'';setCoefficientText($('fieldScaleLabel'),`${labelWithRatio(view.field.label,view.field.units)} · ${view.field.note}`);}}
function bindFieldProbe(view){
 const box=$('fieldProbe'),scene=$('scene'),svg=scene.querySelector('svg');clearTouchProbe(box);box.hidden=true;scene.onpointermove=null;scene.onpointerdown=null;scene.onpointerleave=null;scene.onpointercancel=null;if(fieldQuantity==='schlieren')return;
 if(view.probe&&svg){
  const hide=()=>box.hidden=true;
  const inspect=e=>{
   const matrix=svg.getScreenCTM();
   if(!matrix)return hide();
   const point=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
   const sample=view.probe(point.x,point.y);
   if(!sample)return hide();
   const {label,units}=view.field;
   const dimensional=units==='kPa'||units==='kg/m³';
   const value=(view.probeValueOnly||dimensional)?measure(sample.value,units,6):units==='°'?`${fmt(sample.value,6)}°`:fmt(sample.value,6);
   box.innerHTML=`<strong>${propertyLabelHTML(label,units)} = ${value}</strong>
    ${sample.method?`<div>${sample.method}</div>`:''}
    ${Number.isFinite(sample.x)?`<div>x = ${measure(sample.x,'m',5)} · y = ${measure(sample.y,'m',5)}</div>`:''}`;
   box.hidden=false;
   const bounds=box.getBoundingClientRect();
   box.style.left=Math.max(8,Math.min(innerWidth-bounds.width-8,e.clientX+16))+'px';
   box.style.top=Math.max(8,Math.min(innerHeight-bounds.height-8,e.clientY+16))+'px';
  };
  bindProbePointer(scene,box,inspect,hide);return;
 }
 if((current?.scene.kind==='airfoil'||current?.scene.wallReflection||current?.scene.ramjet||current?.scene.tracking||current?.scene.moc?.fitted)&&svg){
  const hide=()=>box.hidden=true;
  const inspect=e=>{const matrix=svg.getScreenCTM();if(!matrix)return hide();const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const at=pt.matrixTransform(matrix.inverse()),q=view.section?view.section(at.x,at.y):at,v=q&&(current.scene.kind==='airfoil'?probeAirfoilField:current.scene.wallReflection?probeWedgeWall:current.scene.ramjet?probeInlet:current.scene.moc?.fitted?probeFittedMOC:probeTracking)(current.scene,q.x,q.y);if(!v)return hide();box.innerHTML=current.scene.kind==='airfoil'?`<strong>${v.region==='Expansion fan'?'Expansion fan':'Region '+v.region}</strong>`:'';box.innerHTML+=`<strong>${current.scene.kind==='airfoil'?(v.approximate?'Schematic overlap state · interactions neglected':'Local analytical flow state'):`${trackingCoordinate(current.result,'x',v.x,n=>measure(n,'m',5),n=>fmt(n,5))} · ${trackingCoordinate(current.result,'y',v.y,n=>measure(n,'m',5),n=>fmt(n,5))}`}</strong><dl>${[...(current.scene.kind==='airfoil'?[['Cp',(v.p-current.result.freestream.p)/current.result.q]]:[]),['Mach M',v.M],['p (kPa)',v.p/1000],['T (K)',v.T],['ρ (kg/m³)',v.rho],['u (m/s)',v.u],['θ (°)',v.theta*180/Math.PI]].map(displayProbe).map(([label,value])=>`<div><dt>${coefficientHTML(label)}</dt><dd>${fmt(value,6)}</dd></div>`).join('')}</dl>`;box.hidden=false;const bounds=box.getBoundingClientRect();box.style.left=Math.max(8,Math.min(innerWidth-bounds.width-8,e.clientX+16))+'px';box.style.top=Math.max(8,Math.min(innerHeight-bounds.height-8,e.clientY+16))+'px';};
  bindProbePointer(scene,box,inspect,hide);return;
 }
 if(!['cone','wedge','bodyCompare'].includes(current?.scene.kind)||!svg)return;
 const hide=()=>{box.hidden=true;$('fieldProbePoint')?.setAttribute('visibility','hidden');};
 const inspect=e=>{
  const matrix=svg.getScreenCTM();if(!matrix)return hide();const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(matrix.inverse()),at=view.section?view.section(q.x,q.y):q,v=at&&probeBody(current.scene,current.inputs,at.x,at.y);if(!v)return hide();
  box.innerHTML=`<strong>θ = ${fmt(v.theta,5)}°</strong><dl>${[['Mach M',v.M],['p (kPa)',v.p*(current.inputs.p1??101)],['T (K)',v.T*(current.inputs.T1??300)],['p/p∞',v.p],['T/T∞',v.T],['ρ/ρ∞',v.rho],['u/u∞',v.u]].map(displayProbe).map(([label,value])=>`<div><dt>${label}</dt><dd>${fmt(value,6)}</dd></div>`).join('')}</dl>`;
  box.hidden=false;const bounds=box.getBoundingClientRect();box.style.left=Math.max(8,Math.min(innerWidth-bounds.width-8,e.clientX+16))+'px';box.style.top=Math.max(8,Math.min(innerHeight-bounds.height-8,e.clientY+16))+'px';
  const dot=$('fieldProbePoint');if(dot){dot.setAttribute('cx',q.x);dot.setAttribute('cy',q.y);dot.setAttribute('visibility','visible');}
 };
 bindProbePointer(scene,box,inspect,hide);
}
$('fieldQuantity').onchange=()=>{fieldQuantity=$('fieldQuantity').value;renderScene();};
$('nozzleMocCharacteristics').onchange=$('streamlines').onchange=renderScene;
let profileTimeFraction=.5;
function profileDuration(result){return result.end??result.catchTime??1;}
function currentPlotTime(){
 const r=current.result;
 if(!r.twoStagePiston&&!r.valveClosure&&!r.finiteTube)return sceneTime;
 return Math.max(r.finiteTube?0:.01,profileTimeFraction)*profileDuration(r);
}
function syncProfileTime(){
 const r=current.result,timeInput=$('unsteadyProfileTime');
 const end=profileDuration(r)*1000;
 timeInput.min=r.finiteTube?0:.01*end;
 timeInput.max=end;
 syncDecimalValue(timeInput,currentPlotTime()*1000);
}
function calculatorChartView(original){
 const mode=calculatorMode(current),xSelect=$('plotXAxis'),setupSelect=$('plotSetup');
 const selectedSetup=calculatorSetupSelections.get(mode);
 const cone=mode===calculatorModes.conical;
 const angle=cone?(current.result.relations?.coneAngle??(current.inputs.calculatorConeGiven===conicalInputs.cone?current.inputs.calculatorConeAngle:null)):null;
 const gamma=current.gas.gamma;
 const families=[];
 if(original.length)families.push({
  name:'profile',key:parameterAxis,label:cone?'Local profile at the current cone':'Flow deflection at fixed M₁',plots:original,
 });
 if(mode===calculatorModes.oblique&&current.result.upstreamMachPlots?.length)families.push({
  name:'oblique-mach',key:obliqueMachAxis,axisLabel:'Upstream Mach number M₁',label:'Vary M₁ at fixed flow deflection',
  plots:current.result.upstreamMachPlots,
 });
 if(cone){
  if(angle>0&&angle<70)families.push(conePlotFamily(
   'cone-mach',coneFreestreamAxis,'Freestream Mach number M₁','Vary M₁ at fixed cone half-angle',
   {thetaCone:Number(angle.toFixed(7)),gamma},
  ));
  families.push(conePlotFamily(
   'cone-angle',coneAngleAxis,'Cone half-angle θ꜀ (°)','Vary cone half-angle at fixed M₁',
   {mach:current.inputs.M,gamma},
  ));
 }
 const family=families.find(f=>f.name===selectedSetup)??families[0];
 if(!family){
  xSelect.replaceChildren();
  setupSelect.replaceChildren();
  return {plots:[],showAxis:false};
 }
 calculatorPlotFamily=mode+':'+family.name;
 setupSelect.replaceChildren(...families.map(({label,name})=>new Option(label,name)));
 setupSelect.value=family.name;
 const originalAxes=calculatorXAxisOptions(family.plots);
 const axes=family.axisLabel?[{key:family.key,label:family.axisLabel},...originalAxes.slice(1)]:originalAxes;
 const selected=calculatorXSelections.get(calculatorPlotFamily);
 const axis=axes.some(option=>option.key===selected)?selected:family.key;
 xSelect.replaceChildren(...axes.map(({label,key})=>new Option(frictionText(label),key)));
 xSelect.value=axis;
 if(family.request&&!family.state){
  coneSweeps.set(family.name,{key:family.request.coneSweep});
  worker.postMessage(family.request);
 }
 const note=family.state?.error?'The conical sweep could not be calculated for these inputs.':
  family.state?.plots?'No weak attached-shock curves are available over this range.':
  'Computing the conical sweep…';
 return {plots:calculatorPlotsOnAxis(family.plots,axis),showAxis:true,showSetup:families.length>1,note};
}
function conePlotFamily(name,key,axisLabel,label,inputs){
 const coneSweep=name+':'+Object.values(inputs).join(':');
 const request={coneSweep,...inputs};
 const stored=coneSweeps.get(name),state=stored?.key===coneSweep?stored:null;
 return {name,key,axisLabel,label,request,state,plots:state?.plots??[]};
}
function receiveConeSweep(data){
 const name=data.coneSweep.split(':')[0];
 if(data.coneSweep!==coneSweeps.get(name)?.key)return;
 coneSweeps.set(name,{key:data.coneSweep,plots:data.plots,error:data.error});
 if(current?.id==='foundations'&&calculatorMode(current)===calculatorModes.conical)updatePlotChoices();
}
function experimentChartView(original,fixedAxes){
 const selected=experimentXSelections.get(id);
 const setups=experimentPlotSetups(original).map(setup=>({...setup,axes:experimentXAxisOptions(setup.plots)}));
 const preferred=original.find(o=>o.key===plotSelection[id])??setups[0]?.plots[0]??original[0];
 const setup=setups.find(s=>s.axes.some(o=>o.key===selected))??setups.find(s=>s.plots.includes(preferred));
 const plots=setup?.plots??original;
 const axes=fixedAxes?[]:setup?.axes??experimentXAxisOptions(original);
 const preferredPlot=plots.includes(preferred)?preferred:plots[0];
 activeExperimentXAxis=axes.some(o=>o.key===selected)?selected:preferredPlot&&plotCoordinateAxis(preferredPlot);
 const setupSelect=$('plotSetup');
 setupSelect.replaceChildren(...setups.map(({key,label})=>new Option(frictionText(label),key)));
 if(setup)setupSelect.value=setup.key;
 const options=axes.map(({key,label})=>new Option(frictionText(label.split(' · ').map(s=>unitView.axisLabel(s)).join(' · ')),key));
 const xSelect=$('plotXAxis');
 xSelect.replaceChildren(...options);
 xSelect.value=activeExperimentXAxis??'';
 return {plots:experimentPlotsOnAxis(plots,activeExperimentXAxis),showAxis:axes.length>0,
  showSetup:setups.length>1,showTrackingStation:setup?.key==='channel-section'};
}
function updatePlotChoices(){
 const isCalculator=current.id==='foundations';
 const optionalSurface=current.id==='airfoil'&&current.result.models.some(model=>current.result[model].status==='ok')
  ||current.id==='cone'&&current.inputs.bodyGeometry==='Wedge'&&current.result.wedge?.faces.some(face=>face.surface);
 const surfaceToggle=$('surfacePlotToggle'),surfaceOpen=surfacePlotsEnabled.has(current.id);
 surfaceToggle.hidden=!optionalSurface;
 surfaceToggle.textContent=surfaceOpen?'Hide flow plots':'Plot flow properties';
 surfaceToggle.setAttribute('aria-expanded',String(surfaceOpen));
 const original=flowPlots(current,currentPlotTime());
 const fixedAxes=isCustomWall(current);
 const view=isCalculator?calculatorChartView(original):experimentChartView(original,fixedAxes);
 chartChoices=view.plots.map(unitView.plot);
 const select=$('plotQuantity'),label=$('plotYAxisLabel'),xSelect=$('plotXAxis');
 const showAxis=view.showAxis;
 $('plotSetupControls').hidden=!view.showSetup;
 xSelect.hidden=$('plotXAxisLabel').hidden=!showAxis;
 xSelect.parentElement.classList.toggle('chart-axes',showAxis);
 label.textContent='Vertical axis (Y)';
 select.setAttribute('aria-label',label.textContent);
 $('chartPlay').hidden=!current.result.finiteTube;
 $('unsteadyProfileTimeLabel').hidden=true;
 $('chart').closest('.chart-card').hidden=!chartChoices.length&&!showAxis;
 const trackingStation=$('value-trackingStation')?.closest('.input-group');
 if(trackingStation){
  trackingStation.hidden=!view.showTrackingStation;
  $('profileStationControls').hidden=Array.from($('profileStationControls').children).every(group=>group.hidden);
 }
 if(!chartChoices.length){
  select.replaceChildren();select.hidden=label.hidden=true;
  $('chart').innerHTML='';$('legend').innerHTML='';
  $('chartTitle').textContent='Property map';$('plotNote').hidden=false;setCoefficientText($('plotNote'),view?.note??'');
  $('chartActions').hidden=true;displayedChart=null;
  return;
 }
 select.replaceChildren(...chartChoices.map(o=>new Option(coefficientText(o.chart.heatmap?`${o.chart.ylabel} · ${o.label}`:o.label),o.key)));
 const preferred=isCalculator?calculatorYSelections.get(calculatorPlotFamily):plotSelection[id];
 plotSelection[id]=chartChoices.find(o=>o.key===preferred)?.key??chartChoices[0].key;
 select.value=plotSelection[id];
 select.hidden=label.hidden=fixedAxes;
 renderSelectedPlot();
}
function renderSelectedPlot(){
 const box=$('chartProbe');clearTouchProbe(box);box.hidden=true;
 if(!current)return;
 $('expandNozzleWallLabel').hidden=id!=='nozzle-design'||plotSelection[id]!==nozzleWallPlotKey;
 const profile=id==='tube'&&(plotSelection[id]??'').startsWith('tube-profile-');
 $('unsteadyProfileTimeLabel').hidden=!(current.result.finiteTube||profile&&(current.result.twoStagePiston||current.result.valveClosure));
 if(!$('unsteadyProfileTimeLabel').hidden){
  syncProfileTime();
  if(!current.result.finiteTube){
   const control=$('unsteadyProfileTime');
   $('unsteadyTimeReadout').textContent=`Range ${fmt(Number(control.min),6)}–${fmt(Number(control.max),6)} ms`;
  }
 }
 if(profile){
  const refreshed=experimentPlotsOnAxis(flowPlots(current,currentPlotTime()),activeExperimentXAxis);
  if(!refreshed.some(o=>o.key===plotSelection[id])){updatePlotChoices();return;}
  chartChoices=refreshed.map(unitView.plot);
 }
 const option=chartChoices.find(o=>o.key===plotSelection[id])??chartChoices[0];
 if(!option){
  displayedChart=null;
  $('chartActions').hidden=true;
  $('chart').innerHTML='';$('legend').innerHTML='';
  $('chartTitle').textContent=current.id==='airfoil'?'No accepted surface profile':'No attached-flow profile';
  $('plotNote').textContent='';
  return;
 }
 displayedChart=option.chart;
 const chart=chartSVG(displayedChart);
 setCoefficientText($('chartTitle'),displayedChart.title);
 $('chart').innerHTML=chart.svg;$('legend').innerHTML=frictionHTML(chart.legend);
 $('chartActions').hidden=!chart.svg;
 $('chartExports').querySelector('[data-format="xlsx"]').hidden=!!displayedChart.heatmap;
 const note=option.note===rayleighDistributionNote?'':option.note;
 setCoefficientText($('plotNote'),[unitView.text(option.conditions),note].filter(Boolean).join(' '));
 if(option.formula){
  const formula=document.createElement('div');
  formula.className='plot-formula';setCoefficientText(formula,option.formula);
  $('plotNote').append(formula);
 }
 bindProbe(chart.axis);updateFiniteTimeCursor();
}
function updateFiniteTimeCursor(){
 if(!current?.result.finiteTube)return;
 const r=current.result,time=finiteTubeFrame(r,currentPlotTime()).time;
 const scale=r.end>=1?1:1000,unit=r.end>=1?'s':'ms';
 const selected=formatResult(time*scale),end=formatResult(r.end*scale);
 $('unsteadyTimeReadout').textContent=`${selected} / ${end} ${unit}`;
 const cursor=$('finiteTimeCursor'),hit=$('chartHit');
 if(!cursor||!hit)return;
 const transposed=displayedChart?.heatmap?.transposed;
 const coordinate=transposed?'x':'y',span=transposed?'width':'height';
 const position=Number(hit.getAttribute(coordinate))+Number(hit.getAttribute(span))*(transposed?time/r.end:1-time/r.end);
 cursor.setAttribute(coordinate+'1',position);cursor.setAttribute(coordinate+'2',position);
}
function showFiniteTime(){
 renderScene();
 if((plotSelection[id]??'').startsWith('tube-profile-'))renderSelectedPlot();
 else {syncProfileTime();updateFiniteTimeCursor();}
}
$('unsteadyProfileTime').onfocus=()=>{if(animation&&current?.result.finiteTube)stopAnimation();};
bindDecimalEdit($('unsteadyProfileTime'),value=>{
 if(!current)return;
 const control=$('unsteadyProfileTime');
 profileTimeFraction=Math.max(Number(control.min),Math.min(Number(control.max),value))/Number(control.max);
 if(current.result.finiteTube){stopAnimation();showFiniteTime();}
 else renderSelectedPlot();
});
$('plotSetup').onchange=event=>{
 if(!current)return;
 if(current.id==='foundations')calculatorSetupSelections.set(calculatorMode(current),event.target.value);
 else{
  const setup=experimentPlotSetups(flowPlots(current,currentPlotTime())).find(s=>s.key===event.target.value);
  if(!setup)return;
  const first=setup.plots[0];
  plotSelection[id]=first.key;
  experimentXSelections.set(id,plotCoordinateAxis(first));
 }
 updatePlotChoices();
};
$('plotXAxis').onchange=event=>{
 if(!current)return;
 if(id==='foundations')calculatorXSelections.set(calculatorPlotFamily,event.target.value);
 else experimentXSelections.set(id,event.target.value);
 updatePlotChoices();
};
$('surfacePlotToggle').onclick=()=>{
 if(!current)return;
 if(surfacePlotsEnabled.has(id))surfacePlotsEnabled.delete(id);
 else surfacePlotsEnabled.add(id);
 updatePlotChoices();
};
$('plotQuantity').onchange=()=>{
 plotSelection[id]=$('plotQuantity').value;
 if(id==='foundations')calculatorYSelections.set(calculatorPlotFamily,plotSelection[id]);
 renderSelectedPlot();
};
expandNozzleWall.onchange=updatePlotChoices;
let touchedProbe;
function clearTouchProbe(box){
 if(!touchedProbe||box&&touchedProbe.box!==box)return;
 const {hide}=touchedProbe;
 touchedProbe=null;
 hide();
}
document.addEventListener('pointerdown',e=>{
 if(touchedProbe&&!touchedProbe.target.contains(e.target))clearTouchProbe();
},true);
function bindProbePointer(target,box,inspect,hide){
 const dismiss=()=>{
  if(touchedProbe?.target===target)touchedProbe=null;
  hide();
 };
 const read=e=>{
  if(touchedProbe&&touchedProbe.target!==target)clearTouchProbe();
  inspect(e);
  if(e.pointerType==='touch'&&!box.hidden)touchedProbe={target,box,hide};
  else if(touchedProbe?.target===target)touchedProbe=null;
 };
 target.onpointermove=read;target.onpointerdown=read;target.onpointercancel=dismiss;
 target.onpointerleave=e=>{if(e.pointerType!=='touch')dismiss();};
}
function bindProbe(a,root=$('chart'),data=displayedChart,prefix='',box=$('chartProbe')){
 clearTouchProbe(box);
 const local=k=>root.querySelector('[id="'+prefix+k+'"]');
 const hit=local('chartHit'),svg=hit?.ownerSVGElement;box.hidden=true;if(!hit||!a)return;
 const hide=()=>{
  box.hidden=true;local('cursorLine')?.setAttribute('opacity','0');local('cursorPoint')?.setAttribute('opacity','0');
 };
 const inspect=e=>{
  const matrix=svg.getScreenCTM();if(!matrix)return hide();const pt=svg.createSVGPoint();pt.x=e.clientX;pt.y=e.clientY;const q=pt.matrixTransform(matrix.inverse()),v=chartProbePoint(data,a,q.x,q.y);if(!v)return hide();
  const axes=`${data.xlabel}: ${fmt(v.x,6)}\n${data.ylabel}: ${fmt(v.y,6)}`;
  const text=v.field?`${axes}\n${v.field.label}: ${fmt(v.field.value)} ${v.field.unit}`:(data.series.length>1?v.name+'\n':'')+axes;
  setCoefficientText(box,text);box.hidden=false;
  const bounds=box.getBoundingClientRect();box.style.left=Math.max(8,Math.min(innerWidth-bounds.width-8,e.clientX+15))+'px';box.style.top=Math.max(8,Math.min(innerHeight-bounds.height-8,e.clientY+15))+'px';
  const line=local('cursorLine');line.setAttribute('x1',v.cx);line.setAttribute('x2',v.cx);line.setAttribute('opacity','1');const dot=local('cursorPoint');dot.setAttribute('cx',v.cx);dot.setAttribute('cy',v.cy);dot.setAttribute('opacity','1');
 };
 bindProbePointer(hit,box,inspect,hide);
}
function exportFilename(control,defaultStem,extension){
 const input=control.closest('.export-disclosure')?.querySelector('.export-filename input');
 let stem=(input?.value??'').trim()
  .replace(/\.(?:csv|json|xlsx|svg|png)$/i,'')
  .replace(/[<>:"/\\|?*\u0000-\u001f]/g,'_')
  .replace(/^[.\s]+|[.\s]+$/g,'');
 if(/^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(stem))stem='_'+stem;
 return (stem||defaultStem)+'.'+extension;
}
function download(name,text,type){
 // The UTF-8 BOM lets Excel recognize Unicode symbols on direct CSV open.
 const isCsv=type==='text/csv';
 const blob=new Blob(isCsv?['\uFEFF',text]:[text],{type:isCsv?'text/csv;charset=utf-8':type});
 const url=URL.createObjectURL(blob);
 const anchor=document.createElement('a');
 anchor.href=url;
 anchor.download=name;
 anchor.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function addDataExport(box,section,getData,{after,displayed=false,summary='Export data'}={}){
 const disclosure=document.createElement('details');
 disclosure.className='result-actions export-disclosure';
 disclosure.innerHTML='<summary>'+summary+'</summary><div><label class="export-filename">File name <input type="text" maxlength="160" autocomplete="off" placeholder="Default name"></label><button type="button" data-format="json">JSON ↓</button><button type="button" data-format="csv">CSV ↓</button></div>';
 disclosure.onclick=e=>{
  const format=e.target.dataset.format;
  if(!format||incompleteDecimalControl||disclosure.closest('[hidden]'))return;
  const name=exportFilename(e.target,`compressible-flow-${id}-${section}`,format);
  const data=getData();
  if(displayed){
   if(format==='json')download(name,JSON.stringify(data,null,2),'application/json');
   else download(name,[data.columns,...data.rows].map(row=>row.map(csvCell).join(',')).join('\n'),'text/csv');
   return;
  }
  const converted=unitView.exportData(data);
  if(format==='json'){download(name,JSON.stringify(converted,null,2),'application/json');return;}
  const rows=Object.entries(converted).flatMap(([group,items])=>Array.isArray(items)?items.map(item=>({group,...item})):[{group,...items}]);
  const columns=[...new Set(rows.flatMap(Object.keys))];
  download(name,[columns,...rows.map(row=>columns.map(key=>row[key]))].map(row=>row.map(csvCell).join(',')).join('\n'),'text/csv');
 };
 if(after)after.after(disclosure);
 else box.append(disclosure);
}
const csvCell=value=>'"'+String(value==null?'':typeof value==='object'?JSON.stringify(value):value).replaceAll('"','""')+'"';
function displayedText(cell,{skipSmall=false}={}){
 if(!cell)return '';
 if(cell.dataset?.exactValue!==undefined)return cell.dataset.exactValue;
 return [...cell.childNodes].map(node=>{
  if(node.nodeType===Node.TEXT_NODE)return exactOutputText.get(node)??node.textContent;
  if(node.nodeType!==Node.ELEMENT_NODE)return '';
  if(skipSmall&&node.tagName==='SMALL')return '';
  const text=displayedText(node,{skipSmall});
  if(!text)return '';
  if(node.tagName==='SUB')return /^[-+0-9]+$/.test(text)
   ?[...text].map(c=>'₀₁₂₃₄₅₆₇₈₉₋₊'['0123456789-+'.indexOf(c)]).join('')
   :'_'+text;
  if(node.tagName==='SUP')return '^'+text;
  return node.tagName==='SMALL'||node.tagName==='SPAN'?' '+text+' ':text;
 }).join('').replace(/\s+/g,' ').trim();
}
function displayedRows(element){
 if(element.tagName==='TABLE'){
  const rows=[...element.rows].map(row=>[...row.cells].map(displayedText));
  return {columns:rows[0]??[],rows:rows.slice(1)};
 }
 if(element.tagName==='DL'){
  return {columns:['Property','Value'],rows:[...element.querySelectorAll('dt')].map(term=>[
   displayedText(term),displayedText(term.nextElementSibling)
  ])};
 }
 return {columns:['Property','Value','Unit'],rows:[...element.querySelectorAll('.result-row')].map(row=>{
  const value=row.querySelector('.result-value');
  const unit=displayedText(value.querySelector('small'));
  return [displayedText(row.querySelector('.result-label')),displayedText(value,{skipSmall:true}),unit];
 })};
}
function addDisplayedExports(root,section){
 if(root.closest('[hidden]'))return;
 const items=root.querySelectorAll('table, dl.isentropic-grid, dl.tube-plot-values, .shock-state > dl, [data-output-group]');
 for(const [index,element] of [...items].entries()){
  const table=element.tagName==='TABLE';
  const group=element.hasAttribute('data-output-group');
  if(table?element.rows.length<2:!element.querySelector(group?'.result-row':'dt'))continue;
  const after=group?null:element.closest('.region-table-scroll, .airfoil-scroll, .shock-table-wrap, .flow-relations-scroll')??element;
  const sibling=after?.nextElementSibling;
  if(sibling?.matches('.export-disclosure')||group&&element.querySelector(':scope > .export-disclosure'))continue;
  addDataExport(group?element:root,items.length===1?section:section+'-'+(index+1),
   ()=>displayedRows(element),{after,displayed:true,summary:table?'Export table':'Export data'});
 }
}
function renderOutputExports(){
 const outputs={
  calculatorTablePanel:'flow-properties',isentropicPanel:'calculator-results',
  regionTablePanel:'region-properties',airfoilPanel:'airfoil-results',airfoilWavePanel:'wave-properties',
  trackingEventPanel:'interaction-results',shockResults:'shock-states',balancePanel:'balance-terms',
  results:'computed-results',tubePlotResults:'wave-results'
 };
 for(const [key,name] of Object.entries(outputs))addDisplayedExports($(key),name);
}
$('exportJson').onclick=()=>{
 if(!current||incompleteDecimalControl)return;
 const {id,model,checks,notice,version}=current;
 const rows=csvDataRows(current);
 const data={id,model,checks,notice,version,rows,solverUnitSystem:'SI',
  displayUnitSystem:unitView.system==='US'?'US Customary':'SI',displayRows:rows.map(unitView.row),
  exportedAt:new Date().toISOString()};
 download(exportFilename($('exportJson'),`compressible-flow-${id}`,'json'),JSON.stringify(data,null,2),'application/json');
};
$('exportCsv').onclick=()=>{if(!current||incompleteDecimalControl)return;download(exportFilename($('exportCsv'),`compressible-flow-${id}`,'csv'),'property,value,unit\n'+csvDataRows(current).map(unitView.row).map(r=>[r.label,r.value??'',r.unit].map(csvCell).join(',')).join('\n'),'text/csv');};

function selectNozzleExamplePlot(){
 plotSelection.nozzle=inputs.bookExample==='10-2'?'nozzle-M':'nozzle-p';
}
function selectNozzleInputs(selection){
 inputs=defaults('nozzle',selection);
 experimentXSelections.delete(id);
 sweepPositioned=true;
 sweepFinished=false;
 selectNozzleExamplePlot();
}
function loadNozzleExample(selection){
 stopSweep();
 clearTimeout(timer);
 selectNozzleInputs(selection);
 renderInputs();
 solve();
}
$('reset').onclick=()=>{if(id==='nozzle'){loadNozzleExample(aiView.mode(id)!=='analytical'&&!aiExampleAllowed(id,inputs.bookExample)?{bookExample:aiNozzleExample.value}:inputs);return;}if(id==='tube'){openTubeExperiment(inputs.unsteadyExperiment);return;}stopSweep();clearTimeout(timer);sweepPositioned=false;sweepFinished=false;inputs=defaults(id,inputs);renderInputs();solve();};
$('pin').onclick=()=>{if(!current||incompleteDecimalControl||current.result.endPreview)return;pinned={id,inputs:{...inputs},rows:current.rows.map(x=>({...x}))};try{localStorage.setItem('gdvl-pinned',JSON.stringify(pinned));}catch{}renderCompare();};
try{pinned=JSON.parse(localStorage.getItem('gdvl-pinned'));}catch{}
function renderCompare(){let box=$('comparison');if(!current||!pinned||pinned.id!==id){box.hidden=true;return;}box.hidden=false;box.innerHTML='<b>Pinned / current</b><table><tr><th>Property</th><th>Pinned</th><th>Current</th></tr>'+current.rows.map((r,i)=>`<tr><td>${propertyLabelHTML(r.label,r.unit)}</td><td>${displayValue(pinned.rows.find(v=>v.label===r.label&&v.unit===r.unit)?.value,r.unit)}</td><td>${displayValue(r.value,r.unit)} ${valueUnitHTML(r.unit,r)}</td></tr>`).join('')+'</table><button class="text-btn" id="clearPin">Clear comparison</button>';addDisplayedExports(box,'comparison');$('clearPin').onclick=()=>{pinned=null;try{localStorage.removeItem('gdvl-pinned');}catch{}renderCompare();};}
function syncChartPlay(){
 const button=$('chartPlay');
 button.hidden=!current?.result.finiteTube;
 button.textContent=animation?'Ⅱ Pause':'▶ Play';
 button.setAttribute('aria-pressed',String(animation));
}
function stopAnimation(){animation=false;syncChartPlay();cancelAnimationFrame(frame);$('scene').classList.remove('animating');$('animate').textContent=current?.result.finiteTube?'▶ Play':'▶ Animate';$('animate').setAttribute('aria-pressed','false');}
function playFiniteTube(){
 const from=profileTimeFraction>=1?0:profileTimeFraction;
 profileTimeFraction=from;showFiniteTime();
 let start, previous=from;
 const tick=timestamp=>{
  if(!animation)return;
  start??=timestamp;
  const fraction=Math.min(1,from+(timestamp-start)/6000);
  if(fraction===1||fraction-previous>=1/120){
   profileTimeFraction=fraction;previous=fraction;showFiniteTime();
  }
  if(fraction<1)frame=requestAnimationFrame(tick);
  else stopAnimation();
 };
 frame=requestAnimationFrame(tick);
}
$('animate').onclick=()=>{if(id==='nozzle'){toggleSweep();return;}if(!current)return;if(animation){stopAnimation();return;}if(matchMedia('(prefers-reduced-motion: reduce)').matches){$('notice').hidden=false;$('notice').textContent='Animation is paused because your system prefers reduced motion.';return;}animation=true;syncChartPlay();$('scene').classList.add('animating');$('animate').textContent='Ⅱ Pause';$('animate').setAttribute('aria-pressed','true');if(current.result.finiteTube){playFiniteTube();return;}if(id==='tube'){const tick=t=>{if(!animation)return;if(t-lastFrame>45){lastFrame=t;sceneTime=.00012+(t%6000)/6000*.00188;renderScene();if((plotSelection[id]??'').startsWith('tube-profile-'))renderSelectedPlot();}frame=requestAnimationFrame(tick);};frame=requestAnimationFrame(tick);}else{$('notice').hidden=false;$('notice').textContent='Moving tracers illustrate flow direction only; they are not time-resolved particle trajectories.';}};
$('chartPlay').onclick=()=>{$('animate').onclick();};
let sweepPlaying=false,sweepTimer=null,sweepPositioned=false,sweepAtEnd=false,sweepDelay=100,sweepFinished=false,solvePending=false,sweepPlanCache=null,sweepPlanKey='';
function getSweepPlan(){
 const key=JSON.stringify([id,aiView.mode(id),inputs.ductProblem,inputs.fannoSystemSolve,inputs.systemAreaRatio,inputs.nozzleContraction,inputs.nozzleLength,inputs.ductLength,inputs.ductSection,inputs.ductWidth,inputs.ductHeight,inputs.lambda,inputs.frictionInput,inputs.hydraulicDiameter,inputs.frictionFactor,inputs.frictionConvention,inputs.reservoirT0,inputs.nozzleType,inputs.areaRatio,inputs.contractionRatio,inputs.MIn,inputs.sonicBranch,inputs.outletCondition,inputs.gamma]);
 if(key!==sweepPlanKey||!sweepPlanCache){sweepPlanKey=key;try{sweepPlanCache=id==='fanno'?fannoPressurePlan(inputs):aiView.mode(id)!=='analytical'?aiNozzleSweepPlan(inputs):pressureSweepPlan(inputs);}catch(e){sweepPlanCache={enabled:false,min:.001,max:1,milestones:[],message:e.message};}}
 return sweepPlanCache;
}
function sweepInputRange(plan){
 return id==='fanno'?{min:0,max:1,enabled:true}:plan;
}
function syncDecimalValue(control,value){
 if(!control)return;
 const raw=String(value);
 const bound=Object.hasOwn(control.dataset,'decimalInput');
 if(bound)control.dataset.decimalValue=raw;
 const text=bound?formatInput(value):raw;
 if(!control.dataset.decimalDraft&&control.value!==text)control.value=text;
}
function syncSweep(){
 const active=id==='nozzle'&&inputs.nozzleSolve===nozzleSolveModes[0]&&!nozzleUsesFlowRegime(inputs)&&!nozzleUsesInletMach(inputs)||
  id==='fanno'&&inputs.ductProblem===fannoSystemMode&&inputs.fannoCondition===fannoConditions[0];
 const box=$('nozzleSweep');box.hidden=!active;$('animate').hidden=id!=='tube'&&(id!=='nozzle'||!active);if(!active)return;
 const plan=getSweepPlan(),ratio=id==='fanno'&&current?.result.fullSystem&&(inputs.fannoCondition!==fannoConditions[0]||inputs.fannoSystemSolve!==fannoSolves[0])?current.result.backRatio:inputs.backRatio,position=Number.isFinite(ratio)?ratio:plan.min;
 const range=sweepInputRange(plan);
 for(const key of ['pressureScrub','pressureSlider']){
  const control=$(key);
  control.min=range.min;
  control.max=range.max;
  syncDecimalValue(control,position);
  control.disabled=!range.enabled;
 }
 $('sweepMin').textContent=fmt(range.min,5);$('sweepMax').textContent=fmt(range.max,6);
 $('sweepPlay').disabled=!plan.enabled;$('sweepPlay').textContent=sweepPlaying?'Ⅱ Pause':'▶ Play sweep';$('sweepPlay').setAttribute('aria-pressed',String(sweepPlaying));$('sweepRestart').disabled=!plan.enabled;
 $('sweepEnable').hidden=!plan.canEnable;
 const pressureInputNote=id==='nozzle'&&nozzleUsesAbsoluteBackPressure(inputs)?' Changing the ratio or running the sweep selects pressure-ratio input.':'';
 $('sweepAvailability').textContent=(sweepFinished?'Sweep complete. ':'')+plan.message+pressureInputNote;
 const signature=JSON.stringify(plan.milestones);if($('sweepJump').dataset.plan!==signature){$('sweepJump').innerHTML='<option value="">Choose a state…</option>'+plan.milestones.map(m=>`<option value="${m.pressure}">${m.label} · ${fmt(m.pressure,6)}</option>`).join('');$('sweepJump').dataset.plan=signature;}
 $('sweepJump').disabled=!plan.enabled;const mark=plan.milestones.find(m=>Math.abs(m.pressure-position)<1e-12);$('sweepJump').value=mark?String(mark.pressure):'';
 const state=$('sweepState');
 if(current&&current.id==='nozzle'){
  const r=current.result,external=r.external,title=external&&external.status!=='matched'?external.title:r.regime;
  state.textContent=`${title}${r.shockX!==null?` · xₛ/L = ${fmt(r.shockX,5)}`:''}`;
  state.insertAdjacentHTML('beforeend',backPressureHTML(` · pᵦ = ${measure(r.backPressure/1000,'kPa',6)}`));
 }else if(id==='fanno'&&current?.result.fullSystem){
  const r=current.result;
  state.textContent=`${r.regime}${r.shockX!==null?` · xₛ = ${measure(r.shockX,'m',5)}`:''}`;
  state.insertAdjacentHTML('beforeend',backPressureHTML(` · pᵦ = ${measure(r.backPressure/1000,'kPa',6)}`));
 }else state.textContent=plan.enabled?'Ready to vary back pressure.':plan.message;
}
function stopSweep(){sweepPlaying=false;clearTimeout(sweepTimer);sweepTimer=null;sweepAtEnd=false;if($('sweepPlay')){$('sweepPlay').textContent='▶ Play sweep';$('sweepPlay').setAttribute('aria-pressed','false');}}
function setSweepPressure(value){
 inputs.backRatio=value;
 if(id==='nozzle'&&nozzleUsesAbsoluteBackPressure(inputs)){
  inputs.nozzleBackPressureInput=nozzleBackPressureInputs.ratio;
  renderInputs();
 }
 if(id==='fanno'&&inputs.fannoCondition!==fannoConditions[0]){
  inputs.fannoCondition=fannoConditions[0];
  renderInputs();
 }
 syncDecimalValue($('value-backRatio'),value);
 syncSweep();
}
function requestSweepFrame(){
 if(!sweepPlaying)return;
 if(solvePending){sweepTimer=setTimeout(requestSweepFrame,50);return;}
 const plan=getSweepPlan(),direction=Number($('sweepDirection').value),speed=Number($('sweepSpeed').value);
 if(!plan.enabled){stopSweep();syncSweep();return;}
 const next=advancePressure(inputs.backRatio,plan,direction,(plan.max-plan.min)*.0035*speed);
 sweepAtEnd=next.ended;sweepDelay=next.milestone?Math.max(200,900/speed):100;
 setSweepPressure(next.pressure);solve({stream:true});
}
function continueSweep(){
 if(!sweepPlaying)return;
 if(sweepAtEnd){
  if(!$('sweepRepeat').checked){stopSweep();sweepFinished=true;syncSweep();return;}
  $('sweepDirection').value=String(-Number($('sweepDirection').value));sweepAtEnd=false;
 }
 clearTimeout(sweepTimer);sweepTimer=setTimeout(requestSweepFrame,sweepDelay);
}
function toggleSweep(){
 if(sweepPlaying){stopSweep();syncSweep();return;}
 const plan=getSweepPlan();if(!plan.enabled)return;
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){$('sweepAvailability').textContent='Reduced motion is enabled. Adjust the pressure ratio or jump to a flow regime to inspect each steady state.';return;}
 clearTimeout(timer);stopAnimation();const direction=Number($('sweepDirection').value),end=direction===1?plan.max:plan.min;
 if(!sweepPositioned||!Number.isFinite(inputs.backRatio)||Math.abs(inputs.backRatio-end)<1e-12)inputs.backRatio=direction===1?plan.min:plan.max;
 inputs.backRatio=Math.max(plan.min,Math.min(plan.max,inputs.backRatio));if(id==='nozzle'&&aiView.mode(id)==='analytical')inputs.nozzleView='Nozzle + external waves';if(id==='fanno')inputs.fannoCondition=fannoConditions[0];sweepPlaying=true;sweepPositioned=true;sweepFinished=false;sweepDelay=700;sweepAtEnd=false;renderInputs();setSweepPressure(inputs.backRatio);solve({stream:true});
}
$('sweepPlay').onclick=toggleSweep;
$('sweepRestart').onclick=()=>{stopSweep();clearTimeout(timer);sweepPositioned=true;sweepFinished=false;const p=getSweepPlan();if(p.enabled){setSweepPressure(Number($('sweepDirection').value)===1?p.min:p.max);solve({stream:true});}};
const decimalDraftHint=document.createElement('span');
decimalDraftHint.id='decimalDraftHint';
decimalDraftHint.className='decimal-draft-hint';
decimalDraftHint.setAttribute('role','status');
function showDecimalDraft(control){
 if(incompleteDecimalControl===control)return;
 cancelDecimalDraft();
 clearSolveRangeHint();
 incompleteDecimalControl=control;
 control.setAttribute('aria-invalid','true');
 control.setAttribute('aria-errormessage',decimalDraftHint.id);
 decimalDraftHint.textContent=current?'Editing input. The displayed results are from the previous input.':'Editing input. Enter a number to calculate the results.';
 (control.closest('.number-wrap')??control).after(decimalDraftHint);
 document.body.setAttribute('data-editing-input','');
 $('copyCaseLink').disabled=true;
 stopAnimation();
 stopSweep();
 setCurrentResultActions(current);
}
function finishDecimalDraft(control,resume=true){
 if(!control||incompleteDecimalControl!==control)return;
 incompleteDecimalControl=null;
 control.removeAttribute('aria-invalid');
 control.removeAttribute('aria-errormessage');
 decimalDraftHint.remove();
 document.body.removeAttribute('data-editing-input');
 $('copyCaseLink').disabled=false;
 const needsSolve=deferredDraftSolve||solvePending;
 deferredDraftSolve=false;
 if(resume&&needsSolve){
  clearTimeout(timer);
  solve();
  return;
 }
 setCurrentResultActions(current);
 if(resume&&$('status').textContent==='Check inputs')showSolveRangeHint();
}
function cancelDecimalDraft(resume=true){
 const control=incompleteDecimalControl;
 if(!control)return;
 delete control.dataset.decimalDraft;
 syncDecimalValue(control,control.dataset.decimalValue);
 finishDecimalDraft(control,resume);
}
function pauseSweepForPressureEdit(){
 if(sweepPlaying)stopSweep();
}
function parseDecimalInput(text){
 const decimal=text.trim()
  .replace(/[۰-۹]/g,digit=>String(digit.charCodeAt(0)-0x06f0))
  .replace(/[٠-٩]/g,digit=>String(digit.charCodeAt(0)-0x0660))
  .replace(/[,٫]/g,'.');
 return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(decimal)?Number(decimal):NaN;
}
function commitBackPressureRatio(value){
 if(!Number.isFinite(value))return;
 stopSweep();clearTimeout(timer);sweepPositioned=true;sweepFinished=false;request++;
 const {min,max}=sweepInputRange(getSweepPlan());
 setSweepPressure(Math.max(min,Math.min(max,value)));
 schedule(true);
}
function bindDecimalEdit(control,update){
 control.type='text';
 control.inputMode='decimal';
 control.dataset.decimalInput='';
 syncDecimalValue(control,control.value);
 const applyValue=()=>{
  const previous=control.dataset.decimalValue;
  control.dataset.decimalDraft='true';
  const value=parseDecimalInput(control.value);
  if(!Number.isFinite(value)){showDecimalDraft(control);return;}
  finishDecimalDraft(control);
  if(value===parseDecimalInput(previous))return;
  syncDecimalValue(control,value);
  update(value);
 };
 control.oninput=event=>{if(event.isComposing){control.dataset.decimalDraft='true';showDecimalDraft(control);}else applyValue();};
 control.oncompositionend=applyValue;
 control.onblur=()=>{
  if(!control.dataset.decimalDraft)return;
  delete control.dataset.decimalDraft;
  syncDecimalValue(control,control.dataset.decimalValue);
  finishDecimalDraft(control);
 };
 control.onkeydown=event=>{
  if(event.key==='Enter'&&!event.isComposing){
   event.preventDefault();
   control.blur();
  }
 };
}
function commitFannoOutletMach(value){
 inputs.targetMach=value;
 request++;
 const inletBranch=$('value-inletBranch');
 if(inletBranch)inletBranch.closest('.input-group').hidden=value!==1;
 schedule(true);
}
function bindBackPressureNumber(control){
 control.onfocus=pauseSweepForPressureEdit;
 bindDecimalEdit(control,commitBackPressureRatio);
}
bindBackPressureNumber($('pressureScrub'));
$('pressureSlider').onfocus=pauseSweepForPressureEdit;
$('pressureSlider').oninput=event=>commitBackPressureRatio(event.target.valueAsNumber);
$('sweepJump').onchange=()=>{if($('sweepJump').value==='')return;const target=Number($('sweepJump').value);stopSweep();clearTimeout(timer);sweepPositioned=true;sweepFinished=false;setSweepPressure(target);solve({stream:true});};
$('sweepDirection').onchange=()=>{if(sweepPlaying){sweepAtEnd=false;clearTimeout(sweepTimer);if(!solvePending)sweepTimer=setTimeout(requestSweepFrame,100);}};
$('sweepSpeed').onchange=()=>{if(sweepPlaying&&!solvePending){clearTimeout(sweepTimer);sweepTimer=setTimeout(requestSweepFrame,100);}};
$('sweepEnable').onclick=()=>{stopSweep();inputs.outletCondition='Specified back pressure';sweepPositioned=false;sweepFinished=false;const p=getSweepPlan();if(p.enabled)inputs.backRatio=Math.min(p.max,Math.max(p.min,inputs.backRatio));renderInputs();solve();};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&sweepPlaying){stopSweep();syncSweep();}});

$('copyCaseLink').onclick=async()=>{
 if(incompleteDecimalControl)return;
 const button=$('copyCaseLink'),status=$('caseLinkStatus');
 status.hidden=true;
 let href;
 try{
  const selected=$('plotQuantity').value||undefined;
  const plot=selected===nozzleWallPlotKey&&expandNozzleWall.checked?sharedWallDetailKey:selected;
  const plotX=$('plotXAxis').value||undefined;
  href=makeCaseLink(location.href,id,inputs,unitView.system,plot,plotX);
 }catch(error){
  status.textContent=error.message;
  status.hidden=false;
  return;
 }
 try{
  await navigator.clipboard.writeText(href);
  clearTimeout(copyCaseTimer);
  button.textContent='Link copied';
  copyCaseTimer=setTimeout(()=>{button.textContent='Copy case link';},1800);
 }catch{
  window.prompt('Copy this case link',href);
 }
};
$('guideButton').onclick=()=>{const details=$('modelDetails');details.hidden=!details.hidden;$('guideButton').setAttribute('aria-expanded',String(!details.hidden));};window.addEventListener('hashchange',openLab);openLab();

function reportScale(width,height){
 // Tall pinned figures share the same canvas dimension and memory limits.
 return Math.min(4000/width,8192/Math.max(width,height),Math.sqrt(16e6/(width*height)));
}

function exportFlowFigure(format){
 const button=$(format==='png'?'exportPng':'exportSvg');
 const live=$('scene').querySelector('svg');
 if(!current||incompleteDecimalControl||!live)return;
 const svg=live.cloneNode(true),{width,height}=svg.viewBox.baseVal;
 if(svg.querySelector('image') && ['nozzleMoc','nozzleMocComparison'].includes(current.scene.kind)){
  const view=sceneSVG(current.scene,withDisplayChoices(current.inputs??inputs),sceneTime,fieldQuantity,reportScale(width,height));
  const layers=new DOMParser().parseFromString(view.svg,'image/svg+xml').querySelectorAll('image');
  svg.querySelectorAll('image').forEach((image,i)=>image.setAttribute('href',layers[i].getAttribute('href')));
 }
 const name=exportFilename(button,`compressible-flow-${id}`,format);
 saveChartImage(button,name,format,{svg:new XMLSerializer().serializeToString(svg),width,height});
}
$('exportPng').onclick=()=>exportFlowFigure('png');
$('exportSvg').onclick=()=>exportFlowFigure('svg');

function exportHeatmap(svg,map,scale){
 const image=svg.querySelector('image');
 if(!map || !image)return;
 const width=Math.max(1,Math.ceil(Number(image.getAttribute('width'))*scale));
 const height=Math.max(1,Math.ceil(Number(image.getAttribute('height'))*scale));
 image.setAttribute('href',contourRasterURL(map,{width,height}));
}

function saveChartBlob(name,blob){
 const url=URL.createObjectURL(blob),link=document.createElement('a');
 link.href=url;link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}

async function saveChartImage(button,name,format,{svg,width,height}){
 const root=new DOMParser().parseFromString(svg,'image/svg+xml').documentElement;
 const scale=format==='png'?reportScale(width,height):1;
 const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
 root.setAttribute('width',w);root.setAttribute('height',h);
 const blob=new Blob([new XMLSerializer().serializeToString(root)],{type:'image/svg+xml'});
 if(format==='svg'){saveChartBlob(name,blob);return;}
 button.disabled=true;
 const url=URL.createObjectURL(blob);
 try{
  const image=new Image();
  await new Promise((resolve,reject)=>{
   image.onload=resolve;image.onerror=reject;image.src=url;
  });
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!png)throw Error('PNG encoding failed.');
  saveChartBlob(name,png);
 }catch{
  alert('The figure could not be exported as PNG.');
 }finally{
  URL.revokeObjectURL(url);button.disabled=false;
 }
}

$('chartExports').onclick=event=>{
 const button=event.target,format=button.dataset.format;
 if(!format||incompleteDecimalControl||!displayedChart)return;
 const name=exportFilename(button,`compressible-flow-${id}-chart`,format);
 if(format==='xlsx'){
  saveChartBlob(name,chartWorkbook([displayedChart]));
  return;
 }
 const svg=$('chart').querySelector('svg').cloneNode(true);
 const {width,height:plotHeight}=svg.viewBox.baseVal;
 const height=plotHeight+displayedChart.series.length*22+42;
 exportHeatmap(svg,displayedChart.heatmap,reportScale(width,height));
 svg.setAttribute('viewBox',`0 0 ${width} ${height}`);
 svg.setAttribute('width',width);svg.setAttribute('height',height);
 const text=(value,y,size=11)=>{
  const label=document.createElementNS('http://www.w3.org/2000/svg','text');
  label.setAttribute('x',20);label.setAttribute('y',y);label.setAttribute('font-size',size);
  label.setAttribute('fill','#17383b');label.textContent=value;svg.append(label);
 };
 text(displayedChart.title,plotHeight+18,14);
 displayedChart.series.forEach((series,i)=>text(series.name,plotHeight+40+i*22));
 saveChartImage(button,name,format,{svg:uniformDiagramText(new XMLSerializer().serializeToString(svg)),width,height});
};

function renderPinnedCharts(){
 const card=$('pinnedChartCard'),list=$('pinnedChartList');
 if(!chartPins.length)nextChartPin=1;
 card.hidden=!chartPins.length;
 $('pinnedChartTitle').textContent=`Pinned charts (${chartPins.length})`;
 const entries=chartPins.map(pin=>{
  const item=document.createElement('li'),label=document.createElement('span'),remove=document.createElement('button');
  setCoefficientText(label,`Pin ${pin.number} · ${pin.label} · ${pin.chart.title}`);
  remove.type='button';remove.className='text-btn';remove.textContent='Remove';
  remove.dataset.pin=pin.number;remove.setAttribute('aria-label',`Remove pin ${pin.number}`);
  item.append(label,remove);
  return item;
 });
 list.replaceChildren(...entries);
 pinnedFigure=chartPins.length?pinnedChartFigure(chartPins):null;
 const image=$('pinnedChartImage');
 image.innerHTML=pinnedFigure?.svg??'';
 const minimumWidth=pinnedFigure?.width>640?pinnedFigure.width-140:0;
 image.style.setProperty('--pinned-min-width',`${minimumWidth}px`);
}

$('pinChart').onclick=()=>{
 if(!current||incompleteDecimalControl||!displayedChart||!$('chart').querySelector('svg'))return;
 const chart=structuredClone(displayedChart);
 let label=id==='foundations'?calculatorMode(current):labs[id].title;
 if(current.result.finiteTube&&(chart.heatmap||(plotSelection[id]??'').startsWith('tube-profile-'))){
  const time=finiteTubeFrame(current.result,currentPlotTime()).time;
  if(chart.heatmap)chart.timeCursorFraction=time/current.result.end;
  label+=` · t = ${fmt(time*1000,5)} ms`;
 }
 chartPins.push({number:nextChartPin++,label,chart});
 renderPinnedCharts();
};
$('pinnedChartList').onclick=event=>{
 const number=Number(event.target.dataset.pin);
 const index=chartPins.findIndex(pin=>pin.number===number);
 if(index<0)return;
 chartPins.splice(index,1);renderPinnedCharts();
 const remaining=$('pinnedChartList').querySelectorAll('button');
 (remaining[Math.min(index,remaining.length-1)]??$('pinChart')).focus();
};
$('clearChartPins').onclick=()=>{
 chartPins.length=0;renderPinnedCharts();$('pinChart').focus();
};
$('pinnedChartExports').onclick=event=>{
 const button=event.target,format=button.dataset.format;
 if(!format||!pinnedFigure)return;
 const name=exportFilename(button,'compressible-flow-pinned-charts',format);
 const {width,height}=pinnedFigure;
 const svg=$('pinnedChartImage').querySelector('svg').cloneNode(true);
 const panels=pinnedChartPanels(chartPins);
 svg.querySelectorAll('[data-pinned-panel]').forEach((panel,i)=>{
  exportHeatmap(panel,panels[i].chart.heatmap,reportScale(width,height));
 });
 saveChartImage(button,name,format,{svg:new XMLSerializer().serializeToString(svg),width,height});
};

function syncExpansionTurnLimit(){
 if(id!=='expansion'&&(id!=='wall'||inputs.wallShape!=='Expansion corner'))return;
 const field=$('value-theta'),limit=expansionAngleLimit(inputs);
 if(field&&Number.isFinite(limit))field.max=limit;
}
function syncRayleighHeat(){
 if(id!=='rayleigh'||(inputs.ductProblem??'Single duct')!=='Single duct')return;
 const inletBranch=$('value-inletBranch');
 if(inletBranch)inletBranch.closest('.input-group').hidden=inputs.targetMach!==1;
 let bounds;
 try{bounds=rayleighHeatBounds(inputs);}catch{return;}
 const number=$('value-q');
 if(!bounds||!number)return;
 const {min,inputMax}=bounds;
 number.min=unitView.value(min,'kJ/kg');
 number.max=unitView.value(inputMax,'kJ/kg');
}


function renderExamples(){
 const box=$('examplesPanel'),aiOnly=aiView.mode(id)!=='analytical';let entries=[];
 if(id==='critical-mach')entries=[{
  value:'naca-0012',label:'NACA 0012',note:'At zero angle of attack, low-speed wind-tunnel data give a minimum pressure coefficient of −0.43.',inputs:defaults(id),
 }];
 if(id==='tube')entries=aiOnly?tubeExamples.map(e=>e.value==='7–13'?{...e,label:'Initial shock-tube waves',note:'Use the example chamber conditions to predict the initial shock, contact and expansion before wall reflections.'}:e.value==='moving-normal-shock-speed'?{...e,note:e.note+' AI also predicts the required driver pressure by numerical inversion of the learned shock-tube relation.'}:e):tubeExamples;
 if(id==='normal')entries=[
  {value:normalBookPreset.bookExample,label:'Downstream shock state',note:'For air at M₁ = 2, p₁ = 137.9 kPa and T₁ = 277.78 K, find the downstream state, stagnation-pressure loss and entropy increase.',inputs:normalBookPreset},
  {value:'3-2',label:'Shock ratios and entropy',note:'Find the shock property ratios and entropy increase for air at M₁ = 1.8. The dimensional results use p₁ = 101 kPa and T₁ = 300 K.',inputs:{M1:1.8,p1:101,T1:300}},
 ];
 if(id==='nozzle')entries=aiOnly?[...nozzleExamples,...aiNozzleExamples]:nozzleExamples;
 if(id==='nozzle-design')entries=nozzleMocExamples;
 if(id==='fanno')entries=fannoExamples.map(e=>({value:'5–'+e.number,label:e.title,note:e.note,inputs:e.inputs}));
 if(id==='rayleigh'){
  const cases=Object.entries(rayleighBookExamples).filter(([name])=>name!=='4–8');
  cases.push(...reservoirExamples.filter(([,preset])=>preset.ductSolve!=='Sonic outlet'),
   ...Object.entries(rayleighBookExamples).filter(([name])=>name==='4–8'));
  const descriptions={
   '4–1':{title:'Supersonic heating',note:'Air enters a constant-area duct at Mach 3. Add 300 kJ/kg of heat and find the outlet Mach number and flow properties.'},
   '4–2':{title:'Supersonic cooling',note:'Air enters at Mach 1.5 and leaves at Mach 3. Find the heat that must be removed and the outlet flow properties.'},
   '4–3':{title:'Find inlet Mach',note:'The outlet Mach number is 0.93. The stagnation temperature rises from 373.15 K to 573.15 K. Find the inlet Mach number and heat added.'},
   '4–4':{title:'Sonic outlet temperature',note:'The upstream reference Mach number is 0.41. Find the adjusted duct-inlet state and the sonic outlet state when the outlet stagnation temperature reaches 1666.7 K.'},
   '4–5':{title:'Heating with inlet speed',note:'Air enters at 122.5 m/s, 68.95 kPa and 222.2 K. Add 116.3 kJ/kg of heat and find the outlet Mach number, pressure and temperature.'},
   '4–7':{title:'Heat, shock and nozzle',note:'Air enters at Mach 1.6. Find the heat transfer and the states across the normal shock and through the converging nozzle for a back pressure of 120 kPa.'},
   '4–8':{title:'Subsonic heating · Outlet pressure',note:'Air enters a frictionless constant-area duct at M₁ = 0.5, p₁ = 100 kPa and T₁ = 300 K. The outlet static pressure is 80 kPa. Find the outlet Mach number, temperature and required heat transfer.'},
   'R2 · Specified back pressure':{title:'Reservoir back pressure',note:'Add 100 kJ/kg with a specified back pressure. Find the inlet and outlet Mach numbers consistent with that pressure.'},
   'R3 · Heat + outlet Mach':{title:'Heat and outlet Mach',note:'Given the heat added and the outlet Mach number, find the duct-inlet state and the outlet pressure.'},
   'R4 · Outlet Mach + outlet pressure':{title:'Outlet Mach and pressure',note:'Given the outlet Mach number and pressure, find the heat added and the duct-inlet state.'},
  };
  entries=cases.map(([name,preset])=>{
   const {title,note}=descriptions[name];
   return {value:name,label:title,note,inputs:preset};
  });
 }
 if(['rayleigh','fanno'].includes(id))entries.push(
  {value:fannoRayleighExample,label:'Fanno + Rayleigh',
   note:'Air passes through the Fanno section and is then heated to Mach 1 in the Rayleigh section.',
   inputs:fannoRayleighPreset},
  {value:rayleighFannoExample,label:'Rayleigh → Fanno · Known heat and friction',
   note:'Add 35 kJ/kg in the Rayleigh section, then apply Fanno friction with a Fanning factor of 0.005, a length of 3.3 m and a hydraulic diameter of 0.305 m. Find the outlet Mach number.',
   inputs:rayleighFannoPreset},
 );
 if(id==='heat-friction')entries=[
  {value:heatedFrictionExample,label:'Constant wall temperature',
   note:'Air enters at Mach 0.5 with a wall-to-inlet stagnation temperature ratio of 4 and a Fanning factor of 0.005. The section at L/D ≈ 1.68 has T₀/T₀₁ = 1.05.',
   inputs:heatedFrictionPreset},
  ...heatedAIExamples.map(e=>({...e,inputs:{...heatedFrictionPreset,...e.inputs,ductProblem:heatedFrictionMode}})),
 ];
 if(id==='wall'||id==='collision'||id==='airfoil'){
  const cases=chapter6BookExamples.filter(e=>e.lab===(id==='airfoil'?'airfoil':'wall'));
  entries=cases;
 }
 if(id==='wall'){
  entries.push(supercriticalSpikeExample);
  for(const [code,label,segments] of [['6–P1a','Single 15° inlet ramp',[{angle:15,length:1}]],['6–P1b','Two inlet ramps · 7° + 8° turns',[{angle:7,length:.5},{angle:15,length:.5}]]])entries.push({value:code,label,note:'M₁ = 2.5, p₁ = 11.6 kPa, T₁ = 216.65 K. Lengths and cowl clearance are illustrative; angles are absolute to horizontal. Sequential oblique shocks followed by a normal shock.',inputs:{...multiRampProblemPreset,inletLowerSegments:segments}});
  entries.push({value:'expansion',label:'Expanding channel',inputs:expansionChannelPreset});
  entries.push(...trackedChannelExamples.map(example=>({...example,inputs:trackingPreset(example.value)})));
  entries.push(regularObliqueReflectionExamples.wall);
  entries.push({value:wallCornerReflectionExample,label:wallCornerReflectionMode,inputs:wallCornerReflectionPreset,
   note:'Air at Mach 3, 101.325 kPa and 300 K encounters a 14° lower ramp. The upper wall turns down 10° at the incident shock impact. Find the flow properties behind the reflected shock.'});
 }

 if(id==='wall'&&aiOnly)entries.push(...aiWallExamples,...aiExpansionExamples);
 if(aiOnly&&id==='rayleigh')entries.push(aiRayleighBenchmark);
 if(aiOnly&&id==='fanno')entries.push(aiFannoBenchmark);
 if(id==='airfoil')entries.push({value:'9-7',label:'Linearized triangular airfoil',note:'At Mach 2, the upper surface peaks at x/c = 0.5 and y/c = 0.1 above a flat lower surface. Vary incidence from −10° to +10° and compare lift and wave drag.',inputs:chapter9Triangle});
 if(id==='cone')entries=[{
  value:'10-1',label:'Conical shock',
  note:'Air at M∞ = 2, static p∞ = 7 kPa and static T∞ = 217 K flows over a cone with an 18° full angle (9° half-angle). Find the flow deflection just behind the shock and compare Mach number, pressure and temperature there and on the cone surface.',
  inputs:coneBookPreset,
 },{
  value:wedgeDragPreset.bookExample,label:'Pressure drag on a wedge',
  note:'Find the pressure-drag coefficient of a symmetric 15° half-angle wedge at Mach 5. Take the base pressure equal to freestream static pressure.',
  inputs:wedgeDragPreset,
 },{
  value:wedgeBasePreset.bookExample,label:'Wedge with base-corner expansions',
  note:'A symmetric 15° half-angle wedge at Mach 3 has separated streamlines angled 15° toward the centerline. Use the mean of freestream pressure and pressure after expansion for the base.',
  inputs:wedgeBasePreset,
 },regularObliqueReflectionExamples.cone,...(aiOnly?[coneAIExample]:[])];
 if(id==='balances')entries=[['nozzle','Balanced nozzle'],['shock','Normal shock']].map(([value,label])=>({value,label,inputs:{...controlVolumePreset(value,{gamma:inputs.gamma,R:inputs.R}),fluid:inputs.fluid,gamma:inputs.gamma,R:inputs.R}}));
 if(id==='balances')entries.push({value:'perturb',label:'Increase outlet pressure 10%',apply:()=>{inputs={...inputs,p2:inputs.p2*1.1,bookExample:'perturb'};}});
 box.hidden=!entries.length;box.onclick=null;
 updateExampleSelection=undefined;
 if(!entries.length){box.replaceChildren();return;}
 const cases=entries.map((entry,index)=>({...entry,originalIndex:index})).filter(entry=>!aiOnly||aiExampleAllowed(id,entry.value)).map(entry=>{
  const index=entry.originalIndex,source=exampleInputs(entry),preset=aiOnly&&source?normalizeAIInputs(id,source,experimentDefaults):source;
  return {...entry,preset,keys:preset?exampleInputKeys(preset):[],menuLabel:entry.numbered===false
   ?entry.label:`Example ${entry.menuNumber??index+1} · ${entry.label}`};
 });
 const selectedCase=()=>{
  const matches=entry=>entry.preset&&entry.keys.every(key=>sameExampleValue(inputs[key],entry.preset[key]));
  const requested=cases.find(e=>e.value===inputs.bookExample);
  return requested&&matches(requested)?requested:cases.find(matches);
 };
 const selected=selectedCase();
 const option=e=>`<option value="${e.value}" ${selected===e?'selected':''}>${e.menuLabel}</option>`;
 const heatedExamples=cases.filter(e=>e.menuGroup);
 const heatedOptions=heatedExamples.length?`<optgroup label="${heatedExamples[0].menuGroup}">${heatedExamples.map(option).join('')}</optgroup>`:'';
 box.innerHTML=`<div class="input-group"><div class="input-top"><label for="exampleSelect">${aiOnly?'AI-compatible examples':'Examples'}</label></div><select id="exampleSelect"><option value="" disabled ${selected?'':'selected'}>Custom case</option>${cases.filter(e=>!e.menuGroup).map(option).join('')}${heatedOptions}</select><p id="exampleNote" class="control-hint" ${selected?.note?'':'hidden'}>${selected?.note?frictionHTML(unitView.text(selected.note)):''}</p></div>`;
 const select=$('exampleSelect');
 updateExampleSelection=()=>{
  const entry=selectedCase(),value=entry?.value??'';
  if(select.value===value)return;
  select.value=value;
  const note=$('exampleNote');
  note.hidden=!entry?.note;
  setCoefficientText(note,entry?.note?unitView.text(entry.note):'');
 };
 select.onchange=e=>{
  const entry=cases.find(x=>x.value===e.target.value);if(!entry)return;
  stopSweep();sweepFinished=false;sweepPositioned=false;request++;clearTimeout(timer);
  if(entry.lab&&id!==entry.lab){openChapter6Example(entry.value);return;}
  if(id==='nozzle')selectNozzleInputs({bookExample:entry.value});
  else if(entry.apply)entry.apply();
  else inputs=structuredClone(entry.preset);
  if(id==='tube')setTubeExampleView(entry.value);
  if(id==='rayleigh'&&entry.value==='4–1')plotSelection.rayleigh='rayleigh-axial-pressure';
  if(id==='wall'&&([4,5,7].includes(entry.number)||entry.value===regularObliqueReflectionExamples.wall.value))plotSelection.wall='pressure-turning';
  if(id==='cone'&&entry.value===regularObliqueReflectionExamples.cone.value)plotSelection.cone='wedge-wall-p-theta';
  if(id==='wall'&&entry.number===9)plotSelection.wall='inlet-p-theta';
  renderInputs();solve();
 };
}

function exampleInputs(entry){
 const {value,inputs:preset}=entry;
 if(entry.lab&&id!==entry.lab||entry.apply)return null;
 if(entry.aiBenchmark)return {...experimentDefaults(id),...preset,bookExample:value};
 if(id==='nozzle')return defaults(id,{bookExample:value});
 if(id==='nozzle-design')return defaults(id,{bookExample:value,nozzleMocMethod:inputs.nozzleMocMethod,nozzleMocTarget:inputs.nozzleMocTarget});
 const base=defaults(id,preset);
 const example={...base,...preset,bookExample:value};
 if(id==='rayleigh'&&preset.rayleighInput==='Outlet Mach + stagnation temperatures')example.rayleighInput=base.rayleighInput;
 if(id==='wall'){
  example.channelSolver=channelSolverName([regularReflectionExample,wallCornerReflectionExample,regularObliqueReflectionExamples.wall.value].includes(value)?preset.channelSolver:inputs.channelSolver);
  if(example.wallShape!=='Custom wall')example.boundaryMode='Single wall';
  if(example.customInteraction===multiRampMode)return inletDimensionsInMeters(example);
 }
 return example;
}

function exampleInputKeys(preset){
 const displayFields=['nozzleView','plotProperty','mocStation','mocLines','comparisonStation','trackingStation'];
 if(id==='airfoil'&&preset.bookExample==='6–12')displayFields.push('airfoilMethod');
 if(id==='nozzle'&&preset.bookExample==='10-2')displayFields.push('nozzleFlowRegime');
 if(id==='critical-mach')displayFields.push('compressibilityCorrection');
 const defined=inputDefinitions(id,preset);
 const keys=(aiView.mode(id)!=='analytical'?restrictAIInputFields(id,defined):defined).map(field=>field.key).filter(key=>!displayFields.includes(key));
 if(id==='wall')keys.push('wallShape','boundaryMode','customInteraction');
 if(id==='airfoil')keys.push('geometryInput','lowerSegments');
 return keys;
}

function sameExampleValue(actual,expected){
 if(actual===expected)return true;
 if(typeof expected==='number')return Number.isFinite(actual)&&Math.abs(actual-expected)<=1e-9*Math.max(1,Math.abs(expected));
 if(!expected||typeof expected!=='object'||!actual||typeof actual!=='object')return false;
 const keys=Object.keys(expected);
 return keys.length===Object.keys(actual).length&&keys.every(key=>sameExampleValue(actual[key],expected[key]));
}

function knownRayleighData(mode,group){
 const groups={
  'Sonic outlet':'Set the outlet Mach number to 1. Specify heat transfer or outlet temperature.',
  'Outlet Mach number':'Specify a subsonic outlet Mach number and either heat transfer or outlet pressure.',
  'Inlet Mach or speed known':'Specify inlet Mach number or flow speed, plus one heat-transfer or outlet condition.',
 };
 const modes={
  'Sonic outlet':'Specify heat transfer to find the inlet and sonic outlet states.',
  'Specified back pressure':'Specify heat transfer and downstream static pressure. The solution determines whether the outlet is subsonic or sonic.',
  'Heat + outlet Mach':'Specify heat transfer and outlet Mach number to find the inlet state and outlet pressure.',
  'Outlet Mach + outlet pressure':'Specify outlet Mach number and pressure to find the inlet state and heat transfer.',
  'Upstream reference + sonic outlet':'Specify the initial upstream state and sonic outlet temperature to find the adjusted inlet state and heat transfer.',
  'Heat transfer + Inlet Mach':'Specify heat transfer per unit mass to find the outlet state.',
  'Outlet Mach':'Specify the outlet Mach number to find heat transfer. Use 1 for a sonic outlet.',
  'Outlet pressure':'Specify static pressure at the duct outlet to find exit Mach number and heat transfer.',
  'Heat transfer + Outlet Mach':'Specify outlet Mach number, heat transfer, and inlet pressure and stagnation temperature to find inlet Mach number.',
 };
 return groups[group]??modes[mode];
}

function updateDuctImageNote(){
 const image=$('ductImageNote'),r=current.result;
 image.hidden=!['rayleigh','fanno','heat-friction'].includes(current.id)||!r.longitudinal?.length;
 if(image.hidden)return;
 image.textContent=r.heatedFriction?r.profileNote
  :r.inletAdjustment?`Profile from the adjusted subsonic inlet to the sonic outlet. ${rayleighDistributionNote}`
  :r.fannoRayleigh?`${r.stageNames[0]} flow from section 1 to 2, followed by ${r.stageNames[1]} flow from section 2 to 3.`
  :r.fullSystem?'The nozzle length sets the drawing scale. Nozzle flow is isentropic except at shocks. Duct friction and hydraulic diameter are constant.'
  :current.id==='rayleigh'?rayleighDistributionNote:fannoDistributionNote;
}



