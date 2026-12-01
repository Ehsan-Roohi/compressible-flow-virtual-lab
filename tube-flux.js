export function writeHllcFlux(flux,k,dL,vL,pL,eL,aL,dR,vR,pR,eR,aR){
 const sL=Math.min(vL-aL,vR-aR),sR=Math.max(vL+aL,vR+aR);
 const fL0=dL*vL,fL1=fL0*vL+pL,fL2=vL*(eL+pL);
 const fR0=dR*vR,fR1=fR0*vR+pR,fR2=vR*(eR+pR);
 if(sL>=0){flux[k]=fL0;flux[k+1]=fL1;flux[k+2]=fL2;return;}
 if(sR<=0){flux[k]=fR0;flux[k+1]=fR1;flux[k+2]=fR2;return;}
 const bL=dL*(sL-vL),bR=dR*(sR-vR);
 const star=(pR-pL+bL*vL-bR*vR)/(bL-bR), pStar=pL+bL*(star-vL);
 if(!(sL<star&&star<sR&&pStar>0)){
  const den=sR-sL;
  flux[k]=(sR*fL0-sL*fR0+sL*sR*(dR-dL))/den;
  flux[k+1]=(sR*fL1-sL*fR1+sL*sR*(fR0-fL0))/den;
  flux[k+2]=(sR*fL2-sL*fR2+sL*sR*(eR-eL))/den;
 }else{
  const L=star>=0, speed=L?sL:sR, v=L?vL:vR, density=L?dL:dR, energy=L?eL:eR;
  const pressure=L?pL:pR, dStar=density*(speed-v)/(speed-star);
  const eStar=((speed-v)*energy-pressure*v+pStar*star)/(speed-star);
  flux[k]=(L?fL0:fR0)+speed*(dStar-density);
  flux[k+1]=(L?fL1:fR1)+speed*(dStar*star-density*v);
  flux[k+2]=(L?fL2:fR2)+speed*(eStar-energy);
 }
}
