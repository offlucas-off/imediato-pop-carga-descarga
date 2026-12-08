/**
 * Motor 3D (beta) dedicado EXCLUSIVAMENTE às duas peças especificadas no POP:
 *  1) Porta do baú abrindo (duas folhas articuladas em dobradiças 3D)
 *  2) Rampa niveladora descendo sobre o assoalho do baú (plataforma + lábio articulado)
 *
 * Usa a mesma projeção isométrica do núcleo SVG para encaixe milimétrico, com
 * rotação real em 3D (matrizes de rotação em torno dos eixos Z e Y), ordenação
 * por profundidade (painter's algorithm) e sombreamento direcional Lambertiano.
 */

const LIGHT_DIR = normalize3([0.45, -0.35, 0.82]);

function normalize3([x, y, z]) {
  const len = Math.hypot(x, y, z) || 1;
  return [x / len, y / len, z / len];
}

function sub3(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function cross3(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0]
  ];
}

function dot3(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function rotateAroundZ([x, y, z], [px, py, pz], angleRad) {
  const dx = x - px;
  const dy = y - py;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return [px + dx * c - dy * s, py + dx * s + dy * c, z];
}

function rotateAroundY([x, y, z], [px, py, pz], angleRad) {
  const dx = x - px;
  const dz = z - pz;
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  return [px + dx * c + dz * s, y, pz - dx * s + dz * c];
}

function shadeHex(hex, factor) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const f = Math.max(0.55, Math.min(1.18, factor));
  const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r * f)},${clamp(g * f)},${clamp(b * f)})`;
}

function buildBoxFaces(v0, v1, v2, v3, v4, v5, v6, v7, baseHex, strokeHex = '#475569') {
  // v0..v3 bottom (z0), v4..v7 top (z1)
  return [
    { pts: [v4, v5, v6, v7], baseHex, strokeHex }, // top
    { pts: [v0, v3, v2, v1], baseHex, strokeHex }, // bottom
    { pts: [v0, v1, v5, v4], baseHex, strokeHex }, // -y
    { pts: [v2, v3, v7, v6], baseHex, strokeHex }, // +y
    { pts: [v1, v2, v6, v5], baseHex, strokeHex }, // +x
    { pts: [v3, v0, v4, v7], baseHex, strokeHex }  // -x
  ];
}

function renderSolid3D(faces, projectFn, cameraDir = [1, 1, 0.82]) {
  const cam = normalize3(cameraDir);
  const drawable = [];

  for (const face of faces) {
    const [a, b, c] = face.pts;
    const normal = normalize3(cross3(sub3(b, a), sub3(c, a)));
    if (dot3(normal, cam) <= -0.05) continue;

    const depth = face.pts.reduce((acc, p) => acc + (p[0] + p[1] - p[2] * 0.35), 0) / face.pts.length;
    const lum = 0.72 + 0.34 * Math.max(0, dot3(normal, LIGHT_DIR));
    const fill = shadeHex(face.baseHex, lum);
    const pts2d = face.pts.map((p) => {
      const [sx, sy] = projectFn(p[0], p[1], p[2]);
      return `${sx.toFixed(1)},${sy.toFixed(1)}`;
    }).join(' ');

    drawable.push({ depth, fill, stroke: face.strokeHex, pts2d });
  }

  drawable.sort((a, b) => a.depth - b.depth);
  return drawable
    .map((d) => `<polygon points="${d.pts2d}" fill="${d.fill}" stroke="${d.stroke}" stroke-width="0.9" stroke-linejoin="round"/>`)
    .join('');
}

/**
 * Peça 3D (beta) #1: Portas traseiras do baú abrindo em dobradiças 3D
 * @param {object} opts { rearX, yCenter, width, floorZ, height, openPct (0..100), project }
 */
export function renderTrailerDoors3D(opts) {
  const { rearX, yCenter, width, floorZ, height, openPct = 0, project } = opts;
  const halfW = width / 2;
  const leafW = halfW - 0.04;
  const thick = 0.09;
  const t = Math.max(0, Math.min(1, openPct / 100));
  // Abre até 235° para dobrar ao lado externo do baú (ou 125° intermediário)
  const angleRad = t * (225 * Math.PI / 180);

  // Folha esquerda (dobradiça em y = yCenter - halfW)
  const leftPivot = [rearX, yCenter - halfW, floorZ];
  const leftVertsRaw = [
    [rearX - thick, yCenter - halfW, floorZ],
    [rearX, yCenter - halfW, floorZ],
    [rearX, yCenter - halfW + leafW, floorZ],
    [rearX - thick, yCenter - halfW + leafW, floorZ],
    [rearX - thick, yCenter - halfW, floorZ + height],
    [rearX, yCenter - halfW, floorZ + height],
    [rearX, yCenter - halfW + leafW, floorZ + height],
    [rearX - thick, yCenter - halfW + leafW, floorZ + height]
  ].map((p) => rotateAroundZ(p, leftPivot, -angleRad));

  // Folha direita (dobradiça em y = yCenter + halfW)
  const rightPivot = [rearX, yCenter + halfW, floorZ];
  const rightVertsRaw = [
    [rearX - thick, yCenter + halfW - leafW, floorZ],
    [rearX, yCenter + halfW - leafW, floorZ],
    [rearX, yCenter + halfW, floorZ],
    [rearX - thick, yCenter + halfW, floorZ],
    [rearX - thick, yCenter + halfW - leafW, floorZ + height],
    [rearX, yCenter + halfW - leafW, floorZ + height],
    [rearX, yCenter + halfW, floorZ + height],
    [rearX - thick, yCenter + halfW, floorZ + height]
  ].map((p) => rotateAroundZ(p, rightPivot, angleRad));

  const leftFaces = buildBoxFaces(...leftVertsRaw, '#E2E8F0', '#475569');
  const rightFaces = buildBoxFaces(...rightVertsRaw, '#DCE6F2', '#475569');

  // Barra de travamento vertical (varão) em cada folha
  const barPtsL = [
    rotateAroundZ([rearX + 0.02, yCenter - 0.25, floorZ + 0.15], leftPivot, -angleRad),
    rotateAroundZ([rearX + 0.02, yCenter - 0.25, floorZ + height - 0.15], leftPivot, -angleRad)
  ].map((p) => project(p[0], p[1], p[2]));

  const barPtsR = [
    rotateAroundZ([rearX + 0.02, yCenter + 0.25, floorZ + 0.15], rightPivot, angleRad),
    rotateAroundZ([rearX + 0.02, yCenter + 0.25, floorZ + height - 0.15], rightPivot, angleRad)
  ].map((p) => project(p[0], p[1], p[2]));

  return `
    <g data-mesh3d="trailer_rear_doors" data-open-pct="${Math.round(openPct)}">
      ${renderSolid3D(leftFaces, project)}
      ${renderSolid3D(rightFaces, project)}
      <line x1="${barPtsL[0][0].toFixed(1)}" y1="${barPtsL[0][1].toFixed(1)}" x2="${barPtsL[1][0].toFixed(1)}" y2="${barPtsL[1][1].toFixed(1)}" stroke="#334155" stroke-width="2" stroke-linecap="round"/>
      <line x1="${barPtsR[0][0].toFixed(1)}" y1="${barPtsR[0][1].toFixed(1)}" x2="${barPtsR[1][0].toFixed(1)}" y2="${barPtsR[1][1].toFixed(1)}" stroke="#334155" stroke-width="2" stroke-linecap="round"/>
    </g>
  `;
}

/**
 * Peça 3D (beta) #2: Rampa niveladora descendo sobre o assoalho do baú
 * @param {object} opts { hingeX, yCenter, width, length, floorZ, deployedPct (0..100), hangingError (bool), project }
 */
export function renderDockRamp3D(opts) {
  const { hingeX, yCenter, width = 2.1, length = 2.2, floorZ = 1.3, deployedPct = 0, hangingError = false, project } = opts;
  const halfW = width / 2;
  const plateThick = 0.09;
  const lipLen = 0.45;
  const t = Math.max(0, Math.min(1, deployedPct / 100));

  // Ângulo da rampa: 0% = recolhida elevada (+22°), 100% = apoiada no assoalho (0°), erro = cai -14° no vão
  const deckAngleDeg = hangingError ? -14 : (22 * (1 - t));
  const deckAngleRad = (deckAngleDeg * Math.PI) / 180;

  // Lábio (lip) abre de -75° (dobrado) até 0° (alinhado com a plataforma)
  const lipAngleDeg = hangingError ? -28 : (-70 * (1 - t));
  const lipAngleRad = (lipAngleDeg * Math.PI) / 180;

  const hinge = [hingeX, yCenter, floorZ];
  // Plataforma principal se estende no sentido -x (da doca em direção ao assoalho do baú)
  const deckRaw = [
    [hingeX - length, yCenter - halfW, floorZ - plateThick],
    [hingeX, yCenter - halfW, floorZ - plateThick],
    [hingeX, yCenter + halfW, floorZ - plateThick],
    [hingeX - length, yCenter + halfW, floorZ - plateThick],
    [hingeX - length, yCenter - halfW, floorZ],
    [hingeX, yCenter - halfW, floorZ],
    [hingeX, yCenter + halfW, floorZ],
    [hingeX - length, yCenter + halfW, floorZ]
  ].map((p) => rotateAroundY(p, hinge, deckAngleRad));

  const lipHingeLocal = [hingeX - length, yCenter, floorZ];
  const lipRaw = [
    [hingeX - length - lipLen, yCenter - halfW + 0.05, floorZ - 0.06],
    [hingeX - length, yCenter - halfW + 0.05, floorZ - 0.06],
    [hingeX - length, yCenter + halfW - 0.05, floorZ - 0.06],
    [hingeX - length - lipLen, yCenter + halfW - 0.05, floorZ - 0.06],
    [hingeX - length - lipLen, yCenter - halfW + 0.05, floorZ],
    [hingeX - length, yCenter - halfW + 0.05, floorZ],
    [hingeX - length, yCenter + halfW - 0.05, floorZ],
    [hingeX - length - lipLen, yCenter + halfW - 0.05, floorZ]
  ]
    .map((p) => rotateAroundY(p, lipHingeLocal, lipAngleRad))
    .map((p) => rotateAroundY(p, hinge, deckAngleRad));

  const deckColor = hangingError ? '#DC2626' : '#7C8EA3';
  const lipColor = hangingError ? '#F87171' : '#F59E0B';
  const deckFaces = buildBoxFaces(...deckRaw, deckColor, '#334155');
  const lipFaces = buildBoxFaces(...lipRaw, lipColor, '#334155');

  return `
    <g data-mesh3d="dock_leveler_ramp" data-deployed-pct="${Math.round(deployedPct)}" data-hanging="${hangingError ? 'true' : 'false'}">
      ${renderSolid3D(deckFaces, project)}
      ${renderSolid3D(lipFaces, project)}
    </g>
  `;
}
