/**
 * scripts/print.mjs — Gera os 3 PDFs A4 oficiais para afixar na doca:
 *  1) dist/pdfs/01-poster-doca-A4.pdf        (Pôster A4, 1 página)
 *  2) dist/pdfs/02-desenho-tecnico-A4.pdf    (Desenho Técnico A4, 1 página)
 *  3) dist/pdfs/03-explicador-2paginas-A4.pdf (Explicador A4, 2 páginas)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { STEP_DEFS, createInitialState, completeStepCriteria } from '../src/core/state.js';
import { renderPhaseA } from '../src/phases/phase-a.js';
import { renderPhaseB } from '../src/phases/phase-b.js';
import { renderPhaseC } from '../src/phases/phase-c.js';
import { renderPhaseD } from '../src/phases/phase-d.js';
import { svgDefs } from '../src/core/iso.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PDF_DIR = path.join(ROOT, 'dist', 'pdfs');

function findChrome() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Chrome ou Edge não encontrado no sistema para geração dos PDFs.');
}

function renderStepSvg(stepId, opts = {}) {
  const st = createInitialState(stepId);
  if (opts.complete !== false) completeStepCriteria(st, stepId);
  if (opts.errorMode) st.errorMode = true;
  if (opts.step7Partial) {
    st.step7.sealChecked = true;
    st.step7.doorsOpenPct = 100;
    st.step7.rampDeployedPct = 100;
  }
  let res;
  if (stepId <= 3) res = renderPhaseA(st);
  else if (stepId <= 7) res = renderPhaseB(st);
  else if (stepId <= 9) res = renderPhaseC(st);
  else res = renderPhaseD(st);
  return `<svg viewBox="0 0 1200 680" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;background:#F8FAFC;border:1px solid #D2DAE4;border-radius:6px;">${svgDefs()}${res.svg}</svg>`;
}

const PRINT_CSS = `
@page { size: A4 portrait; margin: 10mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Segoe UI', system-ui, sans-serif; color: #182230; background: #FFFFFF; font-size: 9.5pt; line-height: 1.35; }
.hdr { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2.5px solid #0E5CAD; padding-bottom: 6px; margin-bottom: 10px; }
.hdr h1 { margin: 0; font-size: 15pt; color: #182230; }
.hdr .eyebrow { font-size: 8pt; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #0E5CAD; }
.hdr .meta { text-align: right; font-size: 8pt; color: #526275; }
.grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.card { border: 1px solid #D2DAE4; border-radius: 6px; padding: 7px 9px; background: #FAFBFD; }
.card h2 { margin: 0 0 4px; font-size: 10pt; color: #0E5CAD; }
.card ul { margin: 0; padding-left: 14px; }
.card li { margin-bottom: 3px; font-size: 8.4pt; }
.badge { display: inline-block; padding: 2px 6px; border-radius: 999px; font-size: 7.5pt; font-weight: 700; }
.b-ok { background: #DCFCE7; color: #16803C; }
.b-red { background: #FEE2E2; color: #C81E1E; }
.b-warn { background: #FEF3C7; color: #B45309; }
table { width: 100%; border-collapse: collapse; font-size: 8.2pt; margin-top: 6px; }
th, td { border: 1px solid #D2DAE4; padding: 4px 6px; text-align: left; }
th { background: #EDF1F6; font-weight: 700; }
.page-break { page-break-before: always; break-before: page; }
.footer { margin-top: 8px; padding-top: 5px; border-top: 1px solid #D2DAE4; font-size: 7.5pt; color: #526275; display: flex; justify-content: space-between; }
`;

function buildPosterHtml() {
  const figB = renderStepSvg(6);
  const figC = renderStepSvg(9);
  const phases = [
    { id: 'A', title: 'Fase A — Direção segura (1–3)', steps: STEP_DEFS.slice(0, 3) },
    { id: 'B', title: 'Fase B — Chegada e docagem (4–7)', steps: STEP_DEFS.slice(3, 7) },
    { id: 'C', title: 'Fase C — Descarga (8–9)', steps: STEP_DEFS.slice(7, 9) },
    { id: 'D', title: 'Fase D — Carregamento e saída (10–12)', steps: STEP_DEFS.slice(9, 12) }
  ];
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><style>${PRINT_CSS}</style></head><body>
    <div class="hdr">
      <div>
        <div class="eyebrow">Imediato · Pôster de Consulta Rápida na Doca</div>
        <h1>POP — Direção segura, carga e descarga de caminhões</h1>
      </div>
      <div class="meta">Tema Claro · 12 Etapas / 4 Fases<br/>Sem pessoas na zona hachurada</div>
    </div>
    <div class="grid-2" style="margin-bottom:8px;">
      <div>
        <div style="font-size:8pt;font-weight:700;margin-bottom:3px;">Etapa 6 · Imobilização completa (Semáforo VERDE)</div>
        ${figB}
      </div>
      <div>
        <div style="font-size:8pt;font-weight:700;margin-bottom:3px;">Etapa 9 · Descarga com empilhadeira e zona de exclusão</div>
        ${figC}
      </div>
    </div>
    <div class="grid-2">
      ${phases.map((p) => `
        <div class="card">
          <h2>${p.title}</h2>
          <ul>
            ${p.steps.map((s) => `<li><strong>${s.title}:</strong> ${s.criterion}</li>`).join('')}
          </ul>
        </div>
      `).join('')}
    </div>
    <div class="card" style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;gap:10px;">
      <div><strong>Semáforo de Doca:</strong> <span class="badge b-red">VERMELHO = BLOQUEADO</span> <span class="badge b-ok">VERDE = LIBERADO (5/5 bloqueios)</span> <span class="badge b-warn">AMARELO = ATENÇÃO</span></div>
      <div style="font-size:8pt;">Marcadores <strong>① ② ③</strong> = posições de trabalho · Área hachurada = <strong>Zona de exclusão</strong></div>
    </div>
    <div class="footer">
      <span>Imediato — Consulta operacional de doca (impresso A4)</span>
      <span>Itens marcados com [CONFIRMAR] devem ser validados pela operação local</span>
    </div>
  </body></html>`;
}

function buildTechDrawingHtml() {
  const spec = JSON.parse(fs.readFileSync(path.join(ROOT, 'spec.json'), 'utf8'));
  const fig7 = renderStepSvg(7, { step7Partial: true });
  const fig10 = renderStepSvg(10);
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><style>${PRINT_CSS}</style></head><body>
    <div class="hdr">
      <div>
        <div class="eyebrow">Imediato · Desenho Técnico Isométrico</div>
        <h1>Dimensões de Carreta, Doca, Rampa 3D e Limites por Eixo</h1>
      </div>
      <div class="meta">Projeção Isométrica 30°<br/>Escala de referência: 1:100</div>
    </div>
    <div style="margin-bottom:8px;">
      <div style="font-size:8.5pt;font-weight:700;margin-bottom:3px;">Vista 1 — Acoplamento Doca + Portas 3D + Rampa Niveladora 3D (z = 1,30 m)</div>
      ${fig7}
    </div>
    <div style="margin-bottom:8px;">
      <div style="font-size:8.5pt;font-weight:700;margin-bottom:3px;">Vista 2 — Corte Longitudinal (Cutaway): Plano de Carga, Barras no Chassi e Centro de Gravidade (CG)</div>
      ${fig10}
    </div>
    <table>
      <thead><tr><th>Parâmetro / Peça</th><th>Especificação de Referência</th><th>Status</th></tr></thead>
      <tbody>
        <tr><td>Carreta Baú</td><td>15,0 m × 2,6 m × 2,8 m (3 eixos, 28 paletes PBR 1,00 × 1,20 m)</td><td>[CONFIRMAR modelo da frota]</td></tr>
        <tr><td>Altura do Assoalho / Doca</td><td>z = 1,30 m · Batente 0,25 m · Rampa niveladora 2,10 × 2,20 m (3D)</td><td>Alinhado</td></tr>
        <tr><td>Empilhadeira Elétrica</td><td>Cap. nominal 2.000 kg · Garfos em deslocamento ≤ 15 cm</td><td>[CONFIRMAR: até 15 cm]</td></tr>
        <tr><td>Limites por Eixo (Etapa 10)</td><td>Tração 10,0 t · Eixos traseiros 8,5 t cada · CG entre 38% e 62%</td><td>[CONFIRMAR por eixo]</td></tr>
        <tr><td>Amarração (Etapa 11)</td><td>Cintas catracadas + cantoneiras a cada 4 paletes (7 pontos)</td><td>[CONFIRMAR Resolução CONTRAN]</td></tr>
      </tbody>
    </table>
    <div class="footer">
      <span>Imediato — Desenho Técnico do POP (${spec.confirmPlaceholders.length} parâmetros [CONFIRMAR])</span>
      <span>Folha 1/1 · Formato A4</span>
    </div>
  </body></html>`;
}

function buildTwoPageExplainerHtml() {
  const fig1 = renderStepSvg(1);
  const fig6 = renderStepSvg(6);
  const fig8 = renderStepSvg(8);
  const fig12 = renderStepSvg(12);
  const stepsP1 = STEP_DEFS.slice(0, 7);
  const stepsP2 = STEP_DEFS.slice(7, 12);

  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><style>${PRINT_CSS}</style></head><body>
    <!-- PÁGINA 1 -->
    <div class="hdr">
      <div>
        <div class="eyebrow">Imediato · Explicador Operacional (Página 1 de 2)</div>
        <h1>Fases A e B — Direção Segura, Chegada e Docagem (Etapas 1–7)</h1>
      </div>
      <div class="meta">T&amp;D e Reciclagem<br/>Etapas 1 a 7</div>
    </div>
    <div class="grid-2" style="margin-bottom:8px;">
      <div><div style="font-size:8pt;font-weight:700;margin-bottom:3px;">Etapa 1 · Checklist pré-viagem (6/6)</div>${fig1}</div>
      <div><div style="font-size:8pt;font-weight:700;margin-bottom:3px;">Etapa 6 · Imobilização 5/5 e semáforo verde</div>${fig6}</div>
    </div>
    <table>
      <thead><tr><th style="width:18%;">Etapa</th><th style="width:32%;">O que muda na cena</th><th style="width:28%;">Critério de liberação</th><th style="width:22%;">Erro comum</th></tr></thead>
      <tbody>
        ${stepsP1.map((s) => `<tr><td><strong>${s.title}</strong></td><td>${s.summary}</td><td>${s.criterion}</td><td>${s.errorTitle.replace('Erro comum: ', '')}</td></tr>`).join('')}
      </tbody>
    </table>
    <div class="footer"><span>Imediato — POP Direção segura, carga e descarga de caminhões</span><span>Página 1 de 2</span></div>

    <!-- PÁGINA 2 -->
    <div class="page-break"></div>
    <div class="hdr">
      <div>
        <div class="eyebrow">Imediato · Explicador Operacional (Página 2 de 2)</div>
        <h1>Fases C e D — Descarga, Carregamento e Saída (Etapas 8–12)</h1>
      </div>
      <div class="meta">T&amp;D e Reciclagem<br/>Etapas 8 a 12</div>
    </div>
    <div class="grid-2" style="margin-bottom:8px;">
      <div><div style="font-size:8pt;font-weight:700;margin-bottom:3px;">Etapa 8 · Inspeção e segregação de avarias</div>${fig8}</div>
      <div><div style="font-size:8pt;font-weight:700;margin-bottom:3px;">Etapa 12 · Fechamento, lacre novo e liberação</div>${fig12}</div>
    </div>
    <table>
      <thead><tr><th style="width:18%;">Etapa</th><th style="width:32%;">O que muda na cena</th><th style="width:28%;">Critério de liberação</th><th style="width:22%;">Erro comum</th></tr></thead>
      <tbody>
        ${stepsP2.map((s) => `<tr><td><strong>${s.title}</strong></td><td>${s.summary}</td><td>${s.criterion}</td><td>${s.errorTitle.replace('Erro comum: ', '')}</td></tr>`).join('')}
      </tbody>
    </table>
    <div class="card" style="margin-top:8px;">
      <h2>Regra de Ouro da Operação</h2>
      <p style="margin:0;font-size:8.5pt;">Nenhuma etapa avança sem o critério anterior cumprido. Na Etapa 6, o semáforo só acende VERDE com os 5 bloqueios ativos (freio, motor desligado, chave no claviculário, 2 calços e trava de doca). Na Etapa 10, qualquer eixo acima do limite bloqueia a liberação.</p>
    </div>
    <div class="footer"><span>Imediato — POP Direção segura, carga e descarga de caminhões</span><span>Página 2 de 2</span></div>
  </body></html>`;
}

async function main() {
  fs.mkdirSync(PDF_DIR, { recursive: true });
  const browser = await chromium.launch({ executablePath: findChrome(), headless: true });
  const page = await browser.newPage();

  const docs = [
    { name: '01-poster-doca-A4.pdf', html: buildPosterHtml() },
    { name: '02-desenho-tecnico-A4.pdf', html: buildTechDrawingHtml() },
    { name: '03-explicador-2paginas-A4.pdf', html: buildTwoPageExplainerHtml() }
  ];

  for (const d of docs) {
    await page.setContent(d.html, { waitUntil: 'load' });
    const outPath = path.join(PDF_DIR, d.name);
    await page.pdf({
      path: outPath,
      format: 'A4',
      printBackground: true,
      preferCSSPageSize: true
    });
    const sizeKb = (fs.statSync(outPath).size / 1024).toFixed(1);
    console.log(`  [PDF OK] ${outPath} (${sizeKb} KB)`);
  }

  await browser.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
