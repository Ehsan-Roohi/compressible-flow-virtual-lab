// The CFD solver: steady Euler equations of an ideal gas on a mesh of cfd-mesh.js, plane, axisymmetric or as a duct with
// one row of cells, wall friction and heat. Finite volumes with local time steps. The suggested method is written out here:
// second order (limited linear reconstruction), HLLC flux with HLL where a strong shock meets a face from the side, implicit
// steps (LU-SGS). `method` {flux, rebuild, values, shocks, time, courant, steps} of a problem is the choice of the user; other
// fluxes and reconstructions are in cfd-scheme.js. Nothing here uses an analytical solution. Scales: density and sound
// speed of the reference state are 1, so its pressure is 1/γ.

import {buildMesh,countsOf,refineStart,refineEdge,reshape} from './cfd-mesh.js?v=20261231-compare';
import {calm,isUsual,schemeOf,steadyMethod} from './cfd-scheme.js?v=20261231-compare';
import {stagesOf} from './cfd-tube-run.js?v=20261231-compare';

const names=['wall','fixed','open','pressure','total','massflow'];
const [WALL,FIXED,OPEN,PRESSURE,TOTAL,MASSFLOW]=names.keys();
// a limited difference (van Albada); differences far below `e` are taken as smooth
const limited=(a,b,e)=>{const ab=a*b;return ((ab>0?ab:0)+e)*(a+b)/(a*a+b*b+2*e);};

export function eulerSolver(mesh,{gamma:g=1.4,patches={},source=null,centred=false,method=null,ref}){
 const n=mesh.cells,g1=g-1,{faces,a:A,b:B,aa:AA,bb:BB,nx:NX,ny:NY,area:S,volume,plane,neighbour,through,edges,ec:EC,e1:E1,e2:E2,ex:EX,ey:EY,earea:ES}=mesh;
 const real=()=>new Float64Array(n),D=real(),X=real(),Y=real(),E=real(),r=real(),u=real(),v=real(),p=real();
 const R0=real(),R1=real(),R2=real(),R3=real(),d0=real(),d1=real(),d2=real(),d3=real(),speed=real(),jump=real(),wave=new Float64Array(faces);
 const list=mesh.names.map(name=>name==='wall'?{type:WALL}:{...patches[name],type:names.indexOf(patches[name].type)}),wallPressure=new Float64Array(edges),through0=new Float64Array(edges);
 const sides=new Float64Array(5*mesh.names.length); // sums over the faces of every patch: area, r, u, v, p
 const sources=source&&{friction:real(),heat:real(),wall:real().fill(NaN),film:real()},drag=source&&real(),loss=source&&real(); // the last two: how friction and the heat of the wall grow with the flow, for the implicit step
 if(source)for(let i=0;i<mesh.ni;i++)for(const part of mesh.parts)for(let j=0;j<part.nj;j++){const c=part.start[i]+j,k=mesh.group[i];sources.friction[c]=source.friction?.[k]??0;sources.heat[c]=source.heat?.[k]??0;sources.wall[c]=source.wall?.[k]??NaN;sources.film[c]=source.film?.[k]??sources.friction[c];} // `film`: how a warm wall heats the gas, if not as its friction tells
 let strong=false; // is there a shock that asks for the HLL flux beside it?
 let part=1; // of the friction and the heat, see `ease`

 function primitive(){
  for(let c=0;c<n;c++){const w=1/D[c];r[c]=D[c];u[c]=X[c]*w;v[c]=Y[c]*w;p[c]=g1*(E[c]-.5*(X[c]*X[c]+Y[c]*Y[c])*w);}
 }
 function set(values){
  const [r0,u0,v0,p0]=values;
  for(let c=0;c<n;c++){D[c]=r0[c]??r0;X[c]=D[c]*(u0[c]??u0);Y[c]=D[c]*(v0[c]??v0);E[c]=(p0[c]??p0)/g1+.5*(X[c]*X[c]+Y[c]*Y[c])/D[c];}
  primitive();
 }
 function shocks(){
  jump.fill(0);strong=false;
  for(let f=0;f<faces;f++){const a=A[f],b=B[f],s=Math.abs(p[b]-p[a])/(p[a]+p[b]);if(s>jump[a])jump[a]=s;if(s>jump[b])jump[b]=s;if(s>.2&&!mesh.sections)strong=true;}
 }
 // Sum of the fluxes out of every cell. `second` is 1 for the second-order scheme and 0 for the first-order one.
 const scheme=isUsual(method)?null:schemeOf(mesh,g,{...steadyMethod,...method},ref?.M,{r,u,v,p,jump,R:[R0,R1,R2,R3],wave,speed}),plain=method?.rebuild==='first';
 function residual(second){
  R0.fill(0);R1.fill(0);R2.fill(0);R3.fill(0);speed.fill(0);sides.fill(0);shocks();
  if(scheme){scheme(second,strong);if(plain)second=0;}
  else for(let f=0;f<faces;f++){
   const a=A[f],b=B[f],nx=NX[f],ny=NY[f],s=S[f];
   let rl=r[a],ul=u[a],vl=v[a],pl=p[a],rr=r[b],ur=u[b],vr=v[b],pr=p[b];
   if(second){
    const aa=AA[f],bb=BB[f],dr=rr-rl,du=ur-ul,dv=vr-vl,dp=pr-pl,ea=1e-3,h=.5*second;
    // a cell at a boundary takes the next difference inside the gas
    const la=aa>=0?a:bb>=0?bb:a,lb=aa>=0?aa:bb>=0?b:a,ra=bb>=0?bb:aa>=0?a:b,rb=bb>=0?b:aa>=0?aa:b;
    const c2l=pl/rl,c2r=pr/rr,ha=h*calm(jump[a]),hb=h*calm(jump[b]);
    const r1=rl+ha*limited(r[la]-r[lb],dr,ea*rl*rl),u1=ul+ha*limited(u[la]-u[lb],du,ea*c2l),v1=vl+ha*limited(v[la]-v[lb],dv,ea*c2l),p1=pl+ha*limited(p[la]-p[lb],dp,ea*pl*pl);
    const r2=rr-hb*limited(r[ra]-r[rb],dr,ea*rr*rr),u2=ur-hb*limited(u[ra]-u[rb],du,ea*c2r),v2=vr-hb*limited(v[ra]-v[rb],dv,ea*c2r),p2=pr-hb*limited(p[ra]-p[rb],dp,ea*pr*pr);
    if(r1>.1*rl&&p1>.1*pl){rl=r1;ul=u1;vl=v1;pl=p1;}
    if(r2>.1*rr&&p2>.1*pr){rr=r2;ur=u2;vr=v2;pr=p2;}
   }
   const ql=ul*nx+vl*ny,qr=ur*nx+vr*ny,cl=Math.sqrt(g*pl/rl),cr=Math.sqrt(g*pr/rr);
   const kl=.5*(ul*ul+vl*vl),kr=.5*(ur*ur+vr*vr),el=pl/g1+rl*kl,er=pr/g1+rr*kr;
   const wl=Math.sqrt(rl),wr=Math.sqrt(rr),w=1/(wl+wr),um=(wl*ul+wr*ur)*w,vm=(wl*vl+wr*vr)*w,hm=(wl*(el+pl)/rl+wr*(er+pr)/rr)*w;
   const qm=um*nx+vm*ny,cm=Math.sqrt(Math.max(1e-12,g1*(hm-.5*(um*um+vm*vm))));
   const sl=Math.min(ql-cl,qm-cm),sr=Math.max(qr+cr,qm+cm);
   let f0,f1,f2,f3;
   if(sl>=0){f0=rl*ql;f1=f0*ul+pl*nx;f2=f0*vl+pl*ny;f3=ql*(el+pl);}
   else if(sr<=0){f0=rr*qr;f1=f0*ur+pr*nx;f2=f0*vr+pr*ny;f3=qr*(er+pr);}
   else{
    const ml=rl*(sl-ql),mr=rr*(sr-qr),sm=(pr-pl+ml*ql-mr*qr)/(ml-mr),ps=pl+ml*(sm-ql);
    let mix=0;
    if(strong){const most=Math.max(jump[a],jump[b]),side=Math.max(most-4*Math.abs(p[b]-p[a])/(p[a]+p[b])-.2,1.25*(most-.8));mix=side>0?Math.min(1,side*4):0;} // a shock along this row or column of cells, or a very strong one
    if(!(ps>0))mix=1;
    if(mix<1){
     const left=sm>=0,q=left?ql:qr,si=left?sl:sr,rs=(left?ml:mr)/(si-sm),us=(left?ul:ur)+(sm-q)*nx,vs=(left?vl:vr)+(sm-q)*ny;
     const es=((si-q)*(left?el:er)-(left?pl:pr)*q+ps*sm)/(si-sm);
     f0=rs*sm;f1=f0*us+ps*nx;f2=f0*vs+ps*ny;f3=sm*(es+ps);
    }else f0=f1=f2=f3=0;
    if(mix>0){ // HLL
     const d=mix/(sr-sl),L0=rl*ql,Q0=rr*qr,x=1-mix;
     f0=x*f0+d*(sr*L0-sl*Q0+sl*sr*(rr-rl));
     f1=x*f1+d*(sr*(L0*ul+pl*nx)-sl*(Q0*ur+pr*nx)+sl*sr*(rr*ur-rl*ul));
     f2=x*f2+d*(sr*(L0*vl+pl*ny)-sl*(Q0*vr+pr*ny)+sl*sr*(rr*vr-rl*vl));
     f3=x*f3+d*(sr*ql*(el+pl)-sl*qr*(er+pr)+sl*sr*(er-el));
    }
   }
   f0*=s;f1*=s;f2*=s;f3*=s;
   R0[a]+=f0;R1[a]+=f1;R2[a]+=f2;R3[a]+=f3;R0[b]-=f0;R1[b]-=f1;R2[b]-=f2;R3[b]-=f3;
   const fast=(Math.abs(qm)+cm)*s;wave[f]=fast;speed[a]+=.5*fast;speed[b]+=.5*fast;
  }
  for(let e=0;e<edges;e++){
   const c=EC[e],c1=E1[e],c2=E2[e],nx=EX[e],ny=EY[e],s=ES[e];if(!s)continue;
   let rb=r[c],ub=u[c],vb=v[c],pb=p[c];
   if(second&&c1>=0&&c2>=0){ // beside a shock the values of the cell itself are the better ones
    const h=.5*second*Math.max(0,1-10*Math.max(jump[c],jump[c1])),ea=1e-3,c2c=pb/rb,r1=rb+h*limited(r[c]-r[c1],r[c1]-r[c2],ea*rb*rb),p1=pb+h*limited(p[c]-p[c1],p[c1]-p[c2],ea*pb*pb);
    if(r1>.1*rb&&p1>.1*pb){ub+=h*limited(u[c]-u[c1],u[c1]-u[c2],ea*c2c);vb+=h*limited(v[c]-v[c1],v[c1]-v[c2],ea*c2c);rb=r1;pb=p1;}
   }
   const patch=list[mesh.patch[e]],q=ub*nx+vb*ny,cb=Math.sqrt(g*pb/rb);
   let f0=0,f1,f2,f3=0;
   if(patch.type===WALL){
    // the pressure that stops the motion towards the wall; a cell that is a whole section only feels its own pressure
    const pw=mesh.sections?pb:q>0?pb+rb*q*(q*(g+1)/4+Math.sqrt((q*(g+1)/4)**2+cb*cb)):pb*Math.max(.05,1+.5*g1*q/cb)**(2*g/g1);
    wallPressure[e]=pw;f1=pw*nx;f2=pw*ny;
   }else{
    const out=outside(patch,rb,ub,vb,pb,q,cb,nx,ny,patch.fan?patch.fan*mesh.cy[c]:0),k=5*mesh.patch[e];rb=out[0];ub=out[1];vb=out[2];pb=out[3];
    sides[k]+=s;sides[k+1]+=s*rb;sides[k+2]+=s*ub;sides[k+3]+=s*vb;sides[k+4]+=s*pb;
    const qb=ub*nx+vb*ny;f0=rb*qb;f1=f0*ub+pb*nx;f2=f0*vb+pb*ny;f3=qb*(g*pb/g1+.5*rb*(ub*ub+vb*vb));
   }
   through0[e]=f0*s;R0[c]+=f0*s;R1[c]+=f1*s;R2[c]+=f2*s;R3[c]+=f3*s;if(!mesh.sections||patch.type!==WALL)speed[c]+=.5*(Math.abs(q)+cb)*s;
  }
  if(mesh.axisymmetric)for(let c=0;c<n;c++){R2[c]-=p[c]*plane[c];speed[c]+=Math.sqrt(g*p[c]/r[c])*plane[c];} // the last keeps the steps stable at the axis
  if(sources){
   // The heat is given per mass of gas. It is taken with the mean mass flow, or sound waves would feed on it.
   let flow=0,all=0;for(let c=0;c<n;c++)if(sources.heat[c]||sources.wall[c]===sources.wall[c]){flow+=D[c]*u[c]*volume[c];all+=volume[c];}
   const mean=all?Math.max(0,flow/all):0;
   for(let c=0;c<n;c++){
    const m=D[c]*u[c]*volume[c],T0=p[c]*g/r[c]+.5*g1*u[c]*u[c]; // total temperature over the reference temperature
    const rub=part*Math.abs(u[c])*sources.friction[c],warm=sources.wall[c]===sources.wall[c];
    R1[c]+=m*rub;drag[c]=2*rub*volume[c];loss[c]=warm?g*part*mean/r[c]*sources.film[c]*volume[c]:0;
    R3[c]-=part*mean*volume[c]*(sources.heat[c]+(warm?sources.film[c]*(sources.wall[c]-T0)/g1:0));
   }
  }
 }
 // The state on a boundary face from the state inside (r,u,v,p with the velocity q out of the gas) and the patch.
 // `slant` is the part of the velocity along the face over that across it, for gas that comes from a reservoir.
 const state=[0,0,0,0];
 function outside(patch,rb,ub,vb,pb,q,cb,nx,ny,slant){
  state[0]=rb;state[1]=ub;state[2]=vb;state[3]=pb;
  if(patch.type===FIXED){ // leaves the gas only where the flow is faster than sound
   const {state:[rf,uf,vf,pf]}=patch,qf=uf*nx+vf*ny,cf=Math.sqrt(g*pf/rf);
   if(qf<=-cf){state[0]=rf;state[1]=uf;state[2]=vf;state[3]=pf;return state;}
   if(q>=cb)return state;
   // subsonic: the two Riemann invariants, entropy and tangential speed from where the gas comes
   const plus=q+2*cb/g1,minus=qf-2*cf/g1,qn=(plus+minus)/2,cn=(plus-minus)*g1/4,from=qn>0,s=from?pb/rb**g:pf/rf**g,dq=qn-(from?q:qf);
   state[0]=(cn*cn/(g*s))**(1/g1);state[1]=(from?ub:uf)+dq*nx;state[2]=(from?vb:vf)+dq*ny;state[3]=state[0]*cn*cn/g;return state;
  }
  const full=patch.type===TOTAL&&q>0,given=full?patch.p0:patch.type===PRESSURE?patch.p:0; // gas that runs back into the reservoir meets its pressure
  if(patch.type===TOTAL&&!full){ // reservoir: total pressure and temperature, flow normal to the face or slanted
   // the wave that leaves the gas keeps p − ρcu, whatever heat has done to the temperature behind it
   const {p0,r0}=patch,c0=g*p0/r0,k=1+slant*slant,z=rb*cb,a=pb+z*q,top=Math.sqrt(c0/((1+g1/2)*k));let w=Math.min(top,-q),t;
   for(let i=0;i<20;i++){t=1-g1*k*w*w/(2*c0);const move=(p0*t**(g/g1)-a-z*w)/(r0*t**(1/g1)*k*w+z);w=Math.min(top,Math.max(0,w+move));if(Math.abs(move)<1e-13)break;}
   t=1-g1*k*w*w/(2*c0);state[3]=p0*t**(g/g1);state[0]=r0*t**(1/g1);state[1]=w*(slant*ny-nx);state[2]=-w*(slant*nx+ny);return state;
  }
  if(patch.type===OPEN&&q<0&&ub*ub+vb*vb<cb*cb){state[1]-=q*nx;state[2]-=q*ny;return state;} // no slow gas comes back from outside
  if(patch.type===OPEN)return state;
  if(q>=cb){ // faster than sound nothing comes back, unless the outlet pressure is high enough to push a shock into the gas
   const m=(q/cb)**2,ratio=(g+1)*m/(g1*m+2);
   if(given>pb*(1+2*g/(g+1)*(m-1))){state[0]=rb*ratio;state[1]=ub+(q/ratio-q)*nx;state[2]=vb+(q/ratio-q)*ny;state[3]=given;}
   return state;
  }
  // the entropy and the outgoing wave come from inside; the pressure or the mass flow per area is given, up to sonic flow
  const plus=q+2*cb/g1,sonic=plus/(1+2/g1),k=rb/cb**(2/g1);let cn;
  if(given)cn=Math.max(sonic,cb*(given/pb)**(g1/(2*g)));
  else if(patch.wave!==undefined)cn=Math.max(sonic,cb*(Math.max(.05*pb,(pb+rb*cb*q+patch.wave)/2)/pb)**(g1/(2*g)));
  else{
   cn=Math.max(cb,sonic*1.05);
   for(let i=0;i<30;i++){const m=k*cn**(2/g1),qn=plus-2*cn/g1,dm=2*m/g1*(qn/cn-1),move=(m*qn-(patch.now??patch.flow))/dm;cn=Math.max(sonic*1.000001,cn-move);if(Math.abs(move)<1e-12*cn)break;}
  }
  const dq=2*(cb-cn)/g1;state[0]=k*cn**(2/g1);state[1]=ub+dq*nx;state[2]=vb+dq*ny;state[3]=state[0]*cn*cn/g;return state;
 }
 // One implicit step: a forward and a backward sweep through the cells. Returns the sum of the mass imbalances.
 function step(cfl,second=1){
  residual(second);
  const over=1.02,k=1/cfl+over;let sum=0,held=0;
  for(let pass=0;pass<2;pass++)for(let m=0;m<n;m++){
   const c=pass?n-1-m:m;let s0=0,s1=0,s2=0,s3=0;
   if(!pass){s0=-R0[c];s1=-R1[c];s2=-R2[c];s3=-R3[c];sum+=Math.abs(s0);}
   for(let j=4*c;j<4*c+4;j++){
    const o=neighbour[j];if(o<0||(pass?o<c:o>c))continue;
    const f=through[j],sign=B[f]===c?.5*S[f]:-.5*S[f],nx=NX[f]*sign,ny=NY[f]*sign,x0=d0[o],x1=d1[o],x2=d2[o],x3=d3[o],uo=u[o],vo=v[o];
    const q=uo*nx+vo*ny,kin=.5*(uo*uo+vo*vo),dp=g1*(x3-uo*x1-vo*x2+kin*x0),dm=x1*nx+x2*ny,dq=dm-q*x0,l=.5*over*wave[f];
    s0+=dm+l*x0;s1+=q*x1+uo*dq+nx*dp+l*x1;s2+=q*x2+vo*dq+ny*dp+l*x2;s3+=q*(x3+dp)+(g*p[o]/(g1*r[o])+kin)*dq+l*x3;
   }
   const w=1/(speed[c]*k),w1=drag?1/(speed[c]*k+drag[c]):w,w3=loss?1/(speed[c]*k+loss[c]):w;
   if(pass){d0[c]+=s0*w;d1[c]+=s1*w1;d2[c]+=s2*w;d3[c]+=s3*w3;}else{d0[c]=s0*w;d1[c]=s1*w1;d2[c]=s2*w;d3[c]=s3*w3;}
  }
  for(let c=0;c<n;c++){ // density and pressure stay positive
   let t=1;
   for(let i=0;;i++){
    const rn=D[c]+t*d0[c],xn=X[c]+t*d1[c],yn=Y[c]+t*d2[c],en=E[c]+t*d3[c],pn=g1*(en-.5*(xn*xn+yn*yn)/rn);
    if(rn>.4*D[c]&&pn>.4*p[c]&&(centred||rn<4*D[c]&&pn<6*p[c])){D[c]=rn;X[c]=xn;Y[c]=yn;E[c]=en;break;}
    if(i>5)break;t*=.5;if(!i)held++;
   }
  }
  primitive();
  return {imbalance:sum,held};
 }
 // One explicit step of several stages, see `stagesOf`; every cell has a time step of its own. Returns what `step` does.
 const time=method?.time&&method.time!=='implicit'?[real(),real(),real(),real(),real()]:null;
 function march(plan,cfl,second=1){
  const [S0,S1,S2,S3,rate]=time;let sum=0,held=0;
  for(let k=0;k<plan.length;k++){
   residual(second);const [keep,part]=plan[k];if(!k){S0.set(D);S1.set(X);S2.set(Y);S3.set(E);for(let c=0;c<n;c++){rate[c]=cfl/speed[c];sum+=Math.abs(R0[c]);}}
   for(let c=0;c<n;c++){
    const by=part*rate[c],a=keep*(S0[c]-D[c])-by*R0[c],b=(keep*(S1[c]-X[c])-by*R1[c])/(drag?1+by*drag[c]:1),d=keep*(S2[c]-Y[c])-by*R2[c],e=(keep*(S3[c]-E[c])-by*R3[c])/(loss?1+by*loss[c]:1);let t=1;
    for(let i=0;;i++){
     const rn=D[c]+t*a,xn=X[c]+t*b,yn=Y[c]+t*d,en=E[c]+t*e,pn=g1*(en-.5*(xn*xn+yn*yn)/rn);if(rn>.2*D[c]&&pn>.2*p[c]){D[c]=rn;X[c]=xn;Y[c]=yn;E[c]=en;break;}
     if(i>5)break;t*=.5;if(!i)held++;
    }
   }
   primitive();
  }
  return {imbalance:sum,held};
 }
 // A shock in front of an outlet with a given mass flow is held at its place: `at` is the part of the passage behind it, seen
 // in the mean pressure between the values before and behind the shock (`high`, or the pressure at the outlet).
 const held=list.flatMap((patch,k)=>patch.hold?[{patch,last:Array.from(EC).filter((c,e)=>mesh.patch[e]===k),cells:mesh.parts.filter(q=>q.outlet===mesh.names[k]).flatMap(q=>Array.from({length:q.to-q.from},(_,i)=>q.start[q.from+i]).flatMap(c=>Array.from({length:q.nj},(_,j)=>c+j))).filter(c=>mesh.cx[c]>patch.hold.from)}]:[]);
 const meanOf=cells=>{let sum=0,area=0;for(const c of cells){sum+=p[c]*mesh.plane[c];area+=mesh.plane[c];}return sum/area;};
 // A normal shock in a straight duct may stand anywhere. When it has come to rest, the whole field is moved along the duct so
 // that the shock lies in the middle; `centre` is called with the mass imbalance of the last step.
 let calls=0;
 function centre(error,pace=1){
  if(!centred||++calls%(50*pace)||error>.03)return;
  const {nj}=mesh.parts[0],ni=mesh.ni;let sum=0;for(let i=0;i<ni;i++)sum+=p[i*nj];
  const by=Math.round(ni/2-(sum-ni*p[0])/(p[(ni-1)*nj]-p[0])); // so many columns too far to the right, if positive
  if(Math.abs(by)<2||Math.abs(by)>=ni/2)return;
  const from=c=>Math.max(0,Math.min(ni-1,Math.floor(c/nj)+by))*nj+c%nj;set([r,u,v,p].map(list=>Float64Array.from(list,(_,c)=>list[from(c)])));
 }
 const calmed=list.flatMap((patch,k)=>patch.type===MASSFLOW&&patch.soft?[{patch,edges:Array.from(EC,(c,e)=>e).filter(e=>mesh.patch[e]===k),gain:3/n,age:0,off:0}]:[]);
 // A soft outlet reaches its mass flow slowly and lets the sound waves out, so that they do not run to and fro in a long duct.
 // Near the speed of sound the flow hardly feels the outlet. If it still creeps towards its value after a usual run, the
 // steps of the outlet grow; when it passes the value they become smaller. With small time steps all this takes `pace` times as long.
 const hold=(pace=1)=>{
  for(const q of calmed){
   const {patch,edges}=q;let flow=0,area=0,c=0;
   if(patch.wave===undefined)patch.wave=edges.reduce((sum,e)=>sum+p[EC[e]]-Math.sqrt(g*p[EC[e]]*r[EC[e]])*(u[EC[e]]*EX[e]+v[EC[e]]*EY[e]),0)/edges.length; // as in the start
   for(const e of edges){flow+=through0[e];area+=ES[e];c+=Math.sqrt(g*p[EC[e]]/r[EC[e]]);}if(!flow)continue;
   const off=patch.flow-flow/area;patch.wave-=q.gain/pace*off*c/edges.length;
   if(++q.age%(200*pace)===0){const rest=off/q.off;if(q.age>8*n*pace)q.gain*=rest<0||rest>1.2?.4:rest>.5?1.7:1;q.off=off;}
  }
  for(const {patch,cells,last} of held){const {low,at,gain=1,high=meanOf(last)}=patch.hold;patch.now=patch.flow*Math.max(.6,Math.min(1.3,1-gain*(at-(meanOf(cells)-low)/(high-low))));}
 };
 return {n,r,u,v,p,set,step,march,residual,hold,centre,ease:value=>{part=value;},mesh,gamma:g,wallPressure,massThrough:through0,sides,patchOf:e=>mesh.names[mesh.patch[e]]};
}

// The run of one problem from the coarsest mesh to `level`, each result being the start on the next mesh. A generator:
// every value it yields tells how far it is, so that a worker can report and stop between two of them. `problem` is plain data:
// {gamma, mesh, patches, source, start, zones, cfl, limit, tight, prior}; `start` is a state or a list of states along x,
// [[x,r,u,p]…], `zones` are parts of the mesh with another one: [{band (all if left out), from, to (column groups), state}].
// `prior` is a problem of the same passage with one cell per section: it is solved first and gives the start. `tight`
// problems run until the balance is met, however slowly a shock finds its place; `near` says that the start is close.
// `mesh.free` {band, from, patch} names a jet whose upper edge lies free: the mesh follows it, see `followEdge`.
// `tries` are other states for the first of the zones: a strong normal shock may be carried out of the duct by its start.
// `method.courant` and `method.steps` are the Courant number and the largest number of steps on the last mesh, if they are
// chosen by the user. With small time steps everything takes longer: `pace` tells how many times. With `method.aim` the run
// also goes on until the mass error is below this value.
export const chokedText='The passage is choked: this inlet stream cannot get through it, and the shock runs out of the inlet. There is no steady solution with this inlet.';
// the largest pressure and momentum flux of all cells: when it has grown a hundred million times, a run is lost
const strongest=({n,r,u,v,p})=>{let most=0;for(let c=0;c<n;c++){const x=p[c]+r[c]*(u[c]**2+v[c]**2);if(x>most)most=x;}return most;};
export function* cfdRun(problem,level=2,options={}){
 const {zones=[],tries=[]}=problem,starts=[zones,...tries.map(state=>[{...zones[0],state},...zones.slice(1)])];
 for(const [k,zones] of starts.entries()){
  try{yield* runMeshes({...problem,zones},level,options);return;}
  catch(error){if(!problem.centred||error.message!==chokedText)throw error;if(k===tries.length)throw new Error('This shock is too strong for a calculation on these meshes.');}
 }
}
function* runMeshes(problem,level,{every=10,first=0,field=null}){
 let solver=null,total=0;const history=[],{tight}=problem,{time,courant,steps,aim}=problem.method??{},plan=time!=='implicit'&&stagesOf[time],pace=courant?Math.max(1,Math.min(20,Math.round(10/courant))):1,usual=problem.limit??1500,cut=steps<usual*(plan?10:pace),own=!isUsual(problem.method)||!!courant;
 if(problem.prior){let last;for(last of cfdRun(problem.prior,1));const {mesh:{cx},r,u,p}=last.solver;problem={...problem,start:Array.from(cx,(x,c)=>[x,r[c],u[c],p[c]])};}
 for(let l=first;l<=level;l++){
  const {free}=problem.mesh,mesh=buildMesh(problem.mesh,l,free&&solver&&refineEdge(solver.mesh,free,countsOf(problem.mesh,l).along)),next=eulerSolver(mesh,problem);
  const solverBefore=solver;
  if(solver)next.set(refineStart(solver.mesh,mesh,[solver.r,solver.u,solver.v,solver.p]));
  else next.set(field?.(mesh)??startField(mesh,problem));
  solver=next;const usualForce=strongest(solver);
  let most=courant??problem.cfl??50;const last=[],ramp=problem.source&&!solverBefore&&!problem.near?200*pace:0,limit=tight||l===level?steps??usual:Math.min(steps??Infinity,500*pace);let cfl=Math.min(most,l||problem.near?2:1),quiet=0,blocked=0,best=Infinity,since=0,low=!l&&!problem.near; // `low`: the first steps are of first order
  for(let i=1;;i++){
   solver.hold(pace);if(ramp)solver.ease(Math.min(1,i/ramp)); // friction and heat set in slowly, or the gas would burst out of the inlet
   if(i>40*pace)low=false;const order=low?0:1,{imbalance,held}=plan?solver.march(plan,cfl,order):solver.step(cfl,order),flow=balance(solver),error=imbalance/Math.max(mesh.ring?problem.start[1]:flow.in,1e-30);
   solver.centre(error,pace);
   cfl=held>solver.n/50?Math.max(Math.min(.5,most/4),cfl*.7):Math.min(most,cfl*1.1);
   total++;history.push([total,error]);last.push(mesh.ring?[1+flow.lift,flow.least]:[flow.out,flow.wall]);
   if(free&&i%(5*pace)===0)reshape(mesh,problem.mesh,followEdge(solver,free,problem.patches[free.patch].p));
   // finished when the mass balance is met and nothing has changed for a while, also if the limiter keeps the error alive
   const over=n=>{const before=last[last.length-1-n];return before?Math.max(...before.map((x,k)=>Math.abs(x-last.at(-1)[k])/(Math.abs(x)+1e-12))):1;},change=over(40*pace),drift=over(200*pace);
   quiet=change<(l<level?1e-3:mesh.ring?5e-5:1e-5)?quiet+1:0;
   if(error<.8*best){best=error;since=0;}else since++; // a small rest that no longer falls counts as settled too
   if(!courant&&!tight&&!mesh.ring&&most>5&&since>200&&error>3*best){most=5;best=error;since=0;} // the error grows again: smaller steps from here on
   const calm=free?error<1e-2&&drift<4e-4:!mesh.ring&&error<1e-3&&drift<2e-4&&change<2e-4; // hardly any change in 200 steps
   const stalled=own&&!tight&&i>400*pace&&since>300*pace&&error>1e-3&&drift<1e-3; // some schemes swing around their result for ever
   if(low&&own&&i>40&&error<1e-2){low=false;best=Infinity;} // with small steps this can be before the 40th of them
   const done=!(low&&own)&&(stalled||i>30+ramp)&&((!aim||l<level||error<aim)&&(stalled||error<(tight&&l<level?1e-5:1e-7)||!tight&&(i>60*pace&&quiet>20*pace&&error<(l<level?1e-1:1e-2)||since>(l<level?100:250)*pace&&error<3e-3&&change<2e-3&&(l<level||drift<1e-3)||calm)||calm&&problem.centred&&i>1000*pace||tight&&since>1000*pace&&error<1e-5)||i>=limit);
   if(!Number.isFinite(error)||i%(10*pace)===0&&strongest(solver)>1e8*usualForce)throw new Error('The calculation did not stay stable.');
   blocked=(i%(10*pace)===0||done&&problem.centred)&&pushedOut(solver,problem)?blocked+(done?9:1):i%(10*pace)===0?0:blocked;
   if(blocked>4||done&&own&&l===level&&pushedOut(solver,problem,2)||i>=limit&&!cut&&(l===level&&drift>.02&&problem.again||drift>.005&&problem.centred))throw new Error(chokedText); // or is it still on its way at the end?
   if(i>=limit&&!cut&&l===level&&problem.source&&(drift>.02||Math.abs(flow.out/flow.in-1)>.01))throw new Error('The calculation did not come to a steady flow. This happens in ducts that are extremely long or extremely hot.');
   if(done||i%every===0)yield {solver,level:l,iteration:i,total,error,history,balance:flow,done:done&&l===level,drift,stalled:stalled&&i<limit,settled:!stalled&&done&&(i<limit||!!tight&&error<1e-5||!!mesh.ring&&error<1e-3&&drift<1e-4)};
   if(done)break;
  }
 }
}
// The free edge of a jet: its gas has the pressure of the surroundings there and flows along the edge. The state behind the
// wave from the cell to this pressure gives the direction; the heights at the columns follow it by halves, in a slow jet by less.
function followEdge({mesh,r,u,v,p,gamma:g},{band,from},outside){
 const {nj,X,Y,start}=mesh.parts[band],first=mesh.ends[from],at=i=>i*(nj+1)+nj,y=Float64Array.from({length:mesh.ni+1},(_,i)=>Y[at(i)]);let before=y[first];
 for(let i=first;i<mesh.ni;i++){
  const c=start[i]+nj-1,dx=X[at(i+1)]-X[at(i)],old=(y[i+1]-before)/dx,l=Math.hypot(1,old),a=Math.sqrt(g*p[c]/r[c]),dq=2*a*(1-(outside/p[c])**((g-1)/(2*g)))/(g-1);
  before=y[i+1];const slope=(v[c]+dq/l)/Math.max(.05*a,u[c]-dq*old/l),part=.5*Math.min(1,Math.max(.05,u[c]/a));
  y[i+1]=Math.max(.25*y[first],y[i]+dx*(old+part*(Math.max(-1.2,Math.min(1.7,slope))-old)));
 }
 return y;
}
// Has a shock moved out of the passage against a supersonic inlet stream, or a normal shock out of the end of its duct? Some
// schemes hold it in the first cells behind the inlet; `deep` looks for it in a column further inside.
function pushedOut({mesh,n,r,u,p,gamma,patchOf},{patches:{inlet},centred},deep=0){
 if(centred&&u[n-1]**2>gamma*p[n-1]/r[n-1])return true;
 if(inlet?.type!=='fixed'||inlet.state[1]<=1)return false;
 const inside=c=>{const part=deep&&!mesh.sections&&mesh.parts.find(q=>q.from===0&&c>=q.start[0]&&c<q.start[0]+q.nj);return part?c-part.start[0]+part.start[deep]:c;};
 let sum=0,count=0;for(let e=0;e<mesh.edges;e++)if(patchOf(e)==='inlet'){sum+=p[inside(mesh.ec[e])];count++;}
 return sum>1.6*count*inlet.state[3];
}
// The gas starts as a stream that follows the lines of the mesh, so that it passes along every wall.
function startField(mesh,{start,zones=[]}){
 const out=[0,1,2,3].map(()=>new Float64Array(mesh.cells)),along=Array.isArray(start[0]);
 const at=x=>{let i=1;while(i<start.length-1&&start[i][0]<x)i++;const [a,b]=[start[i-1],start[i]],t=Math.max(0,Math.min(1,(x-a[0])/(b[0]-a[0]||1))),mix=k=>a[k]+t*(b[k]-a[k]);return [mix(1),mix(2),0,mix(3)];};
 for(const part of mesh.parts)for(let i=part.from;i<part.to;i++)for(let j=0;j<part.nj;j++){
  const k=i*(part.nj+1)+j,n=k+part.nj+1,dx=part.X[n]+part.X[n+1]-part.X[k]-part.X[k+1],dy=part.Y[n]+part.Y[n+1]-part.Y[k]-part.Y[k+1],s=Math.hypot(dx,dy),c=part.start[i]+j,[r,u,v,p]=along?at(mesh.cx[c]):start;
  out[0][c]=r;out[1][c]=(u*dx-v*dy)/s;out[2][c]=(v*dx+u*dy)/s;out[3][c]=p;
 }
 for(const {band,from,to,state} of zones)mesh.parts.forEach((part,b)=>{
  if(band===undefined||band===b)for(let i=Math.max(part.from,mesh.ends[from]);i<Math.min(part.to,mesh.ends[to]);i++)for(let j=0;j<part.nj;j++)for(let k=0;k<4;k++)out[k][part.start[i]+j]=state[k];
 });
 return out;
}
// mass flow in and out, the sum of the pressure on the walls, and the mean state [r,u,v,p] on every open side
export function balance(solver){
 const {mesh,massThrough,wallPressure,sides}=solver,entry=mesh.names.indexOf('inlet');let into=0,out=0,wall=0,inlet=0,lift=0,least=Infinity;
 for(let e=0;e<mesh.edges;e++){const m=massThrough[e];if(m<0)into-=m;else out+=m;if(mesh.patch[e]===entry)inlet-=m;if(!mesh.patch[e]){const f=wallPressure[e]*mesh.earea[e];wall+=f;lift+=f*mesh.ey[e];if(wallPressure[e]<least)least=wallPressure[e];}}
 return {in:into,out,wall,inlet,lift,least,states:Object.fromEntries(mesh.names.flatMap((name,k)=>sides[5*k]?[[name,[1,2,3,4].map(i=>sides[5*k+i]/sides[5*k])]]:[]))};
}
