/**
 * Fase C — Descarga (Etapas 8 e 9)
 * Etapa 8: Inspeção de amarração e avarias (baú cutaway, paletes avariados piscando, área de segregação)
 * Etapa 9: Retirada com empilhadeira (garfos ajustáveis, giroflex WebGL, zona de exclusão, telemetria)
 *
 * Regras rígidas:
 * - ZERO figuras humanas (apenas marcadores numerados ①②③ e equipamentos)
 * - Sem logotipos de clientes
 * - Retorna { svg, lights } para viewBox="0 0 1200 680"
 */

import {
  PALETTE,
  createIsoProjector,
  isoPoly,
  isoBox,
  isoPallet,
  isoMarker,
  isoExclusionZone,
  drawTruckAssembly,
  drawDockAssembly,
  drawForklift,
  drawPalletJack
} from '../core/iso.js';

const DOCK_FACE_X = 0.25;
const Y_CENTER = 0;
const PLATFORM_Z = 1.3;

function createPhaseCProjector() {
  return createIsoProjector({ originX: 720, originY: 360, scale: 24.5 }).project;
}

/**
 * Fundo do pátio (asfalto), guias de docagem e borda do fosso
 */
function drawYardBackdrop(project) {
  const yard = isoPoly(project, [
    [-22.0, -7.0, 0],
    [1.0, -7.0, 0],
    [1.0, 7.5, 0],
    [-22.0, 7.5, 0]
  ], `fill="${PALETTE.asphalt}" stroke="${PALETTE.asphaltDark}" stroke-width="1"`);

  // Faixas-guia de alinhamento da carreta no pátio
  const guideL = isoPoly(project, [
    [-19.5, -1.55, 0.01],
    [0.2, -1.55, 0.01],
    [0.2, -1.42, 0.01],
    [-19.5, -1.42, 0.01]
  ], `fill="#F59E0B" opacity="0.65"`);

  const guideR = isoPoly(project, [
    [-19.5, 1.42, 0.01],
    [0.2, 1.42, 0.01],
    [0.2, 1.55, 0.01],
    [-19.5, 1.55, 0.01]
  ], `fill="#F59E0B" opacity="0.65"`);

  // Borda de segurança amarela na quina da plataforma da doca
  const dockEdge = isoPoly(project, [
    [DOCK_FACE_X, -4.6, PLATFORM_Z + 0.01],
    [DOCK_FACE_X + 0.22, -4.6, PLATFORM_Z + 0.01],
    [DOCK_FACE_X + 0.22, 4.6, PLATFORM_Z + 0.01],
    [DOCK_FACE_X, 4.6, PLATFORM_Z + 0.01]
  ], `fill="#F59E0B" opacity="0.55"`);

  return `<g data-part="yard_backdrop">
    <rect x="0" y="0" width="1200" height="680" fill="${PALETTE.bg}"/>
    ${yard}
    ${guideL}
    ${guideR}
    ${dockEdge}
  </g>`;
}

/**
 * Painel de status compacto no topo-esquerdo (Etapa 8)
 */
function drawStep8Hud(step8, errorMode) {
  const damagedCount = (step8.damagedPalletIds || [4, 11]).length;
  const lashOk = step8.lashingInspected;
  const segOk = step8.damagedSegregated && !errorMode;

  return `<g data-part="step8_hud">
    <rect x="20" y="18" width="328" height="108" rx="10" fill="rgba(255,255,255,0.95)" stroke="${errorMode ? PALETTE.danger : PALETTE.border}" stroke-width="${errorMode ? 1.8 : 1.1}"/>
    <text x="34" y="40" font-size="11" font-weight="800" letter-spacing="0.06em" fill="${PALETTE.accent}" font-family="system-ui,sans-serif">INSPEÇÃO DE CARGA · ETAPA 8</text>
    <text x="34" y="61" font-size="11.5" font-weight="600" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">
      Carga no baú: <tspan font-weight="800">28 paletes PBR</tspan> (2×10 visíveis)
    </text>
    <text x="34" y="81" font-size="11.5" font-weight="600" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">
      Amarração interna: <tspan font-weight="800" fill="${lashOk ? PALETTE.ok : PALETTE.warn}">${lashOk ? 'Inspecionada (OK)' : 'Pendente'}</tspan>
    </text>
    <text x="34" y="101" font-size="11.5" font-weight="600" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">
      Avarias (${damagedCount}): <tspan font-weight="800" fill="${segOk ? PALETTE.ok : PALETTE.danger}">${errorMode ? 'EM ROTA PARA ÁREA BOA!' : (segOk ? 'Segregadas na doca' : 'Piscando no baú')}</tspan>
    </text>
  </g>`;
}

/**
 * Painel de telemetria compacto no topo-esquerdo (Etapa 9)
 */
function drawStep9Telemetry(step9, effectiveForkHeightCm, errorMode) {
  const removed = step9.palletsRemoved;
  const pct = Math.max(0, Math.min(1, removed / 28));
  const forkHigh = effectiveForkHeightCm > 15;
  const overload = step9.forkLoadKg > 2000;
  const exclOk = step9.exclusionClear;
  const hasAlert = errorMode || forkHigh || overload || !exclOk;

  const loadStr = Number(step9.forkLoadKg).toLocaleString('pt-BR');

  return `<g data-part="step9_telemetry">
    <rect x="20" y="18" width="356" height="142" rx="10" fill="rgba(255,255,255,0.96)" stroke="${hasAlert ? PALETTE.danger : PALETTE.border}" stroke-width="${hasAlert ? 1.8 : 1.1}"/>
    <text x="34" y="40" font-size="11" font-weight="800" letter-spacing="0.06em" fill="${PALETTE.accent}" font-family="system-ui,sans-serif">TELEMETRIA DA EMPILHADEIRA · ETAPA 9</text>

    <text x="34" y="62" font-size="11.5" font-weight="600" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">
      Paletes retirados: <tspan font-weight="800" fill="${removed >= 28 ? PALETTE.ok : PALETTE.accent}">${removed}/28</tspan>
    </text>
    <rect x="210" y="52" width="148" height="10" rx="5" fill="#E2E8F0"/>
    <rect x="210" y="52" width="${(148 * pct).toFixed(1)}" height="10" rx="5" fill="${removed >= 28 ? PALETTE.ok : PALETTE.accent}"/>

    <text x="34" y="86" font-size="11.5" font-weight="600" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">
      Altura dos garfos: <tspan font-weight="800" fill="${forkHigh ? PALETTE.danger : PALETTE.ok}">${effectiveForkHeightCm} cm</tspan>
      <tspan font-size="10" fill="${PALETTE.inkMuted}"> / 15 cm [CONFIRMAR: até 15 cm]</tspan>
    </text>

    <text x="34" y="110" font-size="11.5" font-weight="600" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">
      Carga no garfo: <tspan font-weight="800" fill="${overload ? PALETTE.danger : PALETTE.ok}">${loadStr} kg</tspan>
      <tspan font-size="10.5" fill="${PALETTE.inkMuted}"> / 2.000 kg nominal</tspan>
    </text>

    <text x="34" y="134" font-size="11.5" font-weight="600" fill="${PALETTE.ink}" font-family="system-ui,sans-serif">
      Zona de exclusão: <tspan font-weight="800" fill="${exclOk ? PALETTE.ok : PALETTE.danger}">${exclOk ? 'Livre (operação segura)' : 'INVADIDA — INTERROMPER!'}</tspan>
    </text>
  </g>`;
}

/**
 * Etapa 8 — Inspeção de amarração e avarias
 */
function renderStep8(state, project) {
  const s = state.step8;
  const errorMode = Boolean(state.errorMode);
  const damagedIds = Array.isArray(s.damagedPalletIds) ? s.damagedPalletIds : [4, 11];
  const segregated = Boolean(s.damagedSegregated) && !errorMode;

  // 2 fileiras × 10 colunas visíveis representando os 28 paletes PBR
  const pallets = [];
  for (let col = 0; col < 10; col++) {
    for (let row = 0; row < 2; row++) {
      const idx = col * 2 + row;
      const isDamaged = damagedIds.includes(idx);

      // Quando segregados, os paletes avariados saem do baú e vão para a Área de Segregação
      if (segregated && isDamaged) continue;

      // No modo erro, o primeiro palete avariado já está sendo puxado para a área boa
      if (errorMode && idx === damagedIds[0]) continue;

      pallets.push({
        col,
        row,
        damaged: isDamaged,
        strapped: col % 3 === 1,
        cornerProtectors: col % 3 === 1
      });
    }
  }

  const truck = drawTruckAssembly(project, {
    rearX: 0,
    yCenter: Y_CENTER,
    showTractor: true,
    cutaway: true,
    doorsOpenPct: 100,
    showDoors3D: true,
    headlightsOn: false,
    chocksPlaced: true,
    pallets
  });

  const dock = drawDockAssembly(project, {
    dockFaceX: DOCK_FACE_X,
    yCenter: Y_CENTER,
    trafficLight: 'green',
    restraintEngaged: true,
    keyInCabinet: true,
    rampDeployedPct: 100,
    showSegregationZone: true,
    segregatedCount: segregated ? damagedIds.length : 0
  });

  // Área boa (estoque) demarcada na doca para contraste com a Área de Segregação
  const goodAreaPoly = isoPoly(project, [
    [DOCK_FACE_X + 3.4, 1.55, PLATFORM_Z + 0.01],
    [DOCK_FACE_X + 6.1, 1.55, PLATFORM_Z + 0.01],
    [DOCK_FACE_X + 6.1, 3.85, PLATFORM_Z + 0.01],
    [DOCK_FACE_X + 3.4, 3.85, PLATFORM_Z + 0.01]
  ], `fill="${errorMode ? 'rgba(254,226,226,0.72)' : 'rgba(220,252,231,0.72)'}" stroke="${errorMode ? PALETTE.danger : PALETTE.ok}" stroke-width="1.3" stroke-dasharray="5 3"`);
  const [gax, gay] = project(DOCK_FACE_X + 4.75, 4.15, PLATFORM_Z + 0.02);
  const goodAreaSvg = `<g data-part="good_stock_area">
    ${goodAreaPoly}
    <text x="${gax.toFixed(1)}" y="${gay.toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="700" fill="${errorMode ? PALETTE.danger : PALETTE.ok}" font-family="system-ui,sans-serif">ÁREA BOA (ESTOQUE)</text>
  </g>`;

  // Zona de exclusão na lateral do fosso
  const pitExclusion = isoExclusionZone(
    project,
    -3.35,
    1.58,
    0.01,
    3.45,
    2.25,
    'ZONA DE EXCLUSÃO · FOSSO'
  );

  // Paleteira manual na doca (+ simulação de erro: levando palete avariado para área boa)
  let palletJackSvg = '';
  let errorOverlaySvg = '';

  if (errorMode) {
    // Paleteira puxando palete avariado da rampa direto para a área boa
    palletJackSvg = drawPalletJack(project, DOCK_FACE_X + 2.35, 1.85, PLATFORM_Z);
    const badPalletOnRoute = isoPallet(project, DOCK_FACE_X + 2.38, 1.62, PLATFORM_Z + 0.10, {
      damaged: true,
      heightM: 1.0
    });

    // Caixas caindo do palete avariado sobre a rampa/doca
    const fallenBox1 = isoBox(project, DOCK_FACE_X + 1.55, 0.95, PLATFORM_Z, 0.52, 0.44, 0.36, {
      top: '#FCA5A5', left: '#EF4444', right: '#B91C1C', stroke: '#7F1D1D', strokeWidth: 0.9
    });
    const fallenBox2 = isoBox(project, DOCK_FACE_X + 1.95, 1.28, PLATFORM_Z, 0.44, 0.38, 0.30, {
      top: '#FDBA74', left: '#EA580C', right: '#C2410C', stroke: '#7C2D12', strokeWidth: 0.9
    });

    // Seta vermelha indicando rota proibida até a área boa
    const [r1x, r1y] = project(DOCK_FACE_X + 1.1, 0.4, PLATFORM_Z + 0.5);
    const [r2x, r2y] = project(DOCK_FACE_X + 4.3, 2.5, PLATFORM_Z + 0.5);

    // Alerta de queda de caixas
    const [ax, ay] = project(DOCK_FACE_X + 2.8, 1.9, PLATFORM_Z + 2.45);
    errorOverlaySvg = `<g data-part="step8_error_overlay">
      <line x1="${r1x.toFixed(1)}" y1="${r1y.toFixed(1)}" x2="${r2x.toFixed(1)}" y2="${r2y.toFixed(1)}" stroke="${PALETTE.danger}" stroke-width="2.6" stroke-dasharray="6 4" marker-end="url(#arrow-danger)"/>
      ${fallenBox1}
      ${fallenBox2}
      ${badPalletOnRoute}
      <g class="damage-blink">
        <rect x="${(ax - 134).toFixed(1)}" y="${(ay - 28).toFixed(1)}" width="268" height="44" rx="8" fill="#FEF2F2" stroke="${PALETTE.danger}" stroke-width="2"/>
        <text x="${ax.toFixed(1)}" y="${(ay - 10).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">ALERTA: QUEDA DE CAIXAS NA DOCA</text>
        <text x="${ax.toFixed(1)}" y="${(ay + 7).toFixed(1)}" text-anchor="middle" font-size="9.8" font-weight="600" fill="#7F1D1D" font-family="system-ui,sans-serif">Palete avariado levado para área boa sem segregar</text>
      </g>
    </g>`;
  } else {
    palletJackSvg = drawPalletJack(project, DOCK_FACE_X + 4.25, 2.25, PLATFORM_Z);
    // Quando segregados, desenha seta sutil da rampa para a Área de Segregação
    if (segregated) {
      const [s1x, s1y] = project(DOCK_FACE_X + 1.4, -0.5, PLATFORM_Z + 0.4);
      const [s2x, s2y] = project(DOCK_FACE_X + 3.6, -2.5, PLATFORM_Z + 0.4);
      errorOverlaySvg = `<line x1="${s1x.toFixed(1)}" y1="${s1y.toFixed(1)}" x2="${s2x.toFixed(1)}" y2="${s2y.toFixed(1)}" stroke="${PALETTE.accent}" stroke-width="2" stroke-dasharray="5 3" marker-end="url(#arrow-accent)"/>`;
    }
  }

  // Marcadores numerados (ZERO figuras humanas)
  const marker1 = isoMarker(project, DOCK_FACE_X + 1.35, -2.45, PLATFORM_Z, '①', 'Conferente (doca)');
  const marker2 = isoMarker(project, DOCK_FACE_X + 4.75, -2.55, PLATFORM_Z, '②', 'Área de segregação');

  const hud = drawStep8Hud(s, errorMode);

  return {
    svg: `
      ${drawYardBackdrop(project)}
      ${pitExclusion}
      ${truck.svg}
      ${dock.svg}
      ${goodAreaSvg}
      ${palletJackSvg}
      ${errorOverlaySvg}
      ${marker1}
      ${marker2}
      ${hud}
    `,
    lights: [...truck.lights, ...dock.lights]
  };
}

/**
 * Etapa 9 — Retirada com empilhadeira
 */
function renderStep9(state, project) {
  const s = state.step9;
  const errorMode = Boolean(state.errorMode);
  const effectiveForkHeightCm = errorMode ? 55 : Number(s.forkHeightCm);
  const overload = Number(s.forkLoadKg) > 2000;
  const carryingPallet = s.palletsRemoved < 28;
  const exclusionInvaded = !s.exclusionClear;

  // Quantidade de paletes visíveis proporcional a (28 - palletsRemoved), retirando da porta para o fundo
  const totalVisible = 20; // 2 fileiras × 10 colunas
  const remainingCount = Math.max(0, 28 - s.palletsRemoved);
  const visibleRemaining = remainingCount === 0
    ? 0
    : Math.max(1, Math.round((remainingCount / 28) * totalVisible));

  const pallets = [];
  for (let col = 0; col < 10; col++) {
    for (let row = 0; row < 2; row++) {
      if (pallets.length >= visibleRemaining) break;
      pallets.push({
        col,
        row,
        damaged: false,
        strapped: false,
        cornerProtectors: false
      });
    }
  }

  const truck = drawTruckAssembly(project, {
    rearX: 0,
    yCenter: Y_CENTER,
    showTractor: true,
    cutaway: true,
    doorsOpenPct: 100,
    showDoors3D: true,
    headlightsOn: false,
    chocksPlaced: true,
    pallets
  });

  const dock = drawDockAssembly(project, {
    dockFaceX: DOCK_FACE_X,
    yCenter: Y_CENTER,
    trafficLight: 'green',
    restraintEngaged: true,
    keyInCabinet: true,
    rampDeployedPct: 100,
    showSegregationZone: false
  });

  // Zona de exclusão ativa no raio de giro da empilhadeira
  const exclX = DOCK_FACE_X + 0.65;
  const exclY = -2.15;
  const exclDx = 4.15;
  const exclDy = 4.30;
  const exclZoneBase = isoExclusionZone(
    project,
    exclX,
    exclY,
    PLATFORM_Z + 0.01,
    exclDx,
    exclDy,
    exclusionInvaded ? 'ZONA INVADIDA — PARE!' : 'RAIO DE GIRO · EXCLUSÃO'
  );

  // Reforço em vermelho forte quando !state.step9.exclusionClear
  const exclAlertOverlay = exclusionInvaded
    ? `<g data-part="exclusion_invaded_alert" class="damage-blink">
        ${isoPoly(project, [
          [exclX, exclY, PLATFORM_Z + 0.02],
          [exclX + exclDx, exclY, PLATFORM_Z + 0.02],
          [exclX + exclDx, exclY + exclDy, PLATFORM_Z + 0.02],
          [exclX, exclY + exclDy, PLATFORM_Z + 0.02]
        ], `fill="rgba(220,38,38,0.32)" stroke="#991B1B" stroke-width="2.8" stroke-dasharray="7 3"`)}
      </g>`
    : '';

  // Empilhadeira elétrica operando sobre a rampa/doca com giroflex WebGL ativo
  const forkliftX = DOCK_FACE_X + 1.85;
  const forkliftY = Y_CENTER - 0.56;
  const forklift = drawForklift(project, forkliftX, forkliftY, PLATFORM_Z, {
    forkHeightCm: effectiveForkHeightCm,
    carryingPallet,
    facing: 'left',
    beaconActive: true,
    overload
  });

  // Paleteira manual estacionada fora da rota de operação da empilhadeira
  const parkedPalletJack = drawPalletJack(project, DOCK_FACE_X + 4.95, -3.55, PLATFORM_Z);
  const [pjx, pjy] = project(DOCK_FACE_X + 5.6, -3.95, PLATFORM_Z + 0.1);
  const palletJackTag = `<text x="${pjx.toFixed(1)}" y="${pjy.toFixed(1)}" text-anchor="middle" font-size="9" font-weight="600" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">Paleteira (fora da rota)</text>`;

  // Marcador ① — posição do conferente fora da zona de exclusão
  const marker1 = isoMarker(project, DOCK_FACE_X + 5.45, 3.25, PLATFORM_Z, '①', 'Conferente (fora da zona)');

  // Alerta visual em errorMode (garfos a 55 cm: risco de colisão no pórtico / instabilidade)
  let errorOverlaySvg = '';
  if (errorMode) {
    const [px, py] = project(DOCK_FACE_X + 0.2, Y_CENTER, PLATFORM_Z + 3.18);
    const [fBotX, fBotY] = project(forkliftX - 0.85, forkliftY + 0.55, PLATFORM_Z);
    const [fTopX, fTopY] = project(forkliftX - 0.85, forkliftY + 0.55, PLATFORM_Z + 0.55);
    const [boxX, boxY] = project(DOCK_FACE_X + 0.9, -2.6, PLATFORM_Z + 3.7);

    errorOverlaySvg = `<g data-part="step9_error_overlay">
      <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="20" fill="rgba(220,38,38,0.22)" stroke="${PALETTE.danger}" stroke-width="2.4" stroke-dasharray="4 3" class="damage-blink"/>
      <line x1="${fBotX.toFixed(1)}" y1="${fBotY.toFixed(1)}" x2="${fTopX.toFixed(1)}" y2="${fTopY.toFixed(1)}" stroke="${PALETTE.danger}" stroke-width="2.4"/>
      <rect x="${(fTopX - 46).toFixed(1)}" y="${(fTopY - 12).toFixed(1)}" width="44" height="16" rx="3" fill="${PALETTE.danger}"/>
      <text x="${(fTopX - 24).toFixed(1)}" y="${(fTopY - 1).toFixed(1)}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#FFFFFF" font-family="system-ui,sans-serif">55 cm</text>

      <g class="damage-blink">
        <rect x="${(boxX - 148).toFixed(1)}" y="${(boxY - 26).toFixed(1)}" width="296" height="44" rx="8" fill="#FEF2F2" stroke="${PALETTE.danger}" stroke-width="2"/>
        <text x="${boxX.toFixed(1)}" y="${(boxY - 8).toFixed(1)}" text-anchor="middle" font-size="11" font-weight="800" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">ALERTA: COLISÃO NO PÓRTICO / INSTABILIDADE</text>
        <text x="${boxX.toFixed(1)}" y="${(boxY + 9).toFixed(1)}" text-anchor="middle" font-size="9.8" font-weight="600" fill="#7F1D1D" font-family="system-ui,sans-serif">Garfos a 55 cm elevam o CG (máx. seguro: 15 cm)</text>
      </g>
    </g>`;
  }

  const telemetry = drawStep9Telemetry(s, effectiveForkHeightCm, errorMode);

  return {
    svg: `
      ${drawYardBackdrop(project)}
      ${truck.svg}
      ${dock.svg}
      ${exclZoneBase}
      ${exclAlertOverlay}
      ${parkedPalletJack}
      ${palletJackTag}
      ${forklift.svg}
      ${errorOverlaySvg}
      ${marker1}
      ${telemetry}
    `,
    lights: [...truck.lights, ...dock.lights, ...forklift.lights]
  };
}

/**
 * Renderizador principal da Fase C (Etapas 8 e 9)
 */
export function renderPhaseC(state) {
  const project = createPhaseCProjector();
  if (state.currentStep === 9) {
    return renderStep9(state, project);
  }
  return renderStep8(state, project);
}
