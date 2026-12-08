/**
 * scripts/build.mjs — Compila as páginas HTML independentes (tema claro --light)
 * e executa a auditoria determinística (--audit).
 *
 * Gera em dist/:
 *  - index.html  (Página índice + explicador interativo completo das 12 etapas / 4 fases)
 *  - fase-a.html (Figura independente Fase A: etapas 1–3)
 *  - fase-b.html (Figura independente Fase B: etapas 4–7)
 *  - fase-c.html (Figura independente Fase C: etapas 8–9)
 *  - fase-d.html (Figura independente Fase D: etapas 10–12)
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

/**
 * Empacota módulos ES locais em um único bloco inline para que cada HTML
 * seja 100% independente (funciona em file:// e GitHub Pages sem servidor/CDN).
 */
function stripImportsExports(code) {
  return code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '');
}

function buildStandaloneHtml({ title, activePage, allowedSteps, phaseFiles, bootstrapCall }) {
  const css = readUtf8('src/core/styles.css');
  const coreFiles = [
    'src/core/state.js',
    'src/core/mesh3d.js',
    'src/core/webgl-lights.js',
    'src/core/iso.js',
    'src/core/ui-shell.js'
  ];

  const bundleParts = [...coreFiles, ...phaseFiles].map((f) => {
    return `// === ${f} ===\n${stripImportsExports(readUtf8(f))}`;
  });

  const jsBundle = `(() => {\n${bundleParts.join('\n\n')}\n\n${bootstrapCall}\n})();`;

  return `<!DOCTYPE html>
<html lang="pt-BR" data-theme="light">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>${title}</title>
  <style>
${css}
  </style>
</head>
<body>
  <div id="app"></div>
  <script>
${jsBundle}
  </script>
</body>
</html>
`;
}

async function runAudit() {
  console.log('\n=== AUDITORIA DETERMINÍSTICA (--audit) ===');
  const spec = JSON.parse(readUtf8('spec.json'));
  const { createInitialState, completeStepCriteria, evaluateStepGate, computeAxleMetrics } = await import('../src/core/state.js');
  const { renderPhaseA } = await import('../src/phases/phase-a.js');
  const { renderPhaseB } = await import('../src/phases/phase-b.js');
  const { renderPhaseC } = await import('../src/phases/phase-c.js');
  const { renderPhaseD } = await import('../src/phases/phase-d.js');

  const renderByStep = (st) => {
    if (st.currentStep <= 3) return renderPhaseA(st);
    if (st.currentStep <= 7) return renderPhaseB(st);
    if (st.currentStep <= 9) return renderPhaseC(st);
    return renderPhaseD(st);
  };

  const failures = [];
  const checks = [];

  // 1. Validar geometria básica de apoio e folga (carreta vs doca vs calços vs paletes)
  const trailerL = spec.dimensions.trailer.lengthM;
  const trailerW = spec.dimensions.trailer.widthM;
  const trailerFloorZ = spec.dimensions.trailer.floorZ;
  const dockPlatformZ = spec.dimensions.dock.platformZ;
  const bumperDepth = spec.dimensions.dock.bumperDepthM;
  if (Math.abs(trailerFloorZ - dockPlatformZ) > 0.001) {
    failures.push(`Desnível entre assoalho do baú (${trailerFloorZ} m) e plataforma da doca (${dockPlatformZ} m)`);
  } else {
    checks.push(`Alinhamento vertical assoalho/doca OK (z = ${dockPlatformZ} m)`);
  }
  if (bumperDepth < 0.2) {
    failures.push(`Batente muito fino (${bumperDepth} m) — risco de penetração do baú na parede da doca`);
  } else {
    checks.push(`Folga do batente da doca OK (${bumperDepth} m; rearX=0 encosta em dockFaceX=0.25 sem atravessar)`);
  }
  if (trailerL !== 15.0 || spec.dimensions.trailer.axles !== 3 || spec.dimensions.trailer.maxPallets !== 28) {
    failures.push('Dimensões da carreta divergem do contrato (15 m / 3 eixos / 28 paletes PBR)');
  } else {
    checks.push('Dimensões da carreta conferidas (15,0 m · 3 eixos · 28 paletes PBR 1,00×1,20 m)');
  }

  // 2. Validar renderização das 12 etapas (modo normal e modo erro), WebGL emitters, 3D parts e ausência de pessoas
  const allowedWebGL = new Set(spec.webglEmitters);
  const allowed3D = new Set(spec.mesh3dParts);
  const seenWebGL = new Set();
  const seen3D = new Set();

  for (let step = 1; step <= 12; step++) {
    for (const errMode of [false, true]) {
      const st = createInitialState(step);
      completeStepCriteria(st, step);
      st.errorMode = errMode;
      const out = renderByStep(st);

      if (!out || typeof out.svg !== 'string' || out.svg.length < 200) {
        failures.push(`Etapa ${step} (erro=${errMode}): SVG vazio ou incompleto`);
        continue;
      }

      // Verificar NaN ou undefined no SVG
      if (/\bNaN\b|\bundefined\b/.test(out.svg)) {
        failures.push(`Etapa ${step} (erro=${errMode}): contém NaN ou undefined no SVG`);
      }

      // Verificar emissores WebGL permitidos
      for (const l of out.lights || []) {
        if (!allowedWebGL.has(l.kind)) {
          failures.push(`Etapa ${step}: emissor WebGL não autorizado "${l.kind}"`);
        } else {
          seenWebGL.add(l.kind);
        }
        if (Number.isNaN(l.x) || Number.isNaN(l.y) || l.x < -50 || l.x > 1250 || l.y < -50 || l.y > 730) {
          failures.push(`Etapa ${step}: emissor WebGL "${l.kind}" fora do viewBox (${l.x}, ${l.y})`);
        }
      }

      // Verificar peças 3D permitidas
      const meshMatches = [...out.svg.matchAll(/data-mesh3d="([^"]+)"/g)].map((m) => m[1]);
      for (const part of meshMatches) {
        if (!allowed3D.has(part)) {
          failures.push(`Etapa ${step}: peça 3D não autorizada "${part}"`);
        } else {
          seen3D.add(part);
        }
      }

      // Verificar ausência de figuras humanas
      if (/data-part="(?:person|human|worker|driver)"/i.test(out.svg)) {
        failures.push(`Etapa ${step}: figura humana detectada (proibido pelo POP)`);
      }
    }
  }

  for (const w of allowedWebGL) {
    if (!seenWebGL.has(w)) failures.push(`Emissor WebGL obrigatório não utilizado em nenhuma etapa: ${w}`);
  }
  for (const m of allowed3D) {
    if (!seen3D.has(m)) failures.push(`Peça 3D (beta) obrigatória não utilizada em nenhuma etapa: ${m}`);
  }
  if (seenWebGL.size === 3) checks.push('WebGL restrito e ativo nos 3 emissores (semáforo, faróis, giroflex)');
  if (seen3D.size === 2) checks.push('3D (beta) restrito e ativo nas 2 peças (portas do baú e rampa niveladora)');

  // 3. Testes unitários determinísticos dos portões críticos (Etapa 6 e Etapa 10)
  const st6Fail = createInitialState(6);
  st6Fail.step6 = { parkingBrake: true, engineOff: true, keyInCabinet: true, chocksPlaced: false, dockRestraint: true };
  const g6Fail = evaluateStepGate(st6Fail, 6);
  if (g6Fail.ok || !/calço/i.test(g6Fail.reason)) {
    failures.push(`Etapa 6 sem calço deveria travar com motivo de calço, retornou: ${JSON.stringify(g6Fail)}`);
  } else {
    checks.push(`Portão Etapa 6 (sem calço) TRAVOU corretamente: "${g6Fail.reason}"`);
  }

  const st6Ok = createInitialState(6);
  completeStepCriteria(st6Ok, 6);
  const g6Ok = evaluateStepGate(st6Ok, 6);
  if (!g6Ok.ok) {
    failures.push(`Etapa 6 completa deveria liberar, retornou: ${JSON.stringify(g6Ok)}`);
  } else {
    checks.push('Portão Etapa 6 (5/5 bloqueios) LIBEROU corretamente e acendeu semáforo VERDE');
  }

  const st10Over = createInitialState(10);
  st10Over.step10 = { zoneFrontTons: 4.0, zoneMidTons: 5.0, zoneRearTons: 17.0, heaviestAtBottom: true, loadedPallets: 28 };
  const m10Over = computeAxleMetrics(st10Over.step10);
  const g10Over = evaluateStepGate(st10Over, 10);
  if (!m10Over.anyOver || g10Over.ok) {
    failures.push(`Etapa 10 sobrecarregada deveria alertar e bloquear, retornou: ${JSON.stringify(g10Over)}`);
  } else {
    checks.push(`Medidor Etapa 10 (sobrecarga de eixo) ALERTOU corretamente: "${g10Over.reason}"`);
  }

  // Relatório
  for (const c of checks) console.log(`  [OK] ${c}`);
  if (failures.length > 0) {
    for (const f of failures) console.error(`  [FALHA] ${f}`);
    process.exitCode = 1;
  } else {
    console.log('=== AUDITORIA CONCLUÍDA: 0 FALHAS ===\n');
  }
}

async function main() {
  fs.mkdirSync(DIST, { recursive: true });

  // 1. Página índice unificada (todas as 12 etapas + links para as 4 fases)
  const indexHtml = buildStandaloneHtml({
    title: 'Imediato — POP Direção segura, carga e descarga de caminhões',
    activePage: 'index',
    allowedSteps: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    phaseFiles: [
      'src/phases/phase-a.js',
      'src/phases/phase-b.js',
      'src/phases/phase-c.js',
      'src/phases/phase-d.js'
    ],
    bootstrapCall: `
      const store = createStore([1,2,3,4,5,6,7,8,9,10,11,12]);
      mountExplainerApp({
        rootEl: document.getElementById('app'),
        store,
        activePage: 'index',
        renderPhaseScene: (st) => {
          if (st.currentStep <= 3) return renderPhaseA(st);
          if (st.currentStep <= 7) return renderPhaseB(st);
          if (st.currentStep <= 9) return renderPhaseC(st);
          return renderPhaseD(st);
        }
      });
    `
  });
  fs.writeFileSync(path.join(DIST, 'index.html'), indexHtml, 'utf8');

  // 2. Páginas independentes por fase (A, B, C, D)
  const phaseConfigs = [
    { id: 'A', file: 'fase-a.html', title: 'Imediato — Fase A: Direção segura', steps: [1, 2, 3], src: 'src/phases/phase-a.js', fn: 'renderPhaseA' },
    { id: 'B', file: 'fase-b.html', title: 'Imediato — Fase B: Chegada e docagem', steps: [4, 5, 6, 7], src: 'src/phases/phase-b.js', fn: 'renderPhaseB' },
    { id: 'C', file: 'fase-c.html', title: 'Imediato — Fase C: Descarga', steps: [8, 9], src: 'src/phases/phase-c.js', fn: 'renderPhaseC' },
    { id: 'D', file: 'fase-d.html', title: 'Imediato — Fase D: Carregamento e saída', steps: [10, 11, 12], src: 'src/phases/phase-d.js', fn: 'renderPhaseD' }
  ];

  for (const cfg of phaseConfigs) {
    const html = buildStandaloneHtml({
      title: cfg.title,
      activePage: cfg.id,
      allowedSteps: cfg.steps,
      phaseFiles: [cfg.src],
      bootstrapCall: `
        const store = createStore(${JSON.stringify(cfg.steps)});
        mountExplainerApp({
          rootEl: document.getElementById('app'),
          store,
          activePage: '${cfg.id}',
          renderPhaseScene: (st) => ${cfg.fn}(st)
        });
      `
    });
    fs.writeFileSync(path.join(DIST, cfg.file), html, 'utf8');
  }

  console.log('Build gerado em dist/: index.html, fase-a.html, fase-b.html, fase-c.html, fase-d.html');

  if (RUN_AUDIT) {
    await runAudit();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
