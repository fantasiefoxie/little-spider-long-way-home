import * as THREE from 'three';

/**
 * Smooth third-person camera with mouse orbit (pointer lock),
 * velocity look-ahead, speed-based pull-back/FOV kick, and
 * AABB push-out so it does not clip into platforms while swinging.
 *
 * Yaw convention: yaw = PI looks toward -Z (stage progression direction).
 * Camera forward (view direction, horizontal) = (-sinYaw, 0, -cosYaw).
 */

const _desired = new THREE.Vector3();
const _look = new THREE.Vector3();
const _closest = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _occDir = new THREE.Vector3();
const _occLocal = new THREE.Vector3();
const _fwdTmp = new THREE.Vector3();
const _rightTmp = new THREE.Vector3();
const _goal = new THREE.Vector3();

export class ThirdPersonCamera {
  constructor(camera, canvas) {
    this.camera = camera;
    this.canvas = canvas;
    this.yaw = Math.PI;
    this.pitch = 0.32; // positive = camera above looking down
    this.distance = 8;
    this.baseDistance = 8;
    this.sensitivity = 1;
    this.smoothedTarget = new THREE.Vector3();
    this._initialized = false;
    this.fov = 62;
    // Screen shake: one trauma value 0..1 (decays ~1/s, offsets ∝ trauma²).
    this.trauma = 0;
    this._shakeT = 0;

    document.addEventListener('mousemove', (e) => {
      if (this.frozen) return; // dialogue/cutscene: Game controls the camera
      const locked = document.pointerLockElement === canvas;
      // Pointer-lock look, plus a drag-look fallback when lock is unavailable
      // (denied/suspended): hold any mouse button and move to look around.
      if (!locked && !(e.buttons & 1)) return;
      this.yaw -= e.movementX * 0.0021 * this.sensitivity;
      this.pitch += e.movementY * 0.0017 * this.sensitivity;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.35, 1.15);
    });
    // NOTE: no wheel listener here — Game owns the single wheel router
    // (reel while swinging, zoom otherwise) so the two never double-process.
    this._occlusionRaycaster = new THREE.Raycaster();
    this._occlusionRaycaster.near = 0.4;
  }

  setSensitivity(v) { this.sensitivity = v; }

  /** Raise shake trauma (0..1). Heavy landings/hazards call this. */
  addTrauma(amount) {
    if (this.reducedMotion) return; // accessibility: shake fully off
    this.trauma = THREE.MathUtils.clamp(this.trauma + amount, 0, 1);
  }

  /** Smooth pseudo-Perlin noise from layered sines (never fresh random per frame). */
  _noise(t, seed) {
    return (Math.sin(t * 39.7 + seed * 12.9) + Math.sin(t * 61.3 + seed * 5.7) * 0.6 + Math.sin(t * 17.1 + seed * 3.1) * 0.8) / 2.4;
  }

  reset(targetPos, yaw) {
    this.yaw = yaw;
    this.pitch = 0.32;
    this.smoothedTarget.copy(targetPos).add(_look.set(0, 1, 0));
    this._initialized = false;
    this._snapNext = true;
    this.update(0.016, targetPos, new THREE.Vector3(), []);
  }

  /** Horizontal camera forward (direction the player moves with W). */
  forward(out) {
    return out.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
  }

  /** Horizontal camera right (direction the player moves with D). */
  right(out) {
    // right = forward × up
    const f = this.forward(out);
    const x = f.y * 0 - f.z * 1;
    const y = f.z * 0 - f.x * 0;
    const z = f.x * 1 - f.y * 0;
    return out.set(x, y, z);
  }

  /** Full 3D aim direction (for web shooting). */
  aimDirection(out) {
    this.camera.getWorldDirection(out);
    return out;
  }

  zoomBy(delta) {
    this.baseDistance = THREE.MathUtils.clamp(this.baseDistance + delta, 5.5, 15);
  }

  update(dt, targetPos, targetVel, colliders, occluders) {
    // Look target: spider + velocity look-ahead, smoothed.
    _look.copy(targetPos).add(_delta.set(0, 1.1, 0));
    if (targetVel) {
      _look.x += targetVel.x * 0.22;
      _look.z += targetVel.z * 0.22;
      _look.y += targetVel.y * 0.08;
    }
    if (!this._initialized) {
      this.smoothedTarget.copy(_look);
      this._initialized = true;
    } else {
      // Deadzone (in camera space): stay still while the target is inside
      // a centred box; when it crosses an edge, move only by the excess.
      const fwd = this.forward(_fwdTmp);
      const right = this.right(_rightTmp);
      _delta.copy(_look).sub(this.smoothedTarget);
      const rComp = _delta.dot(right);
      const fComp = _delta.dot(fwd);
      const DEAD_R = 1.5, DEAD_F = 1.5, DEAD_Y = 0.9;
      if (Math.abs(rComp) > DEAD_R || Math.abs(fComp) > DEAD_F || Math.abs(_delta.y) > DEAD_Y) {
        const er = Math.sign(rComp) * Math.max(0, Math.abs(rComp) - DEAD_R);
        const ef = Math.sign(fComp) * Math.max(0, Math.abs(fComp) - DEAD_F);
        _goal.copy(this.smoothedTarget)
          .addScaledVector(right, er)
          .addScaledVector(fwd, ef);
        _goal.y = this.smoothedTarget.y + Math.sign(_delta.y) * Math.max(0, Math.abs(_delta.y) - DEAD_Y);
        const k = 1 - Math.exp(-dt * 7);
        this.smoothedTarget.lerp(_goal, k);
      }
    }

    const speed = targetVel ? targetVel.length() : 0;
    const dist = this.baseDistance + THREE.MathUtils.clamp((speed - 8) * 0.22, 0, 4.5);
    const cp = Math.cos(this.pitch);
    _desired.set(
      this.smoothedTarget.x + Math.sin(this.yaw) * cp * dist,
      this.smoothedTarget.y + Math.sin(this.pitch) * dist,
      this.smoothedTarget.z + Math.cos(this.yaw) * cp * dist,
    );

    // Occlusion raycast: if a substantial mesh (trunk, house wall, branch)
    // sits between the spider and the desired camera spot, pull the camera
    // in front of it (the usual position lerp keeps this smooth, no snapping).
    if (occluders && occluders.length) {
      _occDir.copy(_desired).sub(this.smoothedTarget);
      const fullDist = _occDir.length();
      if (fullDist > 0.1) {
        _occDir.multiplyScalar(1 / fullDist);
        this._occlusionRaycaster.set(this.smoothedTarget, _occDir);
        this._occlusionRaycaster.far = fullDist - 0.5;
        const hits = this._occlusionRaycaster.intersectObjects(occluders, false);
        if (hits.length) {
          const effDist = Math.max(2.2, hits[0].distance - 0.45);
          _desired.copy(this.smoothedTarget).addScaledVector(_occDir, effDist);
        }
      }
    }

    // Volume push-out: never let the desired spot sit INSIDE an occluder
    // (a raycast entry test alone leaves the camera enveloped when it spawns
    // inside a canopy blob). Tested in each mesh's local space against its
    // own bounding box (+0.35 margin), pushed out along the shallowest face.
    if (occluders && occluders.length) {
      for (const mesh of occluders) {
        const geo = mesh.geometry;
        if (!geo) continue;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const bb = geo.boundingBox;
        const M = 0.35;
        _occLocal.copy(_desired);
        mesh.worldToLocal(_occLocal);
        if (_occLocal.x < bb.min.x - M || _occLocal.x > bb.max.x + M ||
            _occLocal.y < bb.min.y - M || _occLocal.y > bb.max.y + M ||
            _occLocal.z < bb.min.z - M || _occLocal.z > bb.max.z + M) continue;
        // Inside: exit through the nearest face (local axes, allocation-free).
        let bestAxis = 'x', bestPen = Infinity, bestSign = 1;
        const pxMin = _occLocal.x - (bb.min.x - M), pxMax = (bb.max.x + M) - _occLocal.x;
        const pyMin = _occLocal.y - (bb.min.y - M), pyMax = (bb.max.y + M) - _occLocal.y;
        const pzMin = _occLocal.z - (bb.min.z - M), pzMax = (bb.max.z + M) - _occLocal.z;
        if (pxMin < bestPen) { bestPen = pxMin; bestAxis = 'x'; bestSign = -1; }
        if (pxMax < bestPen) { bestPen = pxMax; bestAxis = 'x'; bestSign = 1; }
        if (pyMin < bestPen) { bestPen = pyMin; bestAxis = 'y'; bestSign = -1; }
        if (pyMax < bestPen) { bestPen = pyMax; bestAxis = 'y'; bestSign = 1; }
        if (pzMin < bestPen) { bestPen = pzMin; bestAxis = 'z'; bestSign = -1; }
        if (pzMax < bestPen) { bestPen = pzMax; bestAxis = 'z'; bestSign = 1; }
        if (bestAxis === 'x') _occLocal.x = bestSign < 0 ? bb.min.x - M : bb.max.x + M;
        else if (bestAxis === 'y') _occLocal.y = bestSign < 0 ? bb.min.y - M : bb.max.y + M;
        else _occLocal.z = bestSign < 0 ? bb.min.z - M : bb.max.z + M;
        mesh.localToWorld(_occLocal);
        _desired.copy(_occLocal);
      }
    }

    // Push the camera out of platform AABBs so it never clips inside geometry.
    const R = 0.7;
    for (let iter = 0; iter < 3; iter++) {
      let pushed = false;
      for (const box of colliders) {
        if (_desired.x < box.min.x - R || _desired.x > box.max.x + R) continue;
        if (_desired.y < box.min.y - R || _desired.y > box.max.y + R) continue;
        if (_desired.z < box.min.z - R || _desired.z > box.max.z + R) continue;
        box.clampPoint(_desired, _closest);
        _delta.copy(_desired).sub(_closest);
        const d = _delta.length();
        if (d < R) {
          if (d < 1e-4) { _desired.y = box.max.y + R; }
          else _desired.addScaledVector(_delta.multiplyScalar((R - d) / d), 1);
          pushed = true;
        }
      }
      if (!pushed) break;
    }

    // Smooth position (snap on reset/respawn so we never sweep through geometry).
    if (this._snapNext || this.camera.position.lengthSq() === 0) {
      this.camera.position.copy(_desired);
      this._snapNext = false;
    } else {
      this.camera.position.lerp(_desired, 1 - Math.exp(-dt * 14));
    }
    this.camera.lookAt(this.smoothedTarget);

    // Trauma shake: offsets ∝ trauma² × smooth noise, applied after lookAt.
    this.trauma = Math.max(0, this.trauma - dt);
    if (this.trauma > 0.001) {
      this._shakeT += dt;
      const s = this.trauma * this.trauma;
      this.camera.position.x += s * 0.4 * this._noise(this._shakeT, 1);
      this.camera.position.y += s * 0.35 * this._noise(this._shakeT, 2);
      this.camera.rotateZ(s * 0.045 * this._noise(this._shakeT, 3));
    }

    // Speed FOV kick (frame-rate independent damp); gentler with reduced motion.
    const fovKick = THREE.MathUtils.clamp((speed - 10) * 0.7, 0, 9) * (this.reducedMotion ? 0.3 : 1);
    const targetFov = 62 + fovKick;
    if (Math.abs(targetFov - this.fov) > 0.05) {
      this.fov = THREE.MathUtils.damp(this.fov, targetFov, 4, dt);
      this.camera.fov = this.fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
