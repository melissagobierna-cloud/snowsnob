import * as THREE from 'three';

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

  // Subtle Bliss grass speckles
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

  // Vertical gradient mapped across radial UV of RingGeometry (inner=0 -> outer=1)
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
  ctx.fillText('snowsnob.exe dejó de responder.', 108, 136);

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
 * Builds the real 360° Windows XP Bliss skybox, meadow floor,
 * cascading XP ERROR dialog arc, and a sky Rainbow that emerges mid-game.
 */
export function buildWindowsXpBackground(scene, disposables, blissTex) {
  const group = new THREE.Group();

  // 1. Real 360° Windows XP Bliss Sky Dome
  const skyGeo = new THREE.SphereGeometry(175, 32, 20);
  const skyMat = new THREE.MeshBasicMaterial({
    map: blissTex,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  skyDome.rotation.y = Math.PI * 0.42;
  group.add(skyDome);
  disposables.push(skyGeo, skyMat);

  scene.fog = new THREE.FogExp2(0x8ec8f5, 0.0046);

  // 2. Lush sunlit green Bliss meadow floor
  const floorTex = createBlissMeadowFloorTexture();
  const floorGeo = new THREE.PlaneGeometry(165, 165);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = new THREE.MeshBasicMaterial({
    map: floorTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.92,
  });
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0, -10.2, -5);
  group.add(floorMesh);
  disposables.push(floorTex, floorGeo, floorMat);

  // 3. Sky Rainbow Arch (radial UVs remapped cleanly across RingGeometry)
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

  // 4. Cascading XP ERROR dialog trail arcing across the background sky (1 draw call)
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
  }
  errTrail.instanceMatrix.needsUpdate = true;
  group.add(errTrail);
  disposables.push(errTex, errGeo, errMat, errTrail);

  scene.add(group);

  let rainbowStrength = 0;

  return {
    group,
    setRainbowVisibility(strength) {
      rainbowStrength = THREE.MathUtils.clamp(strength, 0, 1);
    },
    update(elapsed) {
      skyDome.rotation.y = Math.PI * 0.42 + Math.sin(elapsed * 0.03) * 0.02;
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
