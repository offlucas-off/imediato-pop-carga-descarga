/**
 * Núcleo Isométrico Compartilhado (SVG) — Imediato Logística POP
 * Todas as 4 fases (A, B, C, D) importam daqui para manter escala, paleta,
 * dimensões da carreta (15 m / 3 eixos / 28 paletes PBR) e doca 100% coerentes.
 */

import { renderTrailerDoors3D, renderDockRamp3D } from './mesh3d.js';

export const PALETTE = {
  bg: '#F4F6F9',
  surface: '#FFFFFF',
  surfaceAlt: '#EDF1F6',
  border: '#D2DAE4',
  ink: '#182230',
  inkMuted: '#526275',
  accent: '#0E5CAD',
  ok: '#16803C',
  warn: '#B45309',
  danger: '#C81E1E',
  asphalt: '#DCE1E8',
  asphaltDark: '#C8D0DC',
  concreteTop: '#F3F6FA',
  concreteSide: '#D2DBE6',
  concreteFront: '#C0CBD8',
  truckBodyTop: '#F8FAFC',
  truckBodyLeft: '#E2E8F0',
  truckBodyRight: '#CBD5E1',
  truckChassis: '#334155',
  truckCabTop: '#F1F5F9',
  truckCabLeft: '#DCE5F0',
  truckCabRight: '#BCC8D8',
  wheel: '#1E293B',
  wheelRim: '#94A3B8',
  dockCurtain: '#334155',
  dockBumper: '#1E293B',
  chock: '#F59E0B',
  palletWood: '#C89B63',
  palletWoodDark: '#A57944',
  boxTop: '#E2B887',
  boxLeft: '#D4A36E',
  boxRight: '#B88450',
  boxDamaged: '#EF4444',
  forkliftBody: '#EAB308',
  forkliftDark: '#B45309',
  forkliftMast: '#334155'
};

export const COS30 = 0.8660254037844386;
export const SIN30 = 0.5;

/**
 * Cria um projetor isométrico configurável para uma cena.
 * Eixo +X aponta para cima-direita (da frente da carreta para a doca).
 * Eixo +Y aponta para baixo-direita (largura da doca/pátio).
 * Eixo +Z aponta para cima (altura em metros, z=0 é o asfalto do pátio).
 */
export function createIsoProjector({ originX = 600, originY = 415, scale = 25 } = {}) {
  const project = (x, y, z = 0) => [
    originX + (x - y) * COS30 * scale,
    originY + (x + y) * SIN30 * scale - z * scale
  ];
  // Wait: let's make +X go right-up (toward dock at top-right) and +Y go right-down!
  // Let's check:
  // If sx = originX + (x + y) * COS30 * scale
  //    sy = originY + (-x + y) * SIN30 * scale - z * scale
  // Then:
  //  - Increasing x moves right-UP (great! Truck faces bottom-left, backs up-right into the dock!)
  //  - Increasing y moves right-DOWN (visible front-right side of truck & dock!)
  //  - Increasing z moves UP.
  const projectStd = (x, y, z = 0) => [
    originX + (x + y) * COS30 * scale,
    originY + (-x + y) * SIN30 * scale - z * scale
  ];
  return { project: projectStd, originX, originY, scale };
}

export function ptsStr(points2d) {
  return points2d.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
}

export function isoPoly(project, pts3d, attrs = '') {
  const p2 = pts3d.map(([x, y, z]) => project(x, y, z));
  return `<polygon points="${ptsStr(p2)}" ${attrs}/>`;
}

/**
 * Desenha um paralelepípedo isométrico alinhado aos eixos (x..x+dx, y..y+dy, z..z+dz)
 * Com projeção (+X cima-direita, +Y baixo-direita, +Z cima), as 3 faces visíveis são:
 *  - Topo: z + dz
 *  - Frente-esquerda (-X): x = x (voltada para baixo-esquerda)
 *  - Frente-direita (+Y): y = y + dy (voltada para baixo-direita)
 */
export function isoBox(project, x, y, z, dx, dy, dz, colors = {}, opts = {}) {
  const {
    top = '#F8FAFC',
    left = '#E2E8F0',
    right = '#CBD5E1',
    stroke = '#475569',
    strokeWidth = 0.9,
    opacity = 1
  } = colors;
  const attrs = opts.dataAttr || '';

  const fTop = [
    [x, y, z + dz],
    [x + dx, y, z + dz],
    [x + dx, y + dy, z + dz],
    [x, y + dy, z + dz]
  ];
  const fLeft = [
    [x, y, z],
    [x, y + dy, z],
    [x, y + dy, z + dz],
    [x, y, z + dz]
  ];
  const fRight = [
    [x, y + dy, z],
    [x + dx, y + dy, z],
    [x + dx, y + dy, z + dz],
    [x, y + dy, z + dz]
  ];

  const opAttr = opacity < 1 ? ` opacity="${opacity}"` : '';
  return `<g ${attrs}${opAttr}>
    ${isoPoly(project, fLeft, `fill="${left}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round"`)}
    ${isoPoly(project, fRight, `fill="${right}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round"`)}
    ${isoPoly(project, fTop, `fill="${top}" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linejoin="round"`)}
  </g>`;
}

export function isoWheel(project, cx, yFace, radius = 0.52, highlight = null) {
  const [sx, sy] = project(cx, yFace, radius);
  const rx = radius * 18;
  const ry = radius * 22;
  const ring = highlight ? `<ellipse cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" rx="${(rx + 4).toFixed(1)}" ry="${(ry + 4).toFixed(1)}" fill="none" stroke="${highlight}" stroke-width="2.5"/>` : '';
  return `<g data-part="wheel">
    <ellipse cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" rx="${rx.toFixed(1)}" ry="${ry.toFixed(1)}" transform="rotate(-18 ${sx.toFixed(1)} ${sy.toFixed(1)})" fill="${PALETTE.wheel}" stroke="#0F172A" stroke-width="1"/>
    <ellipse cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" rx="${(rx * 0.48).toFixed(1)}" ry="${(ry * 0.48).toFixed(1)}" transform="rotate(-18 ${sx.toFixed(1)} ${sy.toFixed(1)})" fill="${PALETTE.wheelRim}" stroke="#334155" stroke-width="0.8"/>
    ${ring}
  </g>`;
}

export function isoChock(project, x, y) {
  // Calço triangular apoiado em z=0
  const pFront = [
    [x, y, 0],
    [x + 0.42, y, 0],
    [x + 0.42, y, 0.24]
  ];
  const pSlope = [
    [x, y, 0],
    [x, y + 0.26, 0],
    [x + 0.42, y + 0.26, 0.24],
    [x + 0.42, y, 0.24]
  ];
  const pSide = [
    [x, y + 0.26, 0],
    [x + 0.42, y + 0.26, 0],
    [x + 0.42, y + 0.26, 0.24]
  ];
  return `<g data-part="wheel_chock">
    ${isoPoly(project, pFront, `fill="#D97706" stroke="#78350F" stroke-width="0.9"`)}
    ${isoPoly(project, pSide, `fill="#B45309" stroke="#78350F" stroke-width="0.9"`)}
    ${isoPoly(project, pSlope, `fill="${PALETTE.chock}" stroke="#78350F" stroke-width="0.9"`)}
  </g>`;
}

/**
 * Marcador numerado (①②③) de posição de trabalho — SEM figuras humanas
 */
export function isoMarker(project, x, y, z, glyph, caption = '') {
  const [gx, gy] = project(x, y, z);
  const [tx, ty] = project(x, y, z + 1.15);
  return `<g data-part="position_marker">
    <ellipse cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" rx="7" ry="4" fill="rgba(14,92,173,0.18)" stroke="${PALETTE.accent}" stroke-width="1"/>
    <line x1="${gx.toFixed(1)}" y1="${gy.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${(ty + 11).toFixed(1)}" stroke="${PALETTE.accent}" stroke-width="1.5" stroke-dasharray="3 2"/>
    <circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="12" fill="${PALETTE.accent}" stroke="#FFFFFF" stroke-width="2"/>
    <text x="${tx.toFixed(1)}" y="${(ty + 4.5).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="700" fill="#FFFFFF" font-family="system-ui,sans-serif">${glyph}</text>
    ${caption ? `<rect x="${(tx + 15).toFixed(1)}" y="${(ty - 10).toFixed(1)}" width="${Math.max(76, caption.length * 6.4 + 12).toFixed(0)}" height="20" rx="4" fill="rgba(255,255,255,0.94)" stroke="#CBD5E1" stroke-width="0.9"/>
    <text x="${(tx + 21).toFixed(1)}" y="${(ty + 3.5).toFixed(1)}" font-size="10.5" font-weight="600" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">${caption}</text>` : ''}
  </g>`;
}

/**
 * Zona de exclusão hachurada no piso (onde ninguém pode permanecer)
 */
export function isoExclusionZone(project, x, y, z, dx, dy, label = 'ZONA DE EXCLUSÃO') {
  const pts = [
    [x, y, z],
    [x + dx, y, z],
    [x + dx, y + dy, z],
    [x, y + dy, z]
  ];
  const [cx, cy] = project(x + dx * 0.5, y + dy * 0.5, z);
  return `<g data-part="exclusion_zone">
    ${isoPoly(project, pts, `fill="url(#exclusion-hatch)" stroke="${PALETTE.danger}" stroke-width="1.6" stroke-dasharray="6 3"`)}
    <rect x="${(cx - 58).toFixed(1)}" y="${(cy - 9).toFixed(1)}" width="116" height="18" rx="3" fill="rgba(254,226,226,0.92)" stroke="${PALETTE.danger}" stroke-width="0.9"/>
    <text x="${cx.toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">${label}</text>
  </g>`;
}

/**
 * Desenha um palete PBR (1,20 × 1,00 m) com carga em caixas
 */
export function isoPallet(project, x, y, z, opts = {}) {
  const {
    damaged = false,
    heavy = false,
    strapped = false,
    cornerProtectors = false,
    heightM = 1.15
  } = opts;

  const base = isoBox(project, x, y, z, 1.16, 0.96, 0.14, {
    top: PALETTE.palletWood,
    left: PALETTE.palletWoodDark,
    right: '#8F6434',
    stroke: '#6B4423',
    strokeWidth: 0.7
  });

  const loadColors = damaged
    ? { top: '#FCA5A5', left: '#EF4444', right: '#B91C1C', stroke: '#7F1D1D', strokeWidth: 0.9 }
    : heavy
      ? { top: '#C79B6B', left: '#B07D4B', right: '#8C5E34', stroke: '#5C3D1E', strokeWidth: 0.8 }
      : { top: PALETTE.boxTop, left: PALETTE.boxLeft, right: PALETTE.boxRight, stroke: '#7C5430', strokeWidth: 0.8 };

  const load = isoBox(project, x + 0.04, y + 0.04, z + 0.14, 1.08, 0.88, heightM, loadColors);

  let extra = '';
  if (strapped) {
    const sx = x + 0.58;
    const p1 = project(sx, y + 0.04, z + 0.14);
    const p2 = project(sx, y + 0.04, z + 0.14 + heightM);
    const p3 = project(sx, y + 0.92, z + 0.14 + heightM);
    const p4 = project(sx, y + 0.92, z + 0.14);
    extra += `<polyline points="${ptsStr([p1, p2, p3, p4])}" fill="none" stroke="#F59E0B" stroke-width="2.2"/>`;
  }
  if (cornerProtectors) {
    const c1 = project(x + 0.04, y + 0.92, z + 0.14 + heightM);
    const c2 = project(x + 1.12, y + 0.92, z + 0.14 + heightM);
    extra += `<circle cx="${c1[0].toFixed(1)}" cy="${c1[1].toFixed(1)}" r="3" fill="#0E5CAD"/>
              <circle cx="${c2[0].toFixed(1)}" cy="${c2[1].toFixed(1)}" r="3" fill="#0E5CAD"/>`;
  }
  if (damaged) {
    const [cx, cy] = project(x + 0.58, y + 0.48, z + 0.14 + heightM + 0.2);
    extra += `<g class="damage-blink">
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="9" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.5"/>
      <text x="${cx.toFixed(1)}" y="${(cy + 3.5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="#FFFFFF">!</text>
    </g>`;
  }

  return `<g data-part="pallet_pbr">${base}${load}${extra}</g>`;
}

/**
 * Empilhadeira elétrica com garfos em altura configurável (cm) e giroflex (emissor WebGL)
 */
export function drawForklift(project, x, y, z, opts = {}) {
  const {
    forkHeightCm = 12,
    carryingPallet = false,
    facing = 'left', // 'left' = garfos apontando -X (para dentro do baú), 'right' = +X
    beaconActive = true,
    overload = false
  } = opts;

  const forkZ = z + Math.max(0.05, Math.min(1.6, forkHeightCm / 100));
  const dir = facing === 'left' ? -1 : 1;

  // Chassi e contrapeso
  const body = isoBox(project, x, y, z + 0.22, 1.9, 1.12, 0.92, {
    top: overload ? '#F87171' : PALETTE.forkliftBody,
    left: overload ? '#DC2626' : PALETTE.forkliftDark,
    right: '#CA8A04',
    stroke: '#713F12',
    strokeWidth: 0.9
  });

  // Grade de proteção (teto do operador)
  const guardTop = isoBox(project, x + 0.25, y + 0.06, z + 1.95, 1.35, 1.0, 0.08, {
    top: '#475569', left: '#334155', right: '#1E293B', stroke: '#0F172A', strokeWidth: 0.8
  });
  const posts = [
    [x + 0.3, y + 0.1], [x + 1.5, y + 0.1], [x + 0.3, y + 1.0], [x + 1.5, y + 1.0]
  ].map(([px, py]) => {
    const a = project(px, py, z + 1.14);
    const b = project(px, py, z + 1.95);
    return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#334155" stroke-width="2.2"/>`;
  }).join('');

  // Mastro vertical
  const mastX = dir === -1 ? x - 0.12 : x + 1.9;
  const mast = isoBox(project, mastX, y + 0.14, z + 0.12, 0.14, 0.84, 2.25, {
    top: '#475569', left: '#334155', right: '#1E293B', stroke: '#0F172A', strokeWidth: 0.8
  });

  // Garfos
  const fStart = dir === -1 ? mastX - 1.15 : mastX + 0.14;
  const fork1 = isoBox(project, fStart, y + 0.22, forkZ, 1.15, 0.14, 0.06, {
    top: '#64748B', left: '#475569', right: '#334155', stroke: '#0F172A', strokeWidth: 0.7
  });
  const fork2 = isoBox(project, fStart, y + 0.76, forkZ, 1.15, 0.14, 0.06, {
    top: '#64748B', left: '#475569', right: '#334155', stroke: '#0F172A', strokeWidth: 0.7
  });

  // Rodas da empilhadeira (apoiadas em z)
  const w1 = isoWheel(project, x + 0.35, y + 1.12, 0.26);
  const w2 = isoWheel(project, x + 1.55, y + 1.12, 0.24);

  // Palete sobre os garfos
  const carried = carryingPallet
    ? isoPallet(project, fStart + 0.02, y + 0.08, forkZ + 0.06, { heightM: 0.95 })
    : '';

  // Giroflex no topo da grade
  const [bx, by] = project(x + 1.45, y + 0.56, z + 2.15);
  const beaconSvg = `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="4.5" fill="${beaconActive ? '#F59E0B' : '#94A3B8'}" stroke="#78350F" stroke-width="1"/>`;

  const lights = beaconActive
    ? [{ kind: 'forklift_beacon', x: bx, y: by, radius: 34, rgb: [1.0, 0.68, 0.08], alpha: 0.95 }]
    : [];

  return {
    svg: `<g data-part="forklift">
      ${w1}${w2}${fork1}${fork2}${carried}${mast}${body}${posts}${guardTop}${beaconSvg}
    </g>`,
    lights
  };
}

/**
 * Paleteira manual estacionada na doca
 */
export function drawPalletJack(project, x, y, z) {
  const f1 = isoBox(project, x, y, z + 0.04, 1.15, 0.16, 0.06, {
    top: '#F59E0B', left: '#D97706', right: '#B45309', stroke: '#78350F', strokeWidth: 0.7
  });
  const f2 = isoBox(project, x, y + 0.38, z + 0.04, 1.15, 0.16, 0.06, {
    top: '#F59E0B', left: '#D97706', right: '#B45309', stroke: '#78350F', strokeWidth: 0.7
  });
  const pump = isoBox(project, x + 1.15, y + 0.12, z + 0.06, 0.28, 0.3, 0.36, {
    top: '#475569', left: '#334155', right: '#1E293B', stroke: '#0F172A', strokeWidth: 0.7
  });
  const h1 = project(x + 1.32, y + 0.27, z + 0.42);
  const h2 = project(x + 1.48, y + 0.27, z + 1.12);
  return `<g data-part="pallet_jack">
    ${f1}${f2}${pump}
    <line x1="${h1[0].toFixed(1)}" y1="${h1[1].toFixed(1)}" x2="${h2[0].toFixed(1)}" y2="${h2[1].toFixed(1)}" stroke="#1E293B" stroke-width="2.4" stroke-linecap="round"/>
  </g>`;
}

/**
 * Conjunto completo da Carreta Baú 15 m (3 eixos, 28 paletes PBR) + Cavalo Mecânico
 * Coordenada de referência: rearX = face traseira do baú (encosta no batente em x = dockFaceX).
 * O conjunto se estende no sentido -X:
 *   Baú:    [rearX - 15.0, rearX]
 *   Cavalo: [rearX - 19.2, rearX - 15.0]
 */
export function drawTruckAssembly(project, opts = {}) {
  const {
    rearX = 0,
    yCenter = 0,
    showTractor = true,
    cutaway = false,
    doorsOpenPct = 0,
    showDoors3D = true,
    headlightsOn = false,
    chocksPlaced = false,
    chocksOnBoardHighlight = false,
    highlightParts = {}, // { tires, brakes, lights, tachograph, extinguisher, chocks }
    axleMetrics = null,  // para barras-medidor no chassi (Etapa 10)
    cgNorm = null,       // marcador de CG no assoalho (Etapa 10)
    pallets = [],        // lista de paletes internos { col, row, damaged, heavy, strapped, cornerProtectors }
    sealLabel = null,
    sealOk = false
  } = opts;

  const W = 2.6;
  const L = 15.0;
  const floorZ = 1.3;
  const boxH = 2.8;
  const y0 = yCenter - W / 2;
  const xFront = rearX - L;
  const lights = [];

  // Sombra projetada no asfalto (z=0)
  const shadowStart = showTractor ? xFront - 4.2 : xFront;
  const shadow = isoPoly(project, [
    [shadowStart, y0 - 0.1, 0],
    [rearX + 0.1, y0 - 0.1, 0],
    [rearX + 0.1, y0 + W + 0.25, 0],
    [shadowStart, y0 + W + 0.25, 0]
  ], `fill="rgba(15,23,42,0.12)"`);

  // Chassi da carreta
  const chassis = isoBox(project, xFront + 0.3, y0 + 0.2, 0.92, L - 0.5, W - 0.4, 0.38, {
    top: '#475569', left: '#334155', right: '#1E293B', stroke: '#0F172A', strokeWidth: 0.8
  });

  // 3 eixos traseiros (apoiados em z = 0)
  const axleOffsets = [4.4, 3.1, 1.8];
  const tireHl = highlightParts.tires ? '#16A34A' : (highlightParts.brakes ? '#0E5CAD' : null);
  const rearWheels = axleOffsets.map((d) => isoWheel(project, rearX - d, y0 + W - 0.05, 0.52, tireHl)).join('');

  // 2 calços de roda posicionados no eixo traseiro
  const chocksSvg = chocksPlaced
    ? `${isoChock(project, rearX - 4.95, y0 + W - 0.12)}${isoChock(project, rearX - 2.35, y0 + W - 0.12)}`
    : '';

  // Pés de apoio (trem de pouso recolhido)
  const landingGear = isoBox(project, xFront + 2.8, y0 + 0.3, 0.45, 0.35, W - 0.6, 0.52, {
    top: '#475569', left: '#334155', right: '#1E293B', stroke: '#0F172A', strokeWidth: 0.7
  });

  // Cavalo mecânico (4,2 m)
  let tractorSvg = '';
  if (showTractor) {
    const cabX = xFront - 4.0;
    const tChassis = isoBox(project, cabX, y0 + 0.22, 0.68, 4.4, W - 0.44, 0.34, {
      top: '#475569', left: '#334155', right: '#1E293B', stroke: '#0F172A', strokeWidth: 0.8
    });
    const tWheels = isoWheel(project, cabX + 1.0, y0 + W - 0.05, 0.52, tireHl)
      + isoWheel(project, cabX + 3.4, y0 + W - 0.05, 0.52, tireHl);
    const cab = isoBox(project, cabX + 0.1, y0 + 0.06, 1.02, 2.55, W - 0.12, 2.45, {
      top: PALETTE.truckCabTop,
      left: PALETTE.truckCabLeft,
      right: PALETTE.truckCabRight,
      stroke: '#475569',
      strokeWidth: 1.0
    });
    // Para-brisa (face -X da cabine)
    const windshield = isoPoly(project, [
      [cabX + 0.08, y0 + 0.22, 2.25],
      [cabX + 0.08, y0 + W - 0.22, 2.25],
      [cabX + 0.08, y0 + W - 0.22, 3.18],
      [cabX + 0.08, y0 + 0.22, 3.18]
    ], `fill="#334155" stroke="#1E293B" stroke-width="0.9"`);
    // Janela lateral (+Y)
    const sideWin = isoPoly(project, [
      [cabX + 0.45, y0 + W - 0.05, 2.22],
      [cabX + 1.85, y0 + W - 0.05, 2.22],
      [cabX + 1.85, y0 + W - 0.05, 3.10],
      [cabX + 0.45, y0 + W - 0.05, 3.10]
    ], `fill="#475569" stroke="#1E293B" stroke-width="0.8"`);
    // Faixa neutra de acento na cabine
    const stripe = isoPoly(project, [
      [cabX + 0.1, y0 + W - 0.05, 1.55],
      [cabX + 2.65, y0 + W - 0.05, 1.55],
      [cabX + 2.65, y0 + W - 0.05, 1.78],
      [cabX + 0.1, y0 + W - 0.05, 1.78]
    ], `fill="${PALETTE.accent}"`);

    // Faróis (emissor WebGL)
    const hlLeft = project(cabX + 0.06, y0 + 0.35, 1.28);
    const hlRight = project(cabX + 0.06, y0 + W - 0.35, 1.28);
    const hlColor = headlightsOn || highlightParts.lights ? '#FEF08A' : '#CBD5E1';
    const hlSvg = `
      <circle cx="${hlLeft[0].toFixed(1)}" cy="${hlLeft[1].toFixed(1)}" r="3.6" fill="${hlColor}" stroke="#475569" stroke-width="0.8"/>
      <circle cx="${hlRight[0].toFixed(1)}" cy="${hlRight[1].toFixed(1)}" r="3.6" fill="${hlColor}" stroke="#475569" stroke-width="0.8"/>
    `;
    if (headlightsOn || highlightParts.lights) {
      lights.push({ kind: 'truck_headlights', x: hlLeft[0], y: hlLeft[1], radius: 36, rgb: [1.0, 0.96, 0.72], alpha: 0.85 });
      lights.push({ kind: 'truck_headlights', x: hlRight[0], y: hlRight[1], radius: 36, rgb: [1.0, 0.96, 0.72], alpha: 0.85 });
    }

    // Extintor / caixa de calços a bordo (destaque na etapa 1)
    let onboardExtras = '';
    if (highlightParts.extinguisher) {
      const [ex, ey] = project(cabX + 2.75, y0 + W - 0.1, 1.45);
      onboardExtras += `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="6" fill="#16A34A" stroke="#FFFFFF" stroke-width="1.5"/>`;
    }
    if (chocksOnBoardHighlight) {
      const [cx, cy] = project(xFront + 1.5, y0 + W - 0.1, 1.05);
      onboardExtras += `<rect x="${(cx - 8).toFixed(1)}" y="${(cy - 5).toFixed(1)}" width="16" height="10" rx="2" fill="#F59E0B" stroke="#16A34A" stroke-width="1.6"/>`;
    }

    tractorSvg = `<g data-part="tractor">${tChassis}${tWheels}${cab}${windshield}${sideWin}${stripe}${hlSvg}${onboardExtras}</g>`;
  }

  // Assoalho do baú (sempre visível em cutaway)
  const floorSvg = isoBox(project, xFront, y0, floorZ - 0.12, L, W, 0.12, {
    top: '#CBD5E1', left: '#94A3B8', right: '#64748B', stroke: '#475569', strokeWidth: 0.8
  });

  // Conteúdo interno: paletes e marcador de CG
  let interiorSvg = '';
  if (cutaway) {
    // Parede traseira interna (-Y) e dianteira (-X) para dar profundidade de cutaway
    const backWall = isoPoly(project, [
      [xFront, y0, floorZ],
      [rearX, y0, floorZ],
      [rearX, y0, floorZ + boxH],
      [xFront, y0, floorZ + boxH]
    ], `fill="#E2E8F0" stroke="#94A3B8" stroke-width="0.9"`);
    const frontWall = isoPoly(project, [
      [xFront, y0, floorZ],
      [xFront, y0 + W, floorZ],
      [xFront, y0 + W, floorZ + boxH],
      [xFront, y0, floorZ + boxH]
    ], `fill="#DCE5F0" stroke="#94A3B8" stroke-width="0.9"`);

    // Desenha paletes ordenados do fundo (-X, -Y) para frente (+X, +Y)
    const sortedPallets = [...pallets].sort((a, b) => (a.col - b.col) || (a.row - b.row));
    const palletsSvg = sortedPallets.map((p) => {
      const px = xFront + 0.35 + p.col * 1.04;
      const py = y0 + 0.12 + p.row * 1.18;
      return isoPallet(project, px, py, floorZ, p);
    }).join('');

    // Marcador do Centro de Gravidade (CG) sobre o assoalho (Etapa 10)
    let cgSvg = '';
    if (typeof cgNorm === 'number') {
      const cgX = xFront + cgNorm * L;
      const [gx, gy] = project(cgX, yCenter, floorZ + 0.04);
      const balanced = cgNorm >= 0.38 && cgNorm <= 0.62;
      const cgColor = balanced ? PALETTE.ok : PALETTE.danger;
      // Faixa segura no assoalho (38% a 62%)
      const safeBand = isoPoly(project, [
        [xFront + 0.38 * L, y0 + 0.25, floorZ + 0.02],
        [xFront + 0.62 * L, y0 + 0.25, floorZ + 0.02],
        [xFront + 0.62 * L, y0 + W - 0.25, floorZ + 0.02],
        [xFront + 0.38 * L, y0 + W - 0.25, floorZ + 0.02]
      ], `fill="rgba(22,128,60,0.16)" stroke="${PALETTE.ok}" stroke-width="1" stroke-dasharray="4 3"`);

      cgSvg = `<g data-part="center_of_gravity">
        ${safeBand}
        <circle cx="${gx.toFixed(1)}" cy="${gy.toFixed(1)}" r="10" fill="${cgColor}" stroke="#FFFFFF" stroke-width="2"/>
        <text x="${gx.toFixed(1)}" y="${(gy + 3.5).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="800" fill="#FFFFFF">CG</text>
      </g>`;
    }

    // Contorno translúcido do teto/parede em cutaway
    const roofGhost = isoPoly(project, [
      [xFront, y0, floorZ + boxH],
      [rearX, y0, floorZ + boxH],
      [rearX, y0 + W, floorZ + boxH],
      [xFront, y0 + W, floorZ + boxH]
    ], `fill="rgba(248,250,252,0.18)" stroke="#94A3B8" stroke-width="1" stroke-dasharray="5 4"`);

    interiorSvg = `${backWall}${frontWall}${palletsSvg}${cgSvg}${roofGhost}`;
  } else {
    // Baú fechado completo
    const box = isoBox(project, xFront, y0, floorZ, L, W, boxH, {
      top: PALETTE.truckBodyTop,
      left: PALETTE.truckBodyLeft,
      right: PALETTE.truckBodyRight,
      stroke: '#64748B',
      strokeWidth: 1.0
    });
    // Nervuras verticais discretas na lateral do baú
    const ribs = [2, 4, 6, 8, 10, 12, 14].map((d) => {
      const a = project(xFront + d, y0 + W, floorZ + 0.05);
      const b = project(xFront + d, y0 + W, floorZ + boxH - 0.05);
      return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#CBD5E1" stroke-width="0.9"/>`;
    }).join('');
    interiorSvg = `${box}${ribs}`;
  }

  // Portas traseiras 3D (beta)
  const doorsSvg = showDoors3D
    ? renderTrailerDoors3D({
      rearX,
      yCenter,
      width: W,
      floorZ,
      height: boxH,
      openPct: doorsOpenPct,
      project
    })
    : '';

  // Tag de lacre numerado na porta traseira
  let sealSvg = '';
  if (sealLabel) {
    const [sx, sy] = project(rearX + 0.15, yCenter + 0.3, floorZ + 1.0);
    const sc = sealOk ? PALETTE.ok : PALETTE.warn;
    sealSvg = `<g data-part="numbered_seal">
      <rect x="${(sx + 6).toFixed(1)}" y="${(sy - 11).toFixed(1)}" width="88" height="22" rx="4" fill="#FFFFFF" stroke="${sc}" stroke-width="1.6"/>
      <text x="${(sx + 50).toFixed(1)}" y="${(sy + 3.5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${sc}" font-family="monospace">${sealLabel}</text>
    </g>`;
  }

  // Barras-medidor de peso por eixo montadas diretamente no chassi (Etapa 10 — sem gráfico externo)
  let axleBarsSvg = '';
  if (axleMetrics && axleMetrics.axles) {
    const positions = [
      { x: xFront - 0.6, dx: 0, dy: 20 },   // Tração
      { x: rearX - 4.4, dx: -36, dy: 28 },  // Eixo 1
      { x: rearX - 3.1, dx: 18, dy: 52 },   // Eixo 2
      { x: rearX - 1.8, dx: 64, dy: 28 }    // Eixo 3
    ];
    axleBarsSvg = axleMetrics.axles.map((ax, i) => {
      const cfg = positions[i];
      const [axX, axY] = project(cfg.x, y0 + W + 0.15, 0.35);
      const bx = axX + cfg.dx;
      const by = axY + cfg.dy;
      const pct = Math.min(1.25, ax.tons / ax.limit);
      const barW = 54;
      const fillW = Math.min(barW, barW * (pct / 1.25));
      const color = ax.over ? PALETTE.danger : (pct > 0.9 ? PALETTE.warn : PALETTE.ok);
      return `<g data-part="chassis_axle_gauge" data-axle="${ax.id}" data-over="${ax.over}">
        <line x1="${axX.toFixed(1)}" y1="${axY.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${(by - 2).toFixed(1)}" stroke="${color}" stroke-width="1.1" stroke-dasharray="2 2"/>
        <rect x="${(bx - 32).toFixed(1)}" y="${(by - 4).toFixed(1)}" width="64" height="27" rx="4" fill="rgba(255,255,255,0.94)" stroke="${color}" stroke-width="0.9"/>
        <rect x="${(bx - 27).toFixed(1)}" y="${(by).toFixed(1)}" width="${barW}" height="7" rx="3" fill="#E2E8F0" stroke="#64748B" stroke-width="0.6"/>
        <rect x="${(bx - 27).toFixed(1)}" y="${(by).toFixed(1)}" width="${fillW.toFixed(1)}" height="7" rx="3" fill="${color}"/>
        <text x="${bx.toFixed(1)}" y="${(by + 18).toFixed(1)}" text-anchor="middle" font-size="8.8" font-weight="700" fill="${color}" font-family="system-ui,sans-serif">${ax.label}: ${ax.tons.toFixed(1)}t/${ax.limit}t</text>
      </g>`;
    }).join('');
  }

  return {
    svg: `<g data-part="truck_assembly">
      ${shadow}
      ${landingGear}
      ${chassis}
      ${rearWheels}
      ${chocksSvg}
      ${tractorSvg}
      ${floorSvg}
      ${interiorSvg}
      ${doorsSvg}
      ${sealSvg}
      ${axleBarsSvg}
    </g>`,
    lights
  };
}

/**
 * Doca completa: plataforma elevada (z = 1.30 m), batentes, cortina de vedação,
 * trava de veículo (restraint), semáforo de doca (emissor WebGL), claviculário e rampa 3D.
 */
export function drawDockAssembly(project, opts = {}) {
  const {
    dockFaceX = 0.25,      // face frontal da doca (carreta encosta em rearX = 0)
    yCenter = 0,
    trafficLight = 'red',  // 'red' | 'green'
    restraintEngaged = false,
    keyInCabinet = false,
    rampDeployedPct = 0,
    rampHangingError = false,
    showSegregationZone = false,
    segregatedCount = 0
  } = opts;

  const platformZ = 1.3;
  const depth = 6.8;
  const halfW = 4.6;
  const yStart = yCenter - halfW;
  const lights = [];

  // Plataforma de concreto da doca (apoiada em z=0 até z=1.3)
  const platform = isoBox(project, dockFaceX, yStart, 0, depth, halfW * 2, platformZ, {
    top: PALETTE.concreteTop,
    left: PALETTE.concreteFront,
    right: PALETTE.concreteSide,
    stroke: '#94A3B8',
    strokeWidth: 1.0
  });

  // Batentes de borracha (bumpers) na face -X da doca
  const b1 = isoBox(project, dockFaceX - 0.25, yCenter - 1.25, 0.85, 0.25, 0.35, 0.52, {
    top: '#334155', left: '#1E293B', right: '#0F172A', stroke: '#0F172A', strokeWidth: 0.7
  });
  const b2 = isoBox(project, dockFaceX - 0.25, yCenter + 0.90, 0.85, 0.25, 0.35, 0.52, {
    top: '#334155', left: '#1E293B', right: '#0F172A', stroke: '#0F172A', strokeWidth: 0.7
  });

  // Trava de veículo (dock restraint) no piso sob o para-choque
  const restraintColor = restraintEngaged ? PALETTE.ok : '#64748B';
  const restraintH = restraintEngaged ? 0.62 : 0.16;
  const restraint = isoBox(project, dockFaceX - 0.75, yCenter - 0.35, 0, 0.68, 0.70, restraintH, {
    top: restraintColor, left: '#1E293B', right: '#334155', stroke: '#0F172A', strokeWidth: 0.9
  });

  // Cortina de vedação (pórtico da doca)
  const postL = isoBox(project, dockFaceX, yCenter - 1.55, platformZ, 0.36, 0.25, 3.1, {
    top: '#475569', left: '#334155', right: '#1E293B', stroke: '#0F172A', strokeWidth: 0.8
  });
  const postR = isoBox(project, dockFaceX, yCenter + 1.30, platformZ, 0.36, 0.25, 3.1, {
    top: '#475569', left: '#334155', right: '#1E293B', stroke: '#0F172A', strokeWidth: 0.8
  });
  const header = isoBox(project, dockFaceX, yCenter - 1.55, platformZ + 3.05, 0.36, 3.10, 0.32, {
    top: '#475569', left: '#334155', right: '#1E293B', stroke: '#0F172A', strokeWidth: 0.8
  });

  // Semáforo de doca (emissor WebGL!)
  const semBox = isoBox(project, dockFaceX - 0.05, yCenter + 1.72, platformZ + 1.95, 0.32, 0.32, 0.85, {
    top: '#334155', left: '#1E293B', right: '#0F172A', stroke: '#0F172A', strokeWidth: 0.8
  });
  const [redX, redY] = project(dockFaceX - 0.06, yCenter + 1.88, platformZ + 2.55);
  const [grnX, grnY] = project(dockFaceX - 0.06, yCenter + 1.88, platformZ + 2.20);
  const isGreen = trafficLight === 'green';
  const semLenses = `
    <circle cx="${redX.toFixed(1)}" cy="${redY.toFixed(1)}" r="5" fill="${!isGreen ? '#EF4444' : '#450A0A'}" stroke="#0F172A" stroke-width="0.9"/>
    <circle cx="${grnX.toFixed(1)}" cy="${grnY.toFixed(1)}" r="5" fill="${isGreen ? '#22C55E' : '#052E16'}" stroke="#0F172A" stroke-width="0.9"/>
  `;
  lights.push({
    kind: 'dock_traffic_light',
    x: isGreen ? grnX : redX,
    y: isGreen ? grnY : redY,
    radius: 36,
    rgb: isGreen ? [0.13, 0.85, 0.38] : [0.95, 0.22, 0.22],
    alpha: 0.95
  });

  // Claviculário na doca (onde a chave do caminhão fica guardada)
  const cabBox = isoBox(project, dockFaceX + 0.6, yCenter + 2.55, platformZ + 1.15, 0.22, 0.52, 0.65, {
    top: '#F8FAFC', left: '#CBD5E1', right: '#E2E8F0', stroke: '#334155', strokeWidth: 0.9
  });
  const [kx, ky] = project(dockFaceX + 0.62, yCenter + 2.82, platformZ + 1.48);
  const keyBadge = `
    <circle cx="${kx.toFixed(1)}" cy="${ky.toFixed(1)}" r="5.5" fill="${keyInCabinet ? '#16A34A' : '#DC2626'}" stroke="#FFFFFF" stroke-width="1.2"/>
    <text x="${(kx + 10).toFixed(1)}" y="${(ky + 3).toFixed(1)}" font-size="9.5" font-weight="700" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">Claviculário ${keyInCabinet ? '(Chave OK)' : '(Vazio)'}</text>
  `;

  // Área de segregação na doca (Etapa 8)
  let segSvg = '';
  if (showSegregationZone) {
    const segPoly = isoPoly(project, [
      [dockFaceX + 3.2, yCenter - 3.8, platformZ + 0.01],
      [dockFaceX + 6.0, yCenter - 3.8, platformZ + 0.01],
      [dockFaceX + 6.0, yCenter - 1.4, platformZ + 0.01],
      [dockFaceX + 3.2, yCenter - 1.4, platformZ + 0.01]
    ], `fill="rgba(254,243,199,0.85)" stroke="#D97706" stroke-width="1.4" stroke-dasharray="5 3"`);
    const [slx, sly] = project(dockFaceX + 4.6, yCenter - 4.1, platformZ + 0.02);
    let segPallets = '';
    for (let i = 0; i < segregatedCount; i++) {
      segPallets += isoPallet(project, dockFaceX + 3.5 + i * 1.25, yCenter - 3.4, platformZ, { damaged: true, heightM: 0.95 });
    }
    segSvg = `<g data-part="segregation_area">
      ${segPoly}
      <text x="${slx.toFixed(1)}" y="${sly.toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#B45309">ÁREA DE SEGREGAÇÃO</text>
      ${segPallets}
    </g>`;
  }

  // Rampa niveladora 3D (beta)
  const rampSvg = renderDockRamp3D({
    hingeX: dockFaceX + 2.1,
    yCenter,
    width: 2.1,
    length: 2.1,
    floorZ: platformZ,
    deployedPct: rampDeployedPct,
    hangingError: rampHangingError,
    project
  });

  return {
    svg: `<g data-part="dock_assembly">
      ${platform}
      ${b1}${b2}
      ${restraint}
      ${postL}
      ${segSvg}
      ${rampSvg}
      ${postR}${header}
      ${semBox}${semLenses}
      ${cabBox}${keyBadge}
    </g>`,
    lights
  };
}

/**
 * Definições SVG compartilhadas (hachura da zona de exclusão, setas, sombras)
 */
export function svgDefs() {
  return `<defs>
    <pattern id="exclusion-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="10" height="10" fill="rgba(220,38,38,0.08)"/>
      <line x1="0" y1="0" x2="0" y2="10" stroke="rgba(220,38,38,0.45)" stroke-width="2.5"/>
    </pattern>
    <marker id="arrow-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${PALETTE.accent}"/>
    </marker>
    <marker id="arrow-danger" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${PALETTE.danger}"/>
    </marker>
  </defs>`;
}
