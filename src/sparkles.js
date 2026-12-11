import * as THREE from 'three';

const MAX_POOL = 280;

const QUALITY_CAPS = {
  low: 125,
  medium: 205,
  high: 280,
};

function createSparkleAtlasTexture(brilloImage) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Cell 0 (top-left): crisp 4-point pink/white star flare
  drawStarFlare(ctx, 64, 64, 54, 10, '#ffffff', '#ff5be3');

  // Cell 1 (top-right): soft luminous pink bloom orb (replaces expensive post-process bloom!)
  const grad = ctx.createRadialGradient(192, 64, 2, 192, 64, 58);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.22, 'rgba(255, 165, 244, 0.92)');
  grad.addColorStop(0.55, 'rgba(255, 75, 215, 0.42)');
  grad.addColorStop(1.0, 'rgba(255, 40, 190, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(128, 0, 128, 128);

  // Cell 2 (bottom-left): 5-point sparkle star with pink halo
  drawFiveStar(ctx, 64, 192, 42, 18, '#ffffff', '#ff64e6');

  // Cell 3 (bottom-right): sample from original Blender brillo.png if available, else mini cluster
  if (brilloImage) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(132, 132, 120, 120);
    ctx.clip();
    // Center crop of brillo.png where the stars are densest
    const sx = brilloImage.width * 0.22;
    const sy = brilloImage.height * 0.22;
    const sw = brilloImage.width * 0.56;
    const sh = brilloImage.height * 0.56;
    ctx.drawImage(brilloImage, sx, sy, sw, sh, 132, 132, 120, 120);
    ctx.restore();
  } else {
    drawStarFlare(ctx, 192, 192, 40, 8, '#ffe6fb', '#ff47d2');
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawStarFlare(ctx, cx, cy, outerR, innerR, coreColor, glowColor) {
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, outerR);
  halo.addColorStop(0.0, 'rgba(255, 230, 252, 0.95)');
  halo.addColorStop(0.35, 'rgba(255, 92, 224, 0.55)');
  halo.addColorStop(1.0, 'rgba(255, 50, 195, 0.0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = coreColor;
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 12;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR * 0.86 : innerR;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFiveStar(ctx, cx, cy, outerR, innerR, coreColor, glowColor) {
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, outerR * 1.25);
  halo.addColorStop(0.0, 'rgba(255, 255, 255, 0.9)');
  halo.addColorStop(0.45, 'rgba(255, 102, 230, 0.5)');
  halo.addColorStop(1.0, 'rgba(255, 45, 200, 0.0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 1.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = coreColor;
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 10;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const VERTEX_SHADER = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  attribute float aRot;
  attribute float aCell;
  attribute vec3 aColor;

  uniform float uScale;

  varying float vAlpha;
  varying float vRot;
  varying float vCell;
  varying vec3 vColor;

  void main() {
    vAlpha = aAlpha;
    vRot = aRot;
    vCell = aCell;
    vColor = aColor;

    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(0.35, -mvPos.z);
    gl_PointSize = clamp((aSize * uScale) / dist, 1.0, 128.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;

  varying float vAlpha;
  varying float vRot;
  varying float vCell;
  varying vec3 vColor;

  void main() {
    if (vAlpha <= 0.004) discard;

    vec2 centered = gl_PointCoord - 0.5;
    float c = cos(vRot);
    float s = sin(vRot);
    vec2 rotated = vec2(
      centered.x * c - centered.y * s,
      centered.x * s + centered.y * c
    ) + 0.5;

    if (rotated.x < 0.0 || rotated.x > 1.0 || rotated.y < 0.0 || rotated.y > 1.0) discard;

    // 2x2 atlas lookup with small margin to avoid bleeding
    float col = mod(vCell, 2.0);
    float row = floor(vCell * 0.5);
    vec2 cellOrigin = vec2(col * 0.5, (1.0 - row) * 0.5);
    vec2 uv = cellOrigin + (rotated * 0.46 + 0.02);

    vec4 tex = texture2D(uAtlas, uv);
    float alpha = tex.a * vAlpha;
    if (alpha <= 0.004) discard;

    gl_FragColor = vec4(tex.rgb * vColor, alpha);
  }
`;

export class PinkSparkleSystem {
  constructor(scene, brilloImage) {
    this.activeCap = QUALITY_CAPS.low;
    this.cursor = 0;
    this.ambientTimer = 0;

    // Pre-allocated typed arrays (zero per-frame allocations)
    this.positions = new Float32Array(MAX_POOL * 3);
    this.velocities = new Float32Array(MAX_POOL * 3);
    this.sizes = new Float32Array(MAX_POOL);
    this.alphas = new Float32Array(MAX_POOL);
    this.rots = new Float32Array(MAX_POOL);
    this.rotSpeeds = new Float32Array(MAX_POOL);
    this.cells = new Float32Array(MAX_POOL);
    this.colors = new Float32Array(MAX_POOL * 3);
    this.ages = new Float32Array(MAX_POOL);
    this.lifetimes = new Float32Array(MAX_POOL);
    this.drags = new Float32Array(MAX_POOL);
    this.gravities = new Float32Array(MAX_POOL);

    for (let i = 0; i < MAX_POOL; i++) {
      this.ages[i] = 999;
      this.lifetimes[i] = 1;
      this.alphas[i] = 0;
    }

    this.geometry = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.sizeAttr = new THREE.BufferAttribute(this.sizes, 1);
    this.alphaAttr = new THREE.BufferAttribute(this.alphas, 1);
    this.rotAttr = new THREE.BufferAttribute(this.rots, 1);
    this.cellAttr = new THREE.BufferAttribute(this.cells, 1);
    this.colorAttr = new THREE.BufferAttribute(this.colors, 3);

    this.posAttr.setUsage(THREE.DynamicDrawUsage);
    this.sizeAttr.setUsage(THREE.DynamicDrawUsage);
    this.alphaAttr.setUsage(THREE.DynamicDrawUsage);
    this.rotAttr.setUsage(THREE.DynamicDrawUsage);
    this.cellAttr.setUsage(THREE.DynamicDrawUsage);
    this.colorAttr.setUsage(THREE.DynamicDrawUsage);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('aSize', this.sizeAttr);
    this.geometry.setAttribute('aAlpha', this.alphaAttr);
    this.geometry.setAttribute('aRot', this.rotAttr);
    this.geometry.setAttribute('aCell', this.cellAttr);
    this.geometry.setAttribute('aColor', this.colorAttr);
    this.geometry.setDrawRange(0, this.activeCap);

    this.atlasTexture = createSparkleAtlasTexture(brilloImage);
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uAtlas: { value: this.atlasTexture },
        uScale: { value: 420.0 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 50;
    scene.add(this.points);

    // Reusable temp vectors
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
    this._dir = new THREE.Vector3();
  }

  setQuality(quality, viewportHeight, pixelRatio) {
    this.activeCap = QUALITY_CAPS[quality] || QUALITY_CAPS.low;
    this.geometry.setDrawRange(0, this.activeCap);
    this.material.uniforms.uScale.value = (viewportHeight * pixelRatio) * 0.42;
  }

  _spawn(px, py, pz, vx, vy, vz, size, lifetime, cell, r, g, b, drag = 2.4, gravity = 0) {
    const idx = this.cursor % this.activeCap;
    this.cursor = (this.cursor + 1) % this.activeCap;

    const i3 = idx * 3;
    this.positions[i3] = px;
    this.positions[i3 + 1] = py;
    this.positions[i3 + 2] = pz;

    this.velocities[i3] = vx;
    this.velocities[i3 + 1] = vy;
    this.velocities[i3 + 2] = vz;

    this.sizes[idx] = size;
    this.alphas[idx] = 1.0;
    this.rots[idx] = Math.random() * Math.PI * 2;
    this.rotSpeeds[idx] = (Math.random() - 0.5) * 7.5;
    this.cells[idx] = cell;
    this.colors[i3] = r;
    this.colors[i3 + 1] = g;
    this.colors[i3 + 2] = b;

    this.ages[idx] = 0;
    this.lifetimes[idx] = lifetime;
    this.drags[idx] = drag;
    this.gravities[idx] = gravity;
  }

  emitMuzzleBurst(origin, shotDir, quality = 'low') {
    this._dir.copy(shotDir).normalize();
    this._up.set(0, 1, 0);
    if (Math.abs(this._dir.y) > 0.92) this._up.set(1, 0, 0);
    this._right.crossVectors(this._dir, this._up).normalize();
    this._up.crossVectors(this._right, this._dir).normalize();

    const count = quality === 'low' ? 16 : quality === 'medium' ? 22 : 28;
    for (let i = 0; i < count; i++) {
      const isCoreGlow = i < 3;
      const spread = isCoreGlow ? 0.05 : 0.34;
      const sx = (Math.random() - 0.5) * spread;
      const sy = (Math.random() - 0.5) * spread;
      const speed = isCoreGlow ? (2.5 + Math.random() * 2.5) : (9.0 + Math.random() * 22.0);

      const vx = (this._dir.x + this._right.x * sx + this._up.x * sy) * speed;
      const vy = (this._dir.y + this._right.y * sx + this._up.y * sy) * speed;
      const vz = (this._dir.z + this._right.z * sx + this._up.z * sy) * speed;

      const cell = isCoreGlow ? 1 : (Math.random() < 0.45 ? 0 : Math.random() < 0.7 ? 2 : 3);
      const size = isCoreGlow ? (0.9 + Math.random() * 0.4) : (0.38 + Math.random() * 0.52);
      const life = isCoreGlow ? 0.16 : (0.28 + Math.random() * 0.32);

      // Vibrant pink -> soft magenta-white palette
      const pinkMix = Math.random();
      const r = 1.0;
      const g = 0.42 + pinkMix * 0.48;
      const b = 0.85 + pinkMix * 0.15;

      this._spawn(
        origin.x + (Math.random() - 0.5) * 0.06,
        origin.y + (Math.random() - 0.5) * 0.06,
        origin.z + (Math.random() - 0.5) * 0.06,
        vx, vy, vz,
        size, life, cell, r, g, b,
        isCoreGlow ? 6.0 : 3.2,
        -0.8
      );
    }
  }

  emitImpactBurst(point, isHeadshot = false, quality = 'low') {
    const count = (quality === 'low' ? 14 : 22) + (isHeadshot ? 10 : 0);
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = (isHeadshot ? 5.5 : 3.5) + Math.random() * 8.5;

      const vx = Math.sin(phi) * Math.cos(theta) * speed;
      const vy = Math.cos(phi) * speed + 1.8;
      const vz = Math.sin(phi) * Math.sin(theta) * speed;

      const cell = i < 2 ? 1 : (i % 3 === 0 ? 2 : 0);
      const size = (isHeadshot ? 1.1 : 0.72) + Math.random() * 0.75;
      const life = 0.35 + Math.random() * 0.4;

      this._spawn(
        point.x, point.y, point.z,
        vx, vy, vz,
        size, life, cell,
        1.0,
        isHeadshot ? 0.55 + Math.random() * 0.4 : 0.35 + Math.random() * 0.35,
        0.92,
        2.6,
        -3.5
      );
    }
  }

  emitFireExplosion(point, quality = 'low') {
    const count = quality === 'low' ? 22 : 34;
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 6.0 + Math.random() * 18.0;

      const vx = Math.sin(phi) * Math.cos(theta) * speed;
      const vy = Math.abs(Math.cos(phi)) * speed + 4.5;
      const vz = Math.sin(phi) * Math.sin(theta) * speed;

      const cell = i % 3 === 0 ? 1 : 0;
      const size = 1.15 + Math.random() * 1.45;
      const life = 0.45 + Math.random() * 0.55;

      // Blazing fire palette: white-hot -> gold -> bright orange -> fiery red
      const heat = Math.random();
      const r = 1.0;
      const g = 0.18 + heat * 0.72;
      const b = heat > 0.78 ? 0.55 : 0.04;

      this._spawn(
        point.x + (Math.random() - 0.5) * 3.0,
        point.y + (Math.random() - 0.5) * 2.0,
        point.z + (Math.random() - 0.5) * 3.0,
        vx, vy, vz,
        size, life, cell, r, g, b,
        1.6,
        3.2
      );
    }
  }

  emitHellExplosion(point, quality = 'low') {
    const count = quality === 'low' ? 24 : 38;
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 5.5 + Math.random() * 19.0;

      const vx = Math.sin(phi) * Math.cos(theta) * speed;
      const vy = Math.abs(Math.cos(phi)) * speed * 0.85 + 2.5;
      const vz = Math.sin(phi) * Math.sin(theta) * speed;

      const cell = i % 3 === 0 ? 1 : 0;
      const size = 0.95 + Math.random() * 1.65;
      const life = 0.55 + Math.random() * 0.65;

      // Apocalyptic Hell palette: blood-crimson, dark ruby, ash-white flash core
      const shade = Math.random();
      const r = shade < 0.2 ? 0.25 : 0.95;
      const g = shade > 0.85 ? 0.35 : 0.03;
      const b = shade > 0.85 ? 0.42 : 0.08;

      this._spawn(
        point.x + (Math.random() - 0.5) * 3.6,
        point.y + (Math.random() - 0.5) * 2.4,
        point.z + (Math.random() - 0.5) * 3.6,
        vx, vy, vz,
        size, life, cell, r, g, b,
        1.4,
        1.8
      );
    }
  }

  emitAmbientSnowAndPink(playerPos, treeCenter, dt, quality = 'low') {
    this.ambientTimer += dt;
    const interval = quality === 'low' ? 0.09 : 0.055;
    if (this.ambientTimer < interval) return;
    this.ambientTimer = 0;

    // Gentle pink sparkle near the tree (preserving brillo.001 mood)
    this._spawn(
      treeCenter.x + (Math.random() - 0.5) * 14,
      treeCenter.y + (Math.random() - 0.5) * 9,
      treeCenter.z + (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 0.6,
      0.35 + Math.random() * 0.5,
      (Math.random() - 0.5) * 0.6,
      0.85 + Math.random() * 0.9,
      1.1 + Math.random() * 0.8,
      Math.random() < 0.5 ? 0 : 2,
      1.0, 0.52, 0.92,
      0.6, 0.0
    );

    // Light winter snow flake near player
    this._spawn(
      playerPos.x + (Math.random() - 0.5) * 26,
      playerPos.y + 7 + Math.random() * 5,
      playerPos.z + (Math.random() - 0.5) * 26,
      (Math.random() - 0.5) * 0.8,
      -1.4 - Math.random() * 0.8,
      (Math.random() - 0.5) * 0.8,
      0.28 + Math.random() * 0.25,
      2.2,
      1,
      0.92, 0.96, 1.0,
      0.2, 0.0
    );
  }

  update(dt) {
    const cap = this.activeCap;
    for (let i = 0; i < cap; i++) {
      const life = this.lifetimes[i];
      const age = this.ages[i] + dt;
      if (age >= life) {
        this.alphas[i] = 0;
        this.ages[i] = life;
        continue;
      }

      this.ages[i] = age;
      const t = age / life;
      // Smooth quick-in, graceful fade-out
      const fade = t < 0.15 ? (t / 0.15) : (1.0 - (t - 0.15) / 0.85);
      this.alphas[i] = fade * fade;

      const i3 = i * 3;
      const damp = Math.max(0, 1.0 - this.drags[i] * dt);
      this.velocities[i3] *= damp;
      this.velocities[i3 + 1] = this.velocities[i3 + 1] * damp + this.gravities[i] * dt;
      this.velocities[i3 + 2] *= damp;

      this.positions[i3] += this.velocities[i3] * dt;
      this.positions[i3 + 1] += this.velocities[i3 + 1] * dt;
      this.positions[i3 + 2] += this.velocities[i3 + 2] * dt;

      this.rots[i] += this.rotSpeeds[i] * dt;
    }

    this.posAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
    this.rotAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.cellAttr.needsUpdate = true;
    this.colorAttr.needsUpdate = true;
  }
}
