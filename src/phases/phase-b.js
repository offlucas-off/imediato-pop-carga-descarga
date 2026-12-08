/**
 * Fase B — Chegada e docagem (Etapas 4, 5, 6 e 7)
 * Renderizador SVG isométrico + emissores de luz WebGL (faróis e semáforo de doca)
 * + peças 3D beta (portas do baú e rampa niveladora).
 *
 * Regras rígidas:
 * - ZERO figuras humanas (apenas marcadores numerados ①②③ e equipamentos).
 * - ZERO logos de clientes.
 * - Tudo apoiado em z = 0 (pátio) ou z = 1.3 (plataforma da doca), dentro de 0..1200 × 0..680.
 */

import {
  PALETTE,
  createIsoProjector,
  ptsStr,
  isoPoly,
  isoBox,
  isoMarker,
  isoExclusionZone,
  drawTruckAssembly,
  drawDockAssembly,
  drawPalletJack
} from '../core/iso.js';

/**
 * Seta pintada no asfalto (plano z = 0.01) apontando em -X (dir = -1) ou +X (dir = 1)
 */
function isoRoadArrow(project, cx, cy, dir = -1, color = PALETTE.accent, opacity = 0.85) {
  const s = dir; // -1 aponta para -X (entrada no pátio), +1 aponta para +X (contramão)
  const pts = [
    [cx + s * 1.45, cy, 0.01],
    [cx + s * 0.25, cy - 0.72, 0.01],
    [cx + s * 0.25, cy - 0.28, 0.01],
    [cx - s * 1.35, cy - 0.28, 0.01],
    [cx - s * 1.35, cy + 0.28, 0.01],
    [cx + s * 0.25, cy + 0.28, 0.01],
    [cx + s * 0.25, cy + 0.72, 0.01]
  ];
  return isoPoly(project, pts, `fill="${color}" opacity="${opacity}"`);
}

/**
 * Piso base isométrico do pátio (asfalto + calçadas/meio-fio)
 */
function renderYardGround(project, { xMin = -28, xMax = 12, yMin = -9, yMax = 9 } = {}) {
  const asphalt = isoPoly(project, [
    [xMin, yMin, 0],
    [xMax, yMin, 0],
    [xMax, yMax, 0],
    [xMin, yMax, 0]
  ], `fill="${PALETTE.asphalt}" stroke="${PALETTE.asphaltDark}" stroke-width="1"`);

  // Linhas sutis de juntas de dilatação no piso
  const joints = [];
  for (let gx = Math.ceil(xMin / 6) * 6; gx <= xMax; gx += 6) {
    const a = project(gx, yMin, 0);
    const b = project(gx, yMax, 0);
    joints.push(`<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="rgba(148,163,184,0.28)" stroke-width="0.8"/>`);
  }

  return `<g data-part="yard_ground">${asphalt}${joints.join('')}</g>`;
}

/**
 * Faixa de alerta vermelha no topo direito do palco SVG (quando em erro ou violação)
 */
function renderSvgAlertBadge(text, x = 590, y = 18, width = 590) {
  return `<g data-part="scene_alert">
    <rect x="${x}" y="${y}" width="${width}" height="34" rx="8" fill="#FEE2E2" stroke="${PALETTE.danger}" stroke-width="1.6"/>
    <circle cx="${x + 19}" cy="${y + 17}" r="8" fill="${PALETTE.danger}"/>
    <text x="${x + 19}" y="${y + 21}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#FFFFFF" font-family="system-ui,sans-serif">!</text>
    <text x="${x + 35}" y="${y + 21}" font-size="11.5" font-weight="700" fill="#991B1B" font-family="system-ui,sans-serif">${text}</text>
  </g>`;
}

/**
 * Etapa 4 — Circulação no pátio
 */
function renderStep4(state) {
  const s = state.step4;
  const err = Boolean(state.errorMode);
  const { project } = createIsoProjector({ originX: 665, originY: 365, scale: 20 });

  const effectiveSpeed = err ? Math.max(22, s.yardSpeedKmh) : s.yardSpeedKmh;
  const speedOver = effectiveSpeed > 10;
  const wrongLane = err || !s.correctLane;
  const crosswalkBlocked = !s.crosswalkClear;
  const hasViolation = speedOver || wrongLane || crosswalkBlocked;

  const bg = `<rect width="1200" height="680" fill="${PALETTE.bg}"/>`;
  const ground = renderYardGround(project, { xMin: -24, xMax: 12, yMin: -9.5, yMax: 8.5 });

  // Faixa de rolamento principal do pátio (y = -3.4 .. +3.4)
  const laneSurface = isoPoly(project, [
    [-24, -3.4, 0.005],
    [12, -3.4, 0.005],
    [12, 3.4, 0.005],
    [-24, 3.4, 0.005]
  ], `fill="#CFD7E2" stroke="#94A3B8" stroke-width="1"`);

  // Bordas amarelas da pista do pátio
  const lineTopA = project(-24, -3.25, 0.01);
  const lineTopB = project(12, -3.25, 0.01);
  const lineBotA = project(-24, 3.25, 0.01);
  const lineBotB = project(12, 3.25, 0.01);
  const laneBorders = `
    <line x1="${lineTopA[0].toFixed(1)}" y1="${lineTopA[1].toFixed(1)}" x2="${lineTopB[0].toFixed(1)}" y2="${lineTopB[1].toFixed(1)}" stroke="#EAB308" stroke-width="2.2"/>
    <line x1="${lineBotA[0].toFixed(1)}" y1="${lineBotA[1].toFixed(1)}" x2="${lineBotB[0].toFixed(1)}" y2="${lineBotB[1].toFixed(1)}" stroke="#EAB308" stroke-width="2.2"/>
  `;

  // Calçada da portaria (lado -Y, elevada 0.16 m)
  const sidewalk = isoBox(project, -23, -8.8, 0, 34, 4.8, 0.16, {
    top: PALETTE.concreteTop,
    left: PALETTE.concreteFront,
    right: PALETTE.concreteSide,
    stroke: '#94A3B8',
    strokeWidth: 0.9
  });

  // Guarita / Portaria simplificada (sem figuras humanas)
  const gatehouse = isoBox(project, -11.5, -8.2, 0.16, 4.2, 2.8, 2.7, {
    top: '#F8FAFC',
    left: '#DCE5F0',
    right: '#CBD5E1',
    stroke: '#64748B',
    strokeWidth: 0.9
  });
  const gateWin = isoPoly(project, [
    [-11.2, -5.39, 1.35],
    [-7.6, -5.39, 1.35],
    [-7.6, -5.39, 2.35],
    [-11.2, -5.39, 2.35]
  ], `fill="#475569" stroke="#1E293B" stroke-width="0.8"`);
  const [ghX, ghY] = project(-9.4, -6.8, 3.05);
  const gateLabel = `<text x="${ghX.toFixed(1)}" y="${ghY.toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">PORTARIA</text>`;

  // Setas azuis de sentido de circulação no asfalto (apontando para -X, direção da portaria/docas)
  const arrowColor = wrongLane ? PALETTE.danger : PALETTE.accent;
  const arrowsSvg = [
    isoRoadArrow(project, -20.5, 0, -1, PALETTE.accent, 0.85),
    isoRoadArrow(project, -8.0, 0, wrongLane ? 1 : -1, arrowColor, 0.9),
    isoRoadArrow(project, 8.8, 0, -1, PALETTE.accent, 0.85)
  ].join('');

  // Faixa de pedestres zebrada (x = -17.0 .. -14.2, y = -3.1 .. +3.1)
  const stripes = [];
  for (let sy = -2.8; sy <= 2.5; sy += 0.85) {
    stripes.push(isoPoly(project, [
      [-17.0, sy, 0.012],
      [-14.3, sy, 0.012],
      [-14.3, sy + 0.48, 0.012],
      [-17.0, sy + 0.48, 0.012]
    ], `fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.5"`));
  }
  const crosswalkAlert = crosswalkBlocked
    ? isoPoly(project, [
      [-17.2, -3.2, 0.015],
      [-14.1, -3.2, 0.015],
      [-14.1, 3.2, 0.015],
      [-17.2, 3.2, 0.015]
    ], `fill="rgba(220,38,38,0.16)" stroke="${PALETTE.danger}" stroke-width="2" stroke-dasharray="6 3"`)
    : '';
  const [cwX, cwY] = project(-15.65, 3.9, 0.02);
  const crosswalkTag = `<g data-part="crosswalk_label">
    <rect x="${(cwX - 58).toFixed(1)}" y="${(cwY - 9).toFixed(1)}" width="116" height="19" rx="4" fill="${crosswalkBlocked ? '#FEE2E2' : 'rgba(255,255,255,0.92)'}" stroke="${crosswalkBlocked ? PALETTE.danger : '#94A3B8'}" stroke-width="1"/>
    <text x="${cwX.toFixed(1)}" y="${(cwY + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${crosswalkBlocked ? PALETTE.danger : PALETTE.ink}" font-family="system-ui,sans-serif">${crosswalkBlocked ? 'FAIXA OCUPADA' : 'FAIXA DE PEDESTRES'}</text>
  </g>`;

  // Placa vertical de limite 10 km/h [CONFIRMAR: 10 km/h] apoiada em z = 0.16 (calçada)
  const postBase = project(-12.6, -4.4, 0.16);
  const postTop = project(-12.6, -4.4, 2.75);
  const signSvg = `<g data-part="speed_limit_sign">
    <line x1="${postBase[0].toFixed(1)}" y1="${postBase[1].toFixed(1)}" x2="${postTop[0].toFixed(1)}" y2="${postTop[1].toFixed(1)}" stroke="#475569" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="${postTop[0].toFixed(1)}" cy="${postTop[1].toFixed(1)}" r="19" fill="#FFFFFF" stroke="${PALETTE.danger}" stroke-width="4"/>
    <text x="${postTop[0].toFixed(1)}" y="${(postTop[1] + 2).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="800" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">10</text>
    <text x="${postTop[0].toFixed(1)}" y="${(postTop[1] + 11).toFixed(1)}" text-anchor="middle" font-size="6.8" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">km/h</text>
    <rect x="${(postTop[0] - 68).toFixed(1)}" y="${(postTop[1] - 42).toFixed(1)}" width="136" height="18" rx="4" fill="#FFFFFF" stroke="${speedOver ? PALETTE.danger : '#94A3B8'}" stroke-width="1.1"/>
    <text x="${postTop[0].toFixed(1)}" y="${(postTop[1] - 29.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${speedOver ? PALETTE.danger : PALETTE.ink}" font-family="system-ui,sans-serif">10 km/h [CONFIRMAR: 10 km/h]</text>
  </g>`;

  // Carreta se aproximando da faixa com faróis acesos (emissor WebGL)
  const truckRearX = wrongLane ? 5.2 : 6.8;
  const truckYCenter = wrongLane ? 1.55 : -0.15;
  const truck = drawTruckAssembly(project, {
    rearX: truckRearX,
    yCenter: truckYCenter,
    showTractor: true,
    cutaway: false,
    showDoors3D: false,
    headlightsOn: true
  });

  // Feixe de alerta vermelho à frente da carreta quando em excesso de velocidade / contramão
  let brakingWarnSvg = '';
  if (speedOver || wrongLane) {
    const frontX = truckRearX - 19.0;
    const warnZone = isoPoly(project, [
      [frontX - 4.2, truckYCenter - 1.35, 0.02],
      [frontX, truckYCenter - 1.35, 0.02],
      [frontX, truckYCenter + 1.35, 0.02],
      [frontX - 4.2, truckYCenter + 1.35, 0.02]
    ], `fill="rgba(220,38,38,0.22)" stroke="${PALETTE.danger}" stroke-width="1.8" stroke-dasharray="5 3"`);
    brakingWarnSvg = `<g data-part="speed_warning_zone">${warnZone}</g>`;
  }

  // Marcador ① na faixa/portaria (sem figura humana)
  const marker1 = isoMarker(project, -15.6, -4.5, 0.16, '①', 'Portaria / Faixa');

  // Mini-painel de telemetria do pátio (canto superior esquerdo)
  const speedColor = speedOver ? PALETTE.danger : PALETTE.ok;
  const laneColor = wrongLane ? PALETTE.danger : PALETTE.ok;
  const cwColor = crosswalkBlocked ? PALETTE.danger : PALETTE.ok;
  const hudCard = `<g data-part="yard_hud">
    <rect x="20" y="18" width="295" height="122" rx="10" fill="rgba(255,255,255,0.95)" stroke="${hasViolation ? PALETTE.danger : PALETTE.border}" stroke-width="${hasViolation ? 1.8 : 1.2}"/>
    <text x="34" y="39" font-size="11" font-weight="800" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">CIRCULAÇÃO NO PÁTIO</text>
    <text x="34" y="66" font-size="22" font-weight="800" fill="${speedColor}" font-family="system-ui,sans-serif">${effectiveSpeed} km/h</text>
    <text x="128" y="64" font-size="10.5" font-weight="600" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">Limite: 10 km/h [CONFIRMAR: 10 km/h]</text>
    <line x1="34" y1="78" x2="300" y2="78" stroke="#E2E8F0" stroke-width="1"/>
    <circle cx="42" cy="96" r="5" fill="${laneColor}"/>
    <text x="54" y="100" font-size="11" font-weight="700" fill="${laneColor}" font-family="system-ui,sans-serif">Sentido: ${wrongLane ? 'CONTRAMÃO (ALERTA)' : 'Mão correta (setas azuis)'}</text>
    <circle cx="42" cy="120" r="5" fill="${cwColor}"/>
    <text x="54" y="124" font-size="11" font-weight="700" fill="${cwColor}" font-family="system-ui,sans-serif">Faixa de pedestres: ${crosswalkBlocked ? 'OCUPADA — PARE' : 'Livre'}</text>
  </g>`;

  const alertBanner = (speedOver || wrongLane)
    ? renderSvgAlertBadge(
      wrongLane && speedOver
        ? `ALERTA: ${effectiveSpeed} km/h (acima de 10 km/h) e CONTRAMÃO no pátio`
        : speedOver
          ? `ALERTA: Velocidade de ${effectiveSpeed} km/h excede o limite de 10 km/h`
          : 'ALERTA: Carreta na CONTRAMÃO do sentido de circulação do pátio',
      560, 18, 620
    )
    : '';

  return {
    svg: `
      ${bg}
      ${ground}
      ${laneSurface}
      ${laneBorders}
      ${sidewalk}
      ${arrowsSvg}
      ${stripes.join('')}
      ${crosswalkAlert}
      ${crosswalkTag}
      ${brakingWarnSvg}
      ${gatehouse}${gateWin}${gateLabel}
      ${signSvg}
      ${truck.svg}
      ${marker1}
      ${hudCard}
      ${alertBanner}
    `,
    lights: [...truck.lights]
  };
}

/**
 * Etapa 5 — Manobra de ré até a doca
 */
function renderStep5(state) {
  const s = state.step5;
  const err = Boolean(state.errorMode);
  const { project } = createIsoProjector({ originX: 730, originY: 365, scale: 20 });

  const dist = err ? Math.max(1.2, s.distanceToBumperM) : Number(s.distanceToBumperM || 0);
  const aligned = !err && Boolean(s.reverseAligned);
  const rearX = -dist;
  const yCenter = aligned ? 0 : 1.15;

  const bg = `<rect width="1200" height="680" fill="${PALETTE.bg}"/>`;
  const ground = renderYardGround(project, { xMin: -28, xMax: 10, yMin: -8.5, yMax: 8.5 });

  // Guias amarelas pintadas no pátio para alinhamento da ré
  const g1a = project(-21, -1.55, 0.01);
  const g1b = project(0.25, -1.55, 0.01);
  const g2a = project(-21, 1.55, 0.01);
  const g2b = project(0.25, 1.55, 0.01);
  const gcA = project(-21, 0, 0.01);
  const gcB = project(0.25, 0, 0.01);
  const guideLines = `<g data-part="dock_guide_lines">
    <line x1="${g1a[0].toFixed(1)}" y1="${g1a[1].toFixed(1)}" x2="${g1b[0].toFixed(1)}" y2="${g1b[1].toFixed(1)}" stroke="#EAB308" stroke-width="3"/>
    <line x1="${g2a[0].toFixed(1)}" y1="${g2a[1].toFixed(1)}" x2="${g2b[0].toFixed(1)}" y2="${g2b[1].toFixed(1)}" stroke="#EAB308" stroke-width="3"/>
    <line x1="${gcA[0].toFixed(1)}" y1="${gcA[1].toFixed(1)}" x2="${gcB[0].toFixed(1)}" y2="${gcB[1].toFixed(1)}" stroke="#F59E0B" stroke-width="1.5" stroke-dasharray="8 6"/>
  </g>`;

  // Zona de exclusão hachurada atrás da carreta entre a traseira e o batente
  const exclStart = Math.min(rearX - 0.5, -2.5);
  const exclDx = 0.25 - exclStart;
  const exclZone = isoExclusionZone(project, exclStart, -2.15, 0.012, exclDx, 4.3, 'ZONA DE EXCLUSÃO');

  // Doca completa com semáforo VERMELHO (obrigatório durante manobra de ré)
  const dock = drawDockAssembly(project, {
    dockFaceX: 0.25,
    yCenter: 0,
    trafficLight: 'red',
    restraintEngaged: false,
    keyInCabinet: false,
    rampDeployedPct: 0,
    rampHangingError: false
  });

  // Carreta recuando conforme distanceToBumperM (deslocada em Y se desalinhada)
  const truck = drawTruckAssembly(project, {
    rearX,
    yCenter,
    showTractor: true,
    cutaway: false,
    showDoors3D: true,
    doorsOpenPct: 0,
    headlightsOn: true
  });

  // Cota de distância entre a traseira e o batente quando dist > 0.1
  let distCueSvg = '';
  if (dist > 0.05) {
    const pRear = project(rearX, yCenter + 1.55, 0.6);
    const pDock = project(0.0, 1.55, 0.6);
    const midX = (pRear[0] + pDock[0]) / 2;
    const midY = (pRear[1] + pDock[1]) / 2 + 18;
    distCueSvg = `<g data-part="distance_dimension">
      <line x1="${pRear[0].toFixed(1)}" y1="${pRear[1].toFixed(1)}" x2="${pDock[0].toFixed(1)}" y2="${pDock[1].toFixed(1)}" stroke="${aligned ? PALETTE.accent : PALETTE.danger}" stroke-width="2" marker-start="url(#${aligned ? 'arrow-accent' : 'arrow-danger'})" marker-end="url(#${aligned ? 'arrow-accent' : 'arrow-danger'})"/>
      <rect x="${(midX - 38).toFixed(1)}" y="${(midY - 10).toFixed(1)}" width="76" height="20" rx="4" fill="#FFFFFF" stroke="${aligned ? PALETTE.accent : PALETTE.danger}" stroke-width="1.2"/>
      <text x="${midX.toFixed(1)}" y="${(midY + 3.5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${aligned ? PALETTE.accent : PALETTE.danger}" font-family="system-ui,sans-serif">${dist.toFixed(1)} m</text>
    </g>`;
  }

  // Marcador ① em posição segura lateral fora da zona de exclusão
  const marker1 = isoMarker(project, -3.5, 4.3, 0, '①', 'Posição segura (fora da zona)');

  // Mini-painel de status da ré (topo esquerdo)
  const distOk = dist <= 0.05;
  const hudCard = `<g data-part="reverse_hud">
    <rect x="20" y="18" width="290" height="122" rx="10" fill="rgba(255,255,255,0.95)" stroke="${!aligned ? PALETTE.danger : PALETTE.border}" stroke-width="${!aligned ? 1.8 : 1.2}"/>
    <text x="34" y="39" font-size="11" font-weight="800" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">MANOBRA DE RÉ ATÉ A DOCA</text>
    <text x="34" y="66" font-size="20" font-weight="800" fill="${distOk && aligned ? PALETTE.ok : PALETTE.ink}" font-family="system-ui,sans-serif">${dist.toFixed(1)} m do batente</text>
    <line x1="34" y1="78" x2="296" y2="78" stroke="#E2E8F0" stroke-width="1"/>
    <circle cx="42" cy="96" r="5" fill="${aligned ? PALETTE.ok : PALETTE.danger}"/>
    <text x="54" y="100" font-size="11" font-weight="700" fill="${aligned ? PALETTE.ok : PALETTE.danger}" font-family="system-ui,sans-serif">Guias amarelas: ${aligned ? 'Alinhada' : 'DESALINHADA'}</text>
    <circle cx="42" cy="120" r="5" fill="${PALETTE.danger}"/>
    <text x="54" y="124" font-size="11" font-weight="700" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">Semáforo da doca: VERMELHO</text>
  </g>`;

  const alertBanner = !aligned
    ? renderSvgAlertBadge('ALERTA: Carreta desalinhada às guias — risco de fresta e impacto no batente', 530, 18, 650)
    : '';

  return {
    svg: `
      ${bg}
      ${ground}
      ${guideLines}
      ${exclZone}
      ${dock.svg}
      ${truck.svg}
      ${distCueSvg}
      ${marker1}
      ${hudCard}
      ${alertBanner}
    `,
    lights: [...dock.lights, ...truck.lights]
  };
}

/**
 * Etapa 6 — Imobilização e trava de doca
 */
function renderStep6(state) {
  const s = state.step6;
  const err = Boolean(state.errorMode);
  const { project } = createIsoProjector({ originX: 730, originY: 365, scale: 20 });

  const checks = [
    { key: 'parkingBrake', label: 'Freio de estacionamento', okText: 'PUXADO', failText: 'SOLTO', ok: !err && Boolean(s.parkingBrake) },
    { key: 'engineOff', label: 'Motor', okText: 'DESLIGADO', failText: 'LIGADO', ok: !err && Boolean(s.engineOff) },
    { key: 'keyInCabinet', label: 'Chave no claviculário', okText: 'GUARDADA', failText: 'NA CABINE', ok: !err && Boolean(s.keyInCabinet) },
    { key: 'chocksPlaced', label: '2 calços de roda', okText: 'POSICIONADOS', failText: 'SEM CALÇO', ok: !err && Boolean(s.chocksPlaced) },
    { key: 'dockRestraint', label: 'Trava de doca', okText: 'ENGATADA', failText: 'SOLTA', ok: !err && Boolean(s.dockRestraint) }
  ];
  const doneCount = checks.filter((c) => c.ok).length;
  const allLocked = !err && doneCount === 5;

  // Em erro comum: carreta SEM calço desliza para frente (rearX = -2.4) e rampa 3D fica em vão!
  const rearX = err ? -2.4 : 0.0;
  const trafficLight = allLocked ? 'green' : 'red';

  const bg = `<rect width="1200" height="680" fill="${PALETTE.bg}"/>`;
  const ground = renderYardGround(project, { xMin: -28, xMax: 10, yMin: -8.5, yMax: 8.5 });

  // Guias amarelas no piso
  const g1a = project(-21, -1.55, 0.01);
  const g1b = project(0.25, -1.55, 0.01);
  const g2a = project(-21, 1.55, 0.01);
  const g2b = project(0.25, 1.55, 0.01);
  const guideLines = `
    <line x1="${g1a[0].toFixed(1)}" y1="${g1a[1].toFixed(1)}" x2="${g1b[0].toFixed(1)}" y2="${g1b[1].toFixed(1)}" stroke="#EAB308" stroke-width="2.6"/>
    <line x1="${g2a[0].toFixed(1)}" y1="${g2a[1].toFixed(1)}" x2="${g2b[0].toFixed(1)}" y2="${g2b[1].toFixed(1)}" stroke="#EAB308" stroke-width="2.6"/>
  `;

  // Em erro: destaque do vão aberto entre traseira (-2.4) e doca (+0.25)
  let gapOverlay = '';
  if (err) {
    gapOverlay = isoExclusionZone(project, -2.4, -1.6, 0.015, 2.65, 3.2, 'VÃO 2,4 m — SEM APOIO');
  }

  const dock = drawDockAssembly(project, {
    dockFaceX: 0.25,
    yCenter: 0,
    trafficLight,
    restraintEngaged: !err && Boolean(s.dockRestraint),
    keyInCabinet: !err && Boolean(s.keyInCabinet),
    rampDeployedPct: err ? 100 : 0,
    rampHangingError: err
  });

  const truck = drawTruckAssembly(project, {
    rearX,
    yCenter: 0,
    showTractor: true,
    cutaway: false,
    showDoors3D: true,
    doorsOpenPct: 0,
    headlightsOn: err || !s.engineOff,
    chocksPlaced: !err && Boolean(s.chocksPlaced)
  });

  // Setas vermelhas de deslizamento no asfalto em errorMode (só equipamento, sem gente)
  let slideCueSvg = '';
  if (err) {
    const a1 = project(-1.5, 2.1, 0.35);
    const a2 = project(-5.2, 2.1, 0.35);
    const [tx, ty] = project(-3.5, 2.9, 0.2);
    slideCueSvg = `<g data-part="truck_slide_cue">
      <line x1="${a1[0].toFixed(1)}" y1="${a1[1].toFixed(1)}" x2="${a2[0].toFixed(1)}" y2="${a2[1].toFixed(1)}" stroke="${PALETTE.danger}" stroke-width="3.2" marker-end="url(#arrow-danger)"/>
      <rect x="${(tx - 82).toFixed(1)}" y="${(ty - 10).toFixed(1)}" width="164" height="20" rx="4" fill="#FEE2E2" stroke="${PALETTE.danger}" stroke-width="1.2"/>
      <text x="${tx.toFixed(1)}" y="${(ty + 3.5).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">DESLIZAMENTO SEM CALÇO</text>
    </g>`;
  }

  // Callouts discretos dos bloqueios físicos na cena (modo normal)
  let lockCallouts = '';
  if (!err) {
    const [cx, cy] = project(-3.6, 2.2, 0.15);
    const chockColor = s.chocksPlaced ? PALETTE.ok : PALETTE.warn;
    const [rx, ry] = project(-0.4, 2.0, 0.4);
    const restColor = s.dockRestraint ? PALETTE.ok : PALETTE.warn;
    lockCallouts = `<g data-part="lock_callouts">
      <rect x="${(cx - 56).toFixed(1)}" y="${(cy + 14).toFixed(1)}" width="112" height="19" rx="4" fill="#FFFFFF" stroke="${chockColor}" stroke-width="1.2"/>
      <text x="${cx.toFixed(1)}" y="${(cy + 27).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${chockColor}" font-family="system-ui,sans-serif">Calços: ${s.chocksPlaced ? 'OK (2x)' : 'Pendente'}</text>
      <rect x="${(rx + 6).toFixed(1)}" y="${(ry + 26).toFixed(1)}" width="114" height="19" rx="4" fill="#FFFFFF" stroke="${restColor}" stroke-width="1.2"/>
      <text x="${(rx + 63).toFixed(1)}" y="${(ry + 39).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${restColor}" font-family="system-ui,sans-serif">Trava: ${s.dockRestraint ? 'Engatada' : 'Solta'}</text>
    </g>`;
  }

  // Marcador ① na doca (próximo ao claviculário)
  const marker1 = isoMarker(project, 3.8, 4.1, 1.3, '①', 'Claviculário / Bloqueio');

  // Mini-painel de status da cabine + 5 bloqueios (canto superior esquerdo)
  const rowsSvg = checks.map((c, idx) => {
    const ry = 66 + idx * 24;
    const col = c.ok ? PALETTE.ok : PALETTE.danger;
    return `
      <circle cx="42" cy="${ry - 3}" r="5.5" fill="${col}"/>
      <text x="54" y="${ry + 1}" font-size="11" font-weight="600" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">${c.label}</text>
      <text x="322" y="${ry + 1}" text-anchor="end" font-size="10" font-weight="800" fill="${col}" font-family="system-ui,sans-serif">${c.ok ? c.okText : c.failText}</text>
    `;
  }).join('');

  const brakeOk = checks[0].ok;
  const keyOk = checks[2].ok;
  const cabinPanel = `<g data-part="cabin_status_panel">
    <rect x="20" y="18" width="318" height="218" rx="10" fill="rgba(255,255,255,0.96)" stroke="${allLocked ? PALETTE.ok : (err ? PALETTE.danger : PALETTE.border)}" stroke-width="${allLocked || err ? 1.8 : 1.2}"/>
    <text x="34" y="39" font-size="11" font-weight="800" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">PAINEL DA CABINE · BLOQUEIOS (${doneCount}/5)</text>
    <line x1="34" y1="48" x2="324" y2="48" stroke="#E2E8F0" stroke-width="1"/>
    ${rowsSvg}
    <line x1="34" y1="184" x2="324" y2="184" stroke="#E2E8F0" stroke-width="1"/>
    <rect x="34" y="194" width="136" height="28" rx="6" fill="${brakeOk ? '#DCFCE7' : '#FEE2E2'}" stroke="${brakeOk ? PALETTE.ok : PALETTE.danger}" stroke-width="1"/>
    <text x="102" y="212" text-anchor="middle" font-size="10.5" font-weight="800" fill="${brakeOk ? PALETTE.ok : PALETTE.danger}" font-family="system-ui,sans-serif">(P) Freio: ${brakeOk ? 'PUXADO' : 'SOLTO'}</text>
    <rect x="178" y="194" width="146" height="28" rx="6" fill="${keyOk ? '#DCFCE7' : '#FEF3C7'}" stroke="${keyOk ? PALETTE.ok : PALETTE.warn}" stroke-width="1"/>
    <text x="251" y="212" text-anchor="middle" font-size="10.5" font-weight="800" fill="${keyOk ? PALETTE.ok : PALETTE.warn}" font-family="system-ui,sans-serif">Chave: ${keyOk ? 'CLAVICULÁRIO' : 'NA CABINE'}</text>
  </g>`;

  // Pílula de status do semáforo no topo direito
  const semPill = err
    ? renderSvgAlertBadge('ERRO CRÍTICO: Carreta sem calço deslizou 2,4 m — rampa 3D em vão!', 560, 18, 620)
    : `<g data-part="traffic_light_status">
        <rect x="850" y="18" width="330" height="34" rx="8" fill="${allLocked ? '#DCFCE7' : '#FEE2E2'}" stroke="${allLocked ? PALETTE.ok : PALETTE.danger}" stroke-width="1.5"/>
        <circle cx="870" cy="35" r="7" fill="${allLocked ? '#22C55E' : '#EF4444'}"/>
        <text x="886" y="39" font-size="11.5" font-weight="800" fill="${allLocked ? PALETTE.ok : PALETTE.danger}" font-family="system-ui,sans-serif">${allLocked ? 'SEMÁFORO VERDE — DOCA LIBERADA (5/5)' : `SEMÁFORO VERMELHO — BLOQUEIOS ${doneCount}/5`}</text>
      </g>`;

  return {
    svg: `
      ${bg}
      ${ground}
      ${guideLines}
      ${gapOverlay}
      ${dock.svg}
      ${truck.svg}
      ${slideCueSvg}
      ${lockCallouts}
      ${marker1}
      ${cabinPanel}
      ${semPill}
    `,
    lights: [...dock.lights, ...truck.lights]
  };
}

/**
 * Etapa 7 — Conferência de lacre, abertura das portas (3D) e rampa niveladora (3D)
 */
function renderStep7(state) {
  const s = state.step7;
  const err = Boolean(state.errorMode);

  // Foco aproximado na traseira da carreta + doca para destacar as 2 peças 3D (beta)
  const { project } = createIsoProjector({ originX: 635, originY: 385, scale: 31 });

  const doorsOpenPct = err ? 35 : Number(s.doorsOpenPct || 0);
  const rampDeployedPct = err ? 80 : Number(s.rampDeployedPct || 0);
  const sealOk = !err && Boolean(s.sealChecked);
  const lipCollision = err || (rampDeployedPct > 15 && doorsOpenPct < 90);

  const bg = `<rect width="1200" height="680" fill="${PALETTE.bg}"/>`;
  const ground = renderYardGround(project, { xMin: -18, xMax: 10, yMin: -7, yMax: 7 });

  // Doca completa: semáforo VERDE (bloqueios já confirmados na Etapa 6), trava e chave OK, rampa 3D ativa
  const dock = drawDockAssembly(project, {
    dockFaceX: 0.25,
    yCenter: 0,
    trafficLight: 'green',
    restraintEngaged: true,
    keyInCabinet: true,
    rampDeployedPct,
    rampHangingError: lipCollision
  });

  // Alguns paletes no interior do baú (distantes da porta) para contextualizar o cutaway
  const previewPallets = [
    { col: 2, row: 0 }, { col: 2, row: 1 },
    { col: 4, row: 0 }, { col: 4, row: 1 },
    { col: 6, row: 0 }, { col: 6, row: 1 }
  ];

  // Carreta em foco aproximado (sem cavalo mecânico fora do quadro, cutaway para expor portas 3D + apoio da rampa)
  const truck = drawTruckAssembly(project, {
    rearX: 0,
    yCenter: 0,
    showTractor: false,
    cutaway: true,
    pallets: previewPallets,
    doorsOpenPct,
    showDoors3D: true,
    chocksPlaced: true,
    sealLabel: s.sealNumber || 'IM-847291',
    sealOk
  });

  // Paleteira manual estacionada na doca pronta para início da conferência/descarga
  const palletJack = drawPalletJack(project, 3.1, 2.05, 1.3);

  // Marcador ① na lateral da doca
  const marker1 = isoMarker(project, 3.8, 3.9, 1.3, '①', 'Conferência (Lacre / Rampa)');

  // Destaque de colisão do lábio com a porta semiaberta (35%) em errorMode ou sequência incorreta
  let collisionSvg = '';
  if (lipCollision) {
    const [ix, iy] = project(0.1, 0.35, 1.65);
    collisionSvg = `<g data-part="lip_collision_alert">
      <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="22" fill="rgba(220,38,38,0.22)" stroke="${PALETTE.danger}" stroke-width="2.4" stroke-dasharray="4 3"/>
      <circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="10" fill="${PALETTE.danger}" stroke="#FFFFFF" stroke-width="1.8"/>
      <text x="${ix.toFixed(1)}" y="${(iy + 4).toFixed(1)}" text-anchor="middle" font-size="13" font-weight="800" fill="#FFFFFF" font-family="system-ui,sans-serif">!</text>
      <rect x="${(ix - 115).toFixed(1)}" y="${(iy - 52).toFixed(1)}" width="230" height="22" rx="5" fill="#FEE2E2" stroke="${PALETTE.danger}" stroke-width="1.4"/>
      <text x="${ix.toFixed(1)}" y="${(iy - 37.5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="800" fill="#991B1B" font-family="system-ui,sans-serif">COLISÃO DO LÁBIO · PORTAS A ${doorsOpenPct}%</text>
    </g>`;
  }

  // Mini-painel de status da abertura (canto superior esquerdo)
  const sealColor = sealOk ? PALETTE.ok : PALETTE.warn;
  const doorsColor = doorsOpenPct >= 100 ? PALETTE.ok : (lipCollision ? PALETTE.danger : PALETTE.accent);
  const rampColor = rampDeployedPct >= 100 && !lipCollision ? PALETTE.ok : (lipCollision ? PALETTE.danger : PALETTE.accent);

  const hudCard = `<g data-part="opening_hud">
    <rect x="20" y="18" width="308" height="158" rx="10" fill="rgba(255,255,255,0.96)" stroke="${lipCollision ? PALETTE.danger : PALETTE.border}" stroke-width="${lipCollision ? 1.8 : 1.2}"/>
    <text x="34" y="39" font-size="11" font-weight="800" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">ABERTURA E RAMPA NIVELADORA (3D)</text>
    <line x1="34" y1="48" x2="314" y2="48" stroke="#E2E8F0" stroke-width="1"/>
    <circle cx="42" cy="68" r="5" fill="${sealColor}"/>
    <text x="54" y="72" font-size="11.5" font-weight="700" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">Lacre ${s.sealNumber || 'IM-847291'}</text>
    <text x="314" y="72" text-anchor="end" font-size="10.5" font-weight="800" fill="${sealColor}" font-family="system-ui,sans-serif">${sealOk ? 'CONFERIDO' : 'PENDENTE'}</text>

    <text x="34" y="98" font-size="10.5" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">Portas do baú (3D)</text>
    <text x="314" y="98" text-anchor="end" font-size="10.5" font-weight="800" fill="${doorsColor}" font-family="system-ui,sans-serif">${doorsOpenPct}%</text>
    <rect x="34" y="104" width="280" height="8" rx="4" fill="#E2E8F0"/>
    <rect x="34" y="104" width="${(2.8 * Math.min(100, Math.max(0, doorsOpenPct))).toFixed(1)}" height="8" rx="4" fill="${doorsColor}"/>

    <text x="34" y="132" font-size="10.5" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">Rampa niveladora (3D)</text>
    <text x="314" y="132" text-anchor="end" font-size="10.5" font-weight="800" fill="${rampColor}" font-family="system-ui,sans-serif">${rampDeployedPct}%</text>
    <rect x="34" y="138" width="280" height="8" rx="4" fill="#E2E8F0"/>
    <rect x="34" y="138" width="${(2.8 * Math.min(100, Math.max(0, rampDeployedPct))).toFixed(1)}" height="8" rx="4" fill="${rampColor}"/>

    <text x="34" y="166" font-size="10" font-weight="700" fill="${PALETTE.ok}" font-family="system-ui,sans-serif">● Semáforo VERDE · Calços e trava engatados</text>
  </g>`;

  const alertBanner = lipCollision
    ? renderSvgAlertBadge('ALERTA: Rampa acionada com portas semiabertas (35%) — colisão do lábio!', 540, 18, 640)
    : '';

  return {
    svg: `
      ${bg}
      ${ground}
      ${dock.svg}
      ${palletJack}
      ${truck.svg}
      ${collisionSvg}
      ${marker1}
      ${hudCard}
      ${alertBanner}
    `,
    lights: [...dock.lights, ...truck.lights]
  };
}

/**
 * Ponto de entrada da Fase B (Etapas 4, 5, 6 e 7)
 * @param {object} state Estado global do POP
 * @returns {{ svg: string, lights: Array }}
 */
export function renderPhaseB(state) {
  switch (state.currentStep) {
    case 4:
      return renderStep4(state);
    case 5:
      return renderStep5(state);
    case 6:
      return renderStep6(state);
    case 7:
      return renderStep7(state);
    default:
      return renderStep4(state);
  }
}
