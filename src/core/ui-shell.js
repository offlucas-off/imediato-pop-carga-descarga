/**
 * Shell interativo unificado — renderiza o cartão Imediato, viewport SVG + WebGL,
 * controles por etapa, modo "Erro comum", barra de etapas (12 passos / 4 fases)
 * e navegação por botões e teclado (← →).
 */

import { STEP_DEFS, evaluateStepGate, completeStepCriteria, computeAxleMetrics } from './state.js';
import { createWebGLLightLayer } from './webgl-lights.js';
import { svgDefs } from './iso.js';

const PHASES_META = [
  { id: 'A', label: 'Fase A · Direção segura', file: 'fase-a.html', steps: [1, 2, 3] },
  { id: 'B', label: 'Fase B · Chegada e docagem', file: 'fase-b.html', steps: [4, 5, 6, 7] },
  { id: 'C', label: 'Fase C · Descarga', file: 'fase-c.html', steps: [8, 9] },
  { id: 'D', label: 'Fase D · Carregamento e saída', file: 'fase-d.html', steps: [10, 11, 12] }
];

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
        </label>`;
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

export function mountExplainerApp({ rootEl, store, renderPhaseScene, activePage = 'index' }) {
  rootEl.innerHTML = `
    <div class="app-shell">
      <header class="header-card">
        <div class="brand-block">
          <span class="brand-eyebrow">Imediato · POP Operacional</span>
          <h1 class="brand-title">Direção segura, carga e descarga de caminhões</h1>
          <p class="brand-tip">Use as teclas ← →, os botões ou a barra de etapas. Cada passo só libera o próximo com o critério de segurança cumprido.</p>
        </div>
        <div class="header-right">
          <nav class="phase-nav" aria-label="Navegação por fases">
            <a class="phase-link ${activePage === 'index' ? 'active' : ''}" href="index.html">POP Completo</a>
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
          <div class="viewport-wrap">
            <svg class="viewport-svg" id="scene-svg" viewBox="0 0 1200 680" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Diagrama isométrico operacional"></svg>
            <canvas class="viewport-webgl" id="webgl-lights" width="1200" height="680"></canvas>
          </div>
          <div class="banner-strip lock" id="lock-banner" style="display:none"></div>
          <div class="banner-strip error-mode" id="error-banner" style="display:none"></div>
        </section>

        <aside class="panel-card">
          <div>
            <div class="panel-section-title" id="panel-phase-label"></div>
            <p class="step-desc" id="panel-step-desc"></p>
          </div>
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

  const svgEl = rootEl.querySelector('#scene-svg');
  const canvasEl = rootEl.querySelector('#webgl-lights');
  const webgl = createWebGLLightLayer(canvasEl, 1200, 680);

  const titleEl = rootEl.querySelector('#stage-step-title');
  const pillEl = rootEl.querySelector('#live-readout-pill');
  const lockBannerEl = rootEl.querySelector('#lock-banner');
  const errorBannerEl = rootEl.querySelector('#error-banner');
  const phaseLblEl = rootEl.querySelector('#panel-phase-label');
  const descEl = rootEl.querySelector('#panel-step-desc');
  const critEl = rootEl.querySelector('#panel-criterion');
  const controlsEl = rootEl.querySelector('#panel-controls');
  const btnComplete = rootEl.querySelector('#btn-complete-step');
  const btnError = rootEl.querySelector('#btn-error-mode');
  const btnPrev = rootEl.querySelector('#btn-prev');
  const btnNext = rootEl.querySelector('#btn-next');
  const timelineEl = rootEl.querySelector('#timeline-bar');

  const allowedSteps = store.getAllowedSteps();

  function render() {
    const state = store.getState();
    const stepDef = STEP_DEFS.find((s) => s.id === state.currentStep);
    const gate = evaluateStepGate(state, state.currentStep);

    titleEl.textContent = stepDef.title;
    pillEl.textContent = `${gate.ok ? '● LIBERADO' : '● BLOQUEADO'} · ${gate.readout}`;
    pillEl.className = `live-pill ${gate.status}`;

    phaseLblEl.textContent = stepDef.phaseTitle;
    descEl.textContent = stepDef.summary;
    critEl.textContent = `Critério de liberação: ${stepDef.criterion}`;
    critEl.className = `criterion-box ${gate.ok ? 'ok' : ''}`;

    // Lock banner
    if (state.lockReason) {
      lockBannerEl.style.display = 'flex';
      lockBannerEl.innerHTML = `<span><strong>Etapa travada:</strong> ${state.lockReason}</span>`;
    } else {
      lockBannerEl.style.display = 'none';
    }

    // Error mode banner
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

    // Controls
    controlsEl.innerHTML = renderControlsForStep(state);

    // Bind checkboxes & ranges
    controlsEl.querySelectorAll('input[data-bind]').forEach((input) => {
      input.addEventListener('change', (e) => {
        const [ns, key] = e.target.dataset.bind.split('.');
        store.mutate((st) => {
          st[ns][key] = e.target.checked;
        });
      });
    });

    controlsEl.querySelectorAll('input[data-range]').forEach((input) => {
      input.addEventListener('input', (e) => {
        const [ns, key] = e.target.dataset.range.split('.');
        store.mutate((st) => {
          st[ns][key] = Number(e.target.value);
        });
      });
    });

    // Prev / Next buttons state
    const idx = allowedSteps.indexOf(state.currentStep);
    btnPrev.disabled = idx <= 0;
    btnNext.textContent = idx === allowedSteps.length - 1 ? 'Etapa final ✓' : 'Próximo →';

    // Timeline bar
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
        store.goToStep(Number(b.dataset.step));
      });
    });

    // Render SVG isometric scene + WebGL light emitters
    const sceneResult = renderPhaseScene(state);
    svgEl.innerHTML = `${svgDefs()}${sceneResult.svg}`;
    webgl.setLights(sceneResult.lights || [], state.reducedMotion);
  }

  btnComplete.addEventListener('click', () => {
    store.mutate((st) => completeStepCriteria(st, st.currentStep));
  });

  btnError.addEventListener('click', () => {
    store.toggleErrorMode();
  });

  btnPrev.addEventListener('click', () => store.prev());
  btnNext.addEventListener('click', () => store.tryNext());

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      store.tryNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      store.prev();
    }
  });

  store.subscribe(render);
  render();

  // Expõe API limpa para scripts de verificação automatizada (verify.mjs)
  window.__IMEDIATO_APP__ = {
    store,
    evaluateStepGate: (sid) => evaluateStepGate(store.getState(), sid),
    completeStep: (sid) => store.mutate((st) => completeStepCriteria(st, sid ?? st.currentStep)),
    goToStep: (sid, force = false) => store.goToStep(sid, force),
    tryNext: () => store.tryNext(),
    setErrorMode: (v) => store.toggleErrorMode(v)
  };
}
