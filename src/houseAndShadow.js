import * as THREE from 'three';

const CROWD_COUNT = 20;

/**
 * Builds:
 * 1) A 3D house with a hollow dark doorway and an InstancedMesh crowd of
 *    Roblox Bacon Hair characters that spawn inside, jam, bug out, and pile up at the door.
 * 2) A 3D articulated Shadow Fighter textured with Windows XP Bliss that chases
 *    and punches the player.
 */
export function buildHouseAndShadow(scene, disposables, { baconTex, blissTex }) {
  const root = new THREE.Group();

  // =========================================================================
  // 1. 3D HOUSE (left-midground of arena on ground plane y = -10.2)
  // =========================================================================
  const houseGroup = new THREE.Group();
  const housePos = new THREE.Vector3(-15.5, -10.2, -5.5);
  houseGroup.position.copy(housePos);
  houseGroup.rotation.y = 0.85; // Doorway angled visibly toward player & center arena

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

  // Front wall split around an open 2.2 x 3.8 doorway at z = +3.9
  addBox(2.9, 5.6, 0.45, -2.65, 2.95, 3.9, wallMat); // Front-left
  addBox(2.9, 5.6, 0.45, 2.65, 2.95, 3.9, wallMat);  // Front-right
  addBox(2.4, 1.85, 0.45, 0, 4.82, 3.9, wallMat);    // Above door
  // Doorframe trim
  addBox(0.18, 3.9, 0.62, -1.15, 2.05, 3.95, trimMat);
  addBox(0.18, 3.9, 0.62, 1.15, 2.05, 3.95, trimMat);
  addBox(2.48, 0.22, 0.62, 0, 3.95, 3.95, trimMat);

  // Dark hollow interior backing so characters emerge from inside
  addBox(7.4, 5.3, 7.2, 0, 2.8, -0.2, darkIntMat);

  // Windows on front & side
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

  // Invisible doorway hit volume so player can shoot & scatter the jammed pile
  const doorHitGeo = new THREE.BoxGeometry(3.2, 4.2, 3.2);
  const doorHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const doorHitMesh = new THREE.Mesh(doorHitGeo, doorHitMat);
  doorHitMesh.position.set(0, 2.1, 4.1);
  doorHitMesh.userData = { isCrowd: true };
  houseGroup.add(doorHitMesh);
  disposables.push(doorHitGeo, doorHitMat);

  // =========================================================================
  // 2. BUGGED BACON HAIR CROWD PILING UP IN THE DOORWAY (1 draw call!)
  // =========================================================================
  const charGeo = new THREE.PlaneGeometry(1.75, 2.15);
  const charMat = new THREE.MeshBasicMaterial({
    map: baconTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    fog: false,
  });
  const crowdMesh = new THREE.InstancedMesh(charGeo, charMat, CROWD_COUNT);
  crowdMesh.renderOrder = 18;
  houseGroup.add(crowdMesh);
  disposables.push(charGeo, charMat, crowdMesh);

  const agents = [];
  for (let i = 0; i < CROWD_COUNT; i++) {
    agents.push({
      active: i < 8, // Start with a jam already forming, more pour out immediately
      spawnDelay: i < 8 ? 0 : (i - 7) * 0.55,
      x: (Math.random() - 0.5) * 1.1,
      y: 1.15,
      z: 1.2 + Math.random() * 2.4,
      targetX: (Math.random() - 0.5) * 1.55,
      targetY: 1.15 + Math.floor(i / 6) * 0.88 + Math.random() * 0.35,
      targetZ: 3.65 + Math.random() * 1.15,
      vx: 0,
      vy: 0,
      vz: 0,
      glitchSeed: Math.random() * 100,
      spinVel: (Math.random() - 0.5) * 14,
      rotY: 0,
      rotZ: 0,
      popTimer: 3 + Math.random() * 5,
    });
  }

  root.add(houseGroup);

  // =========================================================================
  // 3. 3D WINDOWS XP SHADOW FIGHTER (chases & punches the player)
  // =========================================================================
  const shadowGroup = new THREE.Group();
  shadowGroup.position.set(13.5, -10.2, -4.5);
  shadowGroup.scale.set(0.72, 0.72, 0.72);

  // Darkened Windows XP Bliss material (clearly shows XP Bliss sky/hill on a shadow silhouette)
  const xpShadowMat = new THREE.MeshBasicMaterial({
    map: blissTex,
    color: 0x3b4c63,
    fog: false,
  });
  const shadowAuraMat = new THREE.MeshBasicMaterial({
    color: 0x050811,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xa5f3fc, fog: false });
  disposables.push(xpShadowMat, shadowAuraMat, eyeMat);

  // Ground shadow circle
  const gShadowGeo = new THREE.CircleGeometry(1.5, 16);
  gShadowGeo.rotateX(-Math.PI / 2);
  const gShadow = new THREE.Mesh(gShadowGeo, shadowAuraMat);
  gShadow.position.y = 0.04;
  shadowGroup.add(gShadow);
  disposables.push(gShadowGeo);

  const shadowBody = new THREE.Group();
  shadowGroup.add(shadowBody);

  // Torso
  const torsoGeo = new THREE.BoxGeometry(1.45, 1.75, 0.78);
  const torso = new THREE.Mesh(torsoGeo, xpShadowMat);
  torso.position.y = 2.35;
  shadowBody.add(torso);
  disposables.push(torsoGeo);

  // Head + glowing eyes
  const headGeo = new THREE.BoxGeometry(0.98, 0.98, 0.98);
  const head = new THREE.Mesh(headGeo, xpShadowMat);
  head.position.y = 3.78;
  shadowBody.add(head);
  disposables.push(headGeo);

  const eyeGeo = new THREE.BoxGeometry(0.18, 0.14, 0.08);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.22, 3.85, 0.5);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.22, 3.85, 0.5);
  shadowBody.add(eyeL, eyeR);
  disposables.push(eyeGeo);

  // Articulated Arms + big Fists for punching
  const armGeo = new THREE.BoxGeometry(0.46, 1.45, 0.46);
  const fistGeo = new THREE.SphereGeometry(0.36, 10, 8);
  disposables.push(armGeo, fistGeo);

  const makeArm = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.02, 3.02, 0);
    const armMesh = new THREE.Mesh(armGeo, xpShadowMat);
    armMesh.position.y = -0.62;
    const fistMesh = new THREE.Mesh(fistGeo, xpShadowMat);
    fistMesh.position.set(0, -1.38, 0.08);
    pivot.add(armMesh, fistMesh);
    shadowBody.add(pivot);
    return pivot;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Articulated Legs
  const legGeo = new THREE.BoxGeometry(0.56, 1.48, 0.58);
  disposables.push(legGeo);
  const makeLeg = (side) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.4, 1.48, 0);
    const legMesh = new THREE.Mesh(legGeo, xpShadowMat);
    legMesh.position.y = -0.72;
    pivot.add(legMesh);
    shadowBody.add(pivot);
    return pivot;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Hitbox for shooting the Shadow Fighter
  const shadowHitGeo = new THREE.BoxGeometry(2.2, 4.4, 2.0);
  const shadowHitMat = new THREE.MeshBasicMaterial({ visible: false });
  const shadowHitMesh = new THREE.Mesh(shadowHitGeo, shadowHitMat);
  shadowHitMesh.position.y = 2.2;
  shadowHitMesh.userData = { isShadow: true };
  shadowGroup.add(shadowHitMesh);
  disposables.push(shadowHitGeo, shadowHitMat);

  root.add(shadowGroup);
  scene.add(root);

  // Shadow Fighter runtime state
  const shadowState = {
    spawnTimer: 2.2,
    active: false,
    walkPhase: 0,
    punchTimer: 0,
    punchCooldown: 0.8,
    punchSide: 1, // 1 = right, -1 = left
    punchHitApplied: false,
    hitFlash: 0,
    knockback: new THREE.Vector3(),
  };

  const dummy = new THREE.Object3D();
  const tmpDir = new THREE.Vector3();

  function reset() {
    shadowState.spawnTimer = 2.2;
    shadowState.active = false;
    shadowState.punchTimer = 0;
    shadowState.punchCooldown = 0.8;
    shadowState.punchHitApplied = false;
    shadowState.hitFlash = 0;
    shadowState.knockback.set(0, 0, 0);
    shadowGroup.position.set(13.5, -10.2, -4.5);
    shadowGroup.visible = false;
  }

  function scatterCrowd() {
    for (const a of agents) {
      if (!a.active) continue;
      a.vy += 4.5 + Math.random() * 4.5;
      a.vx += (Math.random() - 0.5) * 4.0;
      a.vz += 1.5 + Math.random() * 2.5;
    }
  }

  function knockbackShadow(rayDir) {
    shadowState.knockback.addScaledVector(rayDir, 5.2);
    shadowState.knockback.y = 0;
    shadowState.hitFlash = 0.12;
  }

  function updateCrowd(dt, elapsed) {
    for (let i = 0; i < CROWD_COUNT; i++) {
      const a = agents[i];
      if (!a.active) {
        a.spawnDelay -= dt;
        if (a.spawnDelay <= 0) {
          a.active = true;
          a.x = (Math.random() - 0.5) * 0.8;
          a.y = 1.15;
          a.z = 0.2;
          a.vx = 0;
          a.vy = 0;
          a.vz = 0;
        } else {
          dummy.position.set(0, -50, 0);
          dummy.scale.set(0, 0, 0);
          dummy.updateMatrix();
          crowdMesh.setMatrixAt(i, dummy.matrix);
          continue;
        }
      }

      // Walk forward out of house until jammed at doorway
      const dx = a.targetX - a.x;
      const dy = a.targetY - a.y;
      const dz = a.targetZ - a.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 0.35) {
        a.vx = THREE.MathUtils.lerp(a.vx, (dx / dist) * 2.4, dt * 4);
        a.vz = THREE.MathUtils.lerp(a.vz, (dz / dist) * 2.4, dt * 4);
      } else {
        // Bugged / jammed physics jitter at the doorway!
        a.vx += (Math.random() - 0.5) * 18 * dt;
        a.vz += (Math.random() - 0.5) * 18 * dt;
        a.vy += (dy * 12 + (Math.random() - 0.5) * 14) * dt;
        a.rotY += a.spinVel * dt;
        a.rotZ = Math.sin(elapsed * 28 + a.glitchSeed) * 0.42;

        a.popTimer -= dt;
        if (a.popTimer <= 0) {
          // Ragdoll pop forward/up, then recycle back inside the house
          if (a.z < 5.4) {
            a.vz = 4.5;
            a.vy = 5.0;
            a.popTimer = 0.9;
          } else {
            a.x = (Math.random() - 0.5) * 0.9;
            a.y = 1.15;
            a.z = 0.3;
            a.vx = 0;
            a.vy = 0;
            a.vz = 0;
            a.popTimer = 3.5 + Math.random() * 5.0;
          }
        }
      }

      // Apply velocity + gravity + ground clamp + doorway wall clamp
      a.vy -= 14 * dt;
      a.x += a.vx * dt;
      a.y += a.vy * dt;
      a.z += a.vz * dt;
      a.vx *= Math.max(0, 1 - dt * 5);
      a.vz *= Math.max(0, 1 - dt * 5);

      if (a.y < 1.12) {
        a.y = 1.12;
        a.vy = Math.max(0, a.vy * -0.35);
      }
      if (a.z > 3.2 && a.z < 5.2) {
        a.x = THREE.MathUtils.clamp(a.x, -1.15, 1.15);
      }

      dummy.position.set(a.x, a.y, a.z);
      dummy.rotation.set(
        Math.sin(elapsed * 22 + a.glitchSeed) * 0.16,
        a.rotY,
        a.rotZ
      );
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      crowdMesh.setMatrixAt(i, dummy.matrix);
    }
    crowdMesh.instanceMatrix.needsUpdate = true;
  }

  function updateShadow(dt, elapsed, mode, cameraPos, onPlayerPunched) {
    if (mode !== 'playing') {
      shadowGroup.visible = mode !== 'menu' ? shadowState.active : true;
      if (mode === 'menu') {
        shadowGroup.position.set(13.5, -10.2, -4.5);
        shadowGroup.lookAt(0, -10.2, 0);
        leftArm.rotation.x = Math.sin(elapsed * 2.5) * 0.25;
        rightArm.rotation.x = -Math.sin(elapsed * 2.5) * 0.25;
      }
      return;
    }

    if (!shadowState.active) {
      shadowState.spawnTimer -= dt;
      if (shadowState.spawnTimer <= 0) {
        shadowState.active = true;
        shadowGroup.visible = true;
      } else {
        return;
      }
    }

    // Hit flash tint
    if (shadowState.hitFlash > 0) {
      shadowState.hitFlash -= dt;
      xpShadowMat.color.setHex(0xff7ae5);
    } else {
      xpShadowMat.color.setHex(0x3b4c63);
    }

    // Apply knockback
    shadowState.knockback.multiplyScalar(Math.max(0, 1 - dt * 6));
    shadowGroup.position.addScaledVector(shadowState.knockback, dt);
    shadowGroup.position.y = -10.2;

    // Chase player on XZ plane
    tmpDir.set(
      cameraPos.x - shadowGroup.position.x,
      0,
      cameraPos.z - shadowGroup.position.z
    );
    const dist = tmpDir.length();
    if (dist > 0.001) {
      tmpDir.divideScalar(dist);
      shadowGroup.rotation.y = Math.atan2(tmpDir.x, tmpDir.z);
    }

    if (shadowState.punchCooldown > 0) {
      shadowState.punchCooldown -= dt;
    }

    // Trigger punch when close to player
    if (shadowState.punchTimer <= 0 && dist < 3.7 && shadowState.punchCooldown <= 0) {
      shadowState.punchTimer = 0.44;
      shadowState.punchSide *= -1;
      shadowState.punchHitApplied = false;
    }

    if (dist > 2.35 && shadowState.punchTimer <= 0) {
      shadowGroup.position.addScaledVector(tmpDir, 5.4 * dt);
      shadowState.walkPhase += dt * 9.0;
    } else {
      shadowState.walkPhase += dt * 2.5;
    }

    // Keep inside clearing
    const horizLen = Math.hypot(shadowGroup.position.x, shadowGroup.position.z);
    if (horizLen > 35) {
      const s = 35 / horizLen;
      shadowGroup.position.x *= s;
      shadowGroup.position.z *= s;
    }

    // Leg & torso walk animation
    const stride = dist > 2.4 ? Math.sin(shadowState.walkPhase) * 0.65 : 0;
    leftLeg.rotation.x = stride;
    rightLeg.rotation.x = -stride;
    shadowBody.position.y = Math.abs(Math.sin(shadowState.walkPhase)) * (dist > 2.4 ? 0.16 : 0.04);

    // Punch animation (windup -> forward haymaker punch right at camera!)
    if (shadowState.punchTimer > 0) {
      shadowState.punchTimer -= dt;
      const p = 1 - Math.max(0, shadowState.punchTimer) / 0.44;
      const activeArm = shadowState.punchSide > 0 ? rightArm : leftArm;
      const idleArm = shadowState.punchSide > 0 ? leftArm : rightArm;

      let swingX = 0;
      if (p < 0.35) {
        // Wind up back
        swingX = (p / 0.35) * 0.85;
      } else if (p < 0.68) {
        // Strike forward directly toward camera eye height!
        const s = (p - 0.35) / 0.33;
        swingX = THREE.MathUtils.lerp(0.85, -1.48, s);
        if (s >= 0.45 && !shadowState.punchHitApplied) {
          shadowState.punchHitApplied = true;
          if (dist < 4.15 && onPlayerPunched) {
            onPlayerPunched(tmpDir);
          }
          shadowState.punchCooldown = 1.1;
        }
      } else {
        // Recover
        const r = (p - 0.68) / 0.32;
        swingX = THREE.MathUtils.lerp(-1.48, 0, r);
      }
      activeArm.rotation.x = swingX;
      activeArm.rotation.z = -shadowState.punchSide * 0.12;
      idleArm.rotation.x = 0.25;
      shadowBody.rotation.y = shadowState.punchSide * (p < 0.68 ? 0.28 : 0.05);
    } else {
      leftArm.rotation.x = -stride * 0.75;
      rightArm.rotation.x = stride * 0.75;
      leftArm.rotation.z = 0.12;
      rightArm.rotation.z = -0.12;
      shadowBody.rotation.y = 0;
    }
  }

  return {
    root,
    hitTargets: [shadowHitMesh, doorHitMesh],
    reset,
    scatterCrowd,
    knockbackShadow,
    update(dt, elapsed, mode, cameraPos, onPlayerPunched) {
      updateCrowd(dt, elapsed);
      updateShadow(dt, elapsed, mode, cameraPos, onPlayerPunched);
    },
  };
}
