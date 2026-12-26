import * as THREE from 'three';
import { groundHeightAt } from '../data/worldConfig';

export interface SanctuaryRig {
  disposables: Array<{ dispose: () => void }>;
  waterMesh: THREE.Mesh;
  skyMaterial: THREE.ShaderMaterial;
  moonMesh: THREE.Mesh;
  moonHaloMat: THREE.SpriteMaterial;
  moonMistGroup: THREE.Group;
  hearthFlame: THREE.Group;
  hearthLight: THREE.PointLight;
  archGroup: THREE.Group;
  archTriquetra: THREE.Group;
  archShards: THREE.Mesh[];
  archLight: THREE.PointLight;
  grassInstanced: THREE.InstancedMesh;
  grassData: Array<{ x: number; y: number; z: number; scale: number; phase: number; rotY: number }>;
  steppingStones: Array<{ x: number; z: number; r: number }>;
  petalsGroup: THREE.Group;
  colliders: Array<{ x: number; z: number; r: number }>;
}

function createNoiseCanvasTexture(
  baseHex: string,
  accentHex: string,
  speckHex: string,
  size = 512,
  repeat = 6
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 10 + Math.random() * 44;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, accentHex);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = speckHex;
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const s = 1 + Math.random() * 2.4;
    ctx.globalAlpha = 0.08 + Math.random() * 0.14;
    ctx.fillRect(x, y, s, s);
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPurpleMoonTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const base = ctx.createRadialGradient(size * 0.42, size * 0.4, 20, size * 0.5, size * 0.5, size * 0.52);
  base.addColorStop(0, '#FDF4FF');
  base.addColorStop(0.55, '#E9D5FF');
  base.addColorStop(0.88, '#C084FC');
  base.addColorStop(1, '#7E22CE');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Subtle lunar maria / craters tinted in deep violet-lavender
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 48;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(107, 33, 168, ${(0.08 + Math.random() * 0.16).toFixed(3)})`);
    g.addColorStop(0.75, `rgba(139, 92, 246, ${(0.04 + Math.random() * 0.08).toFixed(3)})`);
    g.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.28, 'rgba(233,213,255,0.68)');
  grad.addColorStop(0.62, 'rgba(168,85,247,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(5,4,10,0.62)');
  grad.addColorStop(0.55, 'rgba(5,4,10,0.28)');
  grad.addColorStop(1, 'rgba(5,4,10,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

export function buildSanctuary(scene: THREE.Scene, maxAnisotropy: number): SanctuaryRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const colliders: Array<{ x: number; z: number; r: number }> = [];
  const steppingStones: Array<{ x: number; z: number; r: number }> = [];

  // 1. Purple-Moon Sky Dome Shader
  const skyGeo = new THREE.SphereGeometry(94, 32, 20);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x0e081f) },
      horizonColor: { value: new THREE.Color(0x3b1f61) },
      glowColor: { value: new THREE.Color(0xc084fc) },
      sunDir: { value: new THREE.Vector3(-0.08, 0.34, -0.94).normalize() },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 glowColor;
      uniform vec3 sunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, 0.0, 1.0);
        vec3 col = mix(horizonColor, topColor, pow(h, 0.56));
        float moonAmt = max(dot(vWorldDir, sunDir), 0.0);
        col += glowColor * pow(moonAmt, 5.5) * 0.42;
        col += vec3(0.95, 0.85, 1.0) * pow(moonAmt, 38.0) * 0.38;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMaterial);
  scene.add(skyMesh);
  disposables.push(skyGeo, skyMaterial);

  // Giant luminous Purple Moon framing the sanctuary directly behind the Triquetra Arch
  const moonTex = createPurpleMoonTexture();
  const moonGeo = new THREE.SphereGeometry(6.8, 36, 28);
  const moonMat = new THREE.MeshBasicMaterial({
    map: moonTex,
    color: 0xe9d5ff,
    fog: false,
  });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  moonMesh.position.set(-4.5, 19.5, -56);
  scene.add(moonMesh);

  const glowTex = createSoftGlowTexture();
  const moonHaloMat = new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xa855f7,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const moonHalo = new THREE.Sprite(moonHaloMat);
  moonHalo.position.copy(moonMesh.position);
  moonHalo.scale.set(34, 34, 1);
  scene.add(moonHalo);

  // Subtle moonlight shaft sloping down onto Azazel & the Moonwell Pool
  const beamGeo = new THREE.ConeGeometry(9.5, 28, 28, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xd8b4fe,
    transparent: true,
    opacity: 0.045,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.set(-1.5, 11.5, -14);
  beamMesh.rotation.x = 0.56;
  beamMesh.rotation.z = -0.08;
  scene.add(beamMesh);

  disposables.push(moonTex, moonGeo, moonMat, glowTex, moonHaloMat, beamGeo, beamMat);

  // Starfield shimmering high across the purple sky dome
  const starCount = 340;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = 0.06 + Math.random() * (Math.PI * 0.44);
    const r = 84;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * r;
    starPos[i * 3 + 1] = Math.sin(phi) * r + 3;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xf3e8ff,
    size: 0.48,
    transparent: true,
    opacity: 0.8,
    depthWrite: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  scene.add(stars);
  disposables.push(starGeo, starMat);

  // 2. Continuous Organic Terrain out to horizon
  const groundTex = createNoiseCanvasTexture('#221830', 'rgba(72,44,104,0.24)', '#624c7f', 512, 10);
  groundTex.anisotropy = maxAnisotropy;
  const terrainGeo = new THREE.PlaneGeometry(130, 130, 88, 88);
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    posAttr.setY(i, groundHeightAt(vx, vz));
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({
    map: groundTex,
    roughness: 0.9,
    metalness: 0.06,
  });
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  scene.add(terrain);
  disposables.push(groundTex, terrainGeo, terrainMat);

  // Drifting translucent purple moon-mist rings hovering low over the ground
  const moonMistGroup = new THREE.Group();
  const mistGeo = new THREE.RingGeometry(4.2, 10.5, 42);
  mistGeo.rotateX(-Math.PI / 2);
  const mistMat = new THREE.MeshBasicMaterial({
    color: 0xa855f7,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(mistGeo, mistMat);
    ring.position.set((i - 1) * 2.5, 0.22 + i * 0.14, (i - 1) * -1.8);
    ring.scale.setScalar(0.85 + i * 0.35);
    moonMistGroup.add(ring);
  }
  scene.add(moonMistGroup);
  disposables.push(mistGeo, mistMat);

  // Shared carved stone & iron PBR materials
  const stoneTex = createNoiseCanvasTexture('#382f4a', 'rgba(98,74,132,0.22)', '#7a6c94', 256, 2);
  stoneTex.anisotropy = maxAnisotropy;
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex,
    roughness: 0.85,
    metalness: 0.08,
  });
  const darkBasaltMat = new THREE.MeshStandardMaterial({
    color: 0x221c2e,
    roughness: 0.54,
    metalness: 0.18,
  });
  const forgedIronMat = new THREE.MeshStandardMaterial({
    color: 0x292533,
    roughness: 0.34,
    metalness: 0.84,
  });
  const crystalMat = new THREE.MeshPhysicalMaterial({
    color: 0xc084fc,
    emissive: 0x7e22ce,
    emissiveIntensity: 0.72,
    roughness: 0.14,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
  });
  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x261c2c,
    roughness: 0.93,
    metalness: 0.02,
  });
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x271d3f,
    roughness: 0.88,
    metalness: 0.02,
  });
  const blossomMat = new THREE.MeshStandardMaterial({
    color: 0xc49ae4,
    emissive: 0x581c87,
    emissiveIntensity: 0.34,
    roughness: 0.72,
    metalness: 0.02,
  });
  disposables.push(
    stoneTex,
    stoneMat,
    darkBasaltMat,
    forgedIronMat,
    crystalMat,
    barkMat,
    canopyMat,
    blossomMat
  );

  // 3. Landmark A: Moonwell Mirror Pool (Center, x=0, z=0)
  const poolGroup = new THREE.Group();
  const waterGeo = new THREE.CircleGeometry(3.25, 48);
  waterGeo.rotateX(-Math.PI / 2);
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e1836,
    emissive: 0x2e1065,
    emissiveIntensity: 0.25,
    roughness: 0.06,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.86,
  });
  const waterMesh = new THREE.Mesh(waterGeo, waterMat);
  waterMesh.position.y = 0.015;
  waterMesh.receiveShadow = true;
  poolGroup.add(waterMesh);

  const curbCount = 20;
  const curbGeo = new THREE.BoxGeometry(0.95, 0.16, 0.42);
  for (let i = 0; i < curbCount; i++) {
    const a = (i / curbCount) * Math.PI * 2;
    const stone = new THREE.Mesh(curbGeo, i % 2 === 0 ? stoneMat : darkBasaltMat);
    stone.position.set(Math.cos(a) * 3.35, 0.02, Math.sin(a) * 3.35);
    stone.rotation.y = -a + Math.PI / 2;
    stone.scale.set(0.92 + (i % 3) * 0.06, 0.85 + (i % 2) * 0.22, 1);
    stone.castShadow = true;
    stone.receiveShadow = true;
    poolGroup.add(stone);
  }

  const stepGeo = new THREE.CylinderGeometry(0.5, 0.56, 0.12, 9);
  const makePath = (endX: number, endZ: number, steps: number, startR = 3.85) => {
    const len = Math.hypot(endX, endZ);
    const dirX = endX / len;
    const dirZ = endZ / len;
    for (let i = 0; i < steps; i++) {
      const d = startR + ((len - startR - 1.9) * i) / Math.max(1, steps - 1);
      const sx = dirX * d + Math.sin(i * 1.9) * 0.18;
      const sz = dirZ * d + Math.cos(i * 2.1) * 0.18;
      const sy = groundHeightAt(sx, sz);
      const pad = new THREE.Mesh(stepGeo, i % 2 === 0 ? stoneMat : darkBasaltMat);
      const rScale = 0.82 + Math.random() * 0.34;
      pad.scale.set(rScale, 1, rScale * (0.85 + Math.random() * 0.25));
      pad.rotation.y = Math.random() * Math.PI * 2;
      pad.position.set(sx, sy + 0.025, sz);
      pad.receiveShadow = true;
      poolGroup.add(pad);
      steppingStones.push({ x: sx, z: sz, r: 0.56 * rScale });
    }
  };
  makePath(0, -9.5, 5);
  makePath(7.4, 4.8, 5);
  makePath(-8.6, -1.4, 5);
  scene.add(poolGroup);
  disposables.push(waterGeo, waterMat, curbGeo, stepGeo);

  const padGeo = new THREE.CircleGeometry(0.24, 14);
  padGeo.rotateX(-Math.PI / 2);
  const lotusMat = new THREE.MeshStandardMaterial({ color: 0x36344a, roughness: 0.78 });
  [
    [-1.4, 1.1],
    [1.65, -0.9],
    [-1.0, -1.8],
    [1.3, 1.6],
  ].forEach(([lx, lz]) => {
    const pad = new THREE.Mesh(padGeo, lotusMat);
    pad.position.set(lx, 0.035, lz);
    poolGroup.add(pad);
  });
  disposables.push(padGeo, lotusMat);

  // 4. Landmark B: Ember Brazier Hearth
  const hx = 7.4;
  const hz = 4.8;
  const hy = groundHeightAt(hx, hz);
  const hearthGroup = new THREE.Group();
  hearthGroup.position.set(hx, hy, hz);

  const plinthGeo = new THREE.CylinderGeometry(0.95, 1.15, 0.24, 8);
  const plinth = new THREE.Mesh(plinthGeo, stoneMat);
  plinth.position.y = 0.12;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  hearthGroup.add(plinth);

  const pedGeo = new THREE.CylinderGeometry(0.42, 0.58, 0.78, 8);
  const ped = new THREE.Mesh(pedGeo, darkBasaltMat);
  ped.position.y = 0.62;
  ped.castShadow = true;
  hearthGroup.add(ped);

  const bowlGeo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.44, 0.05),
      new THREE.Vector2(0.76, 0.26),
      new THREE.Vector2(0.84, 0.44),
      new THREE.Vector2(0.74, 0.46),
      new THREE.Vector2(0.42, 0.18),
      new THREE.Vector2(0.0, 0.16),
    ],
    18
  );
  const bowl = new THREE.Mesh(bowlGeo, forgedIronMat);
  bowl.position.y = 0.98;
  bowl.castShadow = true;
  hearthGroup.add(bowl);

  const emberGeo = new THREE.DodecahedronGeometry(0.46, 1);
  const emberMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 1.6,
    roughness: 0.75,
  });
  const emberCore = new THREE.Mesh(emberGeo, emberMat);
  emberCore.scale.set(1.15, 0.42, 1.15);
  emberCore.position.y = 1.18;
  hearthGroup.add(emberCore);

  const ribGeo = new THREE.BoxGeometry(0.06, 0.48, 0.06);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, forgedIronMat);
    rib.position.set(Math.cos(a) * 0.72, 1.56, Math.sin(a) * 0.72);
    rib.rotation.z = Math.cos(a) * 0.2;
    rib.rotation.x = -Math.sin(a) * 0.2;
    hearthGroup.add(rib);
  }
  const ringGeo = new THREE.TorusGeometry(0.68, 0.04, 8, 24);
  ringGeo.rotateX(Math.PI / 2);
  const ironRing = new THREE.Mesh(ringGeo, forgedIronMat);
  ironRing.position.y = 1.78;
  hearthGroup.add(ironRing);

  const hearthFlame = new THREE.Group();
  hearthFlame.position.y = 1.24;
  const flameOuterGeo = new THREE.ConeGeometry(0.36, 0.88, 7);
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.85,
  });
  const flameOuter = new THREE.Mesh(flameOuterGeo, flameOuterMat);
  flameOuter.position.y = 0.4;
  hearthFlame.add(flameOuter);

  const flameInnerGeo = new THREE.ConeGeometry(0.2, 0.62, 6);
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
  });
  const flameInner = new THREE.Mesh(flameInnerGeo, flameInnerMat);
  flameInner.position.y = 0.28;
  hearthFlame.add(flameInner);
  hearthGroup.add(hearthFlame);

  const hearthLight = new THREE.PointLight(0xff9a3c, 16, 15, 1.8);
  hearthLight.position.set(0, 2.1, 0);
  hearthGroup.add(hearthLight);

  scene.add(hearthGroup);
  colliders.push({ x: hx, z: hz, r: 1.25 });
  disposables.push(
    plinthGeo,
    pedGeo,
    bowlGeo,
    emberGeo,
    emberMat,
    ribGeo,
    ringGeo,
    flameOuterGeo,
    flameOuterMat,
    flameInnerGeo,
    flameInnerMat
  );

  // 5. Landmark C: Triquetra Resonance Arch
  const ax = 0;
  const az = -9.5;
  const ay = groundHeightAt(ax, az);
  const archGroup = new THREE.Group();
  archGroup.position.set(ax, ay, az);

  const daisGeo = new THREE.CylinderGeometry(2.6, 2.95, 0.28, 12);
  const dais = new THREE.Mesh(daisGeo, stoneMat);
  dais.position.y = 0.14;
  dais.receiveShadow = true;
  dais.castShadow = true;
  archGroup.add(dais);

  const pillarGeo = new THREE.BoxGeometry(0.58, 3.6, 0.62);
  const capGeo = new THREE.BoxGeometry(0.78, 0.28, 0.8);
  [-1.65, 1.65].forEach((px) => {
    const pillar = new THREE.Mesh(pillarGeo, darkBasaltMat);
    pillar.position.set(px, 2.0, 0);
    pillar.castShadow = true;
    pillar.receiveShadow = true;
    archGroup.add(pillar);

    const cap = new THREE.Mesh(capGeo, stoneMat);
    cap.position.set(px, 3.82, 0);
    cap.castShadow = true;
    archGroup.add(cap);
  });

  const archCurve = new THREE.TorusGeometry(1.65, 0.3, 10, 32, Math.PI);
  const archTop = new THREE.Mesh(archCurve, stoneMat);
  archTop.position.set(0, 3.82, 0);
  archTop.castShadow = true;
  archGroup.add(archTop);

  const archTriquetra = new THREE.Group();
  archTriquetra.position.set(0, 2.75, 0);
  const triLoopGeo = new THREE.TorusGeometry(0.46, 0.045, 10, 28);
  const triRingGeo = new THREE.TorusGeometry(0.72, 0.032, 10, 36);
  const triRing = new THREE.Mesh(triRingGeo, crystalMat);
  archTriquetra.add(triRing);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    const loop = new THREE.Mesh(triLoopGeo, crystalMat);
    loop.position.set(Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0);
    archTriquetra.add(loop);
  }
  archGroup.add(archTriquetra);

  const shardGeo = new THREE.OctahedronGeometry(0.18, 0);
  const archShards: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const shard = new THREE.Mesh(shardGeo, crystalMat);
    shard.scale.set(0.75, 1.85, 0.75);
    archGroup.add(shard);
    archShards.push(shard);
  }

  const archLight = new THREE.PointLight(0xa855f7, 16, 16, 1.65);
  archLight.position.set(0, 2.8, 0.9);
  archGroup.add(archLight);

  scene.add(archGroup);
  colliders.push({ x: ax - 1.65, z: az, r: 0.65 });
  colliders.push({ x: ax + 1.65, z: az, r: 0.65 });
  disposables.push(daisGeo, pillarGeo, capGeo, archCurve, triLoopGeo, triRingGeo, shardGeo);

  // 6. Landmark D: Night-Bloom Grove
  const makeWillowTree = (tx: number, tz: number, scale: number, rotY: number) => {
    const ty = groundHeightAt(tx, tz);
    const tree = new THREE.Group();
    tree.position.set(tx, ty, tz);
    tree.rotation.y = rotY;
    tree.scale.setScalar(scale);

    const trunkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.18, 1.3, 0.08),
      new THREE.Vector3(-0.08, 2.7, 0.22),
      new THREE.Vector3(0.12, 3.9, 0.08),
    ]);
    const trunkGeo = new THREE.TubeGeometry(trunkCurve, 12, 0.28, 7, false);
    const trunk = new THREE.Mesh(trunkGeo, barkMat);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    tree.add(trunk);

    const crownGeo = new THREE.IcosahedronGeometry(1.45, 1);
    const crownOffsets: Array<[number, number, number, number, number]> = [
      [0, 4.1, 0.1, 1.25, 0.72],
      [-1.05, 3.5, 0.35, 0.92, 0.68],
      [1.05, 3.6, -0.25, 0.88, 0.65],
      [0.2, 4.85, -0.1, 0.82, 0.6],
    ];
    crownOffsets.forEach(([ox, oy, oz, sx, sy], idx) => {
      const m = new THREE.Mesh(crownGeo, idx % 2 === 0 ? canopyMat : blossomMat);
      m.position.set(ox, oy, oz);
      m.scale.set(sx, sy, sx * 0.9);
      m.castShadow = true;
      tree.add(m);
    });

    scene.add(tree);
    colliders.push({ x: tx, z: tz, r: 0.55 * scale });
    disposables.push(trunkGeo, crownGeo);
  };

  makeWillowTree(-10.2, -2.8, 1.15, 0.4);
  makeWillowTree(-8.4, -4.4, 0.92, 1.8);
  makeWillowTree(-11.0, 1.1, 1.0, 2.7);
  makeWillowTree(10.8, -5.2, 1.22, -0.6);
  makeWillowTree(11.4, 8.2, 1.05, 1.1);
  makeWillowTree(-5.2, 10.6, 0.96, 2.2);

  const petalsGroup = new THREE.Group();
  const petalGeo = new THREE.PlaneGeometry(0.14, 0.08);
  const petalMat = new THREE.MeshBasicMaterial({
    color: 0xe9d5ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.78,
  });
  for (let i = 0; i < 32; i++) {
    const p = new THREE.Mesh(petalGeo, petalMat);
    p.position.set(
      -8.6 + (Math.random() - 0.5) * 8.5,
      0.8 + Math.random() * 4.5,
      -1.4 + (Math.random() - 0.5) * 8.5
    );
    p.userData = {
      speed: 0.35 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      baseX: p.position.x,
      baseZ: p.position.z,
    };
    petalsGroup.add(p);
  }
  scene.add(petalsGroup);
  disposables.push(petalGeo, petalMat);

  // 7. Instanced Swaying Grass Tufts
  const grassCount = 240;
  const grassGeo = new THREE.ConeGeometry(0.08, 0.52, 4);
  grassGeo.translate(0, 0.26, 0);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f58,
    roughness: 0.9,
    metalness: 0.0,
  });
  const grassInstanced = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
  const grassData: Array<{
    x: number;
    y: number;
    z: number;
    scale: number;
    phase: number;
    rotY: number;
  }> = [];
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  let placed = 0;
  let attempts = 0;
  while (placed < grassCount && attempts < 900) {
    attempts++;
    const a = Math.random() * Math.PI * 2;
    const r = 4.1 + Math.random() * 14.5;
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    if (Math.hypot(gx - hx, gz - hz) < 2.2) continue;
    if (Math.hypot(gx - ax, gz - az) < 2.9) continue;

    const gy = groundHeightAt(gx, gz);
    const scale = 0.72 + Math.random() * 0.85;
    const rotY = Math.random() * Math.PI * 2;
    grassData.push({ x: gx, y: gy, z: gz, scale, phase: Math.random() * Math.PI * 2, rotY });

    dummy.position.set(gx, gy - 0.02, gz);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    grassInstanced.setMatrixAt(placed, dummy.matrix);
    tint.setHSL(0.75 + (Math.random() - 0.5) * 0.08, 0.24, 0.25 + Math.random() * 0.14);
    grassInstanced.setColorAt(placed, tint);
    placed++;
  }
  grassInstanced.count = placed;
  grassInstanced.instanceMatrix.needsUpdate = true;
  if (grassInstanced.instanceColor) grassInstanced.instanceColor.needsUpdate = true;
  grassInstanced.computeBoundingSphere();
  scene.add(grassInstanced);
  disposables.push(grassGeo, grassMat);

  // 8. Perimeter Boulders & Distant Pines
  const rockGeo = new THREE.DodecahedronGeometry(1.0, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x2c223c,
    roughness: 0.9,
    metalness: 0.06,
  });
  const rockCount = 42;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  for (let i = 0; i < rockCount; i++) {
    const a = (i / rockCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
    const r = 18.5 + Math.random() * 14;
    const rx = Math.cos(a) * r;
    const rz = Math.sin(a) * r;
    const ry = groundHeightAt(rx, rz);
    const sx = 0.8 + Math.random() * 2.1;
    const sy = 0.55 + Math.random() * 1.4;
    const sz = 0.8 + Math.random() * 2.1;
    dummy.position.set(rx, ry + sy * 0.28, rz);
    dummy.rotation.set(Math.random() * 0.4, Math.random() * Math.PI, Math.random() * 0.4);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    rocks.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.74, 0.12, 0.2 + Math.random() * 0.1);
    rocks.setColorAt(i, tint);
  }
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.computeBoundingSphere();
  scene.add(rocks);
  disposables.push(rockGeo, rockMat);

  const pineGeo = new THREE.ConeGeometry(1.9, 6.8, 7);
  pineGeo.translate(0, 3.4, 0);
  const pineMat = new THREE.MeshStandardMaterial({
    color: 0x171128,
    roughness: 0.92,
    metalness: 0.0,
  });
  const pineCount = 34;
  const pines = new THREE.InstancedMesh(pineGeo, pineMat, pineCount);
  for (let i = 0; i < pineCount; i++) {
    const a = (i / pineCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
    const r = 23 + Math.random() * 18;
    const px = Math.cos(a) * r;
    const pz = Math.sin(a) * r;
    const py = groundHeightAt(px, pz);
    const s = 0.85 + Math.random() * 0.78;
    dummy.position.set(px, py - 0.25, pz);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(s * 0.92, s * 1.15, s * 0.92);
    dummy.updateMatrix();
    pines.setMatrixAt(i, dummy.matrix);
  }
  pines.instanceMatrix.needsUpdate = true;
  pines.computeBoundingSphere();
  scene.add(pines);
  disposables.push(pineGeo, pineMat);

  return {
    disposables,
    waterMesh,
    skyMaterial,
    moonMesh,
    moonHaloMat,
    moonMistGroup,
    hearthFlame,
    hearthLight,
    archGroup,
    archTriquetra,
    archShards,
    archLight,
    grassInstanced,
    grassData,
    steppingStones,
    petalsGroup,
    colliders,
  };
}
