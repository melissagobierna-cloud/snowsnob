import * as THREE from 'three';
import { buildSnowsnobScene } from './sceneBuilder.js?v=10';
import { PinkSparkleSystem } from './sparkles.js?v=10';
import { SoundEngine } from './audio.js?v=10';
import { VideoAttackPool } from './videoProjectiles.js?v=10';

const canvas = document.getElementById('game-canvas');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayDesc = document.getElementById('overlay-desc');
const statsSummary = document.getElementById('stats-summary');
const playBtn = document.getElementById('play-btn');
const hud = document.getElementById('hud');
const damageVignette = document.getElementById('damage-vignette');
const screamerOverlay = document.getElementById('screamer-overlay');
const hellFlash = document.getElementById('hell-flash');
const controlsToggleBtn = document.getElementById('controls-toggle-btn');
const controlsPanel = document.getElementById('controls-panel');

const playerHpBar = document.getElementById('player-hp-bar');
const playerHpText = document.getElementById('player-hp-text');
const trollHpBar = document.getElementById('troll-hp-bar');
const trollHpText = document.getElementById('troll-hp-text');
const waveLabel = document.getElementById('wave-label');
const scoreVal = document.getElementById('score-val');
const comboVal = document.getElementById('combo-val');
const ammoVal = document.getElementById('ammo-val');
const reloadHint = document.getElementById('reload-hint');
const muteBtn = document.getElementById('mute-btn');
const pauseBtn = document.getElementById('pause-btn');
const touchMovePad = document.getElementById('touch-move-pad');
const touchMoveKnob = document.getElementById('touch-move-knob');
const touchFireBtn = document.getElementById('touch-fire-btn');
const touchReloadBtn = document.getElementById('touch-reload-btn');
const crosshair = document.getElementById('crosshair');
const hitmarker = document.getElementById('hitmarker');
const critCallout = document.getElementById('crit-callout');
const waveBanner = document.getElementById('wave-banner');
const slenderRow = document.getElementById('slender-row');
const slenderHpBar = document.getElementById('slender-hp-bar');

const sumScore = document.getElementById('sum-score');
const sumWave = document.getElementById('sum-wave');
const sumAcc = document.getElementById('sum-acc');
const sumHs = document.getElementById('sum-hs');

// Renderer configured for low-end GPU efficiency
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: 'high-performance',
  stencil: false,
  alpha: false,
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.25, 260);
camera.rotation.order = 'YXZ';

const sound = new SoundEngine();
const videoPool = new VideoAttackPool();

const bossName = document.getElementById('boss-name');
const MAX_LEVELS = 2;

const state = {
  quality: 'low',
  version: 'xp',
  mode: 'menu', // 'menu' | 'playing' | 'paused' | 'round_explode' | 'finale_cinematic' | 'exploding' | 'screamer' | 'victory' | 'gameover'
  score: 0,
  combo: 1,
  comboTimer: 0,
  wave: 1,
  playerHp: 100,
  trollHp: 120,
  trollMaxHp: 120,
  ammo: 16,
  maxAmmo: 16,
  reloading: false,
  reloadTimer: 0,
  fireCooldown: 0,
  firingHeld: false,
  invulnTimer: 0,
  shotsFired: 0,
  shotsHit: 0,
  headshots: 0,
  recoilAmount: 0,
  flashTimer: 0,
  hitFlashTimer: 0,
  hitmarkerTimer: 0,
  critTimer: 0,
  vignetteTimer: 0,
  waveTransitionTimer: 0,
  playElapsed: 0,
  rainbowShown: false,
  rainbowStrength: 0,
  roundExplodeTimer: 0,
  finaleStartAngle: 0,
  finaleBurstTriggered: false,
  finaleLaughCount: 0,
  deathTimer: 0,
  attackTimer: 1.3,
  trollKnockback: new THREE.Vector3(),
  trollOffset: new THREE.Vector3(),
  trollPhase: 0,
  trollSpin: 0,
  trollDancePhase: 0,
  trollMouth: 0,
  punchShake: 0,
  walkBobPhase: 0,
  yaw: 0,
  pitch: 0,
  keys: new Set(),
  touchMoveX: 0,
  touchMoveZ: 0,
  dragging: false,
  dragMoved: false,
  lastPointerX: 0,
  lastPointerY: 0,
};

let world = null;
let sparkles = null;
const projectiles = []; // Troll cloud bombs

// Reusable math objects (zero per-frame GC)
const raycaster = new THREE.Raycaster();
const ndcCenter = new THREE.Vector2(0, 0);
const tmpVecA = new THREE.Vector3();
const tmpVecB = new THREE.Vector3();
const tmpVecC = new THREE.Vector3();
const moveForward = new THREE.Vector3();
const moveRight = new THREE.Vector3();
const tmpDanceEuler = new THREE.Euler();
const tmpDanceQuat = new THREE.Quaternion();
const startCamPos = new THREE.Vector3(12.07375, -9.15, -24.82454);

function applyRenderScale() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const aspect = w / Math.max(1, h);
  camera.aspect = aspect;
  camera.fov = aspect < 0.85 ? 72 : aspect < 1.15 ? 60 : 50;
  camera.updateProjectionMatrix();

  const dpr = Math.min(window.devicePixelRatio || 1, 1.25);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  if (sparkles) {
    sparkles.setQuality('low', h, dpr);
  }
}

function aimCameraAtTroll() {
  if (!world) return;
  camera.position.copy(startCamPos);
  camera.lookAt(world.trollRoot.position);
  const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
  state.yaw = euler.y;
  state.pitch = euler.x;
}

function updateHUD() {
  playerHpBar.style.width = `${Math.max(0, state.playerHp)}%`;
  playerHpText.textContent = Math.max(0, Math.ceil(state.playerHp));

  const trollPct = Math.max(0, (state.trollHp / state.trollMaxHp) * 100);
  trollHpBar.style.width = `${trollPct}%`;
  trollHpText.textContent = `${Math.max(0, Math.ceil(state.trollHp))} / ${state.trollMaxHp}`;

  waveLabel.textContent = `NIVEL ${state.wave} / ${MAX_LEVELS}`;
  scoreVal.textContent = state.score.toLocaleString('es-ES');
  comboVal.textContent = `x${state.combo}`;
  ammoVal.textContent = state.reloading ? '--' : state.ammo;
  reloadHint.textContent = state.reloading ? 'Recargando...' : '[R] Recargar';
  reloadHint.classList.toggle('reloading', state.reloading);

  if (world && world.houseAndShadow && slenderRow && slenderHpBar) {
    const ss = world.houseAndShadow.getSlenderStatus();
    slenderRow.classList.toggle('hidden', !ss.active);
    if (ss.active) {
      slenderHpBar.style.width = `${Math.max(0, (ss.hp / ss.maxHp) * 100)}%`;
    }
  }
}

function removeProjectileAt(index) {
  const p = projectiles[index];
  if (!p) return;
  scene.remove(p.mesh);
  videoPool.release(p.slot);
  projectiles.splice(index, 1);
}

function clearProjectiles() {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    removeProjectileAt(i);
  }
}

function spawnTrollProjectile(lateralOffset = 0) {
  if (!world || state.waveTransitionTimer > 0) return;
  if (projectiles.length >= 6) {
    removeProjectileAt(0);
  }
  const slot = videoPool.acquire(3.35);
  const mesh = slot.mesh;
  mesh.position.copy(world.trollRoot.position).add(tmpVecA.set(lateralOffset, 1.0, 0));
  mesh.lookAt(camera.position);

  const speed = 16.5 + state.wave * 3.0;
  const vel = new THREE.Vector3()
    .subVectors(camera.position, mesh.position)
    .normalize()
    .multiplyScalar(speed);

  scene.add(mesh);
  projectiles.push({ slot, mesh, vel, speed, life: 5.5, radius: 1.75 });
}

function tryPointerLock() {
  if (document.body.classList.contains('touch-active')) return;
  if (!canvas.requestPointerLock) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {});
    }
  } catch (_) {
    // Fallback drag-to-aim remains active
  }
}

function syncFloatingPauseButton() {
  if (!pauseBtn) return;
  const isTouch =
    document.body.classList.contains('touch-active') ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
  pauseBtn.classList.toggle('hidden', !(state.mode === 'playing' && isTouch));
}

function startNewGame() {
  sound.unlock();
  sound.startSong(true);
  videoPool.unlock();
  clearProjectiles();
  if (screamerOverlay) screamerOverlay.classList.add('hidden');
  state.score = 0;
  state.combo = 1;
  state.comboTimer = 0;
  state.wave = 1;
  state.playerHp = 100;
  state.trollMaxHp = 120;
  state.trollHp = 120;
  state.ammo = state.maxAmmo;
  state.reloading = false;
  state.firingHeld = false;
  state.touchMoveX = 0;
  state.touchMoveZ = 0;
  state.invulnTimer = 0;
  state.shotsFired = 0;
  state.shotsHit = 0;
  state.headshots = 0;
  state.trollPhase = 0;
  state.trollSpin = 0;
  state.trollDancePhase = 0;
  state.trollMouth = 0;
  state.trollOffset.set(0, 0, 0);
  state.trollKnockback.set(0, 0, 0);
  state.punchShake = 0;
  state.playElapsed = 0;
  state.rainbowShown = false;
  state.rainbowStrength = 0;
  state.roundExplodeTimer = 0;
  state.deathTimer = 0;
  state.attackTimer = 1.3;
  state.waveTransitionTimer = 0;

  if (world.resetExplosion) {
    world.resetExplosion();
  }
  if (world.setRainbowVisibility) {
    world.setRainbowVisibility(0);
  }
  if (world.houseAndShadow) {
    world.houseAndShadow.reset();
  }
  if (world.weaponGroup) {
    world.weaponGroup.visible = true;
  }
  aimCameraAtTroll();

  state.mode = 'playing';
  camera.fov = 50;
  camera.updateProjectionMatrix();
  if (hellFlash) {
    hellFlash.classList.add('hidden');
    hellFlash.classList.remove('flash-on');
  }
  if (controlsPanel) controlsPanel.classList.add('hidden');
  if (controlsToggleBtn) controlsToggleBtn.textContent = 'CÓMO JUGAR';
  overlay.classList.add('hidden');
  statsSummary.classList.add('hidden');
  hud.classList.remove('hidden');
  syncFloatingPauseButton();
  updateHUD();

  tryPointerLock();
}

function triggerDeathSequence() {
  if (state.mode === 'exploding' || state.mode === 'screamer' || state.mode === 'gameover') return;
  state.mode = 'exploding';
  state.firingHeld = false;
  state.deathTimer = 0;
  state.punchShake = 2.4;
  sound.stopSong();
  clearProjectiles();
  if (document.pointerLockElement === canvas && document.exitPointerLock) {
    document.exitPointerLock();
  }
  hud.classList.add('hidden');
  if (hellFlash) {
    hellFlash.classList.add('hidden');
    hellFlash.classList.remove('flash-on');
  }
  if (world && world.weaponGroup) world.weaponGroup.visible = true;
  syncFloatingPauseButton();
  damageVignette.classList.remove('hidden');
  sound.playExplosion();
}

function showEndStats() {
  const acc = state.shotsFired > 0 ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
  sumScore.textContent = state.score.toLocaleString('es-ES');
  sumWave.textContent = `${state.wave} / ${MAX_LEVELS}`;
  sumAcc.textContent = `${acc}%`;
  sumHs.textContent = state.headshots;
}

function triggerGameOver() {
  state.mode = 'gameover';
  state.firingHeld = false;
  state.touchMoveX = 0;
  state.touchMoveZ = 0;
  if (screamerOverlay) screamerOverlay.classList.add('hidden');
  if (hellFlash) {
    hellFlash.classList.add('hidden');
    hellFlash.classList.remove('flash-on');
  }
  syncFloatingPauseButton();
  damageVignette.classList.add('hidden');
  overlay.classList.remove('hidden');
  statsSummary.classList.remove('hidden');

  if (overlayTitle) overlayTitle.textContent = 'GAME OVER';
  overlayDesc.textContent = 'Has sido eliminado. Inténtalo de nuevo.';
  playBtn.textContent = 'JUGAR DE NUEVO';
  showEndStats();
}

function triggerVictory() {
  state.mode = 'victory';
  state.firingHeld = false;
  state.touchMoveX = 0;
  state.touchMoveZ = 0;
  sound.stopSong();
  clearProjectiles();
  if (document.pointerLockElement === canvas && document.exitPointerLock) {
    document.exitPointerLock();
  }
  if (world.resetExplosion) world.resetExplosion();
  if (world.houseAndShadow) world.houseAndShadow.reset();
  if (world.weaponGroup) world.weaponGroup.visible = true;
  camera.fov = 50;
  camera.updateProjectionMatrix();
  hud.classList.add('hidden');
  if (hellFlash) {
    hellFlash.classList.add('hidden');
    hellFlash.classList.remove('flash-on');
  }
  syncFloatingPauseButton();
  damageVignette.classList.add('hidden');
  overlay.classList.remove('hidden');
  statsSummary.classList.remove('hidden');

  if (overlayTitle) overlayTitle.textContent = '¡VICTORIA!';
  overlayDesc.textContent = 'Derrotaste al Troll y el mundo explotó por completo.';
  playBtn.textContent = 'JUGAR DE NUEVO';
  showEndStats();
}

function startReload() {
  if (state.reloading || state.ammo === state.maxAmmo || state.mode !== 'playing') return;
  state.reloading = true;
  state.reloadTimer = 0.55;
  sound.playReload();
  updateHUD();
}

function shoot() {
  if (state.mode !== 'playing' || !world || !sparkles) return;
  if (state.reloading || state.fireCooldown > 0) return;

  if (state.ammo <= 0) {
    startReload();
    return;
  }

  sound.unlock();
  videoPool.unlock();
  state.ammo -= 1;
  state.shotsFired += 1;
  state.fireCooldown = 0.14;
  state.recoilAmount = 1.0;
  state.flashTimer = 0.075;

  crosshair.classList.add('recoil');
  setTimeout(() => crosshair.classList.remove('recoil'), 75);

  sound.playShot();

  // Compute 3D ray from crosshair center
  raycaster.setFromCamera(ndcCenter, camera);

  // Spawn glowing pink sparkles directly from the pistol barrel in the hand!
  world.muzzleAnchor.getWorldPosition(tmpVecA);
  tmpVecB.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, 26);
  tmpVecC.subVectors(tmpVecB, tmpVecA).normalize();
  sparkles.emitMuzzleBurst(tmpVecA, tmpVecC, state.quality);

  world.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
  world.muzzleFlashMat.opacity = 0.95;

  // 1. Check projectile interception first
  let hitSomething = false;
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    const distToRay = raycaster.ray.distanceSqToPoint(p.mesh.position);
    if (distToRay <= p.radius * p.radius * 1.65) {
      sparkles.emitImpactBurst(p.mesh.position, false, state.quality);
      sound.playHit(false);
      state.score += 40 * state.combo;
      state.playerHp = Math.min(100, state.playerHp + 3);
      state.shotsHit += 1;
      removeProjectileAt(i);
      hitSomething = true;
      showHitmarker(false);
      break;
    }
  }

  // 2. Check closest hit across Shadow Fighter, Doorway Crowd, and Troll
  if (!hitSomething) {
    const allTargets = world.houseAndShadow
      ? [...world.houseAndShadow.hitTargets, ...world.hitTargets]
      : world.hitTargets;
    const hits = raycaster.intersectObjects(allTargets, false);
    if (hits.length > 0) {
      const hit = hits[0];
      if (hit.object.userData.isShadow) {
        const isHead = Boolean(hit.object.userData.isShadowHead);
        const res = world.houseAndShadow.hitSlender(raycaster.ray.direction, isHead);
        state.shotsHit += 1;
        state.score += (res.defeated ? 250 : isHead ? 90 : 60) * state.combo;
        sparkles.emitImpactBurst(hit.point, isHead || res.defeated, state.quality);
        if (res.defeated) {
          sparkles.emitImpactBurst(res.worldPos, true, state.quality);
        }
        sound.playHit(isHead || res.defeated);
        showHitmarker(isHead || res.defeated, isHead ? '¡CRÍTICO XP!' : '¡SLENDER!');
        hitSomething = true;
      } else if (hit.object.userData.isCrowd) {
        world.houseAndShadow.scatterCrowd();
        state.shotsHit += 1;
        state.score += 25 * state.combo;
        sparkles.emitImpactBurst(hit.point, false, state.quality);
        sound.playHit(false);
        showHitmarker(false);
        hitSomething = true;
      } else if (hit.object.userData.isSteve) {
        world.houseAndShadow.bounceSteve();
        state.shotsHit += 1;
        state.score += 50 * state.combo;
        sparkles.emitImpactBurst(hit.point, false, state.quality);
        sound.playHit(false);
        showHitmarker(false, '¡STEVE!');
        hitSomething = true;
      } else if (state.waveTransitionTimer <= 0) {
        const isHead = Boolean(hit.object.userData.isHead);
        const dmg = isHead ? 36 : 18;

        state.trollHp -= dmg;
        state.shotsHit += 1;
        if (isHead) state.headshots += 1;
        state.score += (isHead ? 150 : 75) * state.combo;
        state.combo = Math.min(8, state.combo + 1);
        state.comboTimer = 2.6;
        state.hitFlashTimer = 0.1;

        // Slight knockback away from shot
        state.trollKnockback.addScaledVector(raycaster.ray.direction, isHead ? 1.5 : 0.85);

        sparkles.emitImpactBurst(hit.point, isHead, state.quality);
        sound.playHit(isHead);
        showHitmarker(isHead);

        if (state.trollHp <= 0) {
          onTrollDefeated();
        }
        hitSomething = true;
      }
    }
  }

  // 3. Miss puff at horizon/trees
  if (!hitSomething) {
    state.combo = 1;
    tmpVecB.copy(raycaster.ray.origin).addScaledVector(raycaster.ray.direction, 22);
    sparkles.emitImpactBurst(tmpVecB, false, 'low');
  }

  if (state.ammo === 0) {
    startReload();
  }
  updateHUD();
}

function showHitmarker(isCrit, label = '¡HEADSHOT!') {
  hitmarker.classList.remove('hidden');
  hitmarker.classList.toggle('crit', isCrit);
  state.hitmarkerTimer = 0.14;
  if (isCrit) {
    critCallout.textContent = label;
    critCallout.classList.remove('hidden');
    state.critTimer = 0.45;
  }
}

function onTrollDefeated() {
  clearProjectiles();
  const center = world.trollRoot.position;
  sparkles.emitImpactBurst(center, true, state.quality);
  sparkles.emitImpactBurst(tmpVecA.copy(center).add(new THREE.Vector3(0, 3.2, 0)), true, state.quality);
  sound.playExplosion();

  state.score += 500 * state.wave;
  state.roundExplodeTimer = 0;
  state.firingHeld = false;
  state.punchShake = 2.0;

  if (state.wave >= MAX_LEVELS) {
    state.mode = 'finale_cinematic';
    const tp = world.trollRoot.position;
    state.finaleStartAngle = Math.atan2(camera.position.z - tp.z, camera.position.x - tp.x);
    state.finaleBurstTriggered = false;
    state.finaleLaughCount = 0;
    sound.stopSong();
    sound.playHellFinale();
    if (document.pointerLockElement === canvas && document.exitPointerLock) {
      document.exitPointerLock();
    }
    if (world.weaponGroup) world.weaponGroup.visible = false;
    hud.classList.add('hidden');
    syncFloatingPauseButton();
    damageVignette.classList.add('hidden');
    return;
  }

  sound.playWaveClear();
  state.mode = 'round_explode';
  damageVignette.classList.remove('hidden');
  updateHUD();
}

function finishRoundExplosion() {
  if (state.wave >= MAX_LEVELS) {
    triggerVictory();
    return;
  }

  if (world.resetExplosion) {
    world.resetExplosion();
  }
  if (world.houseAndShadow) {
    world.houseAndShadow.reset();
  }
  state.wave += 1;
  state.trollMaxHp = 120 + (state.wave - 1) * 55;
  state.trollHp = state.trollMaxHp;
  state.playerHp = Math.min(100, state.playerHp + 35);
  state.ammo = state.maxAmmo;
  state.reloading = false;
  state.waveTransitionTimer = 1.1;
  state.mode = 'playing';
  damageVignette.classList.add('hidden');

  waveBanner.textContent = `NIVEL ${state.wave} / ${MAX_LEVELS}`;
  waveBanner.classList.remove('hidden');
  updateHUD();
}

function setupInput() {
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyRenderScale();
  });

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    state.keys.add(code);
    if (code === 'KeyR') startReload();
    if (code === 'Space' && state.mode === 'playing') {
      e.preventDefault();
      state.firingHeld = true;
      shoot();
    }
    if (code === 'Escape' && state.mode === 'playing' && document.pointerLockElement !== canvas) {
      pauseGame();
    }
  });

  window.addEventListener('keyup', (e) => {
    state.keys.delete(e.code);
    if (e.code === 'Space') state.firingHeld = false;
  });

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      state.dragging = false;
    } else {
      state.firingHeld = false;
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    if (state.mode !== 'playing') return;
    if (e.button !== 0) return;

    if (document.pointerLockElement === canvas) {
      state.firingHeld = true;
      shoot();
      return;
    }

    // Attempt pointer lock, and also support drag-to-aim + click-to-shoot fallback
    state.dragging = true;
    state.dragMoved = false;
    state.lastPointerX = e.clientX;
    state.lastPointerY = e.clientY;
    tryPointerLock();
  });

  window.addEventListener('mousemove', (e) => {
    if (state.mode !== 'playing') return;
    const sens = 0.0023;
    if (document.pointerLockElement === canvas) {
      state.yaw -= e.movementX * sens;
      state.pitch = THREE.MathUtils.clamp(state.pitch - e.movementY * sens, -1.1, 1.15);
    } else if (state.dragging) {
      const dx = e.clientX - state.lastPointerX;
      const dy = e.clientY - state.lastPointerY;
      state.lastPointerX = e.clientX;
      state.lastPointerY = e.clientY;
      if (Math.abs(dx) + Math.abs(dy) > 2) state.dragMoved = true;
      state.yaw -= dx * sens * 1.45;
      state.pitch = THREE.MathUtils.clamp(state.pitch - dy * sens * 1.45, -1.1, 1.15);
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) state.firingHeld = false;
    if (state.mode !== 'playing') return;
    if (state.dragging && !state.dragMoved && document.pointerLockElement !== canvas && e.button === 0) {
      shoot();
    }
    state.dragging = false;
  });

  playBtn.addEventListener('click', () => {
    if (state.mode === 'paused') {
      resumeGame();
    } else {
      startNewGame();
    }
  });

  muteBtn.addEventListener('click', () => {
    sound.setMuted(!sound.muted);
    videoPool.setMuted(sound.muted);
    muteBtn.textContent = sound.muted ? '🔇' : '🔊';
  });

  if (pauseBtn) {
    pauseBtn.addEventListener('click', () => {
      if (state.mode === 'playing') pauseGame();
    });
  }

  if (controlsToggleBtn && controlsPanel) {
    controlsToggleBtn.addEventListener('click', () => {
      const hidden = controlsPanel.classList.toggle('hidden');
      controlsToggleBtn.textContent = hidden ? 'CÓMO JUGAR' : 'OCULTAR CONTROLES';
    });
  }

  // Mobile multi-touch controls (joystick + independent canvas aim + fire/reload buttons)
  let moveTouchId = null;
  let aimTouchId = null;
  let aimStartX = 0;
  let aimStartY = 0;
  let aimLastX = 0;
  let aimLastY = 0;
  let aimMoved = false;

  const resetKnob = () => {
    state.touchMoveX = 0;
    state.touchMoveZ = 0;
    if (touchMoveKnob) touchMoveKnob.style.transform = 'translate(-50%, -50%)';
  };

  if (touchMovePad) {
    const handlePadMove = (touch) => {
      const rect = touchMovePad.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = rect.width * 0.38;
      let dx = touch.clientX - cx;
      let dy = touch.clientY - cy;
      const d = Math.hypot(dx, dy);
      if (d > maxR) {
        dx = (dx / d) * maxR;
        dy = (dy / d) * maxR;
      }
      state.touchMoveX = dx / maxR;
      state.touchMoveZ = -dy / maxR;
      if (touchMoveKnob) {
        touchMoveKnob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      }
    };

    touchMovePad.addEventListener('touchstart', (e) => {
      e.preventDefault();
      document.body.classList.add('touch-active');
      if (moveTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        moveTouchId = t.identifier;
        handlePadMove(t);
      }
    }, { passive: false });

    touchMovePad.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === moveTouchId) {
          handlePadMove(t);
          break;
        }
      }
    }, { passive: false });

    const endPad = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === moveTouchId) {
          moveTouchId = null;
          resetKnob();
          break;
        }
      }
    };
    touchMovePad.addEventListener('touchend', endPad);
    touchMovePad.addEventListener('touchcancel', endPad);
  }

  if (touchFireBtn) {
    let fireTouchId = null;
    let fireLastX = 0;
    let fireLastY = 0;

    touchFireBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      document.body.classList.add('touch-active');
      touchFireBtn.classList.add('active');
      if (fireTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        fireTouchId = t.identifier;
        fireLastX = t.clientX;
        fireLastY = t.clientY;
      }
      if (state.mode === 'playing') {
        state.firingHeld = true;
        shoot();
      }
    }, { passive: false });

    touchFireBtn.addEventListener('touchmove', (e) => {
      if (state.mode !== 'playing') return;
      e.preventDefault();
      const fireAimSens = 0.0044;
      for (const t of e.changedTouches) {
        if (t.identifier === fireTouchId) {
          const dx = t.clientX - fireLastX;
          const dy = t.clientY - fireLastY;
          fireLastX = t.clientX;
          fireLastY = t.clientY;
          state.yaw -= dx * fireAimSens;
          state.pitch = THREE.MathUtils.clamp(state.pitch - dy * fireAimSens, -1.1, 1.15);
          break;
        }
      }
    }, { passive: false });

    const endFire = (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === fireTouchId) {
          fireTouchId = null;
          touchFireBtn.classList.remove('active');
          state.firingHeld = false;
          break;
        }
      }
    };
    touchFireBtn.addEventListener('touchend', endFire, { passive: false });
    touchFireBtn.addEventListener('touchcancel', endFire, { passive: false });
  }

  if (touchReloadBtn) {
    touchReloadBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      startReload();
    }, { passive: false });
  }

  canvas.addEventListener('touchstart', (e) => {
    document.body.classList.add('touch-active');
    if (state.mode !== 'playing') return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (aimTouchId === null && t.identifier !== moveTouchId) {
        aimTouchId = t.identifier;
        aimStartX = t.clientX;
        aimStartY = t.clientY;
        aimLastX = t.clientX;
        aimLastY = t.clientY;
        aimMoved = false;
        break;
      }
    }
  }, { passive: false });

  canvas.addEventListener('touchmove', (e) => {
    if (state.mode !== 'playing') return;
    e.preventDefault();
    const touchSens = 0.0042;
    for (const t of e.changedTouches) {
      if (t.identifier === aimTouchId) {
        const dx = t.clientX - aimLastX;
        const dy = t.clientY - aimLastY;
        aimLastX = t.clientX;
        aimLastY = t.clientY;
        if (Math.hypot(t.clientX - aimStartX, t.clientY - aimStartY) > 10) {
          aimMoved = true;
        }
        state.yaw -= dx * touchSens;
        state.pitch = THREE.MathUtils.clamp(state.pitch - dy * touchSens, -1.1, 1.15);
        break;
      }
    }
  }, { passive: false });

  const endAim = (e) => {
    for (const t of e.changedTouches) {
      if (t.identifier === aimTouchId) {
        if (!aimMoved && state.mode === 'playing') {
          shoot();
        }
        aimTouchId = null;
        break;
      }
    }
  };
  canvas.addEventListener('touchend', endAim);
  canvas.addEventListener('touchcancel', endAim);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'playing') {
      pauseGame();
    }
  });
}

function pauseGame() {
  state.mode = 'paused';
  state.firingHeld = false;
  sound.pauseSong();
  videoPool.pauseAll();
  syncFloatingPauseButton();
  overlay.classList.remove('hidden');
  statsSummary.classList.add('hidden');
  if (overlayTitle) overlayTitle.textContent = 'PAUSA';
  overlayDesc.textContent = 'Juego en pausa. Pulsa continuar para seguir.';
  playBtn.textContent = 'CONTINUAR';
}

function resumeGame() {
  state.mode = 'playing';
  sound.unlock();
  sound.resumeSong();
  videoPool.unlock();
  videoPool.resumeActive();
  if (controlsPanel) controlsPanel.classList.add('hidden');
  if (controlsToggleBtn) controlsToggleBtn.textContent = 'CÓMO JUGAR';
  overlay.classList.add('hidden');
  hud.classList.remove('hidden');
  syncFloatingPauseButton();
  tryPointerLock();
}

function applyMobileAimAssist(dt) {
  if (!world || !document.body.classList.contains('touch-active') || !state.firingHeld) return;

  // Forward ray from current yaw/pitch
  const cp = Math.cos(state.pitch);
  tmpVecB.set(-Math.sin(state.yaw) * cp, Math.sin(state.pitch), -Math.cos(state.yaw) * cp).normalize();

  let bestDot = 0.965; // ~15 deg soft magnetism cone
  let hasTarget = false;

  // Check incoming video projectiles first, then Troll head/torso
  for (const p of projectiles) {
    tmpVecA.subVectors(p.mesh.position, camera.position).normalize();
    const d = tmpVecA.dot(tmpVecB);
    if (d > bestDot) {
      bestDot = d;
      tmpVecC.copy(tmpVecA);
      hasTarget = true;
    }
  }

  if (!hasTarget && state.waveTransitionTimer <= 0) {
    tmpVecA.copy(world.trollRoot.position).add(new THREE.Vector3(0, 2.2, 0)).sub(camera.position).normalize();
    const d = tmpVecA.dot(tmpVecB);
    if (d > bestDot) {
      bestDot = d;
      tmpVecC.copy(tmpVecA);
      hasTarget = true;
    }
  }

  if (hasTarget) {
    const targetYaw = Math.atan2(-tmpVecC.x, -tmpVecC.z);
    const targetPitch = Math.asin(THREE.MathUtils.clamp(tmpVecC.y, -0.95, 0.95));
    let dyaw = targetYaw - state.yaw;
    while (dyaw > Math.PI) dyaw -= Math.PI * 2;
    while (dyaw < -Math.PI) dyaw += Math.PI * 2;
    const blend = Math.min(1, dt * 3.4);
    state.yaw += dyaw * blend;
    state.pitch = THREE.MathUtils.lerp(state.pitch, targetPitch, blend);
  }
}

let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const elapsed = now * 0.001;

  if (!world || !sparkles) {
    renderer.render(scene, camera);
    return;
  }

  if (state.mode === 'finale_cinematic') {
    state.roundExplodeTimer += dt;
    const totalDur = 9.5;
    const detonateAt = 1.75;
    const tC = state.roundExplodeTimer;
    const trollPos = world.trollRoot.position;

    if (tC < detonateAt) {
      // Phase 1: Intense zoom directly into the convulsing Troll as crimson Hell energy surges
      const corrupt = Math.min(1, tC / detonateAt);
      const easeIn = corrupt * corrupt;
      if (world.setTrollCorruption) {
        world.setTrollCorruption(corrupt, elapsed);
      }
      const radius = THREE.MathUtils.lerp(13.5, 7.6, easeIn);
      const camAngle = state.finaleStartAngle + corrupt * 0.24;
      const shake = (0.04 + corrupt * 0.18);

      camera.fov = 50 + easeIn * 10;
      camera.updateProjectionMatrix();

      camera.position.set(
        trollPos.x + Math.cos(camAngle) * radius + Math.sin(elapsed * 58) * shake,
        trollPos.y + 0.5 + Math.cos(elapsed * 49) * shake,
        trollPos.z + Math.sin(camAngle) * radius + Math.cos(elapsed * 53) * shake
      );
      camera.lookAt(trollPos.x, trollPos.y + 1.2, trollPos.z);

      world.explodeStep(dt, corrupt * 0.22, corrupt * 0.25, 0.0, 0.0, camera.position);
    } else {
      // Phase 2: Cataclysmic Troll detonation -> Slow-motion debris + full Hellscape + Giant Laughing Devil
      if (!state.finaleBurstTriggered) {
        state.finaleBurstTriggered = true;
        sound.playExplosion();
        sparkles.emitHellExplosion(tmpVecA.copy(trollPos).add(new THREE.Vector3(0, 1.4, 0)), state.quality);
        if (hellFlash) {
          hellFlash.classList.remove('hidden');
          hellFlash.classList.add('flash-on');
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              if (hellFlash) hellFlash.classList.remove('flash-on');
            });
          });
        }
      }

      const after = tC - detonateAt;
      const afterDur = totalDur - detonateAt;
      if (after >= 0.65 && state.finaleLaughCount === 0) {
        state.finaleLaughCount = 1;
        sound.playDevilLaugh();
      } else if (after >= 4.15 && state.finaleLaughCount === 1) {
        state.finaleLaughCount = 2;
        sound.playDevilLaugh();
      }

      const progress = Math.min(1, after / 1.8);
      const hellRaw = Math.min(1, 0.25 + (after / 2.2) * 0.75);
      const hellStrength = hellRaw * hellRaw * (3 - 2 * hellRaw);
      const devilStrength = Math.min(1, Math.max(0, (after - 0.3) / 1.5));
      const tOrbit = after / afterDur;

      // Dynamic FOV shock punch settling into wide panoramic vista
      const shockFov = Math.max(0, 1 - after / 0.9) * 16;
      camera.fov = 52 + shockFov + tOrbit * 6;
      camera.updateProjectionMatrix();

      const orbitAngle = state.finaleStartAngle + 0.24 + tOrbit * Math.PI * 1.45;
      const radius = 8.4 + Math.sin(Math.min(1, tOrbit * 1.2) * Math.PI * 0.5) * 14.0 + tOrbit * 4.0;
      const camY = trollPos.y + 0.2 + tOrbit * 2.4;
      const shakeAmp = Math.max(0.02, (1 - tOrbit * 0.65) * 0.26);

      camera.position.set(
        trollPos.x + Math.cos(orbitAngle) * radius + Math.sin(elapsed * 46) * shakeAmp,
        camY + Math.cos(elapsed * 40) * shakeAmp,
        trollPos.z + Math.sin(orbitAngle) * radius + Math.cos(elapsed * 43) * shakeAmp
      );
      // Look through the exploding Troll directly up toward the towering Laughing Devil
      camera.lookAt(trollPos.x, trollPos.y + 1.2 + devilStrength * 3.8, trollPos.z);

      // Slow-motion Troll explosion keeping shards dramatically visible around the crater
      world.explodeStep(dt, progress, hellStrength, 0.2, devilStrength, camera.position);
      if (world.houseAndShadow) world.houseAndShadow.explodeStep(dt);

      if (Math.random() < 0.72) {
        sparkles.emitHellExplosion(
          tmpVecA.copy(trollPos).add(new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 6, (Math.random() - 0.5) * 10)),
          state.quality
        );
      }
      if (hellStrength > 0.35 && Math.random() < 0.45) {
        sparkles.emitHellExplosion(
          tmpVecA.set((Math.random() - 0.5) * 34, -4 + Math.random() * 11, (Math.random() - 0.5) * 34),
          state.quality
        );
      }
    }

    sparkles.update(dt);
    renderer.render(scene, camera);

    if (tC >= totalDur) {
      if (hellFlash) {
        hellFlash.classList.add('hidden');
        hellFlash.classList.remove('flash-on');
      }
      triggerVictory();
    }
    return;
  }

  if (state.mode === 'round_explode') {
    state.roundExplodeTimer += dt;
    const explodeDuration = state.wave >= MAX_LEVELS ? 2.35 : 1.75;
    const progress = Math.min(1, state.roundExplodeTimer / explodeDuration);
    const shakeAmp = (1 - progress * 0.45) * 0.16;

    camera.rotation.set(
      state.pitch + Math.cos(elapsed * 58) * shakeAmp,
      state.yaw + Math.sin(elapsed * 64) * shakeAmp * 1.25,
      Math.sin(elapsed * 44) * shakeAmp,
      'YXZ'
    );
    world.explodeStep(dt, progress);
    if (world.houseAndShadow) world.houseAndShadow.explodeStep(dt);

    // Roaring fire bursts across the Troll, house, and sky horizon
    sparkles.emitFireExplosion(
      tmpVecA.copy(world.trollRoot.position).add(new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14)),
      state.quality
    );
    sparkles.emitFireExplosion(
      tmpVecA.set((Math.random() - 0.5) * 28, -5 + Math.random() * 14, (Math.random() - 0.5) * 28),
      state.quality
    );
    sparkles.update(dt);
    renderer.render(scene, camera);
    if (state.roundExplodeTimer >= explodeDuration) {
      finishRoundExplosion();
    }
    return;
  }

  if (state.mode === 'exploding') {
    state.deathTimer += dt;
    const p = Math.min(1, state.deathTimer / 0.8);
    camera.rotation.set(
      state.pitch + Math.cos(elapsed * 65) * 0.16,
      state.yaw + Math.sin(elapsed * 72) * 0.2,
      Math.sin(elapsed * 50) * 0.16,
      'YXZ'
    );
    world.explodeStep(dt, p);
    if (world.houseAndShadow) world.houseAndShadow.explodeStep(dt);
    sparkles.emitFireExplosion(
      tmpVecA.copy(camera.position).add(new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 8, (Math.random() - 0.5) * 14)),
      state.quality
    );
    sparkles.update(dt);
    renderer.render(scene, camera);
    if (state.deathTimer >= 0.8) {
      state.mode = 'screamer';
      state.deathTimer = 0;
      damageVignette.classList.add('hidden');
      if (screamerOverlay) screamerOverlay.classList.remove('hidden');
      sound.playScreamer();
    }
    return;
  }

  if (state.mode === 'screamer') {
    state.deathTimer += dt;
    if (state.deathTimer >= 2.25) {
      triggerGameOver();
    }
    return;
  }

  // Menu idle orbit preview inspired by Untitled.blend CameraAction
  if (state.mode === 'menu' || state.mode === 'gameover' || state.mode === 'victory') {
    const angle = elapsed * 0.18;
    camera.position.set(
      Math.cos(angle) * 26,
      -8.5 + Math.sin(elapsed * 0.6) * 0.8,
      Math.sin(angle) * 26
    );
    camera.lookAt(0, 3.6, 0);
  } else if (state.mode === 'playing') {
    applyMobileAimAssist(dt);
    // Player movement (WASD / Arrows / Touch Joystick) + camera punch jolt
    if (state.punchShake > 0) {
      state.punchShake = Math.max(0, state.punchShake - dt * 4.5);
    }
    const shakeX = state.punchShake > 0 ? Math.sin(elapsed * 55) * 0.08 * state.punchShake : 0;
    const shakeY = state.punchShake > 0 ? Math.cos(elapsed * 48) * 0.06 * state.punchShake : 0;
    camera.rotation.set(state.pitch + shakeY, state.yaw + shakeX, shakeX * 0.6, 'YXZ');

    let moveX = state.touchMoveX;
    let moveZ = state.touchMoveZ;
    if (state.keys.has('KeyW') || state.keys.has('ArrowUp')) moveZ += 1;
    if (state.keys.has('KeyS') || state.keys.has('ArrowDown')) moveZ -= 1;
    if (state.keys.has('KeyD') || state.keys.has('ArrowRight')) moveX += 1;
    if (state.keys.has('KeyA') || state.keys.has('ArrowLeft')) moveX -= 1;

    const moveMag = Math.min(1, Math.hypot(moveX, moveZ));
    if (moveMag > 0.05) {
      moveForward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
      moveRight.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
      tmpVecA
        .set(0, 0, 0)
        .addScaledVector(moveForward, moveZ)
        .addScaledVector(moveRight, moveX)
        .normalize()
        .multiplyScalar(13.5 * moveMag * dt);
      camera.position.add(tmpVecA);

      // Keep inside clearing
      const horizLen = Math.hypot(camera.position.x, camera.position.z);
      if (horizLen > 34) {
        const s = 34 / horizLen;
        camera.position.x *= s;
        camera.position.z *= s;
      }
      state.walkBobPhase += dt * 9.5;
    } else {
      state.walkBobPhase += dt * 1.8;
    }
    camera.position.y = -9.15 + Math.sin(state.walkBobPhase) * (moveMag > 0.05 ? 0.12 : 0.03);
  }

  // Timers + hold-to-fire auto-shoot
  if (state.fireCooldown > 0) state.fireCooldown -= dt;
  if (state.invulnTimer > 0) state.invulnTimer -= dt;
  if (state.mode === 'playing' && state.firingHeld && !state.reloading && state.fireCooldown <= 0) {
    shoot();
  }
  if (state.reloading) {
    state.reloadTimer -= dt;
    if (state.reloadTimer <= 0) {
      state.reloading = false;
      state.ammo = state.maxAmmo;
      updateHUD();
    }
  }
  if (state.comboTimer > 0) {
    state.comboTimer -= dt;
    if (state.comboTimer <= 0 && state.combo > 1) {
      state.combo = 1;
      updateHUD();
    }
  }
  if (state.hitmarkerTimer > 0) {
    state.hitmarkerTimer -= dt;
    if (state.hitmarkerTimer <= 0) hitmarker.classList.add('hidden');
  }
  if (state.critTimer > 0) {
    state.critTimer -= dt;
    if (state.critTimer <= 0) critCallout.classList.add('hidden');
  }
  if (state.vignetteTimer > 0) {
    state.vignetteTimer -= dt;
    if (state.vignetteTimer <= 0) damageVignette.classList.add('hidden');
  }
  if (state.waveTransitionTimer > 0) {
    state.waveTransitionTimer -= dt;
    if (state.waveTransitionTimer <= 0) waveBanner.classList.add('hidden');
  }
  if (state.mode === 'playing') {
    state.playElapsed += dt;
    if (!state.rainbowShown && (state.playElapsed >= 12 || state.wave >= 2)) {
      state.rainbowShown = true;
    }
    if (state.rainbowShown && state.rainbowStrength < 1) {
      state.rainbowStrength = Math.min(1, state.rainbowStrength + dt * 0.28);
      if (world.setRainbowVisibility) world.setRainbowVisibility(state.rainbowStrength);
    }
  }

  // First-person hand + gun recoil & sway
  state.recoilAmount = Math.max(0, state.recoilAmount - dt * 6.5);
  const reloadDip = state.reloading ? Math.sin((1 - state.reloadTimer / 0.85) * Math.PI) * 0.2 : 0;
  world.weaponGroup.position.set(
    world.weaponBasePos.x + Math.sin(state.walkBobPhase * 0.5) * 0.008,
    world.weaponBasePos.y + Math.abs(Math.cos(state.walkBobPhase * 0.5)) * 0.008 + state.recoilAmount * 0.035 - reloadDip,
    world.weaponBasePos.z + state.recoilAmount * 0.075
  );
  world.weaponGroup.rotation.set(state.recoilAmount * 0.24 - reloadDip * 1.1, 0, -state.recoilAmount * 0.08);

  if (state.flashTimer > 0) {
    state.flashTimer -= dt;
    world.muzzleFlashMat.opacity = Math.max(0, state.flashTimer / 0.075);
  } else {
    world.muzzleFlashMat.opacity = 0;
  }

  // Troll animation & AI movement
  const speedMul = 1 + (state.wave - 1) * 0.28;
  state.trollPhase += dt * 1.25 * speedMul;

  if (state.mode === 'playing' && state.waveTransitionTimer <= 0) {
    const targetX = Math.sin(state.trollPhase) * (6.5 + Math.min(8, state.wave * 1.4));
    const targetY = Math.sin(state.trollPhase * 1.7) * 1.8;
    const targetZ = Math.cos(state.trollPhase * 0.85) * 5.2;
    state.trollOffset.x = THREE.MathUtils.lerp(state.trollOffset.x, targetX, dt * 2.5);
    state.trollOffset.y = THREE.MathUtils.lerp(state.trollOffset.y, targetY, dt * 2.5);
    state.trollOffset.z = THREE.MathUtils.lerp(state.trollOffset.z, targetZ, dt * 2.5);

    state.attackTimer -= dt;
    if (state.attackTimer <= 0) {
      spawnTrollProjectile(0);
      if (state.wave >= 2 || Math.random() < 0.4) {
        spawnTrollProjectile((Math.random() < 0.5 ? -1 : 1) * 3.2);
      }
      state.attackTimer = Math.max(0.6, 1.65 - state.wave * 0.24);
    }
  } else {
    state.trollOffset.set(0, Math.sin(elapsed * 1.5) * 0.45, 0);
  }

  state.trollKnockback.multiplyScalar(Math.max(0, 1 - dt * 8));
  world.trollRoot.position.copy(world.trollPivot).add(state.trollOffset).add(state.trollKnockback);

  // Troll spinning dance & audio-synced mouth animation (Trolololo!)
  const vocalLevel = sound.songPlaying ? sound.getVocalMouthLevel() : 0;
  const targetMouth = sound.songPlaying
    ? THREE.MathUtils.clamp(vocalLevel * 1.15 + Math.max(0, Math.sin(elapsed * 16.0)) * 0.22 * vocalLevel, 0, 1)
    : (state.mode === 'menu' ? Math.max(0, Math.sin(elapsed * 4.2)) * 0.25 : 0);
  const mouthLerp = targetMouth > state.trollMouth ? dt * 22 : dt * 14;
  state.trollMouth = THREE.MathUtils.lerp(state.trollMouth, targetMouth, Math.min(1, mouthLerp));

  if (world.trollHeadMat) {
    world.trollHeadMat.uniforms.uMouth.value = state.trollMouth;
    world.trollHeadMat.uniforms.uTime.value = elapsed;
  }

  const danceEnergy = sound.songPlaying ? 0.55 + state.trollMouth * 0.95 : 0.4;
  state.trollSpin += dt * (2.35 + danceEnergy * 1.85);
  state.trollDancePhase += dt * (6.4 + danceEnergy * 2.0);

  world.trollAnchor.rotation.set(
    Math.sin(state.trollDancePhase) * 0.1 * danceEnergy,
    state.trollSpin,
    Math.sin(state.trollDancePhase * 0.5) * 0.17 * danceEnergy
  );
  world.trollAnchor.position.y = Math.abs(Math.sin(state.trollDancePhase * 0.5)) * (0.35 + danceEnergy * 0.55);

  for (const part of world.trollBodyParts) {
    if (part.userData.isArm) {
      const side = part.userData.partName === 'Empty.008' ? 1 : -1;
      const swing = Math.sin(state.trollDancePhase * 1.1 + side * 0.6) * (0.38 + danceEnergy * 0.35);
      tmpDanceEuler.set(swing * 0.45, 0, side * swing);
      tmpDanceQuat.setFromEuler(tmpDanceEuler);
      part.quaternion.copy(part.userData.baseQuat).multiply(tmpDanceQuat);
    }
  }
  for (const part of world.trollHeadParts) {
    part.position.y = part.userData.basePos.y + Math.sin(state.trollDancePhase) * 0.16;
  }

  // Hit flash tint on Troll
  if (state.hitFlashTimer > 0) {
    state.hitFlashTimer -= dt;
    for (const m of world.trollMaterials) m.color.setHex(0xff7ae5);
  } else {
    for (const m of world.trollMaterials) m.color.setHex(0xffffff);
  }

  // Update Troll homing video projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;

    // Steer continuously toward the player so videos actively chase them!
    tmpVecA.subVectors(camera.position, p.mesh.position);
    const dist = tmpVecA.length();
    if (dist > 0.01) {
      tmpVecA.divideScalar(dist).multiplyScalar(p.speed);
      p.vel.lerp(tmpVecA, Math.min(1, dt * (3.8 + state.wave * 0.55)));
    }

    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.lookAt(camera.position);
    videoPool.updateAudio(p.slot, dist);

    if (dist < 1.8 && state.mode === 'playing') {
      if (state.invulnTimer <= 0) {
        state.playerHp -= 14;
        state.invulnTimer = 0.32;
        state.combo = 1;
        state.vignetteTimer = 0.28;
        state.punchShake = 0.65;
        damageVignette.classList.remove('hidden');
        sound.playPlayerHit();
        updateHUD();
        if (state.playerHp <= 0) {
          triggerDeathSequence();
          break;
        }
      }
      p.life = 0;
    }

    if (p.life <= 0) {
      removeProjectileAt(i);
    }
  }

  // Update 3D House bugged Bacon Hair crowd, smaller Slenderman XP, and Level 2 Minecraft Steve
  if (world.houseAndShadow) {
    world.houseAndShadow.update(dt, elapsed, state.mode, camera.position, state.yaw, (punchDir) => {
      if (state.mode !== 'playing' || state.invulnTimer > 0) return;
      state.playerHp -= 4;
      state.invulnTimer = 0.25;
      state.vignetteTimer = 0.18;
      state.punchShake = 0.35;
      camera.position.addScaledVector(punchDir, 0.45);
      const pLen = Math.hypot(camera.position.x, camera.position.z);
      if (pLen > 34) {
        const s = 34 / pLen;
        camera.position.x *= s;
        camera.position.z *= s;
      }
      damageVignette.classList.remove('hidden');
      sound.playPunch();
      updateHUD();
      if (state.playerHp <= 0) {
        triggerDeathSequence();
      }
    }, state.wave);
    if (state.mode === 'playing' && slenderRow && slenderHpBar) {
      const ss = world.houseAndShadow.getSlenderStatus();
      slenderRow.classList.toggle('hidden', !ss.active);
      if (ss.active) {
        slenderHpBar.style.width = `${Math.max(0, (ss.hp / ss.maxHp) * 100)}%`;
      }
    }
  }

  // Update animated background (Windows XP 360° Bliss or classic clouds)
  if (world.updateBackground) {
    world.updateBackground(elapsed, camera);
  }

  // Ambient tree pink sparkles (brillo.001) + light winter snow
  if (world.brilloMesh) {
    sparkles.emitAmbientSnowAndPink(camera.position, world.brilloMesh.position, dt, state.quality);
  }
  sparkles.update(dt);

  renderer.render(scene, camera);
}

async function init() {
  applyRenderScale();
  setupInput();
  world = await buildSnowsnobScene(scene, camera, 'xp');
  sparkles = new PinkSparkleSystem(scene, world.brilloImage);
  applyRenderScale();
  aimCameraAtTroll();
  requestAnimationFrame(animate);
}

init().catch((err) => {
  console.error('Error initializing Snowsnob:', err);
  overlayDesc.textContent = `Error cargando la escena: ${err.message}`;
});
