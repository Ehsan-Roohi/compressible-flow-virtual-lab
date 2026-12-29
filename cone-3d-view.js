import {validCone3D,cone3DGeometry,coneSample,projectConePoint,revolvePoint} from './cone-3d.js?v=20261229';
const degrees=x=>x*180/Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function createCone3DView(anchor){
 const panel=document.createElement('details');
 panel.id='cone3DPanel';panel.className='card cone-3d';panel.hidden=true;
 panel.setAttribute('aria-labelledby','cone3DTitle');
 panel.innerHTML=`<summary id="cone3DTitle">3D cone &amp; shock <span>Optional geometry view</span></summary><div class="cone-3d-content"><div class="card-head"><h2>3D cone &amp; shock</h2><button type="button" data-action="reset">Reset view</button></div>
 <p class="cone-3d-caption"></p>
 <div class="cone-3d-controls">
  <label><input type="checkbox" data-option="shock" checked>Shock surface</label>
  <label><input type="checkbox" data-option="streamlines" checked>Streamlines</label>
  <label><input type="checkbox" data-option="section">Axial cutaway</label>
  <button type="button" data-action="side">Side view</button>
  <label>Zoom <input type="range" data-option="zoom" min=".6" max="2" step=".05" value="1"></label>
 </div>
 <div class="cone-3d-viewport" tabindex="0" role="group" aria-label="Interactive three-dimensional cone and shock" aria-describedby="cone3DHelp"></div>
 <div class="cone-3d-controls" aria-label="Rotate model">
  <button type="button" data-action="left" aria-label="Rotate left">←</button><button type="button" data-action="right" aria-label="Rotate right">→</button>
  <button type="button" data-action="up" aria-label="Rotate up">↑</button><button type="button" data-action="down" aria-label="Rotate down">↓</button>
  <label>Probe: surface → shock <input type="range" data-option="probe" min="0" max="100" step="1" value="50"></label>
 </div>
 <p class="cone-3d-readout" aria-live="polite"></p>
 <div class="cone-3d-legend"><span style="--key:#718a88">Cone</span><span style="--key:#152a2c">Shock</span><span style="--key:#087c87">Flow direction</span><span style="--key:#b35f00">Probe angle</span></div>
 <p id="cone3DHelp" class="cone-3d-note">Drag horizontally to rotate. Use the arrow buttons or focus the view and press arrow keys; + / − zoom, Home resets. Change Mach number or cone half-angle in Inputs to update this view and the property plots.</p>
 <p class="cone-3d-note">Axisymmetric Taylor–Maccoll solution at zero incidence. Streamlines follow the computed velocity field. The model ends at an arbitrary display plane; base flow and wake are not calculated.</p></div>`;
 anchor.insertAdjacentElement('afterend',panel);
 const viewport=panel.querySelector('.cone-3d-viewport'),caption=panel.querySelector('.cone-3d-caption'),readout=panel.querySelector('.cone-3d-readout');
 let solution=null,settings={shock:true,streamlines:true,section:false},camera={yaw:-.45,pitch:.3,zoom:1},geometry=[],frame=0,probe=.5,drag=null;
 const coord=p=>p.slice(0,2).map(v=>v.toFixed(2)).join(',');
 function draw(){
  frame=0;if(!solution||panel.hidden||!panel.open)return;
  const extent=Math.max(.65,Math.tan(solution.beta)),project=p=>projectConePoint(p,camera,extent);
  const theta=solution.thetaCone+probe*(solution.beta-solution.thetaCone),sample=coneSample(solution,theta);
  const ray={kind:'probe',points:[[0,0,0],revolvePoint([1,Math.tan(theta)],0)]};
  const objects=[...geometry,ray].map(item=>({...item,p:item.points.map(project)}));
  for(const item of objects)item.depth=item.p.reduce((sum,p)=>sum+p[2],0)/item.p.length;
  objects.sort((a,b)=>a.depth-b.depth);
  let content='';
  for(const o of objects){
   const points=o.p.map(coord).join(' ');
   if(o.kind==='body'){
    const light=Math.round(100+65*o.shade);content+=`<polygon points="${points}" fill="rgb(${light-15},${light+10},${light+7})" stroke="rgb(${light-15},${light+10},${light+7})" stroke-width=".4"/>`;
   }else if(o.kind==='shock')content+=`<polygon points="${points}" fill="#58949b" fill-opacity=".13"/>`;
   else{
    const color=o.kind==='stream'?'#087c87':o.kind==='probe'?'#b35f00':'#152a2c';
    const width=o.kind==='probe'?2.4:o.kind==='stream'?1.7:1.1;
    content+=`<polyline points="${points}" fill="none" stroke="${color}" stroke-width="${width}"${o.kind==='axis'?' stroke-dasharray="5 5"':''}/>`;
    if(o.arrow){const [a,b]=o.p,dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);if(len>.05){const ux=dx/len,uy=dy/len;
     content+=`<path d="M${coord([b[0]-8*ux+3*uy,b[1]-8*uy-3*ux])} L${coord(b)} L${coord([b[0]-8*ux-3*uy,b[1]-8*uy+3*ux])}" fill="none" stroke="${color}" stroke-width="1.7"/>`;
    }}
   }
  }
  viewport.innerHTML=`<svg viewBox="0 0 720 440" role="img" aria-label="Cone, conical shock and computed streamlines. Cone half-angle ${degrees(solution.thetaCone).toFixed(2)} degrees; shock angle ${degrees(solution.beta).toFixed(2)} degrees."><title>Taylor–Maccoll flow in three dimensions</title><rect width="720" height="440" fill="#f4f8f6"/>${content}<text x="20" y="30" fill="#294c4c" font-size="16" font-family="Georgia,serif">Zero-incidence conical flow</text></svg>`;
  readout.textContent=`θ = ${degrees(theta).toFixed(2)}° · M = ${sample.M.toFixed(4)} · p/p∞ = ${sample.p.toFixed(4)} · T/T∞ = ${sample.T.toFixed(4)}`;
 }
 function redraw(){if(!frame)frame=requestAnimationFrame(draw);}
 function rebuild(){geometry=panel.open?cone3DGeometry(solution,settings):[];redraw();}
 panel.addEventListener('toggle',()=>{if(panel.open&&solution)rebuild();});
 function action(name){
  if(name==='reset'){camera={yaw:-.45,pitch:.3,zoom:1};panel.querySelector('[data-option="zoom"]').value=1;}
  if(name==='side'){camera.yaw=0;camera.pitch=0;}
  if(name==='left')camera.yaw-=.15;if(name==='right')camera.yaw+=.15;
  if(name==='up')camera.pitch=clamp(camera.pitch+.15,-1.3,1.3);if(name==='down')camera.pitch=clamp(camera.pitch-.15,-1.3,1.3);
  redraw();
 }
 panel.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b)action(b.dataset.action);});
 panel.addEventListener('input',e=>{
  const key=e.target.dataset.option;if(!key)return;
  if(key==='zoom')camera.zoom=Number(e.target.value);
  else if(key==='probe')probe=Number(e.target.value)/100;
  else{settings[key]=e.target.checked;rebuild();return;}redraw();
 });
 viewport.addEventListener('keydown',e=>{
  const names={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Home:'reset'};
  if(names[e.key]){e.preventDefault();action(names[e.key]);}
  else if(['+','=','-'].includes(e.key)){e.preventDefault();camera.zoom=clamp(camera.zoom+(e.key==='-'?-.1:.1),.6,2);panel.querySelector('[data-option="zoom"]').value=camera.zoom;redraw();}
 });
 viewport.addEventListener('pointerdown',e=>{if(e.button!==0||!e.isPrimary)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};viewport.setPointerCapture(e.pointerId);});
 viewport.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;camera.yaw+=(e.clientX-drag.x)*.008;camera.pitch=clamp(camera.pitch-(e.clientY-drag.y)*.006,-1.3,1.3);drag.x=e.clientX;drag.y=e.clientY;redraw();});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])viewport.addEventListener(name,()=>{drag=null;});
 return {update(s,inputs={}){
  if(!validCone3D(s)){solution=null;panel.hidden=true;viewport.replaceChildren();if(frame)cancelAnimationFrame(frame);frame=0;drag=null;return;}
  if(s===solution)return;solution=s;panel.hidden=false;
  caption.textContent=`M∞ = ${inputs.M??s.freestream?.M??'—'} · Cone half-angle θc = ${degrees(s.thetaCone).toFixed(2)}° · Shock angle β = ${degrees(s.beta).toFixed(2)}°`;
  rebuild();
 }};
}
