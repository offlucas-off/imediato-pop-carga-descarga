/**
 * src/3d/models.js — Modelos 3D paramétricos (Three.js) em escala real (1 unidade = 1 metro)
 * Convenção Three.js (Y-up):
 *   X: longitudinal (+X aponta da frente da carreta para a doca; rearX = 0 encosta no batente em x = 0.25)
 *   Y: vertical (y = 0 é o asfalto do pátio; y = 1.30 é o assoalho do baú e a plataforma da doca)
 *   Z: lateral (z = 0 é o eixo central da carreta/doca)
 *
 * Sem figuras humanas e sem logos de clientes.
 */

import * as THREE from '../vendor/three.module.js';

function makeHatchTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(220, 38, 38, 0.14)';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(220, 38, 38, 0.72)';
  ctx.lineWidth = 14;
  for (let i = -128; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 128, 128);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

function makeCrosswalkTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = '#FFFFFF';
  for (let y = 16; y < 256; y += 44) {
    ctx.fillRect(10, y, 236, 24);
  }
  return new THREE.CanvasTexture(c);
}

function makeGlowSpriteTexture(rgbaCenter, rgbaEdge) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, rgbaCenter);
  g.addColorStop(0.4, rgbaEdge);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function makeWheel(radius = 0.52, width = 0.34) {
  const g = new THREE.Group();
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.65 });
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), tireMat);
  tire.rotation.x = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  g.add(tire);

  const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, width + 0.02, 16), rimMat);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);

  // Marca de rotação visível para perceber o movimento
  const lug = new THREE.Mesh(new THREE.BoxGeometry(radius * 0.8, 0.08, width + 0.03), new THREE.MeshStandardMaterial({ color: 0x475569 }));
  g.add(lug);

  // Anel de destaque (Step 1 checklist)
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius + 0.06, 0.035, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0x16a34a, transparent: true, opacity: 0 })
  );
  ring.position.z = width * 0.52;
  g.add(ring);

  return { group: g, ring };
}

export function buildPalletMesh({ heavy = false, damaged = false } = {}) {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xc89b63, roughness: 0.9 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 1.16), woodMat);
  base.position.y = 0.07;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const boxColor = damaged ? 0xef4444 : (heavy ? 0xb07d4b : 0xdfb482);
  const boxMat = new THREE.MeshStandardMaterial({
    color: boxColor,
    roughness: 0.78,
    emissive: damaged ? new THREE.Color(0x991b1b) : new THREE.Color(0x000000),
    emissiveIntensity: damaged ? 0.35 : 0
  });
  const h = heavy ? 1.05 : 0.96;
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.94, h, 1.06), boxMat);
  box.position.y = 0.14 + h / 2;
  box.castShadow = true;
  box.receiveShadow = true;
  g.add(box);

  // Fita adesiva no topo da caixa
  const tape = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.015, 0.12), new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 }));
  tape.position.y = 0.14 + h + 0.008;
  g.add(tape);

  g.userData = { boxMat, box, damaged };
  return g;
}

/**
 * Carreta Baú 15 m (3 eixos, 28 paletes PBR) + Cavalo Mecânico
 */
export function buildTruck3D() {
  const root = new THREE.Group();
  const wheels = [];

  const bodyWhite = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.08 });
  const cabWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38, metalness: 0.12 });
  const accentBlue = new THREE.MeshStandardMaterial({ color: 0x0e5cad, roughness: 0.35, metalness: 0.18 });
  const chassisMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.65, metalness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.15, metalness: 0.65 });

  // === CHASSI DA CARRETA (x: -15.0 .. 0.0) ===
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.34, 2.2), chassisMat);
  chassis.position.set(-7.4, 1.05, 0);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  root.add(chassis);

  // Pés de apoio
  const landing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 2.0), chassisMat);
  landing.position.set(-12.2, 0.68, 0);
  landing.castShadow = true;
  root.add(landing);

  // 3 eixos traseiros (ambos os lados)
  const rearAxleXs = [-4.4, -3.1, -1.8];
  for (const ax of rearAxleXs) {
    for (const side of [-1, 1]) {
      const w = makeWheel(0.52, 0.36);
      w.group.position.set(ax, 0.52, side * 1.12);
      if (side < 0) w.ring.position.z = -0.22;
      root.add(w.group);
      wheels.push(w);
    }
  }

  // === CAVALO MECÂNICO (x: -19.2 .. -15.0) ===
  const tractorGroup = new THREE.Group();
  const tChassis = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.32, 2.15), chassisMat);
  tChassis.position.set(-16.9, 0.84, 0);
  tChassis.castShadow = true;
  tractorGroup.add(tChassis);

  // Eixos do cavalo
  for (const ax of [-18.1, -15.7]) {
    for (const side of [-1, 1]) {
      const w = makeWheel(0.52, 0.34);
      w.group.position.set(ax, 0.52, side * 1.1);
      if (side < 0) w.ring.position.z = -0.22;
      tractorGroup.add(w.group);
      wheels.push(w);
    }
  }

  // Cabine
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.45, 2.48), cabWhite);
  cab.position.set(-17.8, 2.22, 0);
  cab.castShadow = true;
  cab.receiveShadow = true;
  tractorGroup.add(cab);

  // Teto aerodinâmico (defletor)
  const deflector = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 2.36), cabWhite);
  deflector.position.set(-17.5, 3.65, 0);
  deflector.rotation.z = -0.18;
  deflector.castShadow = true;
  tractorGroup.add(deflector);

  // Para-brisa e janelas laterais
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.92, 2.16), glassMat);
  windshield.position.set(-19.1, 2.75, 0);
  tractorGroup.add(windshield);

  const sideWin = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.82, 2.52), glassMat);
  sideWin.position.set(-18.1, 2.75, 0);
  tractorGroup.add(sideWin);

  // Grade frontal e faixa azul de acento
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 1.8), chassisMat);
  grille.position.set(-19.11, 1.65, 0);
  tractorGroup.add(grille);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.24, 2.51), accentBlue);
  stripe.position.set(-17.8, 1.72, 0);
  tractorGroup.add(stripe);

  // Faróis 3D com feixe volumétrico
  const headlightMeshes = [];
  const headlightCones = [];
  const headlightLights = [];
  const hlMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfef08a, emissiveIntensity: 0.0 });
  const coneMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false });
  for (const side of [-0.88, 0.88]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 0.34), hlMat);
    lens.position.set(-19.12, 1.24, side);
    tractorGroup.add(lens);
    headlightMeshes.push(lens);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.3, 6.2, 18, 1, true), coneMat);
    cone.rotation.z = -Math.PI / 2;
    cone.position.set(-22.2, 1.1, side);
    tractorGroup.add(cone);
    headlightCones.push(cone);
  }
  const hlPoint = new THREE.PointLight(0xfef08a, 0, 12);
  hlPoint.position.set(-19.6, 1.3, 0);
  tractorGroup.add(hlPoint);
  headlightLights.push(hlPoint);

  // Extintor e suporte de calços a bordo (destaque Etapa 1)
  const extinguisher = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.55, 12),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4, emissive: 0x000000 })
  );
  extinguisher.position.set(-16.25, 1.42, 1.12);
  tractorGroup.add(extinguisher);

  const onboardChockBox = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 0.28, 0.36),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5, emissive: 0x000000 })
  );
  onboardChockBox.position.set(-13.6, 1.0, 1.15);
  root.add(onboardChockBox);

  root.add(tractorGroup);

  // === BAÚ 15 m (assoalho + paredes + teto com suporte a Cutaway animado) ===
  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(15.0, 0.14, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 })
  );
  floor.position.set(-7.5, 1.23, 0);
  floor.receiveShadow = true;
  root.add(floor);

  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.8, 2.6), bodyWhite);
  frontWall.position.set(-14.94, 2.7, 0);
  frontWall.castShadow = true;
  root.add(frontWall);

  const farWall = new THREE.Mesh(new THREE.BoxGeometry(15.0, 2.8, 0.12), bodyWhite);
  farWall.position.set(-7.5, 2.7, -1.24);
  farWall.castShadow = true;
  farWall.receiveShadow = true;
  root.add(farWall);

  // Parede próxima (+Z) e teto são materiais clonados para fade suave em cutaway!
  const cutawayMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.42,
    metalness: 0.06,
    transparent: true,
    opacity: 1.0
  });
  const nearWall = new THREE.Mesh(new THREE.BoxGeometry(15.0, 2.8, 0.12), cutawayMat);
  nearWall.position.set(-7.5, 2.7, 1.24);
  nearWall.castShadow = true;
  root.add(nearWall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(15.0, 0.12, 2.6), cutawayMat);
  roof.position.set(-7.5, 4.04, 0);
  roof.castShadow = true;
  root.add(roof);

  // === PORTAS TRASEIRAS 3D ARTICULADAS NAS DOBRADIÇAS ===
  const doorMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.15 });
  const rodMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 });

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.position.set(0, 1.3, -1.28);
  const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.76, 1.24), doorMat);
  leftLeaf.position.set(0, 1.38, 0.62);
  leftLeaf.castShadow = true;
  leftDoorPivot.add(leftLeaf);
  const leftRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.5, 8), rodMat);
  leftRod.position.set(0.07, 1.38, 0.95);
  leftDoorPivot.add(leftRod);
  root.add(leftDoorPivot);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.position.set(0, 1.3, 1.28);
  const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.76, 1.24), doorMat);
  rightLeaf.position.set(0, 1.38, -0.62);
  rightLeaf.castShadow = true;
  rightDoorPivot.add(rightLeaf);
  const rightRod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.5, 8), rodMat);
  rightRod.position.set(0.07, 1.38, -0.95);
  rightDoorPivot.add(rightRod);
  root.add(rightDoorPivot);

  // === 2 CALÇOS DE RODA 3D ===
  const chockGroup = new THREE.Group();
  const chockMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.55 });
  const chockShape = new THREE.Shape();
  chockShape.moveTo(0, 0);
  chockShape.lineTo(0.45, 0);
  chockShape.lineTo(0.45, 0.28);
  chockShape.closePath();
  const chockGeo = new THREE.ExtrudeGeometry(chockShape, { depth: 0.34, bevelEnabled: false });
  const chock1 = new THREE.Mesh(chockGeo, chockMat);
  chock1.position.set(-5.02, 0, 0.95);
  chock1.castShadow = true;
  const chock2 = new THREE.Mesh(chockGeo, chockMat);
  chock2.position.set(-2.42, 0, 0.95);
  chock2.castShadow = true;
  chockGroup.add(chock1, chock2);
  root.add(chockGroup);

  // === PALETES INTERNOS (2 fileiras × 12 colunas = representação dos 28 paletes PBR) ===
  const palletsGroup = new THREE.Group();
  const palletList = [];
  for (let col = 0; col < 12; col++) {
    for (let row = 0; row < 2; row++) {
      const idx = col * 2 + row;
      const isDamaged = idx === 4 || idx === 11;
      const p = buildPalletMesh({ heavy: col < 4, damaged: isDamaged });
      const px = -14.1 + col * 1.14;
      const pz = row === 0 ? -0.6 : 0.6;
      p.position.set(px, 1.3, pz);
      p.userData.homePos = new THREE.Vector3(px, 1.3, pz);
      p.userData.index = idx;
      p.userData.isDamagedSlot = isDamaged;
      palletsGroup.add(p);
      palletList.push(p);
    }
  }
  root.add(palletsGroup);

  // === 7 CINTAS DE AMARRAÇÃO + CANTONEIRAS (Etapa 11) ===
  const strapsGroup = new THREE.Group();
  const straps = [];
  const strapMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
  const cornerMat = new THREE.MeshStandardMaterial({ color: 0x0e5cad, roughness: 0.4 });
  for (let i = 0; i < 7; i++) {
    const sg = new THREE.Group();
    const sx = -13.6 + i * 1.95;
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 2.38), strapMat);
    topBand.position.set(sx, 2.52, 0);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.24, 0.04), strapMat);
    sideL.position.set(sx, 1.9, -1.18);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.24, 0.04), strapMat);
    sideR.position.set(sx, 1.9, 1.18);

    const cL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.16), cornerMat);
    cL.position.set(sx, 2.52, -1.16);
    const cR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.16), cornerMat);
    cR.position.set(sx, 2.52, 1.16);

    sg.add(topBand, sideL, sideR, cL, cR);
    sg.userData = { corners: [cL, cR] };
    sg.visible = false;
    strapsGroup.add(sg);
    straps.push(sg);
  }
  root.add(strapsGroup);

  // === BARRAS-MEDIDOR 3D DE PESO POR EIXO NO PRÓPRIO CHASSI (Etapa 10) ===
  const axleGaugesGroup = new THREE.Group();
  const axleGaugeXs = [-15.7, -4.4, -3.1, -1.8];
  const axleGauges = axleGaugeXs.map((ax) => {
    const g = new THREE.Group();
    g.position.set(ax, 0.25, 1.72);
    const bg = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 1.15, 0.12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.6 })
    );
    bg.position.y = 0.58;
    const fillMat = new THREE.MeshStandardMaterial({ color: 0x16803c, roughness: 0.4, emissive: 0x000000 });
    const fill = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.05, 0.15), fillMat);
    fill.position.y = 0.54;
    g.add(bg, fill);
    axleGaugesGroup.add(g);
    return { group: g, fill, fillMat };
  });
  axleGaugesGroup.visible = false;
  root.add(axleGaugesGroup);

  // === MARCADOR 3D DE CENTRO DE GRAVIDADE (CG) NO ASSOALHO (Etapa 10) ===
  const cgGroup = new THREE.Group();
  const safeBand = new THREE.Mesh(
    new THREE.PlaneGeometry(15.0 * 0.24, 2.2),
    new THREE.MeshBasicMaterial({ color: 0x16a34a, transparent: true, opacity: 0.22, side: THREE.DoubleSide })
  );
  safeBand.rotation.x = -Math.PI / 2;
  safeBand.position.set(-7.5, 1.32, 0);
  cgGroup.add(safeBand);

  const cgPuckMat = new THREE.MeshStandardMaterial({ color: 0x16803c, emissive: 0x16803c, emissiveIntensity: 0.4 });
  const cgPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.16, 24), cgPuckMat);
  cgPuck.position.set(-7.5, 1.39, 0);
  const cgBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.3, 12), cgPuckMat);
  cgBeacon.position.set(-7.5, 2.5, 0);
  cgGroup.add(cgPuck, cgBeacon);
  cgGroup.visible = false;
  root.add(cgGroup);

  return {
    root,
    wheels,
    tractorGroup,
    cutawayMat,
    nearWall,
    roof,
    leftDoorPivot,
    rightDoorPivot,
    chockGroup,
    palletList,
    straps,
    axleGaugesGroup,
    axleGauges,
    cgGroup,
    cgPuck,
    cgBeacon,
    cgPuckMat,
    hlMat,
    coneMat,
    hlPoint,
    extinguisher,
    onboardChockBox
  };
}

/**
 * Doca 3D completa: plataforma, batentes, cortina, trava de veículo,
 * semáforo com luz real, claviculário com chave animada, rampa 3D articulada,
 * paleteira manual e área de segregação.
 */
export function buildDock3D() {
  const root = new THREE.Group();
  const dockFaceX = 0.25;

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe9eef4, roughness: 0.85 });
  const concreteSideMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.45 });

  // Plataforma de concreto (x: 0.25 .. 9.0, y: 0 .. 1.30, z: -5.5 .. 5.5)
  const platform = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.3, 11.0), [
    concreteSideMat, concreteSideMat, concreteMat, concreteSideMat, concreteSideMat, concreteSideMat
  ]);
  platform.position.set(dockFaceX + 4.4, 0.65, 0);
  platform.receiveShadow = true;
  platform.castShadow = true;
  root.add(platform);

  // Parede de fundo do galpão (translúcida leve para estética limpa)
  const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, 4.0), concreteSideMat);
  wallLeft.position.set(dockFaceX + 0.16, 3.1, -3.5);
  wallLeft.receiveShadow = true;
  wallLeft.castShadow = true;
  root.add(wallLeft);

  const wallRight = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.6, 4.0), concreteSideMat);
  wallRight.position.set(dockFaceX + 0.16, 3.1, 3.5);
  wallRight.receiveShadow = true;
  wallRight.castShadow = true;
  root.add(wallRight);

  const wallHeader = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.75, 3.2), concreteSideMat);
  wallHeader.position.set(dockFaceX + 0.16, 4.52, 0);
  root.add(wallHeader);

  // Cortina de vedação preta ao redor do vão
  const postL = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.15, 0.28), darkMetal);
  postL.position.set(dockFaceX - 0.04, 2.88, -1.45);
  const postR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 3.15, 0.28), darkMetal);
  postR.position.set(dockFaceX - 0.04, 2.88, 1.45);
  const topSeal = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 3.18), darkMetal);
  topSeal.position.set(dockFaceX - 0.04, 4.35, 0);
  root.add(postL, postR, topSeal);

  // Batentes de borracha (bumpers)
  for (const sz of [-1.15, 1.15]) {
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.52, 0.36), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.9 }));
    bumper.position.set(dockFaceX - 0.125, 1.1, sz);
    bumper.castShadow = true;
    root.add(bumper);
  }

  // Trava de veículo (dock restraint) no piso sob a traseira
  const restraintMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.5 });
  const restraintHook = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.65, 0.62), restraintMat);
  restraintHook.position.set(dockFaceX - 0.55, 0.12, 0);
  restraintHook.castShadow = true;
  root.add(restraintHook);

  // === RAMPA NIVELADORA 3D ARTICULADA (PLATAFORMA + LÁBIO) ===
  const rampPivot = new THREE.Group();
  rampPivot.position.set(dockFaceX + 2.15, 1.30, 0);

  const rampMat = new THREE.MeshStandardMaterial({ color: 0x7c8ea3, roughness: 0.5, metalness: 0.4 });
  const rampDeck = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.09, 2.12), rampMat);
  rampDeck.position.set(-1.075, -0.02, 0);
  rampDeck.castShadow = true;
  rampDeck.receiveShadow = true;
  rampPivot.add(rampDeck);

  const lipPivot = new THREE.Group();
  lipPivot.position.set(-2.15, 0.0, 0);
  const lipMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.3 });
  const lipPlate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.07, 2.04), lipMat);
  lipPlate.position.set(-0.24, -0.01, 0);
  lipPlate.castShadow = true;
  lipPivot.add(lipPlate);
  rampPivot.add(lipPivot);
  root.add(rampPivot);

  // === SEMÁFORO DE DOCA COM LUZ REAL ===
  const semHousing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.92, 0.34), darkMetal);
  semHousing.position.set(dockFaceX - 0.06, 3.65, 2.05);
  root.add(semHousing);

  const redLensMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.5 });
  const greenLensMat = new THREE.MeshStandardMaterial({ color: 0x052e16, emissive: 0x22c55e, emissiveIntensity: 0.0 });
  const redLens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), redLensMat);
  redLens.position.set(dockFaceX - 0.22, 3.85, 2.05);
  const greenLens = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), greenLensMat);
  greenLens.position.set(dockFaceX - 0.22, 3.45, 2.05);
  root.add(redLens, greenLens);

  const semLight = new THREE.PointLight(0xef4444, 2.4, 7.5);
  semLight.position.set(dockFaceX - 0.55, 3.7, 2.05);
  root.add(semLight);

  const semHaloMat = new THREE.SpriteMaterial({
    map: makeGlowSpriteTexture('rgba(239,68,68,0.95)', 'rgba(239,68,68,0.28)'),
    transparent: true,
    depthWrite: false
  });
  const semHalo = new THREE.Sprite(semHaloMat);
  semHalo.scale.set(1.5, 1.5, 1);
  semHalo.position.copy(redLens.position);
  root.add(semHalo);

  // === CLAVICULÁRIO NA DOCA ===
  const cabBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.68, 0.54),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  // na face externa da parede direita, à altura de quem está no chão: o motorista guarda a chave ali, à vista
  cabBody.position.set(dockFaceX - 0.11, 1.75, 3.3);
  root.add(cabBody);
  // placa escura atrás da caixa: o claviculário branco se destaca da parede clara de longe
  const cabPlaca = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.92, 0.78),
    new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.6 })
  );
  cabPlaca.position.set(dockFaceX - 0.015, 1.75, 3.3);
  root.add(cabPlaca);

  const cabLedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xdc2626, emissiveIntensity: 0.9 });
  const cabLed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 12), cabLedMat);
  cabLed.position.set(dockFaceX - 0.23, 1.95, 3.3);
  root.add(cabLed);

  // Chave dourada dentro/fora do claviculário
  const keyMesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.09, 0.03, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 })
  );
  keyMesh.position.set(dockFaceX - 0.24, 1.6, 3.3);
  keyMesh.rotation.y = Math.PI / 2;
  root.add(keyMesh);

  // === ÁREA DE SEGREGAÇÃO (Etapa 8) ===
  const segZone = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 2.6),
    new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.88, side: THREE.DoubleSide })
  );
  segZone.rotation.x = -Math.PI / 2;
  segZone.position.set(dockFaceX + 5.2, 1.315, -3.2);
  root.add(segZone);

  const segBorder = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(3.2, 0.02, 2.6)),
    new THREE.LineBasicMaterial({ color: 0xd97706 })
  );
  segBorder.position.set(dockFaceX + 5.2, 1.32, -3.2);
  root.add(segBorder);

  // === PALETEIRA MANUAL NA DOCA ===
  const jack = new THREE.Group();
  const jackMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 });
  const jf1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.16), jackMat);
  jf1.position.set(0, 0.06, -0.2);
  const jf2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.07, 0.16), jackMat);
  jf2.position.set(0, 0.06, 0.2);
  const jPump = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 0.34), darkMetal);
  jPump.position.set(0.62, 0.22, 0);
  const jHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.95, 8), darkMetal);
  jHandle.position.set(0.75, 0.72, 0);
  jHandle.rotation.z = -0.22;
  jack.add(jf1, jf2, jPump, jHandle);
  jack.position.set(dockFaceX + 4.8, 1.3, 3.1);
  root.add(jack);

  return {
    root,
    rampPivot,
    lipPivot,
    rampMat,
    lipMat,
    restraintHook,
    restraintMat,
    redLensMat,
    greenLensMat,
    semLight,
    semHalo,
    semHaloMat,
    redLensPos: redLens.position.clone(),
    greenLensPos: greenLens.position.clone(),
    cabLedMat,
    keyMesh,
    cabBody,
    segZone,
    segBorder
  };
}

/**
 * Empilhadeira elétrica 3D com garfos móveis e giroflex âmbar giratório real
 */
export function buildForklift3D() {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.15 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.45 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.88, 1.12), bodyMat);
  body.position.set(0, 0.64, 0);
  body.castShadow = true;
  root.add(body);

  // Grade de proteção
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 1.04), darkMat);
  roof.position.set(-0.05, 2.02, 0);
  roof.castShadow = true;
  root.add(roof);

  for (const [px, pz] of [[-0.62, -0.48], [-0.62, 0.48], [0.52, -0.48], [0.52, 0.48]]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.05, 8), darkMat);
    p.position.set(px, 1.5, pz);
    root.add(p);
  }

  // Rodas
  for (const [wx, wz, r] of [[-0.6, -0.58, 0.28], [-0.6, 0.58, 0.28], [0.65, -0.56, 0.24], [0.65, 0.56, 0.24]]) {
    const w = makeWheel(r, 0.2);
    w.group.position.set(wx, r, wz);
    root.add(w.group);
  }

  // Mastro vertical
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 0.86), darkMat);
  mast.position.set(-1.02, 1.24, 0);
  mast.castShadow = true;
  root.add(mast);

  // Carro dos garfos (sobe/desce conforme forkHeightCm)
  const carriage = new THREE.Group();
  carriage.position.set(-1.1, 0.12, 0);
  const f1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.14), darkMat);
  f1.position.set(-0.58, 0, -0.28);
  const f2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.14), darkMat);
  f2.position.set(-0.58, 0, 0.28);
  carriage.add(f1, f2);

  const carriedPallet = buildPalletMesh({});
  carriedPallet.position.set(-0.58, 0.04, 0);
  carriage.add(carriedPallet);
  root.add(carriage);

  // Giroflex âmbar rotativo no topo
  const beaconBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 0.18, 12),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.4 })
  );
  beaconBase.position.set(0.35, 2.15, 0);
  root.add(beaconBase);

  const beaconPivot = new THREE.Group();
  beaconPivot.position.set(0.35, 2.18, 0);
  const beaconCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.85, 2.8, 14, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false })
  );
  beaconCone.rotation.z = Math.PI / 2;
  beaconCone.position.x = 1.4;
  beaconPivot.add(beaconCone);

  const beaconLight = new THREE.PointLight(0xf59e0b, 2.0, 7.0);
  beaconPivot.add(beaconLight);
  root.add(beaconPivot);

  return { root, bodyMat, carriage, carriedPallet, beaconPivot, beaconLight };
}

/**
 * Veículo neutro à frente na rodovia (Etapa 2, sem logos)
 */
export function buildLeadVehicle3D() {
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 2.2, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 })
  );
  box.position.set(0, 1.85, 0);
  box.castShadow = true;
  g.add(box);

  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 1.8, 2.1),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.5 })
  );
  cab.position.set(-3.75, 1.65, 0);
  cab.castShadow = true;
  g.add(cab);

  for (const [wx, wz] of [[-3.6, -1.0], [-3.6, 1.0], [1.4, -1.0], [1.4, 1.0]]) {
    const w = makeWheel(0.44, 0.28);
    w.group.position.set(wx, 0.44, wz);
    g.add(w.group);
  }
  // Lanternas traseiras vermelhas
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.0 });
  for (const sz of [-0.85, 0.85]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.2, 0.26), tailMat);
    t.position.set(2.82, 1.1, sz);
    g.add(t);
  }
  return g;
}

/**
 * Ambiente de piso: pátio, rodovia com faixas animadas, recuo de pausa,
 * faixa de pedestres, guias da doca e zona de exclusão hachurada.
 */
export function buildEnvironment3D() {
  const root = new THREE.Group();

  // Piso base claro infinito
  const baseFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ color: 0xe4e9f0, roughness: 0.95 })
  );
  baseFloor.rotation.x = -Math.PI / 2;
  baseFloor.position.y = -0.02;
  baseFloor.receiveShadow = true;
  root.add(baseFloor);

  // Pista / Pátio asfaltado
  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 18),
    new THREE.MeshStandardMaterial({ color: 0xd0d7e2, roughness: 0.9 })
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.position.set(-14, 0.0, 0);
  asphalt.receiveShadow = true;
  root.add(asphalt);

  // Grid sutil técnico
  const grid = new THREE.GridHelper(90, 45, 0xb8c4d4, 0xd8e0eb);
  grid.position.set(-8, 0.005, 0);
  root.add(grid);

  // Faixas tracejadas da rodovia (animadas na Etapa 2)
  const roadGroup = new THREE.Group();
  const dashMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const dashes = [];
  for (let i = -10; i <= 10; i++) {
    const d = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.18), dashMat);
    d.rotation.x = -Math.PI / 2;
    d.position.set(i * 5.2, 0.015, -2.8);
    roadGroup.add(d);
    dashes.push(d);
  }
  // Faixa de distância de seguimento (Etapa 2)
  const brakingZoneMat = new THREE.MeshBasicMaterial({ color: 0x16a34a, transparent: true, opacity: 0.25, side: THREE.DoubleSide });
  const brakingZone = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.6), brakingZoneMat);
  brakingZone.rotation.x = -Math.PI / 2;
  brakingZone.position.set(-22, 0.02, 0);
  roadGroup.add(brakingZone);
  root.add(roadGroup);

  // Recuo de parada / área de descanso (Etapa 3)
  const restBay = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 5.2),
    new THREE.MeshStandardMaterial({ color: 0xdcfce7, roughness: 0.85 })
  );
  restBay.rotation.x = -Math.PI / 2;
  restBay.position.set(-10, 0.015, 5.4);
  root.add(restBay);

  // Faixa de pedestres + portaria (Etapa 4)
  const yardGroup = new THREE.Group();
  const crosswalk = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 12.0),
    new THREE.MeshBasicMaterial({ map: makeCrosswalkTexture(), transparent: true })
  );
  crosswalk.rotation.x = -Math.PI / 2;
  crosswalk.position.set(-21.5, 0.02, 0);
  yardGroup.add(crosswalk);

  const guardhouse = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.8, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 })
  );
  guardhouse.position.set(-21.5, 1.4, -7.2);
  guardhouse.castShadow = true;
  yardGroup.add(guardhouse);
  root.add(yardGroup);

  // Guias amarelas de alinhamento da doca (Etapas 5–12)
  const guidesGroup = new THREE.Group();
  const guideMat = new THREE.MeshBasicMaterial({ color: 0xeab308 });
  for (const gz of [-1.45, 1.45]) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(20, 0.16), guideMat);
    g.rotation.x = -Math.PI / 2;
    g.position.set(-10, 0.016, gz);
    guidesGroup.add(g);
  }
  root.add(guidesGroup);

  // Zona de exclusão hachurada 3D (piso do pátio / doca)
  const exclusionMat = new THREE.MeshBasicMaterial({
    map: makeHatchTexture(),
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide
  });
  const exclusionZone = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 4.4), exclusionMat);
  exclusionZone.rotation.x = -Math.PI / 2;
  exclusionZone.position.set(-1.8, 0.025, 0);
  root.add(exclusionZone);

  return {
    root,
    roadGroup,
    dashes,
    brakingZone,
    brakingZoneMat,
    restBay,
    yardGroup,
    guidesGroup,
    exclusionZone,
    exclusionMat
  };
}
