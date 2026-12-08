/**
 * Fase D — Carregamento e saída (Etapas 10, 11 e 12)
 * POP: Direção segura, carga e descarga de caminhões
 * Renderiza o diagrama isométrico SVG (viewBox 0 0 1200 680) + emissores WebGL.
 * Regras: zero figuras humanas (apenas marcadores ①②③ e equipamentos), sem logos de clientes.
 */

import {
  PALETTE,
  createIsoProjector,
  isoPoly,
  isoMarker,
  drawTruckAssembly,
  drawDockAssembly,
  ptsStr
} from '../core/iso.js';
import { computeAxleMetrics } from '../core/state.js';

function createPhaseDProjector() {
  return createIsoProjector({ originX: 770, originY: 275, scale: 25 });
}

function drawYardEnvironment(project, { dockFaceX = 0.25, yCenter = 0 } = {}) {
  // Fundo claro técnico + pátio de asfalto isométrico
  const bg = `<rect x="0" y="0" width="1200" height="680" fill="${PALETTE.bg}"/>`;

  const asphalt = isoPoly(project, [
    [-25.0, -7.8, 0],
    [dockFaceX + 0.2, -7.8, 0],
    [dockFaceX + 0.2, 7.2, 0],
    [-25.0, 7.2, 0]
  ], `fill="${PALETTE.asphalt}" stroke="#B8C4D4" stroke-width="1"`);

  // Faixa de guia amarela de alinhamento na doca
  const guideTopA = project(-20.5, yCenter - 1.48, 0.01);
  const guideTopB = project(dockFaceX - 0.1, yCenter - 1.48, 0.01);
  const guideBotA = project(-20.5, yCenter + 1.48, 0.01);
  const guideBotB = project(dockFaceX - 0.1, yCenter + 1.48, 0.01);
  const guides = `
    <line x1="${guideTopA[0].toFixed(1)}" y1="${guideTopA[1].toFixed(1)}" x2="${guideTopB[0].toFixed(1)}" y2="${guideTopB[1].toFixed(1)}" stroke="#D97706" stroke-width="2" stroke-dasharray="10 6" opacity="0.8"/>
    <line x1="${guideBotA[0].toFixed(1)}" y1="${guideBotA[1].toFixed(1)}" x2="${guideBotB[0].toFixed(1)}" y2="${guideBotB[1].toFixed(1)}" stroke="#D97706" stroke-width="2" stroke-dasharray="10 6" opacity="0.8"/>
  `;

  // Identificação neutra da doca no piso da plataforma
  const [dx, dy] = project(dockFaceX + 4.8, yCenter + 3.2, 1.32);
  const dockTag = `
    <g data-part="dock_bay_tag">
      <rect x="${(dx - 32).toFixed(1)}" y="${(dy - 10).toFixed(1)}" width="64" height="20" rx="4" fill="rgba(255,255,255,0.9)" stroke="#94A3B8" stroke-width="0.9"/>
      <text x="${dx.toFixed(1)}" y="${(dy + 3.5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="700" fill="${PALETTE.inkMuted}" font-family="system-ui,sans-serif">DOCA 04</text>
    </g>
  `;

  return `<g data-part="yard_environment">${bg}${asphalt}${guides}${dockTag}</g>`;
}

function drawHudCard(x, y, width, lines, { tone = 'neutral' } = {}) {
  const styles = {
    neutral: { bg: 'rgba(255,255,255,0.95)', stroke: '#CBD5E1', title: PALETTE.ink, sub: PALETTE.inkMuted },
    ok: { bg: 'rgba(240,253,244,0.96)', stroke: PALETTE.ok, title: PALETTE.ok, sub: PALETTE.ink },
    warn: { bg: 'rgba(255,251,235,0.96)', stroke: PALETTE.warn, title: PALETTE.warn, sub: PALETTE.ink },
    danger: { bg: 'rgba(254,242,242,0.96)', stroke: PALETTE.danger, title: PALETTE.danger, sub: '#7F1D1D' }
  }[tone] || { bg: 'rgba(255,255,255,0.95)', stroke: '#CBD5E1', title: PALETTE.ink, sub: PALETTE.inkMuted };

  const height = 16 + lines.length * 18;
  const rows = lines.map((line, i) => {
    const isFirst = i === 0;
    const fill = isFirst ? styles.title : styles.sub;
    const weight = isFirst ? '700' : '500';
    const size = isFirst ? '11.5' : '10.5';
    return `<text x="${x + 12}" y="${y + 20 + i * 18}" font-size="${size}" font-weight="${weight}" fill="${fill}" font-family="system-ui,sans-serif">${line}</text>`;
  }).join('');

  return `<g data-part="hud_card">
    <rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" fill="${styles.bg}" stroke="${styles.stroke}" stroke-width="1.4"/>
    ${rows}
  </g>`;
}

/**
 * Etapa 10 — Plano de carga e peso por eixo
 */
function renderStep10(state) {
  const { project } = createPhaseDProjector();
  const s = state.step10;
  const isError = Boolean(state.errorMode);

  // Em errorMode, simula sobrecarga concentrada na traseira (zoneRearTons: 16.4)
  // para disparar barras vermelhas diretamente no chassi e CG fora da faixa verde.
  const effectiveStep10 = isError
    ? { ...s, zoneFrontTons: 2.0, zoneMidTons: 14.0, zoneRearTons: 16.4, heaviestAtBottom: false }
    : s;

  const metrics = computeAxleMetrics(effectiveStep10);
  const count = Math.max(0, Math.min(28, effectiveStep10.loadedPallets ?? 28));

  // Constrói até 28 paletes PBR do fundo (col 0) para a porta (col 13)
  const pallets = [];
  for (let idx = 0; idx < count; idx++) {
    const col = Math.floor(idx / 2);
    const row = idx % 2;
    const zoneTons = col < 5
      ? effectiveStep10.zoneFrontTons
      : (col < 9 ? effectiveStep10.zoneMidTons : effectiveStep10.zoneRearTons);
    const isRearOverload = isError && col >= 9;
    const heightM = Math.max(0.72, Math.min(1.42, 0.78 + (zoneTons / 18) * 0.58));

    pallets.push({
      col,
      row,
      heavy: Boolean(effectiveStep10.heaviestAtBottom) && !isRearOverload,
      damaged: isRearOverload,
      heightM
    });
  }

  const dock = drawDockAssembly(project, {
    dockFaceX: 0.25,
    yCenter: 0,
    trafficLight: 'green',
    restraintEngaged: true,
    keyInCabinet: true,
    rampDeployedPct: 100
  });

  const truck = drawTruckAssembly(project, {
    rearX: 0,
    yCenter: 0,
    showTractor: true,
    cutaway: true,
    doorsOpenPct: 100,
    showDoors3D: true,
    headlightsOn: false,
    chocksPlaced: true,
    axleMetrics: metrics,
    cgNorm: metrics.cgNorm,
    pallets
  });

  // Seta direcional "Fundo → Porta" sobre o baú em cutaway
  const arrowStart = project(-14.2, -1.75, 4.35);
  const arrowEnd = project(-0.8, -1.75, 4.35);
  const arrowMidX = (arrowStart[0] + arrowEnd[0]) / 2;
  const arrowMidY = (arrowStart[1] + arrowEnd[1]) / 2;
  const arrowColor = isError ? PALETTE.danger : PALETTE.accent;
  const arrowMarker = isError ? 'url(#arrow-danger)' : 'url(#arrow-accent)';

  const flowArrow = `<g data-part="loading_direction">
    <line x1="${arrowStart[0].toFixed(1)}" y1="${arrowStart[1].toFixed(1)}" x2="${arrowEnd[0].toFixed(1)}" y2="${arrowEnd[1].toFixed(1)}" stroke="${arrowColor}" stroke-width="2.6" stroke-dasharray="7 4" marker-end="${arrowMarker}"/>
    <rect x="${(arrowMidX - 88).toFixed(1)}" y="${(arrowMidY - 26).toFixed(1)}" width="176" height="22" rx="5" fill="rgba(255,255,255,0.95)" stroke="${arrowColor}" stroke-width="1.2"/>
    <text x="${arrowMidX.toFixed(1)}" y="${(arrowMidY - 11.5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${arrowColor}" font-family="system-ui,sans-serif">Fundo → Porta (${count}/28 paletes)</text>
  </g>`;

  // Nota discreta [CONFIRMAR por eixo] + leitura resumida de CG/carga (sem gráfico separado)
  const hudTone = (metrics.anyOver || !metrics.cgBalanced || !effectiveStep10.heaviestAtBottom) ? 'danger' : 'ok';
  const hudCard = drawHudCard(24, 20, 344, [
    isError
      ? 'ALERTA: Sobrecarga no eixo traseiro (16,4 t na porta)'
      : `Plano de carga · Total ${metrics.totalTons.toFixed(1)} t · CG ${Math.round(metrics.cgNorm * 100)}%`,
    effectiveStep10.heaviestAtBottom
      ? 'Base: paletes mais pesados embaixo (OK)'
      : 'Atenção: paletes mais pesados fora da base',
    'Limites no chassi: Tração 10 t · Eixos 8,5 t [CONFIRMAR por eixo]'
  ], { tone: hudTone });

  // Marcadores numerados de referência operacional (sem figuras humanas)
  const m1 = isoMarker(project, 2.2, -3.1, 1.3, '①', 'Conferência na doca');
  const m2 = isoMarker(project, -10.5, 4.3, 0, '②', 'Leitura por eixo');

  return {
    svg: `
      ${drawYardEnvironment(project)}
      ${dock.svg}
      ${truck.svg}
      ${flowArrow}
      ${m1}
      ${m2}
      ${hudCard}
    `,
    lights: [...dock.lights, ...truck.lights]
  };
}

/**
 * Etapa 11 — Amarração com cintas e cantoneiras
 */
function renderStep11(state) {
  const { project } = createPhaseDProjector();
  const s = state.step11;
  const isError = Boolean(state.errorMode);
  const required = s.strapsRequired || 7;
  const secured = isError ? 2 : Math.max(0, Math.min(required, s.strapsSecured));
  const hasCorners = isError ? false : Boolean(s.cornerProtectors);

  // 7 pontos de amarração distribuídos a cada 4 paletes (colunas ímpares: 1, 3, 5, 7, 9, 11, 13)
  const strapCols = [1, 3, 5, 7, 9, 11, 13];
  const pallets = [];
  for (let col = 0; col < 14; col++) {
    const strapIdx = strapCols.indexOf(col);
    const isStrapActive = !isError && strapIdx !== -1 && strapIdx < secured;
    const isTiltedError = isError && (col === 5 || col === 9 || col === 12);

    for (let row = 0; row < 2; row++) {
      pallets.push({
        col,
        row,
        heavy: row === 0,
        damaged: isTiltedError && row === 1,
        strapped: isStrapActive,
        cornerProtectors: isStrapActive && hasCorners,
        heightM: isTiltedError ? 1.28 : 1.15
      });
    }
  }

  const dock = drawDockAssembly(project, {
    dockFaceX: 0.25,
    yCenter: 0,
    trafficLight: 'green',
    restraintEngaged: true,
    keyInCabinet: true,
    rampDeployedPct: 100
  });

  const truck = drawTruckAssembly(project, {
    rearX: 0,
    yCenter: 0,
    showTractor: true,
    cutaway: true,
    doorsOpenPct: 100,
    showDoors3D: true,
    headlightsOn: false,
    chocksPlaced: true,
    pallets
  });

  // Cintas catracadas + cantoneiras (ou cintas frouxas em errorMode) desenhadas sobre os 7 pontos
  const xFront = -15.0;
  const y0 = -1.3;
  const floorZ = 1.3;
  const strapOverlays = strapCols.map((col, idx) => {
    const sx = xFront + 0.35 + col * 1.04 + 0.56;
    const zTop = floorZ + 0.14 + 1.15;
    const active = idx < secured;

    if (isError) {
      // Cintas frouxas / ausentes sem cantoneiras
      const pL = project(sx, y0 + 0.12, floorZ + 0.15);
      const pMid = project(sx + 0.25, 0, zTop - 0.45);
      const pR = project(sx, y0 + 2.48, floorZ + 0.12);
      const stroke = active ? '#EF4444' : '#94A3B8';
      return `<g data-part="lashing_error" data-point="${idx + 1}">
        <path d="M ${pL[0].toFixed(1)} ${pL[1].toFixed(1)} Q ${pMid[0].toFixed(1)} ${pMid[1].toFixed(1)} ${pR[0].toFixed(1)} ${pR[1].toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${active ? 2.2 : 1.4}" stroke-dasharray="5 4"/>
      </g>`;
    }

    if (!active) {
      // Ponto pendente (guia pontilhada sutil no assoalho)
      const [px, py] = project(sx, y0 + 2.52, floorZ + 0.08);
      return `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="3.5" fill="#CBD5E1" stroke="#64748B" stroke-width="0.9"/>`;
    }

    // Cinta tensa + catraca metálica na lateral + cantoneiras azuis nas quinas superiores
    const p1 = project(sx, y0 + 0.12, floorZ + 0.08);
    const p2 = project(sx, y0 + 0.12, zTop + 0.03);
    const p3 = project(sx, y0 + 2.48, zTop + 0.03);
    const p4 = project(sx, y0 + 2.48, floorZ + 0.08);
    const [rx, ry] = project(sx, y0 + 2.55, floorZ + 0.45);

    const cornersSvg = hasCorners
      ? `<rect x="${(p2[0] - 4).toFixed(1)}" y="${(p2[1] - 4).toFixed(1)}" width="8" height="8" rx="1.5" fill="${PALETTE.accent}" stroke="#FFFFFF" stroke-width="1"/>
         <rect x="${(p3[0] - 4).toFixed(1)}" y="${(p3[1] - 4).toFixed(1)}" width="8" height="8" rx="1.5" fill="${PALETTE.accent}" stroke="#FFFFFF" stroke-width="1"/>`
      : '';

    return `<g data-part="ratchet_strap" data-point="${idx + 1}">
      <polyline points="${ptsStr([p1, p2, p3, p4])}" fill="none" stroke="#F59E0B" stroke-width="2.6" stroke-linejoin="round"/>
      <rect x="${(rx - 5).toFixed(1)}" y="${(ry - 4).toFixed(1)}" width="10" height="8" rx="2" fill="#334155" stroke="#F59E0B" stroke-width="1.2"/>
      ${cornersSvg}
    </g>`;
  }).join('');

  // Alerta de carga inclinada em errorMode
  let tiltCallout = '';
  if (isError) {
    const [tx, ty] = project(-4.2, 0.2, floorZ + 2.05);
    tiltCallout = `<g data-part="tilted_load_alert">
      <rect x="${(tx - 102).toFixed(1)}" y="${(ty - 14).toFixed(1)}" width="204" height="24" rx="5" fill="rgba(254,226,226,0.96)" stroke="${PALETTE.danger}" stroke-width="1.5"/>
      <text x="${tx.toFixed(1)}" y="${(ty + 2).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">CARGA INCLINADA · SEM CANTONEIRAS</text>
    </g>`;
  }

  // Placa de leitura de amarração + referência CONTRAN
  const allOk = !isError && secured >= required && hasCorners;
  const hudCard = drawHudCard(24, 20, 418, [
    `Pontos amarrados ${secured}/${required} · Cantoneiras: ${hasCorners ? 'INSTALADAS' : 'AUSENTES'}`,
    'Intervalo: 1 cinta a cada 4 paletes (7 pontos) [CONFIRMAR]',
    '[CONFIRMAR Resolução CONTRAN de amarração vigente]'
  ], { tone: isError ? 'danger' : (allOk ? 'ok' : 'warn') });

  // Marcadores ①② nas laterais seguras
  const m1 = isoMarker(project, -11.5, 3.1, 0, '①', 'Lateral segura (catracas)');
  const m2 = isoMarker(project, -3.0, 3.1, 0, '②', 'Conferência de cantoneiras');

  return {
    svg: `
      ${drawYardEnvironment(project)}
      ${dock.svg}
      ${truck.svg}
      ${strapOverlays}
      ${tiltCallout}
      ${m1}
      ${m2}
      ${hudCard}
    `,
    lights: [...dock.lights, ...truck.lights]
  };
}

/**
 * Etapa 12 — Fechamento, lacre novo e liberação (sequência inversa de saída)
 */
function renderStep12(state) {
  const { project } = createPhaseDProjector();
  const s = state.step12;
  const isError = Boolean(state.errorMode);

  const allReleased = !isError
    && s.doorsClosed
    && s.newSealApplied
    && s.restraintReleased
    && s.chocksRemoved
    && s.keyReturned;

  // Em modo normal liberado, carreta inicia saída suave; em errorMode, tenta sair travada
  const rearX = isError ? -0.65 : (allReleased ? -2.8 : 0);
  const doorsOpenPct = isError ? 0 : (s.doorsClosed ? 0 : 100);
  const restraintEngaged = isError ? true : !s.restraintReleased;
  const chocksPlaced = isError ? true : !s.chocksRemoved;
  const keyInCabinet = isError ? false : !s.keyReturned;
  const headlightsOn = isError ? true : allReleased;
  const sealOk = !isError && Boolean(s.newSealApplied);

  const dock = drawDockAssembly(project, {
    dockFaceX: 0.25,
    yCenter: 0,
    trafficLight: 'red',
    restraintEngaged,
    keyInCabinet,
    rampDeployedPct: 0
  });

  const truck = drawTruckAssembly(project, {
    rearX,
    yCenter: 0,
    showTractor: true,
    cutaway: false,
    doorsOpenPct,
    showDoors3D: true,
    headlightsOn,
    chocksPlaced,
    sealLabel: s.newSealNumber,
    sealOk
  });

  // Seta de saída controlada à frente do cavalo mecânico
  const speedOk = s.exitSpeedKmh <= 10;
  const exitA = project(rearX - 19.6, 0, 0.35);
  const exitB = project(rearX - 22.8, 0, 0.35);
  const exitColor = (isError || !speedOk) ? PALETTE.danger : (allReleased ? PALETTE.ok : PALETTE.accent);
  const exitMarker = (isError || !speedOk) ? 'url(#arrow-danger)' : 'url(#arrow-accent)';
  const exitBadgeX = (exitA[0] + exitB[0]) / 2;
  const exitBadgeY = (exitA[1] + exitB[1]) / 2 + 24;

  const exitArrow = `<g data-part="exit_velocity_indicator">
    <line x1="${exitA[0].toFixed(1)}" y1="${exitA[1].toFixed(1)}" x2="${exitB[0].toFixed(1)}" y2="${exitB[1].toFixed(1)}" stroke="${exitColor}" stroke-width="3" marker-end="${exitMarker}"/>
    <rect x="${(exitBadgeX - 110).toFixed(1)}" y="${(exitBadgeY - 11).toFixed(1)}" width="220" height="22" rx="5" fill="rgba(255,255,255,0.96)" stroke="${exitColor}" stroke-width="1.3"/>
    <text x="${exitBadgeX.toFixed(1)}" y="${(exitBadgeY + 3.5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${exitColor}" font-family="system-ui,sans-serif">Saída: ${s.exitSpeedKmh} km/h [CONFIRMAR] km/h</text>
  </g>`;

  // Alertas vermelhos no para-choque (trava engatada) e nos pneus (calços sob a roda) em errorMode
  let errorAlerts = '';
  if (isError) {
    const [bpx, bpy] = project(rearX + 0.15, 0, 0.62);
    const [whx, why] = project(rearX - 4.5, 1.35, 0.45);
    errorAlerts = `<g data-part="departure_collision_alerts">
      <circle cx="${bpx.toFixed(1)}" cy="${bpy.toFixed(1)}" r="17" fill="rgba(200,30,30,0.22)" stroke="${PALETTE.danger}" stroke-width="2.6" stroke-dasharray="4 3"/>
      <rect x="${(bpx + 18).toFixed(1)}" y="${(bpy - 12).toFixed(1)}" width="166" height="22" rx="4" fill="rgba(254,226,226,0.96)" stroke="${PALETTE.danger}" stroke-width="1.4"/>
      <text x="${(bpx + 101).toFixed(1)}" y="${(bpy + 2.5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">TRAVA ENGATADA NO PARA-CHOQUE</text>

      <circle cx="${whx.toFixed(1)}" cy="${why.toFixed(1)}" r="19" fill="rgba(200,30,30,0.22)" stroke="${PALETTE.danger}" stroke-width="2.6" stroke-dasharray="4 3"/>
      <rect x="${(whx - 78).toFixed(1)}" y="${(why + 22).toFixed(1)}" width="156" height="22" rx="4" fill="rgba(254,226,226,0.96)" stroke="${PALETTE.danger}" stroke-width="1.4"/>
      <text x="${whx.toFixed(1)}" y="${(why + 36.5).toFixed(1)}" text-anchor="middle" font-size="10" font-weight="800" fill="${PALETTE.danger}" font-family="system-ui,sans-serif">CALÇOS SOB OS PNEUS!</text>
    </g>`;
  }

  // Placa de leitura da sequência inversa de liberação
  const doneCount = [
    s.doorsClosed,
    s.newSealApplied,
    s.restraintReleased,
    s.chocksRemoved,
    s.keyReturned
  ].filter(Boolean).length;

  const hudCard = drawHudCard(24, 20, 386, [
    isError
      ? 'BLOQUEIO: Tentativa de saída com trava e calços ativos'
      : `Sequência inversa de saída · ${doneCount}/5 liberações`,
    `Semáforo doca: VERMELHO · Rampa: Recolhida · Lacre: ${s.newSealNumber}`,
    `Velocidade de saída: ${s.exitSpeedKmh} km/h [CONFIRMAR] km/h`
  ], { tone: isError || !speedOk ? 'danger' : (allReleased ? 'ok' : 'neutral') });

  // Marcadores numerados ①② (zero figuras humanas)
  const m1 = isoMarker(project, 2.0, -3.0, 1.3, '①', 'Conferência lacre e portas');
  const m2 = isoMarker(project, 1.4, 3.8, 1.3, '②', 'Devolução da chave');

  return {
    svg: `
      ${drawYardEnvironment(project)}
      ${dock.svg}
      ${truck.svg}
      ${exitArrow}
      ${errorAlerts}
      ${m1}
      ${m2}
      ${hudCard}
    `,
    lights: [...dock.lights, ...truck.lights]
  };
}

/**
 * Renderizador principal da Fase D (Etapas 10, 11 e 12)
 * @param {object} state Estado global do POP
 * @returns {{ svg: string, lights: Array }}
 */
export function renderPhaseD(state) {
  switch (state.currentStep) {
    case 10:
      return renderStep10(state);
    case 11:
      return renderStep11(state);
    case 12:
      return renderStep12(state);
    default:
      return renderStep10(state);
  }
}
