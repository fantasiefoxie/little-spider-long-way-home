import * as THREE from 'three';

/**
 * Sphere-vs-AABB collision for the spider.
 *
 * The spider is treated as a sphere (centre ~0.5 above the feet point).
 * Colliders are axis-aligned boxes supplied by the world builder, which
 * keeps this resolution cheap and stable: push the sphere out along the
 * smallest penetration axis. Landing on a top face zeroes downward
 * velocity and reports `grounded` with the ground normal.
 */

const _closest = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _center = new THREE.Vector3();
const _sphere = new THREE.Sphere();

export const PLAYER_RADIUS = 0.45;
export const PLAYER_HALF_HEIGHT = 0.5;

/**
 * Resolve collisions for a feet-position. Mutates `position` and `velocity`.
 * @returns {{grounded: boolean, groundNormal: THREE.Vector3, bounce: number}}
 *   `bounce` is the strength of a bounce pad landed on this step (0 = none).
 */
export function resolveCollisions(position, velocity, colliders) {
  let grounded = false;
  const groundNormal = new THREE.Vector3(0, 1, 0);
  let bounce = 0;

  for (let iter = 0; iter < 2; iter++) {
    const centerY = position.y + PLAYER_HALF_HEIGHT;
    for (const box of colliders) {
      // Broadphase: quick reject using expanded box.
      if (
        position.x < box.min.x - PLAYER_RADIUS || position.x > box.max.x + PLAYER_RADIUS ||
        centerY < box.min.y - PLAYER_RADIUS || centerY > box.max.y + PLAYER_RADIUS ||
        position.z < box.min.z - PLAYER_RADIUS || position.z > box.max.z + PLAYER_RADIUS
      ) continue;

      _center.set(position.x, centerY, position.z);
      box.clampPoint(_center, _closest); // closest point on the AABB to the sphere centre
      _delta.set(position.x - _closest.x, centerY - _closest.y, position.z - _closest.z);
      const distSq = _delta.lengthSq();

      if (distSq > 1e-8) {
        if (distSq >= PLAYER_RADIUS * PLAYER_RADIUS) continue;
        const dist = Math.sqrt(distSq);
        _delta.multiplyScalar(1 / dist);
        const push = PLAYER_RADIUS - dist;
        position.x += _delta.x * push;
        position.z += _delta.z * push;
        position.y += _delta.y * push;
      } else {
        // Centre inside the box: push out along the smallest penetration axis.
        const px = Math.min(position.x - box.min.x, box.max.x - position.x);
        const py = Math.min(centerY - box.min.y, box.max.y - centerY);
        const pz = Math.min(position.z - box.min.z, box.max.z - position.z);
        _delta.set(0, 0, 0);
        if (py <= px && py <= pz) {
          _delta.y = centerY - box.min.y < box.max.y - centerY ? -1 : 1;
        } else if (px <= pz) {
          _delta.x = position.x - box.min.x < box.max.x - position.x ? -1 : 1;
        } else {
          _delta.z = position.z - box.min.z < box.max.z - position.z ? -1 : 1;
        }
        const minPen = Math.min(px, py, pz);
        position.x += _delta.x * (minPen + PLAYER_RADIUS);
        position.z += _delta.z * (minPen + PLAYER_RADIUS);
        position.y += _delta.y * (minPen + PLAYER_RADIUS);
      }

      // Velocity response.
      const vn = velocity.dot(_delta);
      if (vn < 0) velocity.addScaledVector(_delta, -vn);
      // Walkable floor only: surface normal up-component above ~0.7 (≈45°).
      if (_delta.y > 0.7) {
        grounded = true;
        groundNormal.set(_delta.x, _delta.y, _delta.z).normalize();
        if (box.kind === 'bounce' && velocity.y <= 0.5) bounce = Math.max(bounce, box.strength || 15);
      }
    }
    if (!grounded && iter === 1) break;
  }
  return { grounded, groundNormal, bounce };
}

/** Top surface Y of the highest collider whose XZ footprint contains (x,z), or null. */
export function groundHeightAt(x, z, colliders) {
  let best = null;
  for (const box of colliders) {
    if (x >= box.min.x && x <= box.max.x && z >= box.min.z && z <= box.max.z) {
      if (best === null || box.max.y > best) best = box.max.y;
    }
  }
  return best;
}

/** First hazard Box3 intersecting a sphere at `center` with radius `r`, or null. */
export function intersectsAny(center, r, hazards) {
  _sphere.set(center, r);
  for (const box of hazards) {
    if (box.intersectsSphere(_sphere)) return box;
  }
  return null;
}

/**
 * Swept sphere test along a segment (anti-tunneling for hazards):
 * samples the sphere at intermediate points so a fast swing step that
 * jumps clean over a thin hazard box still registers the crossing.
 */
const _sample = new THREE.Vector3();
export function intersectsSegment(a, b, r, hazards) {
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    _sample.lerpVectors(a, b, i / steps);
    const hit = intersectsAny(_sample, r, hazards);
    if (hit) return hit;
  }
  return null;
}

/**
 * Uniform spatial grid broadphase for AABB colliders.
 *
 * Colliders are inserted into every XZ cell their footprint overlaps
 * (cell ≈ 8 units, about twice the largest platform). A query returns
 * only colliders in the neighbouring cells, replacing the O(n) scan
 * with a near-constant local test as stages grow.
 */
export function buildSpatialGrid(boxes, cellSize = 8) {
  const cells = new Map();
  const key = (cx, cz) => cx * 4096 + cz;
  boxes.forEach((box, i) => {
    const x0 = Math.floor(box.min.x / cellSize), x1 = Math.floor(box.max.x / cellSize);
    const z0 = Math.floor(box.min.z / cellSize), z1 = Math.floor(box.max.z / cellSize);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const k = key(cx, cz);
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(i);
      }
    }
  });
  // Stamp array dedupes without allocating per query.
  const stamps = new Int32Array(boxes.length);
  let stamp = 0;
  return {
    cellSize,
    /** Fill `out` with colliders near (x,z); returns `out`. */
    query(x, y, z, radius, out) {
      out.length = 0;
      stamp++;
      if (stamp >= 2 ** 31) { stamps.fill(0); stamp = 1; }
      const cx = Math.floor(x / cellSize), cz = Math.floor(z / cellSize);
      const span = Math.max(1, Math.ceil(radius / cellSize));
      for (let ix = cx - span; ix <= cx + span; ix++) {
        for (let iz = cz - span; iz <= cz + span; iz++) {
          const list = cells.get(key(ix, iz));
          if (!list) continue;
          for (const i of list) {
            if (stamps[i] === stamp) continue;
            stamps[i] = stamp;
            const box = boxes[i];
            // Cheap Y reject keeps vertically distant platforms out.
            if (y > box.max.y + radius + 2 || y < box.min.y - radius - 3) continue;
            out.push(box);
          }
        }
      }
      return out;
    },
  };
}
