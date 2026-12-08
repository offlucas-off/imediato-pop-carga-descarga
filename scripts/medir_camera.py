"""Régua de enquadramento da câmera do simulador (navegador real, 1 navegador, telas em sequência).

Para cada tela (celular 375×812, computador 1366×768 e 1280×720) e cada etapa (1 a 12):
  C1  o assunto da etapa cabe inteiro na área livre da cena (sem a barra de câmera e a dica);
  C2  o assunto ocupa a cena: pelo menos 55% da largura ou da altura livre (não fica pequeno);
  C3  em cada tarefa, o ponto em foco fica dentro da área livre, com 8% de margem;
  C4  os pinos não se sobrepõem e ficam dentro da área livre;
  C5  a câmera fica acima do chão (y > 1 m);
  C6  todo alerta ativo (vermelho ou amarelo) continua visível em qualquer foco;
  C7  a peça em foco não fica tapada: pelo menos 3 de 5 raios da câmera chegam nela sem bater em outra coisa;
  C8  a peça em foco aparece grande: o maior lado dela na tela tem pelo menos 15% do menor lado da área livre;
  C9  câmera livre: no modo Livre, tocar nas tarefas não move a câmera;
  C10 com animação ligada, a câmera para depois de chegar ao foco (anda no máximo 5 cm em 1,5 s).
Com --fixa mede o modo de comparação (câmeras fixas antigas): deve reprovar.
Uso: python scripts/medir_camera.py <url-base> [--fixa]
"""
import json
import sys
from playwright.sync_api import sync_playwright

BASE = sys.argv[1].rstrip("/") + "/"
FIXA = "--fixa" in sys.argv
TELAS = [(375, 812, True), (1366, 768, False), (1280, 720, False)]
TOL = 2

JS_MEDIR = """async ({step, fixa}) => {
  const A = window.__IMEDIATO_APP__; window.__camFixa = fixa;
  const espera = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  A.goToStep(step, true); A.scene3d.focusOn(null); A.snapNow(); await espera(); A.snapNow(); await espera();
  const geral = A.medirEnquadramento();
  const tarefas = [...document.querySelectorAll('#panel-controls .ctrl')].map(b => ({foco: b.dataset.foco, rotulo: b.querySelector('.ctrl-rotulo').textContent.trim()}));
  const focos = [];
  for (const t of tarefas) {
    A.scene3d.focusOn(t.foco, t.rotulo); A.snapNow(); await espera(); A.snapNow(); await espera();
    const m = A.medirEnquadramento(); focos.push({foco: t.foco, ponto: m.foco, peca: m.peca, pinos: m.pinos, alertas: m.alertasAtivos, w: m.w, h: m.h, insets: m.insets, camY: m.camY});
  }
  return {geral, focos};
}"""


def sobrepoe(a, b):
    return a["l"] < b["l"] + b["w"] - 1 and a["l"] + a["w"] - 1 > b["l"] and a["t"] < b["t"] + b["h"] - 1 and a["t"] + a["h"] - 1 > b["t"]


falhas = {"C1": [], "C2": [], "C3": [], "C4": [], "C5": [], "C6": [], "C7": [], "C8": [], "C9": [], "C10": []}
ocupacoes = []
tamanhos = []
movimentos = []
com_alerta = []
with sync_playwright() as pw:
    nav = pw.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    for vw, vh, movel in TELAS:
        pg = nav.new_page(viewport={"width": vw, "height": vh}, is_mobile=movel, has_touch=movel, device_scale_factor=1)
        pg.emulate_media(reduced_motion="reduce")
        pg.goto(BASE + "index.html")
        pg.wait_for_function("!!window.__IMEDIATO_APP__", timeout=30000)
        pg.evaluate("window.__IMEDIATO_APP__.fecharIntro()")
        pg.wait_for_timeout(300)
        tela = f"{vw}x{vh}"
        for step in range(1, 13):
            r = pg.evaluate(JS_MEDIR, {"step": step, "fixa": FIXA})
            g = r["geral"]
            w, h, ins, s = g["w"], g["h"], g["insets"], g["sujeito"]
            top, bot = ins["top"], h - ins["bottom"]
            esq, dir_ = ins.get("left", 0), w - ins.get("right", 0)
            if s["x0"] < esq - TOL or s["x1"] > dir_ + TOL or s["y0"] < top - TOL or s["y1"] > bot + TOL:
                falhas["C1"].append(f"{tela} e{step} assunto {round(s['x0'])},{round(s['y0'])}-{round(s['x1'])},{round(s['y1'])} livre {round(esq)},{round(top)}-{round(dir_)},{round(bot)}")
            ocup = max((min(s["x1"], dir_) - max(s["x0"], esq)) / (dir_ - esq), (min(s["y1"], bot) - max(s["y0"], top)) / (bot - top))
            ocupacoes.append(ocup)
            if ocup < 0.55:
                falhas["C2"].append(f"{tela} e{step} ocupa {ocup:.2f}")
            if g["camY"] <= 1:
                falhas["C5"].append(f"{tela} e{step} y={g['camY']:.2f}")
            for f in r["focos"]:
                p = f["ponto"]
                mx, my = 0.08 * (dir_ - esq), 0.08 * (bot - top)
                if not p or p["x"] < esq + mx or p["x"] > dir_ - mx or p["y"] < top + my or p["y"] > bot - my:
                    falhas["C3"].append(f"{tela} e{step} {f['foco']} em {round(p['x']) if p else '-'},{round(p['y']) if p else '-'}")
                pc = f.get("peca")
                if not pc and not FIXA:
                    falhas["C7"].append(f"{tela} e{step} {f['foco']} sem peça mensurável")
                if pc:
                    if pc["visivel"] < 0.6:
                        falhas["C7"].append(f"{tela} e{step} {f['foco']} visível {pc['visivel']:.1f}")
                    lado = max(pc["x1"] - pc["x0"], pc["y1"] - pc["y0"]) / min(dir_ - esq, bot - top)
                    tamanhos.append((lado, f"{tela} e{step} {f['foco']}"))
                    if lado < 0.15:
                        falhas["C8"].append(f"{tela} e{step} {f['foco']} {lado:.2f}")
                pins = f["pinos"]
                vistos = sum(1 for x in pins if x.get("alerta"))
                if f["alertas"]:
                    com_alerta.append(f"{tela} e{step}")
                if vistos < f["alertas"]:
                    falhas["C6"].append(f"{tela} e{step} {f['foco']} alertas {vistos}/{f['alertas']}")
                for i in range(len(pins)):
                    a = pins[i]
                    if a["t"] < top - TOL or a["t"] + a["h"] > bot + TOL or a["l"] < esq - TOL or a["l"] + a["w"] > dir_ + TOL:
                        falhas["C4"].append(f"{tela} e{step} {f['foco']} pino fora"); break
                    if any(sobrepoe(a, b) for b in pins[i + 1:]):
                        falhas["C4"].append(f"{tela} e{step} {f['foco']} pinos sobrepostos"); break
        if not FIXA:   # C9: no modo Livre, as tarefas não puxam a câmera
            livre = pg.evaluate("""async () => { const A = window.__IMEDIATO_APP__, e = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
              A.goToStep(6, true); A.snapNow(); await e(); A.scene3d.setCameraPreset('free', 6); A.snapNow(); await e();
              const antes = A.medirEnquadramento().camY + ':' + JSON.stringify(A.medirEnquadramento().sujeito);
              for (const b of document.querySelectorAll('#panel-controls .ctrl')) { b.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); A.snapNow(); await e(); }
              const pos = A.medirEnquadramento();
              const depois = pos.camY + ':' + JSON.stringify(pos.sujeito);
              A.scene3d.setCameraPreset('auto', 6);
              return {igual: antes === depois, preset: pos.preset}; }""")
            if not livre["igual"] or livre["preset"] != "free":
                falhas["C9"].append(f"{tela} {livre}")
        pg.close()
    # C10: com animação ligada (sem reduced motion), a câmera para depois de chegar ao foco (nada de girar ou seguir sem fim)
    for vw, vh, movel in ((1366, 768, False), (375, 812, True)):
     pg = nav.new_page(viewport={"width": vw, "height": vh}, is_mobile=movel, has_touch=movel)
     pg.goto(BASE + "index.html")
     pg.wait_for_function("!!window.__IMEDIATO_APP__", timeout=30000)
     pg.evaluate("window.__IMEDIATO_APP__.fecharIntro()")
     for step in range(1, 13):
         r = pg.evaluate("""async (step) => { const A = window.__IMEDIATO_APP__, dorme = (ms) => new Promise(r => setTimeout(r, ms));
           A.goToStep(step, true); const out = [];
           const focos = [null, ...[...document.querySelectorAll('#panel-controls .ctrl')].map(b => b.dataset.foco)];
           for (const f of focos) {
             A.scene3d.focusOn(f, f || ''); await dorme(1800);
             const a = A.medirEnquadramento().camPos; await dorme(1500); const b = A.medirEnquadramento().camPos;
             out.push({foco: f || '(etapa)', anda: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])});
           }
           return out; }""", step)
         for x in r:
             movimentos.append(x["anda"])
             if x["anda"] > 0.05:
                 falhas["C10"].append(f"{vw}x{vh} e{step} {x['foco']} andou {x['anda']:.2f} m em 1,5 s")
     pg.close()
    nav.close()

print(("MODO CÂMERA FIXA (comparação)" if FIXA else "MODO ENQUADRAMENTO AUTOMÁTICO"))
print(f"ocupação do assunto: mínima {min(ocupacoes):.2f}, mediana {sorted(ocupacoes)[len(ocupacoes) // 2]:.2f}")
total = 0
for k, v in falhas.items():
    total += len(v)
    print(("PASS " if not v else "FAIL ") + k + f" | {len(v)} casos" + ("" if not v else " | " + json.dumps(v[:6], ensure_ascii=False)))
print(f"focos medidos com alerta ativo (C6 tem o que medir): {len(com_alerta)}")
if tamanhos:
    tamanhos.sort()
    print(f"peça em foco, maior lado / área livre: menor {tamanhos[0][0]:.2f} ({tamanhos[0][1]}), mediana {tamanhos[len(tamanhos) // 2][0]:.2f}")
if movimentos:
    print(f"C10 câmera parada: maior deslocamento em 1,5 s = {max(movimentos):.3f} m ({len(movimentos)} focos)")
print("TOTAL de casos reprovados:", total)
sys.exit(1 if total else 0)
