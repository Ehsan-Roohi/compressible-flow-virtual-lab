// Presentation only. None of these functions alters a solver state.
export const resultDigits = 6;
export const figureDigits = 4;
export function formatSignificant(value, digits = resultDigits) {
 if (!Number.isFinite(value)) return '—';
 if (value === 0) return '0';
 const rounded = Number(value.toPrecision(digits));
 const magnitude = Math.abs(rounded);
 // Use scientific notation for small/large results without losing significant digits.
 if (magnitude >= 10 ** digits || magnitude < 1e-4)
  return rounded.toExponential();
 return String(rounded);
}
export const formatResult = value => formatSignificant(value, resultDigits);
export const formatFigure = value => formatSignificant(value, figureDigits);
export const exactNumber = value => Number.isFinite(value) ? String(value) : '—';
export const formatInput = value => {
 if (value === '' || value == null) return '';
 const number = Number(value);
 return Number.isFinite(number) ? formatResult(number) : String(value);
};
export function formatNumericText(text, formatter = formatResult) {
 return String(text).replace(/(?<![\p{L}\p{N}_])([+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?)(?![\p{L}\p{N}_])/gu, (token) => {
  const value = Number(token);
  if (!Number.isFinite(value)) return token;
  const formatted = formatter(value);
  return token.startsWith('+') && !formatted.startsWith('-') ? '+' + formatted : formatted;
 });
}

// Only SVG label text is formatted. Paths, axes coordinates and data attributes
// remain exact, including the data used for probing and raster/figure export.
export function formatSvgLabels(svg) {
 return svg.replace(/(<(?:text|tspan|title)(?:\s[^>]*)?>)([^<]*)(<\/(?:text|tspan|title)>)/g,
  (_,start,label,end)=>start+formatNumericText(label,formatFigure)+end);
}
