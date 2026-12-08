/**
 * src/3d/scene3d.js — Motor de cena 3D animada (Three.js) + Câmera Orbital Cinematográfica
 * + Projeção de Callouts Didáticos 3D->2D (marcadores ①②③, CG, Semáforo, Claviculário).
 */

import * as THREE from '../vendor/three.module.js';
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

  scene.add(env.root, truck.root, dock.root, forklift.root, leadVehicle);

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

  // Interação de arraste (orbit) e scroll (zoom)
  let dragging = false;
  let lastX = 0;
  let lastY = 0;

  renderer.domElement.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    camState.userOrbited = true;
    const offset = camState.currentPos.clone().sub(camState.currentLook);
    camState.spherical.setFromVector3(offset);
  });

  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    camState.spherical.theta -= dx * 0.0065;
    camState.spherical.phi = Math.max(0.22, Math.min(Math.PI * 0.47, camState.spherical.phi - dy * 0.0065));
    const offset = new THREE.Vector3().setFromSpherical(camState.spherical);
    camState.targetPos.copy(camState.currentLook).add(offset);
  });

  window.addEventListener('pointerup', () => { dragging = false; });

  renderer.domElement.addEventListener('wheel', (e) => {
    e.preventDefault();
    camState.userOrbited = true;
    const offset = camState.targetPos.clone().sub(camState.targetLook);
    camState.spherical.setFromVector3(offset);
    camState.spherical.radius = Math.max(7, Math.min(44, camState.spherical.radius * (1 + e.deltaY * 0.001)));
    offset.setFromSpherical(camState.spherical);
    camState.targetPos.copy(camState.targetLook).add(offset);
  }, { passive: false });

  // Estado animado contínuo
  let latestState = null;
  let forceCutaway = false;
  let lastStep = -1;
  const anim = {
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
  const focusMat = new THREE.MeshBasicMaterial({ color: 0x0e5cad, transparent: true, opacity: 0.0, depthTest: false });
  const focusRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.06, 10, 48), focusMat);
  focusRing.renderOrder = 999;
  scene.add(focusRing);
  let focus = null;   // { key, label, tone, t }

  function focusOn(key, label = '', tone = '') {
    if (!key || !FOCUS[key]) { focus = null; return; }
    focus = { key, label, tone, t: 0 };
    camState.userOrbited = false;
  }

  function syncFromState(state, snapImmediate = false) {
    latestState = state;
    if (state.currentStep !== lastStep) {
      lastStep = state.currentStep;
      focus = null;
      setCameraPreset('auto', state.currentStep);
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
      const osc = latestState.reducedMotion || snap ? 0 : Math.sin(t * 0.9) * 1.6;
      forklift.root.position.set(2.4 + osc, 1.3, 0);
      if (!latestState.reducedMotion) {
        forklift.beaconPivot.rotation.y += dt * 5.2;
      }
    }

    // 10. Marcador CG suavizado (Etapa 10)
    if (s === 10) {
      truck.cgPuck.position.x += (anim.cgX - truck.cgPuck.position.x) * k;
      truck.cgBeacon.position.x = truck.cgPuck.position.x;
    }

    // 10b. Foco didático: o olhar vai até a peça e a câmera chega mais perto
    if (focus && camState.preset === 'auto' && !camState.userOrbited) {
      const fp = FOCUS[focus.key]();
      const cfg = STEP_CAMERAS[latestState.currentStep] || STEP_CAMERAS[1];
      if (fp && Number.isFinite(fp.x)) {
        const base = new THREE.Vector3(...cfg.pos), look = new THREE.Vector3(...cfg.target);
        const dir = base.clone().sub(look);
        const dist = Math.max(7.5, dir.length() * 0.62);
        camState.targetLook.copy(look.lerp(fp, 0.75));
        camState.targetPos.copy(camState.targetLook).add(dir.setLength(dist));
        focusRing.position.copy(fp);
        focusRing.lookAt(camera.position);
        focus.t += dt;
        const pulse = latestState.reducedMotion ? 1 : 1 + 0.18 * Math.sin(focus.t * 5);
        focusRing.scale.setScalar(pulse);
        focusMat.opacity = 0.85;
        focusMat.color.setHex(focus.tone === 'danger' ? 0xdc2626 : focus.tone === 'ok' ? 0x16803c : 0x0e5cad);
      }
    } else {
      focusMat.opacity = 0.0;
    }

    // 11. Câmera suave
    const camK = snap || latestState.reducedMotion ? 1.0 : Math.min(1.0, dt * 4.5);
    camState.currentPos.lerp(camState.targetPos, camK);
    camState.currentLook.lerp(camState.targetLook, camK);
    camera.position.copy(camState.currentPos);
    camera.lookAt(camState.currentLook);
  }

  function updateOverlayPins() {
    if (!overlayEl) return;
    const w = containerEl.clientWidth || 960;
    const h = containerEl.clientHeight || 540;
    const v = new THREE.Vector3();

    const pinsVis = activePins.slice();
    if (focus && focus.label && focusMat.opacity > 0) {
      pinsVis.push({ pos: [focusRing.position.x, focusRing.position.y + 1.0, focusRing.position.z], badge: '👁', label: focus.label, tone: focus.tone || 'focus' });
    }
    overlayEl.innerHTML = pinsVis.map((pin) => {
      v.set(pin.pos[0], pin.pos[1], pin.pos[2]).project(camera);
      if (v.z > 1) return '';
      const sx = (v.x * 0.5 + 0.5) * w;
      const sy = (-v.y * 0.5 + 0.5) * h;
      if (sx < 12 || sx > w - 12 || sy < 12 || sy > h - 12) return '';
      const tone = pin.tone ? ` pin-${pin.tone}` : '';
      return `<div class="pin-3d${tone}" style="left:${sx.toFixed(0)}px;top:${sy.toFixed(0)}px">
        <span class="pin-badge">${pin.badge}</span>
        <span class="pin-label">${String(pin.label).replace(/\s*\[CONFIRMAR[^\]]*\]/g, '')}</span>
      </div>`;
    }).join('');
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
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  };
  window.addEventListener('resize', onResize);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(onResize).observe(containerEl);

  return {
    syncFromState,
    setCameraPreset,
    focusOn,
    setForceCutaway(val) { forceCutaway = !!val; },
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
