"""Régua didática do simulador do POP (roda em navegador real, sobre dist/ servido localmente).

Portões (cada um imprime PASS/FAIL e o número medido):
  G1  nenhuma etapa já vem liberada sem ação do aluno (estado inicial reprova o critério);
  G2  todo controle de toda etapa tem dica própria (.ctrl-dica) e foco na cena (data-foco);
  G3  a ordem errada é cobrada nas etapas 6, 7 e 12 (gate reprova e o motivo cita a ordem);
  G4  no celular (375×812): cena 3D com pelo menos 300 px, ação principal visível sem rolar e nada mais largo que a tela;
  G5  nenhum "[CONFIRMAR" aparece cru para o aluno, e os valores a confirmar têm marca discreta;
  G6  há cartão de abertura (objetivo da fase) e resumo de fechamento ao concluir a última etapa;
  G7  o atalho que resolve a etapa não é o botão principal (rótulo "Mostrar como se faz", sem cor de ação);
  G8  cada ação do aluno gera retorno imediato no painel (#feedback muda de texto);
  G9  zero erros de página, em todas as 5 páginas;
  G10 cada página de fase abre só com as etapas daquela fase;
  G11 experiência visual: a área livre da cena (sem painel, barras e menus) cobre pelo menos 60% da tela no computador
      (1366×768 e 1280×720) e 55% no celular (375×812), e a página não rola;
  G12 as peças que flutuam sobre a cena (topo, câmera, linha do tempo, painel) não se sobrepõem, nas mesmas 3 telas.
Uso: python scripts/medir_didatica.py <url-base, ex.: http://127.0.0.1:5191/>
"""
import json
import sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/") + "/"
PAGINAS = ["index.html", "fase-a.html", "fase-b.html", "fase-c.html", "fase-d.html"]
res = {}


def portao(nome, ok, medida):
    res[nome] = (ok, medida)
    print(("PASS " if ok else "FAIL ") + nome + " | " + json.dumps(medida, ensure_ascii=False))


with sync_playwright() as pw:
    nav = pw.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    erros = []

    def abrir(pagina, vw=1280, vh=800):
        pg = nav.new_page(viewport={"width": vw, "height": vh})
        pg.on("pageerror", lambda e: erros.append(f"{pagina}: {e}"))
        pg.goto(BASE + pagina)
        pg.wait_for_function("!!window.__IMEDIATO_APP__", timeout=30000)
        pg.wait_for_timeout(300)
        return pg

    # G1 — estado inicial de cada etapa reprova o critério
    pg = abrir("index.html")
    livres = pg.evaluate("[1,2,3,4,5,6,7,8,9,10,11,12].filter(i => window.__IMEDIATO_APP__.evaluateStepGate(i).ok)")
    portao("G1 nada liberado sem ação", len(livres) == 0, {"etapas_ja_liberadas": livres})

    # G2 + G5 + G8 — percorre as 12 etapas
    sem_dica, sem_foco, total_ctrl, crus, marcas, sem_retorno = [], [], 0, [], 0, []
    for i in range(1, 13):
        pg.evaluate(f"window.__IMEDIATO_APP__.goToStep({i}, true)")
        pg.wait_for_timeout(120)
        d = pg.evaluate("""() => {
          const ctr = [...document.querySelectorAll('#panel-controls input')];
          return {
            n: ctr.length,
            semDica: ctr.filter(c => { const b = c.closest('[data-ctrl]'); return !b || !(b.querySelector('.ctrl-dica')?.textContent.trim()); }).length,
            semFoco: ctr.filter(c => { const b = c.closest('[data-ctrl]'); return !b || !b.dataset.foco; }).length,
            cru: (document.querySelector('.app-shell')?.innerText.match(/\\[CONFIRMAR/g) || []).length,
            marcas: document.querySelectorAll('.a-confirmar').length
          };
        }""")
        total_ctrl += d["n"]
        if d["semDica"]: sem_dica.append(i)
        if d["semFoco"]: sem_foco.append(i)
        if d["cru"]: crus.append(i)
        marcas += d["marcas"]
        # G8 — mexe no primeiro controle e vê se o retorno muda
        antes = pg.evaluate("document.querySelector('#feedback')?.textContent || ''")
        pg.evaluate("""() => { const c = document.querySelector('#panel-controls input'); if (!c) return;
          if (c.type === 'checkbox') c.click(); else { c.value = c.min; c.dispatchEvent(new Event('input', {bubbles: true})); } }""")
        pg.wait_for_timeout(120)
        depois = pg.evaluate("document.querySelector('#feedback')?.textContent || ''")
        if not depois.strip() or depois == antes:
            sem_retorno.append(i)
    portao("G2 dica e foco em todo controle", total_ctrl > 0 and not sem_dica and not sem_foco,
           {"controles": total_ctrl, "etapas_sem_dica": sem_dica, "etapas_sem_foco": sem_foco})
    portao("G5 sem [CONFIRMAR] cru, com marca", not crus and marcas > 0, {"etapas_com_cru": crus, "marcas_a_confirmar": marcas})
    portao("G8 retorno a cada ação", not sem_retorno, {"etapas_sem_retorno": sem_retorno})

    # G3 — ordem errada cobrada
    ordem = pg.evaluate("""() => {
      const A = window.__IMEDIATO_APP__, s = A.store.getState(), r = {};
      const fresh = JSON.parse(JSON.stringify(s));
      // 6: chave no claviculário com motor ligado
      Object.assign(s.step6, {parkingBrake: true, engineOff: false, keyInCabinet: true, chocksPlaced: false, dockRestraint: false});
      r.e6 = A.evaluateStepGate(6);
      // 7: rampa descida com portas fechadas
      Object.assign(s.step7, {sealChecked: true, doorsOpenPct: 0, rampDeployedPct: 100});
      r.e7 = A.evaluateStepGate(7);
      // 12: chave devolvida com trava engatada e calços no lugar
      Object.assign(s.step12, {doorsClosed: true, newSealApplied: true, restraintReleased: false, chocksRemoved: false, keyReturned: true});
      r.e12 = A.evaluateStepGate(12);
      Object.assign(s, fresh);
      return r;
    }""")
    cobra = {k: (not v["ok"]) and ("ordem" in (v.get("reason") or "").lower() or "antes" in (v.get("reason") or "").lower())
             for k, v in ordem.items()}
    portao("G3 ordem errada cobrada (6, 7, 12)", all(cobra.values()), {k: ordem[k]["reason"] for k in ordem})

    # G7 — atalho rebaixado
    g7 = pg.evaluate("""() => { const b = [...document.querySelectorAll('button')].find(x => /cumprir crit|mostrar como/i.test(x.textContent));
      return b ? {rotulo: b.textContent.trim(), classe: b.className} : null; }""")
    ok7 = bool(g7) and "mostrar como" in g7["rotulo"].lower() and not any(c in g7["classe"] for c in ("btn-ok", "btn-primary"))
    portao("G7 atalho não é o principal", ok7, g7)

    # G6 — abertura e fechamento
    pg.close()
    pg = abrir("index.html")
    abertura = pg.evaluate("!!document.querySelector('#intro-card') && getComputedStyle(document.querySelector('#intro-card')).display !== 'none'")
    pg.evaluate("""() => { const A = window.__IMEDIATO_APP__; for (let i = 1; i <= 12; i++) { A.goToStep(i, true); A.completeStep(i); } A.tryNext(); }""")
    pg.wait_for_timeout(200)
    fecho = pg.evaluate("!!document.querySelector('#recap-card') && getComputedStyle(document.querySelector('#recap-card')).display !== 'none'")
    portao("G6 abertura e fechamento", abertura and fecho, {"abertura": abertura, "fechamento": fecho})
    pg.close()

    # G4 — celular
    pg = nav.new_page(viewport={"width": 375, "height": 812}, is_mobile=True, has_touch=True, device_scale_factor=2)
    pg.on("pageerror", lambda e: erros.append(f"celular: {e}"))
    pg.goto(BASE + "index.html"); pg.wait_for_function("!!window.__IMEDIATO_APP__", timeout=30000)
    pg.evaluate("document.querySelector('#intro-start')?.click()")
    pg.wait_for_timeout(300)
    m = pg.evaluate("""() => { const c = document.querySelector('#scene-3d-host').getBoundingClientRect();
      const b = document.querySelector('#btn-next').getBoundingClientRect();
      return {cena_px: Math.round(c.height), proximo_topo: Math.round(b.top), proximo_base: Math.round(b.bottom), vh: innerHeight,
              largura_layout: document.documentElement.scrollWidth}; }""")
    ok4 = m["cena_px"] >= 300 and m["proximo_base"] <= m["vh"] and m["proximo_topo"] >= 0 and m["largura_layout"] <= 375
    portao("G4 celular: cena >= 300 px e Próximo visível", ok4, m)
    pg.close()

    # G4b — computador (1366×768 e 1280×720): Próximo visível sem rolar
    ruins = {}
    for vw, vh in ((1366, 768), (1280, 720)):
        x = abrir("index.html", vw, vh)
        x.evaluate("window.__IMEDIATO_APP__.fecharIntro()"); x.wait_for_timeout(200)
        x.evaluate("document.querySelector('#panel-controls input').click()"); x.wait_for_timeout(200)
        b = x.evaluate("""(() => { const r = document.querySelector('#btn-next').getBoundingClientRect(), f = document.querySelector('#feedback').getBoundingClientRect(),
          a = document.querySelector('.panel-actions').getBoundingClientRect(), p = document.querySelector('.panel-card').getBoundingClientRect();
          return {base: Math.round(r.bottom), vh: innerHeight, sw: document.documentElement.scrollWidth,
                  retorno_visivel: f.top >= p.top && f.bottom <= a.top + 2 && f.height > 10}; })()""")
        if b["base"] > b["vh"] or b["sw"] > vw or not b["retorno_visivel"]: ruins[f"{vw}x{vh}"] = b
        x.close()
    portao("G4b computador: Próximo e retorno visíveis", not ruins, ruins or "ok nas 2 telas")

    # G11 — área livre da cena em relação à tela inteira
    JS_AREA = """() => { const A = window.__IMEDIATO_APP__; const m = A.medirEnquadramento();
      const r = document.querySelector('.viewport-3d-wrap').getBoundingClientRect(), i = m.insets;
      const livre = Math.max(0, r.width - (i.left || 0) - (i.right || 0)) * Math.max(0, r.height - i.top - i.bottom);
      const pecas = ['.hud-topo', '.toolbar-3d', '.timeline-card', '.panel-card'].map(s => document.querySelector(s)).filter(e => e && getComputedStyle(e).display !== 'none')
        .map(e => [e.className.split(' ')[0], e.getBoundingClientRect()]).filter(([, r]) => r.width > 0 && r.height > 0);
      const choques = [];
      for (let a = 0; a < pecas.length; a++) for (let b = a + 1; b < pecas.length; b++) {
        const [na, ra] = pecas[a], [nb, rb] = pecas[b];
        if (ra.left < rb.right - 1 && ra.right > rb.left + 1 && ra.top < rb.bottom - 1 && ra.bottom > rb.top + 1) choques.push(na + ' x ' + nb);
      }
      return {fracao: +(livre / (innerWidth * innerHeight)).toFixed(3), rola: document.scrollingElement.scrollHeight > innerHeight + 2, choques}; }"""
    area = {}
    for vw, vh, movel, minimo in ((1366, 768, False, 0.60), (1280, 720, False, 0.60), (375, 812, True, 0.55)):
        x = nav.new_page(viewport={"width": vw, "height": vh}, is_mobile=movel, has_touch=movel)
        x.on("pageerror", lambda e: erros.append(f"area: {e}"))
        x.goto(BASE + "index.html"); x.wait_for_function("!!window.__IMEDIATO_APP__", timeout=30000)
        x.evaluate("window.__IMEDIATO_APP__.fecharIntro()"); x.evaluate("window.__IMEDIATO_APP__.goToStep(1, true)"); x.wait_for_timeout(400)
        m = x.evaluate(JS_AREA)
        area[f"{vw}x{vh}"] = {**m, "minimo": minimo, "ok": m["fracao"] >= minimo and not m["rola"]}
        for etapa_teste in (10, 6):   # nomes de etapa longos alargam a linha do tempo
            x.evaluate(f"window.__IMEDIATO_APP__.goToStep({etapa_teste}, true)"); x.wait_for_timeout(150)
            area[f"{vw}x{vh}"]["choques"] = area[f"{vw}x{vh}"]["choques"] + [c + f" (e{etapa_teste})" for c in x.evaluate(JS_AREA)["choques"]]
        x.close()
    portao("G11 cena ocupa a tela", all(v["ok"] for v in area.values()), {k: {"fracao": v["fracao"], "rola": v["rola"]} for k, v in area.items()})
    portao("G12 peças sem sobreposição", not any(v["choques"] for v in area.values()), {k: v["choques"] for k, v in area.items()})

    # G9 — erros nas 5 páginas; G10 — cada página de fase só tem as etapas dela
    esperado = {"index.html": 12, "fase-a.html": 3, "fase-b.html": 4, "fase-c.html": 2, "fase-d.html": 3}
    contagem = {}
    for p in PAGINAS:
        x = abrir(p); x.wait_for_timeout(400)
        contagem[p] = x.evaluate("window.__IMEDIATO_APP__.store.getAllowedSteps().length")
        x.close()
    portao("G10 cada página com as suas etapas", contagem == esperado, contagem)
    portao("G9 zero erros de página", not erros, {"erros": erros[:5]})
    nav.close()

falhas = [k for k, (ok, _) in res.items() if not ok]
print(f"TOTAL: {len(res) - len(falhas)}/{len(res)} portões")
sys.exit(1 if falhas else 0)
