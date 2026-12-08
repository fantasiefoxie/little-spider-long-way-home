import * as THREE from 'three';
import { resolveCollisions, intersectsSegment, PLAYER_HALF_HEIGHT } from '../physics/CollisionSystem.js';
import { applyRopeConstraint, tangentialForce } from '../physics/SwingPhysics.js';

/**
 * Player movement + web-swing physics controller.
 *
 * Integrated with custom physics (not animation-driven):
 *  - grounded: acceleration/friction toward the wish direction (with
 *    harder braking when input opposes velocity), buffered/coyote jumps
 *  - airborne: modest air control so swings can be steered
 *  - swinging: gravity pendulum constrained to the rope sphere, with
 *    player pumping forces projected onto the swing tangent plane.
 * Momentum is preserved through every transition (jump-off, release).
 *
 * The Game drives this at a FIXED 60 Hz timestep and interpolates the
 * spider's render position between the last two physics states.
 * Substeps adapt to speed so fast swings can never tunnel through
 * platforms or hazards between steps.
 *
 * Animation state is an explicit finite state machine (one active state,
 * transition table, enter/exit hooks) instead of a pile of booleans.
 */

const GRAVITY = -24;
const WALK_SPEED = 6.4;
const RUN_SPEED = 10.2;
const JUMP_VELOCITY = 10.8;
const MAX_FALL = -32;
// Extra gravity while a jump is rising with Space released: keeps the full
// jump when held, a ~40%-height hop when tapped (usual platformer jump-cut).
const JUMP_CUT_GRAVITY = 34;

// Perfect release / Flow chain: releasing the web while fast and moving
// level earns a momentum bonus that chains across consecutive swings.
const PERFECT_MIN_SPEED = 7;
const PERFECT_LEVELNESS = 0.22; // |vy| / speed
const FLOW_MAX = 5;
const FLOW_WINDOW = 5; // seconds a chain survives without a swing
const FLOW_BOOST = 0.035; // +3.5% horizontal speed per chain step

/** Longest web the rope constraint (and the anchor search) may use. */
export const MAX_ROPE_LENGTH = 34;

// Animation FSM: from-state -> allowed to-states (victory always allowed).
const FSM_TRANSITIONS = {
  idle: ['walk', 'run', 'jump', 'fall', 'swing', 'climb'],
  walk: ['idle', 'run', 'jump', 'fall', 'swing', 'climb'],
  run: ['idle', 'walk', 'jump', 'fall', 'swing', 'climb'],
  jump: ['fall', 'swing', 'land', 'climb'],
  fall: ['land', 'swing', 'climb'],
  land: ['idle', 'walk', 'run', 'jump', 'fall', 'swing', 'climb'],
  swing: ['fall', 'jump', 'land', 'idle', 'walk', 'climb'],
  climb: ['swing', 'fall', 'jump', 'land'],
  victory: [],
};

const _wish = new THREE.Vector3();
const _force = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _body = new THREE.Vector3();
const _a = new THREE.Vector3();
const _upHalf = new THREE.Vector3(0, PLAYER_HALF_HEIGHT, 0);
const _nearCols = [];
const _yawQ = new THREE.Quaternion();
const _Y_AXIS = new THREE.Vector3(0, 1, 0);

export class SpiderController {
  constructor(spiderGroup) {
    this.group = spiderGroup;
    this.position = new THREE.Vector3(); // feet point (physics-owned)
    this.prevPosition = new THREE.Vector3(); // state before the last fixed step (for render interpolation)
    this.velocity = new THREE.Vector3();
    this.facingYaw = Math.PI;
    this.turnRate = 0; // rad/s, feeds the character's turn lean
    this.grounded = false;
    this.groundBox = null; // collider supporting us (for moving-platform carry)
    this.groundNormal = new THREE.Vector3(0, 1, 0);
    this.swing = null; // { anchor: Vector3, ropeLength: number }
    this.tension = 0;
    this.coyote = 0;
    this.jumpBuffer = 0;
    this.justLanded = 0;
    this.landedStrength = 0;
    this.victoryMode = false;
    this.hazardHit = null;
    this._jumpCut = false;
    // Momentum chain: incremented by perfect web releases, broken by a bad
    // release, landing, damage, or letting the chain window expire.
    this.flow = 0;
    this.flowTimer = 0;
    this._prevVy = 0;
    this._bouncedTimer = 0;
    this._reelRate = 0;
    this._lastRopeLength = 0;
    this.events = { jumped: false, landed: 0, bounced: 0, perfect: 0 };

    // FSM (animation state)
    this.state = 'idle';
    this.mode = 'idle';
    this.stateTime = 0;
    this.stateHistory = [];
  }

  reset(position, yaw) {
    this.position.copy(position);
    this.prevPosition.copy(position);
    this.velocity.set(0, 0, 0);
    this.facingYaw = yaw;
    this.turnRate = 0;
    this.swing = null;
    this.tension = 0;
    this.groundBox = null;
    this.hazardHit = null;
    this._jumpCut = false;
    this.flow = 0;
    this.flowTimer = 0;
    this.group.quaternion.setFromAxisAngle(_Y_AXIS, yaw);
    this._enterState('idle');
  }

  attachWeb(anchor) {
    const dist = this.position.clone().add(new THREE.Vector3(0, 0.5, 0)).distanceTo(anchor);
    this._jumpCut = false;
    this.swing = {
      anchor: anchor.clone(),
      ropeLength: THREE.MathUtils.clamp(dist, 3, MAX_ROPE_LENGTH),
    };
    this._lastRopeLength = this.swing.ropeLength;
    if (this.group.userData) this.group.userData.webAttachedAt = performance.now();
  }

  /** True while releasing now would count as a perfect (fast, level) release. */
  isPerfectWindow() {
    if (!this.swing) return false;
    const speed = this.velocity.length();
    if (speed < PERFECT_MIN_SPEED) return false;
    return Math.abs(this.velocity.y) <= speed * PERFECT_LEVELNESS;
  }

  /** Break the momentum chain (damage, respawn, a botched release, landing). */
  breakFlow() {
    this.flow = 0;
    this.flowTimer = 0;
  }

  /** Dew collected mid-chain keeps the Flow alive a little longer. */
  extendFlow(seconds = 1.5) {
    if (this.flow > 0) this.flowTimer = Math.min(FLOW_WINDOW + 3, this.flowTimer + seconds);
  }

  /**
   * Let go of the web. `boost` springs off (Space). `playerRelease` marks a
   * deliberate player release so perfect timing can extend the Flow chain;
   * scripted releases (pause, damage, respawn) never score.
   */
  releaseWeb(boost = false, playerRelease = false) {
    if (!this.swing) return;
    const perfect = playerRelease && this.isPerfectWindow();
    this.swing = null;
    this.tension = 0;
    if (playerRelease) {
      if (perfect) {
        this.flow = Math.min(FLOW_MAX, this.flow + 1);
        this.flowTimer = FLOW_WINDOW;
        const k = 1 + FLOW_BOOST * this.flow; // horizontal momentum only
        this.velocity.x *= k;
        this.velocity.z *= k;
        this.events.perfect = this.flow;
      } else {
        this.breakFlow();
      }
    }
    if (boost) {
      // Jump off the web: a kick along current motion plus a lift.
      const along = this.velocity.clone();
      const sp = along.length();
      if (sp > 0.1) along.multiplyScalar(1 / sp);
      this.velocity.addScaledVector(along, Math.min(6, sp * 0.35 + 2));
      this.velocity.y += 4.5;
    }
  }

  get swinging() { return this.swing !== null; }

  reel(amount) {
    if (!this.swing) return;
    this.swing.ropeLength = THREE.MathUtils.clamp(this.swing.ropeLength + amount, 2.5, MAX_ROPE_LENGTH);
  }

  clearEvents() { this.events = { jumped: false, landed: 0, bounced: 0, perfect: 0 }; }

  /**
   * One fixed physics step (Game accumulator runs this at 60 Hz).
   * @param {object} input { moveX, moveZ, jumpPressed, jumpHeld, boost, camForward, camRight }
   * @param {object} world { colliders, colliderQuery?, hazards, wind }
   */
  update(dt, input, world) {
    this.prevPosition.copy(this.position);
    // Moving-platform carry: ride the delta of the collider we stand on
    // (Game updates moving platforms once per fixed step before calling us).
    const carry = this.groundBox && this.groundBox.moveDelta;
    if (carry && (carry.x !== 0 || carry.y !== 0 || carry.z !== 0)) {
      this.position.add(carry);
      this.prevPosition.add(carry);
    }
    this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (input.jumpPressed) this.jumpBuffer = 0.14; // input buffering window
    this.coyote = this.grounded ? 0.13 : Math.max(0, this.coyote - dt); // coyote window
    if (this.flowTimer > 0) {
      this.flowTimer = Math.max(0, this.flowTimer - dt);
      if (this.flowTimer === 0) this.flow = 0; // chain expired
    }
    this.justLanded = Math.max(0, this.justLanded - dt);
    this._bouncedTimer = Math.max(0, this._bouncedTimer - dt);

    // Reel rate (for the climb animation state).
    if (this.swing) {
      const rate = (this.swing.ropeLength - this._lastRopeLength) / Math.max(dt, 1e-4);
      this._reelRate = THREE.MathUtils.lerp(this._reelRate, rate, 0.4);
      this._lastRopeLength = this.swing.ropeLength;
    } else this._reelRate = 0;

    // Wish direction from camera-relative input.
    _wish.set(0, 0, 0)
      .addScaledVector(input.camRight, input.moveX)
      .addScaledVector(input.camForward, input.moveZ);
    const wishLen = _wish.length();
    if (wishLen > 1) _wish.multiplyScalar(1 / wishLen);
    const hasInput = wishLen > 0.05;

    // Anti-tunneling: substep so each slice moves less than ~0.22 units
    // (well under half the player's collision size), more at high speed.
    const speed = this.velocity.length();
    const subSteps = THREE.MathUtils.clamp(Math.ceil((speed * dt) / 0.22), 2, 8);
    const sdt = dt / subSteps;
    for (let s = 0; s < subSteps; s++) {
      this._step(sdt, input, world, _wish, hasInput);
    }

    // Swept hazard test along the WHOLE fixed step's travel (prevPosition
    // was captured before the substeps) so fast swings can't skip through.
    _a.copy(this.prevPosition).add(_upHalf);
    const centerEnd = _body.copy(this.position).add(_upHalf);
    this.hazardHit = intersectsSegment(_a, centerEnd, 0.4, world.hazards || []);

    // Facing: shortest-arc yaw, stored/applied as a quaternion,
    // smoothed frame-rate independently with 1 - exp(-k dt).
    const hs = Math.hypot(this.velocity.x, this.velocity.z);
    let targetYaw = this.facingYaw;
    if (hs > 0.8) targetYaw = Math.atan2(this.velocity.x, this.velocity.z);
    else if (this.grounded && hasInput) targetYaw = Math.atan2(_wish.x, _wish.z);
    let dy = targetYaw - this.facingYaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    const appliedTurn = dy * (1 - Math.exp(-10 * dt));
    this.facingYaw += appliedTurn;
    this.turnRate = dt > 0 ? appliedTurn / dt : 0;
    _yawQ.setFromAxisAngle(_Y_AXIS, this.facingYaw);
    this.group.quaternion.copy(_yawQ);

    this._updateFSM(dt, input, hs);
  }

  // ---------------------------------------------------------- animation FSM
  _desiredState(input, hs) {
    if (this.victoryMode) return 'victory';
    if (this.swing) return this._reelRate < -2.5 ? 'climb' : 'swing';
    if (this._bouncedTimer > 0) return 'jump';
    if (!this.grounded && this.velocity.y > 1) return 'jump';
    if (!this.grounded) return 'fall';
    if (this.justLanded > 0) return 'land';
    if (hs > 0.4) return input.boost && hs > WALK_SPEED + 1 ? 'run' : 'walk';
    return 'idle';
  }

  _updateFSM(dt, input, hs) {
    this.stateTime += dt;
    const desired = this._desiredState(input, hs);
    if (desired === this.state) return;
    const allowed = desired === 'victory' || (FSM_TRANSITIONS[this.state] || []).includes(desired);
    // Force after 0.3 s stuck so a missing table edge can never wedge the spider.
    if (allowed || this.stateTime > 0.3) this._enterState(desired);
  }

  _enterState(next) {
    if (next === this.state) { this.stateTime = 0; return; }
    this.stateHistory.push(`${this.state}->${next}`);
    if (this.stateHistory.length > 40) this.stateHistory.shift();
    this.state = next;
    this.mode = next;
    this.stateTime = 0;
  }

  // ---------------------------------------------------------- physics step
  _step(dt, input, world, wish, hasInput) {
    const vel = this.velocity;

    vel.y += GRAVITY * dt;
    if (vel.y < MAX_FALL) vel.y = MAX_FALL;
    // Jump cut: while rising from a jump with Space released, pull down
    // harder. Bounces and web springs never set _jumpCut, so they keep
    // their full height.
    if (this._jumpCut && vel.y > 0) {
      if (!input.jumpHeld) {
        vel.y -= JUMP_CUT_GRAVITY * dt;
        if (vel.y < 0) vel.y = 0;
      }
    } else if (vel.y <= 0) {
      this._jumpCut = false;
    }

    if (this.swing) {
      // Pump forces projected onto the swing tangent plane.
      const pumpPower = input.boost ? 30 : 17;
      _force.set(0, 0, 0)
        .addScaledVector(input.camForward, input.moveZ * pumpPower)
        .addScaledVector(input.camRight, input.moveX * pumpPower * 0.65);
      if (hasInput) {
        tangentialForce(_force, this.position, this.swing.anchor, _tangent);
        vel.addScaledVector(_tangent, dt);
        if (input.boost && input.moveZ > 0.1 && vel.lengthSq() > 1) {
          vel.addScaledVector(_tangent.normalize(), dt * 6);
        }
      }
      if (world.wind) { vel.x += world.wind.x * dt; vel.z += world.wind.z * dt; }
    } else if (this.grounded) {
      const maxSpeed = input.boost ? RUN_SPEED : WALK_SPEED;
      const tx = wish.x * maxSpeed;
      const tz = wish.z * maxSpeed;
      // Per-axis approach: harder braking (≈1.8×) when input opposes motion,
      // gentler when starting from rest or pushing with the motion.
      const ax = this._axisAccel(tx, vel.x, hasInput) * dt;
      const az = this._axisAccel(tz, vel.z, hasInput) * dt;
      vel.x += THREE.MathUtils.clamp(tx - vel.x, -ax, ax);
      vel.z += THREE.MathUtils.clamp(tz - vel.z, -az, az);
    } else {
      // Air control at roughly a third of grounded authority.
      if (hasInput) {
        const airAccel = 15;
        vel.x += wish.x * airAccel * dt;
        vel.z += wish.z * airAccel * dt;
        const hs = Math.hypot(vel.x, vel.z);
        const cap = 26;
        if (hs > cap) {
          const k = cap / hs;
          vel.x *= k; vel.z *= k;
        }
      }
      if (world.wind) { vel.x += world.wind.x * dt * 0.7; vel.z += world.wind.z * dt * 0.7; }
    }

    // Jump: while grounded OR inside the coyote window after walking off a
    // ledge (the window is refreshed above and decays while airborne). The
    // swing branch is excluded — Space there springs off the web instead.
    if (!this.swing && this.jumpBuffer > 0 && this.coyote > 0) {
      vel.y = JUMP_VELOCITY;
      this.grounded = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      this._jumpCut = true;
      this.events.jumped = true;
    }

    this._prevVy = vel.y;
    this.position.addScaledVector(vel, dt);

    // Swing rope constraint (after integration, before collision polish).
    if (this.swing) {
      const bodyPoint = _body.copy(this.position).add(_upHalf);
      this.tension = applyRopeConstraint(bodyPoint, vel, this.swing.anchor, this.swing.ropeLength);
      this.position.copy(bodyPoint).sub(_upHalf);
    }

    // Collisions (spatial-grid broadphase when available).
    const wasGrounded = this.grounded;
    const fallSpeed = -this._prevVy;
    const cols = world.colliderQuery ? world.colliderQuery(this.position, 1.4, _nearCols) : world.colliders;
    const res = resolveCollisions(this.position, vel, cols);
    this.grounded = res.grounded;
    this.groundBox = res.groundBox || null;
    this.groundNormal.copy(res.groundNormal);
    if (this.grounded) this.breakFlow(); // touching down ends the chain

    // Bounce pads launch on any downward/level contact (walk-on included),
    // but never while already rising from a jump or a previous bounce.
    if (res.bounce > 0 && this._prevVy <= 0.5) {
      vel.y = res.bounce;
      this.grounded = false;
      this.coyote = 0;
      this._jumpCut = false;
      this._bouncedTimer = 0.3;
      this.events.bounced = Math.max(this.events.bounced, res.bounce);
    } else if (!wasGrounded && this.grounded && fallSpeed > 2) {
      this.justLanded = 0.22;
      this.landedStrength = Math.min(2, fallSpeed / 12);
      this.events.landed = Math.max(this.events.landed, fallSpeed);
    }

    // Touchdown while swinging with a slack rope → detach cleanly.
    if (this.swing && this.grounded) {
      const d = _body.copy(this.position).add(_upHalf).distanceTo(this.swing.anchor);
      if (d < this.swing.ropeLength * 0.92) this.releaseWeb(false);
    }
  }

  _axisAccel(target, current, hasInput) {
    if (!hasInput) return 38; // friction to a stop in ~0.17 s at walk speed
    const opposing = (target - current) * current < 0 && Math.abs(current) > 0.5;
    return opposing ? 46 * 1.8 : 46; // reaches max speed in ~0.14 s, brakes harder
  }
}
