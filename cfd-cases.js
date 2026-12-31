// The CFD problem that belongs to the inputs of a lab: geometry, mesh, boundaries and start, and where the result is
// compared with the analytical solution. Plain data without functions. Analytical values enter the comparison only,
// never the calculation; if a boundary or the start needs one, the setup says so.
import {state} from './physics.js';
import {normalizeStateInputs} from './state-inputs.js?v=20261206-converging-inlet-mach';
import {planeCase} from './cfd-plane.js?v=20261231-compare';
import {ductCase} from './cfd-duct.js?v=20261231-compare';
import {designCase,nozzleCase} from './cfd-nozzle.js?v=20261231-compare';
import {airfoilCase,bodyCase} from './cfd-body.js?v=20261231-compare';
import {criticalCase} from './cfd-naca.js?v=20261231-compare';
import {tubeCase} from './cfd-tube.js?v=20261231-compare';

// Where the stream expands to such speeds nearly all of its energy is that of the motion.
const cold='In region NAMES the gas expands to Mach numbers above 9. Nearly all of its energy is energy of motion there, so an error of the speed far below 1 % changes the temperature by many percent. The Mach number, temperature and pressure of the calculation are uncertain there.';
function warned(problem){
 const names=(problem?.regions??[]).filter(r=>r.exact?.M>9&&r.exact.M>1.1*problem.ref.M).map(r=>r.name);
 return names.length?{...problem,notes:[...problem.notes,cold.replace('region NAMES',names.length>1?`regions ${names.slice(0,-1).join(', ')} and ${names.at(-1)}`:`region ${names[0]}`)]}:problem;
}

// `again` of a problem is the option for a second try if the passage turns out to be choked; `choice` {label, options, value}
// asks which of several flows of this case is calculated.
export function cfdCase(...inputs){return warned(caseOf(...inputs));}
function caseOf(id,inputs,data,option,choice){
 const x=data?.inputs??normalizeStateInputs(id,inputs),gamma=x.gamma??1.4,R=x.R??287;
 if(id==='wall'||id==='collision')return planeCase(id,x,{...state(x.M1,x.T1,x.p1*1000,gamma,R),gamma,R},data,option);
 if(['normal','rayleigh','fanno','heat-friction'].includes(id))return ductCase(id,x,data);
 if(id==='nozzle')return nozzleCase(x,data,option);
 if(id==='nozzle-design'){
  const T0=x.T0??300,p0=(x.p0??101.325)*1000,both=data?.result?.designs,q=both?.[0]??data?.result,M=q?.inletMach??1,t=1+(gamma-1)/2*M*M;if(!q?.wall)throw new Error('With these inputs there is no nozzle to calculate. The analytical view says why.');
  const made=designCase({...state(M,T0/t,p0/t**(gamma/(gamma-1)),gamma,R),gamma,R},q);return both?{...made,notes:[`The wall is the one from the ${q.method.toLowerCase()} method.`,...made.notes]}:made;
 }
 if(id==='airfoil'||id==='cone'){const ref={...state(x.M,x.T1??300,(x.p1??101.325)*1000,gamma,R),gamma,R};return id==='cone'?bodyCase(x,ref,data?.result,choice,option):airfoilCase(x,ref,data?.result);}
 if(id==='tube')return tubeCase(x);
 if(id==='critical-mach')return criticalCase(x,data);
 return null;
}
