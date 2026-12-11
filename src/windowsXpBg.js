import * as THREE from 'three';

function createBlissSkyTexture() {
  const W = 2048;
  const H = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // 1. Classic Windows XP Bliss cerulean-to-azure sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  skyGrad.addColorStop(0.0, '#1a56bd');
  skyGrad.addColorStop(0.32, '#2d74da');
  skyGrad.addColorStop(0.68, '#5ca2eb');
  skyGrad.addColorStop(1.0, '#a6d4fa');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // 2. Soft sunlit cumulus cloud banks (seamless horizontally across W)
  const drawCloudPuff = (cx, cy, rx, ry, alpha, color = '255,255,255') => {
    for (const offsetX of [0, -W, W]) {
      const x = cx + offsetX;
      if (x + rx < 0 || x - rx > W) continue;
      ctx.save();
      ctx.translate(x, cy);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      g.addColorStop(0.0, `rgba(${color}, ${alpha})`);
      g.addColorStop(0.55, `rgba(${color}, ${alpha * 0.65})`);
      g.addColorStop(1.0, `rgba(${color}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  // Distant soft cirrus wisps high in the sky
  const cloudBanks = [
    { x: 260, y: 245, w: 280, h: 72 },
    { x: 640, y: 215, w: 340, h: 86 },
    { x: 1080, y: 265, w: 310, h: 78 },
    { x: 1520, y: 225, w: 360, h: 88 },
    { x: 1860, y: 270, w: 260, h: 70 },
    { x: 430, y: 345, w: 220, h: 52 },
    { x: 1290, y: 350, w: 250, h: 58 },
  ];

  cloudBanks.forEach((bank, idx) => {
    // Cool shaded underside
    drawCloudPuff(bank.x, bank.y + bank.h * 0.24, bank.w * 0.65, bank.h * 0.55, 0.55, '208,225,248');
    // Main fluffy white cumulus clusters
    const puffs = 7;
    for (let p = 0; p < puffs; p++) {
      const t = (p / (puffs - 1)) * 2 - 1;
      const px = bank.x + t * bank.w * 0.42;
      const py = bank.y - Math.cos(t * 1.3) * bank.h * 0.28 + ((idx + p) % 2) * 8;
      const rx = bank.w * (0.28 + (1 - Math.abs(t)) * 0.14);
      const ry = bank.h * (0.48 + (1 - Math.abs(t)) * 0.28);
      drawCloudPuff(px, py, rx, ry, 0.72);
    }
  });

  // 3. Distant pale blue-green mountain ridge behind the main green hills
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 16) {
    const t = (x / W) * Math.PI * 2;
    const ridgeY = H * 0.545 + Math.sin(t * 2 + 0.6) * 26 + Math.cos(t * 5) * 10;
    ctx.lineTo(x, ridgeY);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  const ridgeGrad = ctx.createLinearGradient(0, H * 0.5, 0, H * 0.65);
  ridgeGrad.addColorStop(0, '#5a94c4');
  ridgeGrad.addColorStop(1, '#3b7d54');
  ctx.fillStyle = ridgeGrad;
  ctx.fill();

  // 4. Back rolling emerald hill layer
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 12) {
    const t = (x / W) * Math.PI * 2;
    const y = H * 0.56 + Math.sin(t * 2 + 2.1) * 44 + Math.cos(t * 3 - 0.5) * 18;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  const backHillGrad = ctx.createLinearGradient(0, H * 0.5, 0, H * 0.78);
  backHillGrad.addColorStop(0, '#6dc22e');
  backHillGrad.addColorStop(0.45, '#4c9c1a');
  backHillGrad.addColorStop(1, '#2f720d');
  ctx.fillStyle = backHillGrad;
  ctx.fill();

  // 5. Iconic foreground sunlit Bliss green hill (seamless wrap)
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 10) {
    const t = (x / W) * Math.PI * 2;
    const y = H * 0.61 + Math.sin(t * 1 - 0.4) * 58 + Math.cos(t * 3 + 1.1) * 22;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  const frontHillGrad = ctx.createLinearGradient(0, H * 0.54, 0, H);
  frontHillGrad.addColorStop(0.0, '#85d637');
  frontHillGrad.addColorStop(0.28, '#62b824');
  frontHillGrad.addColorStop(0.68, '#418c13');
  frontHillGrad.addColorStop(1.0, '#2a6409');
  ctx.fillStyle = frontHillGrad;
  ctx.fill();

  // Subtle sunlit grass blade texture across the hills
  for (let i = 0; i < 1800; i++) {
    const gx = Math.random() * W;
    const gy = H * 0.58 + Math.random() * (H * 0.42);
    ctx.fillStyle =
      i % 3 === 0 ? 'rgba(175, 240, 88, 0.14)' : 'rgba(28, 74, 8, 0.16)';
    ctx.fillRect(gx, gy, 2 + Math.random() * 5, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function createBlissMeadowFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createRadialGradient(256, 256, 24, 256, 256, 256);
  grad.addColorStop(0.0, 'rgba(116, 198, 44, 0.96)');
  grad.addColorStop(0.55, 'rgba(84, 162, 28, 0.85)');
  grad.addColorStop(1.0, 'rgba(65, 140, 20, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Crisp sunlit grass speckles
  for (let i = 0; i < 950; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle =
      i % 2 === 0 ? 'rgba(178, 238, 86, 0.24)' : 'rgba(38, 92, 12, 0.22)';
    ctx.fillRect(x, y, 2, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

function createXpIconTexture(type) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  if (type === 'error') {
    // Classic Windows XP Luna dialog window
    ctx.fillStyle = '#ece9d8';
    ctx.fillRect(12, 34, 232, 180);
    // Blue title bar
    const titleGrad = ctx.createLinearGradient(12, 34, 12, 68);
    titleGrad.addColorStop(0, '#0959d6');
    titleGrad.addColorStop(1, '#2f84f8');
    ctx.fillStyle = titleGrad;
    ctx.fillRect(12, 34, 232, 34);
    ctx.strokeStyle = '#003c9d';
    ctx.lineWidth = 4;
    ctx.strokeRect(12, 34, 232, 180);

    // Close X button
    ctx.fillStyle = '#df4528';
    ctx.fillRect(216, 40, 22, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText('×', 222, 57);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 15px Tahoma, sans-serif';
    ctx.fillText('snowsnob.exe', 22, 56);

    // Red X error circle
    ctx.fillStyle = '#e02424';
    ctx.beginPath();
    ctx.arc(52, 114, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(43, 105);
    ctx.lineTo(61, 123);
    ctx.moveTo(61, 105);
    ctx.lineTo(43, 123);
    ctx.stroke();

    ctx.fillStyle = '#111827';
    ctx.font = 'bold 15px Tahoma, sans-serif';
    ctx.fillText('Se detectó un Troll', 84, 110);
    ctx.font = '13px Tahoma, sans-serif';
    ctx.fillText('en el escritorio XP.', 84, 130);

    // XP OK button
    ctx.fillStyle = '#f8f6f0';
    ctx.fillRect(88, 166, 80, 30);
    ctx.strokeStyle = '#003c74';
    ctx.lineWidth = 2;
    ctx.strokeRect(88, 166, 80, 30);
    ctx.fillStyle = '#111827';
    ctx.font = 'bold 14px Tahoma, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Aceptar', 128, 186);
  } else if (type === 'start') {
    // Iconic XP green Start pill badge
    const g = ctx.createLinearGradient(16, 90, 16, 166);
    g.addColorStop(0, '#59b947');
    g.addColorStop(1, '#267919');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(18, 90, 220, 76, 32);
    ctx.fill();
    ctx.strokeStyle = '#194f10';
    ctx.lineWidth = 4;
    ctx.stroke();

    // 4-color Windows flag
    const colors = ['#f25022', '#7fba00', '#00a4ef', '#ffb900'];
    const pos = [
      [48, 110],
      [66, 110],
      [48, 128],
      [66, 128],
    ];
    colors.forEach((c, i) => {
      ctx.fillStyle = c;
      ctx.fillRect(pos[i][0], pos[i][1], 14, 14);
    });

    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 34px Tahoma, sans-serif';
    ctx.fillText('Inicio', 96, 140);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Builds the nostalgic Windows XP Bliss 360° rolling hills & sky background
 * with sunlit meadow clearing and gentle floating XP props.
 */
export function buildWindowsXpBackground(scene, disposables) {
  const group = new THREE.Group();
  const floaters = [];

  // 1. 360° Bliss Sky & Hills Dome
  const skyTex = createBlissSkyTexture();
  const skyGeo = new THREE.SphereGeometry(175, 32, 20);
  const skyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.rotation.y = Math.PI * 0.35;
  group.add(skyDome);
  disposables.push(skyTex, skyGeo, skyMat);

  // Soft daylight horizon fog matching Bliss greens/blues
  scene.fog = new THREE.FogExp2(0x9bd0f2, 0.0052);

  // 2. Lush sunlit green Bliss meadow floor
  const floorTex = createBlissMeadowFloorTexture();
  const floorGeo = new THREE.PlaneGeometry(165, 165);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshBasicMaterial({
    map: floorTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -10.2, -5);
  group.add(floorMesh);
  disposables.push(floorTex, floorGeo, floorMat);

  // 3. Subtle nostalgic XP props flanking the horizon (doesn't clutter the view)
  const errTex = createXpIconTexture('error');
  const startTex = createXpIconTexture('start');
  const propGeo = new THREE.PlaneGeometry(7.2, 7.2);
  disposables.push(errTex, startTex, propGeo);

  const props = [
    { tex: errTex, pos: [-26, 6.5, 22], phase: 0.2 },
    { tex: startTex, pos: [27, 7.5, 18], phase: 1.9 },
  ];
  props.forEach((p) => {
    const mat = new THREE.MeshBasicMaterial({
      map: p.tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
      fog: false,
    });
    const mesh = new THREE.Mesh(propGeo, mat);
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.renderOrder = 14;
    group.add(mesh);
    disposables.push(mat);
    floaters.push({ mesh, baseY: p.pos[1], phase: p.phase });
  });

  scene.add(group);

  return {
    group,
    update(elapsed, camera) {
      skyDome.rotation.y = Math.PI * 0.35 + Math.sin(elapsed * 0.04) * 0.03;
      for (const f of floaters) {
        f.mesh.position.y = f.baseY + Math.sin(elapsed * 1.1 + f.phase) * 0.65;
        if (camera) f.mesh.lookAt(camera.position);
      }
    },
  };
}
