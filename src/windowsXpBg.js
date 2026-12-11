import * as THREE from 'three';

const DESTROY_SKY_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DESTROY_SKY_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uDestroy;
  uniform float uHell;
  uniform float uTime;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  // Distance to jagged Voronoi shatter crack edges
  float crackPattern(vec2 uv) {
    vec2 g = floor(uv);
    vec2 f = fract(uv);
    float d1 = 8.0;
    float d2 = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y));
        vec2 p = o + 0.15 + 0.7 * vec2(hash21(g + o), hash21(g + o + 19.3)) - f;
        float d = dot(p, p);
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) {
          d2 = d;
        }
      }
    }
    return sqrt(d2) - sqrt(d1);
  }

  void main() {
    if (uDestroy <= 0.001 && uHell <= 0.001) {
      gl_FragColor = texture2D(uMap, vUv);
      return;
    }

    // UV shatter offset per Voronoi cell as world breaks apart
    vec2 cellUv = vUv * vec2(14.0, 8.0);
    float edgeDist = crackPattern(cellUv);
    float crackMask = 1.0 - smoothstep(0.0, 0.07 + uDestroy * 0.18, edgeDist);

    vec2 shardId = floor(cellUv);
    vec2 jitter = (vec2(hash21(shardId), hash21(shardId + 31.7)) - 0.5) * uDestroy * 0.18;
    vec3 base = texture2D(uMap, fract(vUv + jitter)).rgb;

    // Level 1 explosion look (when uHell == 0)
    vec3 charred = mix(base, base * vec3(0.28, 0.08, 0.08), clamp(uDestroy * 1.1, 0.0, 1.0));
    float n1 = noise(vUv * vec2(18.0, 12.0) - vec2(0.0, uTime * 3.8));
    float n2 = noise(vUv * vec2(34.0, 22.0) - vec2(uTime * 1.4, uTime * 6.5));
    float burst = clamp((n1 * 0.65 + n2 * 0.35) + uDestroy * 0.75 - vUv.y * 0.4, 0.0, 1.0);
    vec3 blastCol = mix(vec3(0.7, 0.06, 0.04), vec3(1.0, 0.38, 0.08), smoothstep(0.25, 0.75, burst));
    vec3 col = mix(charred, blastCol, smoothstep(0.28, 0.85, burst) * uDestroy);
    col += vec3(1.0, 0.45, 0.18) * crackMask * (0.8 + 1.1 * uDestroy);

    // Level 2 TRUE HELLSCAPE (deep obsidian void, bruised crimson clouds, blood-red horizon, lightning veins)
    if (uHell > 0.001) {
      float cloudA = noise(vUv * vec2(10.0, 7.0) + vec2(uTime * 0.16, -uTime * 0.12));
      float cloudB = noise(vUv * vec2(22.0, 15.0) - vec2(uTime * 0.28, uTime * 0.18));
      float storm = clamp(cloudA * 0.62 + cloudB * 0.38, 0.0, 1.0);

      float horizonBand = 1.0 - smoothstep(0.22, 0.72, vUv.y);
      vec3 voidSky = vec3(0.025, 0.003, 0.008);
      vec3 crimsonCloud = vec3(0.36, 0.015, 0.035);
      vec3 hellGlow = vec3(0.82, 0.04, 0.07);

      vec3 hellSky = mix(voidSky, crimsonCloud, smoothstep(0.32, 0.78, storm));
      hellSky = mix(hellSky, hellGlow, horizonBand * (0.45 + storm * 0.45));

      // Jagged crimson hell-lightning veins tearing through the sky
      float boltDist = crackPattern(vUv * vec2(9.0, 6.0) + vec2(floor(uTime * 2.5) * 0.13, 0.0));
      float boltMask = 1.0 - smoothstep(0.0, 0.045, boltDist);
      float flashPulse = 0.55 + 0.45 * sin(uTime * 19.0 + shardId.x * 3.1);
      hellSky += vec3(1.0, 0.14, 0.22) * crackMask * 1.45;
      hellSky += vec3(1.0, 0.78, 0.82) * boltMask * flashPulse * 1.35;

      col = mix(col, hellSky, clamp(uHell, 0.0, 1.0));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const DESTROY_FLOOR_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uDestroy;
  uniform float uHell;
  uniform float uTime;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float crackPattern(vec2 uv) {
    vec2 g = floor(uv);
    vec2 f = fract(uv);
    float d1 = 8.0;
    float d2 = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 o = vec2(float(x), float(y));
        vec2 p = o + 0.15 + 0.7 * vec2(hash21(g + o), hash21(g + o + 19.3)) - f;
        float d = dot(p, p);
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else if (d < d2) {
          d2 = d;
        }
      }
    }
    return sqrt(d2) - sqrt(d1);
  }

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (uDestroy <= 0.001 && uHell <= 0.001) {
      gl_FragColor = tex;
      return;
    }

    vec2 grid = vUv * 18.0;
    vec2 f = abs(fract(grid) - 0.5);
    float fissure = smoothstep(0.42 - uDestroy * 0.16, 0.49, max(f.x, f.y));
    float pulse = 0.75 + 0.25 * sin(uTime * 18.0 + hash21(floor(grid)) * 20.0);

    vec3 scorched = mix(tex.rgb, vec3(0.05, 0.01, 0.012), clamp(uDestroy * 1.2, 0.0, 1.0));
    vec3 lava = vec3(0.95, 0.22, 0.05) * pulse * (1.1 + uDestroy * 1.1);
    vec3 col = mix(scorched, lava, fissure * clamp(uDestroy * 1.2, 0.0, 1.0));

    // Level 2 HELL: Obsidian fractured basalt with pulsing blood-crimson magma veins
    if (uHell > 0.001) {
      float magmaDist = crackPattern(vUv * 14.0);
      float magmaVein = 1.0 - smoothstep(0.01, 0.085 + uHell * 0.04, magmaDist);
      float innerCore = 1.0 - smoothstep(0.0, 0.025, magmaDist);
      float hellPulse = 0.7 + 0.3 * sin(uTime * 6.5 + magmaDist * 14.0);
      vec3 obsidian = vec3(0.028, 0.006, 0.01);
      vec3 crimsonMagma = vec3(0.88, 0.03, 0.09) * hellPulse * 1.65;
      vec3 hotCore = vec3(1.0, 0.52, 0.56) * innerCore * 1.4;
      vec3 hellGround = mix(obsidian, crimsonMagma, magmaVein) + hotCore;
      col = mix(col, hellGround, clamp(uHell, 0.0, 1.0));
    }

    gl_FragColor = vec4(col, tex.a);
  }
`;

function createBlissMeadowFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0.0, 'rgba(92, 166, 28, 0.96)');
  grad.addColorStop(0.55, 'rgba(66, 132, 18, 0.85)');
  grad.addColorStop(1.0, 'rgba(54, 114, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(166, 232, 74, 0.22)' : 'rgba(30, 74, 8, 0.22)';
    ctx.fillRect(x, y, 2, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function createRainbowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 64, 0, 0);
  grad.addColorStop(0.0, 'rgba(139, 92, 246, 0.0)');
  grad.addColorStop(0.14, 'rgba(139, 92, 246, 0.75)');
  grad.addColorStop(0.28, 'rgba(59, 130, 246, 0.82)');
  grad.addColorStop(0.42, 'rgba(34, 211, 238, 0.84)');
  grad.addColorStop(0.56, 'rgba(74, 222, 128, 0.84)');
  grad.addColorStop(0.7, 'rgba(250, 204, 21, 0.86)');
  grad.addColorStop(0.84, 'rgba(251, 146, 60, 0.84)');
  grad.addColorStop(0.94, 'rgba(239, 68, 68, 0.78)');
  grad.addColorStop(1.0, 'rgba(239, 68, 68, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function createXpErrorDialogTexture() {
  const W = 512;
  const H = 260;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#ece9d8';
  ctx.fillRect(0, 0, W, H);

  const titleGrad = ctx.createLinearGradient(0, 0, 0, 48);
  titleGrad.addColorStop(0, '#0959d6');
  titleGrad.addColorStop(0.5, '#196ff3');
  titleGrad.addColorStop(1, '#044ec7');
  ctx.fillStyle = titleGrad;
  ctx.fillRect(4, 4, W - 8, 44);

  ctx.strokeStyle = '#003c9d';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Tahoma, sans-serif';
  ctx.fillText('ERROR', 18, 34);

  ctx.fillStyle = '#e04228';
  ctx.fillRect(W - 44, 11, 30, 30);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(W - 44, 11, 30, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('×', W - 29, 34);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(62, 112, 28, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(49, 99);
  ctx.lineTo(75, 125);
  ctx.moveTo(75, 99);
  ctx.lineTo(49, 125);
  ctx.stroke();

  ctx.fillStyle = '#111827';
  ctx.font = 'bold 20px Tahoma, sans-serif';
  ctx.fillText('Windows XP ha encontrado un Troll.', 108, 108);
  ctx.font = '17px Tahoma, sans-serif';
  ctx.fillText('snob.exe dejó de responder.', 108, 136);

  const buttons = [
    { label: 'OK', x: 76, w: 100 },
    { label: 'RETRY', x: 196, w: 112 },
    { label: 'RESTART PC', x: 328, w: 132 },
  ];
  buttons.forEach((btn) => {
    ctx.fillStyle = '#f7f5ef';
    ctx.fillRect(btn.x, 184, btn.w, 42);
    ctx.strokeStyle = '#003c74';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(btn.x, 184, btn.w, 42);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 16px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(btn.label, btn.x + btn.w * 0.5, 211);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Builds the 360° Windows XP Bliss skybox, meadow floor, cascading ERROR trail,
 * sky Rainbow, and full shatter + burning apocalypse debris for world explosions.
 */
export function buildWindowsXpBackground(scene, disposables, blissTex) {
  const group = new THREE.Group();
  const timeUniform = { value: 0 };
  const destroyUniform = { value: 0 };
  const hellUniform = { value: 0 };

  // 1. Real 360° Windows XP Bliss Sky Dome (with procedural shatter + fire shader)
  const skyGeo = new THREE.SphereGeometry(175, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: blissTex },
      uDestroy: destroyUniform,
      uHell: hellUniform,
      uTime: timeUniform,
    },
    vertexShader: DESTROY_SKY_VERTEX,
    fragmentShader: DESTROY_SKY_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.rotation.y = Math.PI * 0.42;
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  const normalFogColor = new THREE.Color(0x8ec8f5);
  const fireFogColor = new THREE.Color(0x7c1408);
  const hellFogColor = new THREE.Color(0x160104);
  const fog = new THREE.FogExp2(0x8ec8f5, 0.0046);
  scene.fog = fog;

  // 2. Lush sunlit green Bliss meadow floor (cracks & crimson magma fissures in Hell)
  const floorTex = createBlissMeadowFloorTexture();
  const floorGeo = new THREE.PlaneGeometry(165, 165);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: floorTex },
      uDestroy: destroyUniform,
      uHell: hellUniform,
      uTime: timeUniform,
    },
    vertexShader: DESTROY_SKY_VERTEX,
    fragmentShader: DESTROY_FLOOR_FRAGMENT,
    transparent: true,
    depthWrite: false,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -10.2, -5);
  group.add(floorMesh);
  disposables.push(floorTex, floorGeo, floorMat);

  // 3. Sky Rainbow Arch
  const rainbowGeo = new THREE.RingGeometry(62, 76, 48, 1, 0, Math.PI);
  const posAttr = rainbowGeo.attributes.position;
  const uvAttr = rainbowGeo.attributes.uv;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const r = Math.hypot(x, y);
    const v = THREE.MathUtils.clamp((r - 62) / 14, 0, 1);
    const u = Math.atan2(y, x) / Math.PI;
    uvAttr.setXY(i, u, v);
  }
  uvAttr.needsUpdate = true;

  const rainbowTex = createRainbowTexture();
  const rainbowMat = new THREE.MeshBasicMaterial({
    map: rainbowTex,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    opacity: 0,
    fog: false,
  });
  const rainbowMesh = new THREE.Mesh(rainbowGeo, rainbowMat);
  rainbowMesh.position.set(-8, -8, 62);
  rainbowMesh.rotation.y = -0.35;
  rainbowMesh.renderOrder = 6;
  rainbowMesh.visible = false;
  group.add(rainbowMesh);
  disposables.push(rainbowGeo, rainbowTex, rainbowMat);

  // 4. Cascading XP ERROR dialog trail (flies apart as shrapnel on explosion)
  const errTex = createXpErrorDialogTexture();
  const errGeo = new THREE.PlaneGeometry(8.6, 4.35);
  const errMat = new THREE.MeshBasicMaterial({
    map: errTex,
    side: THREE.DoubleSide,
    fog: false,
  });
  const trailCount = 26;
  const errTrail = new THREE.InstancedMesh(errGeo, errMat, trailCount);
  errTrail.renderOrder = 12;

  const errInstances = [];
  const dummy = new THREE.Object3D();
  for (let i = 0; i < trailCount; i++) {
    const t = i / (trailCount - 1);
    const angle = -Math.PI * 0.55 + t * Math.PI * 1.15;
    const radius = 52 - i * 0.25;
    const x = Math.sin(angle) * radius;
    const z = Math.cos(angle) * radius;
    const y = 3.5 + Math.sin(t * Math.PI) * 19.0 + Math.cos(t * Math.PI * 3.0) * 2.2;

    dummy.position.set(x, y, z);
    dummy.lookAt(0, 2, -10);
    dummy.updateMatrix();
    errTrail.setMatrixAt(i, dummy.matrix);

    errInstances.push({
      basePos: dummy.position.clone(),
      baseRot: dummy.rotation.clone(),
      pos: dummy.position.clone(),
      rot: dummy.rotation.clone(),
      vx: Math.sin(angle) * (20 + Math.random() * 25),
      vy: 8 + Math.random() * 24,
      vz: Math.cos(angle) * (20 + Math.random() * 25),
      rx: (Math.random() - 0.5) * 8,
      ry: (Math.random() - 0.5) * 8,
    });
  }
  errTrail.instanceMatrix.needsUpdate = true;
  group.add(errTrail);
  disposables.push(errTex, errGeo, errMat, errTrail);

  // 5. 48 Shattered Burning World Chunks (visible only during explosion!)
  const DEBRIS_COUNT = 48;
  const debrisGeo = new THREE.BoxGeometry(2.8, 2.2, 1.4);
  const debrisMat = new THREE.MeshBasicMaterial({
    map: blissTex,
    color: 0xff6a1a,
    fog: false,
  });
  const debrisMesh = new THREE.InstancedMesh(debrisGeo, debrisMat, DEBRIS_COUNT);
  debrisMesh.visible = false;
  debrisMesh.frustumCulled = false;
  debrisMesh.renderOrder = 22;
  group.add(debrisMesh);
  disposables.push(debrisGeo, debrisMat, debrisMesh);

  const debris = [];
  for (let i = 0; i < DEBRIS_COUNT; i++) {
    const a = (i / DEBRIS_COUNT) * Math.PI * 2 + Math.random() * 0.4;
    const r = 4 + Math.random() * 26;
    debris.push({
      startPos: new THREE.Vector3(Math.cos(a) * r, -9.5 + Math.random() * 5, Math.sin(a) * r),
      pos: new THREE.Vector3(),
      vx: Math.cos(a) * (12 + Math.random() * 28),
      vy: 12 + Math.random() * 32,
      vz: Math.sin(a) * (12 + Math.random() * 28),
      rx: Math.random() * 6,
      ry: Math.random() * 6,
      rz: Math.random() * 6,
      scale: 0.7 + Math.random() * 1.7,
    });
  }

  // 6. 3D Jagged Obsidian Hell Spires + Expanding Crimson Shockwave + Hell PointLight
  const spireGeo = new THREE.ConeGeometry(2.6, 18, 5);
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0x160406,
    emissive: 0x5c030c,
    emissiveIntensity: 0.75,
    roughness: 0.85,
    metalness: 0.15,
    flatShading: true,
  });
  const hellSpiresGroup = new THREE.Group();
  hellSpiresGroup.visible = false;
  const SPIRE_COUNT = 22;
  const spireData = [];
  for (let i = 0; i < SPIRE_COUNT; i++) {
    const a = (i / SPIRE_COUNT) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
    const rad = i % 3 === 0 ? 15 + Math.random() * 6 : 25 + Math.random() * 20;
    const sm = new THREE.Mesh(spireGeo, spireMat);
    const sx = 0.65 + Math.random() * 1.1;
    const sy = 0.75 + Math.random() * 1.35;
    sm.position.set(Math.cos(a) * rad, -22, Math.sin(a) * rad);
    sm.rotation.set((Math.random() - 0.5) * 0.28, Math.random() * Math.PI, (Math.random() - 0.5) * 0.28);
    sm.scale.set(sx, sy, sx);
    hellSpiresGroup.add(sm);
    spireData.push({ mesh: sm, targetY: -3.2 + Math.random() * 3.5 });
  }
  group.add(hellSpiresGroup);
  disposables.push(spireGeo, spireMat);

  const shockRingGeo = new THREE.TorusGeometry(4.0, 0.55, 8, 40);
  shockRingGeo.rotateX(Math.PI / 2);
  const shockRingMat = new THREE.MeshBasicMaterial({
    color: 0xff1e38,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const shockRingMesh = new THREE.Mesh(shockRingGeo, shockRingMat);
  shockRingMesh.position.set(0, 1.5, 0);
  shockRingMesh.visible = false;
  group.add(shockRingMesh);
  disposables.push(shockRingGeo, shockRingMat);

  const hellLight = new THREE.PointLight(0xff1428, 0, 130, 1.4);
  hellLight.position.set(0, 4.5, 0);
  group.add(hellLight);

  scene.add(group);

  let rainbowStrength = 0;

  function resetDestruction() {
    destroyUniform.value = 0;
    hellUniform.value = 0;
    hellSpiresGroup.visible = false;
    for (const s of spireData) {
      s.mesh.position.y = -22;
    }
    shockRingMesh.visible = false;
    shockRingMesh.scale.setScalar(1);
    shockRingMat.opacity = 0;
    hellLight.intensity = 0;
    debrisMat.color.setHex(0xff6a1a);
    fog.color.copy(normalFogColor);
    fog.density = 0.0046;
    skyDome.rotation.y = Math.PI * 0.42;
    debrisMesh.visible = false;

    for (let i = 0; i < trailCount; i++) {
      const inst = errInstances[i];
      inst.pos.copy(inst.basePos);
      inst.rot.copy(inst.baseRot);
      dummy.position.copy(inst.basePos);
      dummy.rotation.copy(inst.baseRot);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      errTrail.setMatrixAt(i, dummy.matrix);
    }
    errTrail.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < DEBRIS_COUNT; i++) {
      debris[i].pos.copy(debris[i].startPos);
    }
  }
  resetDestruction();

  function stepDestruction(progress, dt, hellStrength = 0) {
    const p = THREE.MathUtils.clamp(progress, 0, 1);
    const h = THREE.MathUtils.clamp(hellStrength, 0, 1);
    destroyUniform.value = p * 0.85;
    hellUniform.value = h;

    if (h > 0.01) {
      hellSpiresGroup.visible = true;
      for (let i = 0; i < spireData.length; i++) {
        const s = spireData[i];
        const rise = THREE.MathUtils.clamp((h - i * 0.015) * 1.45, 0, 1);
        s.mesh.position.y = THREE.MathUtils.lerp(-22, s.targetY, rise);
      }
      hellLight.intensity = h * (5.5 + Math.sin(timeUniform.value * 24) * 2.2);
      debrisMat.color.setHex(0x2a0408);
      fog.color.copy(normalFogColor).lerp(hellFogColor, Math.min(1, h * 1.15));
      fog.density = 0.0046 + p * 0.006 + h * 0.013;

      shockRingMesh.visible = true;
      const ringProgress = (timeUniform.value * 0.75) % 1.0;
      shockRingMesh.scale.setScalar(0.6 + ringProgress * 12.0);
      shockRingMat.opacity = (1 - ringProgress) * h * 0.85;
    } else {
      hellSpiresGroup.visible = false;
      shockRingMesh.visible = false;
      hellLight.intensity = 0;
      debrisMat.color.setHex(0xff6a1a);
      fog.color.copy(normalFogColor).lerp(fireFogColor, p);
      fog.density = 0.0046 + p * 0.012;
    }

    skyDome.rotation.y += dt * (0.12 + p * 0.9 - h * 0.55);

    // Blast all 26 XP Error windows outward
    for (let i = 0; i < trailCount; i++) {
      const inst = errInstances[i];
      inst.pos.x += inst.vx * dt;
      inst.pos.y += inst.vy * dt;
      inst.pos.z += inst.vz * dt;
      inst.vy -= 12 * dt;
      inst.rot.x += inst.rx * dt;
      inst.rot.y += inst.ry * dt;
      dummy.position.copy(inst.pos);
      dummy.rotation.copy(inst.rot);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      errTrail.setMatrixAt(i, dummy.matrix);
    }
    errTrail.instanceMatrix.needsUpdate = true;

    // Erupt burning Bliss world chunks across the sky
    debrisMesh.visible = true;
    for (let i = 0; i < DEBRIS_COUNT; i++) {
      const d = debris[i];
      d.pos.x += d.vx * dt;
      d.pos.y += d.vy * dt;
      d.pos.z += d.vz * dt;
      d.vy -= 16 * dt;
      dummy.position.copy(d.pos);
      dummy.rotation.set(d.rx + p * 7, d.ry + p * 9, d.rz + p * 5);
      dummy.scale.setScalar(d.scale);
      dummy.updateMatrix();
      debrisMesh.setMatrixAt(i, dummy.matrix);
    }
    debrisMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    setRainbowVisibility(strength) {
      rainbowStrength = THREE.MathUtils.clamp(strength, 0, 1);
    },
    stepDestruction,
    resetDestruction,
    update(elapsed) {
      timeUniform.value = elapsed;
      if (destroyUniform.value <= 0.001) {
        skyDome.rotation.y = Math.PI * 0.42 + Math.sin(elapsed * 0.03) * 0.02;
      }
      if (rainbowStrength > 0.005) {
        rainbowMesh.visible = true;
        rainbowMat.opacity = rainbowStrength * (0.72 + Math.sin(elapsed * 1.6) * 0.06);
      } else {
        rainbowMesh.visible = false;
        rainbowMat.opacity = 0;
      }
    },
  };
}
