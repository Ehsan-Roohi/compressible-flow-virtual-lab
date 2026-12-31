import test from 'node:test';
import assert from 'node:assert/strict';
import {Worker} from 'node:worker_threads';
import {calculate,defaults} from './labs.js';
import {cfdCase} from './cfd-cases.js';
import {chokedText} from './cfd-solver.js';
import {prepare} from './cfd-settings.js';

// The module worker of the page, in a thread that has the names of a browser worker. Node would answer a channel that writes
// to itself again and again before it looks at other messages; a browser takes them in turn, and so does this channel.
const shim=`import {parentPort} from 'node:worker_threads';globalThis.self=globalThis;globalThis.postMessage=(data,list)=>parentPort.postMessage(data,list);
globalThis.MessageChannel=class{constructor(){const port1={},port2={postMessage:data=>setImmediate(()=>port1.onmessage({data}))};Object.assign(this,{port1,port2});}};
await import('${new URL('./cfd-worker.js',import.meta.url)}');parentPort.on('message',data=>self.onmessage({data}));parentPort.postMessage({ready:true});`;
const problemOf=(lab,x={})=>{const inputs={...defaults(lab),...x};let data=null;try{data=calculate(lab,inputs);}catch{} return cfdCase(lab,inputs,data);};

test('the worker runs a case, stops it, takes the newest one and reports a refusal',async()=>{
 const worker=new Worker(new URL('data:text/javascript,'+encodeURIComponent(shim))),got=[];let wake=()=>{};
 worker.on('message',m=>{got.push(m);wake();});worker.on('error',broken=>{got.push({broken});wake();});
 const until=async(pick)=>{for(const late=Date.now()+60000;;){const found=got.find(m=>m.broken||pick(m));if(found){assert.ok(!found.broken,String(found.broken));return found;}assert.ok(Date.now()<late,'the message did not come');await new Promise(resolve=>{wake=resolve;setTimeout(resolve,2000);});}};
 try{
  await until(m=>m.ready);const ramp=problemOf('wall');
  // a complete run: the field, the history without gaps, the balance
  worker.postMessage({start:{run:1,problem:ramp,level:0}});const end=await until(m=>m.run===1&&m.done);
  assert.ok(end.settled&&!end.stopped&&end.cells===end.field[0].length&&end.field[0] instanceof Float32Array&&end.seconds>0);
  const history=got.filter(m=>m.run===1).flatMap(m=>m.history);assert.deepEqual(history.map(h=>h[0]),Array.from({length:end.total},(_,i)=>i+1));assert.ok(Math.abs(end.balance.in/end.balance.out-1)<1e-5);
  // stopped early
  worker.postMessage({start:{run:2,problem:problemOf('nozzle'),level:2}});await until(m=>m.run===2);worker.postMessage({stop:true});const half=await until(m=>m.run===2&&m.done);assert.ok(half.stopped&&half.field[0].every(Number.isFinite));
  // a new run ends the one before without a last message of it
  worker.postMessage({start:{run:3,problem:problemOf('nozzle'),level:2}});await until(m=>m.run===3);worker.postMessage({start:{run:4,problem:ramp,level:0}});await until(m=>m.run===4&&m.done);assert.ok(!got.some(m=>m.run===3&&m.done));
  // a passage that is choked, and waves in a tube
  worker.postMessage({start:{run:5,problem:problemOf('wall',{wallShape:'Ramjet inlet — Regular shock reflection',M1:2,theta:25}),level:0}});assert.equal((await until(m=>m.run===5&&m.failed)).failed,chokedText);
  worker.postMessage({start:{run:6,problem:problemOf('tube'),level:0}});const last=await until(m=>m.run===6&&m.done);assert.equal(got.filter(m=>m.run===6&&m.frame).length,last.frames+1);
  // a very fine tube tells how far it is between two frames, and can be stopped there
  const fine=prepare(problemOf('tube'),{cells:'3000',rebuild:'dg2'});worker.postMessage({start:{run:7,problem:fine.problem,level:fine.level}});const sign=await until(m=>m.run===7&&!m.frame);assert.ok(!sign.done&&sign.steps>0&&sign.cells>=3000&&sign.checks);
  worker.postMessage({stop:true});assert.ok((await until(m=>m.run===7&&m.done)).stopped);
  // the method of the user: the scheme that is steepest at contacts does not come to rest completely, and the worker says so
  const own=prepare(ramp,{along:'60',across:'40',rebuild:'teno5'});worker.postMessage({start:{run:8,problem:own.problem,level:own.level}});const swings=await until(m=>m.run===8&&m.done);assert.equal(swings.cells,2400);assert.ok(swings.settled||swings.stalled&&swings.drift<1e-3);
 }finally{await worker.terminate();}
});
