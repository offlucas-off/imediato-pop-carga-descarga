"""Régua de enquadramento da câmera do simulador (navegador real, 1 navegador, telas em sequência).

Para cada tela (celular 375×812, computador 1366×768 e 1280×720) e cada etapa (1 a 12):
  C1  o assunto da etapa cabe inteiro na área livre da cena (sem a barra de câmera e a dica);
  C2  o assunto ocupa a cena: pelo menos 55% da largura ou da altura livre (não fica pequeno);
  C3  em cada tarefa, o ponto em foco fica dentro da área livre, com 8% de margem;
  C4  os pinos não se sobrepõem e ficam dentro da área livre;
  C5  a câmera fica acima do chão (y > 1 m);
  C6  todo alerta ativo (vermelho ou amarelo) continua visível em qualquer foco.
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
    const m = A.medirEnquadramento(); focos.push({foco: t.foco, ponto: m.foco, pinos: m.pinos, alertas: m.alertasAtivos, w: m.w, h: m.h, insets: m.insets, camY: m.camY});
  }
  return {geral, focos};
}"""


def sobrepoe(a, b):
    return a["l"] < b["l"] + b["w"] - 1 and a["l"] + a["w"] - 1 > b["l"] and a["t"] < b["t"] + b["h"] - 1 and a["t"] + a["h"] - 1 > b["t"]


falhas = {"C1": [], "C2": [], "C3": [], "C4": [], "C5": [], "C6": []}
ocupacoes = []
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
        pg.close()
    nav.close()

print(("MODO CÂMERA FIXA (comparação)" if FIXA else "MODO ENQUADRAMENTO AUTOMÁTICO"))
print(f"ocupação do assunto: mínima {min(ocupacoes):.2f}, mediana {sorted(ocupacoes)[len(ocupacoes) // 2]:.2f}")
total = 0
for k, v in falhas.items():
    total += len(v)
    print(("PASS " if not v else "FAIL ") + k + f" | {len(v)} casos" + ("" if not v else " | " + json.dumps(v[:6], ensure_ascii=False)))
print(f"focos medidos com alerta ativo (C6 tem o que medir): {len(com_alerta)}")
print("TOTAL de casos reprovados:", total)
sys.exit(1 if total else 0)
