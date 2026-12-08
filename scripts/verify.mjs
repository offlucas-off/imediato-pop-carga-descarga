/**
 * scripts/verify.mjs — Verificação em navegador real (Playwright + Chrome WebGL 3D):
 *  1) Sobe servidor HTTP local efêmero servindo dist/
 *  2) Captura screenshots 3D das 12 etapas + modo erro etapa 6 + folha de contato
 *  3) Executa testes dos medidores (Etapa 6 sem calço → TRAVA; 5/5 → LIBERA; Etapa 10 sobrecarga → ALERTA)
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const VERIFY_DIR = path.join(ROOT, 'verification');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.pdf': 'application/pdf'
};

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

function startStaticServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanPath = (req.url || '/').split('?')[0];
      const rel = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
      const full = path.join(DIST_DIR, rel);
      if (!fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(full).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(full).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, url: `http://127.0.0.1:${port}/index.html` });
    });
  });
}

async function main() {
  fs.mkdirSync(VERIFY_DIR, { recursive: true });
  const { server, url } = await startStaticServer();

  const browser = await chromium.launch({
    executablePath: findChrome(),
    headless: true,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist']
  });
  const page = await browser.newPage({ viewport: { width: 1360, height: 920 } });

  const consoleErrors = [];
  page.on('pageerror', (err) => consoleErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => !!window.__IMEDIATO_APP__, { timeout: 10000 });
  await page.evaluate(() => window.__IMEDIATO_APP__.fecharIntro && window.__IMEDIATO_APP__.fecharIntro());

  const stepImages = [];
  for (let step = 1; step <= 12; step++) {
    await page.evaluate((s) => {
      window.__IMEDIATO_APP__.goToStep(s, true);
      window.__IMEDIATO_APP__.completeStep(s);
      window.__IMEDIATO_APP__.snapNow();
    }, step);
    await page.waitForTimeout(160);
    const filename = `step-${String(step).padStart(2, '0')}.png`;
    const filePath = path.join(VERIFY_DIR, filename);
    await page.screenshot({ path: filePath, fullPage: false });
    stepImages.push({ step, filename, b64: fs.readFileSync(filePath).toString('base64') });
    console.log(`  [3D SHOT] ${filename}`);
  }

  // Teste Etapa 6 sem calço → TRAVA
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

  // Teste Etapa 6 5/5 OK → LIBERA
  const test6Pass = await page.evaluate(() => {
    window.__IMEDIATO_APP__.completeStep(6);
    const res = window.__IMEDIATO_APP__.tryNext();
    const currentStep = window.__IMEDIATO_APP__.store.getState().currentStep;
    return { res, currentStep };
  });

  // Teste Etapa 10 sobrecarga de eixo → ALERTA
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

  // Screenshot do modo erro na etapa 6 (carreta desliza + rampa 3D em vão)
  await page.evaluate(() => {
    window.__IMEDIATO_APP__.goToStep(6, true);
    window.__IMEDIATO_APP__.setErrorMode(true);
    window.__IMEDIATO_APP__.snapNow();
  });
  await page.waitForTimeout(160);
  await page.screenshot({ path: path.join(VERIFY_DIR, 'step-06-error-mode.png'), fullPage: false });

  // Folha de contato 3D (4×3)
  const sheetHtml = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"/><style>
    body { margin: 0; padding: 20px; background: #F4F6F9; font-family: 'Segoe UI', system-ui, sans-serif; color: #182230; }
    h1 { margin: 0 0 12px; font-size: 20px; }
    .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
    .cell { background: #FFF; border: 1px solid #CBD5E1; border-radius: 8px; padding: 6px; }
    .cell img { width: 100%; display: block; border-radius: 4px; }
    .lbl { font-size: 12px; font-weight: 700; margin-top: 4px; text-align: center; }
  </style></head><body>
    <h1>Imediato · Simulador 3D POP Carga e Descarga — Folha de Contato (12 Etapas)</h1>
    <div class="grid">
      ${stepImages.map((im) => `<div class="cell"><img src="data:image/png;base64,${im.b64}"/><div class="lbl">Etapa ${im.step}</div></div>`).join('')}
    </div>
  </body></html>`;

  const sheetPage = await browser.newPage({ viewport: { width: 1600, height: 960 } });
  await sheetPage.setContent(sheetHtml, { waitUntil: 'load' });
  await sheetPage.screenshot({ path: path.join(VERIFY_DIR, 'contact-sheet.png'), fullPage: true });

  await browser.close();
  server.close();

  const report = {
    mode: '3D-ThreeJS',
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
  console.log('\n=== RELATÓRIO DE VERIFICAÇÃO 3D ===');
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
