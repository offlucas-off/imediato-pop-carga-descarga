/**
 * Fase A — Direção segura (Etapas 1, 2 e 3)
 * POP: Direção segura, carga e descarga de caminhões — Imediato Logística
 *
 * Regras:
 * - ZERO figuras humanas (apenas marcadores numerados ①②③ e equipamentos)
 * - SEM logotipos de clientes
 * - Todos os objetos apoiados em z = 0, viewBox 0..1200 x 0..680 sem recortes
 */

import {
  PALETTE,
  createIsoProjector,
  ptsStr,
  isoPoly,
  isoBox,
  isoWheel,
  isoMarker,
  drawTruckAssembly
} from '../core/iso.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function polarToCartesian(cx, cy, r, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
}

function describeArc(cx, cy, r, startDeg, endDeg) {
  const start = polarToCartesian(cx, cy, r, endDeg);
  const end = polarToCartesian(cx, cy, r, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start[0].toFixed(1)} ${start[1].toFixed(1)} A ${r} ${r} 0 ${largeArc} 0 ${end[0].toFixed(1)} ${end[1].toFixed(1)}`;
}

/**
 * Callout técnico ligando uma peça real no caminhão a uma etiqueta legível
 */
function renderCallout(targetPt, boxX, boxY, boxW, title, subtitle, status = 'pending') {
  const paletteMap = {
    ok: { fill: '#DCFCE7', stroke: PALETTE.ok, text: PALETTE.ok, dot: '#16A34A', badge: '✓' },
    error: { fill: '#FEE2E2', stroke: PALETTE.danger, text: PALETTE.danger, dot: '#DC2626', badge: '!' },
    pending: { fill: '#FFFFFF', stroke: '#94A3B8', text: PALETTE.inkMuted, dot: '#94A3B8', badge: '•' }
  };
  const c = paletteMap[status] || paletteMap.pending;
  const boxH = subtitle ? 36 : 24;
  const anchorX = targetPt[0] < boxX ? boxX : (targetPt[0] > boxX + boxW ? boxX + boxW : boxX + boxW * 0.5);
  const anchorY = targetPt[1] < boxY ? boxY : (targetPt[1] > boxY + boxH ? boxY + boxH : boxY + boxH * 0.5);

  return `<g data-part="checklist_callout" data-status="${status}">
    <line x1="${targetPt[0].toFixed(1)}" y1="${targetPt[1].toFixed(1)}" x2="${anchorX.toFixed(1)}" y2="${anchorY.toFixed(1)}" stroke="${c.stroke}" stroke-width="1.6" stroke-dasharray="${status === 'pending' ? '4 3' : 'none'}"/>
    <circle cx="${targetPt[0].toFixed(1)}" cy="${targetPt[1].toFixed(1)}" r="5" fill="${c.dot}" stroke="#FFFFFF" stroke-width="1.6"/>
    <rect x="${boxX.toFixed(1)}" y="${boxY.toFixed(1)}" width="${boxW}" height="${boxH}" rx="6" fill="${c.fill}" stroke="${c.stroke}" stroke-width="1.4"/>
    <circle cx="${(boxX + 13).toFixed(1)}" cy="${(boxY + 12.5).toFixed(1)}" r="7" fill="${c.dot}"/>
    <text x="${(boxX + 13).toFixed(1)}" y="${(boxY + 16).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="#FFFFFF" font-family="system-ui,sans-serif">${c.badge}</text>
    <text x="${(boxX + 25).toFixed(1)}" y="${(boxY + 15.5).toFixed(1)}" font-size="11" font-weight="700" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">${title}</text>
    ${subtitle ? `<text x="${(boxX + 25).toFixed(1)}" y="${(boxY + 29).toFixed(1)}" font-size="9.5" font-weight="600" fill="${c.text}" font-family="system-ui,sans-serif">${subtitle}</text>` : ''}
  </g>`;
}

/**
 * Veículo genérico neutro à frente (caminhão/van baú sem logos) apoiado em z = 0
 */
function drawLeadVehicle(project, rearX, yCenter) {
  const W = 2.25;
  const L = 5.4;
  const y0 = yCenter - W / 2;
  const xFront = rearX - L;

  const shadow = isoPoly(project, [
    [xFront - 0.1, y0 - 0.1, 0],
    [rearX + 0.1, y0 - 0.1, 0],
    [rearX + 0.1, y0 + W + 0.2, 0],
    [xFront - 0.1, y0 + W + 0.2, 0]
  ], `fill="rgba(15,23,42,0.12)"`);

  const chassis = isoBox(project, xFront + 0.2, y0 + 0.18, 0.42, L - 0.4, W - 0.36, 0.34, {
    top: '#475569', left: '#334155', right: '#1E293B', stroke: '#0F172A', strokeWidth: 0.7
  });

  const wFront = isoWheel(project, xFront + 1.05, y0 + W - 0.04, 0.40);
  const wRear = isoWheel(project, rearX - 1.15, y0 + W - 0.04, 0.40);

  // Cabine dianteira (face -X)
  const cab = isoBox(project, xFront, y0 + 0.08, 0.76, 1.55, W - 0.16, 1.65, {
    top: '#E2E8F0', left: '#CBD5E1', right: '#B0BEC5', stroke: '#475569', strokeWidth: 0.85
  });
  const windshield = isoPoly(project, [
    [xFront - 0.01, y0 + 0.22, 1.55],
    [xFront - 0.01, y0 + W - 0.22, 1.55],
    [xFront - 0.01, y0 + W - 0.22, 2.25],
    [xFront - 0.01, y0 + 0.22, 2.25]
  ], `fill="#334155" stroke="#1E293B" stroke-width="0.7"`);

  // Baú traseiro neutro (sem logos)
  const box = isoBox(project, xFront + 1.55, y0, 0.76, L - 1.55, W, 2.0, {
    top: '#F1F5F9', left: '#E2E8F0', right: '#CBD5E1', stroke: '#64748B', strokeWidth: 0.9
  });

  // Lanternas traseiras vermelhas na face +X (discreto indicador no canto)
  const [tlX, tlY] = project(rearX, y0 + W - 0.22, 0.95);
  const tailLight = `<circle cx="${tlX.toFixed(1)}" cy="${tlY.toFixed(1)}" r="3.2" fill="#EF4444" stroke="#7F1D1D" stroke-width="0.8"/>`;

  return `<g data-part="lead_vehicle_neutral">
    ${shadow}${chassis}${wFront}${wRear}${cab}${windshield}${box}${tailLight}
  </g>`;
}

/**
 * ETAPA 1 — Checklist pré-viagem no pátio
 */
function renderStep1(state) {
  const s = state.step1;
  const err = Boolean(state.errorMode);
  const { project } = createIsoProjector({ originX: 650, originY: 410, scale: 24 });

  const rearX = 9.0;
  const yCenter = 0.0;
  const W = 2.6;
  const y0 = yCenter - W / 2;
  const xFront = rearX - 15.0;
  const cabX = xFront - 4.0;

  // Pátio pavimentado em z = 0
  const yardSlab = isoPoly(project, [
    [-16, -9.5, 0],
    [16, -9.5, 0],
    [16, 8.5, 0],
    [-16, 8.5, 0]
  ], `fill="${PALETTE.asphalt}" stroke="${PALETTE.border}" stroke-width="1"`);

  // Baia de inspeção pintada no pátio (z = 0)
  const bayOutline = isoPoly(project, [
    [-11.4, -2.5, 0],
    [10.2, -2.5, 0],
    [10.2, 2.5, 0],
    [-11.4, 2.5, 0]
  ], `fill="rgba(255,255,255,0.28)" stroke="#F59E0B" stroke-width="2" stroke-dasharray="10 6"`);

  // Juntas de dilatação discretas no pátio
  const joints = [-10, -4, 2, 8].map((jx) => {
    const a = project(jx, -9.2, 0);
    const b = project(jx, 8.2, 0);
    return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="rgba(148,163,184,0.35)" stroke-width="1"/>`;
  }).join('');

  // Rótulo no piso do pátio
  const [bayLblX, bayLblY] = project(-12.2, 0.2, 0);
  const bayText = `<text x="${bayLblX.toFixed(1)}" y="${bayLblY.toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">BAIA DE CHECKLIST PRÉ-VIAGEM</text>`;

  // Carreta baú 15 m + cavalo mecânico estacionados no pátio (z = 0)
  const truck = drawTruckAssembly(project, {
    rearX,
    yCenter,
    showTractor: true,
    cutaway: false,
    doorsOpenPct: 0,
    showDoors3D: true,
    headlightsOn: Boolean(s.lights && !err),
    chocksPlaced: false,
    chocksOnBoardHighlight: Boolean(s.chocksOnBoard && !err),
    highlightParts: {
      tires: Boolean(s.tires && !err),
      brakes: Boolean(s.brakes && !err),
      lights: Boolean(s.lights && !err),
      tachograph: Boolean(s.tachograph && !err),
      extinguisher: Boolean(s.extinguisher && !err),
      chocks: Boolean(s.chocksOnBoard && !err)
    }
  });

  // Indicador de tacógrafo na cabine (ponto luminoso no painel)
  const [tachX, tachY] = project(cabX + 0.55, y0 + 0.75, 2.68);
  const tachBadge = `<circle cx="${tachX.toFixed(1)}" cy="${tachY.toFixed(1)}" r="5" fill="${s.tachograph ? '#16A34A' : '#94A3B8'}" stroke="#FFFFFF" stroke-width="1.4"/>`;

  // Sobreposições visuais de modo "Erro comum" (pneu murcho + ausência de calços a bordo)
  let errorOverlays = '';
  if (err) {
    // Pneu murcho no eixo traseiro central
    const [flatX, flatY] = project(rearX - 3.1, y0 + W - 0.05, 0.42);
    errorOverlays += `<g data-part="flat_tire_alert">
      <ellipse cx="${flatX.toFixed(1)}" cy="${(flatY + 5).toFixed(1)}" rx="15" ry="6.5" fill="#991B1B" stroke="#EF4444" stroke-width="2"/>
      <ellipse cx="${flatX.toFixed(1)}" cy="${(flatY + 2).toFixed(1)}" rx="13" ry="8.5" fill="#1E293B" stroke="#EF4444" stroke-width="2.2" stroke-dasharray="4 2"/>
      <circle cx="${flatX.toFixed(1)}" cy="${(flatY - 14).toFixed(1)}" r="9" fill="#DC2626" stroke="#FFFFFF" stroke-width="1.5"/>
      <text x="${flatX.toFixed(1)}" y="${(flatY - 10.5).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="#FFFFFF">!</text>
    </g>`;

    // Suporte de calços vazio em vermelho
    const [rackX, rackY] = project(xFront + 1.5, y0 + W - 0.1, 1.05);
    errorOverlays += `<g data-part="missing_chocks_alert">
      <rect x="${(rackX - 11).toFixed(1)}" y="${(rackY - 7).toFixed(1)}" width="22" height="14" rx="3" fill="rgba(254,226,226,0.92)" stroke="#DC2626" stroke-width="1.8" stroke-dasharray="3 2"/>
      <line x1="${(rackX - 7).toFixed(1)}" y1="${(rackY - 4).toFixed(1)}" x2="${(rackX + 7).toFixed(1)}" y2="${(rackY + 4).toFixed(1)}" stroke="#DC2626" stroke-width="1.8"/>
      <line x1="${(rackX + 7).toFixed(1)}" y1="${(rackY - 4).toFixed(1)}" x2="${(rackX - 7).toFixed(1)}" y2="${(rackY + 4).toFixed(1)}" stroke="#DC2626" stroke-width="1.8"/>
    </g>`;
  }

  // Pontos de referência nas peças reais do caminhão para os 6 callouts
  const ptTires = project(rearX - 3.1, y0 + W - 0.05, 0.52);
  const ptBrakes = project(rearX - 4.4, y0 + W - 0.05, 0.72);
  const ptLights = project(cabX + 0.06, y0 + W - 0.35, 1.28);
  const ptTach = [tachX, tachY];
  const ptExt = project(cabX + 2.75, y0 + W - 0.1, 1.45);
  const ptChocks = project(xFront + 1.5, y0 + W - 0.1, 1.05);

  const stTires = err ? 'error' : (s.tires ? 'ok' : 'pending');
  const stBrakes = s.brakes ? 'ok' : 'pending';
  const stLights = s.lights ? 'ok' : 'pending';
  const stTach = s.tachograph ? 'ok' : 'pending';
  const stExt = s.extinguisher ? 'ok' : 'pending';
  const stChocks = err ? 'error' : (s.chocksOnBoard ? 'ok' : 'pending');

  const callouts = [
    renderCallout(ptTach, 336, 206, 174, 'Tacógrafo', s.tachograph ? 'Aferido e disco OK' : 'Pendente de conferência', stTach),
    renderCallout(ptLights, 128, 526, 176, 'Faróis e luzes', s.lights ? 'Faróis, setas e freio OK' : 'Conferir iluminação', stLights),
    renderCallout(ptExt, 398, 594, 176, 'Extintor', s.extinguisher ? 'Carregado e lacrado' : 'Checar validade/lacre', stExt),
    renderCallout(ptChocks, 636, 566, 198, 'Calços a bordo', err ? 'AUSENTES NO SUPORTE!' : (s.chocksOnBoard ? '2 calços embarcados OK' : 'Conferir 2 calços'), stChocks),
    renderCallout(ptBrakes, 916, 488, 184, 'Freios', s.brakes ? 'Serviço e estacion. OK' : 'Testar pressão e ar', stBrakes),
    renderCallout(ptTires, 938, 392, 186, 'Pneus', err ? 'PNEU MURCHO DETECTADO' : (s.tires ? 'Calibragem e sulcos OK' : 'Inspecionar 3 eixos'), stTires)
  ].join('');

  // Marcadores numerados ① (inspeção externa) e ② (cabine/painel) — apoiados em z = 0
  const m1 = isoMarker(project, rearX - 1.4, y0 - 2.4, 0, '①', 'Inspeção externa');
  const m2 = isoMarker(project, cabX - 1.2, y0 - 2.3, 0, '②', 'Cabine / painel');

  // Painel de leitura "itens OK X/6" no canto superior esquerdo
  const itemsList = [
    ['Pneus', stTires],
    ['Freios', stBrakes],
    ['Luzes', stLights],
    ['Tacógrafo', stTach],
    ['Extintor', stExt],
    ['Calços a bordo', stChocks]
  ];
  const okCount = err
    ? [s.brakes, s.lights, s.tachograph, s.extinguisher].filter(Boolean).length
    : [s.tires, s.brakes, s.lights, s.tachograph, s.extinguisher, s.chocksOnBoard].filter(Boolean).length;
  const allOk = okCount === 6 && !err;
  const headBg = err ? '#FEE2E2' : (allOk ? '#DCFCE7' : '#EDF1F6');
  const headStroke = err ? PALETTE.danger : (allOk ? PALETTE.ok : PALETTE.border);
  const headColor = err ? PALETTE.danger : (allOk ? PALETTE.ok : PALETTE.ink);

  const hudRows = itemsList.map(([label, st], idx) => {
    const ry = 82 + idx * 21;
    const dotColor = st === 'ok' ? '#16A34A' : (st === 'error' ? '#DC2626' : '#CBD5E1');
    const txtColor = st === 'error' ? PALETTE.danger : (st === 'ok' ? PALETTE.ink : PALETTE.inkMuted);
    const stateLbl = st === 'ok' ? 'OK' : (st === 'error' ? 'FALHA' : '—');
    return `<g>
      <circle cx="42" cy="${ry}" r="4.5" fill="${dotColor}"/>
      <text x="54" y="${ry + 3.5}" font-size="11" font-weight="600" fill="${txtColor}" font-family="system-ui,sans-serif">${label}</text>
      <text x="272" y="${ry + 3.5}" text-anchor="end" font-size="10.5" font-weight="700" fill="${st === 'ok' ? PALETTE.ok : (st === 'error' ? PALETTE.danger : '#94A3B8')}" font-family="system-ui,sans-serif">${stateLbl}</text>
    </g>`;
  }).join('');

  const hudCard = `<g data-part="step1_readout_panel">
    <rect x="22" y="18" width="268" height="202" rx="10" fill="rgba(255,255,255,0.96)" stroke="${headStroke}" stroke-width="1.5"/>
    <rect x="22" y="18" width="268" height="44" rx="10" fill="${headBg}"/>
    <rect x="22" y="48" width="268" height="14" fill="${headBg}"/>
    <line x1="22" y1="62" x2="290" y2="62" stroke="${headStroke}" stroke-width="1"/>
    <text x="36" y="37" font-size="10.5" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">CHECKLIST PRÉ-VIAGEM</text>
    <text x="36" y="54" font-size="14" font-weight="800" fill="${headColor}" font-family="system-ui,sans-serif">itens OK ${okCount}/6</text>
    <rect x="206" y="29" width="70" height="22" rx="11" fill="${err ? PALETTE.danger : (allOk ? PALETTE.ok : PALETTE.accent)}"/>
    <text x="241" y="43.5" text-anchor="middle" font-size="10" font-weight="700" fill="#FFFFFF" font-family="system-ui,sans-serif">${err ? 'ALERTA' : (allOk ? 'LIBERADO' : 'EM INSPEÇÃO')}</text>
    ${hudRows}
  </g>`;

  const svg = `
    <defs>
      <clipPath id="phase-a-s1-clip"><rect x="0" y="0" width="1200" height="680"/></clipPath>
    </defs>
    <rect x="0" y="0" width="1200" height="680" fill="${PALETTE.bg}"/>
    <g clip-path="url(#phase-a-s1-clip)">
      ${yardSlab}
      ${joints}
      ${bayOutline}
      ${bayText}
    </g>
    ${m1}
    ${m2}
    ${truck.svg}
    ${tachBadge}
    ${errorOverlays}
    ${callouts}
    ${hudCard}
  `;

  return { svg, lights: truck.lights };
}

/**
 * ETAPA 2 — Direção na estrada (distância de seguimento + painel do cavalo mecânico)
 */
function renderStep2(state) {
  const s = state.step2;
  const err = Boolean(state.errorMode);
  const effSec = err ? Math.min(s.followingSec, 1.2) : s.followingSec;
  const effSpeed = err ? Math.max(s.speedKmh, 86) : s.speedKmh;
  const tooClose = effSec < 3.0 || err;
  const tooFast = effSpeed > 80;

  const { project } = createIsoProjector({ originX: 625, originY: 392, scale: 19 });

  // Geometria da rodovia (eixo X = direção da via, caminhão trafega no sentido -X)
  const grass = isoPoly(project, [
    [-34, -14, 0],
    [34, -14, 0],
    [34, 14, 0],
    [-34, 14, 0]
  ], `fill="#E8EFEA"`);

  // Acostamento direito (+Y) e esquerdo (-Y)
  const shoulderR = isoPoly(project, [
    [-34, 2.2, 0],
    [34, 2.2, 0],
    [34, 5.0, 0],
    [-34, 5.0, 0]
  ], `fill="${PALETTE.asphaltDark}" stroke="#94A3B8" stroke-width="0.9"`);

  const shoulderL = isoPoly(project, [
    [-34, -8.2, 0],
    [34, -8.2, 0],
    [34, -6.2, 0],
    [-34, -6.2, 0]
  ], `fill="${PALETTE.asphaltDark}" stroke="#94A3B8" stroke-width="0.9"`);

  // Pista principal (2 faixas de rolamento)
  const road = isoPoly(project, [
    [-34, -6.2, 0],
    [34, -6.2, 0],
    [34, 2.2, 0],
    [-34, 2.2, 0]
  ], `fill="${PALETTE.asphalt}" stroke="#94A3B8" stroke-width="1"`);

  // Linhas contínuas de bordo
  const edgeR1 = project(-32, 2.1, 0);
  const edgeR2 = project(32, 2.1, 0);
  const edgeL1 = project(-32, -6.1, 0);
  const edgeL2 = project(32, -6.1, 0);
  const edgeLines = `
    <line x1="${edgeR1[0].toFixed(1)}" y1="${edgeR1[1].toFixed(1)}" x2="${edgeR2[0].toFixed(1)}" y2="${edgeR2[1].toFixed(1)}" stroke="#FFFFFF" stroke-width="2.4"/>
    <line x1="${edgeL1[0].toFixed(1)}" y1="${edgeL1[1].toFixed(1)}" x2="${edgeL2[0].toFixed(1)}" y2="${edgeL2[1].toFixed(1)}" stroke="#F59E0B" stroke-width="2.2"/>
  `;

  // Faixas tracejadas entre pistas (y = -2.0)
  const dashes = [];
  for (let dx = -28; dx <= 28; dx += 4.5) {
    const a = project(dx, -2.0, 0);
    const b = project(dx + 2.2, -2.0, 0);
    dashes.push(`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#FFFFFF" stroke-width="2.4"/>`);
  }

  // Rótulo discreto no acostamento
  const [acX, acY] = project(12, 3.6, 0);
  const shoulderLbl = `<text x="${acX.toFixed(1)}" y="${acY.toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">ACOSTAMENTO</text>`;

  // Posição da nossa carreta e do veículo neutro à frente
  const rearX = 18.0;
  const yCenter = 0.0;
  const cabFrontX = rearX - 19.0; // -1.0

  // Mapeia followingSec (1.2..5.0) para distância visual proporcional (2.2 m .. 11.4 m)
  const gapM = 2.2 + ((clamp(effSec, 1.2, 5.0) - 1.2) / 3.8) * 9.2;
  const leadRearX = cabFrontX - gapM;

  // Feixes sutis dos faróis acesos no asfalto (z = 0.02)
  const beamPoly = isoPoly(project, [
    [cabFrontX, yCenter - 1.0, 0.02],
    [cabFrontX - Math.min(gapM - 0.3, 4.6), yCenter - 1.7, 0.02],
    [cabFrontX - Math.min(gapM - 0.3, 4.6), yCenter + 1.7, 0.02],
    [cabFrontX, yCenter + 1.0, 0.02]
  ], `fill="rgba(254,240,138,0.28)"`);

  // Zona de distância / frenagem no asfalto entre os veículos
  let distanceZoneSvg = '';
  if (tooClose) {
    // Zona de frenagem insuficiente em vermelho (estende-se além do veículo à frente!)
    const brakeNeedEnd = cabFrontX - Math.max(gapM + 2.6, 6.2);
    const dangerBand = isoPoly(project, [
      [brakeNeedEnd, yCenter - 1.35, 0.02],
      [cabFrontX, yCenter - 1.35, 0.02],
      [cabFrontX, yCenter + 1.35, 0.02],
      [brakeNeedEnd, yCenter + 1.35, 0.02]
    ], `fill="url(#exclusion-hatch)" stroke="${PALETTE.danger}" stroke-width="2" stroke-dasharray="6 3"`);

    const [zX, zY] = project(cabFrontX - gapM * 0.5, yCenter + 2.9, 0);
    distanceZoneSvg = `<g data-part="insufficient_braking_zone">
      ${dangerBand}
      <rect x="${(zX - 108).toFixed(1)}" y="${(zY - 13).toFixed(1)}" width="216" height="26" rx="6" fill="#FEE2E2" stroke="${PALETTE.danger}" stroke-width="1.6"/>
      <text x="${zX.toFixed(1)}" y="${(zY + 4).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="800" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">FRENAGEM INSUFICIENTE (${effSec.toFixed(1)} s)</text>
    </g>`;
  } else {
    const safeBand = isoPoly(project, [
      [leadRearX + 0.3, yCenter - 1.1, 0.02],
      [cabFrontX - 0.3, yCenter - 1.1, 0.02],
      [cabFrontX - 0.3, yCenter + 1.1, 0.02],
      [leadRearX + 0.3, yCenter + 1.1, 0.02]
    ], `fill="rgba(22,128,60,0.14)" stroke="${PALETTE.ok}" stroke-width="1.5" stroke-dasharray="5 4"`);

    const pA = project(leadRearX + 0.4, yCenter + 1.65, 0.02);
    const pB = project(cabFrontX - 0.4, yCenter + 1.65, 0.02);
    const midX = (pA[0] + pB[0]) * 0.5 + 32;
    const midY = (pA[1] + pB[1]) * 0.5 + 20;
    distanceZoneSvg = `<g data-part="safe_following_zone">
      ${safeBand}
      <line x1="${pA[0].toFixed(1)}" y1="${pA[1].toFixed(1)}" x2="${pB[0].toFixed(1)}" y2="${pB[1].toFixed(1)}" stroke="${PALETTE.accent}" stroke-width="1.8" marker-start="url(#arrow-accent)" marker-end="url(#arrow-accent)"/>
      <rect x="${(midX - 78).toFixed(1)}" y="${(midY - 11).toFixed(1)}" width="156" height="22" rx="5" fill="rgba(255,255,255,0.95)" stroke="${PALETTE.ok}" stroke-width="1.3"/>
      <text x="${midX.toFixed(1)}" y="${(midY + 3.5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${PALETTE.ok}" font-family="system-ui,sans-serif">Seguimento: ${effSec.toFixed(1)} s (OK)</text>
    </g>`;
  }

  // Veículo genérico neutro à frente (renderizado antes/depois conforme profundidade X: está em -X, mais próximo do observador)
  const leadSvg = drawLeadVehicle(project, leadRearX, yCenter);

  // Carreta baú 15 m com faróis acesos (emissor WebGL!)
  const truck = drawTruckAssembly(project, {
    rearX,
    yCenter,
    showTractor: true,
    cutaway: false,
    doorsOpenPct: 0,
    showDoors3D: true,
    headlightsOn: true
  });

  // Painel do cavalo mecânico no canto superior esquerdo
  const gaugeCx = 104;
  const gaugeCy = 122;
  const gaugeR = 54;
  // Velocímetro vai de -120° (0 km/h) até +120° (120 km/h)
  const needleDeg = -120 + (clamp(effSpeed, 0, 120) / 120) * 240;
  const needleTip = polarToCartesian(gaugeCx, gaugeCy, gaugeR - 10, needleDeg);
  const safeArc = describeArc(gaugeCx, gaugeCy, gaugeR, -120, 40);    // 0..80 km/h
  const dangerArc = describeArc(gaugeCx, gaugeCy, gaugeR, 40, 120);   // 80..120 km/h

  const speedColor = tooFast ? PALETTE.danger : PALETTE.ink;
  const distColor = tooClose ? PALETTE.danger : PALETTE.ok;
  const distBg = tooClose ? '#FEE2E2' : '#DCFCE7';

  const dashboardHud = `<g data-part="tractor_dashboard_hud">
    <rect x="20" y="18" width="352" height="184" rx="10" fill="rgba(255,255,255,0.96)" stroke="${tooClose || tooFast ? PALETTE.danger : PALETTE.border}" stroke-width="1.5"/>
    <rect x="20" y="18" width="352" height="30" rx="10" fill="#EDF1F6"/>
    <rect x="20" y="38" width="352" height="10" fill="#EDF1F6"/>
    <line x1="20" y1="48" x2="372" y2="48" stroke="${PALETTE.border}" stroke-width="1"/>
    <text x="34" y="37" font-size="11" font-weight="800" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">PAINEL DO CAVALO MECÂNICO</text>
    <text x="358" y="37" text-anchor="end" font-size="10" font-weight="700" fill="${PALETTE.accent}" font-family="system-ui,sans-serif">FARÓIS LIGADOS</text>

    <!-- Velocímetro -->
    <path d="${safeArc}" fill="none" stroke="#16A34A" stroke-width="8" stroke-linecap="round"/>
    <path d="${dangerArc}" fill="none" stroke="#EF4444" stroke-width="8" stroke-linecap="round"/>
    <line x1="${gaugeCx}" y1="${gaugeCy}" x2="${needleTip[0].toFixed(1)}" y2="${needleTip[1].toFixed(1)}" stroke="${speedColor}" stroke-width="2.8" stroke-linecap="round"/>
    <circle cx="${gaugeCx}" cy="${gaugeCy}" r="5" fill="${PALETTE.ink}"/>
    <text x="${gaugeCx}" y="${gaugeCy + 24}" text-anchor="middle" font-size="16" font-weight="800" fill="${speedColor}" font-family="system-ui,sans-serif">${effSpeed} km/h</text>
    <text x="${gaugeCx}" y="${gaugeCy + 38}" text-anchor="middle" font-size="9.5" font-weight="600" fill="${tooFast ? PALETTE.danger : PALETTE.inkMuted}" font-family="system-ui,sans-serif">${tooFast ? 'ACIMA DE 80 km/h' : 'Limite via: 80 km/h'}</text>
    <text x="${gaugeCx - 48}" y="${gaugeCy + 34}" font-size="8.5" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">0</text>
    <text x="${gaugeCx + 38}" y="${gaugeCy + 34}" font-size="8.5" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">120</text>

    <!-- Distância em segundos -->
    <rect x="184" y="60" width="174" height="72" rx="8" fill="${distBg}" stroke="${distColor}" stroke-width="1.3"/>
    <text x="196" y="77" font-size="9.5" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">DISTÂNCIA DE SEGUIMENTO</text>
    <text x="196" y="104" font-size="22" font-weight="800" fill="${distColor}" font-family="system-ui,sans-serif">${effSec.toFixed(1)} s</text>
    <text x="346" y="102" text-anchor="end" font-size="10.5" font-weight="800" fill="${distColor}" font-family="system-ui,sans-serif">${tooClose ? 'ALERTA!' : 'SEGURA'}</text>
    <text x="196" y="122" font-size="9.2" font-weight="600" fill="${distColor}" font-family="system-ui,sans-serif">Mín.: 3,0 s [CONFIRMAR: 3 s]</text>

    <!-- Freio de estacionamento solto -->
    <rect x="184" y="142" width="174" height="44" rx="8" fill="#F8FAFC" stroke="${PALETTE.border}" stroke-width="1.1"/>
    <circle cx="206" cy="164" r="12" fill="#E2E8F0" stroke="#64748B" stroke-width="1.4"/>
    <text x="206" y="168" text-anchor="middle" font-size="11" font-weight="800" fill="#475569" font-family="system-ui,sans-serif">P</text>
    <text x="226" y="161" font-size="10" font-weight="700" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">Freio de estacionamento</text>
    <text x="226" y="175" font-size="10" font-weight="700" fill="${PALETTE.ok}" font-family="system-ui,sans-serif">SOLTO · Em deslocamento</text>
  </g>`;

  const svg = `
    <defs>
      <clipPath id="phase-a-s2-clip"><rect x="0" y="0" width="1200" height="680"/></clipPath>
    </defs>
    <rect x="0" y="0" width="1200" height="680" fill="${PALETTE.bg}"/>
    <g clip-path="url(#phase-a-s2-clip)">
      ${grass}
      ${shoulderL}
      ${road}
      ${shoulderR}
      ${edgeLines}
      ${dashes.join('')}
      ${shoulderLbl}
      ${beamPoly}
      ${distanceZoneSvg}
    </g>
    ${truck.svg}
    ${leadSvg}
    ${dashboardHud}
  `;

  return { svg, lights: truck.lights };
}

/**
 * ETAPA 3 — Controle de jornada e pausa (rodovia + recuo de parada + disco do tacógrafo)
 */
function renderStep3(state) {
  const s = state.step3;
  const err = Boolean(state.errorMode);
  const effMinutes = err ? Math.max(s.drivenMinutes, 360) : s.drivenMinutes;
  const isParked = Boolean(s.pauseTaken && !err);
  const blownLimit = err || (effMinutes >= 330 && !isParked);

  const { project } = createIsoProjector({ originX: 645, originY: 390, scale: 20 });

  // Terreno / acostamento verde claro
  const ground = isoPoly(project, [
    [-30, -14, 0],
    [30, -14, 0],
    [30, 14, 0],
    [-30, 14, 0]
  ], `fill="#E8EFEA"`);

  // Rodovia principal (y = -6.4 .. 1.6)
  const highway = isoPoly(project, [
    [-30, -6.4, 0],
    [30, -6.4, 0],
    [30, 1.6, 0],
    [-30, 1.6, 0]
  ], `fill="${PALETTE.asphalt}" stroke="#94A3B8" stroke-width="1"`);

  // Recuo de parada / área de descanso (+Y: y = 1.6 .. 7.8)
  const restBay = isoPoly(project, [
    [-16, 1.6, 0],
    [17, 1.6, 0],
    [13, 7.8, 0],
    [-12, 7.8, 0]
  ], `fill="${PALETTE.concreteTop}" stroke="#94A3B8" stroke-width="1.2"`);

  // Vaga demarcada no recuo
  const restSlot = isoPoly(project, [
    [-9.2, 2.7, 0.01],
    [12.4, 2.7, 0.01],
    [12.4, 6.5, 0.01],
    [-9.2, 6.5, 0.01]
  ], `fill="${isParked ? 'rgba(220,252,231,0.55)' : 'rgba(255,255,255,0.4)'}" stroke="${isParked ? PALETTE.ok : PALETTE.accent}" stroke-width="2" stroke-dasharray="8 5"`);

  // Faixas tracejadas na rodovia
  const dashes = [];
  for (let dx = -24; dx <= 24; dx += 4.5) {
    const a = project(dx, -2.4, 0);
    const b = project(dx + 2.2, -2.4, 0);
    dashes.push(`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#FFFFFF" stroke-width="2.2"/>`);
  }
  const hwEdge1 = project(-28, 1.5, 0);
  const hwEdge2 = project(28, 1.5, 0);
  const hwEdge = `<line x1="${hwEdge1[0].toFixed(1)}" y1="${hwEdge1[1].toFixed(1)}" x2="${hwEdge2[0].toFixed(1)}" y2="${hwEdge2[1].toFixed(1)}" stroke="#FFFFFF" stroke-width="2" stroke-dasharray="10 6"/>`;

  // Placa vertical "P · ÁREA DE DESCANSO" apoiada em z = 0
  const postBase = project(13.2, 7.1, 0);
  const postTop = project(13.2, 7.1, 2.5);
  const signSvg = `<g data-part="rest_area_sign">
    <ellipse cx="${postBase[0].toFixed(1)}" cy="${postBase[1].toFixed(1)}" rx="5" ry="3" fill="rgba(15,23,42,0.2)"/>
    <line x1="${postBase[0].toFixed(1)}" y1="${postBase[1].toFixed(1)}" x2="${postTop[0].toFixed(1)}" y2="${postTop[1].toFixed(1)}" stroke="#475569" stroke-width="2.6"/>
    <rect x="${(postTop[0] - 44).toFixed(1)}" y="${(postTop[1] - 28).toFixed(1)}" width="88" height="32" rx="5" fill="${PALETTE.accent}" stroke="#FFFFFF" stroke-width="1.6"/>
    <text x="${postTop[0].toFixed(1)}" y="${(postTop[1] - 14).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF" font-family="system-ui,sans-serif">P · RECUO</text>
    <text x="${postTop[0].toFixed(1)}" y="${(postTop[1] - 2).toFixed(1)}" text-anchor="middle" font-size="8.5" font-weight="600" fill="#DCEBFA" font-family="system-ui,sans-serif">PAUSA 30 MIN</text>
  </g>`;

  // Rótulo no piso do recuo
  const [slotLblX, slotLblY] = project(1.5, 7.2, 0);
  const slotLbl = `<text x="${slotLblX.toFixed(1)}" y="${slotLblY.toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">ÁREA DE DESCANSO · RECUO DE PARADA</text>`;

  // Carreta: estacionada no recuo quando pauseTaken = true (e não errorMode), ou na pista
  const truckRearX = isParked ? 11.4 : 12.2;
  const truckY = isParked ? 4.6 : -0.6;
  const truck = drawTruckAssembly(project, {
    rearX: truckRearX,
    yCenter: truckY,
    showTractor: true,
    cutaway: false,
    doorsOpenPct: 0,
    showDoors3D: true,
    headlightsOn: !isParked
  });

  // Seta orientando entrada no recuo quando precisa de pausa e ainda está na rodovia
  let guideArrow = '';
  if (!isParked && blownLimit) {
    const a1 = project(0, 0.2, 0.03);
    const a2 = project(-3.5, 4.4, 0.03);
    guideArrow = `<g data-part="rest_entry_guide">
      <line x1="${a1[0].toFixed(1)}" y1="${a1[1].toFixed(1)}" x2="${a2[0].toFixed(1)}" y2="${a2[1].toFixed(1)}" stroke="${PALETTE.danger}" stroke-width="3" stroke-dasharray="6 4" marker-end="url(#arrow-danger)"/>
      <rect x="${(a2[0] - 88).toFixed(1)}" y="${(a2[1] + 10).toFixed(1)}" width="176" height="22" rx="5" fill="#FEE2E2" stroke="${PALETTE.danger}" stroke-width="1.3"/>
      <text x="${a2[0].toFixed(1)}" y="${(a2[1] + 24.5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">PARAR NO RECUO (30 MIN)</text>
    </g>`;
  }

  // Selo verde + freio de estacionamento puxado quando estacionada no recuo
  let parkedBadges = '';
  if (isParked) {
    const [cabTopX, cabTopY] = project(truckRearX - 17.5, truckY, 3.8);
    parkedBadges = `<g data-part="parked_rest_seal">
      <rect x="${(cabTopX - 110).toFixed(1)}" y="${(cabTopY - 64).toFixed(1)}" width="220" height="48" rx="8" fill="#DCFCE7" stroke="${PALETTE.ok}" stroke-width="1.8"/>
      <circle cx="${(cabTopX - 88).toFixed(1)}" cy="${(cabTopY - 40).toFixed(1)}" r="13" fill="${PALETTE.ok}"/>
      <text x="${(cabTopX - 88).toFixed(1)}" y="${(cabTopY - 36).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="800" fill="#FFFFFF" font-family="system-ui,sans-serif">P</text>
      <text x="${(cabTopX - 68).toFixed(1)}" y="${(cabTopY - 43).toFixed(1)}" font-size="11" font-weight="800" fill="${PALETTE.ok}" font-family="system-ui,sans-serif">PAUSA 30 MIN · SELO OK</text>
      <text x="${(cabTopX - 68).toFixed(1)}" y="${(cabTopY - 28).toFixed(1)}" font-size="9.5" font-weight="700" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">Freio de estacionamento PUXADO</text>
    </g>`;
  }

  // Marcador ② próximo à cabine no recuo (ou na pista)
  const m2 = isoMarker(project, truckRearX - 18.8, truckY + 2.4, 0, '②', isParked ? 'Estacionado (P)' : 'Cabine / tacógrafo');

  // Disco do tacógrafo / relógio de jornada (painel esquerdo)
  const discCx = 186;
  const discCy = 166;
  const discR = 88;
  const maxMin = 360; // escala 0..6h00 no disco
  const limitDeg = (330 / maxMin) * 330; // 330° total no disco -> 5h30 = 302.5°
  const drivenDeg = clamp((effMinutes / maxMin) * 330, 6, 330);

  const safeEndDeg = Math.min(drivenDeg, limitDeg);
  const safeArcPath = describeArc(discCx, discCy, discR - 14, 0, safeEndDeg);
  const overArcPath = drivenDeg > limitDeg ? describeArc(discCx, discCy, discR - 14, limitDeg, drivenDeg) : '';

  // Arco verde de pausa 30 min quando realizada
  const pauseArcPath = isParked ? describeArc(discCx, discCy, discR - 14, safeEndDeg, Math.min(358, safeEndDeg + 28)) : '';

  // Marcações radiais de horas (0h a 6h)
  const ticks = [0, 1, 2, 3, 4, 5, 6].map((hr) => {
    const deg = (hr / 6) * 330;
    const p1 = polarToCartesian(discCx, discCy, discR - 4, deg);
    const p2 = polarToCartesian(discCx, discCy, discR + 3, deg);
    const pl = polarToCartesian(discCx, discCy, discR + 14, deg);
    return `<line x1="${p1[0].toFixed(1)}" y1="${p1[1].toFixed(1)}" x2="${p2[0].toFixed(1)}" y2="${p2[1].toFixed(1)}" stroke="#64748B" stroke-width="1.3"/>
      <text x="${pl[0].toFixed(1)}" y="${(pl[1] + 3).toFixed(1)}" text-anchor="middle" font-size="9" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">${hr}h</text>`;
  }).join('');

  // Linha de limite 5h30
  const limIn = polarToCartesian(discCx, discCy, discR - 26, limitDeg);
  const limOut = polarToCartesian(discCx, discCy, discR + 5, limitDeg);

  const hrs = Math.floor(effMinutes / 60);
  const mins = String(effMinutes % 60).padStart(2, '0');
  const discBg = err ? '#FEE2E2' : (isParked ? '#F0FDF4' : '#FFFFFF');
  const discStroke = err ? PALETTE.danger : (isParked ? PALETTE.ok : '#64748B');
  const cardBorder = err ? PALETTE.danger : (isParked ? PALETTE.ok : PALETTE.border);

  const tachoHud = `<g data-part="tachograph_clock_hud" data-error="${err}">
    <rect x="20" y="18" width="332" height="352" rx="10" fill="rgba(255,255,255,0.96)" stroke="${cardBorder}" stroke-width="${err ? 2.2 : 1.5}"/>
    <rect x="20" y="18" width="332" height="34" rx="10" fill="${err ? '#FEE2E2' : (isParked ? '#DCFCE7' : '#EDF1F6')}"/>
    <rect x="20" y="40" width="332" height="12" fill="${err ? '#FEE2E2' : (isParked ? '#DCFCE7' : '#EDF1F6')}"/>
    <line x1="20" y1="52" x2="352" y2="52" stroke="${cardBorder}" stroke-width="1"/>
    <text x="34" y="39" font-size="11" font-weight="800" fill="${err ? PALETTE.danger : (isParked ? PALETTE.ok : PALETTE.ink)}" font-family="system-ui,sans-serif">DISCO DO TACÓGRAFO · JORNADA</text>

    <!-- Disco circular -->
    <circle cx="${discCx}" cy="${discCy}" r="${discR}" fill="${discBg}" stroke="${discStroke}" stroke-width="${err ? 3.5 : 2}"/>
    <circle cx="${discCx}" cy="${discCy}" r="${discR - 28}" fill="none" stroke="${err ? '#FCA5A5' : '#E2E8F0'}" stroke-width="1" stroke-dasharray="3 3"/>
    ${ticks}

    <!-- Arco de condução -->
    <path d="${safeArcPath}" fill="none" stroke="${err ? '#EF4444' : (isParked ? '#16A34A' : PALETTE.accent)}" stroke-width="12" stroke-linecap="butt"/>
    ${overArcPath ? `<path d="${overArcPath}" fill="none" stroke="#991B1B" stroke-width="14" stroke-linecap="butt"/>` : ''}
    ${pauseArcPath ? `<path d="${pauseArcPath}" fill="none" stroke="#22C55E" stroke-width="12" stroke-linecap="butt"/>` : ''}

    <!-- Marcador de limite 5h30 -->
    <line x1="${limIn[0].toFixed(1)}" y1="${limIn[1].toFixed(1)}" x2="${limOut[0].toFixed(1)}" y2="${limOut[1].toFixed(1)}" stroke="${PALETTE.danger}" stroke-width="2.2"/>

    <!-- Miolo do disco -->
    <circle cx="${discCx}" cy="${discCy}" r="42" fill="${err ? '#DC2626' : (isParked ? '#16803C' : '#F8FAFC')}" stroke="${discStroke}" stroke-width="1.5"/>
    <text x="${discCx}" y="${discCy - 4}" text-anchor="middle" font-size="18" font-weight="800" fill="${err || isParked ? '#FFFFFF' : PALETTE.ink}" font-family="system-ui,sans-serif">${hrs}h${mins}</text>
    <text x="${discCx}" y="${discCy + 13}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${err ? '#FEE2E2' : (isParked ? '#DCFCE7' : PALETTE.inkMuted)}" font-family="system-ui,sans-serif">${err ? 'ESTOURADO!' : (isParked ? 'PAUSA OK' : 'LIMITE 5h30')}</text>

    <!-- Leituras abaixo do disco -->
    <rect x="34" y="274" width="304" height="44" rx="7" fill="${err ? '#FEE2E2' : (isParked ? '#DCFCE7' : '#F8FAFC')}" stroke="${cardBorder}" stroke-width="1.1"/>
    <text x="46" y="293" font-size="10.5" font-weight="800" fill="${err ? PALETTE.danger : (isParked ? PALETTE.ok : PALETTE.ink)}" font-family="system-ui,sans-serif">${err ? 'ALERTA: Limite de 5h30 ultrapassado sem pausa!' : (isParked ? 'Carreta no recuo · Freio (P) PUXADO' : (blownLimit ? 'Limite de 5h30 atingido — pausa obrigatória' : 'Jornada dentro do limite contínuo'))}</text>
    <text x="46" y="309" font-size="9.5" font-weight="600" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">Limite: 5h30 contínua · Pausa: 30 min</text>

    <text x="186" y="340" text-anchor="middle" font-size="9" font-weight="600" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">[CONFIRMAR regra interna e Lei 13.103/2015]</text>
    <text x="186" y="356" text-anchor="middle" font-size="9.5" font-weight="700" fill="${isParked ? PALETTE.ok : PALETTE.inkMuted}" font-family="system-ui,sans-serif">${isParked ? '● Selo verde: pausa registrada no tacógrafo' : '● Aguardando registro de pausa de 30 min'}</text>
  </g>`;

  const svg = `
    <defs>
      <clipPath id="phase-a-s3-clip"><rect x="0" y="0" width="1200" height="680"/></clipPath>
    </defs>
    <rect x="0" y="0" width="1200" height="680" fill="${PALETTE.bg}"/>
    <g clip-path="url(#phase-a-s3-clip)">
      ${ground}
      ${highway}
      ${restBay}
      ${restSlot}
      ${dashes.join('')}
      ${hwEdge}
      ${slotLbl}
      ${guideArrow}
    </g>
    ${signSvg}
    ${truck.svg}
    ${m2}
    ${parkedBadges}
    ${tachoHud}
  `;

  return { svg, lights: truck.lights };
}

/**
 * Renderizador principal da Fase A (Etapas 1, 2 e 3)
 */
export function renderPhaseA(state) {
  switch (state.currentStep) {
    case 1:
      return renderStep1(state);
    case 2:
      return renderStep2(state);
    case 3:
      return renderStep3(state);
    default:
      return renderStep1(state);
  }
}
