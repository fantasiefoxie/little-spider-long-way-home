import * as THREE from 'three';

/**
 * Rope/swing constraint math.
 *
 * The web is modelled as an inextensible rope of fixed length from the anchor
 * to the spider. Each substep the spider is integrated under gravity and any
 * player forces, then projected back onto the sphere of radius `ropeLength`
 * around the anchor. Only the outward radial velocity component is removed,
 * so tangential momentum (the swinging motion) is preserved — this is what
 * makes pendulum physics feel right and keeps the constraint jitter-free.
 */

const _toPlayer = new THREE.Vector3();
const _radialVel = new THREE.Vector3();
// Usual aim-assist rule: ignore anchors that aren't clearly overhead.
const MIN_ANCHOR_CLIMB = 1.0;

/**
 * Constrain `position` to be no farther than `ropeLength` from `anchor`.
 * Mutates position and velocity. Returns tension 0..1 (how hard the rope pulls).
 */
export function applyRopeConstraint(position, velocity, anchor, ropeLength) {
  _toPlayer.copy(position).sub(anchor);
  const dist = _toPlayer.length();
  if (dist <= ropeLength || dist < 1e-5) return dist / ropeLength;
  _toPlayer.multiplyScalar(1 / dist); // unit vector anchor -> player
  position.copy(anchor).addScaledVector(_toPlayer, ropeLength);
  // Remove outward radial velocity; keep tangential velocity intact.
  const radialSpeed = velocity.dot(_toPlayer);
  if (radialSpeed > 0) {
    velocity.addScaledVector(_toPlayer, -radialSpeed);
  }
  // Tension estimate: centripetal acceleration demanded by the swing,
  // normalised against gravity — used for animation/audio feedback.
  _radialVel.copy(velocity);
  const tangentialSpeedSq = Math.max(0, velocity.lengthSq() - radialSpeed * radialSpeed);
  return THREE.MathUtils.clamp(tangentialSpeedSq / (ropeLength * 18), 0, 1);
}

/**
 * Pick the best anchor for a web shot.
 *
 * Anchors above the spider and roughly in the aim direction are preferred.
 * The cone is generous and elevation is rewarded, because the camera usually
 * looks slightly downward while good anchors sit overhead — auto-aim assist
 * keeps swinging feeling responsive instead of pixel-hunting.
 *
 * @returns {{anchor: THREE.Vector3, index: number, score: number} | null}
 */
export function findBestAnchor(origin, aimDir, anchors, maxRange = 52, isBlocked = null) {
  // Raycast along the aim direction: each anchor is tested as a target
  // point around the ray (perpendicular distance + along-ray distance),
  // which yields its angular deviation from the shot line.
  _aimRay.set(origin, aimDir);
  const candidates = [];
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    _toAnchor.copy(a).sub(origin);
    const dist = _toAnchor.length();
    if (dist < 1.5 || dist > maxRange) continue;
    // Anchors must be meaningfully above the spider for a good swing: a
    // nearly level anchor gives no pendulum room and attaches-then-detaches
    // when the spider is standing on the ground.
    if (a.y < origin.y + MIN_ANCHOR_CLIMB) continue;
    _aimRay.closestPointToPoint(a, _closestOnRay);
    const along = _closestOnRay.distanceTo(origin); // 0 when the anchor is behind
    const perp = _aimRay.distanceToPoint(a);
    const angleDeg = Math.atan2(perp, along) * (180 / Math.PI);
    if (angleDeg > 75) continue;
    const elevation = Math.asin(THREE.MathUtils.clamp(_toAnchor.y / dist, -1, 1));
    // Lower score is better: aim deviation dominates, distance mildly,
    // and higher anchors get a bonus (more swing room below them).
    const score = angleDeg * 2 + dist * 0.35 - elevation * 24;
    candidates.push({ anchor: a, index: i, score });
  }
  candidates.sort((x, y) => x.score - y.score);
  // Obstruction awareness: skip anchors whose line from the spider is
  // blocked by solid geometry (trunks, platforms, house) — the web may
  // not pass through substantial objects to reach a hidden anchor.
  for (const c of candidates) {
    if (!isBlocked || !isBlocked(origin, c.anchor)) return c;
  }
  return null;
}

const _aimRay = new THREE.Ray();
const _closestOnRay = new THREE.Vector3();
const _toAnchor = new THREE.Vector3();

/**
 * Tangential component of a world-space force relative to the rope:
 * the part of the force that actually pumps the swing (rather than
 * stretching the rope, which the constraint would discard anyway).
 */
export function tangentialForce(force, position, anchor, out) {
  _toPlayer.copy(position).sub(anchor).normalize();
  out.copy(force).addScaledVector(_toPlayer, -force.dot(_toPlayer));
  return out;
}
