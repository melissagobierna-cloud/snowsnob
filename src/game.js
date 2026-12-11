import * as THREE from 'three';
import { buildSnowsnobScene } from './sceneBuilder.js';
import { PinkSparkleSystem } from './sparkles.js';
import { SoundEngine } from './audio.js';
import { VideoAttackPool } from './videoProjectiles.js';

const canvas = document.getElementById('game-canvas');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayDesc = document.getElementById('overlay-desc');
const overlaySubstory = document.getElementById('overlay-substory');
const pickersWrap = document.getElementById('pickers-wrap');
const statsSummary = document.getElementById('stats-summary');
const playBtn = document.getElementById('play-btn');
const endlessBtn = document.getElementById('endless-btn');
const hud = document.getElementById('hud');
const damageVignette = document.getElementById('damage-vignette');

const playerHpBar = document.getElementById('player-hp-bar');
const playerHpText = document.getElementById('player-hp-text');
const trollHpBar = document.getElementById('troll-hp-bar');
const trollHpText = document.getElementById('troll-hp-text');
const waveLabel = document.getElementById('wave-label');
const scoreVal = document.getElementById('score-val');
const comboVal = document.getElementById('combo-val');
const ammoVal = document.getElementById('ammo-val');
const reloadHint = document.getElementById('reload-hint');
const fpsBadge = document.getElementById('fps-badge');
const gpuBtn = document.getElementById('gpu-btn');
const muteBtn = document.getElementById('mute-btn');
const crosshair = document.getElementById('crosshair');
const hitmarker = document.getElementById('hitmarker');
const critCallout = document.getElementById('crit-callout');
const waveBanner = document.getElementById('wave-banner');
const storyToast = document.getElementById('story-toast');
const slenderRow = document.getElementById('slender-row');
const slenderHpBar = document.getElementById('slender-hp-bar');

const sumScore = document.getElementById('sum-score');
const sumWave = document.getElementById('sum-wave');
const sumAcc = document.getElementById('sum-acc');
const sumHs = document.getElementById('sum-hs');

const QUALITY_LABELS = {
  low: 'GPU: Bajo',
  medium: 'GPU: Medio',
  high: 'GPU: Alto',
};

const QUALITY_DPR = {
  low: 1.0,
  medium: 1.35,
  high: 1.75,
};

// Renderer configured for maximum low-end GPU efficiency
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
const overlayBadge = document.getElementById('overlay-badge');
const urlParams = new URLSearchParams(window.location.search);
const initialVersion = urlParams.get('version') === 'snow' ? 'snow' : 'xp';

const state = {
  quality: 'low',
  version: initialVersion, // 'xp' | 'snow'
  mode: 'menu', // 'menu' | 'playing' | 'paused' | 'gameover' | 'victory'
  endlessMode: false,
  score: 0,
  combo: 1,
  comboTimer: 0,
  wave: 1,
  playerHp: 100,
  trollHp: 120,
  trollMaxHp: 120,
  ammo: 12,
  maxAmmo: 12,
  reloading: false,
  reloadTimer: 0,
  fireCooldown: 0,
  shotsFired: 0,
  shotsHit: 0,
  headshots: 0,
  slendersBanished: 0,
  recoilAmount: 0,
  flashTimer: 0,
  hitFlashTimer: 0,
  hitmarkerTimer: 0,
  critTimer: 0,
  vignetteTimer: 0,
  storyTimer: 0,
  waveTransitionTimer: 0,
  playElapsed: 0,
  rainbowShown: false,
  rainbowStrength: 0,
  attackTimer: 2.2,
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

function applyQuality(q) {
  state.quality = q;
  document.body.classList.toggle('low-gpu', q === 'low');
  const maxDpr = QUALITY_DPR[q] || 1.0;
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  if (sparkles) {
    sparkles.setQuality(q, window.innerHeight, dpr);
  }
  gpuBtn.textContent = QUALITY_LABELS[q];
  document.querySelectorAll('.qp-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.quality === q);
  });
}

function showStoryToast(text, duration = 4.2) {
  if (!storyToast) return;
  storyToast.textContent = text;
  storyToast.classList.remove('hidden');
  state.storyTimer = duration;
}

async function applyVersion(version, rebuildWorld = true) {
  state.version = version === 'snow' ? 'snow' : 'xp';
  const isXp = state.version === 'xp';
  if (bossName) {
    bossName.textContent = isXp ? 'EL TROLL DEL TROLOLOLO' : 'EL TROLL DEL ÁRBOL';
  }
  if (state.mode === 'menu') {
    if (overlayBadge) {
      overlayBadge.textContent = isXp
        ? 'PRÓLOGO · CYBER 2006 · WINDOWS XP'
        : 'PRÓLOGO · PARQUE NEVADO · BLANCO Y NEGRO';
    }
    if (overlayTitle) overlayTitle.textContent = 'SNOWSNOB';
    overlayDesc.innerHTML = isXp
      ? 'Año 2006, 3:14 AM. Abriste <b>trololo_crack_FINAL.exe</b> en la PC de un cyber. La casita del escritorio colapsó: los tocinos se bugean atravesando las paredes y algunos escapan por las colinas.'
      : 'Año 2006, 3:14 AM. El parque nevado se corrompió: los tocinos atraviesan la casita bugeados y algunos escapan por la nieve.';
    if (overlaySubstory) {
      overlaySubstory.innerHTML =
        'El Troll no para de girar cantando Trolololo, mientras <b>Slenderman XP</b> (brillante como brillantina) te acecha <b>siempre por la espalda</b> para darte puñetazos. Sobrevive 3 actos hasta que salga el arcoíris y cierra el sistema.';
    }
  }
  document.querySelectorAll('.vp-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.version === state.version);
  });
  if (rebuildWorld && world && world.setBackgroundVersion) {
    await world.setBackgroundVersion(state.version);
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

  waveLabel.textContent = `ACTO ${state.wave}`;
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

function spawnTrollProjectile() {
  if (!world || state.waveTransitionTimer > 0) return;
  if (projectiles.length >= 6) {
    removeProjectileAt(0);
  }
  const slot = videoPool.acquire(2.8);
  const mesh = slot.mesh;
  mesh.position.copy(world.trollRoot.position).add(tmpVecA.set(0, 1.0, 0));
  mesh.lookAt(camera.position);

  const vel = new THREE.Vector3()
    .subVectors(camera.position, mesh.position)
    .normalize()
    .multiplyScalar(12.5 + state.wave * 2.2);

  scene.add(mesh);
  projectiles.push({ slot, mesh, vel, life: 4.5, radius: 1.25 });
}

function tryPointerLock() {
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

function startNewGame() {
  sound.unlock();
  sound.startSong(true);
  videoPool.unlock();
  clearProjectiles();
  state.endlessMode = false;
  state.score = 0;
  state.combo = 1;
  state.comboTimer = 0;
  state.wave = 1;
  state.playerHp = 100;
  state.trollMaxHp = 120;
  state.trollHp = 120;
  state.ammo = state.maxAmmo;
  state.reloading = false;
  state.shotsFired = 0;
  state.shotsHit = 0;
  state.headshots = 0;
  state.slendersBanished = 0;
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
  state.attackTimer = 2.0;
  state.waveTransitionTimer = 0;

  if (world.setRainbowVisibility) {
    world.setRainbowVisibility(0);
  }
  if (world.houseAndShadow) {
    world.houseAndShadow.reset();
  }
  world.trollRoot.position.copy(world.trollPivot);
  aimCameraAtTroll();

  state.mode = 'playing';
  overlay.classList.add('hidden');
  statsSummary.classList.add('hidden');
  endlessBtn.classList.add('hidden');
  hud.classList.remove('hidden');
  updateHUD();
  showStoryToast('ACTO 1: Los tocinos atraviesan la casita bugeados. ¡Vigila tu espalda contra Slenderman XP!', 4.6);

  tryPointerLock();
}

function populateEndStats() {
  const acc = state.shotsFired > 0 ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
  sumScore.textContent = state.score.toLocaleString('es-ES');
  sumWave.textContent = state.wave;
  sumAcc.textContent = `${acc}%`;
  sumHs.textContent = state.headshots;
}

function triggerGameOver() {
  state.mode = 'gameover';
  sound.stopSong();
  clearProjectiles();
  if (document.pointerLockElement === canvas && document.exitPointerLock) {
    document.exitPointerLock();
  }
  hud.classList.add('hidden');
  overlay.classList.remove('hidden');
  statsSummary.classList.remove('hidden');
  pickersWrap.classList.remove('hidden');
  endlessBtn.classList.add('hidden');

  if (overlayBadge) overlayBadge.textContent = 'FINAL MALO · PANTALLA DEL DESTINO';
  if (overlayTitle) overlayTitle.textContent = 'REINICIADO';
  overlayDesc.innerHTML =
    'Entre gatos voladores y un puñetazo por la espalda de <b>Slenderman XP</b>, el sistema colapsó por completo.';
  if (overlaySubstory) {
    overlaySubstory.textContent =
      'Tu PC se reinició en 2004 con 47 tocinos atrapados en la puerta de la casa y la canción del Troll sonando en bucle.';
  }
  playBtn.textContent = 'REINTENTAR HISTORIA';
  populateEndStats();
}

function triggerVictory() {
  state.mode = 'victory';
  sound.stopSong();
  clearProjectiles();
  if (document.pointerLockElement === canvas && document.exitPointerLock) {
    document.exitPointerLock();
  }
  hud.classList.add('hidden');
  overlay.classList.remove('hidden');
  statsSummary.classList.remove('hidden');
  pickersWrap.classList.remove('hidden');
  endlessBtn.classList.remove('hidden');

  if (overlayBadge) overlayBadge.textContent = 'FINAL BUENO · WINDOWS XP CERRADO';
  if (overlayTitle) overlayTitle.textContent = 'SOBREVIVISTE';
  overlayDesc.innerHTML =
    'Con el último disparo bajo el arcoíris del cielo, el Troll cerró la boca para siempre y <b>Slenderman XP</b> se disolvió en pura brillantina.';
  if (overlaySubstory) {
    overlaySubstory.textContent =
      `La casita dejó de glitchearse (aunque los tocinos escapados siguen corriendo por el prado eternamente). Derribaste a Slenderman XP ${state.slendersBanished} veces y escapaste del cyber.`;
  }
  playBtn.textContent = 'REINICIAR HISTORIA';
  populateEndStats();
}

function startReload() {
  if (state.reloading || state.ammo === state.maxAmmo || state.mode !== 'playing') return;
  state.reloading = true;
  state.reloadTimer = 0.85;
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
  state.fireCooldown = 0.16;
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
    if (distToRay <= p.radius * p.radius * 1.45) {
      sparkles.emitImpactBurst(p.mesh.position, false, state.quality);
      sound.playHit(false);
      state.score += 35 * state.combo;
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
          state.slendersBanished += 1;
          sparkles.emitImpactBurst(res.worldPos, true, state.quality);
          showStoryToast('¡SLENDERMAN XP DISUELTO EN BRILLANTINA! Volverá por tu espalda pronto...', 3.5);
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
  sound.playWaveClear();

  state.score += 500 * state.wave;

  if (state.wave === 3 && !state.endlessMode) {
    triggerVictory();
    return;
  }

  state.wave += 1;
  state.trollMaxHp = 120 + (state.wave - 1) * 55;
  state.trollHp = state.trollMaxHp;
  state.playerHp = Math.min(100, state.playerHp + 25);
  state.waveTransitionTimer = 1.65;

  waveBanner.textContent = state.wave === 3 ? 'ACTO FINAL' : `ACTO ${state.wave}`;
  waveBanner.classList.remove('hidden');

  if (state.wave === 2) {
    showStoryToast('ACTO 2: Algunos tocinos escaparon al prado. Slenderman XP te busca por la espalda.', 4.5);
  } else if (state.wave === 3) {
    showStoryToast('ACTO FINAL: ¡El cielo se abre con el arcoíris! Derrota al Troll para cerrar Windows XP.', 4.8);
  }
  updateHUD();
}

function setupInput() {
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    applyQuality(state.quality);
  });

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    state.keys.add(code);
    if (code === 'KeyR') startReload();
    if (code === 'Space' && state.mode === 'playing') {
      e.preventDefault();
      shoot();
    }
    if (code === 'Escape' && state.mode === 'playing' && document.pointerLockElement !== canvas) {
      pauseGame();
    }
  });

  window.addEventListener('keyup', (e) => {
    state.keys.delete(e.code);
  });

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === canvas) {
      state.dragging = false;
    }
  });

  canvas.addEventListener('mousedown', (e) => {
    if (state.mode !== 'playing') return;
    if (e.button !== 0) return;

    if (document.pointerLockElement === canvas) {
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
    const sens = 0.0022;
    if (document.pointerLockElement === canvas) {
      state.yaw -= e.movementX * sens;
      state.pitch = THREE.MathUtils.clamp(state.pitch - e.movementY * sens, -1.1, 1.15);
    } else if (state.dragging) {
      const dx = e.clientX - state.lastPointerX;
      const dy = e.clientY - state.lastPointerY;
      state.lastPointerX = e.clientX;
      state.lastPointerY = e.clientY;
      if (Math.abs(dx) + Math.abs(dy) > 2) state.dragMoved = true;
      state.yaw -= dx * sens * 1.4;
      state.pitch = THREE.MathUtils.clamp(state.pitch - dy * sens * 1.4, -1.1, 1.15);
    }
  });

  window.addEventListener('mouseup', (e) => {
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

  if (endlessBtn) {
    endlessBtn.addEventListener('click', () => {
      state.endlessMode = true;
      state.wave = 4;
      state.trollMaxHp = 120 + (state.wave - 1) * 55;
      state.trollHp = state.trollMaxHp;
      state.playerHp = 100;
      state.mode = 'playing';
      endlessBtn.classList.add('hidden');
      overlay.classList.add('hidden');
      statsSummary.classList.add('hidden');
      hud.classList.remove('hidden');
      sound.unlock();
      sound.startSong(false);
      videoPool.unlock();
      updateHUD();
      showStoryToast('MODO INFINITO: El cielo XP sigue abierto con el arcoíris.', 3.8);
      tryPointerLock();
    });
  }

  gpuBtn.addEventListener('click', () => {
    const order = ['low', 'medium', 'high'];
    const next = order[(order.indexOf(state.quality) + 1) % order.length];
    applyQuality(next);
  });

  muteBtn.addEventListener('click', () => {
    sound.setMuted(!sound.muted);
    videoPool.setMuted(sound.muted);
    muteBtn.textContent = sound.muted ? '🔇' : '🔊';
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state.mode === 'playing') {
      pauseGame();
    }
  });

  document.querySelectorAll('.qp-btn').forEach((btn) => {
    btn.addEventListener('click', () => applyQuality(btn.dataset.quality));
  });

  document.querySelectorAll('.vp-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyVersion(btn.dataset.version).catch((err) => {
        console.error('Error switching version:', err);
      });
    });
  });
}

function pauseGame() {
  state.mode = 'paused';
  sound.pauseSong();
  videoPool.pauseAll();
  overlay.classList.remove('hidden');
  statsSummary.classList.add('hidden');
  endlessBtn.classList.add('hidden');
  if (overlayBadge) overlayBadge.textContent = 'PAUSA · WINDOWS XP EN SUSPENSIÓN';
  if (overlayTitle) overlayTitle.textContent = 'PAUSA';
  overlayDesc.textContent = 'El Troll sigue girando y los tocinos siguen bugeados en la casa.';
  if (overlaySubstory) overlaySubstory.textContent = 'Pulsa CONTINUAR para seguir defendiéndote de Slenderman XP.';
  playBtn.textContent = 'CONTINUAR';
}

function resumeGame() {
  state.mode = 'playing';
  sound.unlock();
  sound.resumeSong();
  videoPool.unlock();
  videoPool.resumeActive();
  overlay.classList.add('hidden');
  hud.classList.remove('hidden');
  tryPointerLock();
}

// FPS monitoring
let fpsFrames = 0;
let fpsAccum = 0;

let lastTime = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  const elapsed = now * 0.001;

  // FPS meter
  fpsFrames += 1;
  fpsAccum += dt;
  if (fpsAccum >= 0.5) {
    const fps = Math.round(fpsFrames / fpsAccum);
    fpsBadge.textContent = `${fps} FPS`;
    fpsFrames = 0;
    fpsAccum = 0;
  }

  if (!world || !sparkles) {
    renderer.render(scene, camera);
    return;
  }

  // Menu idle orbit preview inspired by Untitled.blend CameraAction
  if (state.mode === 'menu' || state.mode === 'gameover') {
    const angle = elapsed * 0.18;
    camera.position.set(
      Math.cos(angle) * 26,
      -8.5 + Math.sin(elapsed * 0.6) * 0.8,
      Math.sin(angle) * 26
    );
    camera.lookAt(0, 3.6, 0);
  } else if (state.mode === 'playing') {
    // Player movement (WASD / Arrows) + camera punch jolt
    if (state.punchShake > 0) {
      state.punchShake = Math.max(0, state.punchShake - dt * 4.5);
    }
    const shakeX = state.punchShake > 0 ? Math.sin(elapsed * 55) * 0.08 * state.punchShake : 0;
    const shakeY = state.punchShake > 0 ? Math.cos(elapsed * 48) * 0.06 * state.punchShake : 0;
    camera.rotation.set(state.pitch + shakeY, state.yaw + shakeX, shakeX * 0.6, 'YXZ');

    let moveX = 0;
    let moveZ = 0;
    if (state.keys.has('KeyW') || state.keys.has('ArrowUp')) moveZ += 1;
    if (state.keys.has('KeyS') || state.keys.has('ArrowDown')) moveZ -= 1;
    if (state.keys.has('KeyD') || state.keys.has('ArrowRight')) moveX += 1;
    if (state.keys.has('KeyA') || state.keys.has('ArrowLeft')) moveX -= 1;

    if (moveX !== 0 || moveZ !== 0) {
      moveForward.set(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
      moveRight.set(Math.cos(state.yaw), 0, -Math.sin(state.yaw));
      tmpVecA
        .set(0, 0, 0)
        .addScaledVector(moveForward, moveZ)
        .addScaledVector(moveRight, moveX)
        .normalize()
        .multiplyScalar(13.5 * dt);
      camera.position.add(tmpVecA);

      // Keep inside snowy clearing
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
    camera.position.y = -9.15 + Math.sin(state.walkBobPhase) * (moveX || moveZ ? 0.12 : 0.03);
  }

  // Timers
  if (state.fireCooldown > 0) state.fireCooldown -= dt;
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
  if (state.storyTimer > 0) {
    state.storyTimer -= dt;
    if (state.storyTimer <= 0 && storyToast) storyToast.classList.add('hidden');
  }
  if (state.mode === 'playing') {
    state.playElapsed += dt;
    if (!state.rainbowShown && (state.playElapsed >= 12 || state.wave >= 2)) {
      state.rainbowShown = true;
      showStoryToast('✨ UN ARCOÍRIS APARECIÓ EN EL CIELO DE WINDOWS XP ✨', 4.5);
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
      spawnTrollProjectile();
      state.attackTimer = Math.max(1.05, 2.7 - state.wave * 0.28);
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

  // Update Troll video projectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.lookAt(camera.position);

    const dist = p.mesh.position.distanceTo(camera.position);
    videoPool.updateAudio(p.slot, dist);

    if (dist < 1.65 && state.mode === 'playing') {
      state.playerHp -= 15;
      state.combo = 1;
      state.vignetteTimer = 0.28;
      damageVignette.classList.remove('hidden');
      sound.playPlayerHit();
      updateHUD();
      p.life = 0;
      if (state.playerHp <= 0) {
        triggerGameOver();
        break;
      }
    }

    if (p.life <= 0) {
      removeProjectileAt(i);
    }
  }

  // Update 3D House bugged Bacon Hair crowd + Windows XP Slenderman (attacks from behind!)
  if (world.houseAndShadow) {
    world.houseAndShadow.update(dt, elapsed, state.mode, camera.position, state.yaw, (punchDir) => {
      if (state.mode !== 'playing') return;
      state.playerHp -= 10;
      state.combo = 1;
      state.vignetteTimer = 0.28;
      state.punchShake = 1.0;
      camera.position.addScaledVector(punchDir, 1.35);
      const pLen = Math.hypot(camera.position.x, camera.position.z);
      if (pLen > 34) {
        const s = 34 / pLen;
        camera.position.x *= s;
        camera.position.z *= s;
      }
      damageVignette.classList.remove('hidden');
      sound.playPunch();
      showStoryToast('¡SLENDERMAN XP TE GOLPEÓ POR LA ESPALDA!', 2.0);
      updateHUD();
      if (state.playerHp <= 0) {
        triggerGameOver();
      }
    });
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
  applyQuality('low');
  await applyVersion(state.version, false);
  setupInput();
  world = await buildSnowsnobScene(scene, camera, state.version);
  sparkles = new PinkSparkleSystem(scene, world.brilloImage);
  applyQuality(state.quality);
  aimCameraAtTroll();
  requestAnimationFrame(animate);
}

init().catch((err) => {
  console.error('Error initializing Snowsnob:', err);
  overlayDesc.textContent = `Error cargando la escena: ${err.message}`;
});
