// Keep the useful case-by-case comparison, without re-listing identical
// prescribed inputs. Calculated outputs (including identical output values)
// remain comparable unless they duplicate a prescribed value.
const same=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(a),Math.abs(b));
export function comparisonRows(d,exp){
 const labels=exp.inputs.map(r=>r.label),has=re=>labels.some(t=>re.test(t));
 const kind=d.id;
 const givenMach=has(/(?:Known|Specified) outlet Mach/i);
 const givenPressure=has(/Specified outlet pressure/i);
 const givenShockSection=has(/Specified shock section/i);
 const givenWave=has(/Specified wave angle/i),givenDownstreamMach=has(/Specified downstream Mach/i),givenObliquePressure=has(/Specified pressure ratio/i);
 const givenIncident=has(/Specified incident shock pressure ratio/i);
 return exp.rows.filter(row=>{
  if(!same(row.exact,row.ai))return true;
  const label=row.label;
  if(kind==='heat-friction'&&/^(?:Outlet stagnation temperature|Stagnation-temperature ratio|Net heat transfer)/.test(label))return false;
  if(['rayleigh','fanno'].includes(kind)){
   if(/^Inlet (?:Mach|static pressure|static temperature|density|flow speed|stagnation)/i.test(label))return false;
   if(givenMach&&/^(?:Outlet )?Mach number$/i.test(label))return false;
   if(givenPressure&&/^(?:Outlet )?static pressure$/i.test(label))return false;
   if(has(/Specified T₂\/T₁/)&&/^Static-temperature ratio T₂\/T₁/.test(label))return false;
   if(has(/Specified p₂\/p₁/)&&/^Static-pressure ratio p₂\/p₁/.test(label))return false;
  }
  if(exp.modelKey==='Expansion inverse'){
   if(has(/Specified inlet Mach/)&&/^Inlet Mach/.test(label))return false;
   if(has(/Specified (outlet|downstream) Mach/)&&/^Downstream Mach/.test(label))return false;
   if(has(/Specified turn angle/)&&/^Flow-turn/.test(label))return false;
   if(givenObliquePressure&&/^Static-pressure ratio/.test(label))return false;
  }
  if(kind==='wall'||kind==='oblique'){
   if(givenWave&&/^Wave angle β/.test(label))return false;
   if(givenDownstreamMach&&/^Downstream Mach/.test(label))return false;
   if(givenObliquePressure&&/^Static-pressure ratio/.test(label))return false;
  }
  if(kind==='nozzle'&&givenShockSection&&/^Shock (section|position)/.test(label))return false;
  if(kind==='tube'){
   if(givenIncident&&/^Incident shock pressure ratio/.test(label))return false;
   if(d.inputs.tubeInput==='Incident shock speed'&&label==='Shock speed')return false;
   if(d.inputs.tubeInput==='Induced gas speed'&&label==='Gas speed behind incident shock')return false;
  }
  return true;
 });
}
