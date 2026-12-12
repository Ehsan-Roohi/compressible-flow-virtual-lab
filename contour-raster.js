export const contourRamp = ['#1834b8','#007fff','#00c9e8','#20c75a','#e6e529','#ff961f','#db2525'];
const palette = contourRamp.map(color=>[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)));

export function contourColor(value){
 const scaled=Math.min(1,Math.max(0,value))*(palette.length-1);
 const i=Math.min(palette.length-2,Math.floor(scaled)), f=scaled-i;
 return palette[i].map((channel,j)=>Math.round(channel+f*(palette[i+1][j]-channel)));
}

const interpolate=(a,b,f)=>a+f*(b-a);
const columnAt=(count,fraction)=>Math.min(count-1,Math.max(0,fraction*count-.5));
const columnSamples=(col,last)=>{
 const first=Math.floor(col);
 return [first,Math.min(last,first+1),col-first];
};
function contourRow(rows,fraction,leftFractions){
 const time=fraction*(rows.length-1),first=Math.floor(time),second=Math.min(rows.length-1,first+1),ft=time-first;
 return {lo:rows[first],hi:rows[second],ft,left:leftFractions?interpolate(leftFractions[first],leftFractions[second],ft):0};
}
function contourValue(lo,hi,ft,i,j,fx){
 return interpolate(interpolate(lo[i],lo[j],fx),interpolate(hi[i],hi[j],fx),ft);
}
export function sampleContour(rows,position,time,leftFractions){
 if(!Number.isFinite(position)||!Number.isFinite(time)||position<0||position>1||time<0||time>1)return null;
 const {lo,hi,ft,left}=contourRow(rows,time,leftFractions);
 if(position<left||left>=1)return null;
 const column=columnAt(lo.length,(position-left)/(1-left));
 return contourValue(lo,hi,ft,...columnSamples(column,lo.length-1));
}

export function contourPixels(rows,width,height,pixels,leftFractions){
 const count=rows[0].length,lastCol=count-1;
 const columns=Array.from({length:width},(_,x)=>columnSamples(columnAt(count,(x+.5)/width),lastCol));
 const colors=Array.from({length:2048},(_,i)=>contourColor(i/2047));
 for(let y=0,k=0;y<height;y++){
  // Image rows start at the top, while the x–t diagram starts at t = 0 at the bottom.
  const {lo,hi,ft,left}=contourRow(rows,height===1?0:1-y/(height-1),leftFractions);
  for(let x=0;x<width;x++){
   let [i,j,fx]=columns[x];
   if(leftFractions){
    const fraction=(x+.5)/width;
    if(fraction<left){k+=4;continue;}
    const column=columnAt(count,(fraction-left)/(1-left));
    i=Math.floor(column);j=Math.min(lastCol,i+1);fx=column-i;
   }
   const value=contourValue(lo,hi,ft,i,j,fx);
   const rgb=colors[Math.round(2047*Math.max(0,Math.min(1,value)))];
   pixels[k++]=rgb[0];pixels[k++]=rgb[1];pixels[k++]=rgb[2];pixels[k++]=255;
  }
 }
}

const rasterURLs=new WeakMap();

export function contourRasterURL(map,size){
 if(!size && rasterURLs.has(map))return rasterURLs.get(map);
 if(typeof document==='undefined')return null;
 const canvas=document.createElement('canvas');
 canvas.width=size?.width??Math.max(1080,map.rows[0].length);
 canvas.height=size?.height??440;
 const ctx=canvas.getContext('2d');
 if(!ctx)return null;
 const image=ctx.createImageData(canvas.width,canvas.height);
 contourPixels(map.rows,canvas.width,canvas.height,image.data,map.leftFractions);
 ctx.putImageData(image,0,0);
 const url=canvas.toDataURL('image/png');
 if(!size)rasterURLs.set(map,url);
 return url;
}
