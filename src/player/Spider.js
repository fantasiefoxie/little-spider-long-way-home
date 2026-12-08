import * as THREE from 'three';

/**
 * The Little Spider — a small, adorable, procedurally animated character.
 *
 * Body built from rounded lathe/sphere forms with a hand-painted canvas
 * texture on the abdomen. Eight legs are solved with two-bone IK every
 * frame against gait-cycle foot targets (idle planted, walk/run trot,
 * swing reach, fall splay, jump tuck, victory wave). Squash-and-stretch
 * on landing, eye blinking, breathing, and velocity-based body pitch sell
 * the weight without a single baked animation.
 *
 * Local space: +Z is the spider's facing direction (eyes), origin at feet.
 */

const _lookTmp = new THREE.Vector3();
const _lookHead = new THREE.Vector3();
const _lookInv = new THREE.Quaternion();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _q = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);

function abdomenTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#c47b4a');
  grad.addColorStop(0.55, '#a35a33');
  grad.addColorStop(1, '#7c3f22');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  // Warm bands across the abdomen.
  g.fillStyle = 'rgba(70,35,16,0.55)';
  for (const [y, h] of [[48, 16], [104, 20], [164, 16]]) g.fillRect(0, y, 256, h);
  // Cream speckles.
  g.fillStyle = 'rgba(255,232,190,0.85)';
  const dots = [[40, 80], [120, 70], [200, 86], [80, 140], [170, 132], [60, 200], [150, 196], [220, 180], [110, 226], [210, 226]];
  for (const [x, y] of dots) {
    g.beginPath(); g.ellipse(x, y, 7, 4.5, 0.4, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function setSegment(mesh, a, b) {
  _dir.copy(b).sub(a);
  const len = Math.max(_dir.length(), 1e-4);
  _dir.multiplyScalar(1 / len);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(1, len, 1);
  _q.setFromUnitVectors(UP, _dir);
  mesh.quaternion.copy(_q);
}

export class Spider {
  constructor() {
    this.group = new THREE.Group(); // feet origin, yaw = facing
    this.body = new THREE.Group(); // pitch/roll/squash applied here
    this.body.position.y = 0.52;
    this.group.add(this.body);

    this.gaitPhase = 0;
    this.blinkTimer = 2 + Math.random() * 3;
    this.blinking = 0;
    this.landTimer = 0;
    this.victory = false;
    this.celebrateTimer = 0; // mini victory hop (checkpoints)
    this._relax = 0; // deep-breath recovery after a swing
    this._idleT = 0;
    this._prevMode = 'idle';
    this.time = 0;
    this.squashVel = 0;
    this.squash = 0;

    this._buildBody();

    // Legs: hips on the thorax, two segments + joint per leg.
    this.legs = [];
    const legGeo = new THREE.CylinderGeometry(0.045, 0.032, 1, 7);
    const lowerGeo = new THREE.CylinderGeometry(0.032, 0.014, 1, 7);
    const jointGeo = new THREE.SphereGeometry(0.055, 10, 8);
    const footGeo = new THREE.SphereGeometry(0.045, 8, 6);
    this.legMat = new THREE.MeshStandardMaterial({ color: 0x6b3a20, roughness: 0.85 });
    for (let side = 0; side < 2; side++) {
      const s = side === 0 ? -1 : 1; // 0 = left, 1 = right
      for (let i = 0; i < 4; i++) {
        const upper = new THREE.Mesh(legGeo, this.legMat);
        const lower = new THREE.Mesh(lowerGeo, this.legMat);
        const joint = new THREE.Mesh(jointGeo, this.legMat);
        const foot = new THREE.Mesh(footGeo, this.legMat);
        upper.castShadow = lower.castShadow = joint.castShadow = foot.castShadow = true;
        this.body.add(upper, lower, joint, foot);
        this.legs.push({
          side: s,
          index: i,
          hip: new THREE.Vector3(s * 0.2, -0.02, 0.34 - i * 0.22),
          upper, lower, joint, foot,
          footPos: new THREE.Vector3(),
          plantY: null, // smoothed stance height (terrain planting)
          groupPhase: (i % 2 === 0) !== (side === 1) ? 0 : Math.PI, // tetrapod gait
        });
      }
    }
    this.upperLen = 0.62;
    this.lowerLen = 0.68;
  }

  _buildBody() {
    const belly = abdomenTexture();
    const abdomenMat = new THREE.MeshStandardMaterial({ map: belly, roughness: 0.75 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0x9a5a34, roughness: 0.8 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x4a2a16, roughness: 0.9 });

    // Abdomen — big, round, behind.
    const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.44, 28, 22), abdomenMat);
    abdomen.scale.set(0.95, 0.82, 1.2);
    abdomen.position.set(0, 0.02, -0.42);
    abdomen.castShadow = true;
    this.body.add(abdomen);
    this.abdomen = abdomen;

    // Spinneret tip.
    const spinneret = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.18, 10), darkMat);
    spinneret.rotation.x = -Math.PI / 2 - 0.12;
    spinneret.position.set(0, 0.0, -0.92);
    this.body.add(spinneret);

    // Head / thorax — front, in its own group so gaze can move independently
    // of the body (curiosity looks, reaction glances). Origin at head centre.
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0, 0.26);
    this.body.add(this.headGroup);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.31, 24, 18), headMat);
    head.scale.set(1.08, 0.85, 0.95);
    head.castShadow = true;
    this.headGroup.add(head);
    this.head = head;
    this.headYaw = 0;
    this.headPitch = 0;

    // Eyes: two big + four small, glossy with highlights.
    const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xfff6e8, roughness: 0.25 });
    const pupilMat = new THREE.MeshStandardMaterial({ color: 0x241208, roughness: 0.15 });
    this.bigEyes = [];
    for (const s of [-1, 1]) {
      const eye = new THREE.Group();
      const white = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), eyeWhite);
      white.scale.set(1, 1.25, 0.7);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), pupilMat);
      pupil.position.set(s * 0.015, 0.012, 0.062);
      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.022, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
      );
      glint.position.set(s * 0.015 + 0.025, 0.05, 0.105);
      eye.add(white, pupil, glint);
      eye.position.set(s * 0.14, 0.07, 0.24);
      eye.rotation.y = s * 0.35;
      this.headGroup.add(eye);
      this.bigEyes.push(eye);
    }
    const smallEyeMat = new THREE.MeshStandardMaterial({ color: 0x1c0e06, roughness: 0.15 });
    for (const [x, y, z, r] of [[-0.07, 0.17, 0.24, 0.038], [0.07, 0.17, 0.24, 0.038], [-0.2, 0.15, 0.2, 0.03], [0.2, 0.15, 0.2, 0.03]]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), smallEyeMat);
      e.position.set(x, y, z);
      this.headGroup.add(e);
    }

    // Blush cheeks.
    const blushMat = new THREE.MeshStandardMaterial({ color: 0xe88a7a, roughness: 1, transparent: true, opacity: 0.75 });
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), blushMat);
      b.scale.set(1, 0.7, 0.35);
      b.position.set(s * 0.23, -0.05, 0.18);
      b.rotation.y = s * 0.6;
      this.headGroup.add(b);
    }

    // Tiny smile.
    const smile = new THREE.Mesh(
      new THREE.TorusGeometry(0.055, 0.013, 6, 14, Math.PI * 0.9),
      new THREE.MeshStandardMaterial({ color: 0x3a1e0e, roughness: 0.8 }),
    );
    smile.position.set(0, -0.09, 0.285);
    smile.rotation.z = Math.PI + (Math.PI - Math.PI * 0.9) / 2;
    this.headGroup.add(smile);

    // Pedipalps (little front feelers) — refs kept for sniff/wiggle animation.
    this.pedipalps = [];
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 8), headMat);
      p.position.set(s * 0.1, -0.18, 0.22);
      p.rotation.x = Math.PI * 0.85;
      p.rotation.z = s * 0.3;
      p.userData.side = s;
      this.headGroup.add(p);
      this.pedipalps.push(p);
    }

    // A tiny leaf sprout kept from the garden — her lucky charm.
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x6fae4e, roughness: 0.8, side: THREE.DoubleSide });
    const sprout = new THREE.Group();
    for (const s of [-1, 1]) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 6), leafMat);
      leaf.scale.set(1, 0.18, 0.55);
      leaf.position.set(s * 0.07, 0.05, 0);
      leaf.rotation.z = s * 0.7;
      sprout.add(leaf);
    }
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.12, 6), leafMat);
    stem.position.y = -0.02;
    sprout.add(stem);
    sprout.position.set(0.08, 0.27, -0.08);
    sprout.rotation.z = -0.25;
    this.headGroup.add(sprout);
    this.sprout = sprout;
  }

  /** Base foot-target offsets (local XZ) per leg, in this.legs order. */
  footBases() {
    return this.legs.map((leg) => ({
      x: leg.side * (0.78 + leg.index * 0.02),
      z: 0.52 - leg.index * 0.34,
    }));
  }

  triggerLand(strength = 1) {
    this.landTimer = Math.max(this.landTimer, 0.18 * Math.min(1.6, strength));
    this.squashVel = -3.2 * Math.min(1.6, strength);
  }

  setVictory(on) { this.victory = on; }

  /** Little celebration (checkpoint reached): a happy hop + leg wave. */
  setCelebrate() { this.celebrateTimer = 0.9; }

  /**
   * @param {object} state { mode, speed, velocity(Vector3), grounded, tension }
   */
  update(dt, state) {
    this.time += dt;
    const t = this.time;
    const mode = state.mode;
    const speed = state.speed || 0;

    // Swing anchor in the spider's local frame, so the front legs can reach
    // along the actual web instead of a generic pose.
    let anchorLx = 0, anchorLy = 0, anchorLz = 0;
    if (mode === 'swing' && state.anchor) {
      _a.copy(state.anchor).sub(this.group.position);
      _lookInv.copy(this.group.quaternion).invert();
      _a.applyQuaternion(_lookInv);
      const len = _a.length();
      if (len > 1e-4) { anchorLx = _a.x / len; anchorLy = _a.y / len; anchorLz = _a.z / len; }
    }

    // --- gait phase ---
    const moving = mode === 'walk' || mode === 'run' || mode === 'climb';
    if (moving) {
      const freq = mode === 'run' ? 13 : mode === 'climb' ? 9 : 10;
      this.gaitPhase += dt * freq * Math.min(1.6, 0.4 + speed * 0.12);
    }

    // --- body posture ---
    let bob = Math.sin(t * 1.6) * 0.015; // idle breathing bob
    let pitch = 0;
    let roll = 0;
    if (mode === 'walk' || mode === 'run') {
      bob += Math.abs(Math.sin(this.gaitPhase)) * 0.045;
      pitch = mode === 'run' ? 0.22 : 0.08;
      roll = Math.sin(this.gaitPhase) * 0.06;
    } else if (mode === 'swing') {
      pitch = THREE.MathUtils.clamp(-0.25 - (state.tension || 0) * 0.5, -0.8, 0.2);
      if (state.velocity) pitch += THREE.MathUtils.clamp(state.velocity.y * 0.012, -0.3, 0.45);
      roll = Math.sin(t * 2.2) * 0.05;
    } else if (mode === 'fall') {
      pitch = state.landingSoon ? 0.45 : 0.35; // brace just before touchdown
      bob = Math.sin(t * 7) * 0.012;
    } else if (mode === 'jump') {
      pitch = -0.18;
    } else if (mode === 'climb') {
      pitch = 0.5;
    } else if (mode === 'victory' || this.celebrateTimer > 0) {
      const amp = mode === 'victory' ? 1 : 0.55;
      bob = Math.abs(Math.sin(t * 6)) * 0.16 * amp;
      pitch = Math.sin(t * 6) * 0.15 * amp;
    }
    // Lean into turns: state.turn is the controller's yaw rate in rad/s.
    if (state.turn) roll += THREE.MathUtils.clamp(-state.turn * 0.035, -0.28, 0.28);
    this.body.position.y = 0.52 + bob;
    this.body.rotation.x = THREE.MathUtils.lerp(this.body.rotation.x, pitch, 1 - Math.exp(-10 * dt));
    this.body.rotation.z = THREE.MathUtils.lerp(this.body.rotation.z, roll, 1 - Math.exp(-8 * dt));

    // Squash & stretch spring (landing).
    this.landTimer = Math.max(0, this.landTimer - dt);
    const spring = -this.squash * 90 - this.squashVel * 8;
    this.squashVel += spring * dt;
    this.squash += this.squashVel * dt;
    const sy = 1 - this.squash * 0.35;
    this.body.scale.set(1 + this.squash * 0.18, sy, 1 + this.squash * 0.10);
    if (mode === 'fall' && state.velocity && state.velocity.y < -14) {
      this.body.scale.y *= 1.06; // stretch while plummeting
    }

    // Abdomen breathing (deepens briefly after a swing — she is catching her breath).
    if (this._prevMode === 'swing' && mode === 'land') this._relax = 1;
    this._relax = Math.max(0, (this._relax || 0) - dt * 0.45);
    this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);
    this._prevMode = mode;
    const breathe = 1 + Math.sin(t * (moving ? 3.2 : 1.8)) * (0.025 + this._relax * 0.035);
    this.abdomen.scale.set(0.95 * breathe, 0.82 * breathe, 1.2);

    // Blinking.
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) { this.blinking = 0.16; this.blinkTimer = 2.2 + Math.random() * 3.2; }
    if (this.blinking > 0) this.blinking -= dt;
    const eyeScaleY = this.blinking > 0 ? 0.12 : 1;
    for (const e of this.bigEyes) e.scale.y = THREE.MathUtils.damp(e.scale.y, eyeScaleY, 30, dt);

    // Sprout wobble with motion.
    this.sprout.rotation.z = -0.25 + Math.sin(t * 3.1) * (0.06 + speed * 0.012);

    // --- personality: gaze, pedipalps, idle curiosity ---
    this._idleT = mode === 'idle' ? this._idleT + dt : 0;
    let desiredYaw = 0;
    let desiredPitch = 0.05;
    if (state.lookTarget) {
      // Turn the head toward the interesting thing (dew, goal flower…).
      this.headGroup.getWorldPosition(_lookHead);
      _lookTmp.copy(state.lookTarget).sub(_lookHead);
      _lookInv.copy(this.group.quaternion).invert();
      _lookTmp.applyQuaternion(_lookInv);
      desiredYaw = THREE.MathUtils.clamp(Math.atan2(_lookTmp.x, _lookTmp.z), -0.75, 0.75);
      desiredPitch = THREE.MathUtils.clamp(Math.atan2(-_lookTmp.y, Math.hypot(_lookTmp.x, _lookTmp.z)), -0.4, 0.6);
    } else if (mode === 'idle') {
      const wander = this._idleT > 3 ? 1 : 0.3;
      desiredYaw = Math.sin(t * 0.35) * 0.3 * wander;
      desiredPitch = 0.08 + Math.sin(t * 0.23) * 0.06
        + (this._idleT > 6 ? Math.max(0, Math.sin(t * 0.5)) * 0.22 : 0); // occasional downward glance
    } else if (mode === 'swing') {
      desiredPitch = -0.32; // she watches the web above
    }
    this.headYaw = THREE.MathUtils.damp(this.headYaw, desiredYaw, 6, dt);
    this.headPitch = THREE.MathUtils.damp(this.headPitch, desiredPitch, 6, dt);
    this.headGroup.rotation.set(this.headPitch, this.headYaw, this.headYaw * -0.18);

    // Pedipalps sniff the air when idle, wiggle with excitement at targets.
    const sniff = mode === 'idle' ? Math.sin(t * 7) * 0.14 : Math.sin(t * 3.2) * 0.05;
    for (const p of this.pedipalps) {
      const s = p.userData.side;
      p.rotation.x = Math.PI * 0.85 + sniff;
      p.rotation.z = s * (0.3 + Math.sin(t * 5 + s * 1.7) * (mode === 'idle' ? 0.09 : 0.03));
    }

    // --- legs ---
    for (let li = 0; li < this.legs.length; li++) {
      const leg = this.legs[li];
      const f = leg.footPos;
      const baseX = leg.side * (0.78 + leg.index * 0.02);
      const baseZ = 0.52 - leg.index * 0.34;
      f.set(baseX, -0.52, baseZ);

      if (moving) {
        const ph = this.gaitPhase + leg.groupPhase;
        const stride = mode === 'run' ? 0.34 : 0.24;
        const lift = mode === 'run' ? 0.17 : 0.11;
        f.z += Math.sin(ph) * stride;
        f.y += Math.max(0, Math.cos(ph)) * lift - 0.52 * 0; // lift during swing-through
        f.y = -0.52 + Math.max(0, Math.cos(ph)) * lift;
      } else if (mode === 'swing') {
        // Legs pedalled up; the front pairs reach along the web.
        const ph = this.gaitPhase + leg.groupPhase + t * 6;
        f.x = leg.side * 0.62;
        f.y = leg.index === 0 ? 0.34 : -0.18 + Math.sin(ph) * 0.08;
        f.z += Math.sin(ph) * 0.12;
        if (leg.index <= 1 && anchorLy > 0.05) {
          f.x = leg.side * 0.22 + anchorLx * 0.55;
          f.y = Math.max(0.08, 0.25 + anchorLy * 0.55);
          f.z = 0.15 + anchorLz * 0.55;
        }
      } else if (mode === 'fall') {
        f.x = leg.side * 0.95;
        f.y = -0.3 + Math.sin(t * 9 + leg.index * 1.7 + (leg.side > 0 ? 2 : 0)) * 0.09;
      } else if (mode === 'jump') {
        f.x = leg.side * 0.58;
        f.y = -0.28;
        f.z += (leg.index - 1.5) * 0.03;
      } else if (mode === 'victory' || this.celebrateTimer > 0) {
        const amp = mode === 'victory' ? 1 : 0.6;
        f.y = 0.12 + Math.abs(Math.sin(t * 6 + leg.index)) * 0.22 * amp;
        f.x = leg.side * 0.7;
      } else if (mode === 'land') {
        f.x = leg.side * 0.92;
        f.y = -0.52;
      }
      // idle: subtle weight shift
      if (mode === 'idle') {
        f.y = -0.52 + Math.sin(t * 1.6 + leg.index * 1.3) * 0.012;
      }

      // Terrain planting: when grounded, settle the stance height onto the
      // measured ground under each foot (Game raycasts colliders down per
      // foot), preserving the gait-cycle lift while stepping. Step-ups snap
      // (never clip into higher ground); step-downs ease so curved logs and
      // uneven surfaces don't jitter the legs.
      if (state.footPlantY && (mode === 'idle' || mode === 'walk' || mode === 'run' || mode === 'land')) {
        const py = state.footPlantY[li];
        if (py !== null && py !== undefined && Number.isFinite(py)) {
          const lift = Math.max(0, f.y + 0.52);
          const target = py + lift;
          leg.plantY = leg.plantY === null || target > leg.plantY
            ? target
            : THREE.MathUtils.damp(leg.plantY, target, 24, dt);
          f.y = leg.plantY;
        } else {
          leg.plantY = null;
        }
      } else {
        leg.plantY = null;
      }

      this._solveLeg(leg, f);
    }
  }

  _solveLeg(leg, foot) {
    const hip = leg.hip;
    _a.copy(foot); // target
    _dir.copy(_a).sub(hip);
    let dist = _dir.length();
    const maxDist = this.upperLen + this.lowerLen - 0.02;
    if (dist > maxDist) { _dir.multiplyScalar(maxDist / dist); dist = maxDist; _a.copy(hip).add(_dir); }
    _dir.multiplyScalar(1 / Math.max(dist, 1e-4));

    const a = (this.upperLen ** 2 - this.lowerLen ** 2 + dist ** 2) / (2 * dist);
    const h = Math.sqrt(Math.max(0, this.upperLen ** 2 - a ** 2));
    _mid.copy(hip).addScaledVector(_dir, a);
    // Knee pole: out to the side and up, perpendicular to the hip->foot line.
    _pole.set(leg.side * 1.0, 0.85, 0.1).addScaledVector(_dir, -_pole.dot(_dir));
    if (_pole.lengthSq() < 1e-6) _pole.set(leg.side, 0, 0);
    _pole.normalize();
    _b.copy(_mid).addScaledVector(_pole, h); // knee

    setSegment(leg.upper, hip, _b);
    setSegment(leg.lower, _b, _a);
    leg.joint.position.copy(_b);
    leg.foot.position.copy(_a);
  }
}
