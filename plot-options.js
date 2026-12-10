import {nozzleMocPlots} from './nozzle-moc.js?v=20261128-wall-coordinates-detail';
import {tubeComparisonNote} from './linearized-tube.js?v=20261206-stagnation-enthalpy';
import {tubeSimilarityProfile} from './tube-input.js?v=20261201-shock-tube-gases';
import {analyticalTubeContactPosition,finiteTubeFrame,finiteTubeScale,sinusoidalReference,sinusoidalVelocity,tubeCellCenter} from './finite-tube.js?v=20261206-reflected-temperature';
import {mixedTubeCellAt} from './tube-multigas.js?v=20261201-full-two-gas-tube';
import {multiRampPlot} from './multi-ramp-inlet.js?v=20261207-supercritical-spike';
import {defaultTrackingEvent,selectTrackingEvent} from './wave-tracker-tables.js?v=20261203-regular-reflection-default';
import {annotateTurningRegions} from './turning-region-markers.js?v=20261120-four-shock-polar';
import {pressureTurningPlot} from './pressure-turning.js?v=20261120-wall-methods-slip';
import {ramjetPlots} from './ramjet-inlet.js?v=20261114-region-markers';
import {ductTemperatureEntropyPlot} from './duct-entropy.js?v=20261124-heated-friction-duct';
import {ductLongitudinalPlots,rayleighDistributionNote,fannoDistributionNote} from './duct-contours.js?v=20261128-duct-station-labels';
import {bodyPlots} from './wedge-cone.js?v=20261207-wedge-region-numbers';
import {comparisonPlots} from './channel-comparison.js?v=20261120-wall-methods';
import {channelTrackingPlots} from './channel-plots.js?v=20261204-channel-plot-profiles';
import {regularChannelPlots} from './regular-channel.js?v=20261120-moc-slip-angle';
import {mocProfilePlots} from './channel-moc.js?v=20261120-wall-methods';
import {channelPlots} from './wave-channel.js?v=20261109-wedge-cone';
import {wallPlots} from './wave-wall.js?v=20261109-wedge-cone';
import {activeChapter6WallGeometry} from './chapter6-book.js?v=20261207-supercritical-spike';
import {airfoilPlots} from './airfoil.js?v=20261128-lab-axes';
import {sonicRelations} from './reference-relations.js?v=20261109-wedge-cone';
import {linspace,deg,rad,isentropic,isentropicRelations,state,normalShock,obliqueShock,expansion,rayleighRatios,fannoRatios,linearAirfoil} from './physics.js?v=20261210-wide-expansion';
const finiteMaps=new WeakMap();
const withSampleFamily=(plots,sampleFamily)=>plots.map(plot=>({...plot,sampleFamily}));
function finiteMapOptions(r){
 if(finiteMaps.has(r))return finiteMaps.get(r);
 const fields=[['pressure','Pressure',1000,'kPa'],['density','Density',1,'kg/m³']];
 const options=fields.map(([property,label,scale,unit])=>{
  const {normalize,min,max}=finiteTubeScale(r.frames,property);
  const rows=r.frames.map(frame=>{
   const values=frame[property];
   if(!r.mixedNumerical)return Float32Array.from(values,normalize);
   return Float32Array.from(r.centers,x=>normalize(values[mixedTubeCellAt(r.left,r.right,frame.contact,r.driverCells,values.length,x)]));
  });
  const title=r.mixedNumerical?`${label} map · two-gas wave reflections in the x–t plane`:r.contactInteraction?`${label} map · shock–contact interaction in the x–t plane`:r.analyticalReflection?`${label} map · first reflection in the x–t plane`:r.analyticalPreview?`${label} map · initial waves in the x–t plane`:r.endPreview?`${label} map · before open-end interaction`:`${label} map · wave reflections in the x–t plane`;
  const analyticalDetail=r.contactInteraction
   ?'At the encounter, the dashed contact changes slope and new waves emerge on its two sides.'
   :r.analyticalReflection
   ?'The first reflected shock separates region 5 from the gas behind the incident shock. The dashed contact separates the two gases.'
   :'The field ends at the first arrival at a tube end or the selected end time. The dashed contact separates the two gases.';
  const analyticalNote=`Analytical ${label.toLowerCase()} on a logarithmic color scale: blue ${(min/scale).toPrecision(4)} to red ${(max/scale).toPrecision(4)} ${unit}. ${analyticalDetail}`;
  return {key:`finite-map-${property}`,label:title,chart:{...r.chart,title,heatmap:{left:r.left,right:r.right,end:r.end*1000,rows,leftFractions:r.movingPiston?r.frames.map(frame=>frame.left/r.right):undefined}},
   note:r.analyticalPreview?analyticalNote:`Numerical ${label.toLowerCase()} on a logarithmic color scale: blue ${(min/scale).toPrecision(4)} to red ${(max/scale).toPrecision(4)} ${unit}. Colors are interpolated between computed samples. ${r.mixedNumerical?'The dashed line is the tracked material contact. Solid and dotted white lines mark the early analytical reference waves. Later reflections and interactions appear in the numerical field.':r.endPreview?'The existing solution is clipped before a response at an open end. No boundary release or returning wave is solved.':r.sinusoidal?'The dark curve is the piston trajectory. The colored field shows the compression and expansion waves and their reflections at the closed end.':r.closedValve?'The dark sloping boundary is the piston, and the fixed boundary is the closed valve. The white line traces the initial valve shock until it reaches the piston. Later reflections appear in the colored field.':r.singleStagePiston?'The dark sloping boundary is the moving piston. The white line traces the launch shock up to the first wall encounter. Later reflections appear in the colored field.':r.movingPiston?'The dark sloping boundary is the moving piston. The blank area is outside the gas. The solid and dashed white lines mark the first and second launch shocks where the analytical paths apply. Reflected waves are visible in the colored field.':r.referenceEnd===0?'The closed walls produce waves from t = 0 in the moving gas. The colored field shows the resulting waves and interactions.':'Solid white lines trace the incident and first reflected shocks. The long-dashed line traces the contact surface between the two gases. The dotted and dash-dot lines mark the fan’s leading and trailing edges. The upper view shows the original banded expansion fan before the first wall reflection. Later waves appear in the numerical pressure field. '} The horizontal cursor shows the selected time.`};
 });
 finiteMaps.set(r,options);
 return options;
}
// Each selectable property has its own units and axis. Unavailable states are omitted.
function basePlotOptions(d,time=.001){
 if(d.result.multiRamp)return [{key:'multi-inlet-p-theta',label:'Pressure–deflection diagram',chart:multiRampPlot(d.result),note:'θ is absolute to horizontal. A normal shock increases pressure without changing flow direction.'}];
 if(d.result.ramjet)return ramjetPlots(d.result).filter(p=>p.key==='inlet-p-theta');
 if(d.result.ductSystem)return d.result.plots;
 const {id,inputs:x,result:r}=d,g=x.gamma??1.4,R=x.R??287,options=[];
 const add=(key,label,xlabel,ylabel,points,extra={})=>options.push({key,label,chart:{title:label,xlabel,ylabel,zeroBaseline:false,series:[{name:label,points:points.filter(p=>p.every(Number.isFinite))}],...extra}});
 const family=(prefix,xlabel,samples,properties)=>{for(const [key,label,unit,value] of properties){
  add(prefix+key,label,xlabel,unit,samples.map(([a,s])=>[a,value(s)]));
  options.at(-1).sampleFamily=prefix;
 }};
 if(id==='wall'&&r.simpleCorner)return basePlotOptions({...d,id:r.cornerKind},time);
 if(id==='wall')return withSampleFamily(r.comparison?comparisonPlots(r,x.comparisonStation):r.interaction?regularChannelPlots(r):r.moc?mocProfilePlots(r,x.mocStation):r.channel?channelPlots(r):wallPlots(r),'wall-profile');
 if(id==='airfoil')return withSampleFamily(airfoilPlots(r),'airfoil-surface');
 if(['rayleigh','fanno'].includes(id))options.push(...withSampleFamily(ductLongitudinalPlots(id,r),'duct-axial-profile'));
 const original={key:'overview',label:d.chart.title,chart:d.chart};if(!['foundations','rayleigh','fanno','balances','oblique'].includes(id))options.push(original);
 if(id==='foundations'){
  const samples=[...new Set([...linspace(.02,Math.max(5,x.M*1.15),201),x.M])].sort((a,b)=>a-b).map(m=>[m,{...state(m,x.T1,x.p1*1000,g,R),...isentropicRelations(m,g)}]);
  family('iso-','Mach number M',samples,[['pP0','Pressure ratio p/p₀','p/p₀',s=>s.pP0],['rhoRho0','Density ratio ρ/ρ₀','ρ/ρ₀',s=>s.rhoRho0],['TT0','Temperature ratio T/T₀','T/T₀',s=>s.TT0],['pPstar','Pressure ratio p/p*','p/p*',s=>s.pPstar],['rhoRhostar','Density ratio ρ/ρ*','ρ/ρ*',s=>s.rhoRhostar],['TTstar','Temperature ratio T/T*','T/T*',s=>s.TTstar],['areaRatio','Critical area ratio A/A*','A/A*',s=>s.areaRatio],['machAngle','Mach angle μ','μ (°)',s=>s.machAngle??NaN],['pmAngle','Prandtl–Meyer angle ν','ν (°)',s=>s.pmAngle??NaN]]);
  // Direct ratios are more useful than mixing inverse stagnation ratios by default.
  options.forEach(o=>o.note='Static inlet temperature and pressure are held fixed. Sonic reference uses the same stagnation state. Angle curves start at M ≥ 1; M = 0 is excluded from the area-ratio curve.');
 }else if(id==='normal'){
  const a=state(x.M1,x.T1,x.p1*1000,g,R),samples=linspace(1,Math.max(5,x.M1*1.1)).map(m=>{const n=normalShock(m,g);return [m,{...n,b:state(n.M2,x.T1*n.T,x.p1*1000*n.p,g,R)}];});
  family('normal-','M₁',samples,[['M','M₂','M₂',s=>s.M2],['p','Pressure ratio','p₂/p₁',s=>s.p],['rho','Density ratio','ρ₂/ρ₁',s=>s.rho],['T','Temperature ratio','T₂/T₁',s=>s.T],['p0','Stagnation-pressure recovery','p₀₂/p₀₁',s=>s.p0],['u','Speed ratio','u₂/u₁',s=>s.u],['dsR','Normalized entropy increase','Δs/R',s=>s.ds_R],['u1','Upstream speed','u₁ (m/s)',s=>s.b.u/s.u],['ds','Entropy increase','Δs (J/(kg·K))',s=>R*s.ds_R],['p2','Downstream pressure','p₂ (kPa)',s=>s.b.p/1000],['T2','Downstream temperature','T₂ (K)',s=>s.b.T],['rho2','Downstream density','ρ₂ (kg/m³)',s=>s.b.rho],['u2','Downstream speed','u₂ (m/s)',s=>s.b.u],['p02','Downstream stagnation pressure','p₀₂ (kPa)',s=>s.b.p0/1000],['T02','Stagnation temperature','T₀ (K)',s=>s.b.T0]]);
 }else if(id==='rayleigh'||id==='fanno'){
  const inletMach=r.s1.M;
  const fn=id==='rayleigh'?rayleighRatios:fannoRatios,ms=[...new Set([...linspace(.12,Math.max(4,inletMach*1.1,(r.s2?.M??0)*1.1)),inletMach,1,...(r.s2?[r.s2.M]:[])])].sort((a,b)=>a-b),samples=ms.map(m=>[m,{...fn(m,g),...(id==='fanno'?{T0:1}:{})}]);
  family(id+'-','Mach number M',samples,[['p','Static pressure ratio','p/p*',s=>s.p],['T','Static temperature ratio','T/T*',s=>s.T],['rho','Density ratio','ρ/ρ*',s=>s.rho],['u','Speed ratio','u/u*',s=>s.u],['T0','Stagnation-temperature ratio','T₀/T₀*',s=>s.T0],['p0','Stagnation-pressure ratio','p₀/p₀*',s=>s.p0]]);
  if(id==='rayleigh'){
   const inletRatio=fn(inletMach,g).T0,cp=g*R/(g-1),inletT0=r.s1.T0;
   add('rayleigh-heat','Heat relative to inlet','Mach number M','q (kJ/kg)',samples.map(([m,s])=>[m,cp*(inletT0*s.T0/inletRatio-inletT0)/1000]));
   options.at(-1).sampleFamily=id+'-';
  }
  add('entropy-star','Entropy deficit to sonic reference','Mach number M','(s* − s)/R',ms.map(m=>[m,sonicRelations(id,m,g).entropyToStar]));
  options.at(-1).sampleFamily=id+'-';
  if(id==='fanno'){
   add('friction','Available friction length','Mach number M','fᴅL*/D',ms.map(m=>[m,fn(m,g).F]));
   options.at(-1).sampleFamily=id+'-';
  }
 }else if(id==='oblique'||id==='expansion'){
  let samples,xlabel;
  if(id==='oblique'){xlabel='Flow turn θ (°)';samples=linspace(0,deg(r.thetaMax)*(1-1e-8),121).map(t=>[t,obliqueShock(x.M1,rad(t),g,x.branch)]);}
  else{
   xlabel='Flow turn θ (°)';
   const selected=r.effectiveTurn??x.theta,end=Math.max(selected,.001);
   samples=linspace(0,end,121).map((t,i)=>[t,i===120&&end===selected?r:expansion(x.M1,rad(t),g)]);
  }
  if(id==='oblique')add('beta','Shock angle',xlabel,'β (°)',samples.map(([t,s])=>[t,deg(s.beta)]));
  family('wave-',xlabel,samples,[['M','Downstream Mach','M₂',s=>s.M2],['p','Pressure ratio','p₂/p₁',s=>s.p],['T','Temperature ratio','T₂/T₁',s=>s.T],['rho','Density ratio','ρ₂/ρ₁',s=>s.rho],['p0','Stagnation-pressure recovery','p₀₂/p₀₁',s=>s.p0]]);
  add('wave-speed','Speed ratio',xlabel,'u₂/u₁',samples.map(([t,z])=>[t,z.M2/x.M1*Math.sqrt(z.T)]));
  if(r.simpleCorner)family('wave-dimensional-',xlabel,samples.map(([angle,w])=>[angle,state(w.M2,x.T1*w.T,x.p1*1000*w.p,g,R)]),[['p','Downstream pressure','p (kPa)',z=>z.p/1000],['T','Downstream temperature','T (K)',z=>z.T],['rho','Downstream density','ρ (kg/m³)',z=>z.rho],['u','Downstream speed','u (m/s)',z=>z.u],['p0','Downstream stagnation pressure','p₀ (kPa)',z=>z.p0/1000],['T0','Downstream stagnation temperature','T₀ (K)',z=>z.T0]]);
  for(const option of options)if(option.key==='beta'||option.key.startsWith('wave-'))option.sampleFamily='wave-turn';
 }else if(id==='cone'){
  if(r.bodyLab)return withSampleFamily(bodyPlots(r),'body-flow-profile').filter(o=>o.chart.series.some(s=>s.points.length));
  if(!r.history)return [];
  const samples=r.history.map(s=>[deg(s.theta),s]).reverse();
  const post=r.history[0],postSpeed=Math.hypot(post.vr,post.vt);
  const properties=[['M','Mach number','M',s=>s.M],['p','Static pressure ratio','p/p₂',s=>s.p/post.p],['T','Static temperature ratio','T/T₂',s=>s.T/post.T],['rho','Density ratio','ρ/ρ₂',s=>s.rho/post.rho],['u','Flow speed ratio','u/u₂',s=>Math.hypot(s.vr,s.vt)/postSpeed],['vr','Radial velocity component ratio','Vᵣ/Vᵣ₂',s=>s.vr/post.vr],['vt','Polar velocity component ratio','Vθ/Vθ₂',s=>s.vt/post.vt],['turn','Flow direction','δ (°)',s=>deg(s.theta+Math.atan2(s.vt,s.vr))],['p0','Stagnation-pressure ratio','p₀/p₀₂',s=>s.p*isentropic(s.M,g).p0p/(post.p*isentropic(post.M,g).p0p)],['T0','Stagnation-temperature ratio','T₀/T₀₂',s=>s.T*isentropic(s.M,g).T0T/(post.T*isentropic(post.M,g).T0T)]];
  // Plot the integrated field from the cone surface to the downstream side of the shock.
  options.shift();
  for(const [key,label,unit,value] of properties){
   const points=samples.map(([theta,z])=>[theta,value(z)]);
   add('cone-'+key,label+' · cone to shock','Polar angle θ (°)',unit,points,{markers:[{name:'Cone surface',x:points[0][0],y:points[0][1]},{name:'Shock · downstream',x:points.at(-1)[0],y:points.at(-1)[1],anchor:'end'}]});
   options.at(-1).sampleFamily='cone-angular-profile';
   options.at(-1).note='Cone surface → downstream side of shock · reference state 2: immediately behind shock';
  }
 }else if(id==='nozzle'){
  if(r.external){const j=r.external,exp=j.status==='expansion',samples=exp?j.samples.map(z=>[deg(z.theta),z]):j.outlet?[[0,j.inlet],[.5,j.inlet],[.5,j.outlet],[1,j.outlet]]:[[0,j.inlet],[1,j.inlet]];
   family('external-',exp?'Flow turn θ (°)':'Across local wave · schematic coordinate',samples,[['M','External Mach','M',s=>s.M],['p','External pressure','p (kPa)',s=>s.p/1000],['T','External temperature','T (K)',s=>s.T],['rho','External density','ρ (kg/m³)',s=>s.rho],['u','External speed','u (m/s)',s=>s.u],['p0','External stagnation pressure','p₀ (kPa)',s=>s.p0/1000],['T0','External stagnation temperature','T₀ (K)',s=>s.T0]]);
  }
  if(!r.external||x.nozzleView==='Nozzle + external waves'){
   family('nozzle-','Axial position x/L',r.points.map(s=>[s.x,s]),[['M','Mach number','M',s=>s.M],['p','Static pressure','p (kPa)',s=>s.P/1000],['T','Static temperature','T (K)',s=>s.T],['rho','Density','ρ (kg/m³)',s=>s.rho],['u','Flow speed','u (m/s)',s=>s.u],['a','Speed of sound','a (m/s)',s=>Math.sqrt(g*R*s.T)],['p0','Stagnation pressure','p₀ (kPa)',s=>s.P*isentropic(s.M,g).p0p/1000],['T0','Stagnation temperature','T₀ (K)',s=>s.T*isentropic(s.M,g).T0T],['area','Cross-sectional area','A (cm²)',s=>s.area*1e4],['mass','Mass flow rate','ṁ (kg/s)',s=>s.massFlow]]);
  }
 }else if(id==='balances'){
  const samples=[[1,r.a],[2,r.b]];
  family('cv-','Station: 1 inlet · 2 outlet',samples,[['p','Static pressure','p (kPa)',s=>s.p/1000],['T','Static temperature','T (K)',s=>s.T],['rho','Density','ρ (kg/m³)',s=>s.rho],['M','Mach number','M',s=>s.M],['u','Flow speed','u (m/s)',s=>s.u],['h','Enthalpy','h (kJ/kg)',s=>r.cp*s.T/1000],['ke','Kinetic energy','u²/2 (kJ/kg)',s=>s.u*s.u/2000],['h0','Total specific energy','h₀ (kJ/kg)',s=>r.cp*s.T0/1000],['T0','Stagnation temperature','T₀ (K)',s=>s.T0],['p0','Stagnation pressure','p₀ (kPa)',s=>s.p0/1000]]);
  for(const [k,t] of Object.entries(r.terms)){const scale=k==='energy'?1000:1;add('cv-terms-'+k,k+' balance · signed contributions','Contribution number',k==='energy'?'kW':t.unit,t.terms.map(([,v],i)=>[i+1,v/scale]),{scatter:true,zeroBaseline:true});options.at(-1).note=t.terms.map(([name],i)=>`${i+1}: ${name}`).join(' · ');}
  add('cv-mass','Mass flow rate','Station','ṁ (kg/s)',[[1,r.m1],[2,r.m2]]);add('cv-area','Area','Station','A (cm²)',[[1,r.A1*1e4],[2,r.A2*1e4]]);
 }else if(id==='linear'){
  for(const s of d.chart.series)add('surface-'+s.name,s.name,'Chord position x/c','Cp',s.points);
  family('airfoil-','Angle of attack α (°)',linspace(-10,10,121).map(a=>[a,linearAirfoil({...x,alpha:a})]),[['CL','Lift coefficient','CL',s=>s.CL],['CD','Wave-drag coefficient','CD,wave',s=>s.CD],['UF','Upper-front pressure coefficient','Cp',s=>s.CpUF],['UR','Upper-rear pressure coefficient','Cp',s=>s.CpUR],['LF','Lower-front pressure coefficient','Cp',s=>s.CpLF],['LR','Lower-rear pressure coefficient','Cp',s=>s.CpLR]]);
 }else if(id==='collision'){
  const samples=Object.entries(r.regions).map(([n,z])=>[Number(n),{M:z.M,p:z.p/r.regions[1].p,T:z.T/r.regions[1].T,rho:z.rho/r.regions[1].rho,p0:z.p0/r.regions[1].p0}]);
  family('regions-','Region number · comparison only',samples,[['M','Region Mach numbers','M',s=>s.M],['p','Region pressure ratios','p/p₁',s=>s.p],['T','Region temperature ratios','T/T₁',s=>s.T],['rho','Region density ratios','ρ/ρ₁',s=>s.rho],['p0','Region stagnation-pressure recovery','p₀/p₀₁',s=>s.p0]]);
  options.filter(o=>o.key.startsWith('regions-')).forEach(o=>{o.chart.scatter=true;o.note='Independent uniform regions are compared; points do not represent a spatial path.';});
 }else if(id==='tube'){
  if(r.acoustic)return [{key:'tube-method-waves',label:r.acoustic.chart.title,chart:r.acoustic.chart,note:r.acoustic.note??tubeComparisonNote}];
  let samples, profileNote;
  if(r.finiteTube){
   options.splice(0,1,...finiteMapOptions(r));
   if(r.movingPiston){
    const title=r.endPreview?'Pressure history at the domain edges':r.closedValve?'Pressure history at the piston and valve':'Pressure history at the piston and fixed wall';
    options.push({key:'piston-wall-pressure',label:title,chart:{title,xlabel:'Time t (ms)',ylabel:'p (kPa)',series:[
     {name:r.endPreview?.left==='Open end'?'Cell next to upstream reference':'Cell next to piston',points:r.frames.map(frame=>[frame.time*1000,frame.pressure[0]/1000])},
     {name:r.endPreview?.right==='Open end'?'Cell next to open end':r.closedValve?'Cell next to closed valve':'Cell next to fixed wall',points:r.frames.map(frame=>[frame.time*1000,frame.pressure.at(-1)/1000])}
    ]},note:r.endPreview?'Before-interaction preview at the domain edges.':'Numerical pressure adjacent to each reflecting boundary.'});
   }
   if(r.sinusoidal){
    const f=finiteTubeFrame(r,time),dx=(r.right-f.left)/r.centers.length;
    const usable=[];
    r.centers.forEach((_,i)=>{
     const position=f.left+(i+.5)*dx;
     if(f.time<(2*r.right-position)/r.a1)usable.push([position,i]);
    });
    for(const [key,label,unit,read,reference] of [
     ['u','Velocity','u (m/s)',i=>f.velocity[i],s=>s.u],
     ['p','Pressure','p (kPa)',i=>f.pressure[i]/1000,s=>s.p/1000]
    ]){
     const title=`${label} · Small-amplitude comparison`;
     if(usable.length)options.push({key:`tube-profile-sine-${key}`,label:title,sampleFamily:'sinusoidal-comparison',chart:{title,xlabel:'Position x (m)',ylabel:unit,zeroBaseline:false,series:[
      {name:'Numerical Euler solution',points:usable.map(([x,i])=>[x,read(i)]),color:'#176f9c'},
      {name:'Small-amplitude solution',points:usable.map(([x])=>[x,reference(sinusoidalReference(r,x,f.time))]),color:'#d47822',dash:'5 3'}
     ]},note:usable.length?`Comparison at ${(f.time*1000).toFixed(2)} ms in cells ahead of the returning reflected wave. The linear comparison uses u = εa₁ sin[ω(t − x/a₁)] for 0 < t − x/a₁ < N/f and p − p₁ = ρ₁a₁u.`:'The reflected wave has reached the whole tube. Select an earlier time to compare with the book’s outgoing-wave solution.'});
    }
    const title='Prescribed sinusoidal piston motion';
    options.push({key:'sinusoidal-motion',label:title,chart:{title,xlabel:'Time t (ms)',ylabel:'uₚ (m/s)',series:[
     {name:'Piston velocity',points:r.frames.map(frame=>[frame.time*1000,sinusoidalVelocity(r.motion,frame.time)])}
    ]},note:'The piston completes the chosen number of cycles and returns to its initial position, then remains stationary.'});
   }
   const frame=finiteTubeFrame(r,time);
   const contact=r.analyticalPreview?analyticalTubeContactPosition(r,frame.time):null;
   samples=r.centers.map((x,i)=>{
    if(r.movingPiston||r.mixedNumerical)x=tubeCellCenter(r,frame,i);
    const driver=r.mixedNumerical?i<r.driverCells:contact!==null&&x<contact;
    const gas=driver?r.driverGas:{gamma:g,R};
    const p=frame.pressure[i],rho=frame.density[i],u=frame.velocity[i],T=p/(rho*gas.R);
    return [x,{p,rho,u,T,M:Math.abs(u)/Math.sqrt(gas.gamma*p/rho),gamma:gas.gamma,R:gas.R}];
   });
   profileNote=`${r.analyticalPreview?'Analytical states sampled along the tube':'Numerical cell averages'} at t = ${(frame.time*1000).toFixed(2)} ms. ${r.movingPiston?'The profile starts at the current piston face.':'The diaphragm was at x = 0.'}`;
  }else if(r.valveClosure){
   const t=Math.min(1,Math.max(1e-6,time)), shock=-r.speed*t;
   samples=[[shock*1.2,r.upstream],[shock,r.upstream],[shock,r.downstream],[0,r.downstream]];
   options.splice(0,1,...r.plots);
   profileNote=`Laboratory-frame profile at t = ${t.toPrecision(4)} s. The valve is at x = 0; the shock moves toward negative x.`;
  }else if(r.twoStagePiston){
   const t=Math.min(r.catchTime,Math.max(0,time));
   const first=r.first.speed*t;
   const secondActive=t>=r.delay;
   const piston=secondActive?r.launchX+r.second.after.u*(t-r.delay):r.first.after.u*t;
   const [ahead,between,behind]=r.regions;
   samples=[[piston,secondActive?behind:between]];
   if(secondActive&&t<r.catchTime){
    const second=Math.min(first,r.launchX+r.second.speed*(t-r.delay));
    samples.push([second,behind],[second,between]);
   }
   samples.push([first,secondActive&&t===r.catchTime?behind:between],[first,ahead],[first+Math.max(1,first-piston)*.2,ahead]);
   options.splice(0,1,...r.plots);
   profileNote=`Laboratory-frame profile at t = ${t.toPrecision(4)} s, measured from initial piston motion. The profile starts at the piston face and ends in the undisturbed gas.`;
  }else{
   const t=Math.max(1e-6,time),bounds=[r.head*t,r.tail*t,r.contact*t,r.shockSpeed*t],left=Math.min(-1,bounds[0]*1.1),right=Math.max(1.8,bounds.at(-1)*1.1);
   const sample=tubeSimilarityProfile(x,r,r.driverGas??{gamma:g,R});
   const positions=[...linspace(left,right,220),...bounds.flatMap(b=>[b-1e-9,b+1e-9])].sort((a,b)=>a-b);
   samples=positions.map(z=>[z,sample(z/t)]);
   original.note='The solid black line is the incident shock. The dashed amber line is the contact surface separating the two gases. The first and last blue lines mark the expansion fan edges; the thin blue rays between them are acoustic characteristics (dx/dt = u − a).';
   profileNote=`Analytical infinite-tube similarity solution at t = ${(t*1000).toFixed(3)} ms, before end-wall reflections.`;
  }
  family('tube-profile-','Position x (m)',samples,[['p','Pressure profile','p (kPa)',s=>s.p/1000],['T','Temperature profile','T (K)',s=>s.T],['rho','Density profile','ρ (kg/m³)',s=>s.rho],['u','Velocity profile','u (m/s)',s=>s.u],['M','Laboratory-frame Mach profile','M = |u|/a',s=>s.M],['a','Sound-speed profile','a (m/s)',s=>Math.sqrt((s.gamma??g)*(s.R??R)*s.T)],['T0','Stagnation-temperature profile','T₀ (K)',s=>s.T*isentropic(s.M,s.gamma??g).T0T],['p0','Stagnation-pressure profile','p₀ (kPa)',s=>s.p*isentropic(s.M,s.gamma??g).p0p/1000],['h0','Stagnation-enthalpy profile','h₀ (kJ/kg)',s=>((s.gamma??g)*(s.R??R)*s.T/((s.gamma??g)-1)+s.u*s.u/2)/1000]]);
  options.filter(o=>o.key.startsWith('tube-profile-')).forEach(o=>o.note=profileNote);
  const separateGases=r.driverGas&&(r.driverGas.gamma!==g||r.driverGas.R!==R);
  const initialVelocity=r.incident?.initialVelocity??r.initialVelocity??((r.closedValve||r.valveClosure)?x.valveInletSpeed:0);
  const enthalpyPoints=samples.map(([position,s])=>{
   const gamma=s.gamma??g,gasConstant=s.R??R;
   const initialTemperature=separateGases&&(gamma!==g||gasConstant!==R)?x.T4:x.T1;
   const cp=gamma*gasConstant/(gamma-1);
   return [position,(cp*(s.T-initialTemperature)+(s.u**2-initialVelocity**2)/2)/1000];
  });
  add('tube-profile-enthalpy','Stagnation enthalpy change profile','Position x (m)','Δh₀ (kJ/kg)',enthalpyPoints);
  options.at(-1).sampleFamily='tube-profile-';
  options.at(-1).note=profileNote+' '+(separateGases
   ?'The reference is the initial laboratory-frame stagnation enthalpy of each gas.'
   :r.driverGas?'The reference is the initial laboratory-frame stagnation enthalpy of the driven gas.'
   :'The reference is the initial laboratory-frame stagnation enthalpy of the gas.');
  if(r.tubeComparison)options.unshift({key:'tube-method-waves',label:r.tubeComparison.chart.title,chart:r.tubeComparison.chart,note:r.tubeComparison.note??tubeComparisonNote});
 }
 if(['rayleigh','fanno'].includes(id))for(const o of options){if(o.key.includes('-axial-'))continue;if(o.label.includes('ratio')){o.label+=` (${o.chart.ylabel})`;o.chart.title=o.label;o.chart.series.forEach(s=>s.name=o.label);}o.chart.markers=[['Inlet',r.s1],['Outlet',r.s2]].filter(([,s])=>s).flatMap(([name,s])=>{const point=o.chart.series[0]?.points.find(p=>Math.abs(p[0]-s.M)<1e-10);return point?[{name,x:point[0],y:point[1],anchor:name==='Outlet'?'end':'start'}]:[]});}
 return options.filter(o=>id!=='normal'||['normal-M','normal-p','normal-rho','normal-T','normal-p0','normal-dsR'].includes(o.key)).filter(o=>o.chart.series.some(s=>s.points.length));
}

const ductSetupLabels={
 profile:'Axial flow profiles',
 relations:'Sonic-reference relations',
 entropy:'Temperature–entropy diagram',
};
export function ductPlotSetups(plots){
 return Object.entries(ductSetupLabels).map(([key,label])=>({
  key,label,plots:plots.filter(plot=>plot.ductSetup===key),
 })).filter(setup=>setup.plots.length);
}

const channelSetupLabels={
 'channel-axial':'Along the channel',
 'channel-section':'Across the channel',
 'channel-shocks':'Shock properties',
 'channel-polar':'Pressure–deflection diagram',
};
export function experimentPlotSetups(plots){
 if(!plots.some(plot=>plot.plotSetup))return ductPlotSetups(plots);
 return Object.entries(channelSetupLabels).map(([key,label])=>({
  key,label,plots:plots.filter(plot=>plot.plotSetup===key),
 })).filter(setup=>setup.plots.length);
}

export const isCustomWall=({id,inputs})=>id==='wall'&&activeChapter6WallGeometry(inputs)==='Custom wall';

function trackedPlotOptions(d,pressureOnly){
 const result={...d.result};
 if(result.finalStreamMatch&&!d.inspectTrackingEvent){
  const source={...d,result:result.finalStreamMatch};
  const turning=pressureTurningPlot(source);
  return turning?[annotateTurningRegions(source,turning)]:[];
 }
 selectTrackingEvent(result,result.selectedTrackingEvent??defaultTrackingEvent(result));
 const source={...d,result};
 const turning=pressureTurningPlot(source);
 const polar=turning?annotateTurningRegions(source,turning):null;
 if(pressureOnly){
  if(polar)return [polar];
  if(result.status!=='ok'||result.tracking.events.length)return [];
  const label='Pressure–deflection diagram';
  return [{key:'pressure-turning',label,chart:{title:label,xlabel:'Flow direction θ (°)',ylabel:'p/p₁',
   scatter:true,zeroBaseline:false,series:[{name:'Uniform flow',points:[[deg(result.s1.theta),1]]}],
  }}];
 }
 const profiles=channelTrackingPlots(result,d.inputs.trackingStation);
 return polar?[{...polar,plotSetup:'channel-polar'},...profiles]:profiles;
}

function ductPlotOptions(data,time){
 const {id,inputs,result:r,gas,rows}=data;
 const rayleigh=id==='rayleigh';
 const value=n=>Number(n.toPrecision(5));
 const gamma=`γ = ${value(gas.gamma)}`;
 const inlet=`M₁ = ${value(r.s1.M)}, T₁ = ${value(r.s1.T)} K, p₁ = ${value(r.s1.p/1000)} kPa`;
 const friction=r.frictionLength??r.lambda??(r.ductSystem?rows?.find(row=>row.unit==='fᴅL/D')?.value:rayleigh?undefined:inputs.lambda);
 const operatingPoint=r.fullSystem
  ? `Reservoir p₀ = ${value(r.reservoir.p/1000)} kPa, T₀ = ${value(r.reservoir.T0)} K, pᵦ = ${value(r.backPressure/1000)} kPa`
  : `Duct inlet ${inlet}`;
 const settings=[operatingPoint,gamma];
 if(Number.isFinite(r.heatAdded)&&!r.heatedFriction&&r.s2)settings.push(`q = ${value(r.heatAdded)} kJ/kg`);
 if(Number.isFinite(friction))settings.push(`fᴅL/${r.heatedFriction?'Dₕ':'D'} = ${value(friction)}`);
 const caseConditions=`Fixed case · ${settings.join(' · ')}.`;
 const normalized=`Local Mach varies at fixed ${gamma}. The star (*) denotes the sonic state at M = 1. The markers identify the available inlet and outlet states.`;
 const referenceNote=rayleigh
  ? `For q, the reference is the selected inlet (M₁ = ${value(r.s1.M)}, T₀₁ = ${value(r.s1.T0)} K). The inlet branch and choking limit bound the reachable states.`
  : 'Stagnation temperature is constant. The inlet branch and choking limit bound the reachable states.';

 const distribution=inputs.ductProblem==='Heat + shock + converging nozzle'
  ? 'Uniform heating in the straight duct. The shock and isentropic exit nozzle are shown on a schematic coordinate.'
  : rayleigh?rayleighDistributionNote:fannoDistributionNote;
 const base=basePlotOptions(data,time);
 const plots=r.fannoRayleigh?base:[...base,ductTemperatureEntropyPlot(data)];
 return plots.map(plot=>{
  if(plot.key==='duct-temperature-entropy')
   return {...plot,ductSetup:'entropy',conditions:`Flow path for the selected case. ${caseConditions}`};
  if(r.ductSystem||plot.key.includes('-axial-'))
   return {...plot,ductSetup:'profile',conditions:caseConditions,
    note:plot.note??distribution};
  return {...plot,ductSetup:'relations',conditions:normalized,note:referenceNote};
 });
}

export function plotOptions(d,time=.001,{expandNozzleWall=false,includeSurfacePlots=false}={}){
 if(d.id==='nozzle-design')return nozzleMocPlots(d.result.designs??[d.result],{expandWall:expandNozzleWall});
 if(d.id==='rayleigh'||d.id==='fanno')return ductPlotOptions(d,time);
 if(d.result.calculatorPlots)return d.result.calculatorPlots;
 if(d.id==='critical-mach')return [{key:'critical-mach',label:d.chart.title,chart:d.chart,
  note:d.result.corrections
   ?'Each colored dot marks where that correction predicts local Mach 1 at the minimum-pressure point.'
   :'At the intersection, the minimum surface pressure corresponds to local Mach 1.'}];
 if(d.id==='airfoil'||d.id==='cone'&&d.inputs.bodyGeometry==='Wedge')
  return includeSurfacePlots?basePlotOptions(d,time):[];
 if(d.result.multiRamp)return basePlotOptions(d,time);
 const pressureOnly=isCustomWall(d);
 if(d.result.wallReference){
  const source={...d,result:d.result.wallReference};
  const turning=source.result.ramjet?ramjetPlots(source.result)[0]:pressureTurningPlot(source);
  const plots=pressureOnly?[]:basePlotOptions(d,time);
  if(turning)plots.push(annotateTurningRegions(source,{...turning,label:source.result.shockFan?
   'Pressure–deflection · Shock–Expansion':'Pressure–deflection · analytical reference'}));
  return plots;
 }
 if(d.result.tracking)return trackedPlotOptions(d,pressureOnly);
 if(pressureOnly||d.id==='collision'||d.result.shockFan){
  const turning=pressureTurningPlot(d);
  return turning?[annotateTurningRegions(d,turning)]:[];
 }
 const plots=basePlotOptions(d,time),turning=pressureTurningPlot(d);
 const expansion=d.id==='expansion'||d.result.simpleCorner&&d.result.cornerKind==='expansion';
 const formulas={overview:'ν(M) = √((γ+1)/(γ−1)) atan√((γ−1)(M²−1)/(γ+1)) − atan√(M²−1)\nν(M₂) = ν(M₁) + |θ₂ − θ₁|', 'wave-p':'p₂/p₁ = [(1 + (γ−1)M₁²/2)/(1 + (γ−1)M₂²/2)]^(γ/(γ−1))','wave-T':'T₂/T₁ = (1 + (γ−1)M₁²/2)/(1 + (γ−1)M₂²/2)','wave-rho':'ρ₂/ρ₁ = (T₂/T₁)^(1/(γ−1))','wave-p0':'p₀₂/p₀₁ = 1 (isentropic expansion)','wave-speed':'u₂/u₁ = (M₂/M₁) √(T₂/T₁)','pressure-turning':'p/p₁ = [(1 + (γ−1)M₁²/2)/(1 + (γ−1)M(θ)²/2)]^(γ/(γ−1)); ν(M(θ)) − ν(M₁) = |θ − θ₁|'};
 const choices=turning?(turning.chart.interactionPolar?[turning,...plots]:[...plots,turning]):plots;
 return choices.filter(p=>!expansion||p.key!=='wave-M'&&!p.key.startsWith('wave-dimensional-')).map(p=>annotateTurningRegions(d,expansion?{...p,formula:formulas[p.key]}:p));}
