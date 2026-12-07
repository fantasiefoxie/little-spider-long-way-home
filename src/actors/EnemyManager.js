import * as THREE from 'three';
import { buildActor } from './ActorFactory.js';
import { surfaceHeightAt, platformColliders } from '../physics/PlatformShapes.js';
import { PLAYER_HALF_HEIGHT } from '../physics/CollisionSystem.js';

/**
 * EnemyManager — authored wasp scouts and bramble beetle guards.
 *
 *   new EnemyManager(scene)
 *   spawnForStage(stageId, runtime, placements)
 *     placements: StoryData entries { kind, id, platform, offset, role }.
 *     Only enemy entries are used: kind 'enemy' (subtype from
 *     enemyKind/subtype/actorKind, or a scout/bramble role/id, defaulting
 *     to scout), or a bare kind 'scout'/'bramble'. All other kinds (npc
 *     placements sharing the same list) are ignored.
 *     Anchors resolve from the platform index (negative = last, clamped):
 *       scout   — platform top centre + offset (offset[1] = hover height)
 *       bramble — platform centre (XZ) + offset XZ, Y from the surface
 *     Enemies resolving within 3u (XZ) of the stage start or goal are
 *     skipped. Previous enemies are disposed first.
 *   update(dtFixed, playerPos, colliders) -> events
 *     events: [{ type:'hit', pos, enemyId } | { type:'telegraph', enemyId }]
 *     Fixed-step only: every speed/duration integrates with dtFixed.
 *
 * Scout FSM:  patrol A<->B (2.2 u/s, bob ±0.3) -> detect <6.5u ->
 *   telegraph 0.6s (face player, shake, wings fast, event once) -> dive at
 *   the snapshot (13 u/s, max 1.1s, hit <0.95 of player centre) ->
 *   recover 0.9s drifting to A -> patrol. Never below surface+0.8.
 * Bramble FSM: patrol the platform footprint (1.1 u/s, edge turn) ->
 *   detect (5u horizontal, |dy|<2) -> telegraph 0.5s (crouch scaleY 0.78,
 *   event once) -> charge 5.2 u/s ≤0.85s toward the player's XZ, stopping
 *   at the platform edge (hit <1.0 during charge only) -> recover 1.1s
 *   wobble -> patrol. Y follows surfaceHeightAt at its XZ.
 * Both face their movement (damped yaw) and reset cleanly on spawn.
 */

const SCOUT_SPEED = 2.2;
const SCOUT_DETECT_R = 6.5;
const SCOUT_TELEGRAPH_T = 0.6;
const SCOUT_DIVE_SPEED = 13;
const SCOUT_DIVE_MAX_T = 1.1;
const SCOUT_HIT_R = 0.95;
const SCOUT_RECOVER_T = 0.9;
const SCOUT_RECOVER_SPEED = 1.4;
const SCOUT_MIN_ABOVE_SURFACE = 0.8;

const BRAMBLE_SPEED = 1.1;
const BRAMBLE_DETECT_R = 5;
const BRAMBLE_DETECT_DY = 2;
const BRAMBLE_TELEGRAPH_T = 0.5;
const BRAMBLE_CHARGE_SPEED = 5.2;
const BRAMBLE_CHARGE_MAX_T = 0.85;
const BRAMBLE_HIT_R = 1.0;
const BRAMBLE_RECOVER_T = 1.1;
const BRAMBLE_INSET = 0.4;
const BRAMBLE_CROUCH_Y = 0.78;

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

/** Highest surfaceHeightAt over a set of colliders at (x,z), or null. */
function _surfaceYAt(x, z, colliders) {
  if (!colliders) return null;
  let best = null;
  for (const box of colliders) {
    if (!box || !box.min || !box.max) continue;
    const y = surfaceHeightAt(box, x, z);
    if (y !== null && y !== undefined && (best === null || y > best)) best = y;
  }
  return best;
}

/** WD10: cheap LOS — does any occluder AABB intersect segment a->b?
 * Boxes are precomputed world AABBs at spawn; analytic test runtimes
 * without occluders simply never block. */
function _losBlocked(ax, ay, az, bx, by, bz, boxes) {
  if (!boxes || !boxes.length) return false;
  // Manual slab test over the segment (avoids Ray.intersectsBox quirks).
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  const lenSq = dx * dx + dy * dy + dz * dz;
  if (lenSq < 1e-8) return false;
  const len = Math.sqrt(lenSq);
  const ux = dx / len, uy = dy / len, uz = dz / len;
  const maxT = len * 0.97;
  for (const box of boxes) {
    let tmin = 0, tmax = maxT, ok = true;
    // X slab
    if (Math.abs(ux) < 1e-8) { if (ax < box.min.x || ax > box.max.x) ok = false; }
    else {
      let t1 = (box.min.x - ax) / ux, t2 = (box.max.x - ax) / ux;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) ok = false;
    }
    if (!ok) continue;
    // Y slab
    if (Math.abs(uy) < 1e-8) { if (ay < box.min.y || ay > box.max.y) continue; }
    else {
      let t1 = (box.min.y - ay) / uy, t2 = (box.max.y - ay) / uy;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    // Z slab
    if (Math.abs(uz) < 1e-8) { if (az < box.min.z || az > box.max.z) continue; }
    else {
      let t1 = (box.min.z - az) / uz, t2 = (box.max.z - az) / uz;
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    return true;
  }
  return false;
}

/** WD09: is (x,z) inside a cover collider (log/rock) footprint? */
function _blockedByCover(x, z, cols) {
  if (!cols) return false;
  for (const c of cols) {
    if (!c || c.kind !== 'cover' || !c.min || !c.max) continue;
    if (x >= c.min.x - 0.25 && x <= c.max.x + 0.25 && z >= c.min.z - 0.25 && z <= c.max.z + 0.25) return true;
  }
  return false;
}

/** Surface Y at a platform's centre: live colliders, then analytic, then box top. */
function _platformTopY(plat, colliders) {
  const px = plat.position[0];
  const pz = plat.position[2];
  let y = _surfaceYAt(px, pz, colliders);
  if (y === null) {
    try { y = _surfaceYAt(px, pz, platformColliders(plat)); } catch { y = null; }
  }
  if (y === null) y = plat.position[1] + (plat.size?.[1] || 0) / 2;
  return y;
}

/** World AABB footprint of one platform (analytic colliders), inset applied later. */
function _platformBounds(plat) {
  let cols = null;
  try { cols = platformColliders(plat); } catch { cols = null; }
  if (cols && cols.length) {
    const b = {
      minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity,
    };
    for (const c of cols) {
      if (!c.min || !c.max) continue;
      b.minX = Math.min(b.minX, c.min.x); b.maxX = Math.max(b.maxX, c.max.x);
      b.minZ = Math.min(b.minZ, c.min.z); b.maxZ = Math.max(b.maxZ, c.max.z);
    }
    if (Number.isFinite(b.minX)) return b;
  }
  const [px, py, pz] = plat.position;
  const [sx, sy, sz] = plat.size || [2, 1, 2];
  const rotY = plat.rotY || 0;
  const cos = Math.abs(Math.cos(rotY)), sin = Math.abs(Math.sin(rotY));
  const ex = (sx * cos + sz * sin) / 2;
  const ez = (sx * sin + sz * cos) / 2;
  void py;
  return { minX: px - ex, maxX: px + ex, minZ: pz - ez, maxZ: pz + ez };
}

/** Subtype for an enemy placement, or null if the entry is not an enemy. */
function _enemySubtype(pl) {
  if (!pl) return null;
  if (pl.kind === 'scout' || pl.kind === 'bramble') return pl.kind;
  if (pl.kind !== 'enemy') return null;
  const fields = [pl.enemyKind, pl.enemyType, pl.subtype, pl.actorKind, pl.enemy, pl.actor, pl.type];
  const cand = fields.find((f) => f === 'scout' || f === 'bramble');
  if (cand) return cand;
  if (pl.role === 'scout' || pl.role === 'bramble') return pl.role;
  if (typeof pl.id === 'string' && /bramble/i.test(pl.id)) return 'bramble';
  return 'scout';
}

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

function _distXZ(x1, z1, x2, z2) {
  return Math.hypot(x1 - x2, z1 - z2);
}

function _legPivots(parts) {
  const legs = parts?.legs;
  if (legs && Array.isArray(legs.children)) return legs.children.slice();
  return [];
}

function _flapWings(parts, base, amp, freq, animT, phase) {
  if (!parts.wingL || !parts.wingR) return;
  const flap = base + Math.sin(animT * freq + phase) * amp;
  parts.wingL.rotation.z = -flap;
  parts.wingR.rotation.z = flap;
}

export class EnemyManager {
  constructor(scene) {
    this.scene = scene || null;
    this.enemies = []; // scout/bramble records (see spawnForStage)
    this._colliders = [];
  }

  spawnForStage(stageId, runtime, placements) {
    this.dispose(); // reset cleanly: previous groups first
    const stage = runtime?.stage;
    const platforms = stage?.platforms;
    if (!platforms || platforms.length === 0 || !Array.isArray(placements)) return;
    const colliders = runtime.colliders || [];
    this._colliders = colliders;
    // WD10: world AABBs of occluder meshes for LOS-gated detection
    // (computed once per stage spawn; static geometry).
    this._occluderBoxes = [];
    if (Array.isArray(runtime.occluders)) {
      // Parent groups may not have updated matrixWorld yet at spawn —
      // refresh the whole scene graph first so boxes are true world AABBs.
      if (this.scene && typeof this.scene.updateMatrixWorld === 'function') {
        this.scene.updateMatrixWorld(true);
      }
      for (const o of runtime.occluders) {
        try {
          const b = new THREE.Box3().setFromObject(o);
          if (!b.isEmpty()) this._occluderBoxes.push(b);
        } catch { /* ignore non-mesh occluders */ }
      }
    }

    const startPos = Array.isArray(stage.start?.position) ? stage.start.position : null;
    const goalPos = Array.isArray(stage.goal?.position) ? stage.goal.position : null;
    const nearStartOrGoal = (x, z) => (
      (startPos && _distXZ(x, z, startPos[0], startPos[2]) < 3) ||
      (goalPos && _distXZ(x, z, goalPos[0], goalPos[2]) < 3)
    );

    const seenKeys = new Set();
    placements.forEach((pl, index) => {
      const subtype = _enemySubtype(pl);
      if (!subtype) return; // npc / sign / unknown entries are not ours
      const authoredId = pl.id ?? `${subtype}_${index}`;
      const platIdx = _resolvePlatformIndex(pl.platform, platforms.length);
      const plat = platforms[platIdx];
      if (!plat || !Array.isArray(plat.position)) return;
      const off = _parseOffset(pl.offset);
      // Unique internal instance identity per authored placement. The old
      // dedupe keyed on the authored id ('scout'), silently suppressing the
      // second authored scout on stages 21/75/80. Dedupe now only rejects
      // EXACT duplicate placements (same kind+platform+offset), which is
      // the protection it was for; distinct placements always spawn.
      const id = `${subtype}-${index}`;
      const dedupeKey = `${subtype}|${platIdx}|${off.join(',')}`;
      if (seenKeys.has(dedupeKey)) return;
      seenKeys.add(dedupeKey);
      const rand = _mulberry32(_seedFrom(stageId, index, id, subtype));
      const phase = (_seedFrom(id, index) % 6283) / 1000;

      if (subtype === 'scout') {
        const topY = _platformTopY(plat, colliders);
        const ax = plat.position[0] + off[0];
        const az = plat.position[2] + off[2];
        const ay = topY + off[1];
        if (nearStartOrGoal(ax, az)) return;

        const a = new THREE.Vector3(ax, ay, az);
        let b;
        if (platIdx + 2 < platforms.length) {
          const platB = platforms[platIdx + 2];
          b = new THREE.Vector3(
            platB.position[0],
            _platformTopY(platB, colliders) + off[1],
            platB.position[2],
          );
        } else {
          b = a.clone().add(new THREE.Vector3(0, 0, -8)); // fallback patrol end
        }

        const group = buildActor('scout', rand);
        group.position.copy(a);
        if (this.scene && typeof this.scene.add === 'function') this.scene.add(group);
        this.enemies.push({
          kind: 'scout',
          id,
          group,
          parts: group.userData.parts || {},
          legPivots: _legPivots(group.userData.parts),
          state: 'patrol',
          stateT: 0,
          animT: 0,
          phase,
          pos: a.clone(), // logical position (group adds bob/shake offsets)
          a,
          b,
          goingToB: true,
          diveDir: new THREE.Vector3(0, 0, 0),
          diveTarget: new THREE.Vector3(),
          hitThisDive: false,
        });
      } else {
        // bramble: platform-centre XZ (+offset XZ), surface Y, footprint patrol
        const x = plat.position[0] + off[0];
        const z = plat.position[2] + off[2];
        if (nearStartOrGoal(x, z)) return;

        // WD07 ground role: free ±6u ground patrol around the spawn point
        // (surface Y comes from the ground collider at its XZ).
        const groundRole = pl.role === 'ground';
        let bounds;
        if (groundRole) {
          bounds = { minX: x - 6, maxX: x + 6, minZ: z - 6, maxZ: z + 6 };
        } else {
          bounds = _platformBounds(plat);
          bounds.minX += BRAMBLE_INSET; bounds.maxX -= BRAMBLE_INSET;
          bounds.minZ += BRAMBLE_INSET; bounds.maxZ -= BRAMBLE_INSET;
        }
        if (bounds.minX > bounds.maxX) {
          const c = (bounds.minX + bounds.maxX) / 2;
          bounds.minX = c; bounds.maxX = c;
        }
        if (bounds.minZ > bounds.maxZ) {
          const c = (bounds.minZ + bounds.maxZ) / 2;
          bounds.minZ = c; bounds.maxZ = c;
        }
        const spanX = bounds.maxX - bounds.minX;
        const spanZ = bounds.maxZ - bounds.minZ;
        const axis = spanX >= spanZ ? 'x' : 'z';

        let y = _surfaceYAt(x, z, colliders);
        if (y === null) y = _platformTopY(plat, colliders);

        const group = buildActor('bramble', rand);
        const pos = new THREE.Vector3(x, y, z);
        group.position.copy(pos);
        if (this.scene && typeof this.scene.add === 'function') this.scene.add(group);
        this.enemies.push({
          kind: 'bramble',
          id,
          group,
          parts: group.userData.parts || {},
          legPivots: _legPivots(group.userData.parts),
          state: 'patrol',
          stateT: 0,
          animT: 0,
          phase,
          pos,
          anchor: pos.clone(),
          fallbackY: y,
          bounds,
          axis,
          dir: 1,
          chargeDir: new THREE.Vector3(0, 0, 0),
          hitThisCharge: false,
          groundRole,
        });
      }
    });
  }

  /**
   * Fixed-step update. @returns {Array<{type:string, pos?:THREE.Vector3, enemyId:*}>}
   */
  update(dtFixed, playerPos, colliders, opts = {}) {
    const events = [];
    const dt = (dtFixed === undefined || dtFixed === null) ? 1 / 60 : Math.max(0, Number(dtFixed) || 0);
    const cols = (colliders && colliders.length) ? colliders : this._colliders;
    const player = _xyz(playerPos);
    const centre = player
      ? new THREE.Vector3(player.x, player.y + PLAYER_HALF_HEIGHT, player.z)
      : null;
    // WD07 senses: falling pounce (combat) + hidden-in-leaves (stealth).
    const sense = {
      hidden: !!opts.playerHidden,
      playerVel: opts.playerVel ? _xyz(opts.playerVel) : null,
    };

    for (const rec of this.enemies) {
      rec.animT += dt;
      if (sense.hidden) rec.hiddenT = (rec.hiddenT || 0) + dt; else rec.hiddenT = 0;
      // Pounce: player falling feet-first onto the enemy stuns it and
      // bounces the spider off (the spider-scale "combat" interaction).
      // WD10 window, sized from the jump arc (probe-verified): a running
      // jump crosses the enemy XZ near apex, feet ~1.7u above its top, so
      // the window reaches top+2.0; XZ 1.25 ≈ combined body radii plus
      // patrol drift over the arc. Falling-only (vy<-2.5) is unchanged.
      if (player && sense.playerVel && sense.playerVel.y < -2.5 && rec.state !== 'stunned') {
        const topY = rec.pos.y + (rec.kind === 'scout' ? 0.55 : 0.75);
        if (_distXZ(rec.pos.x, rec.pos.z, player.x, player.z) < 1.25 &&
            player.y > topY - 0.35 && player.y < topY + 2.0) {
          rec.state = 'stunned';
          rec.stateT = 0;
          events.push({ type: 'stun', pos: rec.group.position.clone(), enemyId: rec.id });
        }
      }
      if (rec.kind === 'scout') this._updateScout(rec, dt, player, centre, cols, events, sense);
      else this._updateBramble(rec, dt, player, centre, cols, events, sense);
    }
    return events;
  }

  // ---------------------------------------------------------------- scout
  _clampScoutAboveSurface(rec, cols) {
    const surf = _surfaceYAt(rec.pos.x, rec.pos.z, cols);
    if (surf !== null && rec.pos.y < surf + SCOUT_MIN_ABOVE_SURFACE) {
      rec.pos.y = surf + SCOUT_MIN_ABOVE_SURFACE;
    }
  }

  _syncScoutGroup(rec, { bobY = 0, shakeX = 0, shakeZ = 0 } = {}) {
    rec.group.position.set(
      rec.pos.x + shakeX,
      rec.pos.y + bobY,
      rec.pos.z + shakeZ,
    );
  }

  _updateScout(rec, dt, player, centre, cols, events, sense = {}) {
    const { group, parts } = rec;
    rec.stateT += dt;
    const bob = Math.sin(rec.animT * 2.4 + rec.phase) * 0.3;

    if (rec.state === 'stunned') {
      _flapWings(parts, 1.1, 0.05, 5, rec.animT, rec.phase); // wings droop
      this._clampScoutAboveSurface(rec, cols);
      this._syncScoutGroup(rec, { bobY: bob * 0.15 });
      if (rec.stateT >= 3) { rec.state = 'recover'; rec.stateT = 0; }
    } else if (rec.state === 'investigate') {
      _flapWings(parts, 0.5, 0.3, 18, rec.animT, rec.phase);
      const tgt = rec.investigateTarget || rec.a;
      const dx = tgt.x - rec.pos.x, dy = tgt.y - rec.pos.y, dz = tgt.z - rec.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > 0.6) {
        const step = SCOUT_SPEED * 1.7 * dt;
        rec.pos.x += (dx / dist) * Math.min(step, dist);
        rec.pos.y += (dy / dist) * Math.min(step, dist);
        rec.pos.z += (dz / dist) * Math.min(step, dist);
        group.rotation.y = _dampAngle(group.rotation.y, Math.atan2(dx, dz), 6, dt);
        this._clampScoutAboveSurface(rec, cols);
        this._syncScoutGroup(rec, { bobY: bob * 0.5 });
        // Safety: an unreachable (e.g. surface-clamped) target must not
        // pin the scout in investigate forever.
        if (rec.stateT > 4) { rec.state = 'recover'; rec.stateT = 0; }
      } else {
        group.rotation.y = _dampAngle(group.rotation.y, Math.atan2(dx, dz), 8, dt);
        this._syncScoutGroup(rec, { bobY: bob * 0.5 });
        if (rec.stateT >= 0.7) { rec.state = 'recover'; rec.stateT = 0; }
      }
    } else if (rec.state === 'patrol') {
      _flapWings(parts, 0.5, 0.55, 40, rec.animT, rec.phase);
      const target = rec.goingToB ? rec.b : rec.a;
      const dx = target.x - rec.pos.x;
      const dy = target.y - rec.pos.y;
      const dz = target.z - rec.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      const step = SCOUT_SPEED * dt;
      if (dist <= Math.max(step, 0.45)) {
        rec.pos.copy(target);
        rec.goingToB = !rec.goingToB;
        if (dist > 1e-4) {
          group.rotation.y = _dampAngle(group.rotation.y, Math.atan2(dx, dz), 6, dt);
        }
      } else {
        rec.pos.x += (dx / dist) * step;
        rec.pos.y += (dy / dist) * step;
        rec.pos.z += (dz / dist) * step;
        group.rotation.y = _dampAngle(group.rotation.y, Math.atan2(dx, dz), 6, dt);
      }
      this._clampScoutAboveSurface(rec, cols);
      this._syncScoutGroup(rec, { bobY: bob });

      const detR = SCOUT_DETECT_R * (sense.hidden ? 0.35 : 1);
      if (centre && group.position.distanceTo(centre) < detR &&
          !_losBlocked(rec.pos.x, rec.pos.y + 0.4, rec.pos.z, centre.x, centre.y, centre.z, this._occluderBoxes)) {
        rec.lastKnown = centre.clone();
        rec.state = 'telegraph';
        rec.stateT = 0;
        events.push({ type: 'telegraph', enemyId: rec.id });
        group.rotation.y = _dampAngle(
          group.rotation.y, Math.atan2(centre.x - rec.pos.x, centre.z - rec.pos.z), 14, dt,
        );
      }
    } else if (rec.state === 'telegraph') {
      if (centre && !sense.hidden && rec.lastKnown) rec.lastKnown.copy(centre);
      // WD09 stealth: a hidden spider breaks contact — the scout
      // investigates the last known position, then gives up.
      if (sense.hidden && rec.stateT > 0.2) {
        rec.state = 'investigate';
        rec.stateT = 0;
        rec.investigateTarget = (rec.lastKnown || centre || rec.pos).clone();
      }
      _flapWings(parts, 0.5, 0.6, 65, rec.animT, rec.phase);
      if (centre) {
        group.rotation.y = _dampAngle(
          group.rotation.y, Math.atan2(centre.x - rec.pos.x, centre.z - rec.pos.z), 14, dt,
        );
      }
      const shakeX = Math.sin(rec.animT * 70 + rec.phase) * 0.05;
      const shakeZ = Math.cos(rec.animT * 63 + rec.phase) * 0.05;
      this._syncScoutGroup(rec, { bobY: bob * 0.4, shakeX, shakeZ });

      if (rec.stateT >= SCOUT_TELEGRAPH_T) {
        if (centre) rec.diveTarget.copy(centre);
        else rec.diveTarget.copy(rec.pos).add(new THREE.Vector3(0, 0, -5));
        const dir = rec.diveTarget.clone().sub(rec.pos);
        if (dir.lengthSq() < 1e-8) {
          dir.set(Math.sin(group.rotation.y), 0, Math.cos(group.rotation.y));
        }
        rec.diveDir.copy(dir.normalize()).multiplyScalar(SCOUT_DIVE_SPEED);
        rec.state = 'dive';
        rec.stateT = 0;
        rec.hitThisDive = false;
      }
    } else if (rec.state === 'dive') {
      _flapWings(parts, 0.25, 0.2, 24, rec.animT, rec.phase);
      rec.pos.addScaledVector(rec.diveDir, dt);
      group.rotation.y = _dampAngle(
        group.rotation.y, Math.atan2(rec.diveDir.x, rec.diveDir.z), 10, dt,
      );
      this._clampScoutAboveSurface(rec, cols);
      this._syncScoutGroup(rec, { bobY: bob * 0.25 });

      if (!rec.hitThisDive && centre && group.position.distanceTo(centre) < SCOUT_HIT_R) {
        rec.hitThisDive = true;
        events.push({ type: 'hit', pos: group.position.clone(), enemyId: rec.id });
      }
      if (rec.stateT >= SCOUT_DIVE_MAX_T) {
        rec.state = 'recover';
        rec.stateT = 0;
      }
    } else if (rec.state === 'recover') {
      _flapWings(parts, 0.4, 0.35, 26, rec.animT, rec.phase);
      const dx = rec.a.x - rec.pos.x;
      const dy = rec.a.y - rec.pos.y;
      const dz = rec.a.z - rec.pos.z;
      const dist = Math.hypot(dx, dy, dz);
      const step = SCOUT_RECOVER_SPEED * dt;
      if (dist > 1e-4) {
        const s = Math.min(step, dist);
        rec.pos.x += (dx / dist) * s;
        rec.pos.y += (dy / dist) * s;
        rec.pos.z += (dz / dist) * s;
        group.rotation.y = _dampAngle(group.rotation.y, Math.atan2(dx, dz), 5, dt);
      }
      this._clampScoutAboveSurface(rec, cols);
      this._syncScoutGroup(rec, { bobY: bob * 0.5 });

      if (rec.stateT >= SCOUT_RECOVER_T) {
        rec.state = 'patrol';
        rec.stateT = 0;
        rec.goingToB = true;
      }
    }

    // Dangling legs sway gently in every state.
    rec.legPivots.forEach((pivot, i) => {
      const baseX = pivot.userData.baseRotX ?? 0;
      pivot.rotation.x = baseX + Math.sin(rec.animT * 3 + rec.phase + i * 1.3) * 0.08;
    });
  }

  // -------------------------------------------------------------- bramble
  _syncBrambleGroup(rec, cols) {
    const surf = _surfaceYAt(rec.pos.x, rec.pos.z, cols);
    rec.pos.y = (surf !== null) ? surf : rec.fallbackY;
    rec.group.position.copy(rec.pos);
  }

  _brambleLegs(rec, amp, freq) {
    rec.legPivots.forEach((pivot, i) => {
      const baseX = pivot.userData.baseRotX ?? 0;
      pivot.rotation.x = baseX + Math.sin(rec.animT * freq + rec.phase + i * 2.1) * amp;
    });
  }

  _updateBramble(rec, dt, player, centre, cols, events, sense = {}) {
    const { group, parts } = rec;
    const bounds = rec.bounds;
    rec.stateT += dt;

    if (rec.state === 'stunned') {
      group.scale.y = 0.85;
      if (parts.head) parts.head.rotation.x = 0.3;
      this._brambleLegs(rec, 0.05, 3);
      group.rotation.z = Math.sin(rec.stateT * 9 + rec.phase) * 0.1;
      this._syncBrambleGroup(rec, cols);
      if (rec.stateT >= 3) {
        rec.state = 'recover';
        rec.stateT = 0;
        group.scale.y = 1;
        group.rotation.z = 0;
        if (parts.head) parts.head.rotation.x = 0;
      }
    } else if (rec.state === 'investigate') {
      // WD09: check the spider's last known position, then give up.
      group.scale.y = 1;
      if (parts.head) parts.head.rotation.x = 0.12;
      this._brambleLegs(rec, 0.15, 5);
      const lk = rec.lastKnown || { x: rec.anchor.x, z: rec.anchor.z };
      const tx = THREE.MathUtils.clamp(lk.x, bounds.minX, bounds.maxX);
      const tz = THREE.MathUtils.clamp(lk.z, bounds.minZ, bounds.maxZ);
      const dx = tx - rec.pos.x, dz = tz - rec.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.45) {
        const preX = rec.pos.x, preZ = rec.pos.z;
        const step = BRAMBLE_SPEED * 1.35 * dt;
        rec.pos.x += (dx / dist) * Math.min(step, dist);
        rec.pos.z += (dz / dist) * Math.min(step, dist);
        if (_blockedByCover(rec.pos.x, rec.pos.z, cols)) {
          rec.pos.x = preX; rec.pos.z = preZ;
          rec.state = 'recover'; rec.stateT = 0;
        } else {
          group.rotation.y = _dampAngle(group.rotation.y, Math.atan2(dx, dz), 8, dt);
        }
      } else {
        group.rotation.y = _dampAngle(group.rotation.y, Math.atan2(dx, dz), 8, dt);
        if (rec.stateT >= 0.9) { rec.state = 'patrol'; rec.stateT = 0; }
      }
      this._syncBrambleGroup(rec, cols);
    } else if (rec.state === 'patrol') {
      group.scale.y = 1;
      group.rotation.z = 0;
      if (parts.head) parts.head.rotation.x = 0;
      this._brambleLegs(rec, 0.3, 9);
      const prePatrolX = rec.pos.x, prePatrolZ = rec.pos.z;
      if (rec.axis === 'x') {
        rec.pos.x += rec.dir * BRAMBLE_SPEED * dt;
        if (rec.pos.x >= bounds.maxX) { rec.pos.x = bounds.maxX; rec.dir = -1; }
        else if (rec.pos.x <= bounds.minX) { rec.pos.x = bounds.minX; rec.dir = 1; }
      } else {
        rec.pos.z += rec.dir * BRAMBLE_SPEED * dt;
        if (rec.pos.z >= bounds.maxZ) { rec.pos.z = bounds.maxZ; rec.dir = -1; }
        else if (rec.pos.z <= bounds.minZ) { rec.pos.z = bounds.minZ; rec.dir = 1; }
      }
      // Drift back to the authored lane (the non-patrol axis) after a charge.
      const lane = rec.axis === 'x' ? rec.anchor.z : rec.anchor.x;
      const other = rec.axis === 'x' ? 'z' : 'x';
      const laneDelta = lane - rec.pos[other];
      const laneStep = BRAMBLE_SPEED * dt;
      rec.pos[other] += THREE.MathUtils.clamp(laneDelta, -laneStep, laneStep);
      // WD09: cover (logs/rocks) blocks patrol — turn around instead of
      // walking through it.
      if (_blockedByCover(rec.pos.x, rec.pos.z, cols)) {
        rec.pos.x = prePatrolX; rec.pos.z = prePatrolZ; rec.dir *= -1;
      }

      const moveYaw = rec.axis === 'x'
        ? Math.atan2(rec.dir, 0)
        : Math.atan2(0, rec.dir);
      group.rotation.y = _dampAngle(group.rotation.y, moveYaw, 8, dt);
      this._syncBrambleGroup(rec, cols);

      if (player) {
        const hd = _distXZ(rec.pos.x, rec.pos.z, player.x, player.z);
        const dy = Math.abs(player.y - rec.pos.y);
        const detR = BRAMBLE_DETECT_R * (sense.hidden ? 0.35 : 1);
        const dyLim = rec.groundRole ? 2.5 : BRAMBLE_DETECT_DY;
        if (hd <= detR && dy < dyLim &&
            !_losBlocked(rec.pos.x, rec.pos.y + 0.5, rec.pos.z, centre.x, centre.y, centre.z, this._occluderBoxes)) {
          rec.lastKnown = { x: player.x, z: player.z };
          rec.state = 'telegraph';
          rec.stateT = 0;
          events.push({ type: 'telegraph', enemyId: rec.id });
          group.scale.y = BRAMBLE_CROUCH_Y;
        }
      }
    } else if (rec.state === 'telegraph') {
      if (player && !sense.hidden) rec.lastKnown = { x: player.x, z: player.z };
      // WD09 stealth: hiding breaks contact — investigate last known.
      if (sense.hidden && rec.stateT > 0.15) {
        rec.state = 'investigate';
        rec.stateT = 0;
        group.scale.y = 1;
        if (parts.head) parts.head.rotation.x = 0;
      }
      group.scale.y = BRAMBLE_CROUCH_Y;
      if (parts.head) parts.head.rotation.x = 0.25;
      this._brambleLegs(rec, 0.04, 4);
      if (centre) {
        group.rotation.y = _dampAngle(
          group.rotation.y, Math.atan2(centre.x - rec.pos.x, centre.z - rec.pos.z), 10, dt,
        );
      }
      this._syncBrambleGroup(rec, cols);

      if (rec.stateT >= BRAMBLE_TELEGRAPH_T) {
        let dx = 0;
        let dz = 0;
        if (player) { dx = player.x - rec.pos.x; dz = player.z - rec.pos.z; }
        const len = Math.hypot(dx, dz);
        if (len < 1e-4) {
          dx = Math.sin(group.rotation.y); dz = Math.cos(group.rotation.y);
        } else {
          dx /= len; dz /= len;
        }
        rec.chargeDir.set(dx, 0, dz);
        rec.state = 'charge';
        rec.stateT = 0;
        rec.hitThisCharge = false;
        group.scale.y = 1;
        if (parts.head) parts.head.rotation.x = 0.1;
      }
    } else if (rec.state === 'charge') {
      group.scale.y = 1;
      if (parts.head) parts.head.rotation.x = 0.1;
      this._brambleLegs(rec, 0.4, 13);
      const preChargeX = rec.pos.x, preChargeZ = rec.pos.z;
      rec.pos.x += rec.chargeDir.x * BRAMBLE_CHARGE_SPEED * dt;
      rec.pos.z += rec.chargeDir.z * BRAMBLE_CHARGE_SPEED * dt;
      const clampedX = THREE.MathUtils.clamp(rec.pos.x, bounds.minX, bounds.maxX);
      const clampedZ = THREE.MathUtils.clamp(rec.pos.z, bounds.minZ, bounds.maxZ);
      const hitEdge = clampedX !== rec.pos.x || clampedZ !== rec.pos.z;
      rec.pos.x = clampedX;
      rec.pos.z = clampedZ;
      group.rotation.y = _dampAngle(
        group.rotation.y, Math.atan2(rec.chargeDir.x, rec.chargeDir.z), 10, dt,
      );
      this._syncBrambleGroup(rec, cols);

      // WD09: cover stops the charge; sustained hiding breaks pursuit off.
      if (_blockedByCover(rec.pos.x, rec.pos.z, cols)) {
        rec.pos.x = preChargeX; rec.pos.z = preChargeZ;
        this._syncBrambleGroup(rec, cols);
        rec.state = 'recover';
        rec.stateT = 0;
      } else if ((rec.hiddenT || 0) > 0.6 || (player && Math.abs(player.y - rec.pos.y) > 3.5)) {
        // WD10: sustained hiding OR vertical escape breaks the charge.
        rec.state = 'recover';
        rec.stateT = 0;
      } else {
        if (!rec.hitThisCharge && centre && group.position.distanceTo(centre) < BRAMBLE_HIT_R) {
          rec.hitThisCharge = true;
          events.push({ type: 'hit', pos: group.position.clone(), enemyId: rec.id });
        }
        if (hitEdge || rec.stateT >= BRAMBLE_CHARGE_MAX_T) {
          rec.state = 'recover';
          rec.stateT = 0;
        }
      }
    } else if (rec.state === 'recover') {
      group.scale.y = 1;
      if (parts.head) parts.head.rotation.x = 0;
      this._brambleLegs(rec, 0.08, 5);
      const p = THREE.MathUtils.clamp(rec.stateT / BRAMBLE_RECOVER_T, 0, 1);
      group.rotation.z = Math.sin(rec.stateT * 11 + rec.phase) * 0.16 * (1 - p);
      this._syncBrambleGroup(rec, cols);

      if (rec.stateT >= BRAMBLE_RECOVER_T) {
        rec.state = 'patrol';
        rec.stateT = 0;
        group.rotation.z = 0;
        const along = rec.axis === 'x' ? rec.chargeDir.x : rec.chargeDir.z;
        if (Math.abs(along) > 0.1) rec.dir = Math.sign(along);
        if (rec.axis === 'x') {
          if (rec.pos.x >= bounds.maxX - 1e-6 && rec.dir > 0) rec.dir = -1;
          if (rec.pos.x <= bounds.minX + 1e-6 && rec.dir < 0) rec.dir = 1;
        } else {
          if (rec.pos.z >= bounds.maxZ - 1e-6 && rec.dir > 0) rec.dir = -1;
          if (rec.pos.z <= bounds.minZ + 1e-6 && rec.dir < 0) rec.dir = 1;
        }
      }
    }
  }

  dispose() {
    if (this.scene && typeof this.scene.remove === 'function') {
      for (const rec of this.enemies) this.scene.remove(rec.group);
    }
    this.enemies = [];
    this._colliders = [];
    this._occluderBoxes = [];
    // Geometries/materials are shared (ActorFactory cache) — never disposed here.
  }
}
