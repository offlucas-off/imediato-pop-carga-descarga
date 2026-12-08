/**
 * scripts/verify.mjs — Verificação obrigatória em navegador real (Playwright + Chrome):
 *  1) Captura screenshots das 12 etapas (verification/step-01.png .. step-12.png)
 *  2) Gera a folha de contato (verification/contact-sheet.png)
 *  3) Executa os testes de medidor/portão:
 *     - Etapa 6: tentar avançar sem calço (DEVE TRAVAR) e com tudo certo (DEVE LIBERAR)
 *     - Etapa 10: montar carregamento acima do limite de um eixo (DEVE ALERTAR e BLOQUEAR)
 *     - Modo Erro comum na Etapa 6 (caminhão desliza + rampa em vão)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const VERIFY_DIR = path.join(ROOT, 'verification');
const INDEX_URL = pathToFileURL(path.join(ROOT, 'dist', 'index.html')).href;

function findChrome() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('Chrome/Edge não encontrado.');
}

async function main() {
  fs.mkdirSync(VERIFY_DIR, { recursive: true });
  const browser = await chromium.launch({ executablePath: findChrome(), headless: true });
  const page = await browser.newPage({ viewport: { width: 1360, height: 920 } });

  const consoleErrors = [];
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto(INDEX_URL, { waitUntil: 'load' });
  await page.waitForSelector('#scene-svg');

  // 1. Screenshots de cada uma das 12 etapas (com critérios cumpridos para visualização limpa)
  const stepImages = [];
  for (let step = 1; step <= 12; step++) {
    await page.evaluate((s) => {
      window.__IMEDIATO_APP__.goToStep(s, true);
      window.__IMEDIATO_APP__.completeStep(s);
    }, step);
    await page.waitForTimeout(120);
    const filename = `step-${String(step).padStart(2, '0')}.png`;
    const filePath = path.join(VERIFY_DIR, filename);
    await page.screenshot({ path: filePath, fullPage: false });
    stepImages.push({ step, filename, b64: fs.readFileSync(filePath).toString('base64') });
    console.log(`  [SHOT] ${filename}`);
  }

  // 2. Teste do medidor — Etapa 6: sem calço (TRAVAR) vs tudo certo (LIBERAR)
  const test6NoChock = await page.evaluate(() => {
    window.__IMEDIATO_APP__.goToStep(6, true);
    window.__IMEDIATO_APP__.store.mutate((st) => {
      st.step6 = { parkingBrake: true, engineOff: true, keyInCabinet: true, chocksPlaced: false, dockRestraint: true };
    });
    const res = window.__IMEDIATO_APP__.tryNext();
    const lockText = document.getElementById('lock-banner')?.textContent || '';
    const currentStep = window.__IMEDIATO_APP__.store.getState().currentStep;
    return { res, lockText, currentStep };
  });

  const test6Pass = await page.evaluate(() => {
    window.__IMEDIATO_APP__.completeStep(6);
    const res = window.__IMEDIATO_APP__.tryNext();
    const currentStep = window.__IMEDIATO_APP__.store.getState().currentStep;
    return { res, currentStep };
  });

  // 3. Teste do medidor — Etapa 10: sobrecarga de eixo (DEVE ALERTAR e BLOQUEAR)
  const test10Overload = await page.evaluate(() => {
    window.__IMEDIATO_APP__.goToStep(10, true);
    window.__IMEDIATO_APP__.store.mutate((st) => {
      st.step10 = { zoneFrontTons: 4.0, zoneMidTons: 5.0, zoneRearTons: 17.0, heaviestAtBottom: true, loadedPallets: 28 };
    });
    const res = window.__IMEDIATO_APP__.tryNext();
    const pillText = document.getElementById('live-readout-pill')?.textContent || '';
    const lockText = document.getElementById('lock-banner')?.textContent || '';
    const overGauges = document.querySelectorAll('[data-part="chassis_axle_gauge"][data-over="true"]').length;
    return { res, pillText, lockText, overGauges };
  });

  // Captura screenshot bônus do modo erro comum na etapa 6 para inspeção visual
  await page.evaluate(() => {
    window.__IMEDIATO_APP__.goToStep(6, true);
    window.__IMEDIATO_APP__.setErrorMode(true);
  });
  await page.waitForTimeout(120);
  await page.screenshot({ path: path.join(VERIFY_DIR, 'step-06-error-mode.png'), fullPage: false });

  // 4. Folha de contato (4 colunas × 3 linhas)
  const sheetHtml = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><style>
    body { margin: 0; padding: 20px; background: #F4F6F9; font-family: 'Segoe UI', system-ui, sans-serif; color: #182230; }
    h1 { margin: 0 0 12px; font-size: 20px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .cell { background: #FFF; border: 1px solid #CBD5E1; border-radius: 8px; padding: 6px; }
    .cell img { width: 100%; display: block; border-radius: 4px; }
    .lbl { font-size: 12px; font-weight: 700; margin-top: 4px; text-align: center; }
  </style></head><body>
    <h1>Imediato · POP Carga e Descarga — Folha de Contato (12 Etapas)</h1>
    <div class="grid">
      ${stepImages.map((im) => `<div class="cell"><img src="data:image/png;base64,${im.b64}"/><div class="lbl">Etapa ${im.step}</div></div>`).join('')}
    </div>
  </body></html>`;

  const sheetPage = await browser.newPage({ viewport: { width: 1600, height: 960 } });
  await sheetPage.setContent(sheetHtml, { waitUntil: 'load' });
  await sheetPage.screenshot({ path: path.join(VERIFY_DIR, 'contact-sheet.png'), fullPage: true });
  await browser.close();

  const report = {
    consoleErrors,
    test6NoChock: {
      passed: !test6NoChock.res.moved && test6NoChock.currentStep === 6 && /calço/i.test(test6NoChock.lockText),
      details: test6NoChock
    },
    test6Pass: {
      passed: test6Pass.res.moved && test6Pass.currentStep === 7,
      details: test6Pass
    },
    test10Overload: {
      passed: !test10Overload.res.moved && test10Overload.overGauges > 0 && /ALERTA DE EIXO/i.test(test10Overload.pillText),
      details: test10Overload
    }
  };

  fs.writeFileSync(path.join(VERIFY_DIR, 'report.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log('\n=== RELATÓRIO DE VERIFICAÇÃO ===');
  console.log(`  Console errors: ${consoleErrors.length}`);
  console.log(`  Etapa 6 (sem calço → TRAVA): ${report.test6NoChock.passed ? 'PASSOU' : 'FALHOU'}`);
  console.log(`  Etapa 6 (5/5 OK → LIBERA):   ${report.test6Pass.passed ? 'PASSOU' : 'FALHOU'}`);
  console.log(`  Etapa 10 (sobrecarga → ALERTA): ${report.test10Overload.passed ? 'PASSOU' : 'FALHOU'}`);

  if (consoleErrors.length > 0 || !report.test6NoChock.passed || !report.test6Pass.passed || !report.test10Overload.passed) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
