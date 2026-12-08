# Imediato — POP Direção segura, carga e descarga de caminhões

Explicador interativo em tema claro (`--light`) e português do Brasil (`pt-BR`) do POP **Direção segura, carga e descarga de caminhões** para treinamento de T&D e consulta rápida na doca.

## Artefatos gerados

- **Páginas HTML independentes (`dist/` e `docs/`):**
  - `index.html` — Página índice unificada (12 etapas / 4 fases) com links para as 4 fases
  - `fase-a.html` — Fase A: Direção segura (Etapas 1–3)
  - `fase-b.html` — Fase B: Chegada e docagem (Etapas 4–7)
  - `fase-c.html` — Fase C: Descarga (Etapas 8–9)
  - `fase-d.html` — Fase D: Carregamento e saída (Etapas 10–12)
- **3 PDFs A4 para afixar na doca (`dist/pdfs/` e `docs/pdfs/`):**
  - `01-poster-doca-A4.pdf` — Pôster A4 (1 página)
  - `02-desenho-tecnico-A4.pdf` — Desenho Técnico A4 (1 página)
  - `03-explicador-2paginas-A4.pdf` — Explicador A4 (2 páginas)
- **Verificação visual e automatizada (`verification/`):**
  - `step-01.png` .. `step-12.png`, `step-06-error-mode.png`, `contact-sheet.png` e `report.json`

## Arquitetura técnica

- **Contrato único:** `spec.json` (escala, paleta `--light`, dimensões da carreta 15 m / 3 eixos / 28 paletes PBR, doca e esquema de estado).
- **Núcleo SVG isométrico:** `src/core/iso.js` + `src/phases/phase-{a,b,c,d}.js` (sem figuras humanas; apenas marcadores ①②③ e zonas de exclusão hachuradas).
- **WebGL restrito a 3 emissores:** `src/core/webgl-lights.js` (semáforo de doca, faróis do cavalo mecânico e giroflex da empilhadeira).
- **3D (beta) restrito a 2 peças:** `src/core/mesh3d.js` (portas do baú abrindo e rampa niveladora descendo sobre o assoalho do baú).

## Comandos

```bash
npm install
npm run audit   # Compila dist/ e executa auditoria determinística (--audit)
npm run print   # Gera os 3 PDFs A4 em dist/pdfs/
npm run verify  # Captura 12 screenshots + folha de contato + testes dos medidores (Etapas 6 e 10)
```
