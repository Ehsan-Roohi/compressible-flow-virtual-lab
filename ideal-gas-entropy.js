// Specific entropy difference between two states of the same calorically perfect gas.
export function idealGasEntropyChange(before, after, gamma, R){
 const ds=R*(gamma/(gamma-1)*Math.log(after.T/before.T)-Math.log(after.p/before.p));
 return Math.abs(ds)<1e-10?0:ds;
}
