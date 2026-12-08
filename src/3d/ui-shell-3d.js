/**
 * src/3d/ui-shell-3d.js — Experiência 3D Animada e Didática do POP Imediato
 * Inclui controles de câmera 3D, corte longitudinal (cutaway), modo Tour Guiado,
 * callouts 3D sincronizados, cartão didático "Por que importa?" e portões de segurança.
 */

import { STEP_DEFS, evaluateStepGate, completeStepCriteria, computeAxleMetrics } from '../core/state.js';
import { createScene3D } from './scene3d.js';

const PHASES_META = [
  { id: 'A', label: 'Fase A · Direção segura', file: 'fase-a.html', steps: [1, 2, 3] },
  { id: 'B', label: 'Fase B · Chegada e docagem', file: 'fase-b.html', steps: [4, 5, 6, 7] },
  { id: 'C', label: 'Fase C · Descarga', file: 'fase-c.html', steps: [8, 9] },
  { id: 'D', label: 'Fase D · Carregamento e saída', file: 'fase-d.html', steps: [10, 11, 12] }
];

const DIDACTIC_WHY = {
  1: 'Um defeito simples em pneus, freios ou falta de calços interrompe a viagem ou impede o travamento seguro na doca.',
  2: 'Uma carreta carregada precisa de 3x mais espaço de frenagem que um carro. Manter ≥ 3 s evita colisões e deslocamento da carga.',
  3: 'Fadiga reduz reflexos em até 40%. A pausa obrigatória protege o motorista, a carga e cumpre a legislação de jornada.',
  4: 'No pátio há pedestres, empilhadeiras e outras carretas em manobra. Velocidade reduzida (≤ 10 km/h) garante parada imediata.',
  5: 'A zona traseira da carreta é ponto cego. Alinhamento pelas guias e área livre evitam prensamento e danos à vedação.',
  6: 'A empilhadeira exerce toneladas de empuxo ao entrar no baú. Sem calços, trava e chave retida, a carreta desliza e a rampa cai em vão.',
  7: 'Conferir o lacre garante rastreabilidade; abrir 100% das portas antes da rampa evita colisão do lábio metálico.',
  8: 'Segregar avarias antes da descarga em série impede queda de caixas sobre a rampa e contaminação do estoque bom.',
  9: 'Garfos baixos (≤ 15 cm) mantêm o centro de gravidade estável e evitam choque com o pórtico da doca e tombamento lateral.',
  10: 'Distribuir o peso do fundo para a porta mantém os eixos no limite legal, evita desgaste prematuro e melhora a frenagem.',
  11: 'Cintas catracadas com cantoneiras impedem tombamento da pilha em curvas e frenagens, sem esmagar as caixas.',
  12: 'A sequência inversa (fechar → lacrar → destravar → recolher calços → devolver chave) impede saída prematura com trava engatada.'
};

function renderControlsForStep(state) {
  const step = state.currentStep;
  switch (step) {
    case 1: {
      const s = state.step1;
      const items = [
        ['tires', 'Pneus calibrados e sulcos OK'],
        ['brakes', 'Freios de serviço e estacionamento OK'],
        ['lights', 'Faróis, setas e luz de freio OK'],
        ['tachograph', 'Tacógrafo aferido e disco/fita OK'],
        ['extinguisher', 'Extintor carregado e lacrado'],
        ['chocksOnBoard', '2 calços de roda a bordo']
      ];
      return items.map(([k, lbl]) => `
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step1.${k}" ${s[k] ? 'checked' : ''}/>
          <span>${lbl}</span>
        </label>`).join('');
    }
    case 2: {
      const s = state.step2;
      return `
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Velocidade</span><span>${s.speedKmh} km/h</span></div>
          <input type="range" min="40" max="100" step="2" value="${s.speedKmh}" data-range="step2.speedKmh"/>
        </div>
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Distância do veículo à frente</span><span>${s.followingSec.toFixed(1)} s</span></div>
          <input type="range" min="1.2" max="5.0" step="0.2" value="${s.followingSec}" data-range="step2.followingSec"/>
        </div>`;
    }
    case 3: {
      const s = state.step3;
      const h = Math.floor(s.drivenMinutes / 60);
      const m = String(s.drivenMinutes % 60).padStart(2, '0');
      return `
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Direção contínua</span><span>${h}h${m}</span></div>
          <input type="range" min="60" max="360" step="15" value="${s.drivenMinutes}" data-range="step3.drivenMinutes"/>
        </div>
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step3.pauseTaken" ${s.pauseTaken ? 'checked' : ''}/>
          <span>Pausa obrigatória (30 min) realizada</span>
        </label>`;
    }
    case 4: {
      const s = state.step4;
      return `
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Velocidade no pátio</span><span>${s.yardSpeedKmh} km/h</span></div>
          <input type="range" min="4" max="25" step="1" value="${s.yardSpeedKmh}" data-range="step4.yardSpeedKmh"/>
        </div>
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step4.crosswalkClear" ${s.crosswalkClear ? 'checked' : ''}/>
          <span>Faixa de pedestres livre</span>
        </label>
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step4.correctLane" ${s.correctLane ? 'checked' : ''}/>
          <span>Sentido de circulação respeitado</span>
        </label>`;
    }
    case 5: {
      const s = state.step5;
      return `
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Distância até o batente</span><span>${s.distanceToBumperM.toFixed(1)} m</span></div>
          <input type="range" min="0" max="5.0" step="0.5" value="${s.distanceToBumperM}" data-range="step5.distanceToBumperM"/>
        </div>
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step5.reverseAligned" ${s.reverseAligned ? 'checked' : ''}/>
          <span>Carreta alinhada às guias da doca</span>
        </label>`;
    }
    case 6: {
      const s = state.step6;
      const items = [
        ['parkingBrake', 'Freio de estacionamento puxado'],
        ['engineOff', 'Motor desligado'],
        ['keyInCabinet', 'Chave guardada no claviculário'],
        ['chocksPlaced', '2 calços de roda posicionados'],
        ['dockRestraint', 'Trava de doca engatada']
      ];
      return items.map(([k, lbl]) => `
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step6.${k}" ${s[k] ? 'checked' : ''}/>
          <span>${lbl}</span>
        </label>`).join('');
    }
    case 7: {
      const s = state.step7;
      return `
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step7.sealChecked" ${s.sealChecked ? 'checked' : ''}/>
          <span>Lacre ${s.sealNumber} conferido</span>
        </label>
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Abertura das portas (3D)</span><span>${s.doorsOpenPct}%</span></div>
          <input type="range" min="0" max="100" step="10" value="${s.doorsOpenPct}" data-range="step7.doorsOpenPct"/>
        </div>
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Rampa niveladora (3D)</span><span>${s.rampDeployedPct}%</span></div>
          <input type="range" min="0" max="100" step="10" value="${s.rampDeployedPct}" data-range="step7.rampDeployedPct"/>
        </div>`;
    }
    case 8: {
      const s = state.step8;
      return `
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step8.lashingInspected" ${s.lashingInspected ? 'checked' : ''}/>
          <span>Amarração interna inspecionada</span>
        </label>
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step8.damagedSegregated" ${s.damagedSegregated ? 'checked' : ''}/>
          <span>Mover paletes avariados para segregação</span>
        </label>`;
    }
    case 9: {
      const s = state.step9;
      return `
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Paletes retirados</span><span>${s.palletsRemoved}/28</span></div>
          <input type="range" min="0" max="28" step="2" value="${s.palletsRemoved}" data-range="step9.palletsRemoved"/>
        </div>
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Altura dos garfos</span><span>${s.forkHeightCm} cm</span></div>
          <input type="range" min="5" max="60" step="1" value="${s.forkHeightCm}" data-range="step9.forkHeightCm"/>
        </div>
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Carga no garfo (nom. 2.000 kg)</span><span>${s.forkLoadKg} kg</span></div>
          <input type="range" min="400" max="2400" step="50" value="${s.forkLoadKg}" data-range="step9.forkLoadKg"/>
        </div>
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step9.exclusionClear" ${s.exclusionClear ? 'checked' : ''}/>
          <span>Zona de exclusão livre</span>
        </label>`;
    }
    case 10: {
      const s = state.step10;
      const m = computeAxleMetrics(s);
      return `
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Carga fundo / dianteira</span><span>${Number(s.zoneFrontTons).toFixed(1)} t</span></div>
          <input type="range" min="2" max="14" step="0.4" value="${s.zoneFrontTons}" data-range="step10.zoneFrontTons"/>
        </div>
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Carga centro do baú</span><span>${Number(s.zoneMidTons).toFixed(1)} t</span></div>
          <input type="range" min="2" max="14" step="0.4" value="${s.zoneMidTons}" data-range="step10.zoneMidTons"/>
        </div>
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Carga porta / traseira</span><span>${Number(s.zoneRearTons).toFixed(1)} t</span></div>
          <input type="range" min="2" max="18" step="0.4" value="${s.zoneRearTons}" data-range="step10.zoneRearTons"/>
        </div>
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step10.heaviestAtBottom" ${s.heaviestAtBottom ? 'checked' : ''}/>
          <span>Paletes mais pesados embaixo (${m.totalTons} t)</span>
        </label>
        <div class="axle-mini-grid">
          ${m.axles.map((a) => `<div class="axle-chip ${a.over ? 'over' : 'ok'}" data-part="chassis_axle_gauge" data-axle="${a.id}" data-over="${a.over}"><strong>${a.label}</strong><span>${a.tons.toFixed(1)}t / ${a.limit}t</span></div>`).join('')}
        </div>`;
    }
    case 11: {
      const s = state.step11;
      return `
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Pontos amarrados</span><span>${s.strapsSecured}/${s.strapsRequired}</span></div>
          <input type="range" min="0" max="${s.strapsRequired}" step="1" value="${s.strapsSecured}" data-range="step11.strapsSecured"/>
        </div>
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step11.cornerProtectors" ${s.cornerProtectors ? 'checked' : ''}/>
          <span>Cantoneiras instaladas em todas as quinas</span>
        </label>`;
    }
    case 12: {
      const s = state.step12;
      const items = [
        ['doorsClosed', 'Portas do baú fechadas'],
        ['newSealApplied', `Lacre novo ${s.newSealNumber} aplicado`],
        ['restraintReleased', 'Trava de doca solta'],
        ['chocksRemoved', '2 calços recolhidos'],
        ['keyReturned', 'Chave devolvida ao motorista']
      ];
      return items.map(([k, lbl]) => `
        <label class="ctrl-check">
          <input type="checkbox" data-bind="step12.${k}" ${s[k] ? 'checked' : ''}/>
          <span>${lbl}</span>
        </label>`).join('') + `
        <div class="ctrl-slider">
          <div class="ctrl-slider-head"><span>Velocidade de saída</span><span>${s.exitSpeedKmh} km/h</span></div>
          <input type="range" min="4" max="20" step="1" value="${s.exitSpeedKmh}" data-range="step12.exitSpeedKmh"/>
        </div>`;
    }
    default:
      return '';
  }
}

export function mountExplainerApp3D({ rootEl, store, activePage = 'index' }) {
  rootEl.innerHTML = `
    <div class="app-shell">
      <header class="header-card">
        <div class="brand-block">
          <span class="brand-eyebrow">Imediato · Simulador 3D Didático do POP</span>
          <h1 class="brand-title">Direção segura, carga e descarga de caminhões</h1>
          <p class="brand-tip">Arraste a cena 3D para girar, use o scroll para zoom e as teclas ← → para navegar. Cada etapa só libera a próxima com o critério cumprido.</p>
        </div>
        <div class="header-right">
          <nav class="phase-nav" aria-label="Navegação por fases">
            <a class="phase-link ${activePage === 'index' ? 'active' : ''}" href="index.html">POP Completo 3D</a>
            ${PHASES_META.map((p) => `<a class="phase-link ${activePage === p.id ? 'active' : ''}" href="${p.file}">Fase ${p.id}</a>`).join('')}
          </nav>
        </div>
      </header>

      <div class="main-grid">
        <section class="stage-card">
          <div class="stage-topbar">
            <span class="stage-step-title" id="stage-step-title"></span>
            <span class="live-pill" id="live-readout-pill"></span>
          </div>
          <div class="viewport-wrap viewport-3d-wrap">
            <div class="canvas-3d-host" id="scene-3d-host"></div>
            <div class="overlay-3d" id="overlay-3d"></div>
            <div class="toolbar-3d">
              <button type="button" class="t3d-btn active" data-cam="auto">Ângulo da Etapa</button>
              <button type="button" class="t3d-btn" data-cam="side">Lateral</button>
              <button type="button" class="t3d-btn" data-cam="top">Topo</button>
              <button type="button" class="t3d-btn" data-cam="dock">Close Doca</button>
              <span class="t3d-sep"></span>
              <button type="button" class="t3d-btn" id="btn-cutaway">Corte 3D</button>
              <button type="button" class="t3d-btn t3d-tour" id="btn-tour">▶ Tour Guiado</button>
            </div>
            <div class="hint-3d">Arraste para girar · Scroll para zoom</div>
          </div>
          <div class="banner-strip lock" id="lock-banner" style="display:none"></div>
          <div class="banner-strip error-mode" id="error-banner" style="display:none"></div>
        </section>

        <aside class="panel-card">
          <div>
            <div class="panel-section-title" id="panel-phase-label"></div>
            <p class="step-desc" id="panel-step-desc"></p>
          </div>
          <div class="didactic-why" id="panel-why"></div>
          <div class="criterion-box" id="panel-criterion"></div>
          <div class="controls-list" id="panel-controls"></div>
          <div class="panel-actions">
            <button type="button" class="btn btn-ok" id="btn-complete-step">Cumprir critério da etapa</button>
            <button type="button" class="btn btn-danger-outline" id="btn-error-mode">Simular erro comum</button>
            <div class="nav-row">
              <button type="button" class="btn" id="btn-prev">← Anterior</button>
              <button type="button" class="btn btn-primary" id="btn-next">Próximo →</button>
            </div>
          </div>
        </aside>
      </div>

      <footer class="timeline-card">
        <div class="timeline-phases" id="timeline-bar"></div>
      </footer>
    </div>
  `;

  const sceneHost = rootEl.querySelector('#scene-3d-host');
  const overlayEl = rootEl.querySelector('#overlay-3d');
  const scene3d = createScene3D(sceneHost, overlayEl);

  const titleEl = rootEl.querySelector('#stage-step-title');
  const pillEl = rootEl.querySelector('#live-readout-pill');
  const lockBannerEl = rootEl.querySelector('#lock-banner');
  const errorBannerEl = rootEl.querySelector('#error-banner');
  const phaseLblEl = rootEl.querySelector('#panel-phase-label');
  const descEl = rootEl.querySelector('#panel-step-desc');
  const whyEl = rootEl.querySelector('#panel-why');
  const critEl = rootEl.querySelector('#panel-criterion');
  const controlsEl = rootEl.querySelector('#panel-controls');
  const btnComplete = rootEl.querySelector('#btn-complete-step');
  const btnError = rootEl.querySelector('#btn-error-mode');
  const btnPrev = rootEl.querySelector('#btn-prev');
  const btnNext = rootEl.querySelector('#btn-next');
  const btnCutaway = rootEl.querySelector('#btn-cutaway');
  const btnTour = rootEl.querySelector('#btn-tour');
  const timelineEl = rootEl.querySelector('#timeline-bar');
  const camButtons = rootEl.querySelectorAll('[data-cam]');

  const allowedSteps = store.getAllowedSteps();
  let tourTimer = null;

  function stopTour() {
    if (tourTimer) {
      clearInterval(tourTimer);
      tourTimer = null;
      btnTour.textContent = '▶ Tour Guiado';
      btnTour.classList.remove('active');
    }
  }

  function startTour() {
    stopTour();
    btnTour.textContent = '⏸ Pausar Tour';
    btnTour.classList.add('active');
    let phaseTick = 0;
    tourTimer = setInterval(() => {
      const st = store.getState();
      if (phaseTick % 2 === 0) {
        store.mutate((s) => completeStepCriteria(s, s.currentStep));
      } else {
        const idx = allowedSteps.indexOf(st.currentStep);
        if (idx < allowedSteps.length - 1) {
          store.tryNext();
        } else {
          stopTour();
        }
      }
      phaseTick++;
    }, 2400);
  }

  function render() {
    const state = store.getState();
    const stepDef = STEP_DEFS.find((s) => s.id === state.currentStep);
    const gate = evaluateStepGate(state, state.currentStep);

    titleEl.textContent = stepDef.title;
    pillEl.textContent = `${gate.ok ? '● LIBERADO' : '● BLOQUEADO'} · ${gate.readout}`;
    pillEl.className = `live-pill ${gate.status}`;

    phaseLblEl.textContent = stepDef.phaseTitle;
    descEl.textContent = stepDef.summary;
    whyEl.innerHTML = `<strong>Por que isso importa:</strong> ${DIDACTIC_WHY[state.currentStep] || ''}`;
    critEl.textContent = `Critério de liberação: ${stepDef.criterion}`;
    critEl.className = `criterion-box ${gate.ok ? 'ok' : ''}`;

    if (state.lockReason) {
      lockBannerEl.style.display = 'flex';
      lockBannerEl.innerHTML = `<span><strong>Etapa travada:</strong> ${state.lockReason}</span>`;
    } else {
      lockBannerEl.style.display = 'none';
    }

    if (state.errorMode) {
      errorBannerEl.style.display = 'flex';
      errorBannerEl.innerHTML = `<span><strong>${stepDef.errorTitle}:</strong> ${stepDef.errorDesc}</span>`;
      btnError.classList.add('active');
      btnError.textContent = 'Sair do modo Erro comum';
    } else {
      errorBannerEl.style.display = 'none';
      btnError.classList.remove('active');
      btnError.textContent = 'Simular erro comum';
    }

    controlsEl.innerHTML = renderControlsForStep(state);

    controlsEl.querySelectorAll('input[data-bind]').forEach((input) => {
      input.addEventListener('change', (e) => {
        stopTour();
        const [ns, key] = e.target.dataset.bind.split('.');
        store.mutate((st) => { st[ns][key] = e.target.checked; });
      });
    });

    controlsEl.querySelectorAll('input[data-range]').forEach((input) => {
      input.addEventListener('input', (e) => {
        stopTour();
        const [ns, key] = e.target.dataset.range.split('.');
        store.mutate((st) => { st[ns][key] = Number(e.target.value); });
      });
    });

    const idx = allowedSteps.indexOf(state.currentStep);
    btnPrev.disabled = idx <= 0;
    btnNext.textContent = idx === allowedSteps.length - 1 ? 'Etapa final ✓' : 'Próximo →';

    timelineEl.innerHTML = PHASES_META.map((phase) => {
      const buttons = phase.steps.map((sid) => {
        const sd = STEP_DEFS.find((x) => x.id === sid);
        const isAllowed = allowedSteps.includes(sid);
        const isCurrent = sid === state.currentStep;
        const g = evaluateStepGate(state, sid);
        const cls = [
          'step-btn',
          isCurrent ? 'current' : '',
          !isCurrent && g.ok && isAllowed ? 'passed' : '',
          !isAllowed ? 'disabled' : ''
        ].filter(Boolean).join(' ');
        return `<button type="button" class="${cls}" data-step="${sid}" ${!isAllowed ? 'disabled' : ''}>
          <span class="step-num">${sid}</span>
          <span>${sd.shortName}</span>
        </button>`;
      }).join('');
      return `<div class="phase-group">
        <div class="phase-group-label">${phase.label}</div>
        <div class="phase-steps-row">${buttons}</div>
      </div>`;
    }).join('');

    timelineEl.querySelectorAll('button[data-step]').forEach((b) => {
      b.addEventListener('click', () => {
        stopTour();
        store.goToStep(Number(b.dataset.step));
      });
    });

    scene3d.syncFromState(state, false);
  }

  camButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      camButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      scene3d.setCameraPreset(btn.dataset.cam, store.getState().currentStep);
    });
  });

  btnCutaway.addEventListener('click', () => {
    const next = !scene3d.getForceCutaway();
    scene3d.setForceCutaway(next);
    btnCutaway.classList.toggle('active', next);
  });

  btnTour.addEventListener('click', () => {
    if (tourTimer) stopTour();
    else startTour();
  });

  btnComplete.addEventListener('click', () => {
    stopTour();
    store.mutate((st) => completeStepCriteria(st, st.currentStep));
  });

  btnError.addEventListener('click', () => {
    stopTour();
    store.toggleErrorMode();
  });

  btnPrev.addEventListener('click', () => { stopTour(); store.prev(); });
  btnNext.addEventListener('click', () => { stopTour(); store.tryNext(); });

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); stopTour(); store.tryNext(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); stopTour(); store.prev(); }
  });

  store.subscribe(render);
  render();

  window.__IMEDIATO_APP__ = {
    store,
    scene3d,
    evaluateStepGate: (sid) => evaluateStepGate(store.getState(), sid),
    completeStep: (sid) => store.mutate((st) => completeStepCriteria(st, sid ?? st.currentStep)),
    goToStep: (sid, force = false) => store.goToStep(sid, force),
    tryNext: () => store.tryNext(),
    setErrorMode: (v) => store.toggleErrorMode(v),
    snapNow: () => scene3d.snapNow()
  };
}
