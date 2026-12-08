/**
 * src/3d/scene3d.js — Motor de cena 3D animada (Three.js) + Câmera Orbital Cinematográfica
 * + Projeção de Callouts Didáticos 3D->2D (marcadores ①②③, CG, Semáforo, Claviculário).
 */

import * as THREE from '../vendor/three.module.js';
import { buildCenario3D } from './cenario.js';
import { computeAxleMetrics, evaluateStepGate } from '../core/state.js';
import {
  buildEnvironment3D,
  buildTruck3D,
  buildDock3D,
  buildForklift3D,
  buildLeadVehicle3D
} from './models.js';

const STEP_CAMERAS = {
  1:  { pos: [-22, 11.5, 16.5], target: [-10.5, 1.8, 0] },
  2:  { pos: [-28, 12.5, 18.0], target: [-14.0, 1.6, 0] },
  3:  { pos: [-20, 13.5, 19.0], target: [-9.5, 1.5, 2.5] },
  4:  { pos: [-27, 13.0, 17.5], target: [-14.0, 1.5, -1.0] },
  5:  { pos: [-11, 10.5, 16.5], target: [-4.5, 1.8, 0.2] },
  6:  { pos: [-9.5, 9.5, 15.0], target: [-3.2, 1.8, 0.5] },
  7:  { pos: [-4.5, 6.8, 10.2], target: [0.6, 2.1, 0.2] },
  8:  { pos: [-8.5, 10.5, 15.0], target: [-3.0, 2.0, -0.3] },
  9:  { pos: [-6.0, 9.5, 13.5], target: [-1.2, 2.0, 0.3] },
  10: { pos: [-11.5, 9.2, 16.5], target: [-7.0, 1.8, 0.4] },
  11: { pos: [-11.5, 9.5, 16.0], target: [-6.8, 2.1, 0.2] },
  12: { pos: [-12.0, 10.5, 17.0], target: [-4.5, 1.9, 0.3] }
};

export function createScene3D(containerEl, overlayEl) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeef2f7);
  scene.fog = new THREE.Fog(0xeef2f7, 48, 115);

  const width = containerEl.clientWidth || 960;
  const height = containerEl.clientHeight || 540;
  const camera = new THREE.PerspectiveCamera(40, width / height, 0.2, 200);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  containerEl.innerHTML = '';
  containerEl.appendChild(renderer.domElement);

  // Iluminação de estúdio claro (3-point)
  const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.15);
  scene.add(hemi);

  const dirLight = new THREE.DirectionalLight(0xfffdf8, 1.45);
  dirLight.position.set(-14, 28, 20);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(2048, 2048);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 85;
  const d = 26;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  const fillLight = new THREE.DirectionalLight(0xdcebFA, 0.55);
  fillLight.position.set(18, 12, -16);
  scene.add(fillLight);

  // Construir modelos 3D
  const env = buildEnvironment3D();
  const truck = buildTruck3D();
  const dock = buildDock3D();
  const forklift = buildForklift3D();
  const leadVehicle = buildLeadVehicle3D();

  const cenario = buildCenario3D();
  scene.add(env.root, cenario.root, truck.root, dock.root, forklift.root, leadVehicle);

  // Estado de câmera orbital suave
  const camState = {
    currentPos: new THREE.Vector3(-22, 11.5, 16.5),
    targetPos: new THREE.Vector3(-22, 11.5, 16.5),
    currentLook: new THREE.Vector3(-10.5, 1.8, 0),
    targetLook: new THREE.Vector3(-10.5, 1.8, 0),
    userOrbited: false,
    spherical: new THREE.Spherical(),
    preset: 'auto'
  };

  function setCameraPreset(preset, stepId) {
    camState.preset = preset;
    camState.userOrbited = false;
    camState.recentrar = false;   // "Livre" começa de onde a câmera está
    if (latestState) return;   // com estado, o enquadramento automático calcula a posição a cada quadro
    if (preset === 'side') {
      camState.targetPos.set(-7.5, 5.8, 24.5);
      camState.targetLook.set(-6.5, 2.0, 0);
    } else if (preset === 'top') {
      camState.targetPos.set(-6.0, 29.0, 8.0);
      camState.targetLook.set(-6.0, 1.0, 0);
    } else if (preset === 'dock') {
      camState.targetPos.set(-4.5, 6.2, 9.8);
      camState.targetLook.set(0.8, 2.0, 0.2);
    } else {
      const cfg = STEP_CAMERAS[stepId] || STEP_CAMERAS[1];
      camState.targetPos.set(...cfg.pos);
      camState.targetLook.set(...cfg.target);
    }
  }

  // Câmera livre: 1 dedo ou botão esquerdo gira; 2 dedos, botão direito ou Shift move; pinça ou roda aproxima;
  // duplo clique centra no ponto tocado. Nada disso tem trava de alvo: dá para chegar perto de qualquer peça.
  const ponteiros = new Map();
  let modoArraste = null, pinca0 = 0, meio0 = null;
  const tela = renderer.domElement;
  tela.style.touchAction = 'none';
  tela.addEventListener('contextmenu', (e) => e.preventDefault());
  const tomarControle = () => {
    if (!camState.userOrbited) { camState.targetPos.copy(camState.currentPos); camState.targetLook.copy(camState.currentLook); }
    camState.userOrbited = true;
  };
  const noChao = () => {
    if (camState.targetLook.y < 0) camState.targetLook.y = 0;
    if (camState.targetPos.y < 0.35) camState.targetPos.y = 0.35;
  };
  function girar(dx, dy) {
    const off = camState.targetPos.clone().sub(camState.targetLook);
    camState.spherical.setFromVector3(off);
    camState.spherical.theta -= dx * 0.0065;
    camState.spherical.phi = Math.max(0.06, Math.min(Math.PI * 0.497, camState.spherical.phi - dy * 0.0065));
    off.setFromSpherical(camState.spherical);
    camState.targetPos.copy(camState.targetLook).add(off);
    noChao();
  }
  function moverCamera(dx, dy) {
    const off = camState.targetPos.clone().sub(camState.targetLook);
    const h = containerEl.clientHeight || 540;
    const mPorPx = 2 * off.length() * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / h;
    const fwd = off.clone().negate().normalize();
    const dirX = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const dirY = new THREE.Vector3().crossVectors(dirX, fwd).normalize();
    const d = dirX.multiplyScalar(-dx * mPorPx).add(dirY.multiplyScalar(dy * mPorPx));
    camState.targetPos.add(d); camState.targetLook.add(d);
    noChao();
  }
  function aproximar(fator) {
    const off = camState.targetPos.clone().sub(camState.targetLook);
    off.setLength(Math.max(1.5, Math.min(70, off.length() * fator)));
    camState.targetPos.copy(camState.targetLook).add(off);
    noChao();
  }
  tela.addEventListener('pointerdown', (e) => {
    try { tela.setPointerCapture(e.pointerId); } catch (_) { /* ponteiro sintético (teste) ou já solto */ }
    ponteiros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tomarControle();
    if (ponteiros.size >= 2) {
      const [a, b] = [...ponteiros.values()];
      pinca0 = Math.hypot(a.x - b.x, a.y - b.y); meio0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; modoArraste = 'pinca';
    } else modoArraste = (e.button === 2 || e.shiftKey || e.ctrlKey || e.metaKey) ? 'mover' : 'girar';
  });
  tela.addEventListener('pointermove', (e) => {
    const p = ponteiros.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (modoArraste === 'pinca' && ponteiros.size >= 2) {
      const [a, b] = [...ponteiros.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y), meio = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (pinca0 > 0 && dist > 0) aproximar(pinca0 / dist);
      moverCamera(meio.x - meio0.x, meio.y - meio0.y);
      pinca0 = dist; meio0 = meio;
    } else if (modoArraste === 'mover') moverCamera(dx, dy);
    else if (modoArraste === 'girar') girar(dx, dy);
  });
  const soltar = (e) => {
    ponteiros.delete(e.pointerId);
    modoArraste = ponteiros.size === 1 ? 'girar' : ponteiros.size ? modoArraste : null;
  };
  tela.addEventListener('pointerup', soltar);
  tela.addEventListener('pointercancel', soltar);
  tela.addEventListener('wheel', (e) => {
    e.preventDefault();
    tomarControle();
    aproximar(1 + Math.max(-0.4, Math.min(0.4, e.deltaY * 0.0012)));
  }, { passive: false });
  const raio = new THREE.Raycaster();
  raio.camera = camera;   // sprites (halo do semáforo) precisam da câmera para o teste de raio
  const visivelDeFato = (o) => { for (let x = o; x; x = x.parent) if (!x.visible) return false; return true; };
  const bloqueiaVista = (h) => {
    const o = h.object;
    if (!o.isMesh || o === focusRing || !visivelDeFato(o)) return false;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    return !(m && m.transparent && m.opacity < 0.3);
  };
  tela.addEventListener('dblclick', (e) => {
    const r = tela.getBoundingClientRect();
    raio.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = raio.intersectObjects(scene.children, true).find(bloqueiaVista);
    if (!hit) return;
    tomarControle();
    const off = camState.targetPos.clone().sub(camState.targetLook).multiplyScalar(0.7);
    camState.targetLook.copy(hit.point);
    camState.targetPos.copy(hit.point).add(off);
    noChao();
  });

  // Estado animado contínuo
  let latestState = null;
  let forceCutaway = false;
  let lastStep = -1;
  const anim = {
    empOsc: 0,
    truckX: 0,
    truckZ: 0,
    doorAngle: 0,
    rampAngle: 0.34,
    lipAngle: -1.1,
    restraintY: 0.12,
    chockZ: 3.5,
    cutawayOp: 1.0,
    forkY: 0.12,
    forkliftX: 3.4,
    wheelSpin: 0,
    cgX: -7.5
  };

  let activePins = [];

  // === Foco didático: liga cada controle do painel à peça certa na cena ===
  const tmpBox = new THREE.Box3();
  const centro = (obj, dy = 0) => {
    if (!obj) return null;
    obj.updateWorldMatrix(true, true);
    tmpBox.setFromObject(obj);
    const v = tmpBox.isEmpty() ? obj.getWorldPosition(new THREE.Vector3()) : tmpBox.getCenter(new THREE.Vector3());
    v.y += dy;
    return v;
  };
  const noBau = (x, y = 2.2) => truck.root.localToWorld(new THREE.Vector3(x, y, 0));
  const FOCUS = {
    rodas: () => centro(truck.wheels[0] && truck.wheels[0].group, 0.4),
    rodas2: () => centro(truck.wheels[truck.wheels.length - 1].group, 0.4),
    farois: () => truck.hlPoint.getWorldPosition(new THREE.Vector3()),
    cabine: () => centro(truck.tractorGroup, 0.8),
    extintor: () => centro(truck.extinguisher, 0.2),
    calcosBordo: () => centro(truck.onboardChockBox, 0.2),
    distancia: () => { const a = centro(leadVehicle), b = centro(truck.tractorGroup); return a && b ? a.add(b).multiplyScalar(0.5) : b; },
    descanso: () => centro(env.restBay, 0.5),
    portaria: () => centro(env.yardGroup, 0.5),
    faixa: () => new THREE.Vector3(-21.5, 0.4, 0),
    patio: () => centro(env.yardGroup, 0.3),
    batente: () => centro(dock.restraintHook, 1.0),
    guias: () => centro(env.guidesGroup, 0.3),
    chave: () => centro(dock.keyMesh, 0.1),
    trava: () => centro(dock.restraintHook, 0.3),
    calcos: () => centro(truck.chockGroup, 0.3),
    semaforo: () => dock.semHalo.getWorldPosition(new THREE.Vector3()),
    lacre: () => centro(truck.leftDoorPivot, 0.6),
    portas: () => centro(truck.leftDoorPivot),
    rampa: () => centro(dock.rampPivot, 0.4),
    carga: () => noBau(-7.5, 2.4),
    segregacao: () => centro(dock.segZone, 0.6),
    empilhadeira: () => centro(forklift.root, 0.6),
    garfo: () => centro(forklift.carriage),
    zona: () => centro(env.exclusionZone, 0.3),
    zonaFrente: () => noBau(-12.5),
    zonaMeio: () => noBau(-7.5),
    zonaPorta: () => noBau(-2.5),
    cintas: () => centro(truck.straps[3] || truck.straps[0]),
    cantoneiras: () => centro(truck.straps[0], -0.4)
  };
  // === Vista de cada peça em foco: caixa da peça, ângulo de onde olhar e tamanho mínimo do quadro (contexto) ===
  // dir: de onde a câmera olha (da peça para a câmera); o lado (z) segue o lado do caminhão em que a peça está.
  // dir null: usa a direção da etapa (peças que são uma relação entre duas coisas, como a distância).
  const uniao = (...lista) => {
    const b = new THREE.Box3();
    lista.flat().forEach((o) => { if (!o) return; const c = o.isBox3 ? o : caixaVisivel(o); if (!c.isEmpty()) b.union(c); });
    return b;
  };
  const caixaEm = (p, sx, sy, sz) => new THREE.Box3().setFromCenterAndSize(p, new THREE.Vector3(sx, sy, sz));
  const noCaminhao = (x, y, z, sx, sy, sz) => caixaEm(truck.root.localToWorld(new THREE.Vector3(x, y, z)), sx, sy, sz);
  const rodasDoLado = (cavalo) => truck.wheels.filter((w) => w.group.position.z > 0 && (cavalo ? w.group.position.x < -14 : w.group.position.x > -14)).map((w) => w.group);
  const fundoDoBau = () => anim.truckX;   // traseira do baú (x local 0) no mundo
  const VISTA = {
    rodas: { caixa: () => uniao(rodasDoLado(false)), dir: [0.25, 0.3, 1], min: 3.2 },
    rodas2: { caixa: () => uniao(rodasDoLado(true)), dir: [-0.25, 0.3, 1], min: 3.2 },
    farois: { caixa: () => noCaminhao(-19.12, 1.24, 0, 0.3, 0.6, 2.2), dir: [-1, 0.28, 0.5], min: 2.8 },
    cabine: { caixa: () => noCaminhao(-17.8, 2.2, 0, 3.2, 3.2, 2.6), dir: [-0.55, 0.35, 1], min: 4.5 },
    extintor: { caixa: () => caixaVisivel(truck.extinguisher), dir: [0.15, 0.22, 1], min: 1.8 },
    calcosBordo: { caixa: () => caixaVisivel(truck.onboardChockBox), dir: [0.15, 0.28, 1], min: 1.8 },
    distancia: { caixa: () => uniao(leadVehicle, caixa(-19.8 + anim.truckX, -14 + anim.truckX, 0, 4.2, -1.5, 1.5)), dir: null, min: 0 },
    descanso: { caixa: () => caixaVisivel(env.restBay), dir: [0.1, 1.1, 0.9], dirRetrato: [-1, 0.8, 0.4], min: 4 },
    portaria: { caixa: () => uniao(caixaEm(new THREE.Vector3(-21.5, 1.4, -7.2), 3.4, 2.9, 3), caixa(-19.8 + anim.truckX, -14 + anim.truckX, 0, 4.2, -1.5, 1.5)), dir: null, min: 0 },
    faixa: { caixa: () => caixaEm(new THREE.Vector3(-21.5, 0.3, 0), 2.6, 0.6, 8), dir: [-0.8, 0.8, 0.55], min: 5 },
    patio: { caixa: () => retrato() ? uniao(caixa(-22.8, -20.2, 0, 0.3, -6, 6), caixa(-19.8 + anim.truckX, 0.3 + anim.truckX, 0, 4.2, -1.5, 1.5)) : uniao(env.yardGroup, caixa(-19.8 + anim.truckX, 0.3 + anim.truckX, 0, 4.2, -1.5, 1.5)), dir: [0.1, 1.3, 0.55], dirRetrato: [-1, 0.75, 0.3], min: 0 },
    batente: { caixa: () => caixa(fundoDoBau() - 1.8, 0.6, 0, 2.4, -1.5, 1.5), dir: [0.02, 0.28, 1], min: 3 },
    guias: { caixa: () => uniao(caixa(-8, 0.2, 0, 0.3, -2.4, 2.4), caixa(fundoDoBau() - 4, fundoDoBau(), 0, 4.2, -1.5, 1.5)), dir: [-0.35, 1.5, 0.5], min: 0 },
    chave: { caixa: () => caixaVisivel(dock.cabBody), dir: [-1, 0.2, 0.55], min: 2 },
    trava: { caixa: () => caixaVisivel(dock.restraintHook), dir: [0.05, 0.13, 1], min: 2.8 },
    calcos: { caixa: () => caixaVisivel(truck.chockGroup), dir: [0.05, 0.3, 1], min: 3 },
    semaforo: { caixa: () => caixaEm(dock.root.localToWorld(dock.redLensPos.clone().add(new THREE.Vector3(0.15, -0.2, 0))), 0.4, 1.1, 0.5), dir: [-1, 0.12, 0.35], min: 2.2 },
    lacre: { caixa: () => noCaminhao(0, 2.4, 0, 0.3, 2.6, 2.6), dir: [1, 0.22, 0.18], min: 3 },
    portas: { caixa: () => noCaminhao(0.3, 2.4, 0, 0.8, 2.8, 2.8), dir: [1, 0.3, 0.42], min: 3.8 },
    rampa: { caixa: () => caixaVisivel(dock.rampPivot), dir: [0.8, 0.75, 0.55], min: 3 },
    carga: { caixa: () => noCaminhao(-7.5, 2.4, 0, 14.5, 2.6, 2.4), dir: [0.05, 0.5, 1], min: 0 },
    segregacao: { caixa: () => caixaVisivel(dock.segZone), dir: [0.25, 1, 0.7], min: 4 },
    // a empilhadeira vai e volta: a câmera enquadra o percurso inteiro, parada (nada de perseguir a máquina)
    empilhadeira: { caixa: () => percursoEmpilhadeira(), dir: [0.35, 0.38, 1], min: 3.5 },
    // no garfo, a empilhadeira estaciona no meio do percurso enquanto o aluno olha
    garfo: { caixa: () => emRepouso(caixaVisivel(forklift.carriage)), dir: [0.75, 0.25, 1], min: 2.2 },
    zona: { caixa: () => uniao(env.exclusionZone, percursoEmpilhadeira()), dir: [0.2, 1, 0.75], min: 4.5 },
    zonaFrente: { caixa: () => noCaminhao(-12.5, 2.4, 0, 5, 2.6, 2.4), dir: [0.05, 0.55, 1], min: 9.5 },
    zonaMeio: { caixa: () => noCaminhao(-7.5, 2.4, 0, 5, 2.6, 2.4), dir: [0.05, 0.55, 1], min: 9.5 },
    zonaPorta: { caixa: () => noCaminhao(-2.5, 2.4, 0, 5, 2.6, 2.4), dir: [0.05, 0.55, 1], min: 9.5 },
    // as cintas só aparecem depois de aplicadas: sem elas, a caixa é o trecho do baú onde ficam
    cintas: { caixa: () => uniao(truck.straps[3] || truck.straps[0], noCaminhao(-7.5, 2.6, 0, 6, 2.4, 2.5)), dir: [0.05, 0.45, 1], min: 3 },
    cantoneiras: { caixa: () => uniao(truck.straps[0], noCaminhao(-1.6, 2.6, 0, 2.4, 2.4, 2.5)), dir: [0.2, 0.4, 1], min: 2.8 }
  };
  const EMP_X = 2.4, EMP_CURSO = 1.6;   // centro e meia-amplitude do vai e vem da empilhadeira (Etapa 9)
  const emRepouso = (b) => b.translate(new THREE.Vector3(EMP_X - forklift.root.position.x, 0, 0));
  const percursoEmpilhadeira = () => {
    const b = emRepouso(caixaVisivel(forklift.root, forklift.beaconPivot));   // sem o giroflex, que gira
    b.min.x -= EMP_CURSO; b.max.x += EMP_CURSO;
    return b;
  };
  const caixaDoFoco = (key) => {
    const v = VISTA[key]; if (!v) return null;
    const b = v.caixa(); if (!b || b.isEmpty()) return null;
    b.min.y = Math.max(b.min.y, 0.02);           // o que afunda no piso (trava solta no fosso) não conta como peça à vista
    if (b.max.y < b.min.y + 0.05) b.max.y = b.min.y + 0.05;
    return b;
  };
  function retrato() {
    const w = containerEl.clientWidth || 960, h = containerEl.clientHeight || 540;
    return (w - insets.left - insets.right) < (h - insets.top - insets.bottom);
  }
  function vistaDoFoco(key, dirEtapa) {
    const v = VISTA[key], b = caixaDoFoco(key);
    if (!b) return null;
    const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3()), m = v.min || 0;
    const ctx = caixaEm(c, Math.max(sz.x, m), Math.max(sz.y, m * 0.6), Math.max(sz.z, m));
    // tela em pé (celular): peça comprida é vista pela ponta, para o comprimento ir para a profundidade
    const d = (retrato() && v.dirRetrato) || v.dir;
    const dir = d ? new THREE.Vector3(...d) : dirEtapa.clone();
    if (d && Math.abs(c.z - anim.truckZ) > 0.35) dir.z *= Math.sign(c.z - anim.truckZ);
    dir.normalize();
    const e = enquadrar([ctx], dir, 0.12);
    return e && { centro: c, dist: e.dist, box: b, dir };
  }

  const focusMat = new THREE.MeshBasicMaterial({ color: 0x0e5cad, transparent: true, opacity: 0.0, depthTest: false });
  const focusRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 10, 48), focusMat);
  focusRing.renderOrder = 999;
  scene.add(focusRing);
  let focus = null;   // { key, label, tone, t }

  // === Enquadramento automático ===
  // Cada etapa tem um "assunto" (caixas no mundo). A câmera mantém a direção de olhar da etapa
  // e calcula a distância para o assunto caber na área livre da tela (sem a barra de ferramentas),
  // em qualquer proporção: computador largo ou celular quase quadrado.
  const V3 = THREE.Vector3;
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const caixa = (x0, x1, y0, y1, z0, z1) => new THREE.Box3(new V3(x0, y0, z0), new V3(x1, y1, z1));
  const doCaminhao = (x0, x1, y1 = 4.2) => caixa(x0 + anim.truckX, x1 + anim.truckX, 0, y1, -1.45 + anim.truckZ, 1.45 + anim.truckZ);
  const caixaVisivel = (obj, ignorar = null) => {
    const b = new THREE.Box3();
    obj.updateWorldMatrix(true, true);
    obj.traverseVisible((m) => {
      if (!m.isMesh || !m.geometry) return;
      if (ignorar) { for (let p = m; p; p = p.parent) if (p === ignorar) return; }
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      if (mat && mat.transparent && mat.opacity < 0.05) return;
      if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
      b.union(m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld));
    });
    return b;
  };
  const DOCA = (x1 = 3.2, y1 = 5.0) => caixa(0, x1, 0, y1, -3.3, 3.3);
  const SUJEITO = {
    1: () => [doCaminhao(-19.7, 0.3)],
    2: () => [doCaminhao(-19.7, -9), caixaVisivel(leadVehicle)],
    3: () => [doCaminhao(-19.7, 0.3), caixa(-16, -4, 0, 0.5, 3.4, 7.4)],
    4: () => [doCaminhao(-19.7, 0.3), caixa(-23.5, -19.5, 0, 0.5, -3, 3)],
    5: () => [doCaminhao(-8, 0.3), DOCA(2.5, 4.8)],
    6: () => [doCaminhao(-6.5, 0.3), DOCA(2.0, 5.0)],
    7: () => [doCaminhao(-5, 0.3), DOCA(3.5, 4.8)],
    8: () => [doCaminhao(-15.2, 0.3), caixa(3.6, 7.6, 1.2, 3.0, -4.6, -1.8)],
    9: () => [doCaminhao(-6, 0.3), caixa(0, 6.5, 0, 4.2, -2.2, 2.2)],
    10: () => [doCaminhao(-15.3, 0.4, 4.4)],
    11: () => [doCaminhao(-15.3, 0.4, 4.4)],
    12: () => [doCaminhao(-8, 0.3), DOCA(2.0, 5.0)]
  };
  const DIRECAO_PRESET = { side: new V3(0.04, 0.3, 1), top: new V3(0.02, 1, 0.22), dock: new V3(-1, 0.48, 0.78) };

  function direcaoDaEtapa(step, aspect) {
    const cfg = STEP_CAMERAS[step] || STEP_CAMERAS[1];
    const d = new V3(...cfg.pos).sub(new V3(...cfg.target)).normalize();
    // tela estreita: gira o olhar para o eixo do caminhão (o conjunto encurta e cabe maior)
    if (aspect < 1.35) {
      const t = Math.min(1, (1.35 - aspect) / 0.6) * 0.45;
      const eixo = new V3(-1, d.y * 1.15, 0.55).normalize();
      d.lerp(eixo, t).normalize();
    }
    return d;
  }

  // distância para que todos os cantos caibam no tronco de visão útil (com margem)
  function enquadrar(caixas, dir, margem = 0.08) {
    const box = new THREE.Box3();
    caixas.forEach((c) => { if (c && !c.isEmpty()) box.union(c); });
    if (box.isEmpty()) return null;
    const centro = box.getCenter(new V3());
    const w = containerEl.clientWidth || 960, h = containerEl.clientHeight || 540;
    const uteis = Math.max(0.35, (h - insets.top - insets.bottom) / h);
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * uteis * (1 - margem);
    const uteisH = Math.max(0.35, (w - insets.left - insets.right) / w);
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (w / h) * uteisH * (1 - margem);
    const fwd = dir.clone().negate();
    const right = new V3().crossVectors(fwd, new V3(0, 1, 0)).normalize();
    const up = new V3().crossVectors(right, fwd).normalize();
    let dist = 4;
    for (let i = 0; i < 8; i++) {
      const c = new V3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(centro);
      const z = c.dot(dir);
      dist = Math.max(dist, z + Math.abs(c.dot(right)) / tanH, z + Math.abs(c.dot(up)) / tanV);
    }
    return { centro, dist, box };
  }

  function aplicarViewOffset() {
    const w = containerEl.clientWidth || 960, h = containerEl.clientHeight || 540;
    const desloc = (insets.top - insets.bottom) / 2, deslocX = (insets.left - insets.right) / 2;
    if (Math.abs(desloc) > 0.5 || Math.abs(deslocX) > 0.5) camera.setViewOffset(w, h, -deslocX, -desloc, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }

  function setSafeInsets(top = 0, bottom = 0, left = 0, right = 0) {
    const mudou = Math.abs(insets.top - top) + Math.abs(insets.bottom - bottom) + Math.abs(insets.left - left) + Math.abs(insets.right - right) > 1;
    insets.top = top; insets.bottom = bottom; insets.left = left; insets.right = right;
    aplicarViewOffset();
    if (mudou) enquadrarCamera();
  }

  let ultimoEnquadre = null;
  function enquadrarCamera() {
    if (!latestState) return;
    const livre = camState.preset === 'free';
    if (livre ? !camState.recentrar : camState.userOrbited) return;
    const step = latestState.currentStep;
    const w = containerEl.clientWidth || 960, h = containerEl.clientHeight || 540;
    const aspect = Math.max(1, w - insets.left - insets.right) / Math.max(1, h - insets.top - insets.bottom);
    const preset = livre ? 'auto' : camState.preset;
    let dir = preset !== 'auto' && DIRECAO_PRESET[preset] ? DIRECAO_PRESET[preset].clone().normalize() : direcaoDaEtapa(step, aspect);
    const caixas = preset === 'dock' ? [doCaminhao(-5, 0.3), DOCA(3.5, 4.8)] : (SUJEITO[step] || SUJEITO[1])();
    const geral = enquadrar(caixas, dir);
    if (!geral) return;
    let alvo = geral.centro, dist = geral.dist, box = geral.box;
    // tarefa em foco: a câmera vai até a peça, no ângulo dela, perto o bastante para a peça ser o assunto
    const vf = focus && preset === 'auto' && !livre ? vistaDoFoco(focus.key, dir) : null;
    if (vf) { alvo = vf.centro; dist = vf.dist; box = vf.box; dir = vf.dir; }
    ultimoEnquadre = { caixas: box, alvo, dist };
    camState.recentrar = false;
    if (typeof window !== 'undefined' && window.__camFixa) {   // modo de comparação: câmeras fixas antigas
      const cfg = STEP_CAMERAS[step] || STEP_CAMERAS[1];
      camState.targetPos.set(...cfg.pos); camState.targetLook.set(...cfg.target);
      return;
    }
    camState.targetLook.copy(alvo);
    camState.targetPos.copy(alvo).add(dir.clone().multiplyScalar(dist));
    if (camState.targetPos.y < 0.35) camState.targetPos.y = 0.35;
  }

  // passivo (passar o mouse sobre a tarefa): marca a peça, mas não tira a câmera de onde o aluno deixou
  function focusOn(key, label = '', tone = '', opts = {}) {
    if (!key || !FOCUS[key]) { focus = null; return; }
    focus = { key, label, tone, t: focus && focus.key === key ? focus.t : 0 };
    if (!opts.passivo && camState.preset !== 'free') camState.userOrbited = false;
  }

  function syncFromState(state, snapImmediate = false) {
    latestState = state;
    if (state.currentStep !== lastStep) {
      lastStep = state.currentStep;
      focus = null;
      const livre = camState.preset === 'free';
      setCameraPreset(livre ? 'free' : 'auto', state.currentStep);
      camState.recentrar = livre;   // no modo livre, a troca de etapa só recentra uma vez
      if (snapImmediate) {
        camState.currentPos.copy(camState.targetPos);
        camState.currentLook.copy(camState.targetLook);
      }
    }

    const step = state.currentStep;
    const err = state.errorMode;

    // Visibilidade por contexto de fase
    const showDock = step >= 5;
    dock.root.visible = showDock;
    env.guidesGroup.visible = showDock;
    env.roadGroup.visible = step === 2 || step === 3;
    env.restBay.visible = step === 3;
    env.yardGroup.visible = step === 4;
    leadVehicle.visible = step === 2;
    forklift.root.visible = step === 9;
    // mundo em volta de cada etapa
    cenario.garagem.visible = step === 1;
    cenario.rodovia.visible = step === 2 || step === 3;
    cenario.descanso.visible = step === 3;
    cenario.portaria.visible = step === 4;
    cenario.cd.visible = step >= 5;
    dock.segZone.visible = step === 8;
    dock.segBorder.visible = step === 8;

    // Zona de exclusão ativa nas etapas 5, 8 e 9
    env.exclusionZone.visible = step === 5 || step === 8 || step === 9;
    if (step === 5) {
      env.exclusionZone.position.set(-1.8, 0.025, 0);
      env.exclusionZone.scale.set(1.0, 1.0, 1);
    } else if (step === 8) {
      env.exclusionZone.position.set(-1.4, 0.025, 2.8);
      env.exclusionZone.scale.set(0.9, 0.7, 1);
    } else if (step === 9) {
      env.exclusionZone.position.set(3.2, 1.32, 0.0);
      env.exclusionZone.scale.set(1.25, 1.25, 1);
    }

    // Semáforo de doca (só VERDE a partir da etapa 6 completa até etapa 11)
    let isGreen = false;
    if (step === 6) {
      const g6 = evaluateStepGate(state, 6);
      isGreen = g6.ok && !err;
    } else if (step >= 7 && step <= 11) {
      isGreen = true;
    }
    dock.redLensMat.emissiveIntensity = isGreen ? 0.0 : 1.8;
    dock.redLensMat.color.setHex(isGreen ? 0x450a0a : 0xef4444);
    dock.greenLensMat.emissiveIntensity = isGreen ? 1.8 : 0.0;
    dock.greenLensMat.color.setHex(isGreen ? 0x22c55e : 0x052e16);
    dock.semLight.color.setHex(isGreen ? 0x22c55e : 0xef4444);
    dock.semHalo.position.copy(isGreen ? dock.greenLensPos : dock.redLensPos);
    dock.semHaloMat.color.setHex(isGreen ? 0x4ade80 : 0xf87171);

    // Claviculário (chave guardada)
    const keyIn = (step === 6 && state.step6.keyInCabinet && !err)
      || (step >= 7 && step <= 11)
      || (step === 12 && !state.step12.keyReturned);
    dock.cabLedMat.color.setHex(keyIn ? 0x16a34a : 0xdc2626);
    dock.cabLedMat.emissive.setHex(keyIn ? 0x16a34a : 0xdc2626);
    dock.keyMesh.visible = keyIn;

    // Faróis
    const hlOn = (step === 1 && state.step1.lights)
      || step === 2
      || step === 4
      || (step === 12 && evaluateStepGate(state, 12).ok && !err);
    truck.hlMat.emissiveIntensity = hlOn ? 1.8 : 0.0;
    truck.coneMat.opacity = hlOn ? 0.22 : 0.0;
    truck.hlPoint.intensity = hlOn ? 2.2 : 0.0;

    // Destaques da Etapa 1 (Checklist)
    const s1 = state.step1;
    for (const w of truck.wheels) {
      w.ring.material.opacity = step === 1 ? (err ? 0.9 : (s1.tires || s1.brakes ? 0.85 : 0.0)) : 0.0;
      w.ring.material.color.setHex(err ? 0xdc2626 : (s1.tires ? 0x16a34a : 0x0e5cad));
    }
    truck.extinguisher.material.emissive.setHex(step === 1 && s1.extinguisher ? 0x16a34a : 0x000000);
    truck.onboardChockBox.visible = !(step === 1 && err);
    truck.onboardChockBox.material.emissive.setHex(step === 1 && s1.chocksOnBoard ? 0x16a34a : 0x000000);

    // Etapa 10: barras de eixo no chassi + CG
    const showAxles = step === 10;
    truck.axleGaugesGroup.visible = showAxles;
    truck.cgGroup.visible = showAxles;
    if (showAxles) {
      const s10 = err
        ? { ...state.step10, zoneFrontTons: 3.6, zoneMidTons: 4.8, zoneRearTons: 17.2 }
        : state.step10;
      const metrics = computeAxleMetrics(s10);
      metrics.axles.forEach((ax, i) => {
        const g = truck.axleGauges[i];
        const ratio = Math.min(1.25, ax.tons / ax.limit);
        g.fill.scale.y = Math.max(0.08, ratio / 1.25);
        g.fill.position.y = 0.06 + (1.05 * g.fill.scale.y) / 2;
        const col = ax.over ? 0xdc2626 : (ratio > 0.9 ? 0xd97706 : 0x16803c);
        g.fillMat.color.setHex(col);
        g.fillMat.emissive.setHex(ax.over ? 0x991b1b : 0x000000);
      });
      const targetCgX = -15.0 + metrics.cgNorm * 15.0;
      anim.cgX = targetCgX;
      const cgCol = metrics.cgBalanced && !metrics.anyOver ? 0x16803c : 0xdc2626;
      truck.cgPuckMat.color.setHex(cgCol);
      truck.cgPuckMat.emissive.setHex(cgCol);
    }

    // Etapa 11: cintas e cantoneiras
    const showStraps = step === 11;
    truck.straps.forEach((sg, idx) => {
      const active = showStraps && !err && idx < state.step11.strapsSecured;
      sg.visible = active;
      sg.userData.corners.forEach((c) => { c.visible = active && state.step11.cornerProtectors; });
    });

    // Paletes internos (visíveis nas etapas 7–11)
    const showPallets = step >= 7 && step <= 11;
    const removedCount = step === 9 ? Math.round((state.step9.palletsRemoved / 28) * 24) : 0;
    const segregated = step === 8 && state.step8.damagedSegregated && !err;

    let segIdx = 0;
    truck.palletList.forEach((p, idx) => {
      if (!showPallets) {
        p.visible = false;
        return;
      }
      if (step === 9 && idx >= 24 - removedCount) {
        p.visible = false;
        return;
      }
      p.visible = true;
      const isDmg = step === 8 && p.userData.isDamagedSlot;
      p.userData.boxMat.color.setHex(isDmg ? 0xef4444 : (step === 10 && state.step10.heaviestAtBottom && idx < 8 ? 0xb07d4b : 0xdfb482));
      p.userData.boxMat.emissive.setHex(isDmg ? 0x991b1b : 0x000000);

      if (isDmg && segregated) {
        p.userData.targetPos = new THREE.Vector3(4.8 + segIdx * 1.35, 1.3, -3.2);
        segIdx++;
      } else {
        p.userData.targetPos = p.userData.homePos;
      }
    });

    // Callouts 3D didáticos (marcadores ①②③ e rótulos-chave)
    activePins = buildPinsForStep(state, isGreen);

    if (snapImmediate) {
      updateAnimationTargets(0, true);
      renderer.render(scene, camera);
      updateOverlayPins();
    }
  }

  function buildPinsForStep(state, isGreen) {
    const s = state.currentStep;
    const pins = [];
    if (s === 1) {
      pins.push({ pos: [-16.5, 0.2, 2.4], badge: '①', label: 'Inspeção externa' });
      pins.push({ pos: [-18.2, 3.6, 0], badge: '②', label: 'Cabine / Tacógrafo' });
    } else if (s === 2) {
      pins.push({ pos: [-21.5, 0.4, 0], badge: '↔', label: `${state.step2.followingSec.toFixed(1)} s (${state.step2.followingSec < 3 ? 'PERIGO' : 'SEGURA'})`, tone: state.step2.followingSec < 3 ? 'danger' : 'ok' });
    } else if (s === 3) {
      pins.push({ pos: [-10, 0.4, 6.2], badge: '①', label: state.step3.pauseTaken ? 'Pausa 30 min OK' : 'Área de descanso' });
    } else if (s === 4) {
      pins.push({ pos: [-21.5, 0.4, -3.8], badge: '①', label: 'Portaria · 10 km/h [CONFIRMAR]' });
    } else if (s === 5) {
      pins.push({ pos: [-2.8, 0.3, 3.6], badge: '①', label: 'Posição segura (fora da zona)' });
      pins.push({ pos: [0.1, 4.3, 2.05], badge: '●', label: 'Semáforo VERMELHO', tone: 'danger' });
    } else if (s === 6) {
      pins.push({ pos: [0.8, 3.2, 2.9], badge: '①', label: state.step6.keyInCabinet && !state.errorMode ? 'Claviculário (Chave OK)' : 'Claviculário (Vazio)' });
      pins.push({ pos: [0.1, 4.3, 2.05], badge: '●', label: isGreen ? 'Semáforo VERDE' : 'Semáforo VERMELHO', tone: isGreen ? 'ok' : 'danger' });
      if (state.errorMode) {
        pins.push({ pos: [-1.1, 1.5, 0], badge: '!', label: 'Rampa em vão — sem calço!', tone: 'danger' });
      }
    } else if (s === 7) {
      pins.push({ pos: [0.2, 3.8, 1.9], badge: '①', label: `Lacre ${state.step7.sealNumber}` });
      pins.push({ pos: [1.5, 1.5, -0.4], badge: '3D', label: `Portas ${state.step7.doorsOpenPct}% · Rampa ${state.step7.rampDeployedPct}%` });
    } else if (s === 8) {
      pins.push({ pos: [2.4, 1.6, 2.6], badge: '①', label: 'Conferente (doca)' });
      pins.push({ pos: [5.4, 1.8, -3.2], badge: '②', label: 'Área de segregação', tone: 'warn' });
    } else if (s === 9) {
      pins.push({ pos: [5.2, 1.6, 3.2], badge: '①', label: 'Conferente (fora da zona)' });
      pins.push({ pos: [3.2, 3.9, 0], badge: '⚡', label: `Garfo ${state.step9.forkHeightCm} cm · ${state.step9.forkLoadKg} kg`, tone: state.step9.forkHeightCm > 15 || state.step9.forkLoadKg > 2000 ? 'danger' : 'ok' });
    } else if (s === 10) {
      const s10 = state.errorMode ? { ...state.step10, zoneFrontTons: 3.6, zoneMidTons: 4.8, zoneRearTons: 17.2 } : state.step10;
      const m = computeAxleMetrics(s10);
      pins.push({ pos: [anim.cgX, 3.8, 0], badge: 'CG', label: `CG ${Math.round(m.cgNorm * 100)}%`, tone: m.cgBalanced && !m.anyOver ? 'ok' : 'danger' });
      pins.push({ pos: [-3.1, 1.8, 2.2], badge: '②', label: m.anyOver ? 'SOBRECARGA NO EIXO!' : 'Barras por eixo OK', tone: m.anyOver ? 'danger' : 'ok' });
    } else if (s === 11) {
      pins.push({ pos: [-7.5, 3.4, 1.6], badge: '①', label: `Amarração ${state.step11.strapsSecured}/7` });
      pins.push({ pos: [-2.0, 1.6, 2.6], badge: '②', label: state.step11.cornerProtectors ? 'Cantoneiras OK' : 'Faltam cantoneiras' });
    } else if (s === 12) {
      pins.push({ pos: [0.1, 4.3, 2.05], badge: '●', label: 'Semáforo VERMELHO (próx. doca)', tone: 'danger' });
      pins.push({ pos: [0.8, 3.2, 2.9], badge: '②', label: state.step12.keyReturned ? 'Chave devolvida' : 'Chave no claviculário' });
    }
    return pins;
  }

  function updateAnimationTargets(dt, snap = false) {
    if (!latestState) return;
    const s = latestState.currentStep;
    const err = latestState.errorMode;
    const k = snap || latestState.reducedMotion ? 1.0 : Math.min(1.0, dt * 6.5);

    // 1. Posição da carreta
    let targetTruckX = 0;
    let targetTruckZ = 0;
    if (s === 1) targetTruckX = -3.0;
    else if (s === 2) targetTruckX = -1.5;
    else if (s === 3) {
      targetTruckX = -2.0;
      targetTruckZ = latestState.step3.pauseTaken && !err ? 5.2 : 0;
    } else if (s === 4) {
      targetTruckX = -1.0;
      targetTruckZ = err || !latestState.step4.correctLane ? -2.2 : 0;
    } else if (s === 5) {
      targetTruckX = -latestState.step5.distanceToBumperM;
      targetTruckZ = err || !latestState.step5.reverseAligned ? 1.4 : 0;
    } else if (s === 6) {
      targetTruckX = err ? -2.5 : 0;
    } else if (s === 12) {
      const ok12 = evaluateStepGate(latestState, 12).ok && !err;
      targetTruckX = ok12 ? -3.2 : 0;
    }

    anim.truckX += (targetTruckX - anim.truckX) * k;
    anim.truckZ += (targetTruckZ - anim.truckZ) * k;
    truck.root.position.set(anim.truckX, 0, anim.truckZ);

    // 2. Rodas girando quando em movimento (Etapas 2, 4, 5, 12)
    if (!latestState.reducedMotion) {
      if (s === 2) anim.wheelSpin += dt * (latestState.step2.speedKmh * 0.14);
      else if (s === 4) anim.wheelSpin += dt * (latestState.step4.yardSpeedKmh * 0.25);
      else anim.wheelSpin += (targetTruckX - anim.truckX) * 0.3;
      for (const w of truck.wheels) w.group.rotation.z = anim.wheelSpin;
    }

    // 3. Estrada rolando + veículo à frente (Etapa 2)
    if (s === 2) {
      const fSec = err ? 1.1 : latestState.step2.followingSec;
      const gapMeters = Math.max(1.8, fSec * 3.2);
      leadVehicle.position.set(-20.8 - gapMeters - 2.8, 0, 0);
      env.brakingZone.scale.x = gapMeters;
      env.brakingZone.position.x = -20.8 - gapMeters / 2;
      env.brakingZoneMat.color.setHex(fSec < 3.0 ? 0xdc2626 : 0x16a34a);

      if (!latestState.reducedMotion) {
        const spd = latestState.step2.speedKmh * 0.16;
        for (const d of env.dashes) {
          d.position.x += dt * spd;
          if (d.position.x > 48) d.position.x -= 104;
        }
        cenario.rolar(dt * spd);   // árvores, defensa, postes e placas andam junto com as faixas
      }
    }

    // 4. Cutaway suave do baú (Etapas 7, 8, 9, 10, 11 ou toggle manual)
    const wantCutaway = forceCutaway || (s >= 7 && s <= 11);
    const targetOp = wantCutaway ? 0.13 : 1.0;
    anim.cutawayOp += (targetOp - anim.cutawayOp) * k;
    truck.cutawayMat.opacity = anim.cutawayOp;
    truck.nearWall.castShadow = anim.cutawayOp > 0.5;
    truck.roof.castShadow = anim.cutawayOp > 0.5;

    // 5. Portas 3D do baú
    let doorPct = 0;
    if (s === 7) doorPct = err ? 35 : latestState.step7.doorsOpenPct;
    else if (s >= 8 && s <= 11) doorPct = 100;
    else if (s === 12) doorPct = latestState.step12.doorsClosed ? 0 : 100;
    const targetDoorRad = (doorPct / 100) * (230 * Math.PI / 180);
    anim.doorAngle += (targetDoorRad - anim.doorAngle) * k;
    truck.leftDoorPivot.rotation.y = -anim.doorAngle;
    truck.rightDoorPivot.rotation.y = anim.doorAngle;

    // 6. Rampa niveladora 3D + lábio
    let rampPct = 0;
    let hangingErr = false;
    if (s === 6 && err) { rampPct = 100; hangingErr = true; }
    else if (s === 7) rampPct = err ? 85 : latestState.step7.rampDeployedPct;
    else if (s >= 8 && s <= 11) rampPct = 100;
    else if (s === 12) rampPct = 0;

    const targetRampRad = hangingErr ? -0.26 : (0.36 * (1 - rampPct / 100));
    const targetLipRad = hangingErr ? -0.45 : (-1.15 * (1 - rampPct / 100));
    anim.rampAngle += (targetRampRad - anim.rampAngle) * k;
    anim.lipAngle += (targetLipRad - anim.lipAngle) * k;
    dock.rampPivot.rotation.z = -anim.rampAngle;
    dock.lipPivot.rotation.z = -anim.lipAngle;
    dock.rampMat.color.setHex(hangingErr || (s === 7 && err) ? 0xdc2626 : 0x7c8ea3);

    // 7. Trava de doca (restraint) e calços de roda
    const restraintOn = (s === 6 && latestState.step6.dockRestraint && !err)
      || (s >= 7 && s <= 11)
      || (s === 12 && (!latestState.step12.restraintReleased || err));
    const targetRestraintY = restraintOn ? 0.56 : 0.12;
    anim.restraintY += (targetRestraintY - anim.restraintY) * k;
    dock.restraintHook.position.y = anim.restraintY;
    dock.restraintMat.color.setHex(restraintOn ? 0x16803c : 0x64748b);

    const chocksOn = (s === 6 && latestState.step6.chocksPlaced && !err)
      || (s >= 7 && s <= 11)
      || (s === 12 && (!latestState.step12.chocksRemoved || err));
    truck.chockGroup.visible = s >= 6;
    const targetChockZ = chocksOn ? 0 : 2.8;
    anim.chockZ += (targetChockZ - anim.chockZ) * k;
    truck.chockGroup.position.z = anim.chockZ;

    // 8. Paletes se movendo (Segregação na Etapa 8)
    for (const p of truck.palletList) {
      if (p.visible && p.userData.targetPos) {
        p.position.lerp(p.userData.targetPos, k);
      }
    }

    // 9. Empilhadeira 3D (Etapa 9) — ciclo animado + garfos + giroflex
    if (s === 9) {
      const fHeightCm = err ? 55 : latestState.step9.forkHeightCm;
      const targetForkY = Math.max(0.06, Math.min(1.5, fHeightCm / 100));
      anim.forkY += (targetForkY - anim.forkY) * k;
      forklift.carriage.position.y = anim.forkY;
      forklift.carriedPallet.visible = latestState.step9.palletsRemoved < 28;
      forklift.bodyMat.color.setHex(latestState.step9.forkLoadKg > 2000 || err ? 0xdc2626 : 0xeab308);

      const t = performance.now() * 0.001;
      const parada = latestState.reducedMotion || (focus && focus.key === 'garfo');
      const alvoOsc = parada ? 0 : Math.sin(t * 0.9) * EMP_CURSO;
      anim.empOsc = snap ? alvoOsc : anim.empOsc + (alvoOsc - anim.empOsc) * Math.min(1, dt * 3);
      forklift.root.position.set(EMP_X + anim.empOsc, 1.3, 0);
      if (!latestState.reducedMotion) {
        forklift.beaconPivot.rotation.y += dt * 5.2;
      }
    }

    // 10. Marcador CG suavizado (Etapa 10)
    if (s === 10) {
      truck.cgPuck.position.x += (anim.cgX - truck.cgPuck.position.x) * k;
      truck.cgBeacon.position.x = truck.cgPuck.position.x;
    }

    // 10b. Enquadramento automático (assunto da etapa + foco didático) e anel no foco
    enquadrarCamera();
    const bAnel = focus ? caixaDoFoco(focus.key) : null;
    const fpAnel = bAnel ? bAnel.getCenter(new THREE.Vector3()) : (focus && FOCUS[focus.key] ? FOCUS[focus.key]() : null);
    if (fpAnel && Number.isFinite(fpAnel.x)) {
      const tam = bAnel ? bAnel.getSize(new THREE.Vector3()) : new THREE.Vector3(1.6, 1.6, 1.6);
      raioAnel = Math.min(2.2, Math.max(0.35, Math.max(tam.x, tam.y, tam.z) * 0.55));
      focusRing.position.copy(fpAnel);
      focusRing.lookAt(camera.position);
      focus.t += dt;
      const pulse = latestState.reducedMotion ? 1 : 1 + 0.18 * Math.sin(focus.t * 5);
      focusRing.scale.setScalar(pulse * raioAnel / 0.9);
      focusMat.opacity = 0.85;
      focusMat.color.setHex(focus.tone === 'danger' ? 0xdc2626 : focus.tone === 'ok' ? 0x16803c : 0x0e5cad);
    } else {
      focusMat.opacity = 0.0;
    }

    // 11. Câmera suave
    const camK = snap || latestState.reducedMotion ? 1.0 : Math.min(1.0, dt * 4.5);
    camState.currentPos.lerp(camState.targetPos, camK);
    camState.currentLook.lerp(camState.targetLook, camK);
    camera.position.copy(camState.currentPos);
    camera.lookAt(camState.currentLook);
    // névoa acompanha a distância: o assunto nunca fica desbotado, nem de longe (celular, pátio, Livre afastado)
    const distAlvo = camState.currentPos.distanceTo(camState.currentLook);
    scene.fog.near = Math.max(48, distAlvo + 12);
    scene.fog.far = Math.max(115, scene.fog.near + 70);
  }

  let pinosColocados = [];
  let raioAnel = 0.9;
  function updateOverlayPins() {
    if (!overlayEl) return;
    const w = containerEl.clientWidth || 960;
    const h = containerEl.clientHeight || 540;
    const v = new THREE.Vector3();

    const pinsVis = [];
    if (focus && focus.label && focusMat.opacity > 0) {
      pinsVis.push({ pos: [focusRing.position.x, focusRing.position.y + raioAnel + 0.25, focusRing.position.z], badge: '👁', label: focus.label, tone: focus.tone || 'focus', foco: true });
    }
    // ordem de prioridade na disputa por espaço: foco, alerta vermelho, alerta amarelo, o resto
    const peso = (p) => (p.foco ? 0 : p.tone === 'danger' ? 1 : p.tone === 'warn' ? 2 : 3);
    pinsVis.push(...[...activePins].sort((a, b) => peso(a) - peso(b)));

    const html = [];
    const ancoras = [];
    for (const pin of pinsVis) {
      v.set(pin.pos[0], pin.pos[1], pin.pos[2]).project(camera);
      const atras = v.z > 1;
      let sx = (v.x * 0.5 + 0.5) * w;
      let sy = (-v.y * 0.5 + 0.5) * h;
      if (atras) { sx = w - sx; sy = h - sy; }
      const fora = atras || sx < insets.left || sx > w - insets.right || sy < insets.top || sy > h - insets.bottom;
      const alerta = pin.tone === 'danger' || pin.tone === 'warn';
      let seta = '';
      if (fora) {
        if (!alerta) continue;          // alerta nunca some: fica preso na borda, com seta para onde está
        seta = sx < insets.left ? '◂ ' : sx > w - insets.right ? ' ▸' : '';
        if (!seta) seta = sy < insets.top ? ' ▴' : ' ▾';
        sx = Math.min(Math.max(sx, insets.left), w - insets.right);
        sy = Math.min(Math.max(sy, insets.top + 30), h - insets.bottom - 8);
      }
      const tone = pin.tone ? ` pin-${pin.tone}` : '';
      const lado = seta === '◂ ' ? 'antes' : 'depois';
      ancoras.push({ sx, sy, foco: !!pin.foco, alerta });
      const rotulo = String(pin.label).replace(/\s*\[CONFIRMAR[^\]]*\]/g, '');
      html.push(`<div class="pin-3d${tone}${fora ? ' pin-borda' : ''}" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px">
        <span class="pin-badge">${pin.badge}</span>
        <span class="pin-label">${seta && lado === 'antes' ? seta : ''}${rotulo}${seta && lado === 'depois' ? seta : ''}</span>
      </div>`);
    }
    overlayEl.innerHTML = html.join('');

    // desfaz sobreposição: o pino do foco fica no lugar; os outros sobem (ou descem) até ficar livres
    const placed = [];
    const topoLivre = insets.top + 4, baseLivre = h - insets.bottom - 4;
    [...overlayEl.children].forEach((el, i) => {
      const pw = el.offsetWidth, ph = el.offsetHeight;
      let left = Math.min(Math.max(ancoras[i].sx - pw / 2, insets.left + 4), w - insets.right - pw - 4);
      let top = Math.min(Math.max(ancoras[i].sy - ph, topoLivre), baseLivre - ph);
      for (let k = 0; k < 10; k++) {
        const hit = placed.find((p) => left < p.l + p.w + 4 && left + pw + 4 > p.l && top < p.t + p.h + 3 && top + ph + 3 > p.t);
        if (!hit) break;
        const acima = hit.t - ph - 3;
        top = acima >= topoLivre ? acima : hit.t + hit.h + 3;
      }
      if (top + ph > baseLivre + 1) { el.style.display = 'none'; return; }
      placed.push({ l: left, t: top, w: pw, h: ph, foco: ancoras[i].foco, alerta: ancoras[i].alerta });
      el.style.left = `${(left + pw / 2).toFixed(0)}px`;
      el.style.top = `${(top + ph).toFixed(0)}px`;
    });
    pinosColocados = placed;
  }

  // medida para a régua de enquadramento: assunto, foco e pinos em pixels da cena
  function medirEnquadramento() {
    const w = containerEl.clientWidth || 960, h = containerEl.clientHeight || 540;
    const proj = (p) => { const q = p.clone().project(camera); return { x: (q.x * 0.5 + 0.5) * w, y: (-q.y * 0.5 + 0.5) * h, z: q.z }; };
    let sujeito = null;
    if (ultimoEnquadre) {
      const b = ultimoEnquadre.caixas; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < 8; i++) {
        const p = proj(new V3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
        x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
      }
      sujeito = { x0, y0, x1, y1 };
    }
    const bf = focus ? caixaDoFoco(focus.key) : null;
    const fp = bf ? bf.getCenter(new V3()) : (focus && FOCUS[focus.key] ? FOCUS[focus.key]() : null);
    let peca = null;
    if (bf) {
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < 8; i++) {
        const p = proj(new V3(i & 1 ? bf.max.x : bf.min.x, i & 2 ? bf.max.y : bf.min.y, i & 4 ? bf.max.z : bf.min.z));
        x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
      }
      // visível: 5 pontos da peça (centro e 4 internos); cada raio da câmera não pode bater em outra coisa antes
      const c = bf.getCenter(new V3()), sz = bf.getSize(new V3()).multiplyScalar(0.3), folga = bf.clone().expandByScalar(0.2);
      const amostras = [c, c.clone().add(new V3(sz.x, sz.y, sz.z)), c.clone().add(new V3(-sz.x, sz.y, -sz.z)), c.clone().add(new V3(sz.x, -sz.y, -sz.z)), c.clone().add(new V3(-sz.x, -sz.y, sz.z))];
      let vistos = 0;
      const tapadoPor = [];
      for (const a of amostras) {
        const d = a.clone().sub(camera.position), dist = d.length();
        raio.set(camera.position, d.normalize()); raio.far = dist + 0.5;
        const hit = raio.intersectObjects(scene.children, true).find(bloqueiaVista);
        if (!hit || folga.containsPoint(hit.point) || hit.distance >= dist - 0.25) vistos++;
        else tapadoPor.push(`${hit.object.geometry ? hit.object.geometry.type : '?'} em ${hit.point.toArray().map((n) => n.toFixed(2)).join(',')}`);
      }
      raio.far = Infinity;
      peca = { x0, y0, x1, y1, visivel: vistos / amostras.length, tapadoPor, camara: camera.position.toArray().map((n) => +n.toFixed(2)),
               caixa: [bf.min.toArray().map((n) => +n.toFixed(2)), bf.max.toArray().map((n) => +n.toFixed(2))] };
    }
    return { w, h, insets: { ...insets }, sujeito, foco: fp ? proj(fp) : null, peca, preset: camState.preset, pinos: pinosColocados.map((p) => ({ ...p })), alertasAtivos: activePins.filter((p) => p.tone === 'danger' || p.tone === 'warn').length, camY: camera.position.y, camPos: camera.position.toArray().map((v) => +v.toFixed(3)) };
  }

  // Loop 60fps
  let rafId = null;
  let lastNow = performance.now();
  function animate(now) {
    const dt = Math.min(0.05, (now - lastNow) * 0.001);
    lastNow = now;
    updateAnimationTargets(dt, false);
    renderer.render(scene, camera);
    updateOverlayPins();
    rafId = requestAnimationFrame(animate);
  }
  rafId = requestAnimationFrame(animate);

  // Resize responsivo
  const onResize = () => {
    const nw = containerEl.clientWidth || 960;
    const nh = containerEl.clientHeight || 540;
    camera.aspect = nw / nh;
    renderer.setSize(nw, nh);
    aplicarViewOffset();
  };
  window.addEventListener('resize', onResize);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(onResize).observe(containerEl);

  return {
    syncFromState,
    setCameraPreset,
    getCameraPreset: () => camState.preset,
    focusOn,
    setSafeInsets,
    medirEnquadramento,
    setForceCutaway(val) { forceCutaway = !!val; },
    renderInfo: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    getForceCutaway: () => forceCutaway,
    snapNow() {
      if (latestState) syncFromState(latestState, true);
    },
    destroy() {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    }
  };
}
