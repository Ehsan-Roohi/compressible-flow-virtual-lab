const ductGeometry = ['ductSection', 'ductWidth', 'ductHeight', 'hydraulicDiameter', 'ductArea', 'ductLength'];
const cornerGeometry = ['waveGeometrySelect', 'theta', 'cornerView'];
const geometryByLab = {
  foundations: ['calculatorConeAngle'],
  balances: ['A1', 'A2'],
  rayleigh: ductGeometry,
  fanno: ['systemAreaRatio', ...ductGeometry],
  wall: [
    ...cornerGeometry, 'boundaryMode', 'channelSolver', 'channelHeightInput', 'channelHeight', 'targetShockReflections', 'wallCornerRampAngle', 'wallCornerUpperAngle', 'ramjetOrientation',
    'inletFlowSide', 'inletLowerDefinition', 'inletReference', 'inletHeightRatio',
    'inletUpperWallRatio', 'inletUpperStartRatio', 'inletCowlRatio', 'inletLowerHeightRatio',
    'inletLowerWallLengthRatio', 'inletLowerStartRatio', 'inletLowerCowlRatio', 'inletTerminal',
    'wallSide', 'fanShockAngle', 'fanExpansionAngle',
  ],
  oblique: cornerGeometry,
  expansion: cornerGeometry,
  collision: ['waveGeometrySelect', 'channelHeight', 'thetaUpper', 'thetaLower', 'cornerSpacing'],
  tube: ['unsteadyExperiment', 'pistonType', 'finiteDriverLength', 'finiteDrivenLength',
    'pistonTubeLength', 'finiteValveLength', 'tubeLeftBoundary', 'tubeRightBoundary'],
  nozzle: ['nozzleType', 'minAreaCm2', 'areaRatio', 'contractionRatio', 'nozzleDesignAreaRatio'],
  'nozzle-design': ['mocThroatHalfHeight', 'mocExitAreaRatio'],
  airfoil: ['airfoilShape', 'geometryInput', 'airfoilMethod', 'bookAirfoilChord', 'airfoilSpan',
    'thickness', 'peak', 'camber', 'diamondFrontAngle', 'diamondRearAngle', 'diamondFrontLength',
    'diamondRearLength', 'bendHeight', 'bendPosition', 'plateDefinition', 'plateLengthMode'],
  'critical-mach': ['criticalNacaCode'],
  linear: ['thickness'],
  cone: ['bodyGeometry', 'nearbyWall', 'wallDistance', 'thetaCone', 'wedgeBaseModel', 'wedgeWakeAngle'],
};

export function geometryInputKeys(lab, fields) {
  const keys = new Set(geometryByLab[lab] ?? []);
  if (lab === 'foundations' && fields.some(field => field.key === 'calculatorKnownInput' && field.selection === 'area')) {
    keys.add('calculatorKnownValue');
  }
  for (const field of fields) if (field.geometrySetting) keys.add(field.key);
  return [...keys];
}

// The form owns every field. Keep its original nodes when grouping geometry controls.
export function arrangeCompactGeometry(lab, panel) {
  if (panel.hidden) {
    delete panel.dataset.compactGeometry;
    return;
  }
  panel.dataset.compactGeometry = lab;
  if (!['airfoil', 'wall', 'collision'].includes(lab)) return;

  const main = panel.querySelector('#wallSetupControls');
  const editor = panel.querySelector('#wallEditors');
  const fields = panel.querySelector('#wallEditorControls');
  const secondary = [];
  let geometryDefinition;
  for (const group of main.children) {
    const key = group.querySelector('[id^="value-"]')?.id.slice(6);
    if (lab === 'airfoil') {
      if (key === 'geometryInput') geometryDefinition = group;
      else if (!['airfoilShape', 'airfoilMethod', 'bookAirfoilChord', 'airfoilSpan'].includes(key)) secondary.push(group);
    } else if (
      ['channelHeightInput', 'channelHeight', 'targetShockReflections', 'wallCornerRampAngle', 'wallCornerUpperAngle', 'cornerSpacing', 'inletReference', 'inletLowerDefinition'].includes(key) ||
      group.matches('fieldset.inlet-wall-geometry, p.control-hint')
    ) {
      secondary.push(group);
    }
  }
  if (geometryDefinition) main.append(geometryDefinition);
  if (!secondary.length) return;

  fields.prepend(...secondary);
  editor.querySelector('summary').textContent = lab === 'airfoil' ? 'Surface geometry' : 'Wall geometry';
  editor.hidden = false;
  editor.parentElement.hidden = false;
}
