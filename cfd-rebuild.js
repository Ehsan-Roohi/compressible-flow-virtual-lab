// From the mean values of the cells to the values at the two faces of a cell: the reconstructions from which the user of
// the CFD view chooses. They are those of the CFD-II shock tube project of Ehsan Roohi (courses/cfd-2/modern-python in the
// repository Ehsan-Roohi/Ehsan-Roohi). Every function takes the list
//   w = [seven means, the cell itself in the middle, a small number for the weights of WENO and TENO,
//        the square of the cell size over the length of the row, the least size of the values]
// and writes the value at the left face, at the right face and in the middle of the cell into `out`. The last two entries
// of w belong to the CWENO weights. The cells of a row count as equally large.
//
// The polynomials are written with the numbers of the parabola, cubic … through the means, A₀ + A₁k + A₂k² + A₃k³ at cell k:
// the polynomial with these cell means has the values A₀ ± A₁/2 + A₂/6 at the faces, up to the third degree, and the
// smoothness of Jiang and Shu is A₁² + 13/3 A₂² + 781/20 A₃².

const {abs,max,min,sign}=Math;
const line=(w,slope,out)=>{const c=w[3];out[0]=c-.5*slope;out[1]=c+.5*slope;out[2]=c;};

export function first(w,out){out[0]=out[1]=out[2]=w[3];}
// ---- a slope from the two differences beside the cell, zero at every highest and lowest value
export function minmod(w,out){const a=w[3]-w[2],b=w[4]-w[3];line(w,a*b>0?(abs(a)<abs(b)?a:b):0,out);}
export function central(w,out){const a=w[3]-w[2],b=w[4]-w[3];line(w,a*b>0?sign(a)*min(2*abs(a),2*abs(b),.5*abs(a+b)):0,out);}
export function vanLeer(w,out){const a=w[3]-w[2],b=w[4]-w[3];line(w,a*b>0?2*a*b/(a+b):0,out);}
export function superbee(w,out){const a=w[3]-w[2],b=w[4]-w[3],x=abs(a),y=abs(b);line(w,a*b>0?sign(a)*max(min(2*x,y),min(x,2*y)):0,out);}
export function vanAlbada(w,out){const a=w[3]-w[2],b=w[4]-w[3];line(w,a*b>0?a*b*(a+b)/(a*a+b*b+1e-30):0,out);}
export function eno2(w,out){const a=w[3]-w[2],b=w[4]-w[3];line(w,abs(a)<=abs(b)?a:b,out);}

// ---- MUSCL with a tanh profile (THINC) where this makes the jumps at the faces smaller (boundary variation diminishing)
const steep=1.6,ch=Math.cosh(steep),th=Math.tanh(steep),four=new Float64Array(12);
export function thincBvd(w,out){
 for(let k=0;k<3;k++){ // this cell and its neighbours: MUSCL values in the first two places, THINC values in the last two
  const p=w[k+1],c=w[k+2],n=w[k+3],a=c-p,b=n-c,s=a*b>0?sign(a)*min(2*abs(a),2*abs(b),.5*abs(a+b)):0,at=4*k;four[at]=c-.5*s;four[at+1]=c+.5*s;four[at+2]=four[at+3]=c;
  if(a*b>0){
   const low=min(p,n),span=abs(n-p),d=sign(n-p),part=max(1e-12,min(1-1e-12,(c-low)/(span+1e-30))),z=(Math.exp(steep*d*(2*part-1))/ch-1)/th;
   four[at+2]=low+span/2*(1+d*z);four[at+3]=low+span/2*(1+d*(th+z)/(1+z*th));
  }
 }
 const sharp=(w[3]-w[2])*(w[4]-w[3])>0&&abs(four[6]-four[3])+abs(four[7]-four[10])<abs(four[4]-four[1])+abs(four[5]-four[8]),k=sharp?6:4;
 out[0]=four[k];out[1]=four[k+1];out[2]=w[3];
}

// ---- WENO and TENO: several polynomials, weighted by their smoothness. `kind` 0: the weights of Jiang and Shu; 1: the
// Z weights; 2: TENO, which leaves out the rough ones and gives the others their linear weights, with the difference τ of
// the smoothness; 3: the same with the smoothness alone.
const weigh=(kind,b,e,tau)=>{if(kind>1)return 1;if(kind){const z=tau/(b+e);return 1+z*z;}return 1/((b+e)*(b+e));};
const sixth=x=>{const y=x*x*x;return y*y;};
function weno3(w,out,kind){
 const c=w[3],e=w[7],s0=c-w[2],s1=w[4]-c,b0=s0*s0,b1=s1*s1,tau=abs(b0-b1);let k0=1,k1=1;
 if(kind===3){const least=min(b0,b1)+e,g0=sixth(least/(b0+e)),g1=sixth(least/(b1+e)),sum=1e-5*(g0+g1);k0=g0>=sum?1:0;k1=g1>=sum?1:0;}
 const a0=k0*weigh(kind,b0,e,tau),a1=k1*weigh(kind,b1,e,tau);
 out[0]=c-.5*(2*a0*s0+a1*s1)/(2*a0+a1);out[1]=c+.5*(a0*s0+2*a1*s1)/(a0+2*a1);out[2]=c;
}
function weno5(w,out,kind){
 const a=w[1],b=w[2],c=w[3],d=w[4],f=w[5],e=w[7];
 const p0=.5*(a-4*b+3*c),q0=.5*(a-2*b+c),p1=.5*(d-b),q1=.5*(b-2*c+d),p2=.5*(4*d-3*c-f),q2=.5*(c-2*d+f),t=13/3;
 const b0=p0*p0+t*q0*q0,b1=p1*p1+t*q1*q1,b2=p2*p2+t*q2*q2,tau=abs(b0-b2);let k0=1,k1=1,k2=1;
 if(kind===2){
  const g0=1+tau/(b0+e),g1=1+tau/(b1+e),g2=1+tau/(b2+e),m=max(g0,g1,g2),x=sixth(g0/m),y=sixth(g1/m),z=sixth(g2/m),sum=1e-5*(x+y+z);k0=x>=sum?1:0;k1=y>=sum?1:0;k2=z>=sum?1:0;
 }
 const a0=k0*weigh(kind,b0,e,tau),a1=6*k1*weigh(kind,b1,e,tau),a2=k2*weigh(kind,b2,e,tau),r=a0+a1+3*a2,l=3*a0+a1+a2;
 out[0]=c+(3*a0*(q0/6-.5*p0)+a1*(q1/6-.5*p1)+a2*(q2/6-.5*p2))/l;
 out[1]=c+(a0*(q0/6+.5*p0)+a1*(q1/6+.5*p1)+3*a2*(q2/6+.5*p2))/r;out[2]=c;
}
function weno7(w,out,kind){
 const a=w[0],b=w[1],c=w[2],o=w[3],f=w[4],g=w[5],h=w[6],e=w[7],t=13/3,s=781/20;
 const p0=(11*o-18*c+9*b-2*a)/6,q0=.5*(2*o-5*c+4*b-a),r0=(o-3*c+3*b-a)/6,p1=(b-6*c+3*o+2*f)/6,q1=.5*(c-2*o+f),r1=(f-3*o+3*c-b)/6;
 const p2=(6*f-2*c-3*o-g)/6,r2=(g-3*f+3*o-c)/6,p3=(18*f-11*o-9*g+2*h)/6,q3=.5*(2*o-5*f+4*g-h),r3=(h-3*g+3*f-o)/6;
 const b0=p0*p0+t*q0*q0+s*r0*r0,b1=p1*p1+t*q1*q1+s*r1*r1,b2=p2*p2+t*q1*q1+s*r2*r2,b3=p3*p3+t*q3*q3+s*r3*r3;let k0=1,k1=1,k2=1,k3=1;
 if(kind===3){const least=min(b0,b1,b2,b3)+e,g0=sixth(least/(b0+e)),g1=sixth(least/(b1+e)),g2=sixth(least/(b2+e)),g3=sixth(least/(b3+e)),sum=1e-5*(g0+g1+g2+g3);k0=g0>=sum?1:0;k1=g1>=sum?1:0;k2=g2>=sum?1:0;k3=g3>=sum?1:0;}
 const a0=k0*weigh(kind,b0,e,0),a1=k1*weigh(kind,b1,e,0),a2=k2*weigh(kind,b2,e,0),a3=k3*weigh(kind,b3,e,0);
 out[0]=o+(4*a0*(q0/6-.5*p0)+18*a1*(q1/6-.5*p1)+12*a2*(q1/6-.5*p2)+a3*(q3/6-.5*p3))/(4*a0+18*a1+12*a2+a3);
 out[1]=o+(a0*(q0/6+.5*p0)+12*a1*(q1/6+.5*p1)+18*a2*(q1/6+.5*p2)+4*a3*(q3/6+.5*p3))/(a0+12*a1+18*a2+4*a3);out[2]=o;
}
export const weno3js=(w,out)=>weno3(w,out,0),weno3z=(w,out)=>weno3(w,out,1),teno3=(w,out)=>weno3(w,out,3);
export const weno5js=(w,out)=>weno5(w,out,0),weno5z=(w,out)=>weno5(w,out,1),teno5=(w,out)=>weno5(w,out,2);
export const weno7js=(w,out)=>weno7(w,out,0),teno7=(w,out)=>weno7(w,out,3);

// The smoothness of the polynomial through six means, as a sum over the products of their differences to the middle cell.
// It is found once: the coefficients of the polynomial from the means, and the integrals of the squares of its derivatives.
export function smoothnessOf(places){
 const n=places.length,mean=(k,m)=>((k+.5)**(m+1)-(k-.5)**(m+1))/(m+1)-((.5)**(m+1)-(-.5)**(m+1))/(m+1); // of s^m in cell k, less that in the middle cell
 const rows=places.map((k,i)=>[...Array.from({length:n},(_,m)=>mean(k,m+1)),...places.map((_,j)=>i===j?1:0)]);
 for(let i=0;i<n;i++){let best=i;for(let k=i;k<n;k++)if(abs(rows[k][i])>abs(rows[best][i]))best=k;[rows[i],rows[best]]=[rows[best],rows[i]];const by=rows[i][i];rows[i]=rows[i].map(x=>x/by);for(let k=0;k<n;k++)if(k!==i){const f=rows[k][i];rows[k]=rows[k].map((x,j)=>x-f*rows[i][j]);}}
 const of=rows.map(r=>r.slice(n)),falling=(i,l)=>{let f=1;for(let k=0;k<l;k++)f*=i-k;return f;},whole=e=>(.5**(e+1)-(-.5)**(e+1))/(e+1);
 const gram=(i,j)=>{let s=0;for(let l=1;l<=min(i,j);l++)s+=falling(i,l)*falling(j,l)*whole(i+j-2*l);return s;};
 return Float64Array.from({length:n*n},(_,m)=>{const a=Math.floor(m/n),b=m%n;let s=0;for(let i=0;i<n;i++)for(let j=0;j<n;j++)s+=of[i][a]*gram(i+1,j+1)*of[j][b];return s;});
}
const six=smoothnessOf([-2,-1,1,2,3]);
// TENO of sixth order (Fu, Hu and Adams): three parabolas and a cubic; `s` is 1 for the right face and −1 for the left one
function teno6Face(w,s){
 const c=w[3],e=w[7],a=w[3-2*s]-c,b=w[3-s]-c,d=w[3+s]-c,f=w[3+2*s]-c,g=w[3+3*s]-c,t=13/3; // differences to the middle cell
 const p0=.5*(d-b),q0=.5*(b+d),p1=.5*(4*d-f),q1=.5*(f-2*d),p2=.5*(a-4*b),q2=.5*(a-2*b),p3=(18*d-9*f+2*g)/6,q3=.5*(4*f-5*d-g),r3=(g-3*f+3*d)/6;
 const b0=p0*p0+t*q0*q0,b1=p1*p1+t*q1*q1,b2=p2*p2+t*q2*q2,b3=p3*p3+t*q3*q3+781/20*r3*r3;
 const M=six,all=max(0,M[0]*a*a+M[6]*b*b+M[12]*d*d+M[18]*f*f+M[24]*g*g+2*(a*(M[1]*b+M[2]*d+M[3]*f+M[4]*g)+b*(M[7]*d+M[8]*f+M[9]*g)+d*(M[13]*f+M[14]*g)+f*M[19]*g));
 const tau=all-(b2+4*b0+b1)/6,g0=abs(1+tau/(b0+e)),g1=abs(1+tau/(b1+e)),g2=abs(1+tau/(b2+e)),g3=abs(1+tau/(b3+e)),m=max(g0,g1,g2,g3,1e-300);
 const x0=sixth(g0/m),x1=sixth(g1/m),x2=sixth(g2/m),x3=sixth(g3/m),sum=1e-7*(x0+x1+x2+x3),a0=x0>=sum?.45:0,a1=x1>=sum?.3:0,a2=x2>=sum?.05:0,a3=x3>=sum?.2:0;
 return c+(a0*(q0/6+.5*p0)+a1*(q1/6+.5*p1)+a2*(q2/6+.5*p2)+a3*(q3/6+.5*p3))/(a0+a1+a2+a3);
}
export function teno6(w,out){out[0]=teno6Face(w,-1);out[1]=teno6Face(w,1);out[2]=w[3];}

// ---- CWENO: a high polynomial over all cells and low ones over some of them; one weighted sum for the whole cell
export function cweno3(w,out){
 const a=w[2],b=w[3],c=w[4],l=max(abs(a),abs(b),abs(c),w[9]),e=(w[8]+1e-14)*l*l,s1=b-a,s2=c-b,p=.5*(c-a),q=.5*(a-2*b+c);
 const b0=p*p+52/3*q*q+e,b1=s1*s1+e,b2=s2*s2+e,a0=.5/(b0*b0),a1=.25/(b1*b1),a2=.25/(b2*b2),sum=1/(a0+a1+a2),mid=b-sum*a0*q/6,half=.5*sum*(a0*p+a1*s1+a2*s2),bend=.5*sum*a0*q;
 out[0]=mid-half+bend;out[1]=mid+half+bend;out[2]=mid;
}
export function cweno5(w,out){
 const a=w[1],b=w[2],c=w[3],d=w[4],f=w[5],l=max(abs(a),abs(b),abs(c),abs(d),abs(f),w[9]),e=(w[8]+1e-14)*l*l,t=13/3;
 const p1=.5*(a-4*b+3*c),q1=.5*(a-2*b+c),p2=.5*(d-b),q2=.5*(b-2*c+d),p3=.5*(4*d-3*c-f),q3=.5*(c-2*d+f);
 const A1=(a-8*b+8*d-f)/12,A2=(16*b-a-30*c+16*d-f)/24,A3=(2*b-a-2*d+f)/12,A4=(a-4*b+6*c-4*d+f)/24; // of the polynomial through all five
 // twice this polynomial less the weighted low ones, so that all four together are the high one where the flow is smooth
 const c0=c-A2/6+7/120*A4+(q1+2*q2+q3)/48,c1=2*A1-.5*A3-.25*p1-.5*p2-.25*p3,c2=2*A2-A4-.25*q1-.5*q2-.25*q3,c3=2*A3,c4=2*A4;
 const b0=c1*c1+t*c2*c2+3129/80*c3*c3+(1/28+625.8)*c4*c4+.5*c1*c3+4.2*c2*c4+e,b1=p1*p1+t*q1*q1+e,b2=p2*p2+t*q2*q2+e,b3=p3*p3+t*q3*q3+e;
 const a0=.5/(b0*b0),a1=.125/(b1*b1),a2=.25/(b2*b2),a3=.125/(b3*b3),sum=1/(a0+a1+a2+a3),w0=a0*sum,w1=a1*sum,w2=a2*sum,w3=a3*sum;
 const bend=w0*c2+w1*q1+w2*q2+w3*q3,mid=w0*c0+(w1+w2+w3)*c-(w1*q1+w2*q2+w3*q3)/12,half=.5*(w0*c1+w1*p1+w2*p2+w3*p3)+w0*c3/8,even=mid+bend/4+w0*c4/16;
 out[0]=even-half;out[1]=even+half;out[2]=mid;
}

// ---- the list for the user. `reach` is the number of cells that are needed on each side; `waves` says that the values are
// split into the waves of the cell (characteristic variables) before.
const muscl='Second order: MUSCL with a limiter',high='High order: ENO, WENO, CWENO, TENO';
export const rebuilds={
 first:{label:'First order (no reconstruction)',group:'First order',of:first,reach:0,hint:'The mean values of the cells stand at the faces. Very robust, but every wave becomes wide.'},
 'muscl-minmod':{label:'MUSCL, minmod',group:muscl,of:minmod,reach:1,hint:'Takes the smaller of the two slopes beside the cell. The most cautious limiter.'},
 'muscl-vanleer':{label:'MUSCL, van Leer',group:muscl,of:vanLeer,reach:1,hint:'The harmonic mean of the two slopes. A smooth limiter between minmod and superbee.'},
 'muscl-vanalbada':{label:'MUSCL, van Albada',group:muscl,of:vanAlbada,reach:1,hint:'A smooth limiter that lets steady calculations come to rest well.'},
 muscl:{label:'MUSCL, monotonized central',group:muscl,of:central,reach:1,hint:'The central slope, held below twice each of the slopes beside the cell.'},
 'muscl-superbee':{label:'MUSCL, superbee',group:muscl,of:superbee,reach:1,hint:'The steepest slope that is allowed. Sharp contacts, but it also sharpens smooth waves.'},
 'muscl-thinc-bvd':{label:'MUSCL + THINC (BVD)',group:muscl,of:thincBvd,reach:2,hint:'Takes a tanh profile instead of a line where this makes the jumps at the faces smaller. Very sharp contacts.'},
 eno2:{label:'ENO2',group:high,of:eno2,reach:1,hint:'Takes the smoother of two neighbouring stencils, second order.'},
 'weno3-js':{label:'WENO3-JS',group:high,of:weno3js,reach:1,waves:true,hint:'Two stencils, weighted by their smoothness (Jiang and Shu), third order in smooth flow.'},
 'weno3-z':{label:'WENO3-Z',group:high,of:weno3z,reach:1,waves:true,hint:'As WENO3-JS, with weights that damp smooth waves less.'},
 'weno5-js':{label:'WENO5-JS',group:high,of:weno5js,reach:2,waves:true,hint:'Three stencils over five cells, fifth order in smooth flow.'},
 'weno5-z':{label:'WENO5-Z',group:high,of:weno5z,reach:2,waves:true,hint:'As WENO5-JS, with weights that damp smooth waves less.'},
 'weno7-js':{label:'WENO7-JS',group:high,of:weno7js,reach:3,waves:true,hint:'Four stencils over seven cells, seventh order in smooth flow. Close waves can disturb each other.'},
 cweno3:{label:'CWENO3',group:high,of:cweno3,reach:1,hint:'One parabola for the whole cell, mixed with lines where the flow is not smooth.'},
 'cweno3-char':{label:'CWENO3, characteristic variables',group:high,of:cweno3,reach:1,waves:true,hint:'CWENO3 for each kind of wave by itself. Fewer wiggles beside shocks.'},
 cweno5:{label:'CWENO5',group:high,of:cweno5,reach:2,hint:'A polynomial of the fourth degree for the whole cell, mixed with parabolas where the flow is not smooth.'},
 'cweno5-char':{label:'CWENO5, characteristic variables',group:high,of:cweno5,reach:2,waves:true,hint:'CWENO5 for each kind of wave by itself. Fewer wiggles beside shocks.'},
 teno3:{label:'TENO3',group:high,of:teno3,reach:1,waves:true,hint:'Uses a stencil fully or not at all, so that smooth waves are damped less.'},
 teno5:{label:'TENO5',group:high,of:teno5,reach:2,waves:true,hint:'Leaves out the rough stencils and gives the others their best weights, fifth order.'},
 teno6:{label:'TENO6',group:high,of:teno6,reach:3,waves:true,hint:'The scheme of Fu, Hu and Adams with four stencils over six cells, sixth order.'},
 teno7:{label:'TENO7',group:high,of:teno7,reach:3,waves:true,hint:'Four stencils over seven cells, the rough ones left out, seventh order.'},
};
