import {diagramFontFamily,diagramFontStyle} from './diagram-font.js';
export const diagramValueSize=16;
export const backPressureHTML=value=>String(value).replaceAll('pᵦ','p<sub>b</sub>');
const coefficients=/(?<![\p{L}\p{N}_])(?:Δ)?C_?([pLDMₚᴸᴰₘ])(?![\p{L}\p{N}_]|(?<=D)\s+nozzle)(,(?:wave|cr|c\/4|w|[frUL]|0|₀)(?![\p{L}\p{N}_]))?/gu;
const subscripts={p:'p',L:'L',D:'D',M:'M',ₚ:'p',ᴸ:'L',ᴰ:'D',ₘ:'m'};
// Keep the plain Unicode marker as a stable key in solver/result data. At the
// presentation boundary render a real subscript (including older f_D strings).
const frictionNotation=/f([ᴅꜰᴰ]|_[DdFf])/g;
const frictionIndex=index=>/[ᴅᴰDd]/.test(index)?'D':'F';
export const frictionHTML=text=>String(text).replace(frictionNotation,(_,index)=>'f<sub>'+frictionIndex(index)+'</sub>');
export const frictionText=text=>String(text).replace(frictionNotation,(_,index)=>'f'+(frictionIndex(index)==='D'?'ᴅ':'ꜰ'));
function coefficientSubscripts(text,sub){
 return String(text).replace(coefficients,(symbol,index,suffix='')=>
  (symbol.startsWith('Δ')?'ΔC':'C')+sub(subscripts[index]+suffix.replace('₀','0')))
  .replace(frictionNotation,(_,index)=>'f'+sub(frictionIndex(index)));
}
export const coefficientHTML=text=>coefficientSubscripts(text,s=>`<sub>${s}</sub>`);
export const coefficientText=text=>frictionText(text).replace(/(C_?)[pₚ](?![\p{L}\p{N}_])/gu,'Cₚ');
// Apply at the shared renderer boundary, including specialized SVG renderers and
// exported images. Region IDs and chart ticks are numbers, not property values.
export function uniformDiagramText(svg){
 if(!svg)return svg;
 svg=svg.replace(/<text\b([^>]*)>([\s\S]*?)<\/text>/g,(_,attributes,content)=>{
  let a=attributes.replace(/\sfont-family="[^"]*"/g,'');
  const plain=content.replace(/<[^>]*>/g,'');
  if(/[0-9₀₁₂₃₄₅₆₇₈₉]/.test(plain)){
   a=a.replace(/\sfont-size="[^"]*"/g,'').replace(/\sfont-weight="[^"]*"/g,'');
   a+=` font-size="${diagramValueSize}" font-weight="400"`;
   // Complete authored property/value pairs that formerly omitted the equals.
   content=content.replace(/(^|[ ·;])((?:M|p|T|ρ|u|a|A|C_?[pLDMₚᴸᴰₘ]|ṁ|β|θ|α|φ)(?:[₀₁₂₃₄₅₆₇₈₉∞꜀]|[a-zA-Z,_/*])*)\s+(?=[+−-]?\d)/g,'$1$2 = ');
   if(/^[-+−]?\d[\d.eE+−-]*\s+(?:kPa|Pa|MPa)$/.test(content.trim()))content='p = '+content;
   if(/^[-+−]?\d[\d.eE+−-]*\s+K$/.test(content.trim()))content='T = '+content;
  }
  content=content.replaceAll('pᵦ','p<tspan baseline-shift="sub" font-size="75%">b</tspan>');
  content=coefficientSubscripts(content,s=>`<tspan baseline-shift="sub" font-size="75%">${s}</tspan>`);
  return `<text${a} font-family="${diagramFontFamily}">${content}</text>`;
 });
 if(!svg.includes('@font-face'))svg=svg.replace(/(<svg\b[^>]*>)/,`$1${diagramFontStyle}`);
 return svg;
}
