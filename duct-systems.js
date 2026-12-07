import {fannoSystemMode,fannoSystemFields,fannoSystemDefaults,solveFannoSystem} from './fanno-system.js?v=20261207-friction-parameter-input';
import * as p from './physics.js?v=20261110-rayleigh-audit';
import {gasInfo} from './gas-properties.js';
import {fannoRayleighMode,fannoRayleighOrder,rayleighFannoOrder,fannoRayleighPreset,rayleighFannoPreset,sonicRayleighOutlet,specifiedRayleighHeat,solveFannoRayleigh,stagedRayleighCoolingChoice} from './fanno-rayleigh.js?v=20261124-duct-known-data';
import {ductData,ductStageDefaults} from './duct-stage-data.js?v=20261124-duct-known-data';
import {heatedFrictionMode,heatedFrictionDefaults,heatedFrictionPreset,ductHeatingModes,ductHeatInputs,ductFrictionInputs,solveHeatedFrictionDuct} from './heated-friction-duct.js?v=20261124-heated-friction-duct';
const select=(key,label,value,options)=>({key,label,value,options});
const n=(key,label,value,min=0,max=1e7,unit='')=>({key,label,value,min,max,step:'any',unit});
export const systemDefaults={...fannoSystemDefaults,...ductStageDefaults,...heatedFrictionDefaults,ductStageOrder:fannoRayleighOrder,rayleighCoolingBranch:fannoRayleighPreset.rayleighCoolingBranch,fannoRayleighOutlet:sonicRayleighOutlet,ductProblem:'Single duct',systemInletType:'Stagnation properties',referenceTemperatureType:'Stagnation temperature',referencePressureType:'Static pressure',inletPressureType:'Static pressure',reservoirPressureType:'Stagnation pressure',supplyReferenceMach:.4,reservoirP0:500,reservoirT0:400,backPressure:100,ductLength:1,hydraulicDiameter:.05,ductWidth:.05,ductHeight:.05,ductArea:.002,frictionFactor:.005,frictionConvention:'Fanning',frictionInput:'Dimensionless',ductSection:'Circular',temperatureInput:'Static temperature',velocityInput:'Mach number',inletSpeed:200,ductSolve:'Outlet state',systemAreaRatio:2,shockCase:'Duct exit',shockFraction:.5};
const ductProblemLabels={
 [fannoRayleighMode]:'Two ducts · Fanno and Rayleigh',
};
export function systemFields(id,x){
const modes=id==='rayleigh'?['Single duct','Reservoir-fed duct','Heat + shock + converging nozzle',fannoRayleighMode]:['Single duct',fannoSystemMode,fannoRayleighMode];
const problem={...select('ductProblem','Problem type','Single duct',modes),optionLabels:ductProblemLabels,
 ...(x.ductProblem===heatedFrictionMode?{selection:'Single duct'}:{})};
if(id==='fanno'&&x.ductProblem===fannoSystemMode)return fannoSystemFields(x).map(field=>field.key==='ductProblem'?{...field,options:modes,optionLabels:ductProblemLabels}:field);
const out=[problem];
if(x.ductProblem===heatedFrictionMode){
 const preset=heatedFrictionPreset;
 const uniform=x.heatedDuctModel===ductHeatingModes.uniform;
 const perLength=uniform&&x.heatedFluxInput===ductHeatInputs.perLength;
 const geometry=x.heatedFrictionInput!==ductFrictionInputs.parameter;
 return [...out,
  n('M1','Inlet Mach number',preset.M1,.00001,50),
  n('p1','Inlet pressure',preset.p1,.00001,1e9,'kPa'),
  n('T1','Inlet temperature',preset.T1,1,1e5,'K'),
  {...select('heatedDuctModel','Heating condition',preset.heatedDuctModel,Object.values(ductHeatingModes)),section:'Heat transfer'},
  ...(uniform?[
   select('heatedFluxInput','Known heat input',preset.heatedFluxInput,[ductHeatInputs.total,ductHeatInputs.perLength]),
   perLength?n('heatedHeatRate','Heat per unit mass per length',preset.heatedHeatRate,-1e7,1e7,'kJ/(kg·m)'):
    n('heatedTotalHeat','Total heat per unit mass',preset.heatedTotalHeat,-1e7,1e7,'kJ/kg'),
  ]:[
   select('heatedWallInput','Known wall temperature',preset.heatedWallInput,[ductHeatInputs.wallRatio,ductHeatInputs.wallTemperature]),
   x.heatedWallInput===ductHeatInputs.wallTemperature?n('heatedWallTemperature','Wall temperature',preset.heatedWallTemperature,1,1e6,'K'):
    n('heatedWallRatio','Wall / inlet stagnation temperature',preset.heatedWallRatio,.00001,1e5,'Tw/T₀₁'),
  ]),
  {...select('heatedFrictionInput','Friction data',preset.heatedFrictionInput,Object.values(ductFrictionInputs)),section:'Wall friction'},
  ...(geometry||perLength?[n('ductLength','Duct length',preset.ductLength,1e-8,1e6,'m')]:[]),
  ...(geometry?[
   n('hydraulicDiameter','Hydraulic diameter',preset.hydraulicDiameter,.000001,1000,'m'),
   select('frictionConvention','Friction convention',preset.frictionConvention,['Fanning','Darcy']),
   n('frictionFactor','Friction factor',preset.frictionFactor,0,1),
  ]:[n('heatedFrictionParameter','Friction parameter',preset.heatedFrictionParameter,0,1e7,'fᴅL/Dₕ')]),
 ];
}
if(x.ductProblem===fannoRayleighMode){
 const reversed=x.ductStageOrder===rayleighFannoOrder;
 const independent=x.fannoRayleighOutlet===specifiedRayleighHeat;
 const preset=reversed?rayleighFannoPreset:fannoRayleighPreset;
 const common=[ductData.mach,ductData.pressure,ductData.temperature];
 const fannoKnownOptions=[ductData.geometry,ductData.friction,...(independent?common:[])];
 const fannoKnown=fannoKnownOptions.includes(x.fannoStageData)?x.fannoStageData:ductData.geometry;
 const rayleighKnown=x.rayleighStageData??ductData.heat;
 const knownValue=(key,known)=>n(key,known,1,.000000000001,1e9,{
  [ductData.pressure]:'pₒᵤₜ/pᵢₙ', [ductData.temperature]:'Tₒᵤₜ/Tᵢₙ', [ductData.stagnationTemperature]:'T₀,ₒᵤₜ/T₀,ᵢₙ',
 }[known]??'');
 const fannoFields=[
  {...select('fannoStageData','Fanno known data',fannoKnown,fannoKnownOptions),selection:fannoKnown,
   section:`Fanno section · ${reversed?'2 → 3':'1 → 2'}`},
  ...(fannoKnown===ductData.geometry?[
   n('ductLength','Fanno section length',preset.ductLength,0,1e6,'m'),
   n('hydraulicDiameter','Hydraulic diameter',preset.hydraulicDiameter,.000001,1000,'m'),
   select('frictionConvention','Friction convention','Fanning',['Fanning','Darcy']),
   n('frictionFactor','Friction factor',preset.frictionFactor,0,1),
  ]:fannoKnown===ductData.friction?[n('fannoStageValue','Fanno friction parameter',.2164,0,1e12,'fᴅL/Dₕ')]:
   [knownValue('fannoStageValue',fannoKnown)]),
 ];
 const rayleighFields=[
  ...(independent?[{...select('rayleighStageData','Rayleigh known data',ductData.heat,[ductData.heat,...common,ductData.stagnationTemperature]),
   section:`Rayleigh section · ${reversed?'1 → 2':'2 → 3'}`},
   rayleighKnown===ductData.heat?n('q','Heat transfer per unit mass',preset.q,-1e7,1e7,'kJ/kg'):knownValue('rayleighStageValue',rayleighKnown),
   ...(rayleighKnown===ductData.temperature?[select('rayleighStaticTemperatureRoot','If two Mach solutions exist',
    ductStageDefaults.rayleighStaticTemperatureRoot,['Lower Mach','Higher Mach'])]:[]),
  ]:[]),
  ...(stagedRayleighCoolingChoice(x)?[select('rayleighCoolingBranch','Rayleigh outlet branch for sonic inlet',preset.rayleighCoolingBranch,['Subsonic','Supersonic'])]:[]),
 ];
 return [...out,select('ductStageOrder','Stage order',fannoRayleighOrder,[fannoRayleighOrder,rayleighFannoOrder]),
  {...select('fannoRayleighOutlet','Solve using',preset.fannoRayleighOutlet,[sonicRayleighOutlet,specifiedRayleighHeat]),
   optionLabels:{[specifiedRayleighHeat]:'Known data for each section'}},
  n('M1','Inlet Mach number',preset.M1,.00001,50),
  n('p1','Inlet pressure',preset.p1,.00001,1e9,'kPa'),
  n('T1','Inlet temperature',preset.T1,1,1e5,'K'),
  ...(reversed?[...rayleighFields,...fannoFields]:[...fannoFields,...rayleighFields]),
 ];
}
if((x.ductProblem??'Single duct')==='Single duct')return out;
if(id==='rayleigh'&&x.ductProblem==='Reservoir-fed duct'&&x.ductSolve==='Upstream reference + sonic outlet'){const fields=systemFields(id,{...x,ductProblem:'Upstream adjustment to sonic outlet'});return [out[0],select('ductSolve','Known data','Upstream reference + sonic outlet',['Sonic outlet','Specified back pressure','Heat + outlet Mach','Outlet Mach + outlet pressure','Upstream reference + sonic outlet']),...fields.slice(1)];}const mode=x.ductProblem;if(id==='rayleigh'&&mode==='Two-stage heating to sonic outlet')return [...out,n('inletSpeed','Duct inlet flow speed',122.5,.00001,1e5,'m/s'),n('T1','Duct inlet static temperature',222.2,1,1e5,'K'),n('p1','Duct inlet static pressure',68.95,.00001,1e9,'kPa'),n('q','First-stage heat added',116.3,0,1e7,'kJ/kg')];if(id==='rayleigh'&&mode==='Upstream adjustment to sonic outlet')return [...out,n('M1','Reference upstream Mach',.41,.00001,.999999),select('referencePressureType','Upstream pressure','Static pressure',['Static pressure','Stagnation pressure']),n('p1',x.referencePressureType==='Stagnation pressure'?'Reference stagnation pressure':'Reference upstream static pressure',68.95,.00001,1e9,'kPa'),select('referenceTemperatureType','Upstream temperature','Stagnation temperature',['Stagnation temperature','Static temperature']),...(x.referenceTemperatureType==='Static temperature'?[n('T1','Reference static temperature',222,1,1e5,'K')]:[n('inletT0','Reference stagnation temperature',229.4,1,1e5,'K')]),n('outletT0','Sonic outlet stagnation temperature',1666.7,1,1e5,'K')];if(id==='rayleigh'&&mode==='Heat + shock + converging nozzle'&&x.systemInletType==='Static duct inlet')return [...out,select('systemInletType','Inlet properties','Static duct inlet',['Static duct inlet','Stagnation properties']),n('M1','Duct inlet Mach',1.6,1.000001,50),n('T1','Duct inlet static temperature',200,1,1e5,'K'),n('p1','Duct inlet static pressure',56,.00001,1e9,'kPa'),n('backPressure','Sonic nozzle exit pressure',120,.00001,1e9,'kPa')];if(id==='rayleigh'&&mode==='Heat + shock + converging nozzle')out.push(select('systemInletType','Inlet properties','Stagnation properties',['Static duct inlet','Stagnation properties']));out.push(n('reservoirT0','Reservoir stagnation temperature',400,1,1e5,'K'),n('reservoirP0','Reservoir stagnation pressure',500,.00001,1e9,'kPa'));
if(id==='rayleigh'){if(mode==='Reservoir-fed duct')out.push(select('ductSolve','Known data','Sonic outlet',['Sonic outlet','Specified back pressure','Heat + outlet Mach','Outlet Mach + outlet pressure','Upstream reference + sonic outlet']),...(x.ductSolve!=='Outlet Mach + outlet pressure'?[n('q','Specific heat added',100,-1e7,1e7,'kJ/kg')]:[]),...(['Heat + outlet Mach','Outlet Mach + outlet pressure'].includes(x.ductSolve)?[n('targetMach','Outlet Mach',.8,.00001,.999999,'Mout')]:[]),...(['Specified back pressure','Outlet Mach + outlet pressure'].includes(x.ductSolve)?[n('backPressure','Outlet static pressure',100,.00001,1e9,'kPa')]:[]));else out.push(n('M1','Duct inlet Mach',2,1.000001,50,'M₁'),n('backPressure','Sonic nozzle exit pressure',100,.00001,1e9,'kPa'));}
else {out.push(...(['CD nozzle minimum supply pressure','CD nozzle + exit shock: friction'].includes(mode)?[]:[n('lambda','Friction length fᴅL/D',.2,0,1e5)]),n('ductArea','Duct cross-sectional area',.002,1e-10,1e5,'m²'));if(mode.startsWith('CD nozzle'))out.push(n('systemAreaRatio','Nozzle exit / throat area',2,1,1000));if(mode==='Reservoir + nozzle + duct')out.push(n('backPressure','Back pressure',100,.00001,1e9,'kPa'));if(mode==='CD nozzle minimum supply pressure'||mode==='CD nozzle + exit shock: friction')out.push(n('backPressure',mode.includes('friction')?'Pressure after exit shock':'Duct exit pressure',100,.00001,1e9,'kPa'));if(mode==='CD nozzle + prescribed shock')out.push(select('shockCase','Shock station','Duct exit',['Nozzle throat (limit)','Nozzle exit','Duct exit']));if(mode==='Duct shock location')out.push(n('ductLength','Actual duct length',1,.000001,1e6,'m'),n('M1','Duct inlet Mach',2,1.000001,50),n('backPressure','Back pressure',100,.00001,1e9,'kPa'));}
return out;}
function bracket(fn,lo,hi,log=false){const samples=Array.from({length:401},(_,i)=>log?Math.exp(Math.log(lo)+(Math.log(hi)-Math.log(lo))*i/400):lo+(hi-lo)*i/400);let prev;for(const x of samples){let y;try{y=fn(x);}catch{prev=undefined;continue;}if(!Number.isFinite(y)){prev=undefined;continue;}if(Math.abs(y)<1e-9)return x;if(prev&&prev.y*y<=0){let a=prev.x,b=x,fa=prev.y;for(let i=0;i<80;i++){const mid=(a+b)/2,v=fn(mid);if(fa*v<=0)b=mid;else{a=mid;fa=v;}}return (a+b)/2;}prev={x,y};}throw Error('No compatible steady solution for these data on the selected physical branch.');}
function addSpillage(d,fluxRatio){
 if(!(fluxRatio<1-1e-9))return false;
 const spillFraction=1-fluxRatio;
 d.result.spillFraction=spillFraction;
 d.rows.push({label:'Estimated inlet spillage',value:100*spillFraction,unit:'%'});
 d.result.referenceTable.note+=' For an ideal open intake, the estimated bypass fraction assumes uniform upstream mass flux across a nominal capture area equal to the duct mouth area.';
 return true;
}
export function solveDuctSystem(id,x){if(x.ductProblem===heatedFrictionMode)return solveHeatedFrictionDuct(id,x);if(x.ductProblem===fannoRayleighMode)return solveFannoRayleigh(id,x);if(id==='fanno'&&x.ductProblem===fannoSystemMode)return solveFannoSystem(x);if(!x._directStateResolved){
x={...x,_directStateResolved:true};const gas=gasInfo(x),g=gas.gamma;
const initial=x.ductSolve==='Upstream reference + sonic outlet'||x.ductProblem==='Upstream adjustment to sonic outlet';
if(initial){if(x.outletTemperatureType==='Static temperature')x.outletT0*=p.isentropic(1,g).T0T;x.outletTemperatureType='Stagnation temperature';}
else {
const M=x.ductProblem==='Duct shock location'||x.ductProblem==='Heat + shock + converging nozzle'?x.M1:id==='fanno'?0:x.supplyReferenceMach??.4;
if(x.supplyTemperatureType==='Static temperature'){x.reservoirT0*=p.isentropic(M,g).T0T;if(id==='rayleigh'&&x.ductProblem==='Reservoir-fed duct')x._supplyMovingReference=true;x.supplyTemperatureType='Stagnation temperature';}
if(id==='fanno'&&x.reservoirPressureType==='Static pressure'){x.reservoirP0*=p.isentropic(M,g).p0p;x.reservoirPressureType='Stagnation pressure';}
if(x.temperatureInput==='Stagnation temperature'&&x.systemInletType==='Static duct inlet'){x.T1/=p.isentropic(x.M1,g).T0T;x.temperatureInput='Static temperature';}
if(x.outletPressureType==='Stagnation pressure'){
const Me=x.ductProblem==='Heat + shock + converging nozzle'||x.ductProblem==='CD nozzle minimum supply pressure'?1:x.ductSolve==='Outlet Mach + outlet pressure'?x.targetMach:null;
if(Me!==null){x.backPressure/=p.isentropic(Me,g).p0p;x.outletPressureType='Static pressure';}
}
}
} if(id==='rayleigh'){
const positive=(value,label)=>{if(!(Number.isFinite(value)&&value>0))throw Error(label+' must be finite and positive.');};
const reference=x.ductProblem==='Upstream adjustment to sonic outlet'||x.ductSolve==='Upstream reference + sonic outlet';
if(reference){positive(x.M1,'Reference upstream Mach');if(x.M1>=1)throw Error('The upstream-adjustment model requires a subsonic reference state.');positive(x.p1,'Reference pressure');positive(x.outletT0,'Sonic outlet stagnation temperature');positive(x.referenceTemperatureType==='Static temperature'?x.T1:x.inletT0,'Reference temperature');}
else if(x.ductProblem==='Reservoir-fed duct'){
positive(x.reservoirT0,'Supply stagnation temperature');positive(x.reservoirP0,'Supply pressure');
if(x.reservoirPressureType==='Static pressure'){positive(x.supplyReferenceMach,'Upstream reference Mach');if(x.supplyReferenceMach>=1)throw Error('This entry model requires a subsonic upstream reference; a transonic entry nozzle is not specified.');}
if(x.ductSolve!=='Outlet Mach + outlet pressure'&&!Number.isFinite(x.q))throw Error('Heat transfer must be finite.');
if(['Specified back pressure','Outlet Mach + outlet pressure'].includes(x.ductSolve))positive(x.backPressure,'Outlet static pressure');
if(x.ductSolve==='Sonic outlet'&&x.q<0)throw Error('A subsonic inlet cannot reach a sonic outlet by cooling; sonic outlet requires nonnegative heat addition.');
} else if(x.ductProblem==='Heat + shock + converging nozzle'){
if(!(Number.isFinite(x.M1)&&x.M1>1))throw Error('Heat + shock + nozzle requires a supersonic inlet Mach.');positive(x.backPressure,'Sonic nozzle exit pressure');if(x.systemInletType==='Static duct inlet'){positive(x.T1,'Duct inlet static temperature');positive(x.p1,'Duct inlet pressure');}else{positive(x.reservoirT0,'Supply stagnation temperature');positive(x.reservoirP0,'Supply pressure');}
}
} if(id==='rayleigh'&&x.ductProblem==='Reservoir-fed duct'&&x.ductSolve==='Upstream reference + sonic outlet')return solveDuctSystem(id,{...x,ductProblem:'Upstream adjustment to sonic outlet'});if(id==='rayleigh'&&x.ductProblem==='Reservoir-fed duct'&&(x.reservoirPressureType==='Static pressure'||x._supplyMovingReference)){
const gas=gasInfo(x),iso=p.isentropic(x.supplyReferenceMach,gas.gamma);
const ref=p.state(x.supplyReferenceMach,x.reservoirT0/iso.T0T,x.reservoirP0*1000/(x.reservoirPressureType==='Static pressure'?1:iso.p0p),gas.gamma,gas.R);
const d=solveDuctSystem(id,{...x,_supplyMovingReference:false,reservoirPressureType:'Stagnation pressure',reservoirP0:ref.p0/1000});
d.inputs=x;d.model='Moving upstream reference + isentropic entry + Rayleigh duct';
d.result.stations.unshift({name:'Upstream reference',state:ref,x:-.2});
d.result.referenceTable.columns.unshift('Upstream reference');
const vals=[ref.M,ref.p/1000,ref.T,ref.rho,ref.u,ref.T0,ref.p0/1000];
d.result.referenceTable.rows.forEach((r,i)=>r.values.unshift(vals[i]));
const inlet=d.result.s1,areaRatio=ref.rho*ref.u/(inlet.rho*inlet.u);
d.result.referenceTable.note='The duct-inlet and upstream reference states have the same stagnation pressure and temperature.';
if(x.openIntake!==false&&addSpillage(d,1/areaRatio)){
 d.model='Ideal open intake + constant-area Rayleigh duct';
 return d;
}
d.result.entryAreaRatio=areaRatio;
d.rows.push({label:'Required inlet / reference area',value:d.result.entryAreaRatio,unit:'Ain/Aref'});
d.result.referenceTable.note='Moving upstream and duct inlet are connected by an ideal isentropic streamtube. The reported Ain/Aref enforces continuity; equal entry areas are not imposed.';
return d;
} if(id==='rayleigh'){x={...x};const gas=gasInfo(x);if(x.reservoirPressureType==='Static pressure'){x.reservoirP0*=p.isentropic(x.ductProblem==='Heat + shock + converging nozzle'?x.M1:x.supplyReferenceMach,gas.gamma).p0p;x.reservoirPressureType='Stagnation pressure';}if(x.inletPressureType==='Stagnation pressure'&&['Two-stage heating to sonic outlet','Heat + shock + converging nozzle'].includes(x.ductProblem)){const M=x.ductProblem==='Two-stage heating to sonic outlet'?x.inletSpeed/Math.sqrt(gas.gamma*gas.R*x.T1):x.M1;x.p1/=p.isentropic(M,gas.gamma).p0p;x.inletPressureType='Static pressure';}}
if(id==='rayleigh'&&x.ductProblem==='Upstream adjustment to sonic outlet'&&x.referencePressureType==='Stagnation pressure'){const g=gasInfo(x).gamma;x={...x,p1:x.p1/p.isentropic(x.M1,g).p0p};}if(id==='rayleigh'&&x.ductProblem==='Upstream adjustment to sonic outlet'){const gas=gasInfo(x),g=gas.gamma,R=gas.R,cp=g*R/(g-1);x={...x,inletT0:x.referenceTemperatureType==='Static temperature'?x.T1*(1+(g-1)*x.M1*x.M1/2):x.inletT0};if(!(x.outletT0>x.inletT0))throw Error('A subsonic inlet adjustment to a sonic heated outlet requires T₀,out > T₀,in.');const ref=p.state(x.M1,x.inletT0/(1+(g-1)*x.M1*x.M1/2),x.p1*1000,g,R),q=cp*(x.outletT0-x.inletT0)/1000;const d=solveDuctSystem(id,{...x,ductProblem:'Reservoir-fed duct',reservoirT0:x.inletT0,reservoirP0:ref.p0/1000,reservoirPressureType:'Stagnation pressure',q,ductSolve:'Sonic outlet'});d.rows=d.rows.filter(r=>r.label!=='Mass flow rate');d.result.referenceTable.note='The initial upstream reference and adjusted duct inlet describe different operating states. Their mass fluxes may differ; this is not a fixed equal-area connection between simultaneous stations.';d.result.initialReference=true;d.inputs=x;d.model='Isentropic upstream adjustment + Rayleigh heating to sonic outlet';d.result.stations.unshift({name:'Initial upstream reference',state:ref,x:-.2});d.result.referenceTable.columns.unshift('Initial upstream reference');const vals=[ref.M,ref.p/1000,ref.T,ref.rho,ref.u,ref.T0,ref.p0/1000];d.result.referenceTable.rows.forEach((r,i)=>r.values.unshift(vals[i]));d.rows.push({label:'Adjusted inlet Mach',value:d.result.s1.M,unit:''},{label:'Critical exit pressure',value:d.result.s2.p/1000,unit:'kPa'},{label:'Mass flux / original mass flux',value:d.result.s1.rho*d.result.s1.u/(ref.rho*ref.u),unit:''});addSpillage(d,d.result.s1.rho*d.result.s1.u/(ref.rho*ref.u));return d;}
const gas=gasInfo(x),g=gas.gamma,R=gas.R,cp=g*R/(g-1),mode=x.ductProblem;const iso=M=>p.isentropic(M,g),fromTotal=(M,P=x.reservoirP0*1000,T=x.reservoirT0)=>p.state(M,T/iso(M).T0T,P/iso(M).p0p,g,R);const shock=s=>{if(s.M<=1)throw Error('A normal shock requires supersonic inflow.');const r=p.normalShock(s.M,g);return p.state(r.M2,s.T*r.T,s.p*r.p,g,R);};const fanno=(s,L)=>{const r=p.fanno({M1:s.M,T1:s.T,p1:s.p,lambda:L,gamma:g,R});if(!r.s2)throw Error('Frictional choking occurs before this station.');return r.s2;};const ray=(s,q)=>{const r=p.rayleigh({M1:s.M,T1:s.T,p1:s.p,q,gamma:g,R});if(!r.s2)throw Error('Thermal choking occurs before this station.');return r.s2;};let stations=[],points=[],rows=[],notice='',shockAt=null;const add=(name,s,z)=>{stations.push({name,state:s,x:z});return s;};const row=(label,value,unit='')=>rows.push({label,value,unit});let s1,s2;
if(id==='rayleigh'&&mode==='Two-stage heating to sonic outlet'){s1=add('Duct inlet',p.state(x.inletSpeed/Math.sqrt(g*R*x.T1),x.T1,x.p1*1000,g,R),0);const first=p.rayleigh({M1:s1.M,T1:s1.T,p1:s1.p,q:x.q*1000,gamma:g,R});if(!first.s2)throw Error('First-stage heat exceeds the fixed-inlet thermal choking limit.');const middle=add('After first heat input',first.s2,.5);s2=add('Sonic outlet',ray(s1,first.qmax),1);row('First-stage heat',x.q,'kJ/kg');row('Additional heat to sonic outlet',(first.qmax-x.q*1000)/1000,'kJ/kg');row('Total heat to sonic outlet',first.qmax/1000,'kJ/kg');for(let i=0;i<=80;i++){const z=i/80,q=z<=.5?x.q*1000*z/.5:x.q*1000+(first.qmax-x.q*1000)*(z-.5)/.5;points.push({x:z,state:ray(s1,q)});}
}else if(id==='rayleigh'&&mode==='Reservoir-fed duct'){let q=x.q*1000;const at=M=>ray(fromTotal(M),q);let M;if(['Heat + outlet Mach','Outlet Mach + outlet pressure'].includes(x.ductSolve)){const Me=x.targetMach;if(!(Me>0&&Me<1))throw Error('This reservoir-fed entry model requires a subsonic specified outlet Mach.');const re=p.rayleighRatios(Me,g);if(x.ductSolve==='Heat + outlet Mach'){const T0e=x.reservoirT0+q/cp;if(!(T0e>0))throw Error('Outlet stagnation temperature must be positive.');M=bracket(m=>p.rayleighRatios(m,g).T0-x.reservoirT0/T0e*re.T0,1e-5,.999999,true);}else{M=bracket(m=>fromTotal(m).p*re.p/p.rayleighRatios(m,g).p-x.backPressure*1000,1e-5,.999999,true);q=cp*x.reservoirT0*(re.T0/p.rayleighRatios(M,g).T0-1);}}
else if(x.ductSolve==='Specified back pressure'&&q<=0){M=bracket(m=>at(m).p-x.backPressure*1000,1e-5,.999999,true);}else if(x.ductSolve==='Specified back pressure'){// The sonic threshold fixes the maximum mass flux.
const choke=bracket(m=>cp*(fromTotal(m).T0/p.rayleighRatios(m,g).T0-fromTotal(m).T0)-q,1e-5,.999999,true);const critical=at(choke);if(x.backPressure*1000<=critical.p){M=choke;notice='Choked exit; external pressure adjustment is not resolved.';}else M=bracket(m=>at(m).p-x.backPressure*1000,1e-5,choke*.999999,true);
}else M=q===0?1:bracket(m=>cp*(fromTotal(m).T0/p.rayleighRatios(m,g).T0-fromTotal(m).T0)-q,1e-8,1,true);s1=add('Adjusted duct inlet',fromTotal(M),0);s2=add('Duct outlet',at(M),1);row('Heat transfer',q/1000,'kJ/kg');row('Heat to sonic state at the current inlet Mach',cp*(s1.T0/p.rayleighRatios(M,g).T0-s1.T0)/1000,'kJ/kg');for(let i=0;i<=80;i++)points.push({x:i/80,state:ray(s1,q*i/80)});
}else if(id==='rayleigh'){s1=add('Duct inlet',x.systemInletType==='Static duct inlet'?p.state(x.M1,x.T1,x.p1*1000,g,R):fromTotal(x.M1),0);const mom=s1.p*(1+g*s1.M*s1.M),target=x.backPressure*1000*iso(1).p0p;const postM=bracket(M=>mom/(1+g*M*M)*iso(M).p0p-target,Math.sqrt((g-1)/(2*g))+1e-7,.999999);const preM=Math.sqrt((1+(g-1)*postM*postM/2)/(g*postM*postM-(g-1)/2));const r1=p.rayleighRatios(s1.M,g),r2=p.rayleighRatios(preM,g),pre=p.state(preM,s1.T*r2.T/r1.T,s1.p*r2.p/r1.p,g,R);const q=cp*(pre.T0-s1.T0);add('Before shock',pre,.7);const post=add('After shock',shock(pre),.7);s2=add('Sonic nozzle outlet',p.state(1,post.T0/iso(1).T0T,post.p0/iso(1).p0p,g,R),1);shockAt=.7;notice='Shock station is schematic; these data determine states, not its axial position.';row('Heat transfer',q/1000,'kJ/kg');row('Nozzle exit / duct area',1/p.areaMach(post.M,g),'Aₑ/Aduct');for(let i=0;i<=56;i++)points.push({x:.7*i/56,state:ray(s1,q*i/56)});points.push({x:.7,state:post});for(let i=1;i<=24;i++){const M=post.M+(1-post.M)*i/24;points.push({x:.7+.3*i/24,state:p.state(M,post.T0/iso(M).T0T,post.p0/iso(M).p0p,g,R)});}
}else {let L=x.lambda;const nozzleM=p.machFromArea(x.systemAreaRatio??2,'supersonic',g);let base=fromTotal(mode==='Duct shock location'?x.M1:nozzleM);const profile=(start,length,a,b)=>{for(let i=0;i<=60;i++)points.push({x:a+(b-a)*i/60,state:fanno(start,length*i/60)});};
if(mode==='Reservoir + nozzle + duct'){const Mi=bracket(m=>p.fannoRatios(m,g).F-L,1e-5,.999999,true),choked=fanno(fromTotal(Mi),L);let M=Mi;if(x.backPressure*1000>choked.p)M=bracket(m=>fanno(fromTotal(m),L).p-x.backPressure*1000,1e-5,Mi*.999999,true);else notice='Choked duct exit; external expansion is not resolved.';s1=add('Duct inlet',fromTotal(M),0);s2=add('Duct outlet',fanno(s1,L),1);profile(s1,L,0,1);row('Critical back pressure',choked.p/1000,'kPa');
}else if(mode==='CD nozzle minimum supply pressure'){L=p.fannoRatios(nozzleM,g).F;s1=fromTotal(nozzleM);let outlet=fanno(s1,L);const factor=x.backPressure*1000/outlet.p;s1=add('Nozzle / duct inlet',fromTotal(nozzleM,x.reservoirP0*1000*factor),0);s2=add('Sonic duct outlet',fanno(s1,L),1);row('Minimum reservoir stagnation pressure',s1.p0/1000,'kPa');row('Limiting friction length',L,'fᴅL/D');profile(s1,L,0,1);
}else if(mode==='CD nozzle + exit shock: friction'){const m=bracket(M=>shock(fanno(base,p.fannoRatios(nozzleM,g).F-p.fannoRatios(M,g).F)).p-x.backPressure*1000,1.000001,nozzleM);L=p.fannoRatios(nozzleM,g).F-p.fannoRatios(m,g).F;s1=add('Nozzle / duct inlet',base,0);const pre=add('Before exit shock',fanno(s1,L),1);s2=add('After exit shock',shock(pre),1);shockAt=1;profile(s1,L,0,1);points.push({x:1,state:s2});row('Required friction length',L,'fᴅL/D');
}else if(mode==='CD nozzle + prescribed shock'&&x.shockCase==='Nozzle throat (limit)'){s1=add('Nozzle / duct inlet',fromTotal(p.machFromArea(x.systemAreaRatio,'subsonic',g)),0);s2=add('Duct outlet',fanno(s1,L),1);profile(s1,L,0,1);notice='Sonic throat limit: no finite shock jump at M = 1.';
}else if(mode==='CD nozzle + prescribed shock'&&x.shockCase==='Nozzle exit'){const upstream=add('Before shock / nozzle exit',base,0);s1=add('After shock / duct inlet',shock(upstream),0);s2=add('Duct outlet',fanno(s1,L),1);shockAt=0;points.push({x:0,state:upstream});profile(s1,L,0,1);
}else {s1=add('Duct inlet',base,0);const at=t=>{const pre=fanno(s1,L*t);return {pre,post:shock(pre),exit:fanno(shock(pre),L*(1-t))};};const t=mode==='Duct shock location'?bracket(t=>at(t).exit.p-x.backPressure*1000,0,Math.min(1,p.fannoRatios(s1.M,g).F/L*(1-1e-9))):1;const z=at(t);add('Before shock',z.pre,t);add('After shock',z.post,t);s2=add('Duct outlet',z.exit,1);shockAt=t;profile(s1,L*t,0,t);profile(z.post,L*(1-t),t,1);row('Shock location',t,'xₛ/L');if(x.ductLength>0)row('Shock distance',t*x.ductLength,'m');}
row('Back pressure for this solution',s2.p/1000,'kPa');row('Friction length',L,'fᴅL/D');}
const pressureRatio={label:'Static-pressure ratio',value:s2.p/s1.p,unit:'pout/pin'};
const totalPressureRatio={label:'Total-pressure ratio',value:s2.p0/s1.p0,unit:'p₀,out/p₀,in'};
if(id==='rayleigh'){
 rows.unshift(
  pressureRatio,
  {label:'Static-temperature ratio',value:s2.T/s1.T,unit:'Tout/Tin'},
  {label:'Density ratio',value:s2.rho/s1.rho,unit:'ρout/ρin'},
  totalPressureRatio,
 );
}else rows.push(pressureRatio,totalPressureRatio);
row('Mass flux',s1.rho*s1.u,'kg/(m²·s)');if(x.ductArea>0&&id==='fanno')row('Mass flow rate',s1.rho*s1.u*x.ductArea,'kg/s');
const props=[['Mach number','',s=>s.M],['Static pressure','kPa',s=>s.p/1000],['Static temperature','K',s=>s.T],['Density','kg/m³',s=>s.rho],['Flow speed','m/s',s=>s.u],['Stagnation temperature','K',s=>s.T0],['Stagnation pressure','kPa',s=>s.p0/1000]];const plots=props.map(([label,unit,get])=>({key:'system-'+label,label:label+(unit?' ('+unit+')':''),chart:{title:label,xlabel:id==='rayleigh'?'Schematic coordinate x/L':'Axial position x/L',ylabel:unit?`${label} (${unit})`:label,zeroBaseline:false,series:[{name:label,points:points.map(z=>[z.x,get(z.state)])}]}}));const result={longitudinal:points,status:id==='rayleigh'&&Math.abs(s2.M-1)<1e-8?'sonic-limit':'ok',ductSystem:true,s1,s2,stations,points,plots,shockAt,referenceTable:{title:'Station properties',columns:stations.map(s=>s.name),rows:props.map(([label,unit,get])=>({label:label+(unit?' ('+unit+')':''),values:stations.map(s=>get(s.state))})),note:notice}};for(const [label,unit,get]of props)for(const s of stations)rows.push({label:s.name+' · '+label,value:get(s.state),unit,panel:'station'});if(id==='rayleigh')result.heatAdded=rows.find(r=>r.label==='Heat transfer')?.value;return {id,inputs:x,gas,model:'Analytical 1D '+mode,result,rows,scene:{kind:'ductSystem',system:result,process:id},chart:plots[0].chart,checks:{},notice,version:'0.2.0'};}
