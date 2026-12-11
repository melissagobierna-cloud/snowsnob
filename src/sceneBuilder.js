import * as THREE from 'three';
import { buildWindowsXpBackground } from './windowsXpBg.js?v=10';
import { buildHouseAndShadow } from './houseAndShadow.js?v=10';

function makeQuadFromBounds(bounds, segX = 1, segY = 1) {
  const w = bounds.maxX - bounds.minX;
  const h = bounds.maxY - bounds.minY;
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cy = (bounds.minY + bounds.maxY) * 0.5;
  const geom = new THREE.PlaneGeometry(w, h, segX, segY);
  if (Math.abs(cx) > 1e-4 || Math.abs(cy) > 1e-4) {
    geom.translate(cx, cy, 0);
  }
  return geom;
}

const TROLL_HEAD_VERTEX = /* glsl */ `
  uniform float uMouth;
  uniform float uTime;
  uniform float uHeadHeight;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec3 pos = position;

    // Jaw weight: 0.0 above upper teeth (uv.y >= 0.41), 1.0 on lower teeth & chin (uv.y <= 0.21)
    float jawWeight = smoothstep(0.41, 0.21, uv.y);
    float closedOffset = 0.145 * uHeadHeight;
    float openOffset = -0.24 * uHeadHeight;
    float jawY = mix(closedOffset, openOffset, uMouth);
    float vibrato = sin(uTime * 34.0) * 0.032 * uHeadHeight * uMouth;

    pos.y += (jawY + vibrato) * jawWeight;
    pos.x += sin(uTime * 19.0) * 0.025 * uHeadHeight * uMouth * jawWeight;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const TROLL_HEAD_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uColor;
  varying vec2 vUv;

  void main() {
    vec4 tex = texture2D(uMap, vUv);
    if (tex.a < 0.35) discard;
    gl_FragColor = vec4(tex.rgb * uColor, 1.0);
  }
`;

function createTrollHeadMaterial(trollTex, headHeight) {
  const color = new THREE.Color(0xffffff);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: trollTex },
      uColor: { value: color },
      uMouth: { value: 0.0 },
      uTime: { value: 0.0 },
      uHeadHeight: { value: headHeight },
    },
    vertexShader: TROLL_HEAD_VERTEX,
    fragmentShader: TROLL_HEAD_FRAGMENT,
    side: THREE.DoubleSide,
  });
  // Alias .color so hit-flash tint code works uniformly across all Troll materials
  mat.color = color;
  return mat;
}

function applyTransform(obj, t) {
  obj.position.set(t.position[0], t.position[1], t.position[2]);
  obj.quaternion.set(t.quaternion[0], t.quaternion[1], t.quaternion[2], t.quaternion[3]);
  obj.scale.set(t.scale[0], t.scale[1], t.scale[2]);
}

function createSnowFloorTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  grad.addColorStop(0.0, 'rgba(232, 239, 248, 0.92)');
  grad.addColorStop(0.55, 'rgba(218, 228, 240, 0.65)');
  grad.addColorStop(1.0, 'rgba(208, 219, 232, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle icy grain
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(180,198,220,0.22)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

export async function buildSnowsnobScene(scene, camera, initialVersion = 'xp') {
  const res = await fetch('./assets/scene_data.json');
  const sceneData = await res.json();

  const loader = new THREE.TextureLoader();
  const loadTex = (filename, isEnv = false) =>
    new Promise((resolve, reject) => {
      loader.load(
        `./assets/textures/${filename}`,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.generateMipmaps = !isEnv;
          tex.minFilter = isEnv ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter;
          tex.magFilter = THREE.LinearFilter;
          resolve(tex);
        },
        undefined,
        reject
      );
    });

  const [shotgunTex, trollTex, brilloTex, lightRayTex, handGunTex, blissTex, baconTex, steveTex] =
    await Promise.all([
      loadTex('shotgun.png'),
      loadTex('trollface.png'),
      loadTex('brillo.png'),
      loadTex('light_ray.png'),
      loadTex('hand_gun.png'),
      loadTex('xp_bliss_360.jpg', true),
      loadTex('bacon_hair.png'),
      loadTex('steve.png'),
    ]);

  // 1. Reconstruct Troll Rig from Empty.005..Empty.009 + Empty.013..Empty.016
  const trollRoot = new THREE.Group();
  const trollAnchor = new THREE.Group();
  trollRoot.add(trollAnchor);

  const trollBodyParts = [];
  const trollHeadParts = [];
  const trollMaterials = [];
  let trollHeadMat = null;
  const lightRays = [];
  let heroCloudData = null;
  let brilloMesh = null;
  let camMeta = null;

  const TROLL_BODY_NAMES = new Set(['Empty.005', 'Empty.006', 'Empty.007', 'Empty.008', 'Empty.009']);
  const TROLL_HEAD_NAMES = new Set(['Empty.013', 'Empty.014', 'Empty.015', 'Empty.016']);

  // Troll center pivot around torso/chest (0, 3.8, 0) in Three.js space
  const TROLL_PIVOT = new THREE.Vector3(0, 3.8, 0);
  trollRoot.position.copy(TROLL_PIVOT);

  for (const obj of sceneData.objects) {
    if (obj.type === 'CAMERA') {
      camMeta = obj;
      continue;
    }

    if (TROLL_BODY_NAMES.has(obj.name) || TROLL_HEAD_NAMES.has(obj.name)) {
      const isHead = TROLL_HEAD_NAMES.has(obj.name);
      const geom = isHead ? makeQuadFromBounds(obj.bounds, 1, 16) : makeQuadFromBounds(obj.bounds);
      let mat;
      if (isHead) {
        if (!trollHeadMat) {
          const headH = obj.bounds.maxY - obj.bounds.minY;
          trollHeadMat = createTrollHeadMaterial(trollTex, headH);
          trollMaterials.push(trollHeadMat);
        }
        mat = trollHeadMat;
      } else {
        mat = new THREE.MeshBasicMaterial({
          map: shotgunTex,
          side: THREE.DoubleSide,
          alphaTest: 0.35,
          transparent: false,
          fog: false,
        });
        trollMaterials.push(mat);
      }
      const mesh = new THREE.Mesh(geom, mat);
      applyTransform(mesh, obj.transform);
      // Offset relative to TROLL_PIVOT so Troll moves cleanly as one entity
      mesh.position.sub(TROLL_PIVOT);
      mesh.userData = {
        isTroll: true,
        isHead,
        partName: obj.name,
        isArm: obj.name === 'Empty.008' || obj.name === 'Empty.009',
        basePos: mesh.position.clone(),
        baseQuat: mesh.quaternion.clone(),
        explodeVel: new THREE.Vector3(
          (Math.random() - 0.5) * 32,
          10 + Math.random() * 24,
          (Math.random() - 0.5) * 32
        ),
        explodeSpin: new THREE.Vector3(
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10,
          (Math.random() - 0.5) * 10
        ),
      };
      trollAnchor.add(mesh);
      if (isHead) trollHeadParts.push(mesh);
      else trollBodyParts.push(mesh);
      continue;
    }

    if (obj.name === 'brillo.001') {
      const geom = makeQuadFromBounds(obj.bounds);
      const mat = new THREE.MeshBasicMaterial({
        map: brilloTex,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.92,
        fog: false,
      });
      brilloMesh = new THREE.Mesh(geom, mat);
      applyTransform(brilloMesh, obj.transform);
      brilloMesh.renderOrder = 20;
      scene.add(brilloMesh);
      continue;
    }

    if (obj.name === 'ff}.001') {
      heroCloudData = obj;
      continue;
    }

    if (obj.name === 'Empty.018' || obj.name === 'efecto' || obj.name === 'holaa') {
      const geom = obj.bounds
        ? makeQuadFromBounds(obj.bounds)
        : new THREE.PlaneGeometry(obj.size || 5.0, obj.size || 5.0);
      const mat = new THREE.MeshBasicMaterial({
        map: lightRayTex,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        opacity: 0.16,
        fog: false,
      });
      const rayMesh = new THREE.Mesh(geom, mat);
      applyTransform(rayMesh, obj.transform);
      rayMesh.renderOrder = 18;
      scene.add(rayMesh);
      lightRays.push(rayMesh);
    }
  }

  // Background manager (supports live switching between 'xp' and classic 'snow')
  let bgState = null;
  let bgDisposables = [];
  let cachedBlissTex = blissTex;
  let cachedClassicTextures = null;
  let activeSwitchToken = 0;

  async function buildXpBackground(disposables) {
    return buildWindowsXpBackground(scene, disposables, cachedBlissTex);
  }

  async function buildClassicSnowBackground(disposables) {
    if (!cachedClassicTextures) {
      const [envTex, cloudTex] = await Promise.all([
        loadTex('snowy_park_env.jpg', true),
        loadTex('cloud.png'),
      ]);
      cachedClassicTextures = { envTex, cloudTex };
    }
    const { envTex, cloudTex } = cachedClassicTextures;
    const group = new THREE.Group();
    const clouds = [];

    const skyGeo = new THREE.SphereGeometry(175, 28, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: envTex,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    skyDome.rotation.y = Math.PI * 0.62;
    group.add(skyDome);
    disposables.push(skyGeo, skyMat);

    scene.fog = new THREE.FogExp2(0xd5dfea, 0.0072);

    const floorTex = createSnowFloorTexture();
    const floorGeo = new THREE.PlaneGeometry(150, 150);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshBasicMaterial({
      map: floorTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.set(0, -10.2, -5);
    group.add(floorMesh);
    disposables.push(floorTex, floorGeo, floorMat);

    if (heroCloudData) {
      const geom = makeQuadFromBounds(heroCloudData.bounds);
      const mat = new THREE.MeshBasicMaterial({
        map: cloudTex,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.94,
      });
      const heroCloud = new THREE.Mesh(geom, mat);
      applyTransform(heroCloud, heroCloudData.transform);
      heroCloud.renderOrder = 15;
      heroCloud.userData = { basePos: heroCloud.position.clone(), phase: 0 };
      group.add(heroCloud);
      clouds.push(heroCloud);
      disposables.push(geom, mat);
    }

    const extraCloudPlacements = [
      { pos: [-19, -4.5, -12], rotY: 0.7, scale: [2.4, 2.4, 2.4] },
      { pos: [21, -3.5, 10], rotY: -0.9, scale: [2.8, 2.6, 2.6] },
      { pos: [-11, -5.2, 18], rotY: 2.5, scale: [3.1, 2.8, 2.8] },
    ];
    extraCloudPlacements.forEach((cfg, idx) => {
      const geom = new THREE.PlaneGeometry(5, 3.24);
      const mat = new THREE.MeshBasicMaterial({
        map: cloudTex,
        side: THREE.DoubleSide,
        transparent: true,
        depthWrite: false,
        opacity: 0.8,
      });
      const m = new THREE.Mesh(geom, mat);
      m.position.set(cfg.pos[0], cfg.pos[1], cfg.pos[2]);
      m.rotation.y = cfg.rotY;
      m.scale.set(cfg.scale[0], cfg.scale[1], cfg.scale[2]);
      m.renderOrder = 14;
      m.userData = { basePos: m.position.clone(), phase: idx + 1.5 };
      group.add(m);
      clouds.push(m);
      disposables.push(geom, mat);
    });

    scene.add(group);
    return {
      group,
      update(elapsed) {
        for (const cl of clouds) {
          cl.position.x = cl.userData.basePos.x + Math.sin(elapsed * 0.25 + cl.userData.phase) * 1.1;
        }
      },
    };
  }

  function disposeBackground(stateObj, disposablesList) {
    if (stateObj && stateObj.group) {
      scene.remove(stateObj.group);
    }
    for (const item of disposablesList) {
      if (item && typeof item.dispose === 'function') {
        item.dispose();
      }
    }
  }

  async function setBackgroundVersion(version) {
    const token = ++activeSwitchToken;
    const nextDisposables = [];
    let nextState = null;

    if (version === 'snow') {
      nextState = await buildClassicSnowBackground(nextDisposables);
    } else {
      nextState = await buildXpBackground(nextDisposables);
    }

    if (token !== activeSwitchToken) {
      disposeBackground(nextState, nextDisposables);
      return;
    }

    disposeBackground(bgState, bgDisposables);
    bgState = nextState;
    bgDisposables = nextDisposables;
  }

  await setBackgroundVersion(initialVersion);

  // Invisible generous hit capsules/spheres parented to trollAnchor for reliable fast shooting
  const bodyHitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 6.2, 2.6),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  bodyHitMesh.position.set(0, -0.7, 0);
  bodyHitMesh.userData = { isTroll: true, isHead: false };
  trollAnchor.add(bodyHitMesh);

  const headHitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(1.75, 10, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  headHitMesh.position.set(-0.55, 3.75, 0.11);
  headHitMesh.userData = { isTroll: true, isHead: true };
  trollAnchor.add(headHitMesh);

  scene.add(trollRoot);

  // 3b. 3D House with bugged Roblox Bacon Hair crowd + Slenderman XP + Level 2 Steve
  const chaosDisposables = [];
  const houseAndShadow = buildHouseAndShadow(scene, chaosDisposables, { baconTex, blissTex, steveTex });

  // 4. First-Person Hand + Gun attached to Camera
  const weaponGroup = new THREE.Group();
  const aspect = 1024 / 863;
  const weaponHeight = 0.44;
  const weaponGeo = new THREE.PlaneGeometry(weaponHeight * aspect, weaponHeight);
  const weaponMat = new THREE.MeshBasicMaterial({
    map: handGunTex,
    transparent: true,
    alphaTest: 0.06,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const weaponMesh = new THREE.Mesh(weaponGeo, weaponMat);
  weaponMesh.renderOrder = 100;
  weaponGroup.add(weaponMesh);

  // Pink muzzle flash quad right over the gun barrel sights in hand_gun.png
  const flashGeo = new THREE.PlaneGeometry(0.24, 0.24);
  const flashMat = new THREE.MeshBasicMaterial({
    map: brilloTex,
    color: 0xff7be8,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
    fog: false,
  });
  const muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
  muzzleFlash.position.set(-0.105, 0.095, -0.02);
  muzzleFlash.renderOrder = 101;
  weaponGroup.add(muzzleFlash);

  // 3D world-space spawn anchor for the pink sparkle stream
  const muzzleAnchor = new THREE.Object3D();
  muzzleAnchor.position.set(-0.105, 0.095, -0.15);
  weaponGroup.add(muzzleAnchor);

  const WEAPON_BASE_POS = new THREE.Vector3(0.16, -0.16, -0.58);
  weaponGroup.position.copy(WEAPON_BASE_POS);
  camera.add(weaponGroup);
  scene.add(camera);

  return {
    trollRoot,
    trollAnchor,
    trollPivot: TROLL_PIVOT,
    trollBodyParts,
    trollHeadParts,
    trollMaterials,
    trollHeadMat,
    hitTargets: [headHitMesh, bodyHitMesh, ...trollHeadParts, ...trollBodyParts],
    houseAndShadow,
    brilloMesh,
    brilloImage: brilloTex.image,
    lightRays,
    weaponGroup,
    weaponBasePos: WEAPON_BASE_POS,
    muzzleFlash,
    muzzleFlashMat: flashMat,
    muzzleAnchor,
    camMeta,
    setBackgroundVersion,
    setRainbowVisibility(strength) {
      if (bgState && typeof bgState.setRainbowVisibility === 'function') {
        bgState.setRainbowVisibility(strength);
      }
    },
    setTrollCorruption(amount, elapsed = 0) {
      const a = THREE.MathUtils.clamp(amount, 0, 1);
      const swell = 1 + a * 0.34 + Math.sin(elapsed * 54) * a * 0.06;
      trollAnchor.scale.setScalar(swell);
      for (const mat of trollMaterials) {
        mat.color.setHex(0xffffff).lerp(new THREE.Color(0xff1228), a * 0.9);
      }
    },
    explodeStep(dt, progress = 1.0, hellStrength = 0.0, trollVelScale = 1.0, devilStrength = 0.0, camPos = null) {
      if (bgState && typeof bgState.stepDestruction === 'function') {
        bgState.stepDestruction(progress, dt, hellStrength, devilStrength, camPos);
      } else if (bgState && bgState.group) {
        bgState.group.rotation.y += dt * 4.5;
      }
      for (const part of [...trollHeadParts, ...trollBodyParts]) {
        part.position.addScaledVector(part.userData.explodeVel, dt * trollVelScale);
        part.rotation.x += part.userData.explodeSpin.x * dt;
        part.rotation.y += part.userData.explodeSpin.y * dt;
        part.rotation.z += part.userData.explodeSpin.z * dt;
      }
    },
    resetExplosion() {
      if (bgState && typeof bgState.resetDestruction === 'function') {
        bgState.resetDestruction();
      } else if (bgState && bgState.group) {
        bgState.group.rotation.set(0, 0, 0);
        bgState.group.scale.set(1, 1, 1);
      }
      trollAnchor.scale.setScalar(1);
      for (const mat of trollMaterials) {
        mat.color.setHex(0xffffff);
      }
      for (const part of [...trollHeadParts, ...trollBodyParts]) {
        part.position.copy(part.userData.basePos);
        part.quaternion.copy(part.userData.baseQuat);
      }
      trollRoot.position.copy(TROLL_PIVOT);
      trollRoot.rotation.set(0, 0, 0);
      trollRoot.scale.set(1, 1, 1);
    },
    updateBackground(elapsed, cam) {
      if (bgState && typeof bgState.update === 'function') {
        bgState.update(elapsed, cam);
      }
    },
  };
}
