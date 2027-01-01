import {areaMach, isentropic, machFromArea, normalShock, obliqueShock, rad, state} from './physics.js';
import {requireValue} from './numerics.js';
import {cornerContourColor, cornerPalette} from './corner-graphics.js?v=20261231-measures';
import {regionNumber} from './region-labels.js?v=20261120-region-numbers';
import {evenly,throughAreas,streamlinesSVG} from './streamlines.js?v=20261231-streams';

export const spikeInletMode = 'Supercritical · Shock area specified';
export const spikeInletGeometry = {spikeHalfAngle: 10, spikeCowlArea: 0.1, spikeShockArea: 0.12};

function divergingState(inlet, areaRatio, gamma, R) {
 const M = machFromArea(areaRatio * areaMach(inlet.M, gamma), 'supersonic', gamma);
 const ratios = isentropic(M, gamma);
 return {...state(M, inlet.T0 / ratios.T0T, inlet.p0 / ratios.p0p, gamma, R), theta: inlet.theta};
}

export function solveSupercriticalSpike({M1, p1, T1, gamma = 1.4, R = 287, spikeHalfAngle, spikeCowlArea, spikeShockArea}) {
 requireValue(Number.isFinite(M1) && M1 > 1, 'Supercritical operation requires a supersonic freestream.');
 requireValue(Number.isFinite(spikeHalfAngle) && spikeHalfAngle > 0, 'Enter a positive spike half-angle.');
 requireValue(Number.isFinite(spikeCowlArea) && spikeCowlArea > 0 && Number.isFinite(spikeShockArea) && spikeShockArea > spikeCowlArea,
  'Enter a positive cowl inlet area and a larger area at the shock in the diverging passage.');
 const s1 = {...state(M1, T1, p1 * 1000, gamma, R), theta: 0};
 const theta = rad(spikeHalfAngle), incident = obliqueShock(M1, theta, gamma);
 requireValue(incident.M2 > 1, 'The flow behind the spike shock must remain supersonic at the cowl inlet.');
 const s2 = {...state(incident.M2, s1.T * incident.T, s1.p * incident.p, gamma, R), theta};
 const areaRatio = spikeShockArea / spikeCowlArea;
 const pre = divergingState(s2, areaRatio, gamma, R);
 const normal = normalShock(pre.M, gamma);
 const final = {...state(normal.M2, pre.T * normal.T, pre.p * normal.p, gamma, R), theta};
 const massFlow = s2.rho * s2.u * spikeCowlArea;
 return {
  multiRamp: true, spikeInlet: true, s1, regions: {1: s1, 2: s2, 3: pre, 4: final},
  waves: [{id: 2, kind: 'Oblique shock', before: s1, after: s2, beta: incident.beta, turn: theta}],
  pre, final, normal, terminalRegion: 4, areaRatio, massFlow, gamma, R,
  checks: {mass: Math.abs(final.rho * final.u * spikeShockArea / massFlow - 1), stagnationTemperature: Math.abs(final.T0 / s1.T0 - 1)},
 };
}

export function supercriticalSpikeDrawing(result, quantity, streamlines) {
 const quantities = {
  pressure: ['Static pressure', 'kPa', s => s.p / 1000], mach: ['Mach number', 'M', s => s.M],
  temperature: ['Static temperature', 'K', s => s.T], density: ['Density', 'kg/m³', s => s.rho], speed: ['Flow speed', 'm/s', s => s.u],
 };
 const key = Object.hasOwn(quantities, quantity) ? quantity : 'pressure', [label, units, read] = quantities[key];
 const {regions, areaRatio, gamma, R} = result, values = Object.values(regions).map(read);
 const min = Math.min(...values), max = Math.max(...values);
 const color = s => cornerContourColor((read(s) - min) / (max - min || 1));
 const center = 190, apex = [145, center], left = 35, top = 36, right = 755;
 const slope = 0.112;
 const inner = x => [x, center - (x - apex[0]) * slope];
 const section = (x, gap) => [inner(x), [x - gap * slope, inner(x)[1] - gap]];
 const cowl = section(400, 68), shock = section(603, 68 + 28 * (1 - 1 / areaRatio));
 const exit = section(right, shock[0][1] - shock[1][1]);
 const incidentEnd = [324, top];
 const polygon = (points, fill) => `<polygon points="${points.map(p => p.join(',')).join(' ')}" fill="${fill}"/>`;
 const line = ([x1, y1], [x2, y2], stroke = 'black', extra = '') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="2.5" ${extra}/>`;
 const strip = (a, b, fill) => polygon([a[0], b[0], b[1], a[1]], fill);
 const interpolate = t => cowl.map((p, i) => p.map((v, j) => v + t * (shock[i][j] - v)));
 const bands = 24;
 const passage = Array.from({length: bands}, (_, i) => {
  const t = (i + 0.5) / bands;
  return strip(interpolate(i / bands), interpolate((i + 1) / bands), color(divergingState(regions[2], 1 + t * (areaRatio - 1), gamma, R)));
 }).join('');
 const wall = [cowl[1], shock[1], exit[1]];
 const half = polygon([[left, center], [left, top], incidentEnd, apex], color(regions[1])) +
  polygon([apex, incidentEnd, [cowl[1][0], top], cowl[1], cowl[0]], color(regions[2])) + passage + strip(shock, exit, color(regions[4])) +
  polygon([apex, inner(right), [right, center]], '#d5b488') + line(apex, inner(right), '#56616a') +
  polygon([...wall, ...wall.toReversed().map(([x, y]) => [x, y - 11])], '#a8adb3') +
  line(wall[0], wall[1], '#56616a') + line(wall[1], wall[2], '#56616a') + line(apex, incidentEnd) +
  line(...cowl, '#152831', 'stroke-dasharray="5 5" opacity=".55"') + line(...shock, 'black', 'data-terminal-normal-shock="true"');
 // Streamlines of the drawn upper half: along the axis, along the spike, and at a constant share of the height through the passage.
 const lines = streamlines === undefined ? null : throughAreas([
  {poly: [[left, center], [left, top], incidentEnd, apex], theta: 0},
  {poly: [apex, incidentEnd, [cowl[1][0], top], cowl[1], cowl[0]], theta: -Math.atan(slope)},
 ], evenly(center, top, 7).map(y => [left, y])).map(path => {
  const [x, y] = path.at(-1), share = (cowl[0][1] - y) / (cowl[0][1] - cowl[1][1]);
  if (x < cowl[1][0] - 1e-6 || share < 0 || share > 1) return path;
  return [...path, ...[shock, exit].map(([a, b]) => [a[0] + share * (b[0] - a[0]), a[1] + share * (b[1] - a[1])])];
 }).flatMap(path => [path, path.map(([x, y]) => [x, 2 * center - y])]);
 const points = {1: [95, 116], 2: [335, 106], 3: [552, (shock[0][1] + shock[1][1]) / 2 + 5], 4: [692, (exit[0][1] + exit[1][1]) / 2]};
 const labelText = ([x, y], text) => `<text x="${x}" y="${y}" fill="#152831" font-size="15" text-anchor="middle">${text}</text>`;
 const annotations = Object.entries(points).map(([n, p]) => regionNumber(p, n, color(regions[n]))).join('') +
  labelText([cowl[1][0] + 24, cowl[1][1] - 18], 'A₂') + labelText([shock[1][0], shock[1][1] - 18], 'A₃ = A₄');
 const svg = `<svg xmlns="http://www.w3.org/2000/svg" data-custom-wall="inlet" viewBox="0 0 790 380" role="img" aria-label="Supercritical spike inlet with a normal shock in the diverging passage"><rect width="790" height="380" fill="#f5f7f4"/>${half}<g transform="translate(0 ${2 * center}) scale(1 -1)">${half}</g>${lines && streamlines ? streamlinesSVG(lines) : ''}${annotations}${labelText([102, 27], 'Schematic')}</svg>`;
 return {svg, streamlines: lines?.length, label: 'Supercritical spike inlet', meta: 'Oblique shock · diverging passage · terminal normal shock',
  field: {quantity: key, label, min, max, units, options: Object.keys(quantities), palette: cornerPalette,
   note: 'Axial spacing is schematic. The bands in the diverging passage show isentropic states between the specified areas.'}};
}
