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

### Câmeras e enquadramento (08/12/2026)

- **Enquadramento automático**: cada etapa tem um assunto (caminhão inteiro, frente + veículo à frente, traseira + doca, carreta...). A câmera calcula a distância para que o assunto caiba inteiro na área livre da cena, em qualquer tela. No celular (tela estreita), ela gira para olhar ao longo do caminhão.
- **Área livre medida**: a barra de câmeras no topo e a dica no rodapé são descontadas (view offset), e nada importante fica atrás delas.
- **Foco de tarefa**: a câmera se aproxima da peça sem perder o contexto. Se a peça está fora do assunto da etapa (como a cabine na etapa 6), o quadro passa a incluí-la.
- **Pinos sem sobreposição**: o do foco tem prioridade, depois os alertas vermelhos, os amarelos e o resto. **Alerta nunca some**: se o ponto sai do quadro, o pino fica preso na borda, tracejado, com seta para onde está.
- Os presets Lateral, Topo e Doca seguem a mesma regra; ao girar com o mouse ou o dedo, a câmera respeita a escolha do aluno.

```powershell
python scripts/medir_camera.py http://127.0.0.1:5191/          # enquadramento novo
python scripts/medir_camera.py http://127.0.0.1:5191/ --fixa   # câmeras fixas antigas, para comparar
```

6 critérios em 375×812 (celular), 1366×768 e 1280×720, nas 12 etapas e em cada tarefa: assunto inteiro na área livre, assunto ocupando pelo menos 55% dela, ponto em foco dentro da área com margem de 8%, pinos sem sobreposição e dentro da área, câmera acima do chão, todo alerta visível. Câmeras fixas antigas: 38 casos reprovados. Esta versão: 0.

### Tela imersiva (08/12/2026)

A cena 3D ocupa a tela inteira e a página não rola; o resto flutua sobre ela em peças compactas, e a câmera desconta cada peça ao enquadrar.

- **Topo**: uma linha só, com a etapa, a situação (liberado ou bloqueado) e o menu **Fases ▾**.
- **Computador**: painel de tarefas flutuante à direita (310 px, com rolagem própria, retorno e navegação presos embaixo); linha do tempo em pontos numerados e câmera na base.
- **Celular**: folha de baixo com 36% da altura (objetivo em 2 linhas, tarefas, retorno e navegação presos); câmera vira o botão 🎥 no topo.
- **▾ Recolher**: o painel fica só com progresso, retorno e navegação, e a cena ganha o resto da tela.
- **Abertura e resumo**: cartão compacto no canto, com a cena visível atrás.

Portão G11 da régua didática: área livre da cena de pelo menos 60% da tela no computador e 55% no celular, sem rolagem. Layout anterior: 35% e 34% (reprova). Esta versão: 65% (1366×768), 63% (1280×720) e 57% (375×812).

### Câmera livre e foco por peça (08/12/2026)

- **🔓 Livre**: a câmera fica onde o aluno a deixou; tocar nas tarefas marca a peça (anel e pino) sem puxar a câmera. Trocar de etapa recentra uma vez.
- **Controles sem trava**: arrastar gira; botão direito, Shift ou Ctrl arrastando move; a roda ou a pinça com 2 dedos aproxima (de 1,5 m a 70 m); 2 dedos arrastando movem; duplo clique centra no ponto clicado.
- **Foco por peça**: cada tarefa tem a caixa da própria peça, a direção de olhar e a distância mínima (tabela `VISTA` em `src/3d/scene3d.js`). No celular, peças compridas (descanso, pátio) são vistas pela ponta.
- **Claviculário**: saiu de trás da parede interna da doca para a face externa, à altura de quem está no chão, com placa escura atrás.
- **Névoa** acompanha a distância da câmera: o assunto não desbota nem de longe.

Régua `scripts/medir_camera.py`, portões novos:
- C7: peça em foco visível em pelo menos 3 de 5 raios;
- C8: maior lado da peça com pelo menos 15% da área livre;
- C9: no modo Livre, as tarefas não movem a câmera.

Resultado: 0 reprovados em C1–C9 nas 3 telas, com a peça em foco entre 0,18 e a mediana de 0,60. O site anterior reprova em 126 casos, incluindo o C9.

A régua didática ganhou o G12: as peças flutuantes não se sobrepõem. Ela reprova quando se força a barra de câmera para o canto.

### Caminhão da frota e cenários (08/12/2026)

- **Etapa 9**: a câmera não persegue mais a empilhadeira. Os focos da empilhadeira e da zona enquadram o percurso inteiro, parado; no foco do garfo, a empilhadeira estaciona. O novo portão **C10** da régua de câmera confere, com a animação ligada, que a câmera fica parada depois de chegar ao foco (no máximo 5 cm em 1,5 s), no computador e no celular. Antes: 5,33 m. Depois: 0,007 m.
- **Caminhão Imediato**: pintura conferida em foto da frota (2023).
  - Cabine: branca e alta, com o número da frota na vertical e o logo na porta.
  - Carreta: sider de lona azul (#1f43a3), com «IMEDIATO Transportes» em branco, painel branco na frente, traços curvos, catracas, trilhos e lanternas.
  - Tudo é desenhado em canvas (`src/3d/models.js`), sem arquivo de logo.
  - No modo «Por dentro», a lona de fora some por inteiro para não ficar fantasma sobre a carga.
- **Cenários** (`src/3d/cenario.js`):
  - garagem da base com frota estacionada (etapa 1);
  - rodovia com pista, defensa, árvores, morros e placas, que andam junto com as faixas (etapas 2 e 3);
  - ponto de parada com cobertura e prédio de apoio (etapa 3);
  - portaria com cancela, alambrado, placa e pintura de 10 km/h, lombada e setas (etapa 4);
  - centro de distribuição em corte, com docas vizinhas, frota encostada e porta-paletes com carga (etapas 5 a 12).
- **Regras do cenário**:
  - do lado da câmera (+Z), só pintura de piso e peças baixas;
  - nada entra nos grupos que viram caixa de foco;
  - peças repetidas saem em lote (InstancedMesh);
  - sem figuras humanas;
  - número só o do POP (10 km/h).

### Valores ainda a confirmar com a Imediato

Distância de seguimento (3 s), limite de jornada (5h30 + pausa de 30 min, Lei 13.103/2015 e regra interna), velocidade no pátio e na saída (10 km/h), altura dos garfos (até 15 cm), limites de peso por eixo, número de pontos de amarração (7) e a resolução do CONTRAN de amarração, cor da marca e modelo da frota.
