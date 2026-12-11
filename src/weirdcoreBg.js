import * as THREE from 'three';

const SKY_VERTEX = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    float theta = atan(dir.z, dir.x);
    float phi = asin(clamp(dir.y, -1.0, 1.0));
    vec2 uv = vec2(theta / 6.2831853 + 0.5, phi / 3.1415926 + 0.5);

    // Subtle horizontal VHS tear glitch
    float sliceY = floor(uv.y * 42.0);
    float glitchBurst = step(0.92, sin(uTime * 3.7 + sliceY * 1.9));
    float tear = (hash21(vec2(sliceY, floor(uTime * 8.0))) - 0.5) * 0.08 * glitchBurst;
    vec2 guv = vec2(fract(uv.x + tear), uv.y);

    // Deep liminal weirdcore gradient
    float horizon = exp(-abs(dir.y) * 3.4);
    vec3 col = mix(vec3(0.035, 0.015, 0.075), vec3(0.16, 0.03, 0.24), horizon);

    // Scrolling faint IG feed wireframes in background void
    vec2 gridUv = vec2(guv.x * 16.0, fract(guv.y * 10.0 + uTime * 0.025));
    vec2 cellId = floor(vec2(guv.x * 16.0, guv.y * 10.0 + uTime * 0.025));
    vec2 local = fract(gridUv);
    float cardBorder = step(0.94, local.x) + step(local.x, 0.06) + step(0.95, local.y) + step(local.y, 0.05);
    float cellRand = hash21(cellId);

    // Pink/cyan liminal wireframe glow
    vec3 wireCol = mix(vec3(0.95, 0.2, 0.72), vec3(0.15, 0.9, 0.95), step(0.5, cellRand));
    col += wireCol * clamp(cardBorder, 0.0, 1.0) * 0.14 * (0.4 + 0.6 * horizon);

    // Corrupted macroblock artifacts
    vec2 blockUv = floor(guv * vec2(32.0, 22.0));
    float blockNoise = hash21(blockUv + floor(uTime * 5.0));
    float blockActive = step(0.978, blockNoise);
    col = mix(col, vec3(0.98, 0.18, 0.85), blockActive * 0.45);

    // Scanlines
    float scan = 0.9 + 0.1 * sin(uv.y * 360.0 + uTime * 12.0);
    col *= scan;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const PANEL_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const PANEL_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uPhase;
  uniform float uOpacity;
  varying vec2 vUv;

  float hash11(float p) {
    p = fract(p * 0.1031);
    p *= p + 33.33;
    p *= p + p;
    return fract(p);
  }

  void main() {
    vec2 uv = vUv;

    // Periodic horizontal glitch slice tear
    float tStep = floor(uTime * 7.5 + uPhase * 5.0);
    float band = floor(uv.y * 28.0);
    float trigger = step(0.86, hash11(tStep + band * 0.37));
    float shift = (hash11(band + tStep * 1.7) - 0.5) * 0.075 * trigger;
    uv.x = clamp(uv.x + shift, 0.0, 1.0);

    // Subtle RGB chromatic split (intensifies during glitch bursts)
    float chroma = 0.004 + 0.016 * trigger;
    float r = texture2D(uMap, vec2(clamp(uv.x + chroma, 0.0, 1.0), uv.y)).r;
    vec4 center = texture2D(uMap, uv);
    float b = texture2D(uMap, vec2(clamp(uv.x - chroma, 0.0, 1.0), uv.y)).b;

    vec3 col = vec3(r, center.g, b);

    // Subtle CRT scanlines + purple/pink weirdcore tint flicker
    float scan = 0.92 + 0.08 * sin(uv.y * 260.0 + uTime * 9.0);
    col *= scan;

    float invertBurst = step(0.988, hash11(tStep * 0.71 + uPhase));
    col = mix(col, 1.0 - col, invertBurst * 0.65);

    float alpha = center.a * uOpacity;
    if (alpha < 0.03) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function drawEye(ctx, cx, cy, r, irisColor = '#ff3fd4') {
  ctx.save();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(cx - r, cy);
  ctx.quadraticCurveTo(cx, cy - r * 0.88, cx + r, cy);
  ctx.quadraticCurveTo(cx, cy + r * 0.88, cx - r, cy);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = irisColor;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#07030d';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - r * 0.12, cy - r * 0.12, r * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGlitchNoiseRect(ctx, x, y, w, h, density = 40) {
  for (let i = 0; i < density; i++) {
    const rx = x + Math.random() * w;
    const ry = y + Math.random() * h;
    const rw = 8 + Math.random() * 54;
    const rh = 2 + Math.random() * 7;
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(255, 45, 195, 0.48)'
        : i % 3 === 1
          ? 'rgba(40, 240, 255, 0.45)'
          : 'rgba(255, 255, 255, 0.35)';
    ctx.fillRect(rx, ry, rw, rh);
  }
}

function drawLiminalPostArtwork(ctx, x, y, w, h, variant) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  if (variant === 0) {
    // Surreal pink/void meadow with giant watching eye & weirdcore caption
    const sky = ctx.createLinearGradient(x, y, x, y + h * 0.62);
    sky.addColorStop(0, '#180624');
    sky.addColorStop(0.55, '#a82282');
    sky.addColorStop(1, '#ff9ce8');
    ctx.fillStyle = sky;
    ctx.fillRect(x, y, w, h * 0.62);

    const floor = ctx.createLinearGradient(x, y + h * 0.62, x, y + h);
    floor.addColorStop(0, '#142a1f');
    floor.addColorStop(1, '#040907');
    ctx.fillStyle = floor;
    ctx.fillRect(x, y + h * 0.62, w, h * 0.38);

    // Perspective liminal grid on grass
    ctx.strokeStyle = 'rgba(255, 120, 235, 0.35)';
    ctx.lineWidth = 2;
    for (let i = -5; i <= 5; i++) {
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5 + i * 16, y + h * 0.62);
      ctx.lineTo(x + w * 0.5 + i * 95, y + h);
      ctx.stroke();
    }

    drawEye(ctx, x + w * 0.5, y + h * 0.34, w * 0.21, '#ff35c2');
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('¿POR QUÉ SIGUES AQUÍ?', x + w * 0.5, y + h * 0.83);
  } else if (variant === 1) {
    // Checkerboard void + TV / CRT recursion + red weirdcore text
    ctx.fillStyle = '#090312';
    ctx.fillRect(x, y, w, h);
    const tile = 32;
    for (let ry = 0; ry < h; ry += tile) {
      for (let rx = 0; rx < w; rx += tile) {
        if (((rx / tile + ry / tile) | 0) % 2 === 0) {
          ctx.fillStyle = ry > h * 0.55 ? '#26103d' : '#12071f';
          ctx.fillRect(x + rx, y + ry, tile, tile);
        }
      }
    }
    // Floating eyes
    drawEye(ctx, x + w * 0.28, y + h * 0.32, 46, '#28f0ff');
    drawEye(ctx, x + w * 0.72, y + h * 0.34, 46, '#ff35c2');
    drawEye(ctx, x + w * 0.5, y + h * 0.52, 62, '#ff2668');

    ctx.fillStyle = '#ff3878';
    ctx.font = '900 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('NO CIERRES LA APP', x + w * 0.5, y + h * 0.84);
  } else {
    // Corrupted mirror / Droste screenshot
    ctx.fillStyle = '#100718';
    ctx.fillRect(x, y, w, h);
    for (let k = 0; k < 5; k++) {
      const pad = 26 + k * 34;
      ctx.strokeStyle = k % 2 === 0 ? '#ff4fd8' : '#35f2ff';
      ctx.lineWidth = 4;
      ctx.strokeRect(x + pad, y + pad * 0.8, w - pad * 2, h - pad * 1.6);
    }
    drawEye(ctx, x + w * 0.5, y + h * 0.46, 56, '#ff3fe0');
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TE ESTOY VIENDO · 03:14', x + w * 0.5, y + h * 0.88);
  }

  drawGlitchNoiseRect(ctx, x, y, w, h, 26);
  ctx.restore();
}

function createIGAppScreenTexture(variant = 0) {
  const W = 512;
  const H = 896;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Dark-mode IG app frame
  ctx.fillStyle = '#07060b';
  ctx.fillRect(0, 0, W, H);

  // Outer glowing app border
  ctx.strokeStyle = variant === 0 ? '#ff4fd8' : '#32e8ff';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Status bar
  ctx.fillStyle = '#120b1c';
  ctx.fillRect(6, 6, W - 12, 34);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('03:14 AM', 18, 29);
  ctx.fillStyle = '#ff57d6';
  ctx.textAlign = 'right';
  ctx.fillText('NO SIGNAL  ⚡ 1%', W - 18, 29);
  ctx.textAlign = 'left';

  // IG Top App Header
  ctx.fillStyle = '#0c0814';
  ctx.fillRect(6, 40, W - 12, 56);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'italic bold 30px Georgia, serif';
  ctx.fillText(variant === 0 ? 'Instaglitch' : 'IG_FEED.EXE', 20, 77);
  // Corrupted red/pink notification badge
  ctx.fillStyle = '#ff2b8a';
  ctx.beginPath();
  ctx.arc(W - 76, 66, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('99+', W - 76, 70);
  ctx.font = '22px sans-serif';
  ctx.fillText('💬', W - 34, 74);
  ctx.textAlign = 'left';

  // Stories bar
  ctx.fillStyle = '#09070e';
  ctx.fillRect(6, 98, W - 12, 108);
  const storyNames =
    variant === 0
      ? ['tu_pasado', 'nivel_94', 'gato.exe', 'no_mires', 'error404']
      : ['despierta', 'liminal', '00:00', 'shadow', 'salir.sh'];
  storyNames.forEach((name, idx) => {
    const cx = 56 + idx * 98;
    const cy = 142;
    const grad = ctx.createLinearGradient(cx - 34, cy - 34, cx + 34, cy + 34);
    grad.addColorStop(0, '#ff35c2');
    grad.addColorStop(0.5, '#ff9e35');
    grad.addColorStop(1, '#32e8ff');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#180c28';
    ctx.beginPath();
    ctx.arc(cx, cy, 29, 0, Math.PI * 2);
    ctx.fill();

    drawEye(ctx, cx, cy, 18, idx % 2 === 0 ? '#ff3fd4' : '#32e8ff');

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(name, cx, 193);
  });
  ctx.textAlign = 'left';

  // Post 1 Header
  ctx.fillStyle = '#0f0b18';
  ctx.fillRect(6, 210, W - 12, 54);
  ctx.fillStyle = '#ff4fd8';
  ctx.beginPath();
  ctx.arc(34, 237, 17, 0, Math.PI * 2);
  ctx.fill();
  drawEye(ctx, 34, 237, 11, '#11041a');
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(variant === 0 ? 'troll_del_arbol' : 'someone_behind_you', 62, 233);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px monospace';
  ctx.fillText(variant === 0 ? 'Backrooms · Parque Nevado' : 'Tu habitación · 03:14 AM', 62, 251);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('•••', W - 44, 242);

  // Main Post Image
  drawLiminalPostArtwork(ctx, 8, 266, W - 16, 336, variant === 0 ? 0 : 2);

  // IG Action Icons & Weirdcore Caption
  ctx.fillStyle = '#09070e';
  ctx.fillRect(6, 602, W - 12, 92);
  ctx.fillStyle = '#ff3878';
  ctx.font = '24px sans-serif';
  ctx.fillText('♥', 20, 634);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('💬   ✈️', 54, 634);
  ctx.fillText('🔖', W - 42, 634);

  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(variant === 0 ? '66,666 Me gusta' : 'Le gusta a 0 personas y tú', 20, 660);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '14px monospace';
  ctx.fillText(
    variant === 0 ? '@void: esta foto no debería existir' : '@err: desliza para recordar',
    20,
    682
  );

  // Peek of Post 2 (infinite scrolling feed)
  ctx.fillStyle = '#120d1d';
  ctx.fillRect(6, 698, W - 12, 134);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 14px monospace';
  ctx.fillText('@liminal.archive  ·  Hace ∞ horas', 20, 722);
  drawLiminalPostArtwork(ctx, 14, 732, W - 28, 96, 1);

  // Bottom IG Navigation Bar
  ctx.fillStyle = '#07050c';
  ctx.fillRect(6, 834, W - 12, 56);
  ctx.strokeStyle = 'rgba(255, 79, 216, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(6, 834);
  ctx.lineTo(W - 6, 834);
  ctx.stroke();
  const navIcons = ['⌂', '🔍', '⊞', '🎬', '◉'];
  ctx.fillStyle = '#f8fafc';
  ctx.font = '24px sans-serif';
  ctx.textAlign = 'center';
  navIcons.forEach((ic, i) => {
    ctx.fillText(ic, 56 + i * 100, 870);
  });
  ctx.textAlign = 'left';

  // Global screen glitch slashes
  drawGlitchNoiseRect(ctx, 0, 0, W, H, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function createExploreGridTexture() {
  const W = 512;
  const H = 640;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#07050c';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#ff3fd4';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Search bar
  ctx.fillStyle = '#1b1129';
  ctx.fillRect(18, 18, W - 36, 44);
  ctx.fillStyle = '#ff8df0';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('🔍  como salir del feed...', 32, 46);

  // 3x3 Explore grid tiles
  const cols = 3;
  const gap = 8;
  const cell = Math.floor((W - 36 - gap * 2) / cols);
  const labels = [
    'WAKE UP',
    '404',
    'TE VEN',
    'ERROR',
    'NO SALGAS',
    '03:14',
    'VOID',
    'MIRADA',
    'FIN',
  ];

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const idx = row * 3 + col;
      const x = 18 + col * (cell + gap);
      const y = 78 + row * (cell + gap);
      drawLiminalPostArtwork(ctx, x, y, cell, cell, idx % 3);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(x, y + cell - 28, cell, 28);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(labels[idx], x + cell * 0.5, y + cell - 9);
    }
  }
  ctx.textAlign = 'left';

  drawGlitchNoiseRect(ctx, 0, 0, W, H, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function createWeirdcorePopupTexture(line1, line2, accent = '#ff3fd4') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = 'rgba(10, 6, 18, 0.94)';
  ctx.fillRect(4, 4, 504, 152);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 5;
  ctx.strokeRect(4, 4, 504, 152);

  drawEye(ctx, 64, 80, 32, accent);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(line1, 114, 70);
  ctx.fillStyle = accent;
  ctx.font = 'bold 20px monospace';
  ctx.fillText(line2, 114, 108);

  drawGlitchNoiseRect(ctx, 4, 4, 504, 152, 10);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function createWeirdcoreFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#090312';
  ctx.fillRect(0, 0, 512, 512);

  const step = 64;
  for (let y = 0; y < 512; y += step) {
    for (let x = 0; x < 512; x += step) {
      if (((x / step + y / step) | 0) % 2 === 0) {
        ctx.fillStyle = 'rgba(34, 10, 58, 0.85)';
        ctx.fillRect(x, y, step, step);
      }
      ctx.strokeStyle = 'rgba(255, 65, 210, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, step, step);
    }
  }

  // Radial vignette fade to match fog
  const grad = ctx.createRadialGradient(256, 256, 70, 256, 256, 256);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(0.7, 'rgba(18,5,26,0.35)');
  grad.addColorStop(1, 'rgba(18,5,26,1)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function createGlitchPanelMaterial(map, timeUniform, phase, opacity = 0.96) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: map },
      uTime: timeUniform,
      uPhase: { value: phase },
      uOpacity: { value: opacity },
    },
    vertexShader: PANEL_VERTEX,
    fragmentShader: PANEL_FRAGMENT,
    side: THREE.DoubleSide,
    transparent: opacity < 1.0,
    depthWrite: opacity >= 1.0,
    fog: false,
  });
}

/**
 * Builds the glitched open Instagram app + feed weirdcore background.
 * Uses procedural CanvasTextures + lightweight GLSL UV/chromatic glitching (zero post-processing).
 */
export function buildWeirdcoreIGBackground(scene, disposables) {
  const timeUniform = { value: 0 };
  const group = new THREE.Group();
  const floatingItems = [];

  // 1. Weirdcore IG Void Sky Dome
  const skyGeo = new THREE.SphereGeometry(175, 28, 16);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uTime: timeUniform },
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  // 2. Liminal dark-mode IG checkerboard floor
  const floorTex = createWeirdcoreFloorTexture();
  const floorGeo = new THREE.PlaneGeometry(160, 160);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshBasicMaterial({
    map: floorTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -10.2, -5);
  group.add(floorMesh);
  disposables.push(floorTex, floorGeo, floorMat);

  // 3. Giant Open Glitched IG App & Feed Windows surrounding the arena
  const screenTexA = createIGAppScreenTexture(0);
  const screenTexB = createIGAppScreenTexture(1);
  const exploreTex = createExploreGridTexture();
  disposables.push(screenTexA, screenTexB, exploreTex);

  const screenGeo = new THREE.PlaneGeometry(24, 42);
  const exploreGeo = new THREE.PlaneGeometry(26, 32);
  disposables.push(screenGeo, exploreGeo);

  const feedWalls = [
    { tex: screenTexA, geo: screenGeo, pos: [-16, 4.5, 34], rotY: Math.PI - 0.32, phase: 0.1 },
    { tex: screenTexB, geo: screenGeo, pos: [24, 3.0, 28], rotY: Math.PI + 0.55, phase: 1.7 },
    { tex: exploreTex, geo: exploreGeo, pos: [-40, 2.5, 4], rotY: Math.PI * 0.48, phase: 2.9 },
    { tex: screenTexA, geo: screenGeo, pos: [42, 4.0, -6], rotY: -Math.PI * 0.52, phase: 4.1 },
    { tex: screenTexB, geo: screenGeo, pos: [-20, 3.5, -48], rotY: 0.35, phase: 5.3 },
    { tex: exploreTex, geo: exploreGeo, pos: [26, 3.5, -46], rotY: -0.45, phase: 6.4 },
  ];

  feedWalls.forEach((cfg) => {
    const mat = createGlitchPanelMaterial(cfg.tex, timeUniform, cfg.phase, 0.98);
    const mesh = new THREE.Mesh(cfg.geo, mat);
    mesh.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
    mesh.rotation.y = cfg.rotY;
    mesh.renderOrder = 8;
    group.add(mesh);
    disposables.push(mat);
    floatingItems.push({
      mesh,
      baseY: cfg.pos[1],
      amp: 0.55,
      speed: 0.7 + cfg.phase * 0.08,
      phase: cfg.phase,
    });
  });

  // 4. Drifting Weirdcore IG Notification Popups around the scene
  const popupSpecs = [
    { l1: '♥ le gustó tu alma', l2: '@troll_del_arbol · ahora', accent: '#ff3fd4', pos: [-15, 11, 14] },
    { l1: '⚠ FEED CORRUPTO', l2: 'NO HAY CONEXIÓN REAL', accent: '#32e8ff', pos: [17, 13, 12] },
    { l1: '👁 vio tu historia', l2: '@alguien_detras · 03:14', accent: '#ff3878', pos: [-22, -1, -12] },
    { l1: '💬 "no cierres IG"', l2: 'Responde antes de caer', accent: '#c084fc', pos: [24, 0, -14] },
  ];
  const popupGeo = new THREE.PlaneGeometry(11.5, 3.6);
  disposables.push(popupGeo);

  popupSpecs.forEach((spec, idx) => {
    const tex = createWeirdcorePopupTexture(spec.l1, spec.l2, spec.accent);
    const mat = createGlitchPanelMaterial(tex, timeUniform, idx * 1.9, 0.94);
    const mesh = new THREE.Mesh(popupGeo, mat);
    mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
    mesh.renderOrder = 16;
    group.add(mesh);
    disposables.push(tex, mat);
    floatingItems.push({
      mesh,
      baseY: spec.pos[1],
      amp: 0.85,
      speed: 1.15 + idx * 0.2,
      phase: idx * 1.7,
      lookAtCamera: true,
    });
  });

  scene.add(group);
  scene.fog = new THREE.FogExp2(0x12051a, 0.0082);

  return {
    group,
    update(elapsed, camera) {
      timeUniform.value = elapsed;
      for (const item of floatingItems) {
        item.mesh.position.y = item.baseY + Math.sin(elapsed * item.speed + item.phase) * item.amp;
        if (item.lookAtCamera && camera) {
          item.mesh.lookAt(camera.position);
        }
      }
    },
  };
}
