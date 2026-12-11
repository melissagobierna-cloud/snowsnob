import * as THREE from 'three';

const CROWD_COUNT = 26;
const RUNNER_START_INDEX = 17; // 0..16 bug/clip inside small house; 17..25 escape & run around world

const XP_GLITTER_VERTEX = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalW = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const XP_GLITTER_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uHitFlash;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNormalW;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 base = texture2D(uMap, vUv).rgb;

    // Brighten Bliss texture slightly + soft rim glow for 3D Slenderman readability
    float rim = 1.0 - abs(vNormalW.y) * 0.35;
    vec3 col = base * (1.05 + 0.2 * rim);

    // Animated sparkling glitter ("brillantina") across the 3D body
    vec3 cellA = floor(vWorldPos * 16.0);
    vec3 cellB = floor(vWorldPos * 29.0 + 7.3);
    float randA = hash31(cellA);
    float randB = hash31(cellB);

    float twinkleA = pow(max(0.0, sin(uTime * 11.0 + randA * 62.83)), 10.0) * step(0.84, randA);
    float twinkleB = pow(max(0.0, sin(uTime * 15.0 + randB * 62.83)), 12.0) * step(0.88, randB);

    vec3 glitterColA = mix(vec3(1.0, 0.96, 0.72), vec3(0.75, 0.98, 1.0), fract(randA * 17.0));
    vec3 glitterColB = mix(vec3(1.0, 0.75, 0.95), vec3(1.0, 1.0, 1.0), fract(randB * 23.0));

    col += glitterColA * twinkleA * 1.45 + glitterColB * twinkleB * 1.35;

    // Subtle iridescent shimmer band
    float sheen = 0.08 * sin(vWorldPos.y * 5.0 - uTime * 3.5);
    col += vec3(0.18, 0.22, 0.28) * max(0.0, sheen);

    // White hit flash when shot
    col = mix(col, vec3(1.0), clamp(uHitFlash, 0.0, 1.0));

    gl_FragColor = vec4(col, 1.0);
  }
`;

function createXpGlitterMaterial(blissTex, timeUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: blissTex },
      uTime: timeUniform,
      uHitFlash: { value: 0.0 },
    },
    vertexShader: XP_GLITTER_VERTEX,
    fragmentShader: XP_GLITTER_FRAGMENT,
  });
}

/**
 * Builds:
 * 1) A compact 3D house where Bacon Hair characters clip/bug through walls & door,
 *    with several escaping to sprint around the Bliss world.
 * 2) A tall lanky human-proportioned Slenderman XP with glittery Windows XP Bliss
 *    texture that flanks behind the player's back to punch them and reacts to shots.
 */
export function buildHouseAndShadow(scene, disposables, { baconTex, blissTex, steveTex }) {
  const root = new THREE.Group();
  const timeUniform = { value: 0 };

  // =========================================================================
  // 1. SMALLER 3D HOUSE (placed clearly on left meadow, scale 0.56)
  // =========================================================================
  const housePos = new THREE.Vector3(-14.5, -10.2, -5.5);
  const houseRotY = 0.85;
  const houseScale = 0.56;

  const houseGroup = new THREE.Group();
  houseGroup.position.copy(housePos);
  houseGroup.rotation.y = houseRotY;
  houseGroup.scale.setScalar(houseScale);

  const wallMat = new THREE.MeshBasicMaterial({ color: 0xf4e8d1 });
  const trimMat = new THREE.MeshBasicMaterial({ color: 0x8b5a2b });
  const roofMat = new THREE.MeshBasicMaterial({ color: 0xc23b2b });
  const darkIntMat = new THREE.MeshBasicMaterial({ color: 0x090b12 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0x9be2ff });
  disposables.push(wallMat, trimMat, roofMat, darkIntMat, winMat);

  const addBox = (w, h, d, x, y, z, mat, parent = houseGroup) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    disposables.push(geo);
    return mesh;
  };

  // Floor slab & porch step
  addBox(8.6, 0.3, 8.6, 0, 0.15, 0, trimMat);
  addBox(3.4, 0.24, 1.4, 0, 0.12, 4.9, trimMat);

  // Back, left, and right walls
  addBox(8.2, 5.6, 0.45, 0, 2.95, -3.9, wallMat);
  addBox(0.45, 5.6, 8.2, -3.9, 2.95, 0, wallMat);
  addBox(0.45, 5.6, 8.2, 3.9, 2.95, 0, wallMat);

  // Front wall with open doorway
  addBox(2.9, 5.6, 0.45, -2.65, 2.95, 3.9, wallMat);
  addBox(2.9, 5.6, 0.45, 2.65, 2.95, 3.9, wallMat);
  addBox(2.4, 1.85, 0.45, 0, 4.82, 3.9, wallMat);
  addBox(0.18, 3.9, 0.62, -1.15, 2.05, 3.95, trimMat);
  addBox(0.18, 3.9, 0.62, 1.15, 2.05, 3.95, trimMat);
  addBox(2.48, 0.22, 0.62, 0, 3.95, 3.95, trimMat);

  // Dark interior
  addBox(7.4, 5.3, 7.2, 0, 2.8, -0.2, darkIntMat);

  // Windows
  addBox(1.4, 1.4, 0.12, -2.65, 3.4, 4.14, winMat);
  addBox(1.4, 1.4, 0.12, 2.65, 3.4, 4.14, winMat);
  addBox(0.12, 1.5, 1.6, 4.14, 3.4, 0.4, winMat);

  // Pitched pyramid roof + chimney
  const roofGeo = new THREE.ConeGeometry(6.7, 3.6, 4);
  const roofMesh = new THREE.Mesh(roofGeo, roofMat);
  roofMesh.position.set(0, 7.55, 0);
  roofMesh.rotation.y = Math.PI * 0.25;
  houseGroup.add(roofMesh);
  disposables.push(roofGeo);
  addBox(1.0, 2.3, 1.0, -2.2, 7.8, -1.5, trimMat);

  // Hitbox around the small house so shooting it scatters the bugged crowd
  const doorHitGeo = new THREE.BoxGeometry(8.8, 7.2, 9.2);
  const doorHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const doorHitMesh = new THREE.Mesh(doorHitGeo, doorHitMat);
  doorHitMesh.position.set(0, 3.4, 0.5);
  doorHitMesh.userData = { isCrowd: true };
  houseGroup.add(doorHitMesh);
  disposables.push(doorHitGeo, doorHitMat);

  // Record every visible house piece so the world explosion shatters the house apart!
  const housePieces = [];
  for (const child of houseGroup.children) {
    if (child === doorHitMesh) continue;
    const angle = Math.random() * Math.PI * 2;
    const speed = 14 + Math.random() * 22;
    housePieces.push({
      mesh: child,
      basePos: child.position.clone(),
      baseRot: child.rotation.clone(),
      vx: Math.cos(angle) * speed,
      vy: 10 + Math.random() * 20,
      vz: Math.sin(angle) * speed,
      rx: (Math.random() - 0.5) * 9,
      rz: (Math.random() - 0.5) * 9,
    });
  }

  root.add(houseGroup);

  // =========================================================================
  // 2. BACON HAIR CROWD: CLIPPING/BUGGING THROUGH HOUSE + WORLD RUNNERS
  // =========================================================================
  const charGeo = new THREE.PlaneGeometry(1.35, 1.65);
  const charMat = new THREE.MeshBasicMaterial({
    map: baconTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    fog: false,
  });
  const crowdMesh = new THREE.InstancedMesh(charGeo, charMat, CROWD_COUNT);
  crowdMesh.renderOrder = 18;
  crowdMesh.frustumCulled = false;
  root.add(crowdMesh);
  disposables.push(charGeo, charMat, crowdMesh);

  const cosH = Math.cos(houseRotY);
  const sinH = Math.sin(houseRotY);
  const localToWorldXZ = (lx, lz) => ({
    x: housePos.x + lx * cosH + lz * sinH,
    z: housePos.z - lx * sinH + lz * cosH,
  });

  const agents = [];
  for (let i = 0; i < CROWD_COUNT; i++) {
    const isRunner = i >= RUNNER_START_INDEX;
    const angle = Math.random() * Math.PI * 2;
    const startLocalX = (Math.random() - 0.5) * 4.4;
    const startLocalZ = (Math.random() - 0.5) * 4.4;
    const wp = localToWorldXZ(startLocalX, startLocalZ);

    // House-bugged Bacons clip right through walls, doorway, and corners!
    const wallTargets = [
      { lx: 2.25, lz: (Math.random() - 0.5) * 3.6 },
      { lx: -2.25, lz: (Math.random() - 0.5) * 3.6 },
      { lx: (Math.random() - 0.5) * 1.4, lz: 2.2 },
      { lx: (Math.random() - 0.5) * 3.8, lz: -2.2 },
    ];
    const wt = wallTargets[i % wallTargets.length];
    const worldTarget = localToWorldXZ(wt.lx, wt.lz);

    agents.push({
      isRunner,
      x: wp.x,
      y: -9.35,
      z: wp.z,
      vx: isRunner ? Math.cos(angle) * 6.5 : 0,
      vy: 0,
      vz: isRunner ? Math.sin(angle) * 6.5 : 0,
      jamX: worldTarget.x,
      jamY: -9.35 + (i % 3) * 0.55,
      jamZ: worldTarget.z,
      runAngle: angle,
      runSpeed: 5.5 + Math.random() * 4.2,
      turnTimer: 1.5 + Math.random() * 3.0,
      glitchSeed: Math.random() * 100,
      spinVel: (Math.random() - 0.5) * 18,
      rotY: angle,
      rotZ: 0,
    });
  }

  // =========================================================================
  // 3. LANKY HUMAN SLENDERMAN XP (HALF HEIGHT, HALF THICKNESS, GLITTERY XP)
  // =========================================================================
  const SLENDER_SCALE_X = 0.25;
  const SLENDER_SCALE_Y = 0.5;
  const slenderGroup = new THREE.Group();
  slenderGroup.position.set(14.0, -10.2, 8.0);
  slenderGroup.scale.set(SLENDER_SCALE_X, SLENDER_SCALE_Y, SLENDER_SCALE_X);

  const xpGlitterMat = createXpGlitterMaterial(blissTex, timeUniform);
  const shadowAuraMat = new THREE.MeshBasicMaterial({
    color: 0x050508,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  disposables.push(xpGlitterMat, shadowAuraMat);

  // Ground shadow disc
  const gShadowGeo = new THREE.CircleGeometry(1.35, 16);
  gShadowGeo.rotateX(-Math.PI / 2);
  const gShadow = new THREE.Mesh(gShadowGeo, shadowAuraMat);
  gShadow.position.y = 0.04;
  slenderGroup.add(gShadow);
  disposables.push(gShadowGeo);

  const slenderBody = new THREE.Group();
  slenderGroup.add(slenderBody);

  // Tailored Slenderman Suit Torso: broad sharp shoulders, tapered waist, flared coattails, tie & tendrils
  const torsoGeo = new THREE.CylinderGeometry(0.46, 0.27, 2.1, 10);
  const torso = new THREE.Mesh(torsoGeo, xpGlitterMat);
  torso.position.y = 3.78;
  torso.scale.set(1.22, 1.0, 0.56);
  slenderBody.add(torso);
  disposables.push(torsoGeo);

  // Broad suit shoulders
  const shoulderBarGeo = new THREE.BoxGeometry(1.52, 0.28, 0.52);
  const shoulderBar = new THREE.Mesh(shoulderBarGeo, xpGlitterMat);
  shoulderBar.position.y = 4.72;
  slenderBody.add(shoulderBar);
  disposables.push(shoulderBarGeo);

  // Flared suit coattails at hips
  const coattailGeo = new THREE.BoxGeometry(0.86, 0.92, 0.42);
  const coattail = new THREE.Mesh(coattailGeo, xpGlitterMat);
  coattail.position.set(0, 2.38, -0.05);
  coattail.rotation.x = 0.08;
  slenderBody.add(coattail);
  disposables.push(coattailGeo);

  // White shirt V-collar & dark Slenderman tie down front chest
  const shirtMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, fog: false });
  const tieMat = new THREE.MeshBasicMaterial({ color: 0x080a10, fog: false });
  const shirtGeo = new THREE.BoxGeometry(0.28, 0.72, 0.06);
  const tieGeo = new THREE.BoxGeometry(0.13, 1.38, 0.08);
  const shirtChest = new THREE.Mesh(shirtGeo, shirtMat);
  shirtChest.position.set(0, 4.44, 0.25);
  const tie = new THREE.Mesh(tieGeo, tieMat);
  tie.position.set(0, 4.02, 0.27);
  slenderBody.add(shirtChest, tie);
  disposables.push(shirtMat, tieMat, shirtGeo, tieGeo);

  // Long thin neck + eerie tilted blank oval head
  const neckGeo = new THREE.CylinderGeometry(0.12, 0.15, 0.52, 8);
  const neck = new THREE.Mesh(neckGeo, xpGlitterMat);
  neck.position.y = 5.04;
  slenderBody.add(neck);
  disposables.push(neckGeo);

  const headGeo = new THREE.SphereGeometry(0.42, 14, 12);
  const head = new THREE.Mesh(headGeo, xpGlitterMat);
  head.position.y = 5.66;
  head.scale.set(0.82, 1.32, 0.88);
  head.rotation.z = 0.09; // Classic eerie Slenderman head tilt
  slenderBody.add(head);
  disposables.push(headGeo);

  // Extra-long lanky suit arms + splayed 4-fingered claw hands
  const upperArmGeo = new THREE.CylinderGeometry(0.115, 0.09, 1.65, 8);
  const foreArmGeo = new THREE.CylinderGeometry(0.09, 0.068, 1.68, 8);
  const palmGeo = new THREE.BoxGeometry(0.2, 0.24, 0.12);
  const fingerGeo = new THREE.CylinderGeometry(0.024, 0.012, 0.42, 6);
  disposables.push(upperArmGeo, foreArmGeo, palmGeo, fingerGeo);

  const makeSlenderArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.72, 4.72, 0);

    const upper = new THREE.Mesh(upperArmGeo, xpGlitterMat);
    upper.position.y = -0.8;

    const elbow = new THREE.Group();
    elbow.position.y = -1.58;
    elbow.rotation.x = -0.22;

    const fore = new THREE.Mesh(foreArmGeo, xpGlitterMat);
    fore.position.y = -0.82;

    const hand = new THREE.Group();
    hand.position.set(0, -1.68, 0.03);
    const palm = new THREE.Mesh(palmGeo, xpGlitterMat);
    hand.add(palm);

    // 4 elongated splayed Slenderman claw fingers
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Mesh(fingerGeo, xpGlitterMat);
      const spread = (f - 1.5) * 0.16;
      finger.position.set(spread * 0.35, -0.28, 0.02);
      finger.rotation.z = -spread;
      finger.rotation.x = 0.25;
      hand.add(finger);
    }

    elbow.add(fore, hand);
    shoulder.add(upper, elbow);
    slenderBody.add(shoulder);
    return { shoulder, elbow };
  };
  const leftArm = makeSlenderArm(-1);
  const rightArm = makeSlenderArm(1);

  // Super-long spindly legs
  const legGeo = new THREE.CylinderGeometry(0.145, 0.095, 2.75, 8);
  disposables.push(legGeo);
  const makeSlenderLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.23, 2.6, 0);
    const legMesh = new THREE.Mesh(legGeo, xpGlitterMat);
    legMesh.position.y = -1.35;
    hip.add(legMesh);
    slenderBody.add(hip);
    return hip;
  };
  const leftLeg = makeSlenderLeg(-1);
  const rightLeg = makeSlenderLeg(1);

  // Hitboxes for shooting Slenderman XP (sized to stay fair at thin scale)
  const slenderBodyHitGeo = new THREE.BoxGeometry(3.4, 5.2, 3.2);
  const slenderHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const slenderBodyHit = new THREE.Mesh(slenderBodyHitGeo, slenderHitMat);
  slenderBodyHit.position.y = 2.6;
  slenderBodyHit.userData = { isShadow: true, isShadowHead: false };

  const slenderHeadHitGeo = new THREE.SphereGeometry(1.4, 10, 8);
  const slenderHeadHit = new THREE.Mesh(slenderHeadHitGeo, slenderHitMat);
  slenderHeadHit.position.y = 5.65;
  slenderHeadHit.userData = { isShadow: true, isShadowHead: true };

  slenderGroup.add(slenderBodyHit, slenderHeadHit);
  disposables.push(slenderBodyHitGeo, slenderHeadHitGeo, slenderHitMat);

  root.add(slenderGroup);

  // =========================================================================
  // 4. MINECRAFT STEVE (appears walking around the world in Level 2!)
  // =========================================================================
  const steveGroup = new THREE.Group();
  steveGroup.position.set(10.0, -10.2, 6.0);
  steveGroup.visible = false;

  const steveAspect = 293 / 360;
  const steveHeight = 3.1;
  const steveGeo = new THREE.PlaneGeometry(steveHeight * steveAspect, steveHeight);
  const steveMat = new THREE.MeshBasicMaterial({
    map: steveTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    fog: false,
  });
  const steveMesh = new THREE.Mesh(steveGeo, steveMat);
  steveMesh.position.y = steveHeight * 0.5;
  steveMesh.renderOrder = 19;

  const steveShadowGeo = new THREE.CircleGeometry(1.05, 14);
  steveShadowGeo.rotateX(-Math.PI / 2);
  const steveShadow = new THREE.Mesh(steveShadowGeo, shadowAuraMat);
  steveShadow.position.y = 0.04;

  const steveHitGeo = new THREE.BoxGeometry(2.2, 3.2, 1.4);
  const steveHit = new THREE.Mesh(steveHitGeo, slenderHitMat);
  steveHit.position.y = steveHeight * 0.5;
  steveHit.userData = { isSteve: true };
  steveHit.visible = false;

  steveGroup.add(steveMesh, steveShadow, steveHit);
  root.add(steveGroup);
  disposables.push(steveGeo, steveMat, steveShadowGeo, steveHitGeo);

  const steveState = {
    walkAngle: 0.4,
    hopPhase: 0,
    jumpVel: 0,
    jumpOffset: 0,
    turnTimer: 2.8,
    dirAngle: 1.2,
  };

  scene.add(root);

  const slenderState = {
    hp: 60,
    maxHp: 60,
    spawnTimer: 2.2,
    respawnTimer: 0,
    active: false,
    walkPhase: 0,
    punchTimer: 0,
    punchCooldown: 1.2,
    punchSide: 1,
    punchHitApplied: false,
    stunTimer: 0,
    hitFlash: 0,
    approachAngle: Math.PI * 0.65,
    angleTimer: 5.5,
    knockback: new THREE.Vector3(),
  };

  const dummy = new THREE.Object3D();
  const tmpTarget = new THREE.Vector3();
  const tmpMove = new THREE.Vector3();

  function setSlenderHitboxes(enabled) {
    slenderBodyHit.visible = enabled;
    slenderHeadHit.visible = enabled;
  }

  function spawnSlenderAhead(cameraPos, playerYaw) {
    const offset = (Math.random() - 0.5) * 1.5; // Random arc ahead of the player
    const distAhead = 12 + Math.random() * 8;
    const angle = playerYaw + offset;
    const sx = THREE.MathUtils.clamp(cameraPos.x - Math.sin(angle) * distAhead, -31, 31);
    const sz = THREE.MathUtils.clamp(cameraPos.z - Math.cos(angle) * distAhead, -31, 31);
    slenderGroup.position.set(sx, -10.2, sz);
    slenderGroup.scale.set(SLENDER_SCALE_X, SLENDER_SCALE_Y, SLENDER_SCALE_X);
    slenderState.hp = slenderState.maxHp;
    slenderState.active = true;
    slenderState.stunTimer = 0;
    slenderState.punchTimer = 0;
    slenderState.approachAngle = (Math.random() - 0.5) * 1.4;
    slenderState.angleTimer = 3.5 + Math.random() * 3.0;
    slenderState.knockback.set(0, 0, 0);
    slenderGroup.visible = true;
    setSlenderHitboxes(true);
  }

  function reset() {
    houseGroup.position.copy(housePos);
    houseGroup.rotation.set(0, houseRotY, 0);
    houseGroup.scale.setScalar(houseScale);
    for (const p of housePieces) {
      p.mesh.position.copy(p.basePos);
      p.mesh.rotation.copy(p.baseRot);
    }
    slenderState.hp = slenderState.maxHp;
    slenderState.spawnTimer = 2.2;
    slenderState.respawnTimer = 0;
    slenderState.active = false;
    slenderState.punchTimer = 0;
    slenderState.punchCooldown = 1.2;
    slenderState.punchHitApplied = false;
    slenderState.stunTimer = 0;
    slenderState.hitFlash = 0;
    slenderState.knockback.set(0, 0, 0);
    slenderGroup.position.set(14.0, -10.2, 8.0);
    slenderGroup.rotation.set(0, 0, 0);
    slenderGroup.scale.set(SLENDER_SCALE_X, SLENDER_SCALE_Y, SLENDER_SCALE_X);
    slenderGroup.visible = false;
    setSlenderHitboxes(false);
    steveGroup.position.set(10.0, -10.2, 6.0);
    steveGroup.rotation.set(0, 0, 0);
    steveMesh.rotation.set(0, 0, 0);
    steveState.jumpVel = 0;
    steveState.jumpOffset = 0;
    steveState.dirAngle = 1.2;
  }

  function bounceSteve() {
    steveState.jumpVel = 9.5;
    steveState.dirAngle += (Math.random() < 0.5 ? -1 : 1) * 1.4;
  }

  function explodeStep(dt) {
    for (const p of housePieces) {
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rx * dt;
      p.mesh.rotation.z += p.rz * dt;
    }
    slenderGroup.position.y += 26 * dt;
    slenderGroup.rotation.y += 11 * dt;
    slenderGroup.rotation.x -= 6 * dt;
    if (steveGroup.visible) {
      steveGroup.position.y += 20 * dt;
      steveGroup.position.x += 14 * dt;
      steveGroup.rotation.z -= 7 * dt;
    }
    for (const a of agents) {
      a.y += 28 * dt;
      a.x += (Math.random() - 0.5) * 48 * dt;
      a.z += (Math.random() - 0.5) * 48 * dt;
    }
  }

  function scatterCrowd() {
    for (const a of agents) {
      a.vy += 5.5 + Math.random() * 5.0;
      if (!a.isRunner) {
        a.vx += (Math.random() - 0.5) * 6.0;
        a.vz += (Math.random() - 0.5) * 6.0;
      }
    }
  }

  /**
   * Damages and knocks back Slenderman XP when shot by the player.
   * Returns { hitPointWorld, defeated, hp, maxHp }.
   */
  function hitSlender(rayDir, isHeadshot) {
    if (!slenderState.active) return { defeated: false, hp: 0, maxHp: slenderState.maxHp };
    const dmg = isHeadshot ? 45 : 25;
    slenderState.hp = Math.max(0, slenderState.hp - dmg);
    slenderState.hitFlash = 0.14;
    slenderState.stunTimer = 0.42;
    slenderState.punchTimer = 0; // Interrupt windup punch!
    slenderState.knockback.addScaledVector(rayDir, isHeadshot ? 8.5 : 6.2);
    slenderState.knockback.y = 0;

    let defeated = false;
    if (slenderState.hp <= 0) {
      defeated = true;
      slenderState.active = false;
      slenderState.respawnTimer = 6.5;
      slenderGroup.visible = false;
      setSlenderHitboxes(false);
    }
    return {
      defeated,
      hp: slenderState.hp,
      maxHp: slenderState.maxHp,
      worldPos: slenderGroup.position.clone().add(new THREE.Vector3(0, 3.2, 0)),
    };
  }

  function updateCrowd(dt, elapsed) {
    for (let i = 0; i < CROWD_COUNT; i++) {
      const a = agents[i];

      if (a.isRunner) {
        // Escaped Bacons sprint around the Bliss meadow!
        a.turnTimer -= dt;
        if (a.turnTimer <= 0) {
          a.runAngle += (Math.random() - 0.5) * 2.2;
          a.turnTimer = 1.2 + Math.random() * 2.5;
        }
        const horiz = Math.hypot(a.x, a.z);
        if (horiz > 33) {
          a.runAngle = Math.atan2(-a.z, -a.x) + (Math.random() - 0.5) * 0.7;
        }
        a.vx = Math.cos(a.runAngle) * a.runSpeed;
        a.vz = Math.sin(a.runAngle) * a.runSpeed;
        a.x += a.vx * dt;
        a.z += a.vz * dt;
        a.vy -= 18 * dt;
        a.y += a.vy * dt;
        if (a.y < -9.35) {
          a.y = -9.35;
          a.vy = 2.4 + Math.random() * 1.4; // Bouncy frantic sprint hop
        }
        a.rotY = Math.atan2(a.vx, a.vz);
        a.rotZ = Math.sin(elapsed * 16 + a.glitchSeed) * 0.24;
      } else {
        // House-bugged Bacons clip right through walls & doorframe!
        const dx = a.jamX - a.x;
        const dy = a.jamY - a.y;
        const dz = a.jamZ - a.z;
        a.vx += (dx * 6.5 + (Math.random() - 0.5) * 26) * dt;
        a.vy += (dy * 10.0 + (Math.random() - 0.5) * 22 - 11) * dt;
        a.vz += (dz * 6.5 + (Math.random() - 0.5) * 26) * dt;

        a.x += a.vx * dt;
        a.y += a.vy * dt;
        a.z += a.vz * dt;
        a.vx *= Math.max(0, 1 - dt * 5);
        a.vz *= Math.max(0, 1 - dt * 5);

        if (a.y < -9.45) {
          a.y = -9.45;
          a.vy = Math.abs(a.vy) * 0.45 + Math.random() * 1.6;
        }
        if (a.y > -6.6) {
          a.y = -6.6;
          a.vy = -2.0;
        }
        a.rotY += a.spinVel * dt;
        a.rotZ = Math.sin(elapsed * 30 + a.glitchSeed) * 0.55;
      }

      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(
        a.isRunner ? 0.12 : Math.sin(elapsed * 24 + a.glitchSeed) * 0.28,
        a.rotY,
        a.rotZ
      );
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      crowdMesh.setMatrixAt(i, dummy.matrix);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
  }

  function updateSlender(dt, elapsed, mode, cameraPos, playerYaw, onPlayerPunched) {
    timeUniform.value = elapsed;

    if (mode !== 'playing') {
      slenderGroup.visible = mode === 'menu' ? true : slenderState.active;
      if (mode === 'menu') {
        slenderGroup.position.set(13.5, -10.2, -3.5);
        slenderGroup.lookAt(0, -10.2, 0);
        leftArm.shoulder.rotation.x = Math.sin(elapsed * 2.2) * 0.2;
        rightArm.shoulder.rotation.x = -Math.sin(elapsed * 2.2) * 0.2;
        xpGlitterMat.uniforms.uHitFlash.value = 0;
      }
      return;
    }

    // Handle initial spawn / post-defeat respawn randomly AHEAD of player
    if (!slenderState.active) {
      if (slenderState.respawnTimer > 0) {
        slenderState.respawnTimer -= dt;
        if (slenderState.respawnTimer <= 0) {
          spawnSlenderAhead(cameraPos, playerYaw);
        }
        return;
      }
      slenderState.spawnTimer -= dt;
      if (slenderState.spawnTimer <= 0) {
        spawnSlenderAhead(cameraPos, playerYaw);
      }
      return;
    }

    if (slenderState.hitFlash > 0) {
      slenderState.hitFlash = Math.max(0, slenderState.hitFlash - dt);
    }
    xpGlitterMat.uniforms.uHitFlash.value = slenderState.hitFlash / 0.14;

    if (slenderState.stunTimer > 0) {
      slenderState.stunTimer -= dt;
    }

    // Apply shot knockback
    slenderState.knockback.multiplyScalar(Math.max(0, 1 - dt * 5.5));
    slenderGroup.position.addScaledVector(slenderState.knockback, dt);
    slenderGroup.position.y = -10.2;

    const fwdX = -Math.sin(playerYaw);
    const fwdZ = -Math.cos(playerYaw);
    const relX = slenderGroup.position.x - cameraPos.x;
    const relZ = slenderGroup.position.z - cameraPos.z;
    const dist = Math.hypot(relX, relZ);
    const invDist = dist > 0.001 ? 1 / dist : 1;
    const frontDot = (relX * invDist) * fwdX + (relZ * invDist) * fwdZ;

    // If he fell behind while player moved around, pop up ahead in a new random spot!
    if (frontDot < -0.35 && dist > 11.5 && slenderState.punchTimer <= 0) {
      spawnSlenderAhead(cameraPos, playerYaw);
      return;
    }

    // Always face the player
    if (dist > 0.001) {
      slenderGroup.rotation.y = Math.atan2(-relX, -relZ);
    }

    if (slenderState.punchCooldown > 0) {
      slenderState.punchCooldown -= dt;
    }

    if (
      slenderState.stunTimer <= 0 &&
      slenderState.punchTimer <= 0 &&
      dist < 3.45 &&
      slenderState.punchCooldown <= 0
    ) {
      slenderState.punchTimer = 0.46;
      slenderState.punchSide *= -1;
      slenderState.punchHitApplied = false;
    }

    // Approach from random front/diagonal angles instead of lurking behind
    slenderState.angleTimer -= dt;
    if (slenderState.angleTimer <= 0) {
      slenderState.approachAngle = (Math.random() - 0.5) * 1.65;
      slenderState.angleTimer = 3.5 + Math.random() * 3.0;
    }

    if (slenderState.stunTimer <= 0 && slenderState.punchTimer <= 0) {
      const targetAngle = playerYaw + slenderState.approachAngle;
      const offsetRadius = dist > 6.5 ? 3.2 : 1.7;
      tmpTarget.set(
        cameraPos.x - Math.sin(targetAngle) * offsetRadius,
        -10.2,
        cameraPos.z - Math.cos(targetAngle) * offsetRadius
      );

      tmpMove.subVectors(tmpTarget, slenderGroup.position);
      tmpMove.y = 0;
      const moveDist = tmpMove.length();
      if (moveDist > 0.2) {
        const speed = 5.4;
        tmpMove.divideScalar(moveDist);
        slenderGroup.position.addScaledVector(tmpMove, speed * dt);
        slenderState.walkPhase += dt * 9.0;
      } else {
        slenderState.walkPhase += dt * 3.0;
      }
    }

    // Clamp inside meadow
    const horizLen = Math.hypot(slenderGroup.position.x, slenderGroup.position.z);
    if (horizLen > 35) {
      const s = 35 / horizLen;
      slenderGroup.position.x *= s;
      slenderGroup.position.z *= s;
    }

    // Lanky stride animation
    const stride = slenderState.stunTimer > 0 ? 0 : Math.sin(slenderState.walkPhase) * 0.62;
    leftLeg.rotation.x = stride;
    rightLeg.rotation.x = -stride;
    slenderBody.position.y = Math.abs(Math.sin(slenderState.walkPhase)) * 0.14;
    slenderBody.rotation.x = slenderState.stunTimer > 0 ? -0.28 : 0.14; // Stagger backward when shot!

    // Long lanky punch from behind!
    if (slenderState.punchTimer > 0) {
      slenderState.punchTimer -= dt;
      const p = 1 - Math.max(0, slenderState.punchTimer) / 0.46;
      const activeArm = slenderState.punchSide > 0 ? rightArm : leftArm;
      const idleArm = slenderState.punchSide > 0 ? leftArm : rightArm;

      let swingX = 0;
      if (p < 0.34) {
        swingX = (p / 0.34) * 0.9;
      } else if (p < 0.68) {
        const s = (p - 0.34) / 0.34;
        swingX = THREE.MathUtils.lerp(0.9, -1.75, s);
        if (s >= 0.45 && !slenderState.punchHitApplied) {
          slenderState.punchHitApplied = true;
          if (dist < 3.9 && onPlayerPunched) {
            onPlayerPunched(new THREE.Vector3(-relX * invDist, 0, -relZ * invDist));
          }
          slenderState.punchCooldown = 1.85;
        }
      } else {
        const r = (p - 0.68) / 0.32;
        swingX = THREE.MathUtils.lerp(-1.75, 0, r);
      }

      activeArm.shoulder.rotation.x = swingX;
      activeArm.elbow.rotation.x = p < 0.68 ? -0.1 : -0.3;
      idleArm.shoulder.rotation.x = 0.25;
      slenderBody.rotation.y = slenderState.punchSide * (p < 0.68 ? 0.32 : 0.06);
    } else {
      leftArm.shoulder.rotation.x = -stride * 0.72;
      rightArm.shoulder.rotation.x = stride * 0.72;
      leftArm.shoulder.rotation.z = 0.1;
      rightArm.shoulder.rotation.z = -0.1;
      leftArm.elbow.rotation.x = -0.25;
      rightArm.elbow.rotation.x = -0.25;
      slenderBody.rotation.y = 0;
    }
  }

  function updateSteve(dt, elapsed, wave, mode, cameraPos) {
    const show = wave >= 2 && mode !== 'menu';
    steveGroup.visible = show;
    steveHit.visible = show && mode === 'playing';
    if (!show || mode !== 'playing') return;

    steveState.turnTimer -= dt;
    if (steveState.turnTimer <= 0) {
      steveState.dirAngle += (Math.random() - 0.5) * 1.9;
      steveState.turnTimer = 2.0 + Math.random() * 2.5;
    }

    const r = Math.hypot(steveGroup.position.x, steveGroup.position.z);
    if (r > 24) {
      steveState.dirAngle = Math.atan2(-steveGroup.position.z, -steveGroup.position.x) + (Math.random() - 0.5) * 0.6;
    }

    const walkSpeed = 4.6;
    steveGroup.position.x += Math.cos(steveState.dirAngle) * walkSpeed * dt;
    steveGroup.position.z += Math.sin(steveState.dirAngle) * walkSpeed * dt;

    // Jump physics + bouncy Minecraft walk stride
    steveState.jumpVel -= 22 * dt;
    steveState.jumpOffset += steveState.jumpVel * dt;
    if (steveState.jumpOffset < 0) {
      steveState.jumpOffset = 0;
      steveState.jumpVel = 0;
    }
    steveState.hopPhase += dt * 10.5;
    const strideHop = Math.abs(Math.sin(steveState.hopPhase)) * 0.24;
    steveMesh.position.y = steveHeight * 0.5 + strideHop + steveState.jumpOffset;
    steveMesh.rotation.z = Math.sin(steveState.hopPhase) * 0.09;

    // Billboard slightly toward camera while walking
    if (cameraPos) {
      steveGroup.lookAt(cameraPos.x, -10.2, cameraPos.z);
    }
  }

  return {
    root,
    hitTargets: [slenderHeadHit, slenderBodyHit, doorHitMesh, steveHit],
    reset,
    explodeStep,
    scatterCrowd,
    bounceSteve,
    hitSlender,
    getSlenderStatus() {
      return {
        active: slenderState.active,
        hp: slenderState.hp,
        maxHp: slenderState.maxHp,
        pos: slenderGroup.position,
      };
    },
    update(dt, elapsed, mode, cameraPos, playerYaw, onPlayerPunched, wave = 1) {
      updateCrowd(dt, elapsed);
      updateSlender(dt, elapsed, mode, cameraPos, playerYaw, onPlayerPunched);
      updateSteve(dt, elapsed, wave, mode, cameraPos);
    },
  };
}
