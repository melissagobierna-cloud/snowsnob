import * as THREE from 'three';

const VIDEO_CATALOG = [
  { src: './assets/videos/cat1.mp4', aspect: 254 / 360 },
  { src: './assets/videos/cat2.mp4', aspect: 226 / 360 },
  { src: './assets/videos/cat3.mp4', aspect: 292 / 360 },
  { src: './assets/videos/cat4.mp4', aspect: 202 / 360 },
  { src: './assets/videos/cat5.mp4', aspect: 360 / 322 },
  { src: './assets/videos/cat6.mp4', aspect: 202 / 360 },
];

/**
 * Pre-allocated pool of H.264 video projectiles with audio.
 * Reuses <video> elements, VideoTextures, PlaneGeometry, and MeshBasicMaterials
 * to avoid per-attack allocations and minimize GPU texture upload overhead.
 */
export class VideoAttackPool {
  constructor() {
    this.muted = false;
    this.sharedGeometry = new THREE.PlaneGeometry(1, 1);
    this.bag = [];
    this.slots = VIDEO_CATALOG.map((item, idx) => this._createSlot(item, idx));
    this._refillBag();
  }

  _createSlot(item, id) {
    const video = document.createElement('video');
    video.src = item.src;
    video.preload = 'auto';
    video.loop = true;
    video.playsInline = true;
    video.muted = true; // Unlocked silently on first user gesture
    video.volume = 0.85;
    video.crossOrigin = 'anonymous';

    const texture = new THREE.VideoTexture(video);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;

    const material = new THREE.MeshBasicMaterial({
      map: texture,
      side: THREE.FrontSide,
      transparent: false,
      fog: false,
    });

    const mesh = new THREE.Mesh(this.sharedGeometry, material);
    mesh.renderOrder = 25;

    return {
      id,
      video,
      texture,
      material,
      mesh,
      aspect: item.aspect,
      inUse: false,
      unlocked: false,
      acquiredAt: 0,
    };
  }

  _refillBag() {
    this.bag = this.slots.map((_, i) => i);
    for (let i = this.bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = this.bag[i];
      this.bag[i] = this.bag[j];
      this.bag[j] = tmp;
    }
  }

  /**
   * Must be called inside a user gesture (click/keydown) so all <video>
   * elements are permitted to play with audio during requestAnimationFrame.
   */
  unlock() {
    for (const slot of this.slots) {
      if (slot.unlocked) continue;
      slot.unlocked = true;
      slot.video.muted = true;
      try {
        const p = slot.video.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (!slot.inUse) {
              slot.video.pause();
              if (slot.video.readyState >= 1) {
                slot.video.currentTime = 0;
              }
            } else {
              slot.video.muted = this.muted;
            }
          }).catch(() => {
            slot.unlocked = false;
          });
        }
      } catch (_) {
        slot.unlocked = false;
      }
    }
  }

  setMuted(muted) {
    this.muted = muted;
    for (const slot of this.slots) {
      if (slot.inUse) {
        slot.video.muted = muted;
      }
    }
  }

  /**
   * Acquire an idle video slot (or the oldest active slot if all 6 are in flight).
   */
  acquire(baseHeight = 2.75) {
    let chosen = null;

    if (this.bag.length === 0) {
      this._refillBag();
    }

    // Prefer an unused video from the shuffled deck
    for (let i = 0; i < this.bag.length; i++) {
      const candidate = this.slots[this.bag[i]];
      if (!candidate.inUse) {
        this.bag.splice(i, 1);
        chosen = candidate;
        break;
      }
    }

    if (!chosen) {
      for (const candidate of this.slots) {
        if (!candidate.inUse) {
          chosen = candidate;
          break;
        }
      }
    }

    // Fallback: recycle the oldest in-flight slot if >6 projectiles exist at once
    if (!chosen) {
      chosen = this.slots.reduce((oldest, cur) =>
        cur.acquiredAt < oldest.acquiredAt ? cur : oldest
      );
      if (chosen.mesh.parent) {
        chosen.mesh.parent.remove(chosen.mesh);
      }
    }

    chosen.inUse = true;
    chosen.acquiredAt = performance.now();

    const vid = chosen.video;
    const aspect =
      vid.videoWidth > 0 && vid.videoHeight > 0
        ? vid.videoWidth / vid.videoHeight
        : chosen.aspect;
    chosen.mesh.scale.set(baseHeight * aspect, baseHeight, 1);

    if (vid.readyState >= 1) {
      vid.currentTime = 0;
    }
    vid.muted = this.muted;
    vid.volume = 0.65;

    const playPromise = vid.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        // If unmuted autoplay was still blocked, keep video playing muted
        vid.muted = true;
        vid.play().catch(() => {});
      });
    }

    return chosen;
  }

  updateAudio(slot, distance) {
    if (!slot || !slot.inUse) return;
    if (this.muted) {
      slot.video.muted = true;
      return;
    }
    slot.video.muted = false;
    const proximity = THREE.MathUtils.clamp(1 - distance / 36, 0, 1);
    slot.video.volume = 0.35 + proximity * 0.65;
  }

  release(slot) {
    if (!slot) return;
    slot.inUse = false;
    slot.video.pause();
    slot.video.muted = true;
    if (slot.video.readyState >= 1) {
      slot.video.currentTime = 0;
    }
  }

  pauseAll() {
    for (const slot of this.slots) {
      if (slot.inUse) {
        slot.video.pause();
      }
    }
  }

  resumeActive() {
    for (const slot of this.slots) {
      if (slot.inUse) {
        slot.video.muted = this.muted;
        slot.video.play().catch(() => {});
      }
    }
  }
}
