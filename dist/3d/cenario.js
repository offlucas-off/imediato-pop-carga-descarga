/**
 * src/3d/cenario.js — o mundo em volta de cada etapa (1 unidade = 1 metro; mesma convenção de models.js).
 *
 *   garagem  (Etapa 1)      pátio da base da transportadora: galpão, vagas, frota estacionada
 *   rodovia  (Etapas 2–3)   pista, acostamento, defensa, árvores, morros e placas (rolam com as faixas na Etapa 2)
 *   descanso (Etapa 3)      ponto de parada: estacionamento, cobertura com mesas, prédio de apoio
 *   portaria (Etapa 4)      cancela, alambrado, guarita completa, placa e pintura de 10 km/h, lombada, setas
 *   cd       (Etapas 5–12)  centro de distribuição em corte (sem teto e sem a parede do lado da câmera):
 *                           fachada com docas vizinhas, frota encostada, porta-paletes com carga, faixas
 *
 * Regras de desenho (para não atrapalhar a câmera e as réguas):
 *  - nada alto do lado +Z (de onde a câmera olha) perto do caminhão: lá só pintura de piso, meio-fio e cones;
 *  - nada é filho dos grupos que viram caixa de foco (yardGroup, restBay, exclusionZone, doca, empilhadeira);
 *  - peças repetidas saem em lote (InstancedMesh): poucas chamadas de desenho; sombra só no que é grande.
 *  - sem figuras humanas; números só os do POP (10 km/h).
 */

import * as THREE from '../vendor/three.module.js';
import { lonaImediato } from './models.js';

const AZUL = '#1f43a3';

function sorteio(semente) {
  let s = semente >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

const caixaUnit = new THREE.BoxGeometry(1, 1, 1);
const cilUnit = new THREE.CylinderGeometry(0.5, 0.5, 1, 14);
const copaUnit = new THREE.IcosahedronGeometry(1, 0);

// Lote de peças iguais num só desenho. Cada item: [x, y, z, sx, sy, sz, rotY?, rotX?, rotZ?]
function lote(nome, geo, mat, itens, { sombra = false, recebe = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, itens.length);
  m.name = nome;
  m.userData.itens = itens.map((it) => it.slice());
  m.castShadow = sombra;
  m.receiveShadow = recebe;
  aplicarLote(m);
  return m;
}
const tmp = new THREE.Object3D();
function aplicarLote(m, dx = 0) {
  m.userData.itens.forEach((it, i) => {
    tmp.position.set(it[0] + dx, it[1], it[2]);
    tmp.rotation.set(it[7] || 0, it[6] || 0, it[8] || 0);
    tmp.scale.set(it[3], it[4], it[5]);
    tmp.updateMatrix();
    m.setMatrixAt(i, tmp.matrix);
  });
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingSphere();
}

function texCanvas(w, h, desenha, { repetir = null } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  desenha(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repetir) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repetir); }
  return t;
}

// Placa de texto (frente desenhada; verso cinza). linhas: [[texto, tamanhoPx, peso], ...]
function placa(nome, linhas, larg, alt, { fundo = AZUL, cor = '#ffffff', borda = '#ffffff', pxPorM = 220 } = {}) {
  const W = Math.round(larg * pxPorM), H = Math.round(alt * pxPorM);
  const tex = texCanvas(W, H, (g) => {
    g.fillStyle = fundo; g.fillRect(0, 0, W, H);
    if (borda) { g.strokeStyle = borda; g.lineWidth = Math.max(4, H * 0.04); g.strokeRect(g.lineWidth, g.lineWidth, W - 2 * g.lineWidth, H - 2 * g.lineWidth); }
    g.fillStyle = cor; g.textAlign = 'center'; g.textBaseline = 'middle';
    const total = linhas.reduce((a, l) => a + l[1] * 1.15, 0);
    let y = H / 2 - total / 2;
    for (const [txt, px, peso = 800] of linhas) {
      g.font = `${peso} ${px}px "Segoe UI", Arial, sans-serif`;
      g.fillText(txt, W / 2, y + px * 0.575); y += px * 1.15;
    }
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, alt), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  m.name = nome;
  return m;
}

// Pintura de piso (plano deitado, levemente acima do asfalto)
function pinturaPiso(nome, tex, larg, prof, x, z, y = 0.018, rotY = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, prof), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.set(-Math.PI / 2, 0, rotY);
  m.position.set(x, y, z);
  m.name = nome;
  return m;
}

const M = {
  fachada: null, branco: null, cinza: null, escuro: null, vidro: null, asfaltoPista: null, grama: null, concreto: null,
  morro: null, copa: null, tronco: null, amarelo: null, laranja: null, azulRack: null, madeira: null, carga: null,
  galvanizado: null, faixaBranca: null, faixaAmarela: null, pneu: null, aro: null, corte: null
};
function materiais() {
  if (M.branco) return M;
  const std = (color, r = 0.7, mt = 0.05, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: mt, ...extra });
  M.branco = std(0xf4f6f9, 0.45, 0.08);
  M.cinza = std(0xcbd3dd, 0.8);
  M.escuro = std(0x2b3442, 0.55, 0.35);
  M.vidro = std(0x223047, 0.15, 0.6);
  M.asfaltoPista = std(0xbcc5d1, 0.95);
  M.grama = std(0xd6e5cf, 1.0);
  M.concreto = std(0xdfe4ea, 0.9);
  M.morro = std(0xc8d8c4, 1.0, 0, { flatShading: true });
  M.copa = std(0x8fbf8a, 0.9, 0, { flatShading: true });
  M.tronco = std(0x8b6b4a, 0.9);
  M.amarelo = std(0xeab308, 0.5);
  M.laranja = std(0xea7a1a, 0.5, 0.2);
  M.azulRack = std(0x1f43a3, 0.45, 0.3);
  M.madeira = std(0xc89b63, 0.9);
  M.carga = std(0xdcb27c, 0.8);
  M.galvanizado = std(0xaab4c0, 0.35, 0.7);
  M.faixaBranca = new THREE.MeshBasicMaterial({ color: 0xffffff });
  M.faixaAmarela = new THREE.MeshBasicMaterial({ color: 0xeab308 });
  M.pneu = std(0x1e293b, 0.85, 0.1);
  M.aro = std(0x94a3b8, 0.35, 0.65);
  M.corte = std(0x94a3b8, 0.8);
  M.fachada = std(0xe8ecf1, 0.7, 0.1, {
    map: texCanvas(256, 256, (g, w, h) => {      // chapa metálica ondulada
      g.fillStyle = '#eef1f5'; g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(80,95,115,0.10)'; g.fillRect(x, 0, 5, h); }
    }, { repetir: [6, 1] })
  });
  return M;
}

/** Caminhão simplificado da frota (cabine branca + sider azul Imediato). Traseira da carreta em x = 0, frente em −x. */
function caminhaoFrota(nome, { cavalo = true } = {}) {
  const m = materiais();
  const g = new THREE.Group();
  g.name = nome;
  const lona = new THREE.MeshStandardMaterial({ map: lonaImediato(), roughness: 0.62 });
  const lonaLa = new THREE.MeshStandardMaterial({ map: lonaImediato(true), roughness: 0.62 });
  const bau = new THREE.Mesh(new THREE.BoxGeometry(13.6, 2.75, 2.5), [m.cinza, m.branco, m.branco, m.escuro, lona, lonaLa]);
  bau.position.set(-6.8, 2.68, 0);
  bau.castShadow = true;
  const chassi = new THREE.Mesh(caixaUnit, m.escuro);
  chassi.scale.set(13.4, 0.3, 2.0); chassi.position.set(-6.8, 1.08, 0);
  g.add(bau, chassi);
  const rodas = [];
  for (const ax of [-4.2, -2.95, -1.7]) for (const s of [-1, 1]) rodas.push([ax, 0.52, s * 1.1, 1.04, 0.34, 1.04, 0, Math.PI / 2]);
  if (cavalo) {
    for (const ax of [-17.0, -14.6]) for (const s of [-1, 1]) rodas.push([ax, 0.52, s * 1.08, 1.04, 0.34, 1.04, 0, Math.PI / 2]);
    const cab = new THREE.Mesh(caixaUnit, m.branco);
    cab.scale.set(2.45, 2.45, 2.45); cab.position.set(-16.75, 2.2, 0); cab.castShadow = true;
    const teto = new THREE.Mesh(caixaUnit, m.branco);
    teto.scale.set(2.2, 0.6, 2.38); teto.position.set(-16.6, 3.7, 0);
    const vidro = new THREE.Mesh(caixaUnit, m.vidro);
    vidro.scale.set(0.08, 0.85, 2.2); vidro.position.set(-17.99, 2.75, 0);
    const chassiCav = new THREE.Mesh(caixaUnit, m.escuro);
    chassiCav.scale.set(4.4, 0.3, 2.0); chassiCav.position.set(-15.9, 0.84, 0);
    g.add(cab, teto, vidro, chassiCav);
  } else {
    const pe = new THREE.Mesh(caixaUnit, m.escuro);   // pés de apoio (carreta solta)
    pe.scale.set(0.3, 0.95, 2.0); pe.position.set(-11.4, 0.48, 0);
    g.add(pe);
  }
  g.add(lote(nome + ' rodas', cilUnit, m.pneu, rodas, { recebe: false }));
  return g;
}

function postes(nome, pontos, altura = 8) {
  const m = materiais();
  const itens = [], lampadas = [];
  for (const [x, z, lado = 1] of pontos) {
    itens.push([x, altura / 2, z, 0.16, altura, 0.16]);
    itens.push([x, altura - 0.1, z + lado * 0.9, 0.1, 0.1, 1.8]);
    lampadas.push([x, altura - 0.22, z + lado * 1.6, 0.36, 0.12, 0.6]);
  }
  const g = new THREE.Group();
  g.add(lote(nome, caixaUnit, m.galvanizado, itens), lote(nome + ' luminárias', caixaUnit, m.branco, lampadas));
  return g;
}

function arvores(nome, rnd, n, zFaixas, x0, x1) {
  const m = materiais();
  const copas = [], troncos = [];
  for (let i = 0; i < n; i++) {
    const [za, zb] = zFaixas[i % zFaixas.length];
    const x = x0 + rnd() * (x1 - x0), z = za + rnd() * (zb - za), s = 1.4 + rnd() * 1.4, h = 1.6 + rnd() * 1.2;
    troncos.push([x, h / 2, z, 0.28, h, 0.28]);
    copas.push([x, h + s * 0.9, z, s, s * 1.25, s, rnd() * 6]);
  }
  return [lote(nome + ' troncos', caixaUnit, m.tronco, troncos), lote(nome + ' copas', copaUnit, m.copa, copas)];
}

// ===================================================================================================
export function buildCenario3D() {
  const m = materiais();
  const rnd = sorteio(1977);
  const rolantes = [];   // lotes e grupos que andam com as faixas da rodovia (Etapa 2)

  // ---------- GARAGEM (Etapa 1): base da transportadora ----------
  const garagem = new THREE.Group();
  garagem.name = 'cenário garagem';
  {
    const galpao = new THREE.Mesh(new THREE.BoxGeometry(40, 7, 12), [m.fachada, m.fachada, m.cinza, m.cinza, m.fachada, m.fachada]);
    galpao.position.set(-26, 3.5, -30);
    galpao.castShadow = true; galpao.receiveShadow = true;
    galpao.name = 'galpão da base';
    garagem.add(galpao);
    const portas = [];
    for (const x of [-40, -32, -24, -16]) portas.push([x, 2.6, -23.97, 5.2, 5.2, 0.1]);
    garagem.add(lote('portas de enrolar', caixaUnit, m.escuro, portas));
    const letreiro = placa('letreiro da base', [['IMEDIATO', 120], ['Transportes · Base operacional', 46, 500]], 12, 2.2);
    letreiro.position.set(-26, 6.05, -23.94);
    garagem.add(letreiro);
    // vagas da frota (linhas no piso, atrás do caminhão) e frota estacionada
    const linhas = [];
    for (const z of [-6.2, -10.8, -15.4, -20]) linhas.push([-22, 0.012, z, 40, 0.01, 0.14]);
    garagem.add(lote('vagas', caixaUnit, m.faixaBranca, linhas, { recebe: false }));
    const f1 = caminhaoFrota('frota estacionada 1');
    f1.position.set(-3.4, 0, -8.5);
    const f3 = caminhaoFrota('frota estacionada 3');
    f3.position.set(-12.0, 0, -17.7);
    garagem.add(f1, f3);
    // lado da câmera (+Z): só meio-fio, calçada e balizadores baixos
    garagem.add(lote('calçada', caixaUnit, m.concreto, [[-18, 0.07, 8.2, 60, 0.14, 2.4]]));
    garagem.add(lote('meio-fio', caixaUnit, m.cinza, [[-18, 0.1, 6.95, 60, 0.2, 0.18]]));
    const bal = [];
    for (let x = -42; x <= 6; x += 6) bal.push([x, 0.45, 6.6, 0.18, 0.9, 0.18]);
    garagem.add(lote('balizadores', cilUnit, m.amarelo, bal));
    garagem.add(postes('postes da base', [[-36, -22.5, 1], [-16, -22.5, 1], [4, -22.5, 1]]));
  }

  // ---------- RODOVIA (Etapas 2–3) ----------
  const rodovia = new THREE.Group();
  rodovia.name = 'cenário rodovia';
  {
    const pista = new THREE.Mesh(new THREE.PlaneGeometry(150, 8.9), m.asfaltoPista);
    pista.rotation.x = -Math.PI / 2; pista.position.set(-4, 0.008, -2.1); pista.receiveShadow = true;
    const gramaL = new THREE.Mesh(new THREE.PlaneGeometry(150, 40), m.grama);
    gramaL.rotation.x = -Math.PI / 2; gramaL.position.set(-4, 0.004, -26.6); gramaL.receiveShadow = true;
    const gramaP = new THREE.Mesh(new THREE.PlaneGeometry(150, 40), m.grama);
    gramaP.rotation.x = -Math.PI / 2; gramaP.position.set(-4, 0.004, 22.4); gramaP.receiveShadow = true;
    rodovia.add(pista, gramaL, gramaP);
    rodovia.add(lote('bordas da pista', caixaUnit, m.faixaBranca, [[-4, 0.016, 2.2, 150, 0.004, 0.16], [-4, 0.016, -6.4, 150, 0.004, 0.16]], { recebe: false }));
    rodovia.add(lote('defensa', caixaUnit, m.galvanizado, [[-4, 0.62, -7.2, 150, 0.32, 0.06]]));
    const postesDefensa = [];
    for (let x = -56; x < 48; x += 4) postesDefensa.push([x, 0.4, -7.3, 0.12, 0.8, 0.12]);
    const pd = lote('postes da defensa', caixaUnit, m.galvanizado, postesDefensa);
    rodovia.add(pd); rolantes.push(pd);
    for (const l of arvores('árvores da rodovia', rnd, 44, [[-30, -10], [-30, -12], [12, 30]], -56, 48)) { rodovia.add(l); rolantes.push(l); }
    const morros = [];
    for (const [x, z, sx, sy] of [[-60, -62, 34, 9], [-20, -70, 40, 12], [22, -64, 30, 8], [55, -70, 36, 11], [-45, 66, 30, 8], [30, 70, 36, 10]]) morros.push([x, 0, z, sx, sy, 14]);
    rodovia.add(lote('morros', copaUnit, m.morro, morros, { recebe: false }));
    // placas do lado direito de quem dirige (−Z): sem números que o POP não traz
    const placas = new THREE.Group();
    placas.name = 'placas da rodovia';
    const p1 = placa('placa distância', [['MANTENHA', 64], ['DISTÂNCIA', 64]], 2.4, 1.3, { fundo: '#f4f6f9', cor: '#111827', borda: '#111827' });
    p1.position.set(-30, 2.6, -8.6); p1.rotation.y = Math.PI / 2;
    const p2 = placa('placa parada', [['PONTO DE PARADA', 52], ['E DESCANSO ➜', 52]], 3.2, 1.5);
    p2.position.set(8, 2.8, -8.6); p2.rotation.y = Math.PI / 2;
    const hastes = lote('hastes das placas', caixaUnit, m.galvanizado, [[-30, 1.0, -8.6, 0.1, 2.0, 0.1], [7.2, 1.05, -8.6, 0.1, 2.1, 0.1], [8.8, 1.05, -8.6, 0.1, 2.1, 0.1]]);
    placas.add(p1, p2, hastes);
    rodovia.add(placas); rolantes.push(placas);
    const pr = postes('postes da rodovia', [[-40, -9, 1], [-14, -9, 1], [12, -9, 1], [38, -9, 1]], 9);
    rodovia.add(pr); rolantes.push(pr);
  }

  // ---------- DESCANSO (Etapa 3): ponto de parada ----------
  const descanso = new THREE.Group();
  descanso.name = 'cenário descanso';
  {
    descanso.add(lote('pátio do ponto de parada', caixaUnit, m.concreto, [[-8, 0.006, 13.6, 44, 0.004, 11]], { recebe: true }));
    const vagas = [];
    for (let x = -26; x <= 2; x += 4.5) vagas.push([x, 0.012, 11.2, 0.12, 0.004, 5.2]);
    descanso.add(lote('vagas do ponto de parada', caixaUnit, m.faixaBranca, vagas, { recebe: false }));
    // cobertura com mesas e prédio de apoio, para o lado da frente (+X), longe da linha da câmera
    const cob = [[8, 3.0, 12.2, 7, 0.16, 4.2]];
    for (const [x, z] of [[4.8, 10.4], [11.2, 10.4], [4.8, 14], [11.2, 14]]) cob.push([x, 1.5, z, 0.14, 3.0, 0.14]);
    descanso.add(lote('cobertura', caixaUnit, m.escuro, cob, { sombra: true }));
    const mesas = [];
    for (const x of [6, 10]) { mesas.push([x, 0.75, 12.2, 1.6, 0.08, 0.8]); mesas.push([x, 0.42, 11.5, 1.6, 0.06, 0.3]); mesas.push([x, 0.42, 12.9, 1.6, 0.06, 0.3]); }
    descanso.add(lote('mesas', caixaUnit, m.madeira, mesas));
    const predio = new THREE.Mesh(new THREE.BoxGeometry(9, 3.6, 5), [m.fachada, m.fachada, m.cinza, m.cinza, m.fachada, m.fachada]);
    predio.position.set(18, 1.8, 15); predio.castShadow = true; predio.name = 'apoio ao motorista';
    descanso.add(predio);
    descanso.add(lote('vidros do apoio', caixaUnit, m.vidro, [[13.48, 1.6, 15, 0.06, 1.4, 3.6]]));
    const pApoio = placa('placa apoio', [['PONTO DE PARADA', 40], ['E DESCANSO', 40, 600]], 3.8, 1.0);
    pApoio.position.set(13.44, 3.05, 15); pApoio.rotation.y = -Math.PI / 2;
    descanso.add(pApoio);
  }

  // ---------- PORTARIA (Etapa 4) ----------
  const portaria = new THREE.Group();
  portaria.name = 'cenário portaria';
  {
    // guarita: telhado, janelas e placa (a caixa da guarita em si fica no yardGroup)
    portaria.add(lote('telhado da guarita', caixaUnit, m.escuro, [[-21.5, 2.92, -7.2, 4.0, 0.2, 3.6]], { sombra: true }));
    portaria.add(lote('janelas da guarita', caixaUnit, m.vidro, [[-21.5, 1.75, -5.78, 2.4, 0.9, 0.06], [-19.88, 1.75, -7.2, 0.06, 0.9, 2.0]]));
    const pPort = placa('placa portaria', [['PORTARIA', 54]], 2.6, 0.55);
    pPort.position.set(-21.5, 3.32, -5.42);
    portaria.add(pPort);
    // cancela aberta (braço erguido)
    const listras = texCanvas(256, 32, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#dc2626'; g.fillRect(i * w / 8, 0, w / 8, h); } });
    portaria.add(lote('base da cancela', caixaUnit, m.amarelo, [[-23.2, 0.6, -4.6, 0.45, 1.2, 0.45]]));
    const braco = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.6, 0.14), new THREE.MeshStandardMaterial({ map: listras, roughness: 0.5 }));
    braco.position.set(-23.2, 1.2 + 2.7, -4.4); braco.rotation.x = 0.08; braco.name = 'braço da cancela';
    portaria.add(braco);
    // alambrado na divisa (x = −23,4), aberto na entrada; tela clara e leve (não tapa a vista)
    const tela = texCanvas(128, 128, (g, w, h) => {
      g.strokeStyle = 'rgba(71,85,105,0.9)'; g.lineWidth = 3;
      for (let i = -w; i < 2 * w; i += 22) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + w, h); g.stroke(); g.beginPath(); g.moveTo(i + w, 0); g.lineTo(i, h); g.stroke(); }
    }, { repetir: [10, 1] });
    const matTela = new THREE.MeshBasicMaterial({ map: tela, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
    for (const [z0, z1] of [[-30, -9.2], [7.2, 30]]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, 2.2), matTela);
      p.position.set(-23.4, 1.1, (z0 + z1) / 2); p.rotation.y = Math.PI / 2; p.name = 'alambrado';
      portaria.add(p);
    }
    const postesTela = [];
    for (let z = -30; z <= -9; z += 3) postesTela.push([-23.4, 1.1, z, 0.07, 2.2, 0.07]);
    for (let z = 7.2; z <= 30; z += 3) postesTela.push([-23.4, 1.1, z, 0.07, 2.2, 0.07]);
    portaria.add(lote('postes do alambrado', caixaUnit, m.galvanizado, postesTela));
    // 10 km/h: placa na entrada e pintura no piso; lombada antes da cancela; setas do sentido de circulação
    const disco = texCanvas(256, 256, (g, w) => {
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 2, 0, 7); g.fill();
      g.strokeStyle = '#dc2626'; g.lineWidth = 30; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 18, 0, 7); g.stroke();
      g.fillStyle = '#111827'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 104px "Segoe UI", Arial'; g.fillText('10', w / 2, w / 2 - 12);
      g.font = '700 36px "Segoe UI", Arial'; g.fillText('km/h', w / 2, w / 2 + 58);
    });
    const placa10 = new THREE.Mesh(new THREE.CircleGeometry(0.42, 32), new THREE.MeshBasicMaterial({ map: disco, toneMapped: false }));
    placa10.position.set(-25.2, 2.15, 3.4); placa10.rotation.y = -Math.PI / 2; placa10.name = 'placa 10 km/h';
    portaria.add(placa10, lote('haste 10 km/h', caixaUnit, m.galvanizado, [[-25.22, 1.0, 3.4, 0.07, 2.0, 0.07]]));
    const piso10 = texCanvas(512, 256, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 150px "Segoe UI", Arial'; g.fillText('10', w / 2, h * 0.38);
      g.font = '700 80px "Segoe UI", Arial'; g.fillText('km/h', w / 2, h * 0.8);
    });
    portaria.add(pinturaPiso('pintura 10 km/h', piso10, 2.4, 1.2, -27.6, 0, 0.018, Math.PI / 2));
    const zebra = texCanvas(256, 32, (g, w, h) => { for (let i = 0; i < 10; i++) { g.fillStyle = i % 2 ? '#111827' : '#eab308'; g.fillRect(i * w / 10, 0, w / 10, h); } });
    const lomb = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 4.4), new THREE.MeshStandardMaterial({ map: zebra, roughness: 0.6 }));
    lomb.position.set(-25.9, 0.04, -0.2); lomb.name = 'lombada';
    portaria.add(lomb);
    const seta = texCanvas(128, 256, (g, w, h) => {
      g.fillStyle = '#ffffff'; g.beginPath();
      g.moveTo(w / 2, 6); g.lineTo(w - 8, h * 0.36); g.lineTo(w * 0.64, h * 0.36); g.lineTo(w * 0.64, h - 6);
      g.lineTo(w * 0.36, h - 6); g.lineTo(w * 0.36, h * 0.36); g.lineTo(8, h * 0.36); g.closePath(); g.fill();
    });
    for (const x of [-31, -35]) portaria.add(pinturaPiso('seta de circulação', seta, 0.9, 1.8, x, 0, 0.018, Math.PI / 2));
    portaria.add(pinturaPiso('seta de circulação', seta, 0.9, 1.8, -12, -5.2, 0.018, -Math.PI / 2));
    // carreta da frota estacionada no pátio interno (lado de lá)
    const solta = caminhaoFrota('carreta estacionada no pátio', { cavalo: false });
    solta.position.set(-3, 0, -13);
    portaria.add(solta, postes('poste da portaria', [[-25, -10, -1]]));
  }

  // ---------- CD (Etapas 5–12): centro de distribuição em corte ----------
  const cd = new THREE.Group();
  cd.name = 'cenário CD';
  {
    const X0 = 0.25, XF = 32, ZF = -34, ZC = 5.5;   // fachada em x = X0; fundo em XF; lado de lá em ZF; corte em ZC
    // pátio externo e piso interno
    const patio = new THREE.Mesh(new THREE.PlaneGeometry(44, 46), m.concreto);
    patio.rotation.x = -Math.PI / 2; patio.position.set(-20, 0.002, -14); patio.receiveShadow = true;
    cd.add(patio);
    cd.add(lote('piso do armazém', caixaUnit, m.concreto, [[(X0 + 0.32 + XF) / 2, 0.64, (ZF + ZC) / 2, XF - X0 - 0.32, 1.28, ZC - ZF]]));
    // fachada do lado de lá (−Z), com as docas vizinhas; faixa azul no alto
    const fach = new THREE.Mesh(new THREE.BoxGeometry(0.32, 7.2, -5.5 - ZF), [m.fachada, m.fachada, m.cinza, m.cinza, m.fachada, m.fachada]);
    fach.position.set(X0 + 0.16, 3.6, (ZF - 5.5) / 2); fach.receiveShadow = true; fach.castShadow = true; fach.name = 'fachada do CD';
    cd.add(fach);
    cd.add(lote('faixa da fachada', caixaUnit, m.azulRack, [[X0 - 0.01, 6.35, (ZF - 5.5) / 2, 0.06, 0.9, -5.5 - ZF]]));
    const letreiroCD = placa('letreiro do CD', [['CENTRO DE DISTRIBUIÇÃO', 64]], 10, 0.82);
    letreiroCD.position.set(X0 - 0.05, 6.35, -19); letreiroCD.rotation.y = -Math.PI / 2;
    cd.add(letreiroCD);
    // paredes do fundo e do lado de lá (altas), e o corte do lado da câmera (baixo, em cinza de "seção")
    cd.add(lote('paredes do armazém', caixaUnit, m.fachada, [[XF + 0.16, 3.6, (ZF + ZC) / 2, 0.32, 7.2, ZC - ZF], [(X0 + XF) / 2, 3.6, ZF - 0.16, XF - X0, 7.2, 0.32]], { sombra: true }));
    cd.add(lote('corte da parede', caixaUnit, m.corte, [[(X0 + 0.32 + XF) / 2, 1.5, ZC + 0.15, XF - X0 - 0.32, 0.45, 0.3], [X0 + 0.16, 3.6, ZC + 0.15, 0.32, 7.2, 0.3]]));
    // docas vizinhas: porta seccional, vedação, batentes, número e guias no piso
    const portasV = [], vedV = [], batV = [], guiasV = [];
    const docasV = [-12, -17.5, -23, -28.5];   // a primeira vizinha fica a 12 m: a frota encostada não disputa a atenção
    docasV.forEach((z, i) => {
      portasV.push([X0 - 0.05, 2.9, z, 0.1, 3.1, 3.0]);
      vedV.push([X0 - 0.1, 2.9, z - 1.65, 0.3, 3.3, 0.3], [X0 - 0.1, 2.9, z + 1.65, 0.3, 3.3, 0.3], [X0 - 0.1, 4.62, z, 0.3, 0.3, 3.6]);
      batV.push([X0 - 0.13, 1.1, z - 1.15, 0.25, 0.5, 0.36], [X0 - 0.13, 1.1, z + 1.15, 0.25, 0.5, 0.36]);
      guiasV.push([-10, 0.016, z - 1.45, 20, 0.004, 0.16], [-10, 0.016, z + 1.45, 20, 0.004, 0.16]);
      const n = placa('número da doca', [[`DOCA 0${i + 2}`, 46]], 1.7, 0.5);
      n.position.set(X0 - 0.04, 5.25, z); n.rotation.y = -Math.PI / 2;
      cd.add(n);
    });
    cd.add(lote('portas das docas vizinhas', caixaUnit, m.cinza, portasV), lote('vedações das docas vizinhas', caixaUnit, m.escuro, vedV));
    cd.add(lote('batentes das docas vizinhas', caixaUnit, m.escuro, batV), lote('guias das docas vizinhas', caixaUnit, m.faixaAmarela, guiasV, { recebe: false }));
    const nossa = placa('número da doca', [['DOCA 01', 46]], 1.7, 0.5);
    nossa.position.set(X0 - 0.01, 4.38, -3.5); nossa.rotation.y = -Math.PI / 2;
    cd.add(nossa);
    // frota encostada nas docas vizinhas (só do lado de lá)
    const e1 = caminhaoFrota('frota na doca 03'); e1.position.set(0, 0, -17.5);
    const e2 = caminhaoFrota('frota na doca 05', { cavalo: false }); e2.position.set(0, 0, -28.5);
    cd.add(e1, e2);
    // porta-paletes no armazém (fileiras ao longo de Z, longe da doca) com paletes nos níveis
    const montantes = [], longarinas = [], bases = [], cargas = [];
    const Y0 = 1.28;
    for (const xr of [13, 19, 25]) {
      for (let z = ZF + 2; z <= 2; z += 2.8) {
        for (const dx of [-1.1, 1.1]) for (const dz of [0, 2.8]) if (z + dz <= 4.8) montantes.push([xr + dx, Y0 + 2.7, z + dz, 0.1, 5.4, 0.1]);
        for (const ny of [1.7, 3.4, 5.1]) for (const dx of [-1.1, 1.1]) longarinas.push([xr + dx, Y0 + ny, z + 1.4, 0.1, 0.12, 2.8]);
        for (const ny of [0, 1.7, 3.4]) for (const dx of [-0.55, 0.55]) {
          if (rnd() < 0.18) continue;   // posições vazias, como num armazém de verdade
          bases.push([xr + dx, Y0 + ny + 0.07, z + 1.4, 1.0, 0.14, 1.2]);
          const hc = 0.9 + rnd() * 0.45;
          cargas.push([xr + dx, Y0 + ny + 0.14 + hc / 2, z + 1.4, 0.94, hc, 1.08]);
        }
      }
    }
    cd.add(lote('montantes', caixaUnit, m.azulRack, montantes), lote('longarinas', caixaUnit, m.laranja, longarinas));
    cd.add(lote('paletes armazenados', caixaUnit, m.madeira, bases), lote('cargas armazenadas', caixaUnit, m.carga, cargas));
    // faixas de pedestre e corredor no piso do armazém
    const faixas = [];
    for (const x of [10, 16, 22, 28]) faixas.push([x, Y0 + 0.012, (ZF + ZC) / 2, 0.12, 0.004, ZC - ZF - 1]);
    cd.add(lote('faixas do armazém', caixaUnit, m.faixaAmarela, faixas, { recebe: false }));
    cd.add(postes('postes do pátio', [[-14, -32, 1], [-30, -32, 1]], 9));
    // lado da câmera: só cones baixos no limite do pátio
    const cones = [];
    for (let z = 7.5; z <= 12; z += 1.5) cones.push([-21, 0.36, z, 0.32, 0.72, 0.32]);
    cd.add(lote('cones', new THREE.ConeGeometry(0.5, 1, 12), m.laranja, cones));
  }

  // Etapa 2: árvores, postes e placas andam como as faixas (mesmo laço de 104 m)
  let deslocado = 0;
  function rolar(dx) {
    deslocado += dx;
    for (const o of rolantes) {
      if (o.isInstancedMesh) {
        o.userData.itens.forEach((it, i) => {
          let x = it[0] + deslocado;
          x = ((x + 56) % 104 + 104) % 104 - 56;
          tmp.position.set(x, it[1], it[2]); tmp.rotation.set(it[7] || 0, it[6] || 0, it[8] || 0); tmp.scale.set(it[3], it[4], it[5]);
          tmp.updateMatrix(); o.setMatrixAt(i, tmp.matrix);
        });
        o.instanceMatrix.needsUpdate = true;
        o.computeBoundingSphere();
      } else {
        o.position.x = ((deslocado + 56) % 104 + 104) % 104 - 56;
      }
    }
  }

  const root = new THREE.Group();
  root.name = 'cenários';
  root.add(garagem, rodovia, descanso, portaria, cd);
  return { root, garagem, rodovia, descanso, portaria, cd, rolar };
}
