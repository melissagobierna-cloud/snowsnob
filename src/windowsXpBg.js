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

function createXpErrorDialogTexture() {
  const W = 512;
  const H = 260;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Classic XP beige dialog body
  ctx.fillStyle = '#ece9d8';
  ctx.fillRect(0, 0, W, H);

  // Luna blue title bar
  const titleGrad = ctx.createLinearGradient(0, 0, 0, 48);
  titleGrad.addColorStop(0, '#0959d6');
  titleGrad.addColorStop(0.5, '#196ff3');
  titleGrad.addColorStop(1, '#044ec7');
  ctx.fillStyle = titleGrad;
  ctx.fillRect(4, 4, W - 8, 44);

  // Window border
  ctx.strokeStyle = '#003c9d';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, W - 6, H - 6);

  // Title text
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Tahoma, sans-serif';
  ctx.fillText('ERROR', 18, 34);

  // Red close X button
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

  // Critical red error icon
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

  // Message text
  ctx.fillStyle = '#111827';
  ctx.font = 'bold 20px Tahoma, sans-serif';
  ctx.fillText('Windows XP ha encontrado un Troll.', 108, 108);
  ctx.font = '17px Tahoma, sans-serif';
  ctx.fillText('snowsnob.exe dejó de responder.', 108, 136);

  // 3 classic XP buttons: OK | RETRY | RESTART PC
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
 * Builds the real 360° Windows XP Bliss skybox + meadow floor +
 * a 1-draw-call InstancedMesh cascading XP ERROR window arc across the sky.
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

  // Soft daylight Bliss sky-blue horizon fog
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

  // 3. Iconic cascading XP ERROR dialog trail arcing across the background sky (1 draw call!)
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
    const radius = 52 - i * 0.25; // Slight inward step prevents Z-fighting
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

  return {
    group,
    update(elapsed) {
      skyDome.rotation.y = Math.PI * 0.42 + Math.sin(elapsed * 0.03) * 0.02;
    },
  };
}
