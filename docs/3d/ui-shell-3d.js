/**
 * src/3d/ui-shell-3d.js — Simulador 3D didático do POP Imediato.
 *
 * Ciclo de ensino de cada etapa:
 *   objetivo → tarefas na ordem (cada uma com dica e foco na peça da cena 3D)
 *   → retorno imediato a cada ação (certo, falta, ordem errada)
 *   → portão de segurança → próxima etapa.
 * Abertura com a missão da página, fechamento com resumo e regras de ouro.
 * "Mostrar como se faz" e "Ver demonstração" ensinam fazendo, passo a passo, sem pular a leitura.
 */

import { STEP_DEFS, evaluateStepGate, completeStepCriteria, computeAxleMetrics, createInitialState } from '../core/state.js';
import { createScene3D } from './scene3d.js';

const PHASES_META = [
  { id: 'A', label: 'Fase A · Direção segura', file: 'fase-a.html', steps: [1, 2, 3] },
  { id: 'B', label: 'Fase B · Chegada e docagem', file: 'fase-b.html', steps: [4, 5, 6, 7] },
  { id: 'C', label: 'Fase C · Descarga', file: 'fase-c.html', steps: [8, 9] },
  { id: 'D', label: 'Fase D · Carregamento e saída', file: 'fase-d.html', steps: [10, 11, 12] }
];

const DIDACTIC_WHY = {
  1: 'Um defeito simples em pneus, freios ou a falta dos calços interrompe a viagem ou impede o travamento seguro na doca.',
  2: 'Uma carreta carregada precisa de muito mais espaço para parar do que um carro. Manter distância dá tempo de reagir e frear sem deslocar a carga.',
  3: 'O cansaço deixa os reflexos mais lentos. A pausa protege o motorista e a carga e cumpre a lei da jornada.',
  4: 'No pátio há pedestres, empilhadeiras e outras carretas manobrando. Devagar, dá para parar na hora.',
  5: 'A traseira da carreta é ponto cego. Alinhar pelas guias e manter a área livre evita prensamento e dano à vedação.',
  6: 'A empilhadeira empurra a carreta a cada entrada no baú. Sem calços, trava e chave retida, a carreta pode andar e a rampa fica em vão.',
  7: 'Conferir o lacre garante a rastreabilidade. Abrir 100% das portas antes da rampa evita que o lábio de metal bata na folha.',
  8: 'Separar o que está avariado antes de descarregar evita queda de caixas na rampa e mistura com o estoque bom.',
  9: 'Garfos baixos mantêm o centro de gravidade estável e evitam choque com o pórtico da doca e tombamento.',
  10: 'Distribuir o peso do fundo para a porta mantém cada eixo no limite, evita desgaste e melhora a frenagem.',
  11: 'Cintas catracadas com cantoneiras seguram a pilha em curvas e freadas, sem esmagar as caixas.',
  12: 'A ordem inversa (fechar, lacrar, destravar, recolher calços, devolver a chave) impede sair com a trava engatada.'
};

const REGRA_DE_OURO = {
  1: 'Checklist 6 de 6 antes de dar a partida.',
  2: 'Até 80 km/h e pelo menos 3 s do veículo da frente [CONFIRMAR].',
  3: 'Passou de 5h30 dirigindo, pausa de 30 min [CONFIRMAR].',
  4: 'No pátio: até 10 km/h, mão certa e pedestre primeiro [CONFIRMAR].',
  5: 'Alinhe pelas guias e encoste devagar no batente.',
  6: 'Freio, motor, chave no claviculário, calços e só então a trava.',
  7: 'Lacre conferido, portas 100% e só então a rampa.',
  8: 'Avariado vai para a segregação antes da descarga.',
  9: 'Garfos baixos (até 15 cm), até 2.000 kg e zona livre [CONFIRMAR].',
  10: 'Pesado embaixo e todos os eixos no limite [CONFIRMAR].',
  11: 'Todos os pontos amarrados, com cantoneiras [CONFIRMAR].',
  12: 'Fechar, lacrar, destravar, recolher calços, devolver a chave e sair devagar.'
};

const MISSAO = {
  index: 'levar a carga com segurança, da estrada até a saída da doca',
  A: 'sair com o caminhão em ordem e dirigir com segurança até o cliente',
  B: 'entrar no pátio e deixar a carreta encostada, travada e aberta na doca',
  C: 'descarregar com segurança, separando o que chegou avariado',
  D: 'carregar, amarrar e liberar a carreta para a estrada'
};

const fmt1 = (v) => Number(v).toFixed(1).replace('.', ',');
const hhmm = (min) => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;

/**
 * Tarefas de cada etapa. Cada uma: onde mexer (bind), o que mostrar na cena (foco),
 * a dica curta, quando está certa (ok) e o que dizer quando está certa ou errada.
 */
const TAREFAS = {
  1: [
    { tipo: 'check', bind: 'step1.tires', rotulo: 'Pneus calibrados e sulcos OK', foco: 'rodas', dica: 'Volta completa no conjunto: calibragem, sulco e cortes na banda.', certo: 'Pneus conferidos.' },
    { tipo: 'check', bind: 'step1.brakes', rotulo: 'Freios de serviço e estacionamento OK', foco: 'rodas2', dica: 'Teste o pedal e o freio de estacionamento com o conjunto parado.', certo: 'Freios conferidos.' },
    { tipo: 'check', bind: 'step1.lights', rotulo: 'Faróis, setas e luz de freio OK', foco: 'farois', dica: 'Peça ajuda para ver a luz de freio acender.', certo: 'Luzes conferidas: veja os faróis acesos na cena.' },
    { tipo: 'check', bind: 'step1.tachograph', rotulo: 'Tacógrafo aferido e disco/fita OK', foco: 'cabine', dica: 'Aferição em dia e disco ou fita para a jornada inteira.', certo: 'Tacógrafo pronto para registrar a jornada.' },
    { tipo: 'check', bind: 'step1.extinguisher', rotulo: 'Extintor carregado e lacrado', foco: 'extintor', dica: 'Ponteiro no verde e lacre inteiro.', certo: 'Extintor conferido.' },
    { tipo: 'check', bind: 'step1.chocksOnBoard', rotulo: '2 calços de roda a bordo', foco: 'calcosBordo', dica: 'São eles que vão travar a carreta na doca, na etapa 6.', certo: 'Calços a bordo.' }
  ],
  2: [
    { tipo: 'range', bind: 'step2.speedKmh', rotulo: 'Velocidade', min: 40, max: 100, passo: 2, valor: (v) => `${v} km/h`, foco: 'cabine', dica: 'Referência: até 80 km/h, e sempre abaixo da placa da via.', ok: (v) => v <= 80, certo: 'Velocidade compatível com a via.', errado: 'Acima de 80 km/h: reduza.' },
    { tipo: 'range', bind: 'step2.followingSec', rotulo: 'Distância do veículo à frente', min: 1.2, max: 5, passo: 0.2, valor: (v) => `${fmt1(v)} s`, foco: 'distancia', dica: 'Quando o veículo da frente passar por uma placa, conte: você deve chegar nela só depois de 3 s.', ok: (v) => v >= 3, certo: 'Distância segura: dá tempo de reagir e frear.', errado: 'Menos de 3 s: afaste-se do veículo da frente.' }
  ],
  3: [
    { tipo: 'range', bind: 'step3.drivenMinutes', rotulo: 'Direção contínua (tacógrafo)', min: 60, max: 360, passo: 15, valor: (v) => hhmm(v), foco: 'cabine', dica: 'O tacógrafo mostra quanto tempo você dirigiu sem parar.', ok: (v, st) => v < 330 || st.step3.pauseTaken, certo: 'Jornada dentro do limite de direção contínua.', errado: 'Passou de 5h30 sem pausa: pare para descansar.' },
    { tipo: 'check', bind: 'step3.pauseTaken', rotulo: 'Pausa de 30 min feita e registrada', foco: 'descanso', dica: 'Pare num local seguro, como a área de descanso, e registre a pausa.', certo: 'Pausa feita: reflexos recuperados.' }
  ],
  4: [
    { tipo: 'range', bind: 'step4.yardSpeedKmh', rotulo: 'Velocidade no pátio', min: 4, max: 25, passo: 1, valor: (v) => `${v} km/h`, foco: 'portaria', dica: 'Referência: até 10 km/h, para conseguir parar na hora.', ok: (v) => v <= 10, certo: 'Velocidade de pátio.', errado: 'Rápido demais para o pátio: reduza.' },
    { tipo: 'check', bind: 'step4.crosswalkClear', rotulo: 'Parei e esperei a faixa de pedestres ficar livre', foco: 'faixa', dica: 'Pedestre na faixa tem a vez. Espere ele sair dela.', certo: 'Faixa livre antes de passar.' },
    { tipo: 'check', bind: 'step4.correctLane', rotulo: 'Segui o sentido de circulação do pátio', foco: 'patio', dica: 'Siga as setas e a sinalização do pátio, sem atalhos.', certo: 'Na mão certa.' }
  ],
  5: [
    { tipo: 'check', bind: 'step5.reverseAligned', rotulo: 'Carreta alinhada às guias da doca', foco: 'guias', dica: 'Primeiro alinhe: as guias no piso deixam a carreta reta com a porta da doca.', certo: 'Alinhada. Agora pode recuar até o batente.' },
    { tipo: 'range', bind: 'step5.distanceToBumperM', rotulo: 'Distância até o batente', min: 0, max: 5, passo: 0.5, valor: (v) => `${fmt1(v)} m`, foco: 'batente', dica: 'Ré devagar, pelos espelhos, até encostar sem pancada.', ok: (v) => v <= 0.05, certo: 'Encostada no batente.', errado: 'Ainda falta chegar ao batente.' }
  ],
  6: [
    { tipo: 'check', bind: 'step6.parkingBrake', rotulo: '1. Freio de estacionamento puxado', foco: 'cabine', dica: 'O primeiro bloqueio é sempre o freio.', certo: 'Freio puxado.' },
    { tipo: 'check', bind: 'step6.engineOff', rotulo: '2. Motor desligado', foco: 'cabine', dica: 'Desligue com o freio já puxado.', certo: 'Motor desligado.' },
    { tipo: 'check', bind: 'step6.keyInCabinet', rotulo: '3. Chave guardada no claviculário', foco: 'chave', dica: 'Sem a chave, ninguém tira a carreta durante a operação.', certo: 'Chave no claviculário: veja a luz verde.' },
    { tipo: 'check', bind: 'step6.chocksPlaced', rotulo: '4. Dois calços nas rodas', foco: 'calcos', dica: 'Um calço de cada lado, nas rodas do último eixo.', certo: 'Calços no lugar.' },
    { tipo: 'check', bind: 'step6.dockRestraint', rotulo: '5. Trava de doca engatada', foco: 'trava', dica: 'É o último bloqueio. Com ele, o semáforo fica verde.', certo: 'Trava engatada: semáforo verde.' }
  ],
  7: [
    { tipo: 'check', bind: 'step7.sealChecked', rotulo: (st) => `Lacre ${st.step7.sealNumber} conferido com a nota`, foco: 'lacre', dica: 'Compare o número antes de romper o lacre.', certo: 'Lacre conferido e registrado.' },
    { tipo: 'range', bind: 'step7.doorsOpenPct', rotulo: 'Abertura das portas', min: 0, max: 100, passo: 10, valor: (v) => `${v}%`, foco: 'portas', dica: 'Abra e prenda as duas folhas até o fim.', ok: (v) => v >= 100, certo: 'Portas 100% abertas e presas.', errado: 'Portas ainda não estão totalmente abertas.' },
    { tipo: 'range', bind: 'step7.rampDeployedPct', rotulo: 'Rampa niveladora', min: 0, max: 100, passo: 10, valor: (v) => `${v}%`, foco: 'rampa', dica: 'Só baixe a rampa com as portas 100% abertas.', ok: (v) => v >= 100, certo: 'Rampa apoiada no assoalho do baú.', errado: 'A rampa ainda não está apoiada.' }
  ],
  8: [
    { tipo: 'check', bind: 'step8.lashingInspected', rotulo: 'Amarração interna inspecionada', foco: 'carga', dica: 'Veja se as cintas seguraram a carga durante a viagem.', certo: 'Amarração inspecionada.' },
    { tipo: 'check', bind: 'step8.damagedSegregated', rotulo: 'Paletes avariados levados para a segregação', foco: 'segregacao', dica: 'Os paletes vermelhos vão para a área amarela antes da descarga.', certo: 'Avariados separados: veja os 2 paletes na área de segregação.' }
  ],
  9: [
    { tipo: 'range', bind: 'step9.palletsRemoved', rotulo: 'Paletes retirados', min: 0, max: 28, passo: 2, valor: (v) => `${v}/28`, foco: 'empilhadeira', dica: 'Retire em série, sem pressa, e confira cada palete.', ok: (v) => v >= 28, certo: 'Baú vazio: 28 de 28.', errado: 'Continue a descarga.' },
    { tipo: 'range', bind: 'step9.forkHeightCm', rotulo: 'Altura dos garfos ao andar', min: 5, max: 60, passo: 1, valor: (v) => `${v} cm`, foco: 'garfo', dica: 'Ande com os garfos baixos, até 15 cm do piso.', ok: (v) => v <= 15, certo: 'Garfos baixos: centro de gravidade estável.', errado: 'Garfos altos demais: risco de tombar e de bater no pórtico.' },
    { tipo: 'range', bind: 'step9.forkLoadKg', rotulo: 'Carga no garfo (capacidade 2.000 kg)', min: 400, max: 2400, passo: 50, valor: (v) => `${v.toLocaleString('pt-BR')} kg`, foco: 'garfo', dica: 'Nunca acima da capacidade da placa da empilhadeira.', ok: (v) => v <= 2000, certo: 'Dentro da capacidade.', errado: 'Sobrecarga: a empilhadeira pode tombar para a frente.' },
    { tipo: 'check', bind: 'step9.exclusionClear', rotulo: 'Ninguém na zona de exclusão', foco: 'zona', dica: 'A área hachurada fica vazia enquanto a empilhadeira se move.', certo: 'Zona livre.' }
  ],
  10: [
    { tipo: 'range', bind: 'step10.zoneFrontTons', rotulo: 'Carga no fundo do baú', min: 2, max: 14, passo: 0.4, valor: (v) => `${fmt1(v)} t`, foco: 'zonaFrente', dica: 'O carregamento começa pelo fundo, perto da cabine.', ok: eixosOk, certo: 'Eixos no limite e centro de gravidade na faixa verde.', errado: 'Ainda há eixo no vermelho ou centro de gravidade fora da faixa.' },
    { tipo: 'range', bind: 'step10.zoneMidTons', rotulo: 'Carga no centro do baú', min: 2, max: 14, passo: 0.4, valor: (v) => `${fmt1(v)} t`, foco: 'zonaMeio', dica: 'O centro equilibra o peso entre a tração e os eixos de trás.', ok: eixosOk, certo: 'Eixos no limite e centro de gravidade na faixa verde.', errado: 'Ainda há eixo no vermelho ou centro de gravidade fora da faixa.' },
    { tipo: 'range', bind: 'step10.zoneRearTons', rotulo: 'Carga perto da porta', min: 2, max: 18, passo: 0.4, valor: (v) => `${fmt1(v)} t`, foco: 'zonaPorta', dica: 'Peso demais na porta sobrecarrega os eixos de trás.', ok: eixosOk, certo: 'Eixos no limite e centro de gravidade na faixa verde.', errado: 'Ainda há eixo no vermelho ou centro de gravidade fora da faixa.' },
    { tipo: 'check', bind: 'step10.heaviestAtBottom', rotulo: 'Paletes mais pesados na camada de baixo', foco: 'carga', dica: 'Pesado embaixo deixa o centro de gravidade baixo.', certo: 'Pesados embaixo.' }
  ],
  11: [
    { tipo: 'range', bind: 'step11.strapsSecured', rotulo: 'Pontos amarrados', min: 0, max: 7, passo: 1, valor: (v) => `${v}/7`, foco: 'cintas', dica: 'Uma cinta catracada em cada ponto de amarração.', ok: (v) => v >= 7, certo: 'Todos os pontos amarrados.', errado: 'Ainda há pontos sem cinta.' },
    { tipo: 'check', bind: 'step11.cornerProtectors', rotulo: 'Cantoneiras em todas as quinas', foco: 'cantoneiras', dica: 'A cantoneira espalha a força da cinta e não amassa a caixa.', certo: 'Cantoneiras no lugar.' }
  ],
  12: [
    { tipo: 'check', bind: 'step12.doorsClosed', rotulo: '1. Portas do baú fechadas', foco: 'portas', dica: 'Feche e trave as duas folhas.', certo: 'Portas fechadas.' },
    { tipo: 'check', bind: 'step12.newSealApplied', rotulo: (st) => `2. Lacre novo ${st.step12.newSealNumber} aplicado`, foco: 'lacre', dica: 'Lacre só com as portas já fechadas. Anote o número.', certo: 'Lacre novo aplicado e anotado.' },
    { tipo: 'check', bind: 'step12.restraintReleased', rotulo: '3. Trava de doca solta', foco: 'trava', dica: 'Solte a trava só com o baú fechado e lacrado.', certo: 'Trava solta.' },
    { tipo: 'check', bind: 'step12.chocksRemoved', rotulo: '4. Dois calços recolhidos', foco: 'calcos', dica: 'Recolha os calços depois de soltar a trava.', certo: 'Calços recolhidos.' },
    { tipo: 'check', bind: 'step12.keyReturned', rotulo: '5. Chave devolvida ao motorista', foco: 'chave', dica: 'A chave é a última a sair do claviculário.', certo: 'Chave devolvida: liberado para sair.' },
    { tipo: 'range', bind: 'step12.exitSpeedKmh', rotulo: 'Velocidade de saída', min: 4, max: 20, passo: 1, valor: (v) => `${v} km/h`, foco: 'semaforo', dica: 'Saia devagar: até 10 km/h no pátio.', ok: (v) => v <= 10, certo: 'Saída controlada.', errado: 'Rápido demais para o pátio.' }
  ]
};

function eixosOk(_v, st) {
  const m = computeAxleMetrics(st.step10);
  return !m.anyOver && m.cgBalanced;
}

const ler = (st, bind) => { const [ns, k] = bind.split('.'); return st[ns][k]; };
const gravar = (st, bind, v) => { const [ns, k] = bind.split('.'); st[ns][k] = v; };
const rotuloDe = (t, st) => (typeof t.rotulo === 'function' ? t.rotulo(st) : t.rotulo);
const tarefaOk = (t, st) => (t.tipo === 'check' ? !!ler(st, t.bind) : t.ok(ler(st, t.bind), st));

/** Troca o "[CONFIRMAR ...]" (valor ainda a confirmar no POP oficial) por uma marca discreta. */
function marcar(txt) {
  return String(txt).replace(/\s*\[CONFIRMAR:?\s*([^\]]*)\]\s*(km\/h)?/g, (_m, det) => {
    const t = det ? `Valor de referência a confirmar no POP oficial: ${det}` : 'Valor de referência a confirmar no POP oficial';
    return `<sup class="a-confirmar" tabindex="0" title="${t.replace(/"/g, '&quot;')}">*</sup>`;
  });
}
const limpar = (txt) => String(txt).replace(/\s*\[CONFIRMAR[^\]]*\]\s*(km\/h)?/g, '');

export function mountExplainerApp3D({ rootEl, store, activePage = 'index' }) {
  const allowedSteps = store.getAllowedSteps();
  const fase = PHASES_META.find((p) => p.id === activePage);
  const idxFase = PHASES_META.indexOf(fase);
  const proxFase = idxFase >= 0 ? PHASES_META[idxFase + 1] : null;
  const nomesEtapas = allowedSteps.map((id) => STEP_DEFS.find((s) => s.id === id).shortName);

  rootEl.innerHTML = `
    <div class="app-shell">
      <h1 class="so-leitor">Imediato · Simulador 3D do POP: direção segura, carga e descarga de caminhões</h1>
      <header class="hud hud-topo">
        <span class="brand-eyebrow" aria-hidden="true">Imediato · POP 3D</span>
        <span class="stage-step-title" id="stage-step-title"></span>
        <span class="live-pill" id="live-readout-pill" aria-live="polite"></span>
        <div class="menu-hud menu-fases">
          <button type="button" class="hud-btn" id="btn-fases" aria-expanded="false" aria-controls="phase-nav" aria-label="Trocar de fase (atual: ${activePage === 'index' ? 'POP completo' : `Fase ${activePage}`})"><span class="so-largo">${activePage === 'index' ? 'POP completo' : `Fase ${activePage}`}</span><span class="so-estreito">Fases</span> ▾</button>
          <nav class="phase-nav" id="phase-nav" aria-label="Navegação por fases">
            <a class="phase-link ${activePage === 'index' ? 'active' : ''}" href="index.html">POP completo</a>
            ${PHASES_META.map((p) => `<a class="phase-link ${activePage === p.id ? 'active' : ''}" href="${p.file}">Fase ${p.id}</a>`).join('')}
          </nav>
        </div>
      </header>

      <div class="main-grid">
        <section class="stage-card" aria-label="Cena 3D">
          <div class="viewport-wrap viewport-3d-wrap">
            <div class="canvas-3d-host" id="scene-3d-host"></div>
            <div class="overlay-3d" id="overlay-3d"></div>
            <div class="toolbar-3d hud" role="toolbar" aria-label="Câmera">
              <button type="button" class="hud-btn t3d-menu" id="btn-camera" aria-expanded="false" aria-label="Câmera" title="Câmera">🎥</button>
              <button type="button" class="t3d-btn active" data-cam="auto">Etapa</button>
              <button type="button" class="t3d-btn" data-cam="side">Lateral</button>
              <button type="button" class="t3d-btn" data-cam="top">Topo</button>
              <button type="button" class="t3d-btn" data-cam="dock">Doca</button>
              <button type="button" class="t3d-btn t3d-livre" data-cam="free" title="A câmera fica onde você deixar: gire, mova e aproxime à vontade">🔓 Livre</button>
              <span class="t3d-sep"></span>
              <button type="button" class="t3d-btn" id="btn-cutaway" title="Deixa a parede do baú transparente para ver a carga">Por dentro</button>
              <button type="button" class="t3d-btn t3d-tour" id="btn-tour">▶ Demonstração</button>
            </div>
            <div class="hint-3d">Arraste para girar · role para aproximar</div>
          </div>
        </section>

        <aside class="panel-card" aria-label="Etapa atual">
          <div class="painel-topo">
            <div class="progresso-linha">
              <span class="panel-section-title" id="panel-phase-label"></span>
              <span class="progresso-txt" id="progresso-txt"></span>
              <button type="button" class="painel-recolher" id="btn-recolher" aria-expanded="true" title="Recolher o painel e ver mais da cena">▾</button>
            </div>
            <div class="progresso-barra" aria-hidden="true"><span id="progresso-fill"></span></div>
          </div>

          <div class="objetivo">
            <span class="rotulo-bloco">Objetivo</span>
            <p class="step-desc" id="panel-step-desc"></p>
          </div>

          <div class="tarefas">
            <span class="rotulo-bloco">Suas tarefas <small id="tarefas-cont"></small></span>
            <div class="controls-list" id="panel-controls"></div>
          </div>

          <div class="feedback" id="feedback" role="status" aria-live="polite"></div>

          <details class="didactic-why" id="panel-why-box">
            <summary>Por que isso importa</summary>
            <p id="panel-why"></p>
            <p class="criterio" id="panel-criterion"></p>
          </details>

          <div class="erro-box" id="error-banner" hidden></div>

          <div class="panel-actions">
            <div class="acoes-sec">
              <button type="button" class="btn btn-ghost" id="btn-show-how">Mostrar como se faz</button>
              <button type="button" class="btn btn-ghost btn-ghost-warn" id="btn-error-mode">E se der errado?</button>
            </div>
            <p class="nota-confirmar"><sup class="a-confirmar">*</sup> valor de referência, a confirmar no POP oficial da Imediato.</p>
            <div class="nav-row">
              <button type="button" class="btn" id="btn-prev">← Anterior</button>
              <button type="button" class="btn btn-primary" id="btn-next">Próximo →</button>
            </div>
          </div>
        </aside>
      </div>

      <footer class="timeline-card hud" aria-label="Etapas">
        <div class="timeline-phases" id="timeline-bar"></div>
      </footer>

      <div class="modal-fundo" id="intro-card" role="dialog" aria-modal="true" aria-labelledby="intro-titulo">
        <div class="modal">
          <span class="brand-eyebrow">${fase ? fase.label : 'POP completo · 12 etapas em 4 fases'}</span>
          <h2 id="intro-titulo">Sua missão: ${MISSAO[activePage] || MISSAO.index}</h2>
          <p>Você vai praticar ${allowedSteps.length} etapa${allowedSteps.length > 1 ? 's' : ''} do POP: <strong>${nomesEtapas.join(', ')}</strong>.</p>
          <ol class="como">
            <li><strong>Faça as tarefas</strong> do painel, de cima para baixo.</li>
            <li><strong>Toque numa tarefa</strong>: a câmera vai até a peça certa.</li>
            <li><strong>Errou?</strong> O painel explica o que faltou. A etapa só libera quando tudo está seguro.</li>
          </ol>
          <p class="modal-dica">Arraste a cena para girar; com dois dedos (ou botão direito) você move, e com pinça (ou a roda) aproxima. <strong>🔓 Livre</strong> deixa a câmera onde você quiser. <strong>▾</strong> recolhe o painel; <strong>E se der errado?</strong> mostra o erro comum da etapa.</p>
          <button type="button" class="btn btn-primary btn-grande" id="intro-start">Começar</button>
        </div>
      </div>

      <div class="modal-fundo" id="recap-card" role="dialog" aria-modal="true" aria-labelledby="recap-titulo" hidden>
        <div class="modal">
          <span class="brand-eyebrow">Resumo</span>
          <h2 id="recap-titulo"></h2>
          <div class="recap-numeros" id="recap-numeros"></div>
          <h3>Regras de ouro</h3>
          <ol class="regras" id="recap-regras"></ol>
          <div class="recap-acoes" id="recap-acoes"></div>
        </div>
      </div>
    </div>
  `;

  const $ = (sel) => rootEl.querySelector(sel);
  const sceneHost = $('#scene-3d-host');
  const scene3d = createScene3D(sceneHost, $('#overlay-3d'));

  const titleEl = $('#stage-step-title');
  const pillEl = $('#live-readout-pill');
  const phaseLblEl = $('#panel-phase-label');
  const progTxt = $('#progresso-txt');
  const progFill = $('#progresso-fill');
  const descEl = $('#panel-step-desc');
  const whyEl = $('#panel-why');
  const critEl = $('#panel-criterion');
  const controlsEl = $('#panel-controls');
  const contEl = $('#tarefas-cont');
  const feedbackEl = $('#feedback');
  const errorBoxEl = $('#error-banner');
  const btnShow = $('#btn-show-how');
  const btnError = $('#btn-error-mode');
  const btnPrev = $('#btn-prev');
  const btnNext = $('#btn-next');
  const btnCutaway = $('#btn-cutaway');
  const btnTour = $('#btn-tour');
  const timelineEl = $('#timeline-bar');
  const camButtons = rootEl.querySelectorAll('[data-cam]');
  const introEl = $('#intro-card');
  const recapEl = $('#recap-card');

  // Estatística do aprendizado (vai para o resumo)
  const stats = { bloqueios: 0, ordem: 0, demo: new Set(), errosVistos: new Set() };
  let etapaRenderizada = -1;
  let ultimoRetorno = null;   // { tom, html }
  let demoTimer = null;

  // ---------- retorno ----------
  function retorno(tom, html) {
    ultimoRetorno = { tom, html };
    feedbackEl.className = `feedback fb-${tom}`;
    feedbackEl.innerHTML = html;
  }

  function situacaoDaEtapa(st) {
    const gate = evaluateStepGate(st, st.currentStep);
    if (gate.ok) {
      const ultima = allowedSteps.indexOf(st.currentStep) === allowedSteps.length - 1;
      return { tom: 'ok', html: `<strong>Etapa segura.</strong> ${ultima ? 'Toque em <em>Concluir</em> para ver o resumo.' : 'Toque em <em>Próximo</em> para seguir.'}` };
    }
    if (gate.orderError) return { tom: 'danger', html: `<strong>${marcar(gate.reason.split(':')[0])}:</strong> ${marcar(gate.reason.split(':').slice(1).join(':'))}` };
    return { tom: 'info', html: `<strong>Próximo passo:</strong> ${marcar(gate.reason)}.` };
  }

  // ---------- tarefas ----------
  function montarTarefas(st) {
    const lista = TAREFAS[st.currentStep] || [];
    controlsEl.innerHTML = lista.map((t, i) => {
      const id = `ctl-${st.currentStep}-${i}`;
      const v = ler(st, t.bind);
      const campo = t.tipo === 'check'
        ? `<label class="ctrl-linha" for="${id}"><input id="${id}" type="checkbox" ${v ? 'checked' : ''}/><span class="ctrl-rotulo">${marcar(rotuloDe(t, st))}</span><span class="ctrl-estado" aria-hidden="true"></span></label>`
        : `<label class="ctrl-linha ctrl-range" for="${id}"><span class="ctrl-rotulo">${marcar(rotuloDe(t, st))}</span><span class="ctrl-valor"></span><span class="ctrl-estado" aria-hidden="true"></span></label>
           <input id="${id}" type="range" min="${t.min}" max="${t.max}" step="${t.passo}" value="${v}"/>`;
      return `<div class="ctrl" data-ctrl="${i}" data-foco="${t.foco}">${campo}<p class="ctrl-dica">${marcar(t.dica)}</p></div>`;
    }).join('') + (st.currentStep === 10 ? '<div class="eixos-bloco"><span class="rotulo-bloco">Peso em cada eixo (limite)</span><div class="axle-mini-grid" id="eixos"></div></div>' : '');

    controlsEl.querySelectorAll('.ctrl').forEach((bloco) => {
      const t = lista[Number(bloco.dataset.ctrl)];
      const input = bloco.querySelector('input');
      const focar = (passivo) => {
        controlsEl.querySelectorAll('.ctrl.ativo').forEach((b) => b.classList.remove('ativo'));
        bloco.classList.add('ativo');
        scene3d.focusOn(t.foco, limpar(rotuloDe(t, store.getState())), tarefaOk(t, store.getState()) ? 'ok' : '', { passivo });
      };
      bloco.addEventListener('pointerenter', () => focar(true));   // só passar o mouse: marca a peça sem puxar a câmera
      input.addEventListener('focus', () => focar(false));
      bloco.addEventListener('pointerdown', () => focar(false));
      const agir = () => {
        pararDemo();
        const valor = input.type === 'checkbox' ? input.checked : Number(input.value);
        store.mutate((s) => gravar(s, t.bind, valor));
        aoAgir(t, bloco);
      };
      input.addEventListener(input.type === 'checkbox' ? 'change' : 'input', agir);
    });
  }

  function aoAgir(t, bloco) {
    const st = store.getState();
    const gate = evaluateStepGate(st, st.currentStep);
    const ok = tarefaOk(t, st);
    if (gate.orderError) {
      stats.ordem++;
      scene3d.focusOn(t.foco, 'Ordem errada', 'danger');
      bloco.classList.add('ordem-errada');
      const oque = gate.reason.replace(/^Ordem errada:\s*/, '');
      retorno('danger', `<strong>Ordem errada.</strong> ${marcar(oque.charAt(0).toUpperCase() + oque.slice(1))}. Desmarque e siga a ordem da lista.`);
      return;
    }
    scene3d.focusOn(t.foco, limpar(rotuloDe(t, st)), ok ? 'ok' : 'danger');
    const sit = situacaoDaEtapa(st);
    if (t.tipo === 'check' && !ler(st, t.bind)) {
      retorno('info', `Tarefa desmarcada. ${sit.html}`);
    } else if (ok) {
      retorno(sit.tom === 'ok' ? 'ok' : 'info', `<span class="fb-certo">✓ ${marcar(t.certo)}</span> ${sit.html}`);
    } else {
      retorno('warn', `<span class="fb-errado">⚠ ${marcar(t.errado || 'Ainda não está certo.')}</span> ${marcar(t.dica)}`);
    }
  }

  function atualizarTarefas(st) {
    const lista = TAREFAS[st.currentStep] || [];
    let feitas = 0;
    const gate = evaluateStepGate(st, st.currentStep);
    controlsEl.querySelectorAll('.ctrl').forEach((bloco) => {
      const t = lista[Number(bloco.dataset.ctrl)];
      const v = ler(st, t.bind);
      const input = bloco.querySelector('input');
      if (input.type === 'checkbox') input.checked = !!v;
      else if (document.activeElement !== input) input.value = v;
      const val = bloco.querySelector('.ctrl-valor');
      if (val) val.textContent = t.valor(v);
      const ok = tarefaOk(t, st);
      if (ok) feitas++;
      bloco.classList.toggle('feito', ok);
      bloco.classList.toggle('pendente', !ok && t.tipo === 'check');
      bloco.classList.toggle('fora', !ok && t.tipo === 'range');
      if (!gate.orderError) bloco.classList.remove('ordem-errada');
      const est = bloco.querySelector('.ctrl-estado');
      est.textContent = bloco.classList.contains('ordem-errada') ? '✕' : (ok ? '✓' : (t.tipo === 'range' ? '!' : ''));
      const rot = bloco.querySelector('.ctrl-rotulo');
      if (typeof t.rotulo === 'function') rot.innerHTML = marcar(t.rotulo(st));
    });
    contEl.textContent = `${feitas} de ${lista.length}`;
    const eixosEl = controlsEl.querySelector('#eixos');
    if (eixosEl) {
      const m = computeAxleMetrics(st.step10);
      eixosEl.innerHTML = m.axles.map((a) => `<div class="axle-chip ${a.over ? 'over' : 'ok'}" data-part="chassis_axle_gauge" data-axle="${a.id}" data-over="${a.over}"><strong>${a.label}</strong><span>${fmt1(a.tons)} t de ${fmt1(a.limit)} t${a.over ? ' · acima!' : ''}</span></div>`).join('')
        + `<div class="axle-chip ${m.cgBalanced ? 'ok' : 'over'}"><strong>Centro de gravidade</strong><span>${Math.round(m.cgNorm * 100)}% do baú · faixa segura 38% a 62%</span></div>`;
    }
  }

  // ---------- render ----------
  function render() {
    const st = store.getState();
    const def = STEP_DEFS.find((s) => s.id === st.currentStep);
    const gate = evaluateStepGate(st, st.currentStep);
    const idx = allowedSteps.indexOf(st.currentStep);
    const mudouEtapa = etapaRenderizada !== st.currentStep;

    titleEl.textContent = def.title;
    pillEl.innerHTML = `${gate.ok ? '● Liberado' : '● Bloqueado'} · ${marcar(gate.readout)}`;
    pillEl.className = `live-pill ${gate.status}`;
    phaseLblEl.textContent = def.phaseTitle;
    progTxt.textContent = `Etapa ${idx + 1} de ${allowedSteps.length}`;
    const feitasAntes = allowedSteps.filter((sid, i) => i < idx).length;
    progFill.style.width = `${Math.round(((feitasAntes + (gate.ok ? 1 : 0)) / allowedSteps.length) * 100)}%`;

    if (mudouEtapa) {
      etapaRenderizada = st.currentStep;
      descEl.innerHTML = marcar(def.summary);
      whyEl.innerHTML = marcar(DIDACTIC_WHY[st.currentStep] || '');
      critEl.innerHTML = `<strong>Para liberar:</strong> ${marcar(def.criterion)}`;
      montarTarefas(st);
      const primeira = (TAREFAS[st.currentStep] || [])[0];
      retorno('info', `<strong>Comece por:</strong> ${marcar(rotuloDe(primeira, st))}. ${marcar(primeira.dica)}`);
      if (primeira) scene3d.focusOn(primeira.foco, limpar(rotuloDe(primeira, st)));
    }
    atualizarTarefas(st);
    critEl.classList.toggle('ok', gate.ok);

    if (st.errorMode) {
      stats.errosVistos.add(st.currentStep);
      errorBoxEl.hidden = false;
      errorBoxEl.innerHTML = `<strong>${marcar(def.errorTitle)}</strong><p>${marcar(def.errorDesc)}</p><p class="como-evitar"><strong>Como evitar:</strong> ${marcar(REGRA_DE_OURO[st.currentStep])}</p><p class="erro-nota">A cena 3D mostra o erro em vermelho.</p>`;
      btnError.classList.add('active');
      btnError.textContent = 'Voltar ao jeito certo';
    } else {
      errorBoxEl.hidden = true;
      btnError.classList.remove('active');
      btnError.textContent = 'E se der errado?';
    }

    btnPrev.disabled = idx <= 0;
    const modoCam = scene3d.getCameraPreset();   // a troca de etapa volta a câmera para "Etapa" (fora do modo livre)
    camButtons.forEach((b) => b.classList.toggle('active', b.dataset.cam === modoCam));
    const ultima = idx === allowedSteps.length - 1;
    btnNext.textContent = ultima ? 'Concluir ✓' : 'Próximo →';
    btnNext.classList.toggle('pronto', gate.ok);

    timelineEl.innerHTML = PHASES_META.map((phase) => {
      const buttons = phase.steps.map((sid) => {
        const sd = STEP_DEFS.find((x) => x.id === sid);
        const isAllowed = allowedSteps.includes(sid);
        const isCurrent = sid === st.currentStep;
        const g = evaluateStepGate(st, sid);
        const cls = ['step-btn', isCurrent ? 'current' : '', !isCurrent && g.ok && isAllowed ? 'passed' : '', !isAllowed ? 'disabled' : ''].filter(Boolean).join(' ');
        return `<button type="button" class="${cls}" data-step="${sid}" title="${sid}. ${sd.shortName}" ${!isAllowed ? 'disabled' : ''} ${isCurrent ? 'aria-current="step"' : ''}>
          <span class="step-num">${!isCurrent && g.ok && isAllowed ? '✓' : sid}</span><span class="step-nome">${sd.shortName}</span></button>`;
      }).join('');
      return `<div class="phase-group"><div class="phase-group-label">${phase.label}</div><div class="phase-steps-row">${buttons}</div></div>`;
    }).join('');
    timelineEl.querySelectorAll('button[data-step]').forEach((b) => {
      b.addEventListener('click', () => { pararDemo(); irPara(Number(b.dataset.step)); });
    });

    scene3d.syncFromState(st, false);
  }

  // ---------- navegação ----------
  function bloqueado(motivo) {
    stats.bloqueios++;
    retorno(/^Ordem errada/.test(motivo) ? 'danger' : 'warn', `<strong>Ainda não dá para seguir.</strong> ${marcar(motivo)}.`);
    btnNext.classList.remove('tremer'); void btnNext.offsetWidth; btnNext.classList.add('tremer');
    feedbackEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function avancar() {
    const st = store.getState();
    const ultima = allowedSteps.indexOf(st.currentStep) === allowedSteps.length - 1;
    const gate = evaluateStepGate(st, st.currentStep);
    const r = store.tryNext();
    if (!r.moved && !gate.ok) bloqueado(gate.reason);
    else if (!r.moved && ultima && gate.ok) mostrarResumo();
    return r;
  }

  function irPara(sid) {
    const r = store.goToStep(sid);
    if (!r.moved && r.reason) bloqueado(r.reason);
  }

  // ---------- demonstração (ensina fazendo, devagar) ----------
  function pararDemo() {
    if (demoTimer) { clearTimeout(demoTimer); demoTimer = null; }
    btnTour.textContent = '▶ Demonstração';
    btnTour.classList.remove('active');
    btnShow.classList.remove('active');
  }

  function demonstrarEtapa(aoTerminar) {
    const st = store.getState();
    const sid = st.currentStep;
    stats.demo.add(sid);
    if (st.errorMode) store.toggleErrorMode(false);
    const alvo = JSON.parse(JSON.stringify(createInitialState(sid)));
    Object.assign(alvo, JSON.parse(JSON.stringify(st)));
    completeStepCriteria(alvo, sid);
    const lista = TAREFAS[sid] || [];
    let i = 0;
    const passo = () => {
      if (store.getState().currentStep !== sid) return;
      if (i >= lista.length) {
        retorno('ok', `<strong>Pronto: é assim que se faz.</strong> ${marcar(REGRA_DE_OURO[sid])}`);
        demoTimer = aoTerminar ? setTimeout(aoTerminar, 2600) : null;
        if (!aoTerminar) pararDemo();
        return;
      }
      const t = lista[i];
      const bloco = controlsEl.querySelector(`.ctrl[data-ctrl="${i}"]`);
      controlsEl.querySelectorAll('.ctrl.ativo').forEach((b) => b.classList.remove('ativo'));
      if (bloco) { bloco.classList.add('ativo'); bloco.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      store.mutate((s) => gravar(s, t.bind, ler(alvo, t.bind)));
      scene3d.focusOn(t.foco, limpar(rotuloDe(t, store.getState())), 'ok');
      retorno('info', `<strong>Demonstração · tarefa ${i + 1} de ${lista.length}:</strong> ${marcar(rotuloDe(t, store.getState()))}. ${marcar(t.dica)}`);
      i++;
      demoTimer = setTimeout(passo, 2200);
    };
    passo();
  }

  function demoCompleta() {
    btnTour.textContent = '⏸ Parar demonstração';
    btnTour.classList.add('active');
    const seguir = () => {
      const st = store.getState();
      const idx = allowedSteps.indexOf(st.currentStep);
      if (idx >= allowedSteps.length - 1) { pararDemo(); mostrarResumo(); return; }
      store.tryNext();
      demonstrarEtapa(seguir);
    };
    demonstrarEtapa(seguir);
  }

  // ---------- abertura e resumo ----------
  function fecharIntro() {
    introEl.hidden = true;
    introEl.style.display = 'none';
    btnNext.focus({ preventScroll: true });
  }

  function mostrarResumo() {
    const tudo = allowedSteps.length === 12;
    $('#recap-titulo').textContent = tudo ? 'POP concluído. Bom trabalho!' : `${fase ? fase.label : 'Fase'} concluída. Bom trabalho!`;
    $('#recap-numeros').innerHTML = `
      <div><strong>${allowedSteps.length}</strong><span>etapas concluídas com segurança</span></div>
      <div><strong>${stats.bloqueios + stats.ordem}</strong><span>vezes em que o simulador barrou um risco</span></div>
      <div><strong>${stats.demo.size}</strong><span>etapas vistas na demonstração</span></div>`;
    $('#recap-regras').innerHTML = allowedSteps.map((sid) => `<li><strong>${STEP_DEFS.find((s) => s.id === sid).shortName}:</strong> ${marcar(REGRA_DE_OURO[sid])}</li>`).join('');
    $('#recap-acoes').innerHTML = `
      ${proxFase ? `<a class="btn btn-primary" href="${proxFase.file}">Seguir para a Fase ${proxFase.id} →</a>` : ''}
      ${!tudo && !proxFase ? '<a class="btn btn-primary" href="index.html">Fazer o POP completo</a>' : ''}
      <button type="button" class="btn" id="recap-de-novo">Praticar de novo</button>
      <button type="button" class="btn btn-ghost" id="recap-fechar">Fechar</button>`;
    recapEl.hidden = false;
    recapEl.style.display = '';
    $('#recap-de-novo').addEventListener('click', () => location.reload());
    $('#recap-fechar').addEventListener('click', () => { recapEl.hidden = true; recapEl.style.display = 'none'; });
  }

  // área livre da cena: tudo o que flutua sobre ela (barra do topo, câmera, linha do tempo, painel) é descontado
  const wrapEl = $('.viewport-3d-wrap'), painelEl = $('.panel-card');
  const hudTopo = [$('.hud-topo'), $('.toolbar-3d')], hudBase = [$('.timeline-card')];
  const visivel = (el) => el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
  const medirAreaLivre = () => {
    const wr = wrapEl.getBoundingClientRect();
    let top = 0, bottom = 0, left = 0, right = 0;
    // cada peça conta no lado em que está (a câmera fica em cima no celular e embaixo no computador)
    [...hudTopo, ...hudBase].filter(visivel).forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top + r.height / 2 < wr.top + wr.height / 2) top = Math.max(top, r.bottom - wr.top + 6);
      else bottom = Math.max(bottom, wr.bottom - r.top + 6);
    });
    if (visivel(painelEl)) {
      const p = painelEl.getBoundingClientRect();
      if (p.height > wr.height * 0.5 && p.left > wr.left + wr.width / 2) right = wr.right - p.left + 8;    // painel lateral
      else if (p.top > wr.top + wr.height * 0.3) bottom = Math.max(bottom, wr.bottom - p.top + 6);         // painel de baixo
    }
    scene3d.setSafeInsets(top, bottom, left, right);
  };
  if (typeof ResizeObserver !== 'undefined') { const ro = new ResizeObserver(medirAreaLivre); [wrapEl, painelEl, ...hudTopo, ...hudBase].forEach((el) => el && ro.observe(el)); }
  addEventListener('resize', medirAreaLivre);
  medirAreaLivre();

  // menus compactos (fases e câmera) e painel recolhível
  const alternarMenu = (btn, alvo) => {
    const aberto = !alvo.classList.contains('aberto');
    alvo.classList.toggle('aberto', aberto); btn.setAttribute('aria-expanded', String(aberto));
  };
  const btnFases = $('#btn-fases'), menuFases = $('.menu-fases');
  btnFases.addEventListener('click', () => alternarMenu(btnFases, menuFases));
  const btnCam = $('#btn-camera'), barraCam = $('.toolbar-3d');
  btnCam.addEventListener('click', () => alternarMenu(btnCam, barraCam));
  barraCam.querySelectorAll('[data-cam], #btn-cutaway').forEach((b) => b.addEventListener('click', () => {
    if (getComputedStyle(btnCam).display !== 'none') { barraCam.classList.remove('aberto'); btnCam.setAttribute('aria-expanded', 'false'); }
  }));
  document.addEventListener('click', (e) => {
    if (!menuFases.contains(e.target)) { menuFases.classList.remove('aberto'); btnFases.setAttribute('aria-expanded', 'false'); }
    if (!barraCam.contains(e.target)) { barraCam.classList.remove('aberto'); btnCam.setAttribute('aria-expanded', 'false'); }
  });
  const btnRecolher = $('#btn-recolher');
  btnRecolher.addEventListener('click', () => {
    const recolhido = painelEl.classList.toggle('recolhido');
    btnRecolher.setAttribute('aria-expanded', String(!recolhido));
    btnRecolher.textContent = recolhido ? '▴' : '▾';
    btnRecolher.title = recolhido ? 'Abrir o painel com as tarefas' : 'Recolher o painel e ver mais da cena';
    requestAnimationFrame(medirAreaLivre);
  });

  // o retorno fica preso logo acima dos botões: mede a altura deles
  const acoesEl = $('.panel-actions');
  const medirAcoes = () => rootEl.style.setProperty('--acoes-h', `${Math.round(acoesEl.getBoundingClientRect().height)}px`);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(medirAcoes).observe(acoesEl);
  medirAcoes();

  // ---------- eventos ----------
  $('#intro-start').addEventListener('click', fecharIntro);
  introEl.addEventListener('keydown', (e) => { if (e.key === 'Escape') fecharIntro(); });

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
  btnTour.addEventListener('click', () => { if (demoTimer) pararDemo(); else demoCompleta(); });
  btnShow.addEventListener('click', () => {
    if (demoTimer) { pararDemo(); return; }
    btnShow.classList.add('active');
    demonstrarEtapa(null);
  });
  btnError.addEventListener('click', () => {
    pararDemo();
    store.toggleErrorMode();
    const st = store.getState();
    const def = STEP_DEFS.find((d) => d.id === st.currentStep);
    const primeira = (TAREFAS[st.currentStep] || [])[0];
    if (st.errorMode) {
      retorno('danger', `<strong>Simulação do erro.</strong> ${marcar(def.errorTitle.replace(/^Erro comum:\s*/, ''))}. A cena mostra o problema em vermelho; a consequência está logo abaixo.`);
      if (primeira) scene3d.focusOn(primeira.foco, 'Erro comum', 'danger');
      errorBoxEl.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } else {
      const sit = situacaoDaEtapa(st);
      retorno(sit.tom, `De volta ao jeito certo. ${sit.html}`);
      if (primeira) scene3d.focusOn(primeira.foco, limpar(rotuloDe(primeira, st)));
    }
  });
  btnPrev.addEventListener('click', () => { pararDemo(); store.prev(); });
  btnNext.addEventListener('click', () => { pararDemo(); avancar(); });

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    if (!introEl.hidden && introEl.style.display !== 'none') return;
    if (e.key === 'ArrowRight') { e.preventDefault(); pararDemo(); avancar(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); pararDemo(); store.prev(); }
  });

  store.subscribe(render);
  render();

  window.__IMEDIATO_APP__ = {
    store,
    scene3d,
    stats,
    evaluateStepGate: (sid) => evaluateStepGate(store.getState(), sid),
    completeStep: (sid) => store.mutate((st) => completeStepCriteria(st, sid ?? st.currentStep)),
    goToStep: (sid, force = false) => store.goToStep(sid, force),
    tryNext: () => avancar(),
    setErrorMode: (v) => store.toggleErrorMode(v),
    snapNow: () => scene3d.snapNow(),
    medirEnquadramento: () => scene3d.medirEnquadramento(),
    fecharIntro
  };
}
