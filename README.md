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

## Didática v2 (ramo `didatica-v2`, 08/12/2026)

O simulador passou a ensinar em ciclo: **objetivo → tarefas na ordem → retorno imediato → portão de segurança**.

- **Abertura** com a missão da página (POP completo ou a fase) e como usar; **resumo** ao concluir, com números da prática e as regras de ouro de cada etapa.
- **Tarefas guiadas**: cada controle tem uma dica curta e, ao tocar, a câmera vai até a peça certa (rodas, faróis, claviculário, trava, rampa, garfo, eixos...) com um anel pulsante.
- **Retorno a cada ação** (certo, o que falta, ordem errada), sempre à vista: no celular, preso acima da barra de navegação; no computador, acima dos botões.
- **Nada já vem pronto**: etapas 2, 4, 5 e 10 começam num estado inseguro, e o aluno precisa corrigir.
- **Ordem cobrada** nas etapas 5, 6, 7 e 12 (por exemplo, chave só depois de desligar o motor; rampa só com portas 100% abertas; chave devolvida só depois de soltar a trava e recolher os calços).
- **"Mostrar como se faz"** (botão secundário) e **"Demonstração"** fazem cada tarefa devagar, com narração, em vez de pular a etapa.
- **"E se der errado?"** mostra o erro comum na cena, a consequência e como evitar.
- **Valores a confirmar** aparecem com uma marca discreta (*) e a nota "valor de referência, a confirmar no POP oficial", em vez do texto `[CONFIRMAR]` cru.
- **Celular**: cena 3D fixa no topo (40% da altura, mínimo 300 px) e navegação presa no rodapé.
- **Correção**: as páginas `fase-a..d.html` abriam com as 12 etapas (o build não passava a lista de etapas); agora cada uma abre só com as suas.

### Régua didática

```powershell
cd dist; python -m http.server 5191
python scripts/medir_didatica.py http://127.0.0.1:5191/
```

11 portões: nada liberado sem ação, dica e foco em todo controle, ordem errada cobrada, celular (cena e Próximo visíveis, sem transbordo), computador (Próximo e retorno visíveis em 1366×768 e 1280×720), sem `[CONFIRMAR]` cru, abertura e fechamento, atalho não é o botão principal, retorno a cada ação, zero erros de página, cada página de fase com as suas etapas. Versão anterior: 1/9. Esta versão: 11/11.

### Valores ainda a confirmar com a Imediato

Distância de seguimento (3 s), limite de jornada (5h30 + pausa de 30 min, Lei 13.103/2015 e regra interna), velocidade no pátio e na saída (10 km/h), altura dos garfos (até 15 cm), limites de peso por eixo, número de pontos de amarração (7) e a resolução do CONTRAN de amarração, cor da marca e modelo da frota.
