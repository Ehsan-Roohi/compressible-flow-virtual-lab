// Neural benchmarks use gamma=1.4. Fix the dimensional gas scale to air
// in both neural and comparison views; preserve the analytical gas choice.
import {formatResult} from './display-precision.js';
export const aiGasKeys=['fluid','gamma','R','driverGas','driverGamma','driverR'];
const air={fluid:'Air',gamma:1.4,R:287};
const driver={driverGas:'Same as driven gas',driverGamma:1.4,driverR:287};
export function fixedAIGas(id,x){
 return {...x,...air,...(id==='tube'?driver:{})};
}
export function createAIGasPolicy(){
 const saved=new Map();
 const snapshot=(id,x)=>Object.fromEntries(aiGasKeys
  .filter(k=>(id==='tube'||!k.startsWith('driver'))&&Object.hasOwn(x,k))
  .map(k=>[k,x[k]]));
 return {
  sync(id,x,active){
   if(active){
    if(!saved.has(id))saved.set(id,snapshot(id,x));
    return fixedAIGas(id,x);
   }
   if(!saved.has(id))return x;
   const result={...x,...saved.get(id)};
   saved.delete(id);
   return result;
  },
  forStorage(id,x){return saved.has(id)?{...x,...saved.get(id)}:x;},
 };
}
export function aiGasSummary(unitView){
 const unit='J/(kg·K)';
 return 'γ = '+air.gamma+' · R = '+formatResult(unitView.value(air.R,unit))+' '+unitView.label(unit);
}
