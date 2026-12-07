import * as THREE from 'three';
import { surfaceHeightAt } from './PlatformShapes.js';

/**
 * Sphere-vs-shape collision for the spider.
 *
 * The spider is treated as a sphere (centre ~0.5 above the feet point).
 * Colliders are THREE.Box3 bounds plus an optional analytic shape
 * (cylinder segment / ellipsoid — see PlatformShapes.js) that matches the
 * rendered platform surface. Boxes resolve by closest-point push-out;
 * cylinders by closest point on the axis segment with interpolated
 * radius; ellipsoids by unit-sphere mapping with a gradient normal.
 * Landing on a walkable surface (normal.y > ~0.7) reports grounded.
 */

const _closest = new THREE.Vector3();
const _delta = new THREE.Vector3();
const _center = new THREE.Vector3();
const _sphere = new THREE.Sphere();
const _u = new THREE.Vector3();
const _surf = new THREE.Vector3();
const _seg = new THREE.Vector3();
const _ap = new THREE.Vector3();

export const PLAYER_RADIUS = 0.45;
export const PLAYER_HALF_HEIGHT = 0.5;

/**
 * Resolve collisions for a feet-position. Mutates `position` and `velocity`.
 * @returns {{grounded:boolean, groundNormal:THREE.Vector3, bounce:number, groundBox:object|null}}
 */
export function resolveCollisions(position, velocity, colliders) {
  let grounded = false;
  let groundBox = null;
  const groundNormal = new THREE.Vector3(0, 1, 0);
  let bounce = 0;

  for (let iter = 0; iter < 2; iter++) {
    const centerY = position.y + PLAYER_HALF_HEIGHT;
    _center.set(position.x, centerY, position.z);
    for (const box of colliders) {
      // Broadphase: quick reject using the shape's bounding AABB.
      if (
        _center.x < box.min.x - PLAYER_RADIUS || _center.x > box.max.x + PLAYER_RADIUS ||
        centerY < box.min.y - PLAYER_RADIUS || centerY > box.max.y + PLAYER_RADIUS ||
        _center.z < box.min.z - PLAYER_RADIUS || _center.z > box.max.z + PLAYER_RADIUS
      ) continue;

      const shape = box.shape;
      let hit = false;
      if (shape && shape.type === 'cylinder') {
        hit = _resolveCylinder(shape, _center, position);
      } else if (shape && shape.type === 'ellipsoid') {
        hit = _resolveEllipsoid(shape, _center, position);
      } else {
        hit = _resolveBox(box, _center, position);
      }
      if (!hit) continue;

      // Velocity response along the contact normal (_delta).
      const vn = velocity.dot(_delta);
      if (vn < 0) velocity.addScaledVector(_delta, -vn);
      // Walkable floor only: surface normal up-component above ~0.7 (≈45°).
      if (_delta.y > 0.7) {
        grounded = true;
        groundBox = box;
        groundNormal.set(_delta.x, _delta.y, _delta.z).normalize();
        if (box.kind === 'bounce' && velocity.y <= 0.5) bounce = Math.max(bounce, box.strength || 15);
      }
    }
    if (!grounded && iter === 1) break;
  }
  return { grounded, groundNormal, bounce, groundBox };
}

/** Sphere vs AABB. Sets _delta to the contact normal; pushes position out. */
function _resolveBox(box, center, position) {
  box.clampPoint(center, _closest);
  _delta.copy(center).sub(_closest);
  const distSq = _delta.lengthSq();
  if (distSq > 1e-8) {
    if (distSq >= PLAYER_RADIUS * PLAYER_RADIUS) return false;
    const dist = Math.sqrt(distSq);
    _delta.multiplyScalar(1 / dist);
    const push = PLAYER_RADIUS - dist;
    position.addScaledVector(_delta, push);
    return true;
  }
  // Centre inside the box: push out along the smallest penetration axis.
  const cx = center.x, cy = center.y, cz = center.z;
  const px = Math.min(cx - box.min.x, box.max.x - cx);
  const py = Math.min(cy - box.min.y, box.max.y - cy);
  const pz = Math.min(cz - box.min.z, box.max.z - cz);
  _delta.set(0, 0, 0);
  if (py <= px && py <= pz) _delta.y = cy - box.min.y < box.max.y - cy ? -1 : 1;
  else if (px <= pz) _delta.x = cx - box.min.x < box.max.x - cx ? -1 : 1;
  else _delta.z = cz - box.min.z < box.max.z - cz ? -1 : 1;
  const minPen = Math.min(px, py, pz);
  position.addScaledVector(_delta, minPen + PLAYER_RADIUS);
  return true;
}

/** Sphere vs finite tapered cylinder (axis segment A->B, radii ra->rb). */
function _resolveCylinder(shape, center, position) {
  _seg.copy(shape.b).sub(shape.a);
  _ap.copy(center).sub(shape.a);
  const len2 = _seg.lengthSq();
  let t = 0;
  if (len2 > 1e-8) t = THREE.MathUtils.clamp(_ap.dot(_seg) / len2, 0, 1);
  _closest.copy(shape.a).addScaledVector(_seg, t);
  const r = shape.ra + (shape.rb - shape.ra) * t;
  _delta.copy(center).sub(_closest);
  const d = _delta.length();
  if (d >= r + PLAYER_RADIUS) return false;
  if (d < 1e-5) _delta.set(0, 1, 0);
  else _delta.multiplyScalar(1 / d);
  position.addScaledVector(_delta, r + PLAYER_RADIUS - d);
  return true;
}

/**
 * Sphere vs yawed ellipsoid (unit-sphere mapping + gradient normal).
 * The shape's local frame is rotated by `yaw` about Y (matching the
 * platform group rotation); all math happens in that frame and the
 * resulting normal is rotated back to world space.
 */
function _resolveEllipsoid(shape, center, position) {
  const c = shape.center;
  const r = shape.radii;
  const cosY = shape.cosY ?? 1, sinY = shape.sinY ?? 0;
  // World offset -> ellipsoid local frame (rotate by -yaw).
  const wx = center.x - c.x, wy = center.y - c.y, wz = center.z - c.z;
  const lx = wx * cosY - wz * sinY;
  const lz = wx * sinY + wz * cosY;
  _u.set(lx / r.x, wy / r.y, lz / r.z);
  const L = _u.length();
  if (L < 1e-6) return false;
  // Surface point in local frame, then rotate back to world.
  const sx = (_u.x / L) * r.x, sy = (_u.y / L) * r.y, sz = (_u.z / L) * r.z;
  _surf.set(c.x + sx * cosY + sz * sinY, c.y + sy, c.z - sx * sinY + sz * cosY);
  // Gradient normal in local frame -> world.
  _delta.set(lx / (r.x * r.x), wy / (r.y * r.y), lz / (r.z * r.z));
  if (_delta.lengthSq() < 1e-8) _delta.set(0, 1, 0);
  _delta.normalize();
  const gx = _delta.x, gz = _delta.z;
  _delta.x = gx * cosY + gz * sinY;
  _delta.z = -gx * sinY + gz * cosY;
  _delta.normalize();
  if (L >= 1) {
    const d = _centerDistTo(_surf);
    if (d >= PLAYER_RADIUS) return false;
    position.addScaledVector(_delta, PLAYER_RADIUS - d);
  } else {
    // Centre inside the ellipsoid: push out along the gradient by the
    // remaining depth plus the player radius (approx via mean radius).
    const avgR = (r.x + r.y + r.z) / 3;
    position.addScaledVector(_delta, PLAYER_RADIUS + (1 - L) * avgR);
  }
  return true;
}

function _centerDistTo(p) {
  const dx = _center.x - p.x, dy = _center.y - p.y, dz = _center.z - p.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** Top surface Y of the highest collider at (x,z) (shape-aware), or null. */
export function groundHeightAt(x, z, colliders) {
  let best = null;
  for (const box of colliders) {
    const y = surfaceHeightAt(box, x, z);
    if (y !== null && (best === null || y > best)) best = y;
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
