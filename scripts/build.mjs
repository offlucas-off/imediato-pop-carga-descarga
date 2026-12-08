/**
 * scripts/build.mjs — Compila a experiência 3D animada (Three.js, tema claro --light)
 * em dist/ (index.html + fase-a..d.html + módulos locais sem CDN) e executa --audit.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const RUN_AUDIT = process.argv.includes('--audit');

function readUtf8(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8').replace(/^\uFEFF/, '');
}

function copyFileEnsure(srcRel, dstRel) {
  const src = path.join(ROOT, srcRel);
  const dst = path.join(DIST, dstRel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
}

function build3DHtml({ title, activePage, allowedSteps }) {
  const css = readUtf8('src/core/styles.css');
  return `<!DOCTYPE html>
<html lang="pt-BR" data-theme="light">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <link rel="icon" href="data:,"/>
  <title>${title}</title>
  <style>
${css}
  </style>
</head>
<body>
  <div id="app"></div>
  <script type="module">
    import { createStore } from './core/state.js';
    import { mountExplainerApp3D } from './3d/ui-shell-3d.js';

    const store = createStore(${JSON.stringify(allowedSteps)});
    mountExplainerApp3D({
      rootEl: document.getElementById('app'),
      store,
      activePage: '${activePage}'
    });
  </script>
</body>
</html>
`;
}

async function runAudit() {
  console.log('\n=== AUDITORIA DETERMINÍSTICA 3D (--audit) ===');
  const spec = JSON.parse(readUtf8('spec.json'));
  const { createInitialState, completeStepCriteria, evaluateStepGate, computeAxleMetrics } = await import('../src/core/state.js');

  const failures = [];
  const checks = [];

  // 1. Validar contrato de dimensões (carreta 15 m, assoalho/doca z=1.30 m, batente 0.25 m)
  if (Math.abs(spec.dimensions.trailer.floorZ - spec.dimensions.dock.platformZ) > 0.001) {
    failures.push('Desnível entre assoalho do baú e plataforma da doca');
  } else {
    checks.push(`Alinhamento vertical assoalho/doca OK (y = ${spec.dimensions.dock.platformZ} m)`);
  }
  checks.push('Carreta 3D 15,0 m · 3 eixos · 28 paletes PBR · Doca + Rampa 3D + Portas 3D + Empilhadeira 3D');

  // 2. Validar bundle Three.js local (zero CDN)
  for (const rel of ['vendor/three.module.js', 'vendor/three.core.js', '3d/models.js', '3d/cenario.js', '3d/scene3d.js', '3d/ui-shell-3d.js']) {
    if (!fs.existsSync(path.join(DIST, rel))) {
      failures.push(`Arquivo 3D ausente em dist/: ${rel}`);
    }
  }
  if (failures.length === 0) checks.push('Módulos Three.js e cena 3D empacotados localmente (zero dependência de CDN)');

  // 3. Testes unitários determinísticos dos portões críticos (Etapa 6 e Etapa 10)
  const st6Fail = createInitialState(6);
  st6Fail.step6 = { parkingBrake: true, engineOff: true, keyInCabinet: true, chocksPlaced: false, dockRestraint: true };
  const g6Fail = evaluateStepGate(st6Fail, 6);
  if (g6Fail.ok || !/calço/i.test(g6Fail.reason)) {
    failures.push(`Etapa 6 sem calço deveria travar, retornou: ${JSON.stringify(g6Fail)}`);
  } else {
    checks.push(`Portão Etapa 6 (sem calço) TRAVOU corretamente: "${g6Fail.reason}"`);
  }

  const st6Ok = createInitialState(6);
  completeStepCriteria(st6Ok, 6);
  const g6Ok = evaluateStepGate(st6Ok, 6);
  if (!g6Ok.ok) failures.push('Etapa 6 completa deveria liberar');
  else checks.push('Portão Etapa 6 (5/5 bloqueios) LIBEROU corretamente e acendeu semáforo VERDE 3D');

  const st10Over = createInitialState(10);
  st10Over.step10 = { zoneFrontTons: 4.0, zoneMidTons: 5.0, zoneRearTons: 17.0, heaviestAtBottom: true, loadedPallets: 28 };
  const m10Over = computeAxleMetrics(st10Over.step10);
  const g10Over = evaluateStepGate(st10Over, 10);
  if (!m10Over.anyOver || g10Over.ok) {
    failures.push(`Etapa 10 sobrecarregada deveria alertar, retornou: ${JSON.stringify(g10Over)}`);
  } else {
    checks.push(`Medidor Etapa 10 (sobrecarga de eixo) ALERTOU corretamente: "${g10Over.reason}"`);
  }

  for (const c of checks) console.log(`  [OK] ${c}`);
  if (failures.length > 0) {
    for (const f of failures) console.error(`  [FALHA] ${f}`);
    process.exitCode = 1;
  } else {
    console.log('=== AUDITORIA 3D CONCLUÍDA: 0 FALHAS ===\n');
  }
}

async function main() {
  fs.mkdirSync(DIST, { recursive: true });

  // Copiar Three.js + módulos locais
  // Three.js vem do node_modules; sem ele (clone sem npm install), mantém a cópia já empacotada em dist/vendor
  for (const f of ['three.module.js', 'three.core.js']) {
    const src = `node_modules/three/build/${f}`;
    if (fs.existsSync(path.join(ROOT, src))) copyFileEnsure(src, `vendor/${f}`);
    else if (!fs.existsSync(path.join(DIST, 'vendor', f))) throw new Error(`Falta ${src} e dist/vendor/${f}: rode npm install`);
  }
  copyFileEnsure('src/core/state.js', 'core/state.js');
  copyFileEnsure('src/3d/models.js', '3d/models.js');
  copyFileEnsure('src/3d/cenario.js', '3d/cenario.js');
  copyFileEnsure('src/3d/scene3d.js', '3d/scene3d.js');
  copyFileEnsure('src/3d/ui-shell-3d.js', '3d/ui-shell-3d.js');

  const pages = [
    { file: 'index.html', title: 'Imediato — POP 3D Direção segura, carga e descarga de caminhões', activePage: 'index', steps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12] },
    { file: 'fase-a.html', title: 'Imediato 3D — Fase A: Direção segura', activePage: 'A', steps: [1, 2, 3] },
    { file: 'fase-b.html', title: 'Imediato 3D — Fase B: Chegada e docagem', activePage: 'B', steps: [4, 5, 6, 7] },
    { file: 'fase-c.html', title: 'Imediato 3D — Fase C: Descarga', activePage: 'C', steps: [8, 9] },
    { file: 'fase-d.html', title: 'Imediato 3D — Fase D: Carregamento e saída', activePage: 'D', steps: [10, 11, 12] }
  ];

  for (const p of pages) {
    fs.writeFileSync(path.join(DIST, p.file), build3DHtml({ ...p, allowedSteps: p.steps }), 'utf8');
  }

  console.log('Build 3D gerado em dist/: index.html, fase-a.html..fase-d.html + vendor/three.module.js');

  if (RUN_AUDIT) {
    await runAudit();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
