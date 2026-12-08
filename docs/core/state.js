/**
 * Modelo único de estado e regras de liberação (portões de segurança)
 * POP: Direção segura, carga e descarga de caminhões — Imediato Logística
 */

export const AXLE_LIMITS_TONS = {
  tractorDrive: 10.0,   // [CONFIRMAR por eixo]
  rearAxle1: 8.5,       // [CONFIRMAR por eixo]
  rearAxle2: 8.5,       // [CONFIRMAR por eixo]
  rearAxle3: 8.5        // [CONFIRMAR por eixo]
};

export const STEP_DEFS = [
  {
    id: 1,
    phase: 'A',
    phaseTitle: 'Fase A — Direção segura',
    shortName: 'Checklist',
    title: '1. Checklist pré-viagem',
    summary: 'Inspeção obrigatória de 6 itens antes de dar partida no cavalo mecânico.',
    criterion: 'Todos os 6 itens verificados (6/6).',
    errorTitle: 'Erro comum: sair sem conferir pneus, freios ou calços',
    errorDesc: 'Sem o checklist completo, o conjunto parte com pneu murcho, falha de luz de freio ou sem calços a bordo, gerando pane na estrada ou impedimento na doca.'
  },
  {
    id: 2,
    phase: 'A',
    phaseTitle: 'Fase A — Direção segura',
    shortName: 'Estrada',
    title: '2. Direção na estrada',
    summary: 'Controle de velocidade compatível com a via e distância de seguimento segura.',
    criterion: 'Velocidade ≤ 80 km/h e distância ≥ 3,0 s [CONFIRMAR: 3 s].',
    errorTitle: 'Erro comum: colar no veículo à frente (< 3 s)',
    errorDesc: 'Com distância abaixo de 3 s, o tempo de reação + frenagem da carreta carregada excede o espaço livre, provocando frenagem brusca e deslocamento interno da carga.'
  },
  {
    id: 3,
    phase: 'A',
    phaseTitle: 'Fase A — Direção segura',
    shortName: 'Jornada',
    title: '3. Controle de jornada e pausa',
    summary: 'Monitoramento do tacógrafo e cumprimento da pausa obrigatória de direção contínua.',
    criterion: 'Tempo contínuo ≤ 5h30 ou pausa de 30 min registrada [CONFIRMAR regra interna e Lei 13.103/2015].',
    errorTitle: 'Erro comum: estender direção contínua sem pausa',
    errorDesc: 'Ultrapassar o limite de direção contínua sem pausa eleva o tempo de reação, gera infração no tacógrafo e risco de saída de pista.'
  },
  {
    id: 4,
    phase: 'B',
    phaseTitle: 'Fase B — Chegada e docagem',
    shortName: 'Pátio',
    title: '4. Circulação no pátio',
    summary: 'Entrada no pátio em velocidade reduzida, respeitando sentido de circulação e faixa de pedestres.',
    criterion: 'Velocidade ≤ 10 km/h [CONFIRMAR: 10 km/h], faixa livre e mão correta.',
    errorTitle: 'Erro comum: trafegar acima do limite ou na contramão',
    errorDesc: 'Velocidade excessiva no pátio aumenta a distância de parada junto à faixa de pedestres e causa conflito de manobra com outras carretas.'
  },
  {
    id: 5,
    phase: 'B',
    phaseTitle: 'Fase B — Chegada e docagem',
    shortName: 'Ré na doca',
    title: '5. Manobra de ré até a doca',
    summary: 'Recuo alinhado pelas guias até encostar suavemente no batente, com semáforo VERMELHO.',
    criterion: 'Carreta alinhada e encostada no batente (0,0 m); zona de exclusão livre.',
    errorTitle: 'Erro comum: ré desalinhada ou impacto forte no batente',
    errorDesc: 'Recuo torto deixa fresta na cortina de vedação e impede o apoio plano da rampa niveladora sobre o assoalho do baú.'
  },
  {
    id: 6,
    phase: 'B',
    phaseTitle: 'Fase B — Chegada e docagem',
    shortName: 'Imobilização',
    title: '6. Imobilização e trava de doca',
    summary: 'Bloqueio físico completo antes de liberar a doca: freio, motor, chave no claviculário, 2 calços e trava.',
    criterion: 'Os 5 bloqueios confirmados → semáforo muda para VERDE.',
    errorTitle: 'Erro comum: iniciar operação sem calço de roda',
    errorDesc: 'Sem calços e trava, o impulso da empilhadeira faz a carreta deslizar para frente e a rampa niveladora fica em vão sobre o fosso.'
  },
  {
    id: 7,
    phase: 'B',
    phaseTitle: 'Fase B — Chegada e docagem',
    shortName: 'Abertura',
    title: '7. Conferência de lacre, portas e rampa',
    summary: 'Conferência do número do lacre, abertura das portas do baú (3D) e descida da rampa niveladora (3D).',
    criterion: 'Lacre conferido, portas 100% abertas e rampa apoiada no assoalho do baú.',
    errorTitle: 'Erro comum: baixar a rampa com portas semiabertas ou sem conferir lacre',
    errorDesc: 'Romper o lacre sem registro invalida a rastreabilidade; acionar a rampa antes de abrir e travar as portas causa colisão do lábio com a folha.'
  },
  {
    id: 8,
    phase: 'C',
    phaseTitle: 'Fase C — Descarga',
    shortName: 'Inspeção',
    title: '8. Inspeção de amarração e avarias',
    summary: 'Verificação das cintas e integridade visual dos paletes antes da retirada em série.',
    criterion: 'Amarração conferida e paletes avariados movidos para área de segregação.',
    errorTitle: 'Erro comum: retirar palete avariado junto com a carga boa',
    errorDesc: 'Movimentar palete tombado ou com caixas rasgadas sem segregar provoca queda de caixas na rampa e contamina o estoque bom.'
  },
  {
    id: 9,
    phase: 'C',
    phaseTitle: 'Fase C — Descarga',
    shortName: 'Descarga',
    title: '9. Retirada com empilhadeira',
    summary: 'Operação com garfos baixos, velocidade reduzida dentro do baú e zona de exclusão respeitada.',
    criterion: '28/28 paletes retirados, garfos ≤ 15 cm [CONFIRMAR: até 15 cm], carga ≤ 2.000 kg e zona livre.',
    errorTitle: 'Erro comum: circular com garfos elevados ou sobrecarga',
    errorDesc: 'Garfos altos deslocam o centro de gravidade da empilhadeira para cima, gerando risco de colisão com o pórtico da doca e tombamento lateral.'
  },
  {
    id: 10,
    phase: 'D',
    phaseTitle: 'Fase D — Carregamento e saída',
    shortName: 'Plano carga',
    title: '10. Plano de carga e peso por eixo',
    summary: 'Carregamento do fundo para a porta, mais pesados embaixo, mantendo todos os eixos no limite.',
    criterion: '28/28 paletes, mais pesados embaixo e todos os eixos dentro do limite [CONFIRMAR por eixo].',
    errorTitle: 'Erro comum: concentrar carga pesada em um único eixo',
    errorDesc: 'Sobrecarregar a traseira ou a tração desloca o centro de gravidade, excede o limite legal por eixo e compromete estabilidade e frenagem.'
  },
  {
    id: 11,
    phase: 'D',
    phaseTitle: 'Fase D — Carregamento e saída',
    shortName: 'Amarração',
    title: '11. Amarração com cintas e cantoneiras',
    summary: 'Fixação da carga com cintas catracadas e cantoneiras conforme intervalo definido.',
    criterion: '7/7 pontos amarrados [CONFIRMAR] + cantoneiras instaladas [CONFIRMAR Resolução CONTRAN de amarração vigente].',
    errorTitle: 'Erro comum: dispensar cantoneiras ou deixar pontos frouxos',
    errorDesc: 'Sem cantoneiras e tensão uniforme, a cinta esmaga embalagens, afrouxa com a vibração e permite o escorregamento da pilha em frenagens.'
  },
  {
    id: 12,
    phase: 'D',
    phaseTitle: 'Fase D — Carregamento e saída',
    shortName: 'Liberação',
    title: '12. Fechamento, lacre novo e liberação',
    summary: 'Sequência inversa de liberação: portas, lacre novo, trava, calços, devolução da chave e saída controlada.',
    criterion: 'Todas as 5 liberações concluídas, semáforo VERMELHO e saída ≤ 10 km/h [CONFIRMAR] km/h.',
    errorTitle: 'Erro comum: devolver a chave antes de soltar a trava ou recolher calços',
    errorDesc: 'Sair com a trava engatada ou sobre o calço danifica o sistema da doca, o para-choque traseiro e os pneus da carreta.'
  }
];

export function createInitialState(startStep = 1) {
  return {
    currentStep: startStep,
    errorMode: false,
    reducedMotion: typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
    lockReason: '',
    step1: {
      tires: false,
      brakes: false,
      lights: false,
      tachograph: false,
      extinguisher: false,
      chocksOnBoard: false
    },
    step2: {
      speedKmh: 92,
      followingSec: 1.8
    },
    step3: {
      drivenMinutes: 330,
      pauseTaken: false
    },
    step4: {
      yardSpeedKmh: 18,
      crosswalkClear: false,
      correctLane: false
    },
    step5: {
      distanceToBumperM: 5.0,
      reverseAligned: false
    },
    step6: {
      parkingBrake: false,
      engineOff: false,
      keyInCabinet: false,
      chocksPlaced: false,
      dockRestraint: false
    },
    step7: {
      sealChecked: false,
      sealNumber: 'IM-847291',
      doorsOpenPct: 0,
      rampDeployedPct: 0
    },
    step8: {
      lashingInspected: false,
      damagedSegregated: false,
      damagedPalletIds: [4, 11]
    },
    step9: {
      palletsRemoved: 0,
      forkHeightCm: 12,
      forkLoadKg: 1150,
      insideSpeedKmh: 5,
      exclusionClear: true
    },
    step10: {
      zoneFrontTons: 4.0,
      zoneMidTons: 5.2,
      zoneRearTons: 15.6,
      heaviestAtBottom: false,
      loadedPallets: 28
    },
    step11: {
      strapsSecured: 0,
      strapsRequired: 7,
      cornerProtectors: false
    },
    step12: {
      doorsClosed: false,
      newSealApplied: false,
      newSealNumber: 'IM-902418',
      restraintReleased: false,
      chocksRemoved: false,
      keyReturned: false,
      exitSpeedKmh: 8
    }
  };
}

/**
 * Calcula peso por eixo (toneladas) e posição do Centro de Gravidade (0 = fundo/dianteira do baú, 1 = porta traseira)
 */
export function computeAxleMetrics(step10) {
  const f = Number(step10.zoneFrontTons) || 0;
  const m = Number(step10.zoneMidTons) || 0;
  const r = Number(step10.zoneRearTons) || 0;
  const total = Math.max(0.1, f + m + r);

  // Tara estrutural aproximada da carreta + distribuição da carga sobre tração e 3 eixos traseiros
  const drive = +(1.6 + f * 0.72 + m * 0.24 + r * 0.04).toFixed(2);
  const rear1 = +(2.0 + f * 0.14 + m * 0.32 + r * 0.24).toFixed(2);
  const rear2 = +(2.0 + f * 0.08 + m * 0.26 + r * 0.34).toFixed(2);
  const rear3 = +(2.0 + f * 0.06 + m * 0.18 + r * 0.38).toFixed(2);

  // CG normalizado ao longo do comprimento do baú (0.17 = frente, 0.50 = meio, 0.83 = traseira)
  const cgNorm = +((f * 0.17 + m * 0.50 + r * 0.83) / total).toFixed(3);
  const cgBalanced = cgNorm >= 0.38 && cgNorm <= 0.62;

  const axles = [
    { id: 'drive', label: 'Tração', tons: drive, limit: AXLE_LIMITS_TONS.tractorDrive, over: drive > AXLE_LIMITS_TONS.tractorDrive },
    { id: 'rear1', label: 'Eixo 1', tons: rear1, limit: AXLE_LIMITS_TONS.rearAxle1, over: rear1 > AXLE_LIMITS_TONS.rearAxle1 },
    { id: 'rear2', label: 'Eixo 2', tons: rear2, limit: AXLE_LIMITS_TONS.rearAxle2, over: rear2 > AXLE_LIMITS_TONS.rearAxle2 },
    { id: 'rear3', label: 'Eixo 3', tons: rear3, limit: AXLE_LIMITS_TONS.rearAxle3, over: rear3 > AXLE_LIMITS_TONS.rearAxle3 }
  ];

  const anyOver = axles.some((a) => a.over);
  return { axles, totalTons: +total.toFixed(1), cgNorm, cgBalanced, anyOver };
}

/**
 * Avalia o critério de liberação de uma etapa.
 * Retorna { ok: boolean, status: 'ok'|'warn'|'blocked', reason: string, readout: string }
 */
export function evaluateStepGate(state, stepId = state.currentStep) {
  switch (stepId) {
    case 1: {
      const s = state.step1;
      const items = [
        ['tires', 'Pneus'],
        ['brakes', 'Freios'],
        ['lights', 'Luzes'],
        ['tachograph', 'Tacógrafo'],
        ['extinguisher', 'Extintor'],
        ['chocksOnBoard', 'Calços a bordo']
      ];
      const okCount = items.filter(([k]) => s[k]).length;
      const missing = items.filter(([k]) => !s[k]).map(([, label]) => label);
      return {
        ok: okCount === 6,
        status: okCount === 6 ? 'ok' : 'blocked',
        reason: okCount === 6 ? '' : `Checklist incompleto (${okCount}/6): falta ${missing[0]}`,
        readout: `itens OK ${okCount}/6`
      };
    }

    case 2: {
      const s = state.step2;
      const tooClose = s.followingSec < 3.0;
      const tooFast = s.speedKmh > 80;
      const ok = !tooClose && !tooFast;
      let reason = '';
      if (tooClose) reason = `Distância abaixo de 3,0 s (${s.followingSec.toFixed(1)} s) [CONFIRMAR: 3 s]`;
      else if (tooFast) reason = `Velocidade acima de 80 km/h (${s.speedKmh} km/h)`;
      return {
        ok,
        status: ok ? 'ok' : (tooClose ? 'blocked' : 'warn'),
        reason,
        readout: `${s.speedKmh} km/h · ${s.followingSec.toFixed(1)} s`
      };
    }

    case 3: {
      const s = state.step3;
      const h = Math.floor(s.drivenMinutes / 60);
      const m = String(s.drivenMinutes % 60).padStart(2, '0');
      const needsPause = s.drivenMinutes >= 330;
      const ok = !needsPause || s.pauseTaken;
      return {
        ok,
        status: ok ? 'ok' : 'blocked',
        reason: ok ? '' : 'Pausa obrigatória pendente (≥ 5h30 contínua) [CONFIRMAR regra interna e Lei 13.103/2015]',
        readout: `${h}h${m} dirigidos · ${s.pauseTaken ? 'Pausa OK (30 min)' : (needsPause ? 'Pausa obrigatória!' : 'Próx. pausa em 5h30')}`
      };
    }

    case 4: {
      const s = state.step4;
      const ok = s.yardSpeedKmh <= 10 && s.crosswalkClear && s.correctLane;
      let reason = '';
      if (s.yardSpeedKmh > 10) reason = `Velocidade no pátio acima de 10 km/h (${s.yardSpeedKmh} km/h) [CONFIRMAR: 10 km/h]`;
      else if (!s.crosswalkClear) reason = 'Faixa de pedestres ocupada — aguarde liberação';
      else if (!s.correctLane) reason = 'Sentido de circulação incorreto no pátio';
      return {
        ok,
        status: ok ? 'ok' : 'blocked',
        reason,
        readout: `${s.yardSpeedKmh} km/h · Faixa ${s.crosswalkClear ? 'livre' : 'ocupada'}`
      };
    }

    case 5: {
      const s = state.step5;
      const ok = s.distanceToBumperM <= 0.05 && s.reverseAligned;
      let reason = '';
      if (!s.reverseAligned && s.distanceToBumperM < 2) reason = 'Ordem errada: alinhe a carreta pelas guias antes de chegar perto do batente';
      else if (!s.reverseAligned) reason = 'Carreta desalinhada em relação às guias da doca';
      else if (s.distanceToBumperM > 0.05) reason = `Faltam ${s.distanceToBumperM.toFixed(1)} m até encostar no batente`;
      return {
        ok,
        status: ok ? 'ok' : 'blocked',
        reason,
        readout: `Distância batente: ${s.distanceToBumperM.toFixed(1)} m · Semáforo VERMELHO`
      };
    }

    case 6: {
      const s = state.step6;
      const checks = [
        ['parkingBrake', 'Freio de estacionamento não acionado'],
        ['engineOff', 'Motor ainda ligado'],
        ['keyInCabinet', 'Chave não guardada no claviculário'],
        ['chocksPlaced', 'Calço não posicionado'],
        ['dockRestraint', 'Trava de doca não engatada']
      ];
      const done = checks.filter(([k]) => s[k]).length;
      const firstFail = checks.find(([k]) => !s[k]);
      let order = '';
      if (s.engineOff && !s.parkingBrake) order = 'Ordem errada: puxe o freio de estacionamento antes de desligar o motor';
      else if (s.keyInCabinet && !s.engineOff) order = 'Ordem errada: desligue o motor antes de levar a chave ao claviculário';
      else if (s.dockRestraint && !s.chocksPlaced) order = 'Ordem errada: posicione os 2 calços antes de engatar a trava de doca';
      const ok = done === 5 && !order;
      return {
        ok,
        status: ok ? 'ok' : 'blocked',
        reason: order || (firstFail ? firstFail[1] : ''),
        orderError: !!order,
        readout: `Bloqueios ${done}/5 · Semáforo ${ok ? 'VERDE' : 'VERMELHO'}`
      };
    }

    case 7: {
      const s = state.step7;
      let order = '';
      if (s.doorsOpenPct > 0 && !s.sealChecked) order = 'Ordem errada: confira o lacre antes de abrir as portas';
      else if (s.rampDeployedPct > 0 && s.doorsOpenPct < 100) order = 'Ordem errada: abra 100% as portas antes de baixar a rampa';
      const ok = !order && s.sealChecked && s.doorsOpenPct >= 100 && s.rampDeployedPct >= 100;
      let reason = order;
      if (!order && !s.sealChecked) reason = `Conferência do lacre ${s.sealNumber} pendente`;
      else if (!order && s.doorsOpenPct < 100) reason = 'Portas do baú não estão 100% abertas';
      else if (!order && s.rampDeployedPct < 100) reason = 'Rampa niveladora não apoiada no assoalho';
      return {
        ok,
        status: ok ? 'ok' : 'blocked',
        reason,
        orderError: !!order,
        readout: `Lacre ${s.sealNumber} (${s.sealChecked ? 'OK' : 'Pendente'}) · Portas ${s.doorsOpenPct}% · Rampa ${s.rampDeployedPct}%`
      };
    }

    case 8: {
      const s = state.step8;
      const ok = s.lashingInspected && s.damagedSegregated;
      let reason = '';
      if (!s.lashingInspected) reason = 'Inspeção de amarração interna não concluída';
      else if (!s.damagedSegregated) reason = 'Paletes avariados ainda não segregados';
      return {
        ok,
        status: ok ? 'ok' : 'blocked',
        reason,
        readout: `Avarias: ${s.damagedSegregated ? '0 no baú (2 segregados)' : '2 paletes piscando'}`
      };
    }

    case 9: {
      const s = state.step9;
      const forkHigh = s.forkHeightCm > 15;
      const overload = s.forkLoadKg > 2000;
      const fast = s.insideSpeedKmh > 6;
      const doneAll = s.palletsRemoved >= 28;
      const ok = doneAll && !forkHigh && !overload && !fast && s.exclusionClear;
      let reason = '';
      if (!s.exclusionClear) reason = 'Zona de exclusão invadida — interrompa a movimentação';
      else if (forkHigh) reason = `Garfos altos (${s.forkHeightCm} cm > 15 cm) [CONFIRMAR: até 15 cm]`;
      else if (overload) reason = `Sobrecarga no garfo (${s.forkLoadKg} kg > 2.000 kg nominal)`;
      else if (fast) reason = `Velocidade excessiva dentro do baú (${s.insideSpeedKmh} km/h)`;
      else if (!doneAll) reason = `Descarga em andamento (${s.palletsRemoved}/28 paletes retirados)`;
      return {
        ok,
        status: ok ? 'ok' : 'blocked',
        reason,
        readout: `Paletes ${s.palletsRemoved}/28 · Garfo ${s.forkHeightCm} cm · ${s.forkLoadKg}/2000 kg`
      };
    }

    case 10: {
      const s = state.step10;
      const metrics = computeAxleMetrics(s);
      const overAxle = metrics.axles.find((a) => a.over);
      const ok = s.loadedPallets >= 28 && s.heaviestAtBottom && !metrics.anyOver && metrics.cgBalanced;
      let reason = '';
      if (overAxle) reason = `Limite de peso excedido em ${overAxle.label} (${overAxle.tons} t > ${overAxle.limit} t) [CONFIRMAR por eixo]`;
      else if (!metrics.cgBalanced) reason = 'Centro de gravidade fora da faixa segura — redistribua a carga';
      else if (!s.heaviestAtBottom) reason = 'Paletes mais pesados devem ficar na camada inferior';
      else if (s.loadedPallets < 28) reason = `Carregamento incompleto (${s.loadedPallets}/28 paletes)`;
      return {
        ok,
        status: ok ? 'ok' : 'blocked',
        reason,
        readout: `Carga ${metrics.totalTons} t · CG ${Math.round(metrics.cgNorm * 100)}% · ${metrics.anyOver ? 'ALERTA DE EIXO' : 'Eixos OK'}`
      };
    }

    case 11: {
      const s = state.step11;
      const ok = s.strapsSecured >= s.strapsRequired && s.cornerProtectors;
      let reason = '';
      if (s.strapsSecured < s.strapsRequired) reason = `Amarração incompleta (${s.strapsSecured}/${s.strapsRequired} pontos) [CONFIRMAR]`;
      else if (!s.cornerProtectors) reason = 'Cantoneiras não aplicadas nas quinas da carga';
      return {
        ok,
        status: ok ? 'ok' : 'blocked',
        reason,
        readout: `Pontos amarrados ${s.strapsSecured}/${s.strapsRequired} · Cantoneiras ${s.cornerProtectors ? 'OK' : 'Pendentes'}`
      };
    }

    case 12: {
      const s = state.step12;
      const checks = [
        ['doorsClosed', 'Portas do baú não fechadas'],
        ['newSealApplied', `Lacre novo ${s.newSealNumber} não aplicado`],
        ['restraintReleased', 'Trava de doca ainda engatada'],
        ['chocksRemoved', 'Calços ainda não recolhidos'],
        ['keyReturned', 'Chave ainda retida no claviculário']
      ];
      const done = checks.filter(([k]) => s[k]).length;
      const firstFail = checks.find(([k]) => !s[k]);
      const fast = s.exitSpeedKmh > 10;
      let order = '';
      if (s.newSealApplied && !s.doorsClosed) order = 'Ordem errada: feche as portas antes de aplicar o lacre novo';
      else if (s.restraintReleased && !s.newSealApplied) order = 'Ordem errada: só solte a trava depois de fechar e lacrar o baú';
      else if (s.chocksRemoved && !s.restraintReleased) order = 'Ordem errada: solte a trava de doca antes de recolher os calços';
      else if (s.keyReturned && (!s.restraintReleased || !s.chocksRemoved)) order = 'Ordem errada: a chave só volta ao motorista depois de soltar a trava e recolher os calços';
      const ok = done === 5 && !fast && !order;
      const reason = order || (firstFail
        ? firstFail[1]
        : (fast ? `Velocidade de saída acima de 10 km/h (${s.exitSpeedKmh} km/h) [CONFIRMAR]` : ''));
      return {
        ok,
        status: ok ? 'ok' : 'blocked',
        reason,
        orderError: !!order,
        readout: `Liberação ${done}/5 · Semáforo VERMELHO · Saída ${s.exitSpeedKmh} km/h`
      };
    }

    default:
      return { ok: true, status: 'ok', reason: '', readout: '' };
  }
}

/**
 * Helper que preenche os critérios de uma etapa para facilitar demonstração/testes rápidos
 */
export function completeStepCriteria(state, stepId) {
  switch (stepId) {
    case 1:
      state.step1 = { tires: true, brakes: true, lights: true, tachograph: true, extinguisher: true, chocksOnBoard: true };
      break;
    case 2:
      state.step2 = { speedKmh: 76, followingSec: 3.6 };
      break;
    case 3:
      state.step3 = { drivenMinutes: 330, pauseTaken: true };
      break;
    case 4:
      state.step4 = { yardSpeedKmh: 8, crosswalkClear: true, correctLane: true };
      break;
    case 5:
      state.step5 = { distanceToBumperM: 0.0, reverseAligned: true };
      break;
    case 6:
      state.step6 = { parkingBrake: true, engineOff: true, keyInCabinet: true, chocksPlaced: true, dockRestraint: true };
      break;
    case 7:
      state.step7 = { ...state.step7, sealChecked: true, doorsOpenPct: 100, rampDeployedPct: 100 };
      break;
    case 8:
      state.step8 = { ...state.step8, lashingInspected: true, damagedSegregated: true };
      break;
    case 9:
      state.step9 = { palletsRemoved: 28, forkHeightCm: 12, forkLoadKg: 1150, insideSpeedKmh: 5, exclusionClear: true };
      break;
    case 10:
      state.step10 = { zoneFrontTons: 8.2, zoneMidTons: 7.4, zoneRearTons: 7.2, heaviestAtBottom: true, loadedPallets: 28 };
      break;
    case 11:
      state.step11 = { strapsSecured: 7, strapsRequired: 7, cornerProtectors: true };
      break;
    case 12:
      state.step12 = { ...state.step12, doorsClosed: true, newSealApplied: true, restraintReleased: true, chocksRemoved: true, keyReturned: true, exitSpeedKmh: 8 };
      break;
  }
}

export function createStore(allowedSteps = null) {
  const stepList = allowedSteps || STEP_DEFS.map((s) => s.id);
  const state = createInitialState(stepList[0]);
  const listeners = new Set();

  function notify() {
    listeners.forEach((fn) => fn(state));
  }

  return {
    getState: () => state,
    getAllowedSteps: () => stepList,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    mutate(fn) {
      fn(state);
      const gate = evaluateStepGate(state, state.currentStep);
      if (gate.ok) state.lockReason = '';
      notify();
    },
    toggleErrorMode(val) {
      state.errorMode = typeof val === 'boolean' ? val : !state.errorMode;
      notify();
    },
    tryNext() {
      const idx = stepList.indexOf(state.currentStep);
      const gate = evaluateStepGate(state, state.currentStep);
      if (!gate.ok) {
        state.lockReason = gate.reason;
        notify();
        return { moved: false, reason: gate.reason };
      }
      state.lockReason = '';
      if (idx >= 0 && idx < stepList.length - 1) {
        state.currentStep = stepList[idx + 1];
        state.errorMode = false;
        notify();
        return { moved: true, step: state.currentStep };
      }
      notify();
      return { moved: false, reason: 'Última etapa concluída.' };
    },
    prev() {
      const idx = stepList.indexOf(state.currentStep);
      if (idx > 0) {
        state.currentStep = stepList[idx - 1];
        state.errorMode = false;
        state.lockReason = '';
        notify();
        return { moved: true, step: state.currentStep };
      }
      return { moved: false };
    },
    goToStep(targetStep, force = false) {
      if (!stepList.includes(targetStep)) return { moved: false, reason: 'Etapa fora desta fase.' };
      if (!force && targetStep > state.currentStep) {
        const gate = evaluateStepGate(state, state.currentStep);
        if (!gate.ok) {
          state.lockReason = gate.reason;
          notify();
          return { moved: false, reason: gate.reason };
        }
      }
      state.currentStep = targetStep;
      state.errorMode = false;
      state.lockReason = '';
      notify();
      return { moved: true, step: targetStep };
    }
  };
}
