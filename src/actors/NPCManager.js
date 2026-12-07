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
 *   update(dt, t, playerPos) — idle animation + queued glides.
 *   getInteractables() -> [{ id, kind:'npc'|'vesper', role, pos, group }]
 *   getActor(id) / getActorsMap()
 *   glideActorTo(id, toPos, duration) — parabolic arc (+2u), in update().
 *   setActorPose(id, 'stranded'|'normal')
 *   dispose() — removes groups (shared geo/mat are NOT disposed).
 */

const BUILDABLE = new Set(['moss', 'luma', 'vesper', 'scout', 'bramble']);
const FLYING_HOVER = new Set(['luma', 'vesper', 'scout']);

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
  }

  spawnForStage(stageId, runtime, placements) {
    this.dispose();
    const platforms = runtime?.stage?.platforms;
    if (!platforms || platforms.length === 0 || !Array.isArray(placements)) return;
    const colliders = runtime.colliders || [];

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
      });
    });
  }

  update(dt, t, playerPos) {
    const delta = (typeof dt === 'number' && dt > 0) ? dt : 0;
    this._clock += delta;
    const now = (typeof t === 'number' && Number.isFinite(t)) ? t : this._clock;
    const player = _xyz(playerPos);

    for (const rec of this.actors) {
      const { group, parts, kind } = rec;
      let swayZ = 0;

      // ---------- placement (glide overrides idle positioning) ----------
      if (rec.glide) {
        this._stepGlide(rec, delta);
      } else if (kind === 'luma') {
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
      } else if (kind === 'vesper' || kind === 'scout') {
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

      group.rotation.z = rec.baseRollZ + swayZ;

      // ---------- wings / glow ----------
      if (parts.wingL && parts.wingR) {
        let flap = null;
        if (kind === 'luma') {
          flap = 0.35 + Math.sin(now * 28) * 0.45;
        } else if (kind === 'vesper' || kind === 'scout') {
          flap = 0.5 + Math.sin(now * 40) * 0.55;
        }
        if (flap !== null) {
          parts.wingL.rotation.z = -flap;
          parts.wingR.rotation.z = flap;
        }
      }
      if (parts.glowMat) {
        parts.glowMat.emissiveIntensity = 1.6 + Math.sin(now * 3) * 0.5;
      }

      // ---------- head: turn toward a near player, otherwise rest ----------
      if (parts.head) {
        let desiredHeadYaw = 0;
        if (player && (kind === 'moss' || kind === 'bramble' || kind === 'luma')) {
          const dx = player.x - group.position.x;
          const dz = player.z - group.position.z;
          const dist = Math.hypot(dx, dz);
          const range = kind === 'luma' ? 4 : 5;
          if (dist < range && dist > 1e-4) {
            const worldYaw = Math.atan2(dx, dz);
            desiredHeadYaw = THREE.MathUtils.clamp(
              _normAngle(worldYaw - group.rotation.y), -0.9, 0.9,
            );
          }
        }
        rec.headYaw = THREE.MathUtils.damp(rec.headYaw, desiredHeadYaw, 5, delta);
        parts.head.rotation.y = rec.headYaw;
        parts.head.rotation.x = kind === 'moss'
          ? Math.sin(now * 1.3 + rec.phase) * 0.05
          : 0;
      }

      // ---------- antennae wiggle ----------
      for (const [pivot, sign] of [[parts.antennaL, -1], [parts.antennaR, 1]]) {
        if (!pivot) continue;
        const baseX = pivot.userData.baseRotX ?? 0;
        const baseZ = pivot.userData.baseRotZ ?? 0;
        const speed = rec.pose === 'stranded' ? 9 : 3.1;
        const amp = rec.pose === 'stranded' ? 0.3 : 0.16;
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
    }
  }

  /** Queue a parabolic glide to `toPos` over `duration` seconds (in update()). */
  glideActorTo(id, toPos, duration) {
    const rec = this.actors.find((a) => a.id === id);
    if (!rec) return;
    const p = _xyz(toPos);
    if (!p) return;
    rec.glide = {
      from: rec.group.position.clone(),
      to: new THREE.Vector3(p.x, p.y, p.z),
      t: 0,
      duration: Math.max(0.01, Number(duration) || 1),
    };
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
    if (this.scene && typeof this.scene.remove === 'function') {
      for (const rec of this.actors) this.scene.remove(rec.group);
    }
    this.actors = [];
    // Geometries/materials are shared (ActorFactory cache) — never disposed here.
  }
}
