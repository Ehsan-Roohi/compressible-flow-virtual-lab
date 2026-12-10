import {obliqueShock,regularReflectedShock,rad} from './physics.js?v=20261210-reflection-limit-message';
import {finite,requireValue} from './numerics.js';
import {solveWaveTracker} from './wave-tracker.js?v=20261210-reflection-limit-message';

export const wallCornerReflectionMode='Shock reflection at a wall corner';
export const wallCornerReflectionExample='wall-corner-reflection';
export const wallCornerReflectionPreset={
 wallShape:'Custom wall',boundaryMode:'Channel',channelSolver:'Shock–Expansion',
 channelHeightInput:wallCornerReflectionMode,bookExample:wallCornerReflectionExample,
 wallCornerRampAngle:14,wallCornerUpperAngle:10,
 fluid:'Air',gamma:1.4,R:287,M1:3,p1:101.325,T1:300,
 inletPressureType:'Static pressure',temperatureInput:'Static temperature',
};

export function isWallCornerReflection(x){
 return x.wallShape==='Custom wall'&&x.boundaryMode==='Channel'&&x.channelHeightInput===wallCornerReflectionMode;
}

export function solveWallCornerReflection(x){
 const {M1,gamma,wallCornerRampAngle:rampAngle,wallCornerUpperAngle:upperAngle}=x;
 requireValue(finite(rampAngle,upperAngle)&&rampAngle>0&&upperAngle>=0,
  'Enter a positive lower ramp angle and a nonnegative upper wall downward turn.');
 const ramp=rad(rampAngle),upper=-rad(upperAngle);
 const incident=obliqueShock(M1,ramp,gamma);
 requireValue(incident.M2>1,'The incident shock leaves subsonic flow. A regular reflected oblique shock requires supersonic flow in Region 2.','reflection-limit');
 const reflected=regularReflectedShock(incident.M2,ramp-upper,gamma);
 const impact=1/Math.tan(incident.beta);
 const reflectedAngle=ramp-reflected.beta;
 requireValue(reflectedAngle>-Math.PI/2,'The reflected shock must point downstream.','reflection-limit');
 const clearance=1-impact*Math.tan(ramp);
 const toNextWall=clearance/(Math.tan(ramp)-Math.tan(reflectedAngle));
 // Use inlet height as the length scale and end the view before the next encounter.
 const span=0.65*toNextWall;
 const result=solveWaveTracker({...x,channelHeight:1,trackingRefine:'Off',
  wallSegments:[{angle:rampAngle,length:(impact+span)/Math.cos(ramp)}],
  upperWallSegments:[{angle:0,length:impact},{angle:-upperAngle,length:span/Math.cos(upper)}],
 },{stopAtUpperReflection:true});
 return {...result,normalizedCoordinates:true,channelMethod:'Shock–Expansion'};
}
