import * as THREE from 'three';
import { buildActor } from './ActorFactory.js';
import { groundHeightAt } from '../physics/CollisionSystem.js';

/**
 * NPCManager — narrative companions / cameos (Moss, Luma, Vesper, and any
 * scout/bramble cameo placements), spawned from authored StoryData
 * placements. Actors never collide with or block the player.
 *
 *   new NPCManager(scene)
 *   spawnForStage(stageId, runtime, placements)
 *     placements: [{ kind, id, platform, offset, role }]
 *       platform: index into runtime.stage.platforms (negative = last,
 *                 clamped); offset: [x,y,z] or {x,y,z} added to the
 *                 platform surface point (offset[1] is hover height).
 *     runtime.stage.platforms is the raw stage data; runtime.colliders are
 *     the built Box3s used (via groundHeightAt) for the surface Y.
 *     One actor per placement; duplicates of the same id+role are skipped.
 *   update(dt, t, playerPos) — idle animation + queued glides + actions.
 *   getInteractables() -> [{ id, kind:'npc'|'vesper', role, pos, group }]
 *   getActor(id) / getActorsMap()
 *   glideActorTo(id, toPos, duration) — parabolic arc (+2u, silk line), in update().
 *   setActorPose(id, 'stranded'|'normal')
 *   Companion actions (processed in update(), before idle animation):
 *     setFollow(id, getTarget, offset={x:0,y:1.5,z:0})
 *     gotoPoint(id, toPos, speed=2.2, onArrive=null) (queued behind a glide)
 *     lookAtPoint(id, point|null) — head/body yaw overlay
 *     react(id, 'perk'|'flare') — 0.9s reaction timer
 *     clearAction(id) — back to idle, re-anchored at the current position
 *   Per-actor action state: this._actions = Map(id -> {mode, ...}), and each
 *   actor record carries the same object as `action` (default {mode:'idle'}).
 *   dispose() — removes groups (shared geo/mat are NOT disposed).
 */

const BUILDABLE = new Set(['moss', 'luma', 'vesper', 'scout', 'bramble']);
const FLYING_HOVER = new Set(['luma', 'vesper', 'scout']);
// One shared silk-line material for every glide (never disposed per line).
const SILK_MAT = new THREE.LineBasicMaterial({
  color: 0xfdf1cf, transparent: true, opacity: 0.8,
});

function _mulberry32(seed) {
  let s = seed | 0;
  return function next() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function _seedFrom(...parts) {
  let h = 2166136261;
  for (const p of parts) {
    const str = String(p);
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= 0x2c;
  }
  return h >>> 0;
}

function _parseOffset(offset) {
  if (Array.isArray(offset)) {
    return [Number(offset[0]) || 0, Number(offset[1]) || 0, Number(offset[2]) || 0];
  }
  if (offset && typeof offset === 'object') {
    return [Number(offset.x) || 0, Number(offset.y) || 0, Number(offset.z) || 0];
  }
  return [0, 0, 0];
}

function _resolvePlatformIndex(platform, len) {
  let idx = Number(platform);
  if (!Number.isFinite(idx)) idx = 0;
  idx = Math.trunc(idx);
  if (idx < 0) idx = len - 1;
  return THREE.MathUtils.clamp(idx, 0, len - 1);
}

function _platformTopFallback(p) {
  const py = Number(p?.position?.[1]) || 0;
  const sy = Number(p?.size?.[1]) || 0;
  return py + sy / 2;
}

/** Accept a Vector3-like or a plain [x,y,z] array; returns plain numbers. */
function _xyz(pos) {
  if (!pos) return null;
  if (Array.isArray(pos)) {
    const x = Number(pos[0]), y = Number(pos[1]), z = Number(pos[2]);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) return { x, y, z };
    return null;
  }
  if (typeof pos.x === 'number' && typeof pos.y === 'number' && typeof pos.z === 'number') {
    return pos;
  }
  return null;
}

function _normAngle(a) {
  let d = (a + Math.PI) % (Math.PI * 2);
  if (d < 0) d += Math.PI * 2;
  return d - Math.PI;
}

function _dampAngle(current, target, lambda, dt) {
  const diff = _normAngle(target - current);
  const k = 1 - Math.exp(-lambda * Math.max(0, dt));
  return current + diff * k;
}

function _legPivots(parts) {
  const legs = parts?.legs;
  if (legs && Array.isArray(legs.children)) return legs.children.slice();
  return [];
}

export class NPCManager {
  constructor(scene) {
    this.scene = scene || null;
    this.actors = []; // [{ id, kind, role, group, parts, anchor, pose, ... }]
    this._clock = 0;
    this._actions = new Map(); // id -> action object (mirrored on each record)
    this._colliders = []; // stored from spawnForStage runtime (surface clamping)
    this._silkLines = new Set(); // live THREE.Line objects (shared SILK_MAT)
    this._silkMat = SILK_MAT;
  }

  spawnForStage(stageId, runtime, placements) {
    this.dispose();
    const platforms = runtime?.stage?.platforms;
    if (!platforms || platforms.length === 0 || !Array.isArray(placements)) return;
    const colliders = Array.isArray(runtime.colliders) ? runtime.colliders.slice() : [];
    this._colliders = colliders;

    const seen = new Set();
    placements.forEach((pl, index) => {
      if (!pl || !BUILDABLE.has(pl.kind)) return;
      if (pl.kind === 'scout' || pl.kind === 'bramble') return; // enemies are owned by EnemyManager
      const id = pl.id ?? `${pl.kind}_${index}`;
      const role = pl.role ?? null;
      const key = `${id}|${role}`;
      if (seen.has(key)) return; // one actor per id+role
      seen.add(key);

      const platIdx = _resolvePlatformIndex(pl.platform, platforms.length);
      const plat = platforms[platIdx];
      if (!plat || !Array.isArray(plat.position)) return;
      const off = _parseOffset(pl.offset);
      const x = plat.position[0] + off[0];
      const z = plat.position[2] + off[2];
      let y = groundHeightAt(x, z, colliders);
      if (y === null || y === undefined) y = _platformTopFallback(plat);
      y += off[1];

      const rand = _mulberry32(_seedFrom(stageId, index, id, role));
      const group = buildActor(pl.kind, rand);
      group.position.set(x, y, z);
      group.rotation.set(0, 0, 0); // factory faces +Z (toward approaching player)
      if (this.scene && typeof this.scene.add === 'function') this.scene.add(group);

      this.actors.push({
        id,
        kind: pl.kind,
        role,
        group,
        parts: group.userData.parts || {},
        anchor: new THREE.Vector3(x, y, z),
        baseYaw: 0,
        headYaw: 0,
        pose: 'normal',
        baseRollZ: 0,
        phase: (_seedFrom(id, index) % 6283) / 1000,
        legPivots: _legPivots(group.userData.parts),
        glide: null,
        action: { mode: 'idle' },
        lookTarget: null,
        reactT: 0,
        reactKind: null,
        silkLine: null,
      });
      if (this._actions && !this._actions.has(id)) {
        this._actions.set(id, this.actors[this.actors.length - 1].action);
      }
    });
  }

  /**
   * @param {object} [opts]
   * @param {boolean} [opts.actionsFrozen] — dialogue/pause: follow/goto/glide
   *   movement stops (idle part-animation continues); resume is jump-free
   *   because actions integrate from current positions each frame.
   * @param {Set<string>|string[]} [opts.cutsceneOwnedIds] — actor ids whose
   *   group transform is owned by the CutsceneDirector: no idle positioning,
   *   hover sway or body-yaw writes for them (part animations still run).
   */
  update(dt, t, playerPos, opts = {}) {
    const delta = (typeof dt === 'number' && dt > 0) ? dt : 0;
    this._clock += delta;
    const now = (typeof t === 'number' && Number.isFinite(t)) ? t : this._clock;
    const player = _xyz(playerPos);
    const frozen = !!opts.actionsFrozen;
    const ownedIds = opts.cutsceneOwnedIds
      ? (opts.cutsceneOwnedIds instanceof Set ? opts.cutsceneOwnedIds : new Set(opts.cutsceneOwnedIds))
      : null;

    for (const rec of this.actors) {
      const owned = ownedIds ? ownedIds.has(rec.id) : false;
      const { group, parts, kind } = rec;
      let swayZ = 0;

      // Reaction timer ('perk'/'flare'): factor 1 -> 0 over 0.9s, read by the
      // wing/glow/head/antenna animation paths below. Deterministic in dt.
      let reactFactor = 0;
      let reactKind = null;
      if (rec.reactT > 0) {
        reactKind = rec.reactKind || null;
        reactFactor = THREE.MathUtils.clamp(rec.reactT / 0.9, 0, 1);
        rec.reactT = Math.max(0, rec.reactT - delta);
        if (rec.reactT === 0) rec.reactKind = null;
      }

      // ---------- placement (glide/action overrides idle positioning) ----------
      // Frozen (dialogue) or cutscene-owned actors hold their transform:
      // no movement writes, no idle repositioning — parts still animate below.
      if (owned) {
        // CutsceneDirector owns this actor's transform this frame.
      } else if (rec.glide) {
        if (!frozen) this._stepGlide(rec, delta);
      } else if (rec.action && rec.action.mode === 'follow') {
        if (!frozen) this._stepFollow(rec, delta, player);
      } else if (rec.action && rec.action.mode === 'goto') {
        if (!frozen) this._stepGoto(rec, delta);
      } else if (!frozen && kind === 'luma') {
        // Slow orbit drift around the anchor + gentle hover bob.
        const a = now * 0.5;
        group.position.set(
          rec.anchor.x + Math.cos(a) * 0.8,
          rec.anchor.y + Math.sin(now * 2 + rec.phase) * 0.18,
          rec.anchor.z + Math.sin(a) * 0.8,
        );
        // Face along the orbit tangent: velocity ∝ (-sin a, 0, cos a).
        const tangentYaw = Math.atan2(-Math.sin(a), Math.cos(a));
        let desiredYaw = tangentYaw;
        if (player) {
          const d = group.position.distanceTo(
            new THREE.Vector3(player.x, player.y, player.z),
          );
          if (d < 4) desiredYaw = Math.atan2(player.x - group.position.x, player.z - group.position.z);
        }
        group.rotation.y = _dampAngle(group.rotation.y, desiredYaw, 3, delta);
      } else if (!frozen && (kind === 'vesper' || kind === 'scout')) {
        // Hover sway around the anchor.
        group.position.set(
          rec.anchor.x + Math.sin(now * 0.6 + rec.phase) * 0.18,
          rec.anchor.y + Math.sin(now * 1.7 + rec.phase) * 0.12,
          rec.anchor.z + Math.cos(now * 0.45 + rec.phase) * 0.1,
        );
        swayZ = Math.sin(now * 0.9 + rec.phase) * 0.05;
        let desiredYaw = rec.baseYaw;
        if (player) {
          const dx = player.x - group.position.x;
          const dz = player.z - group.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 7) desiredYaw = Math.atan2(dx, dz);
        }
        group.rotation.y = _dampAngle(group.rotation.y, desiredYaw, 4, delta);
      }
      // Ground kinds (moss, bramble) keep their placed/glided position.

      if (!owned) group.rotation.z = rec.baseRollZ + swayZ;

      // Look target: flyers turn body yaw toward it (moss turns its head
      // below, matching the existing face-player split). A look target
      // overrides the idle/movement facing computed above.
      if (!owned && rec.lookTarget && (kind === 'luma' || kind === 'vesper' || kind === 'scout')) {
        const ldx = rec.lookTarget.x - group.position.x;
        const ldz = rec.lookTarget.z - group.position.z;
        if (Math.hypot(ldx, ldz) > 1e-4) {
          group.rotation.y = _dampAngle(group.rotation.y, Math.atan2(ldx, ldz), 4, delta);
        }
      }

      // ---------- wings / glow ----------
      if (parts.wingL && parts.wingR) {
        let flap = null;
        if (kind === 'luma') {
          flap = 0.35 + Math.sin(now * 28) * 0.45;
        } else if (kind === 'vesper' || kind === 'scout') {
          const wingAmp = reactKind === 'flare' ? 1 + 0.8 * reactFactor : 1; // x1.8 at burst
          flap = 0.5 + Math.sin(now * 40) * 0.55 * wingAmp;
        }
        if (flap !== null) {
          parts.wingL.rotation.z = -flap;
          parts.wingR.rotation.z = flap;
        }
      }
      if (parts.glowMat) {
        let glow = 1.6 + Math.sin(now * 3) * 0.5;
        if (reactKind === 'flare') glow *= 1 + 1.2 * reactFactor; // x2.2 at burst, decaying
        parts.glowMat.emissiveIntensity = glow;
      }

      // ---------- head: look target, else turn toward a near player ----------
      if (parts.head) {
        let desiredHeadYaw = 0;
        const gaze = rec.lookTarget
          ? rec.lookTarget
          : (player && (kind === 'moss' || kind === 'bramble' || kind === 'luma') ? player : null);
        if (gaze) {
          const dx = gaze.x - group.position.x;
          const dz = gaze.z - group.position.z;
          const dist = Math.hypot(dx, dz);
          const range = kind === 'luma' ? 4 : 5;
          const inRange = rec.lookTarget ? true : dist < range;
          if (inRange && dist > 1e-4) {
            const worldYaw = Math.atan2(dx, dz);
            desiredHeadYaw = THREE.MathUtils.clamp(
              _normAngle(worldYaw - group.rotation.y), -0.9, 0.9,
            );
          }
        }
        rec.headYaw = THREE.MathUtils.damp(rec.headYaw, desiredHeadYaw, 5, delta);
        parts.head.rotation.y = rec.headYaw;
        let headPitch = kind === 'moss' ? Math.sin(now * 1.3 + rec.phase) * 0.05 : 0;
        if (reactKind === 'perk' && kind === 'moss') headPitch -= 0.22 * reactFactor; // bob up
        parts.head.rotation.x = headPitch;
      }

      // ---------- antennae wiggle ----------
      for (const [pivot, sign] of [[parts.antennaL, -1], [parts.antennaR, 1]]) {
        if (!pivot) continue;
        const baseX = pivot.userData.baseRotX ?? 0;
        const baseZ = pivot.userData.baseRotZ ?? 0;
        const speed = rec.pose === 'stranded' ? 9 : 3.1;
        let amp = rec.pose === 'stranded' ? 0.3 : 0.16;
        if (reactKind === 'perk') amp *= 1 + 2 * reactFactor; // x3 at burst, decaying
        pivot.rotation.x = baseX + Math.sin(now * speed + rec.phase) * amp;
        pivot.rotation.z = baseZ + sign * Math.sin(now * (speed * 0.7) + rec.phase) * amp * 0.6;
      }

      // ---------- legs ----------
      rec.legPivots.forEach((pivot, i) => {
        const baseX = pivot.userData.baseRotX ?? 0;
        if (rec.pose === 'stranded') {
          pivot.rotation.x = baseX + Math.sin(now * 18 + rec.phase + i * 1.7) * 0.45;
        } else if (FLYING_HOVER.has(kind)) {
          pivot.rotation.x = baseX + Math.sin(now * 2 + rec.phase + i * 1.3) * 0.08;
        } else {
          pivot.rotation.x = baseX + Math.sin(now * 1.5 + rec.phase + i * 1.1) * 0.04;
        }
      });
    }
  }

  _stepGlide(rec, dt) {
    const g = rec.glide;
    if (!g) return;
    g.t += dt;
    const p = THREE.MathUtils.clamp(g.t / g.duration, 0, 1);
    const pos = rec.group.position;
    pos.lerpVectors(g.from, g.to, p);
    pos.y += Math.sin(p * Math.PI) * 2; // parabolic arc, +2u apex
    const dx = g.to.x - g.from.x;
    const dz = g.to.z - g.from.z;
    if (Math.hypot(dx, dz) > 1e-4) {
      rec.group.rotation.y = _dampAngle(rec.group.rotation.y, Math.atan2(dx, dz), 4, dt);
    }
    if (p >= 1) {
      rec.group.position.copy(g.to);
      rec.anchor.copy(g.to); // idle life resumes around the landing spot
      rec.baseYaw = rec.group.rotation.y;
      rec.glide = null;
      this._removeSilkLine(rec);
      if (rec.action && rec.action.mode === 'goto') rec.action.pending = false;
    } else {
      this._updateSilkLine(rec);
    }
  }

  /** Start (or restart) a parabolic glide, with its sagging silk line. */
  _startGlide(rec, toPos, duration) {
    const p = _xyz(toPos);
    if (!p) return;
    rec.glide = {
      from: rec.group.position.clone(),
      to: new THREE.Vector3(p.x, p.y, p.z),
      t: 0,
      duration: Math.max(0.01, Number(duration) || 1),
    };
    this._ensureSilkLine(rec);
    this._updateSilkLine(rec);
  }

  _ensureSilkLine(rec) {
    if (rec.silkLine) return rec.silkLine;
    if (!this._silkLines) this._silkLines = new Set();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
    const line = new THREE.Line(geo, this._silkMat || SILK_MAT);
    line.frustumCulled = false;
    rec.silkLine = line;
    this._silkLines.add(line);
    if (this.scene && typeof this.scene.add === 'function') this.scene.add(line);
    return line;
  }

  /** 16-point quadratic curve from glide start to the actor, sagging below. */
  _updateSilkLine(rec) {
    const line = rec.silkLine;
    const g = rec.glide;
    if (!line || !g) return;
    const attr = line.geometry.getAttribute('position');
    if (!attr || !attr.array) return;
    const a = g.from;
    const b = rec.group.position;
    const dist = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    const sag = Math.min(1.5, 0.25 + dist * 0.15);
    const cx = (a.x + b.x) / 2;
    const cy = (a.y + b.y) / 2 - sag;
    const cz = (a.z + b.z) / 2;
    const arr = attr.array;
    for (let i = 0; i < 16; i++) {
      const t = i / 15;
      const mt = 1 - t;
      arr[i * 3] = mt * mt * a.x + 2 * mt * t * cx + t * t * b.x;
      arr[i * 3 + 1] = mt * mt * a.y + 2 * mt * t * cy + t * t * b.y;
      arr[i * 3 + 2] = mt * mt * a.z + 2 * mt * t * cz + t * t * b.z;
    }
    attr.needsUpdate = true;
  }

  _removeSilkLine(rec) {
    const line = rec.silkLine;
    if (!line) return;
    rec.silkLine = null;
    if (this._silkLines) this._silkLines.delete(line);
    if (this.scene && typeof this.scene.remove === 'function') this.scene.remove(line);
    if (line.geometry && typeof line.geometry.dispose === 'function') line.geometry.dispose();
    // The silk material is shared — never disposed here.
  }

  _surfaceYAt(x, z) {
    const colliders = this._colliders || [];
    if (!colliders.length) return null;
    const y = groundHeightAt(x, z, colliders);
    return (y === null || y === undefined || !Number.isFinite(y)) ? null : y;
  }

  _isFlyer(kind) {
    return FLYING_HOVER.has(kind);
  }

  _findRec(id) {
    return this.actors.find((a) => a.id === id);
  }

  _replaceAction(rec, action) {
    rec.action = action;
    if (!this._actions) this._actions = new Map();
    this._actions.set(rec.id, action);
    return action;
  }

  _idleOrLookAction(rec) {
    if (rec.lookTarget) return { mode: 'look', point: rec.lookTarget, lookTarget: rec.lookTarget };
    return { mode: 'idle' };
  }

  /**
   * One follow step. Flyers: 3.4 u/s straight-line in XZ, Y damped toward the
   * goal Y (never below surface+1.1), rubber-band 9 u/s past 14u. Walkers:
   * 1.5 u/s surface-clamped; past 14u a 1.2s glide-arc catch-up instead.
   */
  _stepFollow(rec, dt, player) {
    const action = rec.action;
    const getter = action ? (action.getTarget ?? action.targetGetter ?? null) : null;
    let raw = null;
    if (typeof getter === 'function') {
      try { raw = getter(); } catch { raw = null; }
    } else {
      raw = getter;
    }
    const tp = _xyz(raw);
    if (!tp) return true; // no valid target this frame: hold position
    const [ox, oy, oz] = _parseOffset(action.offset ?? { x: 0, y: 1.5, z: 0 });
    const goal = new THREE.Vector3(tp.x + ox, tp.y + oy, tp.z + oz);
    const pos = rec.group.position;
    const dx = goal.x - pos.x;
    const dy = goal.y - pos.y;
    const dz = goal.z - pos.z;
    const horiz = Math.hypot(dx, dz);
    const dist3 = Math.hypot(dx, dy, dz);

    if (this._isFlyer(rec.kind)) {
      const speed = dist3 > 14 ? 9 : 3.4; // rubber-band catch-up, always visible flight
      if (horiz > 1e-4) {
        rec.group.rotation.y = _dampAngle(rec.group.rotation.y, Math.atan2(dx, dz), 4, dt);
        const step = Math.min(speed * dt, horiz);
        pos.x += (dx / horiz) * step;
        pos.z += (dz / horiz) * step;
      } else if (player) {
        // At the goal: face a near player (existing flyer rule).
        const pdx = player.x - pos.x;
        const pdz = player.z - pos.z;
        const pdist = Math.hypot(pdx, pdz);
        const range = rec.kind === 'luma' ? 4 : 7;
        if (pdist < range && pdist > 1e-4) {
          rec.group.rotation.y = _dampAngle(
            rec.group.rotation.y, Math.atan2(pdx, pdz), rec.kind === 'luma' ? 3 : 4, dt,
          );
        }
      }
      let desiredY = goal.y;
      const surf = this._surfaceYAt(pos.x, pos.z);
      if (surf !== null) desiredY = Math.max(desiredY, surf + 1.1);
      if (dt > 0) pos.y = THREE.MathUtils.damp(pos.y, desiredY, 4, dt);
      return true;
    }

    // Walker (moss): short-range authored follow only; far = glide-arc catch-up.
    if (dist3 > 14) {
      const surfGoal = this._surfaceYAt(goal.x, goal.z);
      const landY = surfGoal !== null ? surfGoal : goal.y;
      this._startGlide(rec, { x: goal.x, y: landY, z: goal.z }, 1.2);
      this._stepGlide(rec, dt);
      return true;
    }
    if (horiz > 1e-4) {
      rec.group.rotation.y = _dampAngle(rec.group.rotation.y, Math.atan2(dx, dz), 4, dt);
      const step = Math.min(1.5 * dt, horiz);
      pos.x += (dx / horiz) * step;
      pos.z += (dz / horiz) * step;
    }
    const surf = this._surfaceYAt(pos.x, pos.z);
    if (surf !== null) pos.y = surf;
    return true;
  }

  /** One goto step; on arrival fires onArrive exactly once, then idle/look. */
  _stepGoto(rec, dt) {
    const action = rec.action;
    const tp = _xyz(action.to || action.point || action.target);
    if (!tp) {
      this._replaceAction(rec, this._idleOrLookAction(rec));
      return true;
    }
    const speedNum = Number(action.speed);
    const speed = speedNum > 0 ? speedNum : 2.2;
    const pos = rec.group.position;
    const flyer = this._isFlyer(rec.kind);
    const dx = tp.x - pos.x;
    const dy = tp.y - pos.y;
    const dz = tp.z - pos.z;
    const horiz = Math.hypot(dx, dz);
    const dist3 = Math.hypot(dx, dy, dz);
    const arrived = flyer ? dist3 <= 0.15 : horiz <= 0.15;

    if (!arrived) {
      if (flyer) {
        if (dist3 > 1e-9) {
          rec.group.rotation.y = _dampAngle(rec.group.rotation.y, Math.atan2(dx, dz), 4, dt);
          const step = Math.min(speed * dt, dist3);
          const s = step / dist3;
          pos.x += dx * s;
          pos.y += dy * s;
          pos.z += dz * s;
        }
      } else if (horiz > 1e-9) {
        rec.group.rotation.y = _dampAngle(rec.group.rotation.y, Math.atan2(dx, dz), 4, dt);
        const step = Math.min(speed * dt, horiz);
        const s = step / horiz;
        pos.x += dx * s;
        pos.z += dz * s;
        const surf = this._surfaceYAt(pos.x, pos.z);
        if (surf !== null) {
          pos.y = surf;
        } else {
          const maxStep = speed * dt;
          pos.y += THREE.MathUtils.clamp(tp.y - pos.y, -maxStep, maxStep);
        }
      }
      const dx2 = tp.x - pos.x;
      const dy2 = tp.y - pos.y;
      const dz2 = tp.z - pos.z;
      const nowArrived = flyer
        ? Math.hypot(dx2, dy2, dz2) <= 0.15
        : Math.hypot(dx2, dz2) <= 0.15;
      if (!nowArrived) return true;
    }

    const onArrive = typeof action.onArrive === 'function' ? action.onArrive : null;
    rec.anchor.copy(pos); // idle life resumes here, no snap back
    rec.baseYaw = rec.group.rotation.y;
    this._replaceAction(rec, this._idleOrLookAction(rec)); // clears first: fires once
    if (onArrive) onArrive();
    return true;
  }

  /**
   * Follow a moving target: `getTarget()` -> Vector3-like each update, actor
   * holds at target+offset. See _stepFollow for speeds / rubber-banding.
   */
  setFollow(id, getTarget, offset = { x: 0, y: 1.5, z: 0 }) {
    const rec = this._findRec(id);
    if (!rec) return;
    const [ox, oy, oz] = _parseOffset(offset);
    this._replaceAction(rec, {
      mode: 'follow',
      getTarget,
      targetGetter: getTarget,
      offset: new THREE.Vector3(ox, oy, oz),
    });
  }

  /**
   * Move to `toPos` (walkers surface-clamped, flyers glide) until within
   * 0.15, then idle + `onArrive` once. If a glide is in progress the goto is
   * stored pending and replaces the current action when the glide completes.
   */
  gotoPoint(id, toPos, speed = 2.2, onArrive = null) {
    const rec = this._findRec(id);
    if (!rec) return;
    const p = _xyz(toPos);
    if (!p) return;
    const speedNum = Number(speed);
    const to = new THREE.Vector3(p.x, p.y, p.z);
    const pending = !!rec.glide;
    this._replaceAction(rec, {
      mode: 'goto',
      to,
      point: to,
      speed: speedNum > 0 ? speedNum : 2.2,
      onArrive: typeof onArrive === 'function' ? onArrive : null,
      pending,
      queued: pending,
    });
  }

  /**
   * Store a look target (Vector3-like or null to clear). Flyers damp body
   * yaw toward it; walkers damp head yaw (the existing face-player split).
   * With no look target the existing face-player behaviour applies.
   */
  lookAtPoint(id, point = null) {
    const rec = this._findRec(id);
    if (!rec) return;
    if (point === null || point === undefined) {
      rec.lookTarget = null;
      if (rec.action && rec.action.mode === 'look') {
        this._replaceAction(rec, { mode: 'idle' });
      } else if (rec.action) {
        rec.action.lookTarget = null;
      }
      return;
    }
    const p = _xyz(point);
    if (!p) return;
    const target = new THREE.Vector3(p.x, p.y, p.z);
    rec.lookTarget = target;
    if (!rec.action || rec.action.mode === 'idle' || rec.action.mode === 'look') {
      this._replaceAction(rec, { mode: 'look', point: target, lookTarget: target });
    } else {
      rec.action.lookTarget = target; // movement continues; look is an overlay
    }
  }

  /**
   * 0.9s reaction: 'perk' (antenna amplitude x3 + moss head bob up) or
   * 'flare' (luma glow x2.2, vesper wing amplitude x1.8), decaying in update().
   */
  react(id, kind) {
    const rec = this._findRec(id);
    if (!rec) return;
    if (kind !== 'perk' && kind !== 'flare') return;
    rec.reactT = 0.9;
    rec.reactKind = kind;
  }

  /**
   * Back to idle at the current position: clears follow/goto (incl. a pending
   * goto behind a glide), the look target and any reaction, and re-anchors
   * idle wander/orbit to here so nothing snaps back. An in-progress explicit
   * glideActorTo is an authored beat and is left to complete.
   */
  clearAction(id) {
    const rec = this._findRec(id);
    if (!rec) return;
    rec.lookTarget = null;
    rec.reactT = 0;
    rec.reactKind = null;
    rec.anchor.copy(rec.group.position);
    rec.baseYaw = rec.group.rotation.y;
    this._replaceAction(rec, { mode: 'idle' });
  }

  /** Queue a parabolic glide to `toPos` over `duration` seconds (in update()). */
  glideActorTo(id, toPos, duration) {
    const rec = this._findRec(id);
    if (!rec) return;
    this._startGlide(rec, toPos, duration);
  }

  /** 'stranded' (tilted, legs wiggling fast) or 'normal'. Applies to first match. */
  setActorPose(id, pose) {
    const rec = this.actors.find((a) => a.id === id);
    if (!rec) return;
    rec.pose = pose === 'stranded' ? 'stranded' : 'normal';
    rec.baseRollZ = rec.pose === 'stranded' ? 0.5 : 0;
    rec.group.rotation.z = rec.baseRollZ;
    if (rec.pose === 'normal') {
      for (const pivot of rec.legPivots) {
        pivot.rotation.x = pivot.userData.baseRotX ?? 0;
      }
    }
  }

  getInteractables() {
    return this.actors.map((rec) => ({
      id: rec.id,
      kind: rec.kind === 'vesper' ? 'vesper' : 'npc',
      role: rec.role,
      pos: rec.group.position.clone(),
      group: rec.group,
    }));
  }

  /** First group with this id (for cutscenes), or undefined. */
  getActor(id) {
    const rec = this.actors.find((a) => a.id === id);
    return rec ? rec.group : undefined;
  }

  getActorsMap() {
    const map = new Map();
    for (const rec of this.actors) {
      if (!map.has(rec.id)) map.set(rec.id, rec.group);
    }
    return map;
  }

  dispose() {
    for (const rec of this.actors) this._removeSilkLine(rec);
    if (this._silkLines && this._silkLines.size > 0) {
      for (const line of Array.from(this._silkLines)) {
        if (this.scene && typeof this.scene.remove === 'function') this.scene.remove(line);
        if (line.geometry && typeof line.geometry.dispose === 'function') line.geometry.dispose();
      }
      this._silkLines.clear();
    }
    if (this.scene && typeof this.scene.remove === 'function') {
      for (const rec of this.actors) this.scene.remove(rec.group);
    }
    this.actors = [];
    if (this._actions) this._actions.clear();
    else this._actions = new Map();
    this._colliders = [];
    // Actor geometries/materials are shared (ActorFactory cache) — never
    // disposed here; the silk material is shared too (line geometries are not).
  }
}
