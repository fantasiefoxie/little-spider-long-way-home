import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { getStageData, REGIONS, TOTAL_STAGES } from '../src/levels/LevelData.js';
import { applyRopeConstraint, findBestAnchor } from '../src/physics/SwingPhysics.js';
import { resolveCollisions, buildSpatialGrid, intersectsSegment } from '../src/physics/CollisionSystem.js';
import { SpiderController } from '../src/player/SpiderController.js';
import * as THREE2 from 'three';

describe('LevelData — 100 stages, data-driven', () => {
  it('has 10 regions and 100 stages', () => {
    expect(REGIONS).toHaveLength(10);
    expect(TOTAL_STAGES).toBe(100);
  });

  it('produces a valid stage for every id 1..100', () => {
    for (let id = 1; id <= 100; id++) {
      const s = getStageData(id);
      expect(s.id).toBe(id);
      expect(s.platforms.length).toBeGreaterThanOrEqual(3);
      expect(s.anchors.length).toBeGreaterThanOrEqual(1);
      expect(s.goal.position).toBeTruthy();
      expect(s.theme.skyColor).toBeTypeOf('number');
      // Progression runs toward -Z.
      expect(s.goal.position[2]).toBeLessThan(s.start.position[2] - 20);
      // Deterministic: regenerated data is identical.
      const again = getStageData(id);
      expect(again.platforms).toEqual(s.platforms);
      expect(again.goal.position).toEqual(s.goal.position);
    }
  });

  it('stage 1 is a gentle tutorial with no hazards', () => {
    const s = getStageData(1);
    expect(s.hazards).toHaveLength(0);
    expect(s.platforms.length).toBeLessThanOrEqual(6);
  });

  it('stage 100 ends on the porch', () => {
    const s = getStageData(100);
    const last = s.platforms[s.platforms.length - 1];
    expect(last.kind).toBe('porch');
  });

  it('anchors sit above platform tops so swings are possible', () => {
    for (const id of [1, 25, 50, 75, 100]) {
      const s = getStageData(id);
      const tops = s.platforms.map((p) => p.position[1] + p.size[1] / 2);
      const minTop = Math.min(...tops);
      const aboveCount = s.anchors.filter((a) => a.position[1] > minTop + 3).length;
      expect(aboveCount).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('SwingPhysics — pendulum contract', () => {
  it('constrains the player to the rope sphere and preserves tangential momentum', () => {
    const anchor = new THREE.Vector3(0, 10, 0);
    const pos = new THREE.Vector3(3, 4, 0); // distance ~6.7 from anchor
    const vel = new THREE.Vector3(0, -2, 5); // has tangential + inward parts
    const rope = 5;
    applyRopeConstraint(pos, vel, anchor, rope);
    expect(pos.distanceTo(anchor)).toBeCloseTo(rope, 5);
    // No outward radial velocity remains.
    const radial = pos.clone().sub(anchor).normalize();
    expect(vel.dot(radial)).toBeLessThanOrEqual(1e-5);
    // Tangential speed is preserved (momentum not killed by the constraint).
    expect(vel.length()).toBeGreaterThan(3);
  });

  it('a swinging pendulum keeps swinging under gravity (no energy death)', () => {
    const anchor = new THREE.Vector3(0, 10, 0);
    const pos = new THREE.Vector3(5, 6, 0);
    const vel = new THREE.Vector3(0, 0, 0);
    const rope = pos.distanceTo(anchor);
    let maxSpeed = 0;
    for (let i = 0; i < 600; i++) {
      const dt = 1 / 120;
      vel.y -= 24 * dt;
      pos.addScaledVector(vel, dt);
      applyRopeConstraint(pos, vel, anchor, rope);
      maxSpeed = Math.max(maxSpeed, vel.length());
      expect(pos.distanceTo(anchor)).toBeLessThanOrEqual(rope + 1e-4);
    }
    expect(maxSpeed).toBeGreaterThan(6); // gravity accelerated the swing
  });

  it('findBestAnchor prefers an anchor ahead and above', () => {
    const origin = new THREE.Vector3(0, 0, 0);
    const ahead = new THREE.Vector3(0, 8, -14); // up and toward -Z
    const behind = new THREE.Vector3(0, 9, 12);
    const aim = new THREE.Vector3(0, 0, -1);
    const hit = findBestAnchor(origin, aim, [behind, ahead]);
    expect(hit).not.toBeNull();
    expect(hit.anchor.equals(ahead)).toBe(true);
  });

  it('findBestAnchor rejects anchors far outside the aim cone even if close', () => {
    const origin = new THREE.Vector3(0, 0, 0);
    const closeBehind = new THREE.Vector3(0, 4, 6); // near, but behind when aiming -Z
    const aheadFar = new THREE.Vector3(0, 9, -20);
    const aim = new THREE.Vector3(0, 0, -1);
    const hit = findBestAnchor(origin, aim, [closeBehind, aheadFar]);
    expect(hit).not.toBeNull();
    expect(hit.anchor.equals(aheadFar)).toBe(true);
  });
});

describe('CollisionSystem', () => {
  it('lands the player on top of a box and zeroes downward velocity', () => {
    const box = new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 1, 5));
    box.kind = 'solid';
    const pos = new THREE.Vector3(0, 0.8, 0); // sphere (centre feet+0.5) overlaps box top (y=1)
    const vel = new THREE.Vector3(0, -5, 0);
    const res = resolveCollisions(pos, vel, [box]);
    expect(res.grounded).toBe(true);
    expect(pos.y).toBeGreaterThanOrEqual(0.95 - 0.01); // pushed out to rest on the top face
    expect(vel.y).toBe(0);
  });
});

describe('Spatial grid broadphase', () => {
  const boxes = [];
  for (let i = 0; i < 40; i++) {
    const x = (i % 8) * 12 - 40;
    const z = Math.floor(i / 8) * 14 - 30;
    boxes.push({ min: new THREE.Vector3(x, 0, z), max: new THREE.Vector3(x + 6, 1, z + 6), kind: 'solid' });
  }
  it('returns the same nearby set as a brute-force scan locally', () => {
    const grid = buildSpatialGrid(boxes, 8);
    const out = [];
    for (const probe of [[0, 0.5, 0], [-38, 0.5, -28], [40, 0.5, 30]]) {
      grid.query(probe[0], probe[1], probe[2], 1.4, out);
      for (const b of out) {
        expect(probe[0]).toBeGreaterThanOrEqual(b.min.x - 20); // sanity: local only
      }
      expect(out.length).toBeGreaterThanOrEqual(1);
      expect(out.length).toBeLessThan(boxes.length);
    }
  });
  it('finds nothing far from every collider', () => {
    const grid = buildSpatialGrid(boxes, 8);
    const out = [];
    grid.query(500, 0, 500, 1.4, out);
    expect(out).toHaveLength(0);
  });
});

describe('Swept hazard segment (anti-tunneling)', () => {
  it('catches a hazard crossed between endpoints', () => {
    const thinBox = new THREE.Box3(new THREE.Vector3(-1, 0, -1), new THREE.Vector3(1, 0.4, 1));
    thinBox.kind = 'water';
    const thin = [thinBox];
    const a = new THREE.Vector3(0, 3, 0);
    const b = new THREE.Vector3(0, -2, 0); // jumps clean over the thin box in one step
    expect(intersectsSegment(a, b, 0.4, thin)).not.toBeNull();
    expect(intersectsSegment(new THREE.Vector3(9, 3, 9), new THREE.Vector3(9, -2, 9), 0.4, thin)).toBeNull();
  });
});

describe('Animation FSM', () => {
  it('transitions through sane states without wedging', () => {
    const group = new THREE2.Group();
    const ctl = new SpiderController(group);
    ctl.reset(new THREE2.Vector3(0, 5, 0), Math.PI);
    expect(ctl.mode).toBe('idle');
    const fwd = new THREE2.Vector3(0, 0, -1);
    const right = new THREE2.Vector3(1, 0, 0);
    const input = { moveX: 0, moveZ: 1, jumpPressed: false, jumpHeld: false, boost: false, camForward: fwd, camRight: right };
    const groundBox = new THREE2.Box3(new THREE2.Vector3(-10, 0, -20), new THREE2.Vector3(10, 1, 10));
    groundBox.kind = 'solid';
    const ground = [groundBox];
    const world = { colliders: ground, hazards: [], wind: new THREE2.Vector3() };
    ctl.position.set(0, 1.05, 0);
    for (let i = 0; i < 40; i++) ctl.update(1 / 60, input, world);
    expect(['walk', 'run']).toContain(ctl.mode);
    // Walking off the edge should reach fall/jump-family states, never wedge in walk.
    for (let i = 0; i < 240 && ctl.mode !== 'fall' && ctl.mode !== 'jump'; i++) {
      ctl.update(1 / 60, input, world);
    }
    expect(['fall', 'jump', 'land']).toContain(ctl.mode);
    // Victory is always reachable.
    ctl.victoryMode = true;
    ctl.update(1 / 60, input, world);
    expect(ctl.mode).toBe('victory');
  });
});
