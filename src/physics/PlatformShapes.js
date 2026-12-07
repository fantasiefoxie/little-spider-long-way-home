import * as THREE from 'three';

/**
 * Shape-aware platform collision shapes, derived from the exact mesh
 * dimensions WorldBuilder uses for each platform kind. This is the single
 * source of truth shared by the world builder (collision emission),
 * the collision system (resolution), foot planting, spawn snapping,
 * and the level validator in tests.
 *
 * Shape types:
 *  - { type:'cylinder', a:V3, b:V3, ra, rb }  finite axis segment, radius
 *    interpolated ra (@a, fat end) -> rb (@b, thin end). Logs.
 *  - { type:'ellipsoid', center:V3, radii:V3 } rocks, stones, leaves,
 *    mushroom caps, bounce pads (all are squashed spheres visually).
 *  - (no shape) least = axis-aligned box from min/max. Planks, porches,
 *    mushroom stems.
 *
 * Every collider also carries a bounding {min,max} AABB for broadphase.
 */

function boxCollider(cx, cy, cz, hx, hy, hz, kind = 'solid', extra = null) {
  return {
    min: new THREE.Vector3(cx - hx, cy - hy, cz - hz),
    max: new THREE.Vector3(cx + hx, cy + hy, cz + hz),
    kind,
    ...(extra || {}),
  };
}

export function makeEllipsoidCollider(center, radii, kind = 'solid', strength = undefined, yaw = 0) {
  const shape = {
    type: 'ellipsoid', center: center.clone(), radii: radii.clone(),
    yaw, cosY: Math.cos(yaw), sinY: Math.sin(yaw),
  };
  // Conservative world-space AABB for the yawed ellipsoid (QP04 Phase 0):
  // extents of the rotated ellipse along world X/Z. Unrotated radii would
  // let broadphase (grid + resolve reject) miss the long-axis extremities.
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const extentX = Math.sqrt((radii.x * cos) ** 2 + (radii.z * sin) ** 2);
  const extentZ = Math.sqrt((radii.x * sin) ** 2 + (radii.z * cos) ** 2);
  const c = {
    min: new THREE.Vector3(center.x - extentX, center.y - radii.y, center.z - extentZ),
    max: new THREE.Vector3(center.x + extentX, center.y + radii.y, center.z + extentZ),
    kind,
    shape,
  };
  if (strength !== undefined) c.strength = strength;
  return c;
}

/**
 * Colliders for one data platform `{position:[x,y,z], size:[sx,sy,sz], kind, rotY}`.
 * Dimensions mirror WorldBuilder._buildPlatform per kind.
 */
export function platformColliders(p) {
  const [sx, sy, sz] = p.size;
  const [px, py, pz] = p.position;
  const rotY = p.rotY || 0;

  switch (p.kind) {
    case 'log': {
      const alongX = sx >= sz;
      const len = Math.max(sx, sz) * 0.99;
      const rad = Math.min(sx, sz) * 0.5;
      const yaw = rotY + (alongX ? 0 : Math.PI / 2);
      const axis = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
      const a = new THREE.Vector3(px, py, pz).addScaledVector(axis, len / 2); // fat end (+axis)
      const b = new THREE.Vector3(px, py, pz).addScaledVector(axis, -len / 2); // thin end
      const ra = rad * 1.04;
      const rb = rad * 0.62;
      const shape = { type: 'cylinder', a, b, ra, rb };
      const rMax = Math.max(ra, rb);
      return [{
        min: new THREE.Vector3(Math.min(a.x, b.x) - rMax, py - rMax, Math.min(a.z, b.z) - rMax),
        max: new THREE.Vector3(Math.max(a.x, b.x) + rMax, py + rMax, Math.max(a.z, b.z) + rMax),
        kind: 'solid',
        shape,
      }];
    }
    case 'mushroom': {
      const stemH = sy * 0.62;
      const stemR = Math.min(sx, sz) * 0.21 * 1.15;
      const stem = boxCollider(px, py - sy / 2 + stemH / 2, pz, stemR, stemH / 2, stemR);
      const capBaseY = py - sy / 2 + stemH - 0.02;
      const cap = makeEllipsoidCollider(
        new THREE.Vector3(px, capBaseY, pz),
        new THREE.Vector3(sx / 2, sy * 0.38, sz / 2),
        'solid', undefined, rotY,
      );
      return [stem, cap];
    }
    case 'rock':
    case 'stone':
    case 'leaf':
    default: {
      // Yaw-aware: collision ellipsoid rotates with the platform group (rotY),
      // matching the mesh once its random local spin is removed (QP03 Phase 0).
      return [makeEllipsoidCollider(
        new THREE.Vector3(px, py, pz),
        new THREE.Vector3(sx / 2, sy / 2, sz / 2),
        'solid', undefined, rotY,
      )];
    }
    case 'plank':
    case 'porch': {
      // Flat stable surfaces; rotY-expanded extents as before (small rotations).
      const cos = Math.abs(Math.cos(rotY)), sin = Math.abs(Math.sin(rotY));
      const ex = (sx * cos + sz * sin) / 2 + 0.18;
      const ez = (sx * sin + sz * cos) / 2 + 0.18;
      return [boxCollider(px, py, pz, ex, sy / 2, ez)];
    }
  }
}

/**
 * Top surface Y of a collider at world (x,z), or null when outside its
 * footprint. Used for spawn/checkpoint snapping and per-foot planting.
 */
export function surfaceHeightAt(box, x, z) {
  const shape = box.shape;
  if (!shape) {
    return (x >= box.min.x && x <= box.max.x && z >= box.min.z && z <= box.max.z) ? box.max.y : null;
  }
  if (shape.type === 'ellipsoid') {
    // Rotate the sample into the ellipsoid's yawed local frame.
    const wx = x - shape.center.x;
    const wz = z - shape.center.z;
    const cosY = shape.cosY ?? 1, sinY = shape.sinY ?? 0;
    const lx = wx * cosY - wz * sinY;
    const lz = wx * sinY + wz * cosY;
    const dx = lx / shape.radii.x;
    const dz = lz / shape.radii.z;
    const q = dx * dx + dz * dz;
    if (q > 1) return null;
    return shape.center.y + shape.radii.y * Math.sqrt(1 - q);
  }
  if (shape.type === 'cylinder') {
    const abx = shape.b.x - shape.a.x;
    const abz = shape.b.z - shape.a.z;
    const len2 = abx * abx + abz * abz;
    let t = 0;
    if (len2 > 1e-8) {
      t = THREE.MathUtils.clamp(((x - shape.a.x) * abx + (z - shape.a.z) * abz) / len2, 0, 1);
    }
    const px = shape.a.x + abx * t;
    const pz = shape.a.z + abz * t;
    const lat2 = (x - px) * (x - px) + (z - pz) * (z - pz);
    const r = shape.ra + (shape.rb - shape.ra) * t;
    if (lat2 > r * r) return null;
    return shape.a.y + Math.sqrt(r * r - lat2);
  }
  return null;
}

/** Deep-enough clone of a collider shape (vectors copied) for Box3 promotion. */
export function cloneShape(shape) {
  if (!shape) return undefined;
  if (shape.type === 'ellipsoid') {
    return {
      type: 'ellipsoid', center: shape.center.clone(), radii: shape.radii.clone(),
      yaw: shape.yaw || 0, cosY: shape.cosY ?? 1, sinY: shape.sinY ?? 0,
    };
  }
  if (shape.type === 'cylinder') {
    return { type: 'cylinder', a: shape.a.clone(), b: shape.b.clone(), ra: shape.ra, rb: shape.rb };
  }
  return { ...shape };
}

/**
 * Seat bounce pads on the true platform surface. Stage data places pads
 * from the old box-top convention; on logs (cylinder top ~1u above the
 * box top) pads sank half-buried into the mesh (QP04 Phase 0.2).
 * Mutates stage.bouncePads positions in place; returns adjusted count.
 */
export function adjustBouncePadHeights(stage) {
  if (!stage.bouncePads?.length) return 0;
  const cols = (stage.platforms || []).flatMap((p) => platformColliders(p));
  let adjusted = 0;
  for (const pad of stage.bouncePads) {
    const [x, , z] = pad.position;
    let surf = null;
    for (const c of cols) {
      const y = surfaceHeightAt(c, x, z);
      if (y !== null && (surf === null || y > surf)) surf = y;
    }
    if (surf === null) continue;
    const half = (pad.size?.[1] ?? 0.6) / 2;
    pad.position[1] = surf + half - 0.12; // slight embed so the dome kisses the surface
    adjusted++;
  }
  return adjusted;
}

/** Shift a shape by a delta (moving platforms). Mutates in place. */
export function shiftShape(shape, delta) {
  if (!shape) return;
  if (shape.type === 'ellipsoid') shape.center.add(delta);
  else if (shape.type === 'cylinder') { shape.a.add(delta); shape.b.add(delta); }
}
