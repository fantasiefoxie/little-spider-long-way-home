import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { SpiderController, MAX_ROPE_LENGTH } from '../src/player/SpiderController.js';
import { findBestAnchor } from '../src/physics/SwingPhysics.js';
import { intersectsSegment, topSurfaceWithinReach, resolveCollisions } from '../src/physics/CollisionSystem.js';
import { canUseMouseActions } from '../src/game/Game.js';

// ---------------------------------------------------------------------------
// Regression tests for the gameplay-flaw fixes. Each case fails on the old
// behaviour it was written for (coyote window unused, walk-on pads inert,
// unbounded foot planting, fixed hazard samples, rope/search mismatch,
// pointer-lock fallback locked out of web input).
// ---------------------------------------------------------------------------

const input = (over = {}) => ({
  moveX: 0,
  moveZ: 0,
  jumpPressed: false,
  jumpHeld: false,
  boost: false,
  camForward: new THREE.Vector3(0, 0, -1),
  camRight: new THREE.Vector3(1, 0, 0),
  ...over,
});

const world = (colliders = []) => ({ colliders, hazards: [], wind: new THREE.Vector3() });

const flatGround = () => {
  const box = new THREE.Box3(new THREE.Vector3(-20, 0, -20), new THREE.Vector3(20, 1, 20));
  box.kind = 'solid';
  return box;
};

const newController = () => {
  const ctl = new SpiderController(new THREE.Group());
  ctl.reset(new THREE.Vector3(0, 1, 0), Math.PI);
  return ctl;
};

describe('coyote time (jump after leaving a ledge)', () => {
  it('jumps inside the coyote window while airborne', () => {
    const ctl = newController();
    ctl.grounded = true;
    ctl.update(1 / 60, input(), world([flatGround()]));
    // Just left the ledge: airborne, window still open.
    ctl.grounded = false;
    ctl.coyote = 0.13;
    ctl.clearEvents();
    ctl.update(1 / 60, input({ jumpPressed: true }), world([flatGround()]));
    expect(ctl.events.jumped).toBe(true);
    expect(ctl.velocity.y).toBeGreaterThan(5);
  });

  it('does not allow a second jump once the window is spent', () => {
    const ctl = newController();
    ctl.grounded = false;
    ctl.coyote = 0.13;
    ctl.update(1 / 60, input({ jumpPressed: true }), world());
    expect(ctl.events.jumped).toBe(true);
    ctl.clearEvents();
    ctl.update(1 / 60, input({ jumpPressed: true }), world());
    expect(ctl.events.jumped).toBe(false);
  });

  it('does not jump when the coyote window has expired', () => {
    const ctl = newController();
    ctl.grounded = false;
    ctl.coyote = 0;
    ctl.update(1 / 60, input({ jumpPressed: true }), world());
    expect(ctl.events.jumped).toBe(false);
  });
});

describe('bounce pads', () => {
  const bouncePad = () => {
    const pad = new THREE.Box3(new THREE.Vector3(-2, 0, -2), new THREE.Vector3(2, 1, 2));
    pad.kind = 'bounce';
    pad.strength = 14;
    return pad;
  };

  it('launches when walked onto, not only when dropped onto', () => {
    const ctl = newController();
    ctl.position.set(0, 0.9, 0); // overlapping the pad top
    ctl.grounded = true;
    ctl.update(1 / 60, input(), world([bouncePad()]));
    expect(ctl.events.bounced).toBe(14);
    expect(ctl.velocity.y).toBeGreaterThan(5);
  });

  it('still launches when falling onto it', () => {
    const ctl = newController();
    ctl.position.set(0, 3, 0);
    ctl.velocity.y = -6;
    let maxBounce = 0;
    for (let i = 0; i < 40; i += 1) {
      ctl.update(1 / 60, input(), world([bouncePad()]));
      maxBounce = Math.max(maxBounce, ctl.events.bounced);
    }
    expect(maxBounce).toBe(14);
  });
});

describe('foot planting reach', () => {
  it('rejects a surface overhead and accepts ground within stance reach', () => {
    const feetY = 1;
    expect(topSurfaceWithinReach(13, feetY)).toBe(false); // ceiling far above
    expect(topSurfaceWithinReach(1.2, feetY)).toBe(true); // small step up
    expect(topSurfaceWithinReach(0.8, feetY)).toBe(true); // step below
    expect(topSurfaceWithinReach(-0.5, feetY)).toBe(true); // within drop reach
    expect(topSurfaceWithinReach(-1, feetY)).toBe(false); // too far below
    expect(topSurfaceWithinReach(null, feetY)).toBe(false);
  });
});

describe('swept hazard sampling', () => {
  it('catches a thin hazard between the old fixed sample points', () => {
    const a = new THREE.Vector3(0, 0, 0);
    const b = new THREE.Vector3(20, 0, 0);
    const thin = new THREE.Box3(
      new THREE.Vector3(1.32, -0.05, -0.05),
      new THREE.Vector3(1.42, 0.05, 0.05),
    );
    // 4 fixed samples (0, 5, 10, 15, 20) all miss this 0.1u box; the
    // distance-adaptive sampling must not.
    expect(intersectsSegment(a, b, 0.4, [thin])).not.toBeNull();
  });

  it('still reports no hit when the path misses', () => {
    const a = new THREE.Vector3(0, 0, 0);
    const b = new THREE.Vector3(20, 0, 0);
    const offPath = new THREE.Box3(
      new THREE.Vector3(1.32, 5, -0.05),
      new THREE.Vector3(1.42, 5.2, 0.05),
    );
    expect(intersectsSegment(a, b, 0.4, [offPath])).toBeNull();
  });
});

describe('web range matches the rope constraint', () => {
  it('never selects an anchor farther than the rope can represent', () => {
    const origin = new THREE.Vector3(0, 0, 0);
    const aim = new THREE.Vector3(0, 1, 0);
    const far = new THREE.Vector3(0, MAX_ROPE_LENGTH + 6, 0);
    const near = new THREE.Vector3(0, MAX_ROPE_LENGTH - 4, 0);
    expect(findBestAnchor(origin, aim, [far], MAX_ROPE_LENGTH)).toBeNull();
    expect(findBestAnchor(origin, aim, [near], MAX_ROPE_LENGTH)).not.toBeNull();
  });

  it('clamps an attached rope to the maximum length', () => {
    const ctl = newController();
    ctl.attachWeb(new THREE.Vector3(0, 40, 0));
    expect(ctl.swing.ropeLength).toBe(MAX_ROPE_LENGTH);
  });
});

describe('mouse input gate (pointer-lock fallback)', () => {
  it('keeps web/reel usable when pointer lock is unavailable', () => {
    expect(canUseMouseActions(false, true)).toBe(true); // fallback drag-look
    expect(canUseMouseActions(false, false)).toBe(false); // lock available, not held yet
    expect(canUseMouseActions(true, false)).toBe(true); // normal pointer lock
  });
});

describe('variable jump height (jump cut)', () => {
  const apex = (held) => {
    const ctl = newController();
    ctl.grounded = true;
    let maxY = ctl.position.y;
    for (let i = 0; i < 120; i += 1) {
      ctl.update(1 / 60, input({ jumpPressed: i === 0, jumpHeld: held }), world());
      maxY = Math.max(maxY, ctl.position.y);
    }
    return maxY;
  };

  it('holding Space keeps the full jump, tapping gives a shorter hop', () => {
    const full = apex(true);
    const short = apex(false);
    expect(full).toBeGreaterThan(short + 0.5);
    expect(short).toBeGreaterThan(0.5); // still a real hop, not a dead jump
  });
});

describe('anchor aim assist', () => {
  it('requires a meaningful climb above the spider', () => {
    const origin = new THREE.Vector3(0, 0, 0);
    const aim = new THREE.Vector3(0, 0, -1);
    expect(findBestAnchor(origin, aim, [new THREE.Vector3(0, 0.4, -4)])).toBeNull();
    expect(findBestAnchor(origin, aim, [new THREE.Vector3(0, 3, -4)])).not.toBeNull();
  });
});

describe('perfect release / Flow chain', () => {
  const swingAt = (ctl) => ctl.attachWeb(new THREE.Vector3(0, 12, 0));

  it('recognises only a fast, level swing as the perfect window', () => {
    const ctl = newController();
    ctl.position.set(0, 6, 0);
    swingAt(ctl);
    ctl.velocity.set(12, 0, 0);
    expect(ctl.isPerfectWindow()).toBe(true);
    ctl.velocity.set(3, 10, 0); // steep: not the window
    expect(ctl.isPerfectWindow()).toBe(false);
    ctl.velocity.set(4, 0, 0); // level but too slow
    expect(ctl.isPerfectWindow()).toBe(false);
    ctl.releaseWeb(false);
    expect(ctl.isPerfectWindow()).toBe(false); // nothing attached
  });

  it('chains perfect player releases and boosts horizontal momentum', () => {
    const ctl = newController();
    ctl.position.set(0, 6, 0);
    swingAt(ctl);
    ctl.velocity.set(10, 0, 0);
    ctl.releaseWeb(false, true);
    expect(ctl.events.perfect).toBe(1);
    expect(ctl.flow).toBe(1);
    const firstSpeed = ctl.velocity.x;
    expect(firstSpeed).toBeGreaterThan(10);
    swingAt(ctl);
    ctl.velocity.set(10, 0, 0);
    ctl.releaseWeb(false, true);
    expect(ctl.events.perfect).toBe(2);
    expect(ctl.velocity.x).toBeGreaterThan(firstSpeed); // stronger at ×2
  });

  it('breaks the chain on a botched release, landing, or scripted release', () => {
    const ctl = newController();
    ctl.position.set(0, 6, 0);
    swingAt(ctl);
    ctl.velocity.set(10, 0, 0);
    ctl.releaseWeb(false, true);
    expect(ctl.flow).toBe(1);

    // Botched release: slow and steep.
    swingAt(ctl);
    ctl.velocity.set(1, 12, 0);
    ctl.releaseWeb(false, true);
    expect(ctl.flow).toBe(0);

    // Rebuild, then touch the ground.
    swingAt(ctl);
    ctl.velocity.set(10, 0, 0);
    ctl.releaseWeb(false, true);
    expect(ctl.flow).toBe(1);
    ctl.position.set(0, 0.9, 0);
    ctl.grounded = true;
    const ground = new THREE.Box3(new THREE.Vector3(-5, 0, -5), new THREE.Vector3(5, 1, 5));
    ground.kind = 'solid';
    ctl.update(1 / 60, input(), world([ground]));
    expect(ctl.flow).toBe(0);

    // Scripted releases (pause/damage) never extend the chain.
    swingAt(ctl);
    ctl.velocity.set(10, 0, 0);
    ctl.releaseWeb(false, true);
    expect(ctl.flow).toBe(1);
    swingAt(ctl);
    ctl.velocity.set(10, 0, 0);
    ctl.releaseWeb(false);
    expect(ctl.flow).toBe(1);
    ctl.clearEvents();
    expect(ctl.events.perfect).toBe(0);
  });

  it('dew collected mid-chain extends the window, but cannot start one', () => {
    const ctl = newController();
    ctl.position.set(0, 6, 0);
    swingAt(ctl);
    ctl.velocity.set(10, 0, 0);
    ctl.releaseWeb(false, true);
    const before = ctl.flowTimer;
    ctl.extendFlow(1.5);
    expect(ctl.flowTimer).toBeGreaterThan(before);
    ctl.breakFlow();
    ctl.extendFlow(1.5);
    expect(ctl.flowTimer).toBe(0);
  });
});

describe('bounce pads', () => {
  const pad = () => {
    const box = new THREE.Box3(new THREE.Vector3(-2, 0, -2), new THREE.Vector3(2, 1, 2));
    box.kind = 'bounce';
    box.strength = 14;
    return box;
  };

  it('bounces on side contact instead of acting as a wall', () => {
    const pos = new THREE.Vector3(0, 0.2, 2.2); // beside the dome, feet low
    const vel = new THREE.Vector3(0, 0, -5); // walking into it
    const res = resolveCollisions(pos, vel, [pad()]);
    expect(res.bounce).toBe(14);
    expect(res.grounded).toBe(false);
  });

  it('still catches a spider dropping from above', () => {
    const pos = new THREE.Vector3(0, 0.9, 0); // feet just above the top
    const vel = new THREE.Vector3(0, -5, 0);
    const res = resolveCollisions(pos, vel, [pad()]);
    expect(res.grounded).toBe(true);
    expect(res.bounce).toBe(14);
  });
});

describe('spider character', () => {
  const ensureDocument = () => {
    if (globalThis.document) return;
    globalThis.document = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({
          createLinearGradient: () => ({ addColorStop() {} }),
          fillRect() {},
          beginPath() {},
          ellipse() {},
          fill() {},
        }),
      }),
      addEventListener() {},
      pointerLockElement: null,
    };
  };
  const spiderState = (over = {}) => ({
    mode: 'idle',
    speed: 0,
    velocity: new THREE.Vector3(),
    tension: 0,
    grounded: true,
    ...over,
  });

  it('front legs reach toward the web while swinging', async () => {
    ensureDocument();
    const { Spider } = await import('../src/player/Spider.js');
    const spider = new Spider();
    spider.update(1 / 60, spiderState({ mode: 'swing', grounded: false, anchor: null }));
    const neutral = spider.legs[0].footPos.y;
    spider.update(1 / 60, spiderState({ mode: 'swing', grounded: false, anchor: new THREE.Vector3(0, 10, 0) }));
    expect(spider.legs[0].footPos.y).toBeGreaterThan(neutral);
    expect(spider.legs[1].footPos.y).toBeGreaterThan(0.5);
  });

  it('leans into turns', async () => {
    ensureDocument();
    const { Spider } = await import('../src/player/Spider.js');
    const spider = new Spider();
    for (let i = 0; i < 10; i++) spider.update(1 / 60, spiderState({ turn: 5 }));
    expect(spider.body.rotation.z).toBeLessThan(-0.01);
  });

  it('eases stance feet down but snaps step-ups', async () => {
    ensureDocument();
    const { Spider } = await import('../src/player/Spider.js');
    const spider = new Spider();
    const plants = (v) => new Array(8).fill(v);
    spider.update(1 / 60, spiderState({ mode: 'walk', speed: 3, footPlantY: plants(0) }));
    const atZero = spider.legs[0].plantY;
    spider.update(1 / 60, spiderState({ mode: 'walk', speed: 3, footPlantY: plants(-0.5) }));
    const eased = spider.legs[0].plantY;
    expect(eased).toBeLessThan(atZero);
    expect(eased).toBeGreaterThan(-0.5); // eased, not snapped
    spider.update(1 / 60, spiderState({ mode: 'walk', speed: 3, footPlantY: plants(1.0) }));
    expect(spider.legs[0].plantY).toBeGreaterThan(eased); // step-up snaps
  });
});
