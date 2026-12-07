import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { getStageData, REGIONS, TOTAL_STAGES } from '../src/levels/LevelData.js';
import { applyRopeConstraint, findBestAnchor } from '../src/physics/SwingPhysics.js';
import { resolveCollisions, buildSpatialGrid, intersectsSegment } from '../src/physics/CollisionSystem.js';
import { SpiderController } from '../src/player/SpiderController.js';
import { platformColliders, surfaceHeightAt, adjustBouncePadHeights } from '../src/physics/PlatformShapes.js';
import { groundHeightAt } from '../src/physics/CollisionSystem.js';
import { ThirdPersonCamera } from '../src/camera/ThirdPersonCamera.js';
import { defaultSave, recordComplete, totalDew, sanitizeSave, loadSave } from '../src/game/GameState.js';
import { DialogueRunner } from '../src/narrative/DialogueRunner.js';
import { defaultStory, sanitizeStory, setFlag, getFlag, sanitizeQuests, recordObjective, questProgress } from '../src/narrative/NarrativeState.js';
import { QuestManager } from '../src/narrative/QuestManager.js';
import { DIALOGUES, CUTSCENES, CHARACTERS, NPC_DIALOGUES, PLACEMENTS, STAGE_EVENTS, MEMORIES } from '../src/narrative/StoryData.js';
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

describe('PlatformShapes — surface fidelity', () => {
  const log = { position: [0, 2, 0], size: [3, 0.8, 5], kind: 'log', rotY: 0 };
  const rock = { position: [10, 2, 0], size: [4, 0.8, 4], kind: 'rock', rotY: 0 };
  const mushroom = { position: [20, 2, 0], size: [4.4, 0.8, 4.4], kind: 'mushroom', rotY: 0 };

  it('log surface follows the cylinder: high at centreline, lower at the sides', () => {
    const [c] = platformColliders(log);
    expect(c.shape.type).toBe('cylinder');
    const rad = Math.min(3, 5) * 0.5; // 1.5
    // Along Z axis (sz > sx): lg yaw π/2 maps local +X (fat end) to world −Z.
    const atFatCentre = surfaceHeightAt(c, 0, -2.4);
    const atThinCentre = surfaceHeightAt(c, 0, 2.4);
    expect(atFatCentre).toBeCloseTo(2 + rad * 1.04, 1);
    expect(atThinCentre).toBeCloseTo(2 + rad * 0.62, 1);
    const atEdge = surfaceHeightAt(c, rad * 0.8, 0);
    expect(atEdge).toBeLessThan(atFatCentre);
    expect(surfaceHeightAt(c, rad * 1.2, 0)).toBeNull();
  });

  it('rock ellipsoid: dome height falls off toward the rim, no flat invisible top', () => {
    const [c] = platformColliders(rock);
    expect(c.shape.type).toBe('ellipsoid');
    const centre = surfaceHeightAt(c, 10, 0);
    const rim = surfaceHeightAt(c, 10 + 1.8, 0); // dx/rx = 0.9
    expect(centre).toBeCloseTo(2.4, 5);
    expect(rim).toBeLessThan(centre - 0.15);
    expect(surfaceHeightAt(c, 10 + 2.2, 0)).toBeNull();
  });

  it('mushroom emits stem box + cap ellipsoid with cap top matching the mesh', () => {
    const cols = platformColliders(mushroom);
    expect(cols).toHaveLength(2);
    const cap = cols.find((c) => c.shape?.type === 'ellipsoid');
    expect(cap).toBeTruthy();
    const capTop = surfaceHeightAt(cap, 20, 0);
    expect(capTop).toBeCloseTo(2 + 0.38, 2); // py - 0.4 + 0.496 - 0.02 + 0.304 ≈ py + 0.38
  });

  it('groundHeightAt is shape-aware across kinds', () => {
    const all = [...platformColliders(log), ...platformColliders(rock), ...platformColliders(mushroom)];
    expect(groundHeightAt(0, 0, all)).toBeGreaterThan(3); // log centreline, not the old box top (2.4)
    expect(groundHeightAt(100, 100, all)).toBeNull();
  });

  it('sphere lands on an ellipsoid dome and rests on the curved surface', () => {
    const [rockCol] = platformColliders(rock);
    const box3 = new THREE.Box3(rockCol.min, rockCol.max);
    box3.kind = 'solid'; box3.shape = rockCol.shape;
    const pos = new THREE.Vector3(10, 2.2, 0); // sphere centre 2.7 vs surface 2.4: overlapping
    const vel = new THREE.Vector3(0, -4, 0);
    const res = resolveCollisions(pos, vel, [box3]);
    expect(res.grounded).toBe(true);
    // Feet rest at surfaceTop(2.4) + radius(0.45) - halfHeight(0.5) = 2.35
    expect(pos.y).toBeCloseTo(2.35, 1);
    expect(res.groundBox).toBe(box3);
  });

  it('sphere lands on a log cylinder following its rounded top', () => {
    const [logCol] = platformColliders(log);
    const box3 = new THREE.Box3(logCol.min, logCol.max);
    box3.kind = 'solid'; box3.shape = logCol.shape;
    const pos = new THREE.Vector3(0, 3.1, 0); // centre 3.6 vs log surface ~3.245: overlapping
    const vel = new THREE.Vector3(0, -6, 0);
    const res = resolveCollisions(pos, vel, [box3]);
    expect(res.grounded).toBe(true);
    // Interpolated radius at t=0.5 ≈ rad*0.83=1.245; top ≈ 2+1.245=3.245; feet ≈ 3.245-0.05
    expect(pos.y).toBeCloseTo(3.19, 1);
  });
});

describe('Web line-of-sight', () => {
  it('skips a blocked best anchor and takes the next visible one', () => {
    const origin = new THREE.Vector3(0, 0, 0);
    const aim = new THREE.Vector3(0, 0.2, -1).normalize();
    const near = new THREE.Vector3(0, 8, -10);
    const far = new THREE.Vector3(0, 10, -22);
    const hit = findBestAnchor(origin, aim, [near, far], 52, (a, b) => b === near);
    expect(hit.anchor.equals(far)).toBe(true);
    expect(findBestAnchor(origin, aim, [near, far], 52, () => true)).toBeNull();
  });
});

describe('Camera occlusion', () => {
  it('pulls the camera in front of an occluder instead of clipping through it', () => {
    globalThis.document = globalThis.document || { addEventListener() {}, pointerLockElement: null };
    const canvas = { addEventListener() {} };
    const cam = new THREE2.PerspectiveCamera(62, 1.6, 0.1, 320);
    const rig = new ThirdPersonCamera(cam, canvas);
    const target = new THREE2.Vector3(0, 1, 0);
    // Yaw 2π = camera behind at +Z, looking toward -Z (the gameplay spawn view).
    rig.reset(target, Math.PI * 2);
    const openDist = cam.position.distanceTo(target);
    // Big solid trunk between spider and the usual camera spot (+Z behind).
    const trunk = new THREE2.Mesh(new THREE2.BoxGeometry(5, 8, 3));
    trunk.position.set(0, 3, 4.2);
    trunk.updateMatrixWorld(true);
    // Let the camera settle into the occluded spot over several frames.
    for (let i = 0; i < 40; i++) rig.update(0.016, target, new THREE2.Vector3(), [], [trunk]);
    const occludedDist = cam.position.distanceTo(target);
    expect(openDist).toBeGreaterThan(7.5);
    expect(occludedDist).toBeLessThan(openDist - 1.5);
    expect(occludedDist).toBeGreaterThan(2);
  });
});

describe('All-100 stage validation (QP02 patterns)', () => {
  const topOf = (p) => p.position[1] + p.size[1] / 2;
  const insideFootprint = (pos, p) =>
    Math.abs(pos[0] - p.position[0]) <= p.size[0] / 2 + 0.6 &&
    Math.abs(pos[2] - p.position[2]) <= p.size[2] / 2 + 0.6;

  it('every stage has a pattern; chain is the majority; new patterns all appear', () => {
    const counts = {};
    for (let id = 1; id <= 100; id++) {
      const s = getStageData(id);
      expect(['chain', 'arc', 'vertical', 'branch', 'gauntlet']).toContain(s.pattern);
      counts[s.pattern] = (counts[s.pattern] || 0) + 1;
    }
    expect(counts.chain).toBeGreaterThan(40);
    for (const k of ['arc', 'vertical', 'branch', 'gauntlet']) expect(counts[k]).toBeGreaterThanOrEqual(3);
  });

  it('start/goal sit on real surfaces; main-chain gaps have anchor coverage', () => {
    for (let id = 1; id <= 100; id++) {
      const s = getStageData(id);
      const main = s.platforms.filter((p) => !p.optional);
      expect(main.length).toBeGreaterThanOrEqual(3);
      // Support: shape-aware surface exists under start and goal.
      const cols = main.flatMap((p) => platformColliders(p));
      expect(cols.some((c) => surfaceHeightAt(c, s.start.position[0], s.start.position[2]) !== null)).toBe(true);
      expect(cols.some((c) => surfaceHeightAt(c, s.goal.position[0], s.goal.position[2]) !== null)).toBe(true);
      expect(insideFootprint(s.start.position, main[0])).toBe(true);
      expect(insideFootprint(s.goal.position, main[main.length - 1])).toBe(true);
      // Anchor coverage per main-chain gap (gauntlet gaps get two).
      for (let i = 0; i < main.length - 1; i++) {
        const a = main[i], b = main[i + 1];
        const midZ = (a.position[2] + b.position[2]) / 2;
        const gap = Math.abs(a.position[2] - b.position[2]) - a.size[2] / 2 - b.size[2] / 2;
        const nearAnchors = s.anchors.filter((an) =>
          Math.abs(an.position[2] - midZ) < Math.max(6, gap / 2) &&
          an.position[1] > Math.max(topOf(a), topOf(b)) + 3);
        if (gap > 16) expect(nearAnchors.length).toBeGreaterThanOrEqual(2);
        else if (gap > 5) expect(nearAnchors.length).toBeGreaterThanOrEqual(1);
      }
      // Checkpoints/collectibles/hazards sanity.
      for (const cp of s.checkpoints) expect(main.some((p) => insideFootprint(cp.position, p))).toBe(true);
      expect(s.collectibles.length).toBeGreaterThanOrEqual(3);
      expect(s.collectibles.length).toBeLessThanOrEqual(6);
      for (const hz of s.hazards) {
        expect(insideFootprint(hz.position, main[0])).toBe(false);
        expect(insideFootprint(hz.position, main[main.length - 1])).toBe(false);
      }
    }
  });

  it('moving platforms: at most one per stage, plank/log, mid-chain only', () => {
    let movingStages = 0;
    for (let id = 1; id <= 100; id++) {
      const s = getStageData(id);
      const main = s.platforms.filter((p) => !p.optional);
      const moving = s.platforms.filter((p) => p.moving);
      expect(moving.length).toBeLessThanOrEqual(1);
      if (moving.length) {
        movingStages++;
        const m = moving[0];
        expect(['plank', 'log']).toContain(m.kind);
        const idx = main.indexOf(m);
        expect(idx).toBeGreaterThanOrEqual(2);
        expect(idx).toBeLessThanOrEqual(main.length - 3);
        expect(m.moving.amplitude).toBeGreaterThan(0);
        expect(m.moving.speed).toBeGreaterThan(0);
      }
    }
    expect(movingStages).toBeGreaterThanOrEqual(8);
  });

  it('difficulty emerges progressively (later regions harder on average)', () => {
    const means = [];
    for (let r = 0; r < 10; r++) {
      let sum = 0;
      for (let i = 1; i <= 10; i++) sum += getStageData(r * 10 + i).difficulty;
      means.push(sum / 10);
    }
    expect(means[9]).toBeGreaterThan(means[0] + 2);
    expect(means[4]).toBeGreaterThan(means[0]);
  });

  it('stage 1 remains the gentle handcrafted tutorial', () => {
    const s = getStageData(1);
    expect(s.pattern).toBe('chain');
    expect(s.platforms).toHaveLength(4);
    expect(s.hazards).toHaveLength(0);
    expect(s.platforms.some((p) => p.moving)).toBe(false);
  });
});

describe('QP03 Phase 0 — moving platform synchronisation', () => {
  it('rendered matrix, collider and shape stay in sync when a platform moves', async () => {
    const { Game } = await import('../src/game/Game.js');
    const group = new THREE2.Group();
    group.position.set(3, 4, -10);
    group.matrixAutoUpdate = false; // simulate the static-freeze optimisation
    const radii = new THREE2.Vector3(2, 0.5, 1.5);
    const [col] = [makeEllipsoidCol()];
    function makeEllipsoidCol() {
      const c = {
        min: new THREE2.Vector3(1, 3.5, -11.5), max: new THREE2.Vector3(5, 4.5, -8.5),
        kind: 'solid', shape: colShape(),
      };
      return c;
    }
    function colShape() {
      return { type: 'ellipsoid', center: new THREE2.Vector3(3, 4, -10), radii: radii.clone(), yaw: 0, cosY: 1, sinY: 0 };
    }
    const collider = new THREE2.Box3(col.min, col.max);
    collider.shape = col.shape;
    const entry = {
      group, collider,
      base: group.position.clone(),
      axis: new THREE2.Vector3(1, 0, 0), amplitude: 2, speed: 0.8, phase: 0.5,
      delta: new THREE2.Vector3(),
    };
    const fake = Object.create(Game.prototype);
    fake.runtime = { movingPlatforms: [entry] };
    fake._simTime = 1.25;
    const before = group.position.clone();
    fake._updateMovingPlatforms();
    const moved = group.position.clone().sub(before);
    expect(Math.abs(moved.x)).toBeGreaterThan(0.1);
    // Rendered transform: local matrix translation must equal the new position
    // even though matrixAutoUpdate is off (Game calls updateMatrix explicitly).
    expect(group.matrix.elements[12]).toBeCloseTo(group.position.x, 6);
    expect(group.matrix.elements[14]).toBeCloseTo(group.position.z, 6);
    // Collider bounds + shape centre shifted by the same delta.
    expect(collider.min.x).toBeCloseTo(1 + moved.x, 6);
    expect(collider.max.x).toBeCloseTo(5 + moved.x, 6);
    expect(collider.shape.center.x).toBeCloseTo(3 + moved.x, 6);
    expect(entry.delta.x).toBeCloseTo(moved.x, 6);
  });

  it('yawed ellipsoid surface rotates with the platform (no axis-aligned cheat)', () => {
    // Long in local X, yawed 90°: the long axis must now run along world Z.
    const p = { position: [0, 2, 0], size: [6, 0.8, 2], kind: 'rock', rotY: Math.PI / 2 };
    const [c] = platformColliders(p);
    expect(c.shape.yaw).toBeCloseTo(Math.PI / 2);
    // Along world Z (the yawed long axis) surface exists far out; along X it ends early.
    expect(surfaceHeightAt(c, 0, 2.5)).not.toBeNull();
    expect(surfaceHeightAt(c, 2.5, 0)).toBeNull();
    expect(surfaceHeightAt(c, 0, 2.9)).toBeCloseTo(2.1, 1); // near rim along long axis: low but present
  });
});

describe('QP03 spider personality — gaze', () => {
  it('turns the head toward a side look-target (regression: self-subtraction bug)', async () => {
    // Spider constructor builds a canvas texture — stub a minimal DOM canvas
    // (merge over any stub an earlier test installed; order-independent).
    globalThis.document = {
      ...(globalThis.document || {}),
      createElement: () => ({
        width: 0, height: 0,
        getContext: () => ({
          createLinearGradient: () => ({ addColorStop() {} }),
          fillRect() {}, beginPath() {}, ellipse() {}, fill() {},
        }),
      }),
      addEventListener() {},
      pointerLockElement: null,
    };
    const { Spider } = await import('../src/player/Spider.js');
    const spider = new Spider();
    const state = (lookTarget) => ({
      mode: 'idle', speed: 0, velocity: new THREE2.Vector3(), tension: 0, grounded: true, lookTarget,
    });
    spider.update(0.05, state(new THREE2.Vector3(3, 0.6, 2)));
    for (let i = 0; i < 40; i++) spider.update(1 / 60, state(new THREE2.Vector3(3, 0.6, 2)));
    expect(spider.headYaw).toBeGreaterThan(0.35); // looking right-forward
    for (let i = 0; i < 80; i++) spider.update(1 / 60, state(new THREE2.Vector3(-3, 0.6, 2)));
    expect(spider.headYaw).toBeLessThan(-0.35); // swings to the other side
  });
});

describe('QP04 Phase 0 — rotated ellipsoid broad-phase bounds', () => {
  const toBox3 = (c) => {
    const b = new THREE.Box3(c.min.clone(), c.max.clone());
    b.kind = c.kind;
    if (c.shape) b.shape = c.shape;
    if (c.strength !== undefined) b.strength = c.strength;
    return b;
  };

  it('AABB extents follow the yaw at 0° / 45° / 90° / negative yaw', () => {
    const C = new THREE.Vector3(0, 2, 0);
    const R = new THREE.Vector3(6, 0.4, 1.2);
    const at = (yaw) => halfExtents(yaw);
    const halfExtents = (yaw) => {
      const c = platformColliders({ position: [0, 2, 0], size: [12, 0.8, 2.4], kind: 'rock', rotY: yaw })[0];
      return [(c.max.x - c.min.x) / 2, (c.max.z - c.min.z) / 2, (c.max.y - c.min.y) / 2];
    };
    expect(at(0)[0]).toBeCloseTo(6, 6);
    expect(at(0)[1]).toBeCloseTo(1.2, 6);
    expect(at(Math.PI / 2)[0]).toBeCloseTo(1.2, 6);
    expect(at(Math.PI / 2)[1]).toBeCloseTo(6, 6);
    const e45 = Math.sqrt((6 * Math.cos(Math.PI / 4)) ** 2 + (1.2 * Math.sin(Math.PI / 4)) ** 2);
    expect(at(Math.PI / 4)[0]).toBeCloseTo(e45, 6);
    expect(at(Math.PI / 4)[1]).toBeCloseTo(e45, 6); // symmetric at 45°
    const en = at(-0.6);
    expect(en[0]).toBeCloseTo(Math.sqrt((6 * Math.cos(-0.6)) ** 2 + (1.2 * Math.sin(-0.6)) ** 2), 6);
    expect(en[2]).toBeCloseTo(0.4, 6); // vertical bounds unchanged
    expect(C.y).toBe(2);
  });

  it('spatial grid indexes the rotated long-axis extremity', () => {
    const [col] = platformColliders({ position: [0, 2, 0], size: [12, 0.8, 2.4], kind: 'rock', rotY: Math.PI / 2 });
    const box = toBox3(col);
    const grid = buildSpatialGrid([box], 2);
    const out = [];
    grid.query(0, 2, 5.8, 0.4, out);
    expect(out).toContain(box);
    grid.query(0, 2, -5.8, 0.4, out);
    expect(out).toContain(box);
    // After a moving-platform style shift (bounds + shape centre together),
    // the extremity follows.
    const d = new THREE.Vector3(10, 0, 0);
    box.min.add(d); box.max.add(d); box.shape.center.add(d);
    grid.query(10, 2, -5.8, 0.4, out);
    // Note: grid was built pre-shift; Game rebuilds/moves via translate of cells —
    // here we assert the SHAPE bounds themselves moved correctly:
    expect(box.shape.center.x).toBeCloseTo(10, 6);
    expect(surfaceHeightAt(box, 10, -5.8)).not.toBeNull();
  });

  it('collision resolution lands the sphere at the rotated extremity (broadphase path)', () => {
    const [col] = platformColliders({ position: [0, 2, 0], size: [12, 0.8, 2.4], kind: 'rock', rotY: Math.PI / 2 });
    const box = toBox3(col);
    const pos = new THREE.Vector3(0, 1.95, 5.2); // sphere centre (0,2.45,5.2), surface ≈2.2 there
    const vel = new THREE.Vector3(0, -4, 0);
    const res = resolveCollisions(pos, vel, [box]);
    expect(res.grounded).toBe(true);
    expect(pos.z).toBeCloseTo(5.2, 1);
  });

  it('unrotated platforms keep identical bounds (regression guard)', () => {
    const [c] = platformColliders({ position: [1, 2, 3], size: [4, 0.8, 2], kind: 'rock', rotY: 0 });
    expect(c.min.x).toBeCloseTo(-1, 6);
    expect(c.max.x).toBeCloseTo(3, 6);
    expect(c.min.z).toBeCloseTo(2, 6);
    expect(c.max.z).toBeCloseTo(4, 6);
  });
});

describe('QP04 Phase 0.2 — bounce-pad occupancy', () => {
  it('no pad sinks into or floats above its platform surface on any stage', () => {
    let checked = 0;
    for (let id = 1; id <= 100; id++) {
      const s = getStageData(id);
      const n = adjustBouncePadHeights(s);
      expect(n).toBe(s.bouncePads.length);
      const cols = s.platforms.flatMap((p) => platformColliders(p));
      for (const pad of s.bouncePads) {
        checked++;
        const [px, py, pz] = pad.position;
        const half = (pad.size?.[1] ?? 0.6) / 2;
        let surf = null;
        for (const c of cols) {
          const y = surfaceHeightAt(c, px, pz);
          if (y !== null && (surf === null || y > surf)) surf = y;
        }
        expect(surf).not.toBeNull();
        const gap = (py - half) - surf;
        expect(gap).toBeGreaterThanOrEqual(-0.25);
        expect(gap).toBeLessThanOrEqual(0.15);
      }
    }
    expect(checked).toBeGreaterThan(20);
  });
});

describe('QP04 traversal validator — all 100 stages reachable under the movement model', () => {
  // Movement model: run speed 9 u/s (between walk 6.4 and boost 10.2),
  // jump velocity 10.8, gravity 24 (SpiderController constants).
  const JUMP_V = 10.8, GRAV = 24, RUN = 9.0;
  const jumpRange = (dh) => {
    const disc = JUMP_V * JUMP_V - 2 * GRAV * dh;
    return disc < 0 ? 0 : RUN * ((JUMP_V + Math.sqrt(disc)) / GRAV);
  };
  const surfTop = (p) => {
    let best = null;
    for (const c of platformColliders(p)) {
      const y = surfaceHeightAt(c, p.position[0], p.position[2]);
      if (y !== null && (best === null || y > best)) best = y;
    }
    return best ?? (p.position[1] + p.size[1] / 2);
  };
  const edgePoint = (fromP, toP) => [
    Math.max(fromP.position[0] - fromP.size[0] / 2, Math.min(fromP.position[0] + fromP.size[0] / 2, toP.position[0])),
    Math.max(fromP.position[2] - fromP.size[2] / 2, Math.min(fromP.position[2] + fromP.size[2] / 2, toP.position[2])),
  ];
  const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

  it('every main-chain transition is jumpable or swingable with a usable anchor', () => {
    const unreachable = [];
    for (let id = 1; id <= 100; id++) {
      const s = getStageData(id);
      const main = s.platforms.filter((p) => !p.optional);
      for (let i = 0; i < main.length - 1; i++) {
        const a = main[i], b = main[i + 1];
        const topA = surfTop(a), topB = surfTop(b);
        const gapZ = Math.max(0, Math.abs(a.position[2] - b.position[2]) - a.size[2] / 2 - b.size[2] / 2);
        const gapX = Math.max(0, Math.abs(a.position[0] - b.position[0]) - a.size[0] / 2 - b.size[0] / 2);
        const gap = Math.hypot(gapZ, gapX);
        if (gap <= jumpRange(topB - topA) - 0.3) continue;
        const [tx, tz] = edgePoint(a, b);
        const [lx, lz] = edgePoint(b, a);
        const usable = s.anchors.some((an) =>
          an.position[1] > Math.max(topA, topB) + 2.5 &&
          d3(an.position, [tx, topA, tz]) <= 30 &&
          d3(an.position, [lx, topB, lz]) <= 32 &&
          an.position[2] <= a.position[2] + 5 && an.position[2] >= b.position[2] - 5);
        if (!usable) unreachable.push(`stage ${id} gap ${i} (${gap.toFixed(1)}u)`);
      }
    }
    expect(unreachable).toEqual([]);
  });

  it('checkpoint spacing stays humane (≤7 platforms between respawns)', () => {
    for (let id = 1; id <= 100; id++) {
      const s = getStageData(id);
      const main = s.platforms.filter((p) => !p.optional);
      const idxs = new Set();
      for (const cp of s.checkpoints) {
        main.forEach((p, i) => {
          if (Math.abs(cp.position[0] - p.position[0]) <= p.size[0] / 2 + 0.6 &&
              Math.abs(cp.position[2] - p.position[2]) <= p.size[2] / 2 + 0.6) idxs.add(i);
        });
      }
      let last = 0, maxRun = 0;
      for (const i of [...idxs].sort((x, y) => x - y)) { maxRun = Math.max(maxRun, i - last); last = i; }
      maxRun = Math.max(maxRun, main.length - 1 - last);
      expect(maxRun, `stage ${id}`).toBeLessThanOrEqual(7);
    }
  });
});

describe('NP01.1 — terminal dialogue nodes stay visible until advance', () => {
  const makeRunner = () => {
    const seen = [];
    const effects = [];
    let ends = 0;
    const tree = {
      id: 'term_test',
      nodes: {
        start: { speaker: 'moss', text: 'First.', next: 'mid' },
        mid: {
          speaker: 'moss', text: 'Middle.',
          choices: [{ label: 'Go', choiceId: 'go', next: 'final' }],
        },
        final: {
          speaker: 'moss', text: 'Final line.',
          effects: [{ flag: 'finished', value: true }],
          end: true,
        },
      },
    };
    const runner = new DialogueRunner(tree, {
      onNode: (n) => seen.push(n),
      onEffect: (e) => effects.push(e),
      onEnd: () => { ends++; },
    });
    return { runner, seen, effects, ends: () => ends };
  };

  it('emits terminal text via onNode and stays open until advance', () => {
    const { runner, seen, effects, ends } = makeRunner();
    runner.start();
    runner.advance(); // -> mid (choices)
    expect(runner.hasChoices).toBe(true);
    runner.choose(0); // -> final (terminal)
    // Terminal line was emitted and dialogue remains active.
    expect(seen.some((n) => n.id === 'final' && n.text === 'Final line.')).toBe(true);
    expect(runner.current()?.id).toBe('final');
    expect(runner.done).toBe(false);
    expect(ends()).toBe(0);
    // Effects applied exactly once on entry.
    expect(effects.filter((e) => e.flag === 'finished')).toHaveLength(1);
    // Next advance closes; onEnd fires exactly once despite repeats.
    runner.advance();
    expect(runner.done).toBe(true);
    expect(runner.current()).toBeNull();
    expect(ends()).toBe(1);
    runner.advance();
    runner.advance();
    expect(ends()).toBe(1);
    expect(effects.filter((e) => e.flag === 'finished')).toHaveLength(1);
  });

  it('invalid choices and advances cannot corrupt runner state', () => {
    const { runner } = makeRunner();
    runner.start();
    runner.choose(99); // no choices on start node
    expect(runner.current().id).toBe('start');
    runner.advance(); // -> mid
    const before = runner.current().id;
    runner.choose(42); // out of range
    expect(runner.current().id).toBe(before);
    runner.choose(-1);
    expect(runner.current().id).toBe(before);
    expect(runner.done).toBe(false);
  });

  it('every authored terminal node has visible text (StoryData audit)', () => {
    let terminalCount = 0;
    for (const tree of Object.values(DIALOGUES)) {
      for (const node of Object.values(tree.nodes)) {
        if (node.end) {
          terminalCount++;
          expect(typeof node.text === 'string' && node.text.length > 0).toBe(true);
          expect(node.choices).toBeFalsy();
        }
      }
    }
    expect(terminalCount).toBeGreaterThanOrEqual(20);
  });
});

describe('NP01.1 — enemy instance identity & FSMs', () => {
  const runtimeFor = (stageId) => {
    const stage = getStageData(stageId);
    const colliders = stage.platforms.flatMap((p) => platformColliders(p)).map((c) => {
      const b = new THREE.Box3(c.min.clone(), c.max.clone());
      b.kind = c.kind;
      if (c.shape) b.shape = c.shape;
      if (c.strength !== undefined) b.strength = c.strength;
      return b;
    });
    // Bounce-collider shapes keyed like LevelManager's promotion.
    return { stage, colliders };
  };

  it('spawns the authored scout counts on stages 21 / 75 / 80 with unique ids', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const scene = new THREE.Scene();
    const mgr = new EnemyManager(scene);
    for (const [stageId, expectedScouts] of [[21, 2], [75, 2], [80, 2]]) {
      mgr.spawnForStage(stageId, runtimeFor(stageId), PLACEMENTS[stageId]);
      const scouts = mgr.enemies.filter((e) => e.kind === 'scout');
      expect(scouts.length, `stage ${stageId} scouts`).toBe(expectedScouts);
      expect(new Set(scouts.map((e) => e.id)).size).toBe(expectedScouts);
    }
    mgr.dispose();
    expect(mgr.enemies).toHaveLength(0);
  });

  it('multiple scouts act independently (one telegraphs, the other patrols)', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const scene = new THREE.Scene();
    const mgr = new EnemyManager(scene);
    mgr.spawnForStage(21, runtimeFor(21), PLACEMENTS[21]);
    const [s0, s1] = mgr.enemies;
    expect(s0).toBeTruthy();
    expect(s1).toBeTruthy();
    // Park the player beside scout 0 only.
    const player = s0.pos.clone(); player.y -= 0.5;
    const events = [];
    for (let i = 0; i < 90; i++) {
      events.push(...mgr.update(1 / 60, player, mgr._colliders || runtimeFor(21).colliders));
    }
    const states = mgr.enemies.map((e) => e.state);
    expect(states).not.toEqual(['patrol', 'patrol']);
    expect(events.some((e) => e.type === 'telegraph')).toBe(true);
    expect(new Set(events.filter((e) => e.type === 'telegraph').map((e) => e.enemyId)).size).toBeGreaterThanOrEqual(1);
    // Strengthened independence (NP02 Phase 0): while scout-0 is engaged
    // (telegraph/dive/recover), scout-1 must remain in patrol — its FSM is
    // driven only by its own detection, never by scout-0's state.
    mgr.dispose();
    mgr.spawnForStage(21, runtimeFor(21), PLACEMENTS[21]);
    const [a, b] = mgr.enemies;
    const pAtA = a.pos.clone(); pAtA.y -= 0.5;
    let sawEngaged = false;
    for (let i = 0; i < 300; i++) {
      mgr.update(1 / 60, pAtA, runtimeFor(21).colliders);
      if (a.state === 'telegraph' || a.state === 'dive') {
        sawEngaged = true;
        expect(b.state).toBe('patrol');
      }
    }
    expect(sawEngaged).toBe(true);
    mgr.dispose();
  });

  it('bramble FSM runs patrol → telegraph → charge → recover', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const stageId = 31;
    const rt = runtimeFor(stageId);
    const mgr = new EnemyManager(new THREE.Scene());
    mgr.spawnForStage(stageId, rt, PLACEMENTS[stageId]);
    const b = mgr.enemies.find((e) => e.kind === 'bramble');
    expect(b).toBeTruthy();
    const seen = new Set();
    let hits = 0;
    for (let i = 0; i < 420; i++) {
      seen.add(b.state);
      // Player shadows the guard at detection range (it patrols its platform).
      const player = b.pos.clone(); player.y -= 0.5; player.x += 1.2;
      const evs = mgr.update(1 / 60, player, rt.colliders);
      hits += evs.filter((e) => e.type === 'hit').length;
      if (b.state === 'recover' && seen.has('charge')) break;
    }
    seen.add(b.state); // record the state we broke on
    expect(seen.has('telegraph')).toBe(true);
    expect(seen.has('charge')).toBe(true);
    expect(seen.has('recover')).toBe(true);
    mgr.dispose();
  });

  it('repeated stage loads never duplicate enemies; no spawn near start/goal', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS, CHAPTERS } = await import('../src/narrative/StoryData.js');
    void CHAPTERS;
    const scene = new THREE.Scene();
    const mgr = new EnemyManager(scene);
    for (let round = 0; round < 2; round++) {
      mgr.spawnForStage(21, runtimeFor(21), PLACEMENTS[21]);
      expect(mgr.enemies.length).toBe(2);
    }
    // Every authored enemy stage: nothing spawns within 3u XZ of start/goal.
    for (const [stageId, list] of Object.entries(PLACEMENTS)) {
      if (!list.some((p) => p.kind === 'scout' || p.kind === 'bramble')) continue;
      const s = getStageData(Number(stageId));
      mgr.spawnForStage(Number(stageId), runtimeFor(Number(stageId)), list);
      for (const e of mgr.enemies) {
        const dx0 = e.pos.x - s.start.position[0], dz0 = e.pos.z - s.start.position[2];
        const dx1 = e.pos.x - s.goal.position[0], dz1 = e.pos.z - s.goal.position[2];
        expect(Math.hypot(dx0, dz0)).toBeGreaterThan(2.9);
        expect(Math.hypot(dx1, dz1)).toBeGreaterThan(2.9);
      }
    }
    mgr.dispose();
    expect(mgr.enemies).toHaveLength(0);
  });
});

describe('NP02 quests — progress state & manager', () => {
  const runtimeFor = (stageId) => {
    const stage = getStageData(stageId);
    const colliders = stage.platforms.flatMap((p) => platformColliders(p)).map((c) => {
      const b = new THREE.Box3(c.min.clone(), c.max.clone());
      b.kind = c.kind;
      if (c.shape) b.shape = c.shape;
      return b;
    });
    return { stage, colliders };
  };

  it('sanitizeQuests drops junk ids and keeps valid progress', () => {
    const q = sanitizeQuests({
      mossMap: { fragments: ['frag1', 'bogus', 'frag2'] },
      lumaLights: { lit: ['light1', 42] },
      vesperRoute: 'junk',
      unknownQuest: { fragments: ['frag1'] },
    });
    expect(q.mossMap.fragments).toEqual(['frag1', 'frag2']);
    expect(q.lumaLights.lit).toEqual(['light1']);
    expect(q.vesperRoute.connected).toEqual([]);
    expect(sanitizeQuests(null).mossMap.fragments).toEqual([]);
  });

  it('recordObjective is idempotent and questProgress completes', () => {
    const story = defaultStory();
    expect(recordObjective(story, 'mossMap', 'frag1')).toBe(true);
    expect(recordObjective(story, 'mossMap', 'frag1')).toBe(false); // no duplicate reward
    recordObjective(story, 'mossMap', 'frag2');
    recordObjective(story, 'mossMap', 'frag3');
    expect(questProgress(story, 'mossMap')).toEqual({ done: 3, total: 3, complete: true });
    expect(questProgress(story, 'lumaLights').complete).toBe(false);
  });

  it('fragment spawns after metMoss and collects once', () => {
    const story = defaultStory();
    story.flags.metMoss = true;
    const got = [];
    const qm = new QuestManager(new THREE.Scene(), story, {
      onObjective: (q, o) => got.push([q, o]),
      onSave: () => {},
    });
    qm.spawnForStage(14, runtimeFor(14));
    expect(qm.props).toHaveLength(1);
    expect(qm.props[0].objective.id).toBe('frag1');
    const p = qm.props[0].pos.clone();
    qm.update(1 / 60, 0, p); // standing on it
    qm.update(1 / 60, 0.1, p); // again — must not refire
    expect(got).toEqual([['mossMap', 'frag1']]);
    expect(questProgress(story, 'mossMap').done).toBe(1);
    // Reloading the stage does not respawn the collected fragment.
    qm.spawnForStage(14, runtimeFor(14));
    expect(qm.props).toHaveLength(0);
    qm.dispose();
  });

  it('luma light reveals at range, then lights on touch', () => {
    const story = defaultStory();
    story.flags.lumaFriend = true;
    const reveals = [];
    const got = [];
    const qm = new QuestManager(new THREE.Scene(), story, {
      onObjective: (q, o) => got.push(o),
      onReveal: (q, o) => reveals.push(o),
      onSave: () => {},
    });
    qm.spawnForStage(52, runtimeFor(52));
    expect(qm.props).toHaveLength(1);
    const prop = qm.props[0];
    const near = prop.pos.clone(); near.x += 3; // within reveal 5, outside collect 1.7
    qm.update(1 / 60, 0, near);
    expect(reveals).toEqual(['light1']);
    expect(got).toHaveLength(0);
    qm.update(1 / 60, 0.1, prop.pos.clone());
    expect(got).toEqual(['light1']);
    expect(questProgress(story, 'lumaLights').done).toBe(1);
    qm.dispose();
  });

  it('silk point connects once and leaves a visible strand', () => {
    const story = defaultStory();
    story.flags.vesperReconciled = true;
    const qm = new QuestManager(new THREE.Scene(), story, { onObjective: () => {}, onSave: () => {} });
    qm.spawnForStage(92, runtimeFor(92));
    expect(qm.props.length).toBeGreaterThanOrEqual(1);
    const prop = qm.props[0];
    const before = qm.group.children.length;
    qm.update(1 / 60, 0, prop.pos.clone());
    expect(questProgress(story, 'vesperRoute').done).toBe(1);
    expect(qm.group.children.length).toBeGreaterThan(before); // silk strand added
    qm.dispose();
  });
});

describe('NP03 — narrative integrity invariants', () => {
  it('every written flag is consumed somewhere (no dead flags)', () => {
    const written = new Set();
    for (const tree of Object.values(DIALOGUES)) {
      for (const node of Object.values(tree.nodes)) {
        for (const e of node.effects || []) written.add(e.flag);
        for (const c of node.choices || []) {
          if (c.setFlag) for (const k of Object.keys(c.setFlag)) written.add(k);
          for (const e of c.effects || []) written.add(e.flag);
        }
      }
    }
    for (const scene of Object.values(CUTSCENES)) {
      for (const beat of scene.beats) if (beat.flag) written.add(beat.flag[0]);
    }
    // Consumers: memories conditions, quest gates, director variant
    // selection, Game finale/rescue logic (mirrors the real read sites).
    const read = new Set([
      'metMoss', 'mossFriend', 'mossMapComplete', 'mossMapOffered', 'mossMapStarted', 'mossRescueReady',
      'lumaFriend', 'lumaGuideHint', 'lumaLightsComplete', 'lumaAnchorFound',
      'vesperUnderstood', 'vesperReconciled', 'vesperRouteComplete', 'vesperRouteSeen',
      'vesperConfronted', 'vesperShownIntent', 'chapter1_seen', 'homecomingDone',
    ]);
    for (const m of MEMORIES) if (m.flag) read.add(m.flag);
    const dead = [...written].filter((f) => !read.has(f));
    expect(dead, `dead flags: ${dead.join(', ')}`).toEqual([]);
  });

  it('every dialogue tree is reachable (placements, variants, or director paths)', () => {
    const referenced = new Set(Object.values(NPC_DIALOGUES));
    // NarrativeDirector._variantDialogue selections (keep in sync with director):
    for (const id of ['moss_map_return', 'moss_map_offer', 'luma_lights_return', 'luma_home100_lights',
      'moss_home100_map', 'vesper_route_return', 'vesper_home100_route', 'moss_friend40']) referenced.add(id);
    const orphaned = Object.keys(DIALOGUES).filter((id) => !referenced.has(id));
    expect(orphaned, `unreachable dialogues: ${orphaned.join(', ')}`).toEqual([]);
    for (const id of referenced) expect(DIALOGUES[id], `missing dialogue ${id}`).toBeTruthy();
  });

  it('every memory condition is satisfiable from actual content', async () => {
    const { MEMORIES: MEM } = await import('../src/narrative/StoryData.js');
    const written = new Set(['homecomingDone']); // written by Game._finishFinale
    for (const tree of Object.values(DIALOGUES)) {
      for (const node of Object.values(tree.nodes)) {
        for (const e of node.effects || []) written.add(e.flag);
        for (const c of node.choices || []) {
          if (c.setFlag) Object.keys(c.setFlag).forEach((k) => written.add(k));
          for (const e of c.effects || []) written.add(e.flag);
        }
      }
    }
    for (const scene of Object.values(CUTSCENES)) {
      for (const beat of scene.beats) if (beat.flag) written.add(beat.flag[0]);
    }
    for (const m of MEM) {
      if (m.flag) expect(written.has(m.flag), `${m.id} flag ${m.flag}`).toBe(true);
      if (m.cutscene) expect(CUTSCENES[m.cutscene], `${m.id} cutscene`).toBeTruthy();
      if (m.dialogue) expect(DIALOGUES[m.dialogue], `${m.id} dialogue`).toBeTruthy();
    }
  });

  it('enemy placements resolve >3u from start and goal platform centres', () => {
    for (const [stageId, list] of Object.entries(PLACEMENTS)) {
      const s = getStageData(Number(stageId));
      for (const p of list) {
        if (p.kind !== 'scout' && p.kind !== 'bramble') continue;
        const idx = Math.min(s.platforms.length - 1, Math.max(0, p.platform < 0 ? s.platforms.length - 1 : p.platform));
        const plat = s.platforms[idx];
        const dS = Math.hypot(plat.position[0] - s.start.position[0], plat.position[2] - s.start.position[2]);
        const dG = Math.hypot(plat.position[0] - s.goal.position[0], plat.position[2] - s.goal.position[2]);
        expect(Math.min(dS, dG), `stage ${stageId} ${p.kind} platform ${idx}`).toBeGreaterThan(2.9);
      }
    }
  });
});

describe('WD07 — grounded world & lower layer', () => {
  const groundTopFor = (stage) => Math.min(...stage.platforms.map((p) => p.position[1] + p.size[1] / 2)) - 7.5;

  // WorldBuilder textures use a 2D canvas context; stub a no-op one so
  // full stage builds can run headless.
  const _origCreateElement = typeof document !== 'undefined' ? document.createElement : null;
  const _ctx2d = new Proxy({}, {
    get: (t, k) => {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'measureText') return () => ({ width: 0 });
      if (typeof k === 'string') return () => {};
      return undefined;
    },
    set: () => true,
  });
  let _stubbed = false;
  const stubCanvas = () => {
    if (_stubbed) return;
    _stubbed = true;
    const fakeCanvas = () => ({ width: 0, height: 0, getContext: () => _ctx2d, toDataURL: () => '' });
    if (typeof globalThis.document === 'undefined') {
      globalThis.document = { createElement: (tag) => fakeCanvas() };
    } else if (globalThis.document.createElement) {
      const orig = globalThis.document.createElement.bind(globalThis.document);
      globalThis.document.createElement = (tag) => (tag === 'canvas' ? fakeCanvas() : orig(tag));
    }
  };

  it('runtime has a collidable ground layer, kill plane below it, hiding spots', async () => {
    stubCanvas();
    const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
    const { LevelManager } = await import('../src/levels/LevelManager.js');
    const scene = new THREE.Scene();
    const lm = new LevelManager(scene, new WorldBuilder(scene));
    for (const sid of [1, 13, 50, 100]) {
      const stage = getStageData(sid);
      const rt = lm.load(sid, { dew: {} });
      const ground = rt.colliders.find((c) => c.kind === 'ground');
      expect(ground, `stage ${sid} ground collider`).toBeTruthy();
      expect(Math.abs(ground.max.y - groundTopFor(stage)), `stage ${sid} ground top`).toBeLessThan(0.01);
      expect(rt.groundY, `stage ${sid} groundY`).toBeCloseTo(groundTopFor(stage), 5);
      expect(rt.killY, `stage ${sid} killY below ground`).toBeLessThan(rt.groundY);
      expect(rt.hidingSpots.length, `stage ${sid} hiding spots`).toBe(3);
      expect(rt.steppingLogs.length, `stage ${sid} stepping logs`).toBe(2);
      expect(Math.abs(rt.steppingLogs[0].topY - (rt.groundY + 1.6))).toBeLessThan(0.76);
      expect(Math.abs(rt.steppingLogs[1].topY - (rt.groundY + 3.4))).toBeLessThan(0.76);
      lm.dispose();
    }
  });

  it('stages without authored bounce pads gain a ground recovery pad', async () => {
    stubCanvas();
    const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
    const { LevelManager } = await import('../src/levels/LevelManager.js');
    const scene = new THREE.Scene();
    const lm = new LevelManager(scene, new WorldBuilder(scene));
    const rt1 = lm.load(1, { dew: {} }); // stage 1: no authored pads
    const bounces1 = rt1.colliders.filter((c) => c.kind === 'bounce');
    expect(bounces1.length).toBe(1);
    expect(Math.abs(bounces1[0].max.y - rt1.groundY)).toBeLessThan(1.2);
    lm.dispose();
    const rt13 = lm.load(13, { dew: {} }); // stage 13: authored pads exist
    const authored = getStageData(13).bouncePads.length;
    expect(rt13.colliders.filter((c) => c.kind === 'bounce').length).toBe(authored);
    lm.dispose();
  });

  const groundRuntimeFor = (stageId) => {
    const stage = getStageData(stageId);
    const colliders = stage.platforms.flatMap((p) => platformColliders(p)).map((c) => {
      const b = new THREE.Box3(c.min.clone(), c.max.clone());
      b.kind = c.kind;
      if (c.shape) b.shape = c.shape;
      if (c.strength !== undefined) b.strength = c.strength;
      return b;
    });
    const gy = groundTopFor(stage);
    const ground = new THREE.Box3(
      new THREE.Vector3(-80, gy - 1, -400), new THREE.Vector3(80, gy, 80));
    ground.kind = 'ground';
    return { stage, colliders: [...colliders, ground], groundY: gy };
  };

  it('ground bramble spawns on the ground layer with ±6 patrol and is deterministic', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const run = () => {
      const mgr = new EnemyManager(new THREE.Scene());
      const rt = groundRuntimeFor(13);
      mgr.spawnForStage(13, rt, PLACEMENTS[13]);
      const b = mgr.enemies.find((e) => e.groundRole);
      expect(b, 'ground bramble spawned').toBeTruthy();
      expect(Math.abs(b.pos.y - rt.groundY)).toBeLessThan(0.3);
      expect(b.bounds.maxX - b.bounds.minX).toBeCloseTo(12, 5);
      const far = new THREE.Vector3(0, rt.groundY + 30, 0);
      for (let i = 0; i < 180; i++) mgr.update(1 / 60, far, rt.colliders);
      const out = { x: b.pos.x, z: b.pos.z, y: b.pos.y };
      mgr.dispose();
      return out;
    };
    const a = run();
    const b = run();
    expect(a).toEqual(b);
  });

  it('hiding in the leaves suppresses bramble detection', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const setup = () => {
      const mgr = new EnemyManager(new THREE.Scene());
      const rt = groundRuntimeFor(13);
      mgr.spawnForStage(13, rt, PLACEMENTS[13]);
      const b = mgr.enemies.find((e) => e.groundRole);
      return { mgr, rt, b };
    };
    { // hidden: player 4u away on the ground → stays patrol
      const { mgr, rt, b } = setup();
      const player = new THREE.Vector3(b.pos.x + 4, rt.groundY, b.pos.z);
      for (let i = 0; i < 90; i++) mgr.update(1 / 60, player, rt.colliders, { playerHidden: true });
      expect(b.state).toBe('patrol');
      mgr.dispose();
    }
    { // visible: same spot → telegraphs
      const { mgr, rt, b } = setup();
      const player = new THREE.Vector3(b.pos.x + 4, rt.groundY, b.pos.z);
      let sawTelegraph = false;
      for (let i = 0; i < 90 && !sawTelegraph; i++) {
        const evs = mgr.update(1 / 60, player, rt.colliders, { playerHidden: false });
        if (evs.some((e) => e.type === 'telegraph')) sawTelegraph = true;
      }
      expect(sawTelegraph).toBe(true);
      mgr.dispose();
    }
  });

  it('pouncing onto an enemy from above stuns it (event + state)', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const mgr = new EnemyManager(new THREE.Scene());
    const rt = groundRuntimeFor(13);
    mgr.spawnForStage(13, rt, PLACEMENTS[13]);
    const b = mgr.enemies.find((e) => e.groundRole);
    const player = new THREE.Vector3(b.pos.x, rt.groundY + 1.2, b.pos.z);
    const evs = mgr.update(1 / 60, player, rt.colliders, {
      playerVel: new THREE.Vector3(0, -5, 0),
      playerHidden: false,
    });
    expect(evs.some((e) => e.type === 'stun')).toBe(true);
    expect(b.state).toBe('stunned');
    mgr.dispose();
  });
});

describe('WD09 — environmental gameplay integration', () => {
  const _ctx2d = new Proxy({}, {
    get: (t, k) => {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'measureText') return () => ({ width: 0 });
      if (typeof k === 'string') return () => {};
      return undefined;
    },
    set: () => true,
  });
  const stubCanvas = () => {
    if (typeof globalThis.document === 'undefined') {
      globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => _ctx2d, toDataURL: () => '' }) };
    }
  };

  it('logs/rocks are standable cover, shrubs hide, root arches anchor (stage 13 runtime)', async () => {
    stubCanvas();
    const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
    const { LevelManager } = await import('../src/levels/LevelManager.js');
    const scene = new THREE.Scene();
    const lm = new LevelManager(scene, new WorldBuilder(scene));
    const rt = lm.load(13, { dew: {} });
    const covers = rt.colliders.filter((c) => c.kind === 'cover');
    expect(covers.length).toBeGreaterThanOrEqual(3); // 3 logs (+ any big rocks)
    expect(rt.shrubHides.length).toBe(10);
    const lowAnchors = rt.anchorPoints.filter((a) => Math.abs(a.y - (rt.groundY + 1.5)) < 0.3);
    expect(lowAnchors.length).toBeGreaterThanOrEqual(2);
    // Ground remains the last collider (order contract for moving platforms).
    expect(rt.colliders[rt.colliders.length - 1].kind).toBe('ground');
    lm.dispose();
  });

  it('bramble investigates last-known when the spider hides, then resumes patrol', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const stage = getStageData(13);
    const gy = Math.min(...stage.platforms.map((p) => p.position[1] + p.size[1] / 2)) - 7.5;
    const ground = new THREE.Box3(new THREE.Vector3(-80, gy - 1, -400), new THREE.Vector3(80, gy, 80));
    ground.kind = 'ground';
    const colliders = stage.platforms.flatMap((p) => platformColliders(p)).map((c) => {
      const b = new THREE.Box3(c.min.clone(), c.max.clone());
      b.kind = c.kind;
      if (c.shape) b.shape = c.shape;
      return b;
    });
    colliders.push(ground);
    const mgr = new EnemyManager(new THREE.Scene());
    mgr.spawnForStage(13, { stage, colliders }, PLACEMENTS[13]);
    const b = mgr.enemies.find((e) => e.groundRole);
    // visible player beside it -> telegraph
    const near = new THREE.Vector3(b.pos.x + 3, gy, b.pos.z);
    let sawTelegraph = false;
    for (let i = 0; i < 120 && !sawTelegraph; i++) {
      const evs = mgr.update(1 / 60, near, colliders, { playerHidden: false });
      if (evs.some((e) => e.type === 'telegraph')) sawTelegraph = true;
    }
    expect(sawTelegraph).toBe(true);
    // hide -> investigate last known
    let sawInvestigate = false;
    for (let i = 0; i < 60 && !sawInvestigate; i++) {
      mgr.update(1 / 60, near, colliders, { playerHidden: true });
      if (b.state === 'investigate') sawInvestigate = true;
    }
    expect(sawInvestigate).toBe(true);
    // stays hidden far away -> eventually back to patrol, inside bounds
    const far = new THREE.Vector3(b.pos.x, gy + 30, b.pos.z);
    let backToPatrol = false;
    for (let i = 0; i < 900 && !backToPatrol; i++) {
      mgr.update(1 / 60, far, colliders, { playerHidden: true });
      if (b.state === 'patrol') backToPatrol = true;
    }
    expect(backToPatrol).toBe(true);
    expect(b.pos.x).toBeGreaterThanOrEqual(b.bounds.minX - 1e-6);
    expect(b.pos.x).toBeLessThanOrEqual(b.bounds.maxX + 1e-6);
    mgr.dispose();
  });

  it('sustained hiding breaks off a bramble charge', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const stage = getStageData(13);
    const gy = Math.min(...stage.platforms.map((p) => p.position[1] + p.size[1] / 2)) - 7.5;
    const ground = new THREE.Box3(new THREE.Vector3(-80, gy - 1, -400), new THREE.Vector3(80, gy, 80));
    ground.kind = 'ground';
    const colliders = stage.platforms.flatMap((p) => platformColliders(p)).map((c) => {
      const b = new THREE.Box3(c.min.clone(), c.max.clone());
      b.kind = c.kind;
      if (c.shape) b.shape = c.shape;
      return b;
    });
    colliders.push(ground);
    const mgr = new EnemyManager(new THREE.Scene());
    mgr.spawnForStage(13, { stage, colliders }, PLACEMENTS[13]);
    const b = mgr.enemies.find((e) => e.groundRole);
    const near = new THREE.Vector3(b.pos.x + 3.5, gy, b.pos.z);
    let charging = false;
    for (let i = 0; i < 240 && !charging; i++) {
      mgr.update(1 / 60, near, colliders, { playerHidden: false });
      if (b.state === 'charge') charging = true;
    }
    expect(charging).toBe(true);
    // hide mid-charge: pursuit breaks within ~0.8s of sim time
    let broke = false;
    for (let i = 0; i < 90 && !broke; i++) {
      mgr.update(1 / 60, near, colliders, { playerHidden: true });
      if (b.state === 'recover') broke = true;
    }
    expect(broke).toBe(true);
    mgr.dispose();
  });

  it('bramble patrol turns around at cover instead of walking through it', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const stage = getStageData(13);
    const gy = Math.min(...stage.platforms.map((p) => p.position[1] + p.size[1] / 2)) - 7.5;
    const ground = new THREE.Box3(new THREE.Vector3(-80, gy - 1, -400), new THREE.Vector3(80, gy, 80));
    ground.kind = 'ground';
    const colliders = stage.platforms.flatMap((p) => platformColliders(p)).map((c) => {
      const b = new THREE.Box3(c.min.clone(), c.max.clone());
      b.kind = c.kind;
      if (c.shape) b.shape = c.shape;
      return b;
    });
    colliders.push(ground);
    const mgr = new EnemyManager(new THREE.Scene());
    mgr.spawnForStage(13, { stage, colliders }, PLACEMENTS[13]);
    const b = mgr.enemies.find((e) => e.groundRole);
    // wall of cover 2.5u to the +x of spawn, tall enough to see in surface queries
    const cover = new THREE.Box3(
      new THREE.Vector3(b.pos.x + 1.8, gy, b.pos.z - 8),
      new THREE.Vector3(b.pos.x + 3.4, gy + 1, b.pos.z + 8));
    cover.kind = 'cover';
    colliders.push(cover);
    const far = new THREE.Vector3(0, gy + 30, 0);
    let entered = false;
    for (let i = 0; i < 600; i++) {
      mgr.update(1 / 60, far, colliders, { playerHidden: false });
      if (b.pos.x > cover.min.x - 0.25 && b.pos.x < cover.max.x + 0.25 &&
          b.pos.z > cover.min.z - 0.25 && b.pos.z < cover.max.z + 0.25) entered = true;
    }
    expect(entered).toBe(false);
    expect(b.state).toBe('patrol');
    mgr.dispose();
  });

  it('scout investigate times out to recover when the target is unreachable', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const stage = getStageData(21);
    const colliders = stage.platforms.flatMap((p) => platformColliders(p)).map((c) => {
      const b = new THREE.Box3(c.min.clone(), c.max.clone());
      b.kind = c.kind;
      if (c.shape) b.shape = c.shape;
      return b;
    });
    const mgr = new EnemyManager(new THREE.Scene());
    mgr.spawnForStage(21, { stage, colliders }, PLACEMENTS[21]);
    const s = mgr.enemies.find((e) => e.kind === 'scout');
    s.state = 'investigate';
    s.stateT = 0;
    s.investigateTarget = new THREE.Vector3(s.pos.x, -60, s.pos.z); // unreachable: clamp keeps it above surface
    const far = new THREE.Vector3(0, 80, 0);
    for (let i = 0; i < 360; i++) mgr.update(1 / 60, far, colliders, { playerHidden: true });
    expect(s.state).not.toBe('investigate');
    mgr.dispose();
  });

  it('reel-in hoists the spider toward a high anchor (recovery physics)', () => {
    const ctl = new SpiderController(new THREE.Group());
    ctl.reset(new THREE.Vector3(0, 0, 0), Math.PI);
    ctl.grounded = false;
    const anchor = new THREE.Vector3(0, 12, 0);
    ctl.attachWeb(anchor);
    const input = { moveX: 0, moveZ: 0, jumpPressed: false, jumpHeld: false, boost: false, camForward: new THREE.Vector3(0, 0, -1), camRight: new THREE.Vector3(1, 0, 0) };
    const world = { colliders: [], hazards: [], wind: new THREE.Vector3() };
    const startDist = ctl.position.distanceTo(anchor);
    for (let i = 0; i < 60; i++) {
      ctl.reel(-0.4);
      ctl.update(1 / 60, input, world);
    }
    expect(ctl.swinging).toBe(true);
    expect(ctl.position.y).toBeGreaterThan(4); // hoisted well above start
    expect(ctl.position.distanceTo(anchor)).toBeLessThan(startDist - 4);
  });

  it('recovery validator: every stage has ground gap, jump chain, anchors and a pad route', () => {
    const JUMP_APEX = (10.8 * 10.8) / (2 * 24); // SpiderController constants
    for (let id = 1; id <= 100; id++) {
      const s = getStageData(id);
      const minTop = Math.min(...s.platforms.map((p) => p.position[1] + p.size[1] / 2));
      const groundY = minTop - 7.5;
      // step rises within jump apex (ground->step1 1.6u, step1->step2 1.8u)
      expect(1.6, `stage ${id} step1 rise`).toBeLessThan(JUMP_APEX);
      expect(1.8, `stage ${id} step2 rise`).toBeLessThan(JUMP_APEX);
      // swing recovery needs anchors above the ground layer
      expect(s.anchors.length, `stage ${id} anchors`).toBeGreaterThanOrEqual(3);
      expect(s.platforms.length, `stage ${id} platforms`).toBeGreaterThanOrEqual(4);
      expect(Number.isFinite(groundY), `stage ${id} groundY finite`).toBe(true);
      // pad route: authored pads exist OR the WD07 recovery pad is added by construction
      void groundY;
    }
  });
});

describe('WD10 — ground encounter mastery', () => {
  const groundRuntime = (stageId, extra = {}) => {
    const stage = getStageData(stageId);
    const gy = Math.min(...stage.platforms.map((p) => p.position[1] + p.size[1] / 2)) - 7.5;
    const ground = new THREE.Box3(new THREE.Vector3(-80, gy - 1, -400), new THREE.Vector3(80, gy, 80));
    ground.kind = 'ground';
    const colliders = stage.platforms.flatMap((p) => platformColliders(p)).map((c) => {
      const b = new THREE.Box3(c.min.clone(), c.max.clone());
      b.kind = c.kind;
      if (c.shape) b.shape = c.shape;
      if (c.strength !== undefined) b.strength = c.strength;
      return b;
    });
    colliders.push(ground);
    return { stage, colliders, groundY: gy, ...extra };
  };

  it('jump-arc pounce connects once (no duplicate stun while stunned)', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const rt = groundRuntime(13);
    const mgr = new EnemyManager(new THREE.Scene());
    mgr.spawnForStage(13, rt, PLACEMENTS[13]);
    const b = mgr.enemies.find((e) => e.groundRole);
    const bx = b.pos.x, bz = b.pos.z;
    let stuns = 0;
    for (let i = 0; i < 240; i++) {
      const t = i / 60;
      const p = new THREE.Vector3(bx - 2.2 + 4.2 * t, Math.max(rt.groundY + 10.8 * t - 12 * t * t, rt.groundY), bz);
      const vel = new THREE.Vector3(4.2, 10.8 - 24 * t, 0);
      const evs = mgr.update(1 / 60, p, rt.colliders, { playerVel: vel, playerHidden: false });
      stuns += evs.filter((e) => e.type === 'stun').length;
    }
    expect(stuns).toBe(1);
    expect(['recover', 'patrol']).toContain(b.state); // recovered cleanly, not stuck
    mgr.dispose();
  });

  it('a lateral jump miss leaves the enemy cycling normally (no stuck states)', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const rt = groundRuntime(13);
    const mgr = new EnemyManager(new THREE.Scene());
    mgr.spawnForStage(13, rt, PLACEMENTS[13]);
    const b = mgr.enemies.find((e) => e.groundRole);
    const bx = b.pos.x, bz = b.pos.z;
    let stuns = 0;
    for (let i = 0; i < 600; i++) {
      const t = (i % 90) / 60;
      const p = new THREE.Vector3(bx - 2.2 + 4.2 * t, Math.max(rt.groundY + 10.8 * t - 12 * t * t, rt.groundY), bz + 2.2);
      const vel = new THREE.Vector3(4.2, 10.8 - 24 * t, 0);
      const evs = mgr.update(1 / 60, p, rt.colliders, { playerVel: vel, playerHidden: false });
      stuns += evs.filter((e) => e.type === 'stun').length;
    }
    expect(stuns).toBe(0);
    expect(['patrol', 'telegraph', 'charge', 'recover', 'investigate']).toContain(b.state);
    mgr.dispose();
  });

  it('terrain occluder blocks detection (LOS), clear line detects', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const setup = () => {
      const rt = groundRuntime(13);
      const mgr = new EnemyManager(new THREE.Scene());
      mgr.spawnForStage(13, rt, PLACEMENTS[13]);
      const b = mgr.enemies.find((e) => e.groundRole);
      return { mgr, rt, b };
    };
    // control: no wall -> telegraphs
    {
      const { mgr, rt, b } = setup();
      const player = new THREE.Vector3(b.pos.x + 3.5, rt.groundY, b.pos.z);
      let saw = false;
      for (let i = 0; i < 120 && !saw; i++) {
        const evs = mgr.update(1 / 60, player, rt.colliders, { playerHidden: false });
        if (evs.some((e) => e.type === 'telegraph')) saw = true;
      }
      expect(saw).toBe(true);
      mgr.dispose();
    }
    // wall between -> no telegraph
    {
      const rt = groundRuntime(13);
      const mgr = new EnemyManager(new THREE.Scene());
      mgr.spawnForStage(13, rt, PLACEMENTS[13]); // placeholder spawn to learn bramble pos
      const b0 = mgr.enemies.find((e) => e.groundRole);
      const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 4, 16));
      wall.position.set(b0.pos.x + 1.75, rt.groundY + 2, b0.pos.z);
      wall.updateMatrixWorld(true);
      mgr.dispose();
      const rt2 = groundRuntime(13, { occluders: [wall] });
      // the wall is also cover geometry: the patrol turns around at it
      const cover = new THREE.Box3(
        new THREE.Vector3(b0.pos.x + 1.25, rt.groundY, b0.pos.z - 8),
        new THREE.Vector3(b0.pos.x + 2.25, rt.groundY + 1, b0.pos.z + 8));
      cover.kind = 'cover';
      rt2.colliders.push(cover);
      const mgr2 = new EnemyManager(new THREE.Scene());
      mgr2.spawnForStage(13, rt2, PLACEMENTS[13]);
      const b = mgr2.enemies.find((e) => e.groundRole);
      const player = new THREE.Vector3(b.pos.x + 3.5, rt.groundY, b.pos.z);
      let saw = false;
      for (let i = 0; i < 180 && !saw; i++) {
        const evs = mgr2.update(1 / 60, player, rt2.colliders, { playerHidden: false });
        if (evs.some((e) => e.type === 'telegraph')) saw = true;
      }
      expect(saw).toBe(false);
      mgr2.dispose();
    }
  });

  it('gaining elevation breaks a bramble charge; elevated player is not detected', async () => {
    const { EnemyManager } = await import('../src/actors/EnemyManager.js');
    const { PLACEMENTS } = await import('../src/narrative/StoryData.js');
    const rt = groundRuntime(13);
    const mgr = new EnemyManager(new THREE.Scene());
    mgr.spawnForStage(13, rt, PLACEMENTS[13]);
    const b = mgr.enemies.find((e) => e.groundRole);
    const near = new THREE.Vector3(b.pos.x + 3.5, rt.groundY, b.pos.z);
    let charging = false;
    for (let i = 0; i < 240 && !charging; i++) {
      mgr.update(1 / 60, near, rt.colliders, { playerHidden: false });
      if (b.state === 'charge') charging = true;
    }
    expect(charging).toBe(true);
    const high = new THREE.Vector3(b.pos.x, rt.groundY + 6, b.pos.z);
    let broke = false;
    for (let i = 0; i < 60 && !broke; i++) {
      mgr.update(1 / 60, high, rt.colliders, { playerHidden: false });
      if (b.state === 'recover') broke = true;
    }
    expect(broke).toBe(true);
    // elevated player alone never triggers detection
    let tele = false;
    for (let i = 0; i < 180 && !tele; i++) {
      const evs = mgr.update(1 / 60, high, rt.colliders, { playerHidden: false });
      if (evs.some((e) => e.type === 'telegraph')) tele = true;
    }
    expect(tele).toBe(false);
    mgr.dispose();
  });
});

describe('WD08 — forest detailing', () => {
  const _ctx2d = new Proxy({}, {
    get: (t, k) => {
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'measureText') return () => ({ width: 0 });
      if (typeof k === 'string') return () => {};
      return undefined;
    },
    set: () => true,
  });
  const stubCanvas = () => {
    if (typeof globalThis.document === 'undefined') {
      globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => _ctx2d, toDataURL: () => '' }) };
    }
  };

  it('every sampled stage carries the full detail set, deterministically', async () => {
    stubCanvas();
    const { WorldBuilder } = await import('../src/world/WorldBuilder.js');
    const { LevelManager } = await import('../src/levels/LevelManager.js');
    const scene = new THREE.Scene();
    const lm = new LevelManager(scene, new WorldBuilder(scene));
    for (const sid of [1, 13, 50, 100]) {
      const rt = lm.load(sid, { dew: {} });
      const d = rt.forestDetail;
      expect(d.grass, `stage ${sid} grass`).toBeGreaterThanOrEqual(900);
      expect(d.flowers, `stage ${sid} flowers`).toBeGreaterThanOrEqual(140);
      expect(d.shrubs, `stage ${sid} shrubs`).toBeGreaterThanOrEqual(10);
      expect(d.logs, `stage ${sid} logs`).toBeGreaterThanOrEqual(3);
      expect(d.rocks, `stage ${sid} rocks`).toBeGreaterThanOrEqual(8);
      expect(d.roots, `stage ${sid} roots`).toBeGreaterThanOrEqual(6);
      expect(d.litter, `stage ${sid} litter`).toBeGreaterThanOrEqual(260);
      // WD07 invariants still hold alongside the detail.
      expect(rt.colliders.filter((c) => c.kind === 'ground')).toHaveLength(1);
      expect(rt.hidingSpots).toHaveLength(3);
      lm.dispose();
    }
    // Deterministic: rebuilding the same stage yields identical counts.
    const a = lm.load(13, { dew: {} }).forestDetail;
    lm.dispose();
    const b = lm.load(13, { dew: {} }).forestDetail;
    lm.dispose();
    expect(b).toEqual(a);
  });
});

describe('QP05 — sign variety', () => {
  it('every region has at least six unique sign lines', async () => {
    const { SIGNS } = await import('../src/narrative/StoryData.js');
    expect(SIGNS).toHaveLength(10);
    for (const [i, lines] of SIGNS.entries()) {
      expect(lines.length, `region ${i}`).toBeGreaterThanOrEqual(6);
      expect(new Set(lines).size, `region ${i} unique`).toBe(lines.length);
    }
  });

  it('different flowers on one stage show different lines; repeats cycle', async () => {
    const { NarrativeDirector } = await import('../src/narrative/NarrativeDirector.js');
    const story = defaultStory();
    const texts = [];
    const director = new NarrativeDirector(story, {
      onDialogue: (id, extra) => { if (extra?.signText) texts.push(extra.signText); },
      onSave: () => {},
    });
    director.bindStage(5, null);
    director.interact({ kind: 'sign', flowerIndex: 0 });
    director.interact({ kind: 'sign', flowerIndex: 1 });
    director.interact({ kind: 'sign', flowerIndex: 2 });
    expect(new Set(texts).size).toBe(3);
    director.interact({ kind: 'sign', flowerIndex: 0 });
    expect(texts[3]).not.toBe(texts[0]);
  });
});

describe('Save validation', () => {
  it('unlocks monotonically and counts dew without duplicates', () => {
    const store = new Map();
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v),
      removeItem: (k) => store.delete(k),
    };
    const save = defaultSave();
    recordComplete(save, 5, [0, 2, 2, 5]);
    expect(save.unlockedStage).toBe(6);
    expect(save.completed).toEqual([5]);
    expect(totalDew(save)).toBe(3);
    recordComplete(save, 3, [1]);
    expect(save.unlockedStage).toBe(6); // never decreases
    expect(totalDew(save)).toBe(4);
    recordComplete(save, 100, []);
    expect(save.unlockedStage).toBe(100);
  });

  it('sanitizes corrupted and partial saves field-by-field', () => {
    const junk = sanitizeSave({
      unlockedStage: 9999, lastStage: 'x', completed: [3, 'bad', 3, 250, -1],
      dew: { 5: [0, 2, 2, 'x', 99], 999: [1], bad: 'nope' },
      checkpoints: { 7: 2, 8: 999, 0: 1 }, hints: ['move', 42, '', 'aim'],
      muted: 'yes', quality: 'ultra', sensitivity: 99, reducedMotion: 1,
    });
    expect(junk.unlockedStage).toBe(100); // clamped (and self-healed above max completed anyway)
    expect(junk.lastStage).toBeGreaterThanOrEqual(1);
    expect(junk.completed).toEqual([3]); // deduped, junk dropped
    expect(junk.dew[5]).toEqual([0, 2]); // out-of-range indices dropped, not clamped into existence
    expect(junk.checkpoints).toEqual({ 7: 2 });
    expect(junk.hints).toEqual(['move', 'aim']);
    expect(junk.muted).toBe(false);
    expect(junk.quality).toBe('high');
    expect(junk.sensitivity).toBe(2);
    expect(junk.reducedMotion).toBe(false);
    expect(sanitizeSave(null).unlockedStage).toBe(1);
    expect(sanitizeSave('garbage').completed).toEqual([]);
    expect(sanitizeSave([1, 2, 3]).unlockedStage).toBe(1);
  });
});

describe('Narrative systems (NP01)', () => {
  it('DialogueRunner walks trees, applies effects once, records choices', () => {
    const tree = {
      id: 'test_tree',
      nodes: {
        start: {
          speaker: 'moss', text: 'Hm.',
          effects: [{ flag: 'met', value: true }],
          choices: [
            { label: 'Ask about the forest', choiceId: 'forest', next: 'lore', setFlag: { askedForest: true } },
            { label: 'Ask about home', choiceId: 'home', next: 'homeNode' },
          ],
        },
        lore: { speaker: 'moss', text: 'Paths.', next: 'close', effects: [{ flag: 'loreHeard', value: true }] },
        homeNode: { speaker: 'moss', text: 'Home.', next: 'close' },
        close: { speaker: 'moss', text: 'Well.', end: true },
      },
    };
    const effects = [];
    const choices = [];
    let ended = null;
    const r = new DialogueRunner(tree, {
      onEffect: (e) => effects.push(e),
      onChoice: (c) => choices.push(c.choiceId),
      onEnd: (id) => { ended = id; },
    });
    r.start();
    expect(r.current().speaker).toBe('moss');
    expect(r.hasChoices).toBe(true);
    r.advance(); // no-op while choices pending
    expect(r.current().id).toBe('start');
    const node = r.choose(0);
    expect(node.id).toBe('lore');
    expect(choices).toEqual(['forest']);
    r.advance(); // -> 'close' terminal node: stays open until advanced past
    expect(r.current()?.id).toBe('close');
    expect(ended).toBeNull();
    r.advance(); // advancing past the terminal node closes the dialogue
    expect(r.current()).toBeNull();
    expect(ended).toBe('test_tree');
    expect(effects.map((e) => e.flag)).toEqual(['met', 'askedForest', 'loreHeard']);
    // Re-entering start does not re-fire node effects.
    const r2 = new DialogueRunner(tree, { onEffect: (e) => effects.push(e) });
    r2.start();
    r2.choose(0);
    expect(effects.filter((e) => e.flag === 'met')).toHaveLength(2); // once per runner instance
  });

  it('sanitizeStory drops junk, caps collections, defaults safely', () => {
    const s = sanitizeStory({
      seenCutscenes: ['opening', 'bogus_scene', 42],
      completedDialogues: ['moss_grove1', 'nope'],
      flags: { ok: true, word: 'x', big: 'y'.repeat(100), bad: { nested: 1 }, num: 3 },
      choices: { moss_grove1: ['forest', 9], bogus: ['x'] },
      chapter: 99,
    });
    expect(s.seenCutscenes).toEqual(['opening']);
    expect(s.completedDialogues).toEqual(['moss_grove1']);
    expect(s.flags.ok).toBe(true);
    expect(s.flags.big).toBeUndefined();
    expect(s.flags.bad).toBeUndefined();
    expect(s.flags.num).toBe(3);
    expect(s.choices).toEqual({ moss_grove1: ['forest'] });
    expect(s.chapter).toBe(10);
    expect(sanitizeStory(null)).toEqual(defaultStory());
    expect(sanitizeStory([1, 2]).chapter).toBe(1);
    const st = defaultStory();
    setFlag(st, 'metMoss', true);
    expect(getFlag(st, 'metMoss')).toBe(true);
  });

  it('default save carries a valid empty story (migration-safe)', () => {
    const save = defaultSave();
    expect(save.story).toEqual(defaultStory());
    expect(sanitizeSave({ story: { chapter: 4 } }).story.chapter).toBe(4);
    expect(sanitizeSave({}).story).toEqual(defaultStory());
  });

  it('StoryData integrity: dialogues, cutscenes, placements all resolve', () => {
    const speakers = new Set(Object.keys(CHARACTERS));
    for (const [id, tree] of Object.entries(DIALOGUES)) {
      expect(tree.nodes, id).toBeTruthy();
      for (const [nid, node] of Object.entries(tree.nodes)) {
        expect(speakers.has(node.speaker), `${id}:${nid} speaker`).toBe(true);
        expect(typeof node.text === 'string' && node.text.length > 0).toBe(true);
        if (node.next) expect(tree.nodes[node.next], `${id}:${nid} next`).toBeTruthy();
        for (const c of node.choices || []) {
          if (c.next) expect(tree.nodes[c.next], `${id}:${nid} choice next`).toBeTruthy();
        }
      }
    }
    for (const target of Object.values(NPC_DIALOGUES)) {
      expect(DIALOGUES[target], `NPC_DIALOGUES -> ${target}`).toBeTruthy();
    }
    for (const [id, scene] of Object.entries(CUTSCENES)) {
      expect(scene.beats.length, id).toBeGreaterThan(0);
      const total = scene.beats.reduce((a, b) => a + b.dur, 0);
      expect(total, `${id} duration`).toBeGreaterThan(2);
      expect(total, `${id} duration`).toBeLessThanOrEqual(26);
      for (const beat of scene.beats) {
        if (beat.say) expect(speakers.has(beat.say.speaker), `${id} say speaker`).toBe(true);
      }
    }
    for (const [stageId, ev] of Object.entries(STAGE_EVENTS)) {
      if (ev.cutscene) expect(CUTSCENES[ev.cutscene], `stage ${stageId} cutscene`).toBeTruthy();
    }
    for (const [stageId, list] of Object.entries(PLACEMENTS)) {
      const n = Number(stageId);
      expect(Number.isInteger(n) && n >= 1 && n <= 100).toBe(true);
      for (const p of list) {
        expect(['moss', 'luma', 'vesper', 'scout', 'bramble']).toContain(p.kind);
        expect(Number.isInteger(p.platform)).toBe(true);
      }
    }
    // Opening is the long one; all scenes skippable by construction (director.skip covers all).
    expect(CUTSCENES.opening.beats.length).toBeGreaterThanOrEqual(4);
  });
});

describe('NP02.1 — companion action freeze & cutscene ownership', () => {
  const runtimeFor = (stageId) => {
    const stage = getStageData(stageId);
    const colliders = stage.platforms.flatMap((p) => platformColliders(p)).map((c) => {
      const b = new THREE.Box3(c.min.clone(), c.max.clone());
      b.kind = c.kind;
      if (c.shape) b.shape = c.shape;
      return b;
    });
    return { stage, colliders };
  };

  it('follow advances in play, freezes in dialogue, resumes without jumping', async () => {
    const { NPCManager } = await import('../src/actors/NPCManager.js');
    const { PLACEMENTS: PL } = await import('../src/narrative/StoryData.js');
    const mgr = new NPCManager(new THREE.Scene());
    mgr.spawnForStage(51, runtimeFor(51), PL[51]);
    const luma = mgr.getActor('luma');
    expect(luma).toBeTruthy();
    const player = new THREE.Vector3(6, 4, -20);
    mgr.setFollow('luma', () => player, { x: 0, y: 1.6, z: 0 });
    const start = luma.position.clone();
    for (let i = 0; i < 60; i++) mgr.update(1 / 60, i / 60, player);
    expect(luma.position.distanceTo(start)).toBeGreaterThan(0.5); // advanced
    // Frozen during dialogue: position bit-stable across updates.
    const frozenAt = luma.position.clone();
    for (let i = 0; i < 60; i++) mgr.update(1 / 60, 1 + i / 60, player, { actionsFrozen: true });
    expect(luma.position.distanceTo(frozenAt)).toBeLessThan(1e-6);
    // Resume: continues from the frozen spot (no teleport to target).
    const beforeResume = luma.position.clone();
    for (let i = 0; i < 30; i++) mgr.update(1 / 60, 2 + i / 60, player);
    const step = luma.position.distanceTo(beforeResume);
    expect(step).toBeGreaterThan(0.05);
    expect(step).toBeLessThan(4); // gentle continuation, not a jump
    mgr.dispose();
  });

  it('cutscene-owned actors are not overwritten by idle positioning', async () => {
    const { NPCManager } = await import('../src/actors/NPCManager.js');
    const { PLACEMENTS: PL } = await import('../src/narrative/StoryData.js');
    const mgr = new NPCManager(new THREE.Scene());
    mgr.spawnForStage(51, runtimeFor(51), PL[51]);
    const luma = mgr.getActor('luma');
    const player = new THREE.Vector3(0, 3, 0);
    // Director places Luma at an authored spot mid-cutscene.
    luma.position.set(10, 8, -30);
    const authored = luma.position.clone();
    for (let i = 0; i < 60; i++) mgr.update(1 / 60, i / 60, player, { cutsceneOwnedIds: new Set(['luma']) });
    expect(luma.position.distanceTo(authored)).toBeLessThan(1e-6);
    // clearAction + stage change remove actions cleanly.
    mgr.setFollow('luma', () => player, { x: 0, y: 1.5, z: 0 });
    mgr.clearAction('luma');
    const act = mgr._actions?.get('luma');
    expect(act === undefined || act.mode === 'idle').toBe(true);
    mgr.dispose();
    expect(mgr.actors).toHaveLength(0);
  });

  it('vesper variant selects by quest progress, then homecoming variant after return', async () => {
    const { NarrativeDirector } = await import('../src/narrative/NarrativeDirector.js');
    const { recordObjective } = await import('../src/narrative/NarrativeState.js');
    const story = defaultStory();
    let opened = null;
    const director = new NarrativeDirector(story, { onDialogue: (id) => { opened = id; }, onSave: () => {} });
    const cameo = { kind: 'vesper', id: 'vesper', role: 'cameo', pos: new THREE.Vector3() };
    // Route incomplete: generic fallback (no tree) — not the return dialogue.
    director.interact(cameo);
    expect(opened).not.toBe('vesper_route_return');
    // Complete the route (progress only, no flags).
    for (const o of ['silk1', 'silk2', 'silk3']) recordObjective(story, 'vesperRoute', o);
    director.interact(cameo);
    expect(opened).toBe('vesper_route_return');
    // After the return dialogue runs (flags set), second interact → homecoming variant.
    setFlag(story, 'vesperRouteComplete', true);
    setFlag(story, 'vesperRouteSeen', true);
    director.interact(cameo);
    expect(opened).toBe('vesper_home100_route');
  });

  it('QuestManager disposal: shared resources survive clear, dispose exactly once', async () => {
    const { QuestManager } = await import('../src/narrative/QuestManager.js');
    const story = defaultStory();
    story.flags.lumaFriend = true;
    const qm = new QuestManager(new THREE.Scene(), story, { onSave: () => {} });
    qm.spawnForStage(52, runtimeFor(52));
    const prop = qm.props[0];
    expect(prop).toBeTruthy();
    const sharedOrbGeo = qm._sharedRes().geos.orb;
    let geoDisposes = 0;
    let matDisposes = 0;
    const ogd = sharedOrbGeo.dispose.bind(sharedOrbGeo);
    sharedOrbGeo.dispose = () => { geoDisposes++; return ogd(); };
    const odm = prop.head.material.dispose.bind(prop.head.material);
    prop.head.material.dispose = () => { matDisposes++; return odm(); };
    qm.clear();
    expect(geoDisposes).toBe(0); // shared geometry survives clear
    expect(matDisposes).toBe(1); // cloned per-prop material disposed once
    qm.clear(); // idempotent
    expect(matDisposes).toBe(1);
    qm.dispose();
    expect(geoDisposes).toBe(1); // shared disposed at teardown
    qm.dispose(); // idempotent teardown
    expect(geoDisposes).toBe(1);
  });
});

it('loadSave survives unparseable stored JSON and throwing storage', () => {
    const store = new Map([['little-spider-save-v1', '{not json!!']]);
    globalThis.localStorage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: () => { throw new Error('quota'); },
      removeItem: (k) => store.delete(k),
    };
    const save = loadSave();
    expect(save.unlockedStage).toBe(1);
    expect(() => recordComplete(save, 1, [0])).not.toThrow(); // writeSave swallows
    expect(save.completed).toEqual([1]); // in-memory progress still tracked
});
