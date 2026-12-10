const degrees=a=>a*180/Math.PI;
const formatCoordinate=n=>Number(n.toPrecision(6));
export function trackingCoordinate(r,axis,value,withUnit=n=>formatCoordinate(n)+' m',format=formatCoordinate){
 return r.normalizedCoordinates?`${axis}/H = ${format(value)}`:`${axis} = ${withUnit(value)}`;
}
export function drawableTrackingEvents(r){
 const present=new Set();for(const slab of r.tracking.slabs){if(slab.right-slab.left<=1e-10)continue;for(let i=0;i<slab.states.length;i++)if(slab.bottoms[i+1]-slab.bottoms[i]+slab.tops[i+1]-slab.tops[i]>1e-10)present.add(slab.states[i].stateId);}
 return new Set(r.tracking.events.filter(e=>(e.bookRegions?Object.values(e.bookRegions):e.match?[e.lower,e.upper,e.match.a.after,e.match.b.after]:[e.before,e.after]).every(z=>present.has(z?.stateId))).map(e=>e.index));
}
export function inspectableTrackingEvents(r){
 const available=drawableTrackingEvents(r);
 for(const event of r.tracking.events)if(event.stopsTracking)available.add(event.index);
 return available;
}
export function defaultTrackingEvent(r){
 const es=r.tracking.events,inspectable=inspectableTrackingEvents(r);
 return (es.find(e=>e.bookCase&&inspectable.has(e.index))??es.find(e=>e.stopsTracking)??es.find(e=>e.match&&e.incoming.includes('Oblique shock')&&inspectable.has(e.index))??es.find(e=>e.type==='Wall reflection'&&inspectable.has(e.index))??es.find(e=>inspectable.has(e.index))??es[0])?.index??null;
}
export function reflectedShockAngleToWall(event){
 const wave=event?.type==='Wall reflection'&&event.incoming.includes('Oblique shock')&&
  event.waves.find(w=>w.kind==='Oblique shock');
 return wave?degrees(Math.abs(wave.before.theta+wave.side*wave.beta-event.theta)):null;
}
export function selectTrackingEvent(r,index){
 const e=r.tracking.events.find(e=>e.index===Number(index))??r.tracking.events[0];
 r.selectedTrackingEvent=e?.index??null;
 const fromInletShock=reflectedShockAngleToWall(e)!==null&&r.tracking.events.some(incident=>
  incident.type==='Wall corner'&&incident.waves[0]?.kind==='Oblique shock'&&
  incident.before.stateId===r.s1.stateId&&incident.after.stateId===e.before.stateId);
 r.regions=e?.bookRegions??(fromInletShock?{'Region 1':r.s1,'Region 2':e.before,'Region 3':e.after}:e?.match?{'Region 1':r.s1,'Region 2':e.lower,'Region 3':e.upper,'Region 4':e.match.a.after,'Region 5':e.match.b.after}:e?{'Region 1':e.before,'Region 2':e.after}:{'Region 1':r.s1});
 return e;
}
function incomingText(e){
 const counts=new Map();for(const kind of e.incoming)counts.set(kind,(counts.get(kind)??0)+1);
 return [...counts].map(([kind,n])=>(n>1?n+' × ':'')+kind).join(' + ')||'Wall turn';
}
export function trackingInspectionHTML(r,fmt){
 const t=r.tracking,e=t.events.find(e=>e.index===r.selectedTrackingEvent),ref=t.refinement;
 let html='<div class="card-head"><h2>Wave events and slip directions</h2></div>';
 if(r.finalStreamMatch){const f=r.finalStreamMatch;html+=`<section class="final-stream-reference"><h3>Final-stream matching</h3><p><strong>Slip angle φ = ${fmt(f.slipAngle,6)}° to horizontal</strong><br>Common pressure p₄ = p₅ = ${fmt(f.regions[4].p/1000,6)} kPa</p><p class="tracking-caption">${f.note}</p><div class="region-table-scroll"><table class="region-table"><thead><tr><th>Reference region</th><th>M</th><th>p (kPa)</th><th>θ (°)</th></tr></thead><tbody>${Object.entries(f.regions).map(([n,z])=>`<tr><th>${n}</th><td>${fmt(z.M,6)}</td><td>${fmt(z.p/1000,6)}</td><td>${fmt(degrees(z.theta),6)}</td></tr>`).join('')}</tbody></table></div></section>`;}

 if(!e)return html+'<p>No accepted wave event. Change the wall angles or inlet Mach number.</p>';
 html+=`<label for="trackingEventSelect">Inspect event</label><select id="trackingEventSelect" aria-label="Inspect wave event">${t.events.map(z=>`<option value="${z.index}" ${z.index===e.index?'selected':''}>E${z.index} · ${z.type}${z.side?' · '+z.side+' wall':''} · ${trackingCoordinate(r,'x',z.x,n=>fmt(n,5)+' m',n=>fmt(n,5))}</option>`).join('')}</select>`;
 html+=`<p><strong>E${e.index} · ${incomingText(e)}</strong><br>${trackingCoordinate(r,'x',e.x)} · ${trackingCoordinate(r,'y',e.y)}</p>`;
 html+=`<p class="tracking-caption"><strong>${e.bookCase?'Example '+String(e.bookCase).split(/[–−-]/).pop()+' · ':''}${e.approximate?'Approximate fan-front interaction or dependent state':'Direct shock–expansion relations'}</strong></p>`;
 html+=`<div class="tracking-event-summary"><span>${e.hasSlip?'Local slip angle φ · to horizontal':e.match?'Local flow direction θ · to horizontal':'Wall flow direction θ · to horizontal'}<strong>${fmt(degrees(e.theta),6)}°</strong></span><span>${e.match?'Common downstream pressure':'Downstream pressure'}<strong>${fmt(e.pressure/1000,6)} kPa</strong></span></div>`;
 if(e.match)html+=`<p class="tracking-caption">${e.waves.map((w,i)=>(i?'Upper':'Lower')+' outgoing: '+w.kind).join(' · ')}${e.hasSlip?' · Slip line':' · No entropy/velocity contact'}</p>`;
 html+='<p class="tracking-caption">Region numbers on the diagram, the table below and the pressure–deflection chart refer to the selected event. Numbers may identify different local states when the event changes. All accepted events and states are included in JSON and CSV exports.</p>';
 if(ref)html+=ref.comparable?`<p class="tracking-refinement">Refinement ${fmt(t.step,3)}° → ${fmt(ref.fineStep,3)}°: mean |Δp|/p₁ = ${fmt(ref.pressureL1*100,4)}%; mean |ΔM|/M₁ = ${fmt(ref.machL1*100,4)}%. This measures sensitivity, not total error.</p>`:'<p class="tracking-refinement">The finer calculation did not reach the same outlet. Refinement comparison is unavailable; shorten the geometry or increase front width.</p>';
 return html;
}
export function trackingSummaryRows(r){
 const t=r.tracking,e=t.events.find(e=>e.index===r.selectedTrackingEvent),row=(label,value,unit='')=>({label,value,unit});
 return [...(r.finalStreamMatch?[row('Final-stream matched slip angle · to horizontal',r.finalStreamMatch.slipAngle,'°'),row('Final-stream matched pressure',r.finalStreamMatch.regions[4].p/1000,'kPa')]:[]),...(e?[row('Selected wave event',e.index,'E'),row(e.hasSlip?'Selected local slip angle · to horizontal':e.match?'Selected common flow direction':'Selected wall flow direction',degrees(e.theta),'°'),row(e.match?'Selected common pressure':'Selected downstream pressure',e.pressure/1000,'kPa')]:[]),row('Accepted wave events',t.events.length),r.normalizedCoordinates?row('Shown length / inlet height',t.endX):row('Solved channel length',t.endX,'m'),row('Mass-flow discrepancy',t.maxMassResidual*100,'%'),row('Expansion-front width',t.step,'°')];
}
export function trackingExportRows(r){
 if(!r.tracking)return [];
 const rows=r.finalStreamMatch?[{label:'Final-stream matched slip angle · to horizontal',value:r.finalStreamMatch.slipAngle,unit:'°'},{label:'Final-stream matched pressure',value:r.finalStreamMatch.regions[4].p/1000,unit:'kPa'}]:[];
 for(const e of r.tracking.events){const prefix=`E${e.index} · ${e.type}`;
  rows.push({label:prefix+(r.normalizedCoordinates?' · x/H':' · x'),value:e.x,unit:r.normalizedCoordinates?'':'m'},{label:prefix+(r.normalizedCoordinates?' · y/H':' · y'),value:e.y,unit:r.normalizedCoordinates?'':'m'},{label:prefix+(e.hasSlip?' · slip angle':' · flow direction'),value:degrees(e.theta),unit:'°'},{label:prefix+' · downstream pressure',value:e.pressure/1000,unit:'kPa'});
  e.waves.forEach((w,i)=>{for(const [side,z]of [['before',w.before],['after',w.after]])for(const [key,unit,value]of [['Mach','',z.M],['Pressure','kPa',z.p/1000],['Temperature','K',z.T],['Density','kg/m³',z.rho],['Speed','m/s',z.u],['Flow direction','°',degrees(z.theta)],['Stagnation pressure','kPa',z.p0/1000],['Stagnation temperature','K',z.T0]])rows.push({label:`${prefix} · wave ${i+1} · ${w.kind} · ${side} · ${key}`,value,unit});if(w.beta!==null&&w.beta!==undefined)rows.push({label:prefix+' · wave '+(i+1)+' · shock angle',value:degrees(w.beta),unit:'°'});});
 }
 return rows;
}
