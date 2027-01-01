// The switch between the solid model and the plane section of the flow figure, and turning the model with the
// mouse, a finger or the arrow keys. Both show the same solution; only the picture changes.
import {solidView,homeCamera} from './scene-3d.js?v=20261231-streams';
import {sectionView,sectionKinds} from './section-scene.js?v=20261231-measures';

const kinds=new Set(['duct','ductSystem','fannoSystem','nozzle','nozzleJet','normal','cone']),store='gdvl-flow-figure';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const remembered=()=>{try{return localStorage.getItem(store)!=='section';}catch{return true;}};

let solid=remembered(); // one choice for all figures of the page

export function createSolidScene(scene,{redraw,drawn,moving,words,name}){
 let camera={...homeCamera},frame=0,shown=null,drag=null;
 const control=document.createElement('div'),hint=document.createElement('p');
 control.className='solid-control';control.hidden=true;
 control.innerHTML='<button type="button" class="solid-home">Reset view</button><div class="solid-choice" role="group" aria-label="Flow figure"><button type="button">3D model</button><button type="button">2D section</button></div>';
 scene.closest('.scene-card').querySelector('.card-head').append(control);
 hint.id=name?name+'SolidHint':'solidHint';hint.className='control-hint';hint.hidden=true;
 hint.textContent='The 3D model shows the same solution as the 2D section. '+(matchMedia('(pointer: coarse)').matches?'Swipe sideways to turn it.':'Drag it, or use the arrow keys, to turn it.');
 scene.after(hint);
 const [home,model,section]=control.querySelectorAll('button');
 // the way back is offered only after the model was turned
 const turned=()=>{home.hidden=!solid||camera.yaw===homeCamera.yaw&&camera.pitch===homeCamera.pitch;};
 function sync(available){
  control.hidden=!available;hint.hidden=!available||!solid;turned();
  model.setAttribute('aria-pressed',String(solid));section.setAttribute('aria-pressed',String(!solid));
 }
 function choose(value){
  if(solid===value)return;
  solid=value;try{localStorage.setItem(store,solid?'model':'section');}catch{}
  redraw();
 }
 model.onclick=()=>choose(true);section.onclick=()=>choose(false);
 function draw(){
  frame=0;const picture=shown&&scene.querySelector('[data-solid-picture]');if(!picture)return;
  const next=shown.turn(camera);
  if(typeof next==='string')picture.innerHTML=next;
  else for(const part of picture.children){const value=next[part.dataset.solidPart];if(part.dataset.solidPart==='plane')part.setAttribute('transform',value);else part.innerHTML=value;} // the drawing itself stays
  drawn();
 }
 function turn(yaw,pitch){
  camera={yaw:clamp(yaw,-64,64),pitch:clamp(pitch,4,64)};turned();moving();
  if(!frame)frame=requestAnimationFrame(draw);
 }
 home.onclick=()=>{turn(homeCamera.yaw,homeCamera.pitch);scene.querySelector('svg')?.focus({preventScroll:true});};
 // The figure is replaced while a case plays, so the pointer is followed on its frame.
 scene.addEventListener('pointerdown',event=>{
  if(shown&&event.button===0)drag={pointer:event.pointerId,x:event.clientX,y:event.clientY,...camera,moved:false};
 },true);
 scene.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.pointer)return;
  const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
  if(!drag.moved){if(Math.hypot(dx,dy)<4)return;drag.moved=true;scene.setPointerCapture(event.pointerId);scene.classList.add('turning');}
  event.stopImmediatePropagation();turn(drag.yaw+dx*.35,drag.pitch+dy*.3);
 },true);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])scene.addEventListener(name,()=>{drag=null;scene.classList.remove('turning');},true);
 scene.addEventListener('keydown',event=>{
  const step={ArrowLeft:[-6,0],ArrowRight:[6,0],ArrowUp:[0,5],ArrowDown:[0,-5]}[event.key];
  if(!shown||event.altKey||event.ctrlKey||event.metaKey||!step&&event.key!=='Home')return;
  event.preventDefault();
  if(step)turn(camera.yaw+step[0],camera.pitch+step[1]);else home.onclick();
 });
 const settings=({kind,result,inputs})=>{
  const rectangular=inputs?.ductSection==='Rectangular'&&inputs.ductWidth>0&&inputs.ductHeight>0,tube=result?.finiteTube&&!result.movingPiston;
  return {kind,words,name,ratio:rectangular?clamp(inputs.ductWidth/inputs.ductHeight,.4,2.5):null,narrow:scene.clientWidth>0&&scene.clientWidth<560,
   diaphragm:tube?40+(0-result.left)/(result.right-result.left)*560:null};
 };
 let last=null,asked='',able=false; // while a case plays in 2D, the question whether it has a model is not asked again
 return {
  show(view,context){
   shown=null;
   const plane=sectionKinds.has(context.kind);
   if(!context.result?.finiteTube&&!kinds.has(context.kind)&&!plane||plane&&view.field?.quantity==='schlieren'){sync(false);return view;}
   if(!solid&&context.playing&&asked===context.kind){sync(able);return view;}
   let next=null;
   const options=settings(context),same=last?.kind===context.kind&&last.narrow===options.narrow;
   if(same)options.keep={...last.view.size,playing:context.playing};
   try{next=plane?sectionView(view,camera,options):solidView(view,camera,options);}catch(error){console.warn('No solid picture of this case.',error);}
   asked=context.kind;able=!!next;sync(able);
   if(solid&&next){shown=next;last={kind:context.kind,narrow:options.narrow,view:next};}
   return shown??view;
  },
  bind(){
   scene.classList.toggle('solid',!!shown);
   const svg=shown&&scene.querySelector('svg');
   if(svg){svg.setAttribute('tabindex','0');svg.setAttribute('aria-describedby',hint.id);}
  }
 };
}
