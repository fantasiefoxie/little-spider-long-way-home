// Little Spider — The Long Way Home
// Deterministic, data-driven stage generation for all 100 stages.
//
// Coordinate convention: each stage starts near the origin and progresses
// toward -Z; +Y is up. Platform positions are box centres, so a platform's
// top surface is at position[1] + size[1] / 2. Every platform uses a
// thickness of SY so centre-Y differences equal top-surface differences.

export const TOTAL_STAGES = 100;

const SY = 0.8;

export const REGIONS = [
  {
    index: 1,
    name: 'The Garden Edge',
    tagline: 'Where the long way home begins',
    theme: {
      skyColor: 0x9fd8f0,
      fogColor: 0xcfe8dd,
      fogNear: 35,
      fogFar: 110,
      sunColor: 0xffe8b3,
      sunIntensity: 1.35,
      ambientIntensity: 0.55,
      hemisphereSky: 0xbfe3ff,
      hemisphereGround: 0x7a9a5a,
      timeOfDay: 'morning',
      waterColor: 0x6fb7d6,
      grassTint: 0x7fbf5a,
      trunkTint: 0x8a5f3c,
      canopyTint: 0x5da24c,
      accentColor: 0xffd166,
    },
  },
  {
    index: 2,
    name: 'The Mushroom Grove',
    tagline: 'Soft caps and springy surprises',
    theme: {
      skyColor: 0xbfe3c0,
      fogColor: 0xd8ecc8,
      fogNear: 30,
      fogFar: 95,
      sunColor: 0xffd9a0,
      sunIntensity: 1.25,
      ambientIntensity: 0.5,
      hemisphereSky: 0xd6f2cf,
      hemisphereGround: 0x6a7a4a,
      timeOfDay: 'warm morning',
      waterColor: 0x7fc4b8,
      grassTint: 0x86b95e,
      trunkTint: 0x7a5230,
      canopyTint: 0x4e8f4a,
      accentColor: 0xff8c69,
    },
  },
  {
    index: 3,
    name: 'The Deep Forest',
    tagline: 'Green shade and long swings',
    theme: {
      skyColor: 0x6fa287,
      fogColor: 0x8fbc9a,
      fogNear: 22,
      fogFar: 70,
      sunColor: 0xcfe8b8,
      sunIntensity: 0.95,
      ambientIntensity: 0.38,
      hemisphereSky: 0x8fc9a8,
      hemisphereGround: 0x2f4a2e,
      timeOfDay: 'forest shade',
      waterColor: 0x4f9a8a,
      grassTint: 0x4d8f43,
      trunkTint: 0x5e4230,
      canopyTint: 0x2f6b35,
      accentColor: 0xa8e063,
    },
  },
  {
    index: 4,
    name: 'The Fallen Woods',
    tagline: 'Amber light on old timber',
    theme: {
      skyColor: 0xf2c078,
      fogColor: 0xecc898,
      fogNear: 28,
      fogFar: 85,
      sunColor: 0xffb45e,
      sunIntensity: 1.3,
      ambientIntensity: 0.45,
      hemisphereSky: 0xffd9a8,
      hemisphereGround: 0x8a6a3e,
      timeOfDay: 'amber afternoon',
      waterColor: 0x7fb3a8,
      grassTint: 0xa8a04e,
      trunkTint: 0x8a5a34,
      canopyTint: 0xb07a35,
      accentColor: 0xff8c42,
    },
  },
  {
    index: 5,
    name: 'The Streamlands',
    tagline: 'Bright water below, brave leaps above',
    theme: {
      skyColor: 0x7ec8f7,
      fogColor: 0xbfe3f5,
      fogNear: 40,
      fogFar: 120,
      sunColor: 0xffffff,
      sunIntensity: 1.5,
      ambientIntensity: 0.6,
      hemisphereSky: 0xbfe8ff,
      hemisphereGround: 0x6a9a7a,
      timeOfDay: 'midday',
      waterColor: 0x3fa7d6,
      grassTint: 0x6fc46a,
      trunkTint: 0x7a5a3c,
      canopyTint: 0x4da653,
      accentColor: 0x4dd0e1,
    },
  },
  {
    index: 6,
    name: 'The Twilight Forest',
    tagline: 'Purple dusk and glowing caps',
    theme: {
      skyColor: 0x3b2d5c,
      fogColor: 0x5a4a7a,
      fogNear: 12,
      fogFar: 52,
      sunColor: 0xb48ce0,
      sunIntensity: 0.65,
      ambientIntensity: 0.28,
      hemisphereSky: 0x7a6ab8,
      hemisphereGround: 0x2e2440,
      timeOfDay: 'dusk',
      waterColor: 0x5a6ab8,
      grassTint: 0x4a7a68,
      trunkTint: 0x4a3548,
      canopyTint: 0x3a4a6a,
      accentColor: 0xc77dff,
    },
  },
  {
    index: 7,
    name: 'The Ancient Forest',
    tagline: 'Old roots, gold light, high climbs',
    theme: {
      skyColor: 0x86b98a,
      fogColor: 0xa8c09a,
      fogNear: 26,
      fogFar: 80,
      sunColor: 0xffe0a0,
      sunIntensity: 1.1,
      ambientIntensity: 0.42,
      hemisphereSky: 0xa8c898,
      hemisphereGround: 0x3e5230,
      timeOfDay: 'ancient day',
      waterColor: 0x5a9a8a,
      grassTint: 0x5a8a42,
      trunkTint: 0x6a4a2e,
      canopyTint: 0x2e5c2e,
      accentColor: 0xd4af37,
    },
  },
  {
    index: 8,
    name: 'The Wild Canopy',
    tagline: 'High leaves and a restless wind',
    theme: {
      skyColor: 0x6ec6ff,
      fogColor: 0xcfeefc,
      fogNear: 55,
      fogFar: 160,
      sunColor: 0xffffff,
      sunIntensity: 1.6,
      ambientIntensity: 0.65,
      hemisphereSky: 0xcfeaff,
      hemisphereGround: 0x7ab86a,
      timeOfDay: 'bright midday',
      waterColor: 0x57bfe8,
      grassTint: 0x7ac74f,
      trunkTint: 0x8a623e,
      canopyTint: 0x53a84b,
      accentColor: 0xffeb3b,
    },
  },
  {
    index: 9,
    name: 'The Forest Boundary',
    tagline: 'Fences, planks and late sunlight',
    theme: {
      skyColor: 0xf7b267,
      fogColor: 0xf2cf9e,
      fogNear: 32,
      fogFar: 95,
      sunColor: 0xffa95e,
      sunIntensity: 1.3,
      ambientIntensity: 0.5,
      hemisphereSky: 0xffd9a8,
      hemisphereGround: 0x8a7a4a,
      timeOfDay: 'late afternoon',
      waterColor: 0x6fb3c8,
      grassTint: 0x9aa854,
      trunkTint: 0x7a5636,
      canopyTint: 0x6a8a3e,
      accentColor: 0xff7b54,
    },
  },
  {
    index: 10,
    name: 'The Way Home',
    tagline: 'Golden evening, nearly there',
    theme: {
      skyColor: 0xf7a95c,
      fogColor: 0xf5c98a,
      fogNear: 30,
      fogFar: 100,
      sunColor: 0xffc46b,
      sunIntensity: 1.45,
      ambientIntensity: 0.5,
      hemisphereSky: 0xffe0b3,
      hemisphereGround: 0x9a7a44,
      timeOfDay: 'golden evening',
      waterColor: 0x8ac8d8,
      grassTint: 0xb0a85a,
      trunkTint: 0x8a5f3c,
      canopyTint: 0x7a9a3e,
      accentColor: 0xffb347,
    },
  },
];

// ---------------------------------------------------------------------------
// Small deterministic helpers
// ---------------------------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

function round2(value) {
  return Math.round(value * 100) / 100;
}

function normalizeStageId(stageId) {
  const n = Number(stageId);
  if (!Number.isFinite(n)) {
    throw new TypeError('stageId must be a finite number');
  }
  return clamp(Math.round(n), 1, TOTAL_STAGES);
}

export function getRegionIndexForStage(stageId) {
  const id = normalizeStageId(stageId);
  return Math.floor((id - 1) / 10) + 1;
}

export function getRegionForStage(stageId) {
  const region = REGIONS[getRegionIndexForStage(stageId) - 1];
  // Return a copy so callers can never mutate the shared REGIONS entries.
  return { ...region, theme: { ...region.theme } };
}

// ---------------------------------------------------------------------------
// Region flavour tables (indexed by regionIndex - 1)
// ---------------------------------------------------------------------------

const REGION_PLATFORM_KINDS = [
  ['log', 'rock', 'leaf'],
  ['mushroom', 'log', 'mushroom', 'rock', 'mushroom'],
  ['log', 'stone', 'log', 'stone'],
  ['log', 'plank', 'plank', 'log'],
  ['stone', 'log', 'stone', 'log'],
  ['stone', 'mushroom', 'stone', 'mushroom'],
  ['stone', 'log', 'stone', 'log'],
  ['leaf', 'plank', 'leaf', 'plank'],
  ['plank', 'stone', 'plank', 'stone'],
  ['plank', 'log', 'leaf', 'stone', 'mushroom'],
];

const REGION_BASE_TOP = [2.0, 3.0, 3.4, 3.0, 5.8, 3.4, 4.2, 9.0, 3.4, 3.0];
const REGION_MIN_TOP = [1.6, 1.8, 1.8, 1.8, 5.0, 2.0, 2.2, 7.0, 1.8, 1.8];
const REGION_MAX_TOP = [4.5, 6.5, 7.5, 6.5, 9.0, 7.0, 10.5, 13.5, 7.0, 6.5];
// Edge-to-edge gap ceilings per region; region 1 is capped at 6 and the
// final region reaches 15.
const REGION_MAX_GAP = [6, 7.5, 9, 10, 11, 12, 13, 14, 15, 15];

const NAME_PARTS = [
  {
    adjectives: ['Gentle', 'Sunny', 'Tiny', 'Morning', 'Dewy', 'Clover', 'Petal', 'Bumbly'],
    nouns: ['Meadow', 'Garden', 'Hollow', 'Crossing', 'Path', 'Bank', 'Nook', 'Steps'],
  },
  {
    adjectives: ['Spore', 'Lantern', 'Glimmer', 'Velvet', 'Toadstool', 'Firefly', 'Mooncap', 'Drowsy'],
    nouns: ['Hollow', 'Grove', 'Ring', 'Shade', 'Grotto', 'Clearing', 'Nook', 'Trail'],
  },
  {
    adjectives: ['Deep', 'Shadow', 'Fern', 'Mossy', 'Whispering', 'Elder', 'Bramble', 'Hidden'],
    nouns: ['Hollow', 'Thicket', 'Den', 'Gloom', 'Trail', 'Grotto', 'Shade', 'Crossing'],
  },
  {
    adjectives: ['Fallen', 'Amber', 'Autumn', 'Timber', 'Splintered', 'Rustling', 'Weathered', 'Honeyed'],
    nouns: ['Crossing', 'Clearing', 'Hollow', 'Path', 'Trail', 'Bank', 'Grove', 'Steps'],
  },
  {
    adjectives: ['Sparkling', 'Silver', 'Rippling', 'Bright', 'Babbling', 'Glass-clear', 'Sunlit', 'Rushing'],
    nouns: ['Crossing', 'Bank', 'Ford', 'Shallows', 'Trail', 'Hollow', 'Meadow', 'Steps'],
  },
  {
    adjectives: ['Twilight', 'Violet', 'Moonlit', 'Glowing', 'Dusky', 'Starlit', 'Hushed', 'Ember'],
    nouns: ['Hollow', 'Grove', 'Shade', 'Clearing', 'Grotto', 'Trail', 'Ring', 'Nook'],
  },
  {
    adjectives: ['Ancient', 'Elder', 'Goldenroot', 'Titan', 'Primeval', 'Sacred', 'Long-rooted', 'Sovereign'],
    nouns: ['Hollow', 'Grove', 'Clearing', 'Thicket', 'Trail', 'Grotto', 'Shade', 'Crossing'],
  },
  {
    adjectives: ['Windy', 'Sky-high', 'Sunlit', 'Cloud-kissed', 'Lofty', 'Roaming', 'Bright', 'Singing'],
    nouns: ['Canopy', 'Crossing', 'Trail', 'Clearing', 'Perch', 'Lookout', 'Path', 'Hollow'],
  },
  {
    adjectives: ['Fencepost', 'Boundary', 'Orchard', 'Dusty', 'Late-light', 'Hedgerow', 'Weathered', 'Golden'],
    nouns: ['Crossing', 'Path', 'Trail', 'Hollow', 'Clearing', 'Lane', 'Bank', 'Steps'],
  },
  {
    adjectives: ['Homeward', 'Golden', 'Porchlight', 'Hearthside', 'Welcome', 'Sunset', 'Fireside', 'Near-home'],
    nouns: ['Lane', 'Threshold', 'Path', 'Trail', 'Welcome', 'Garden', 'Steps', 'Hollow'],
  },
];

function stageName(id, regionIndex) {
  if (id === 1) return 'Stage 1 — First Steps';
  if (id === TOTAL_STAGES) return 'Stage 100 — Home at Last';
  const localIndex = id - (regionIndex - 1) * 10; // 1..10 within the region
  const parts = NAME_PARTS[regionIndex - 1];
  const combos = [];
  for (const adjective of parts.adjectives) {
    for (const noun of parts.nouns) {
      combos.push(`${adjective} ${noun}`);
    }
  }
  // Deterministically shuffle with a region-only seed, then take this
  // stage's slot: names are unique within a region and stable per id.
  const rng = mulberry32((regionIndex * 7919 + 12345) >>> 0);
  for (let i = combos.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = combos[i];
    combos[i] = combos[j];
    combos[j] = tmp;
  }
  return `Stage ${id} — ${combos[localIndex - 1]}`;
}

// ---------------------------------------------------------------------------
// Stage 1: hand-tuned tutorial
// ---------------------------------------------------------------------------

function buildTutorialStage() {
  const region = REGIONS[0];
  const platforms = [
    { position: [0, 1.6, 0], size: [2.8, SY, 4.4], kind: 'log', rotY: 0 },
    { position: [0.7, 2.1, -7.7], size: [3.4, SY, 4.0], kind: 'rock', rotY: 0.04 },
    { position: [-0.7, 2.5, -16.3], size: [4.2, SY, 4.2], kind: 'leaf', rotY: -0.04 },
    { position: [0, 2.8, -25.6], size: [3.0, SY, 4.4], kind: 'log', rotY: 0 },
  ];
  const anchors = [
    { position: [0.35, 10.1, -3.95] },
    { position: [0, 11.0, -11.95] },
    { position: [-0.35, 10.8, -20.9] },
  ];
  const collectibles = [
    { position: [0.3, 3.3, -3.95], kind: 'dew' },
    { position: [0, 3.6, -11.95], kind: 'dew' },
    { position: [-0.3, 3.9, -20.9], kind: 'dew' },
  ];
  const goal = { position: [0, 3.2, -25.6] };
  return {
    id: 1,
    name: 'Stage 1 — First Steps',
    regionIndex: 1,
    regionName: region.name,
    difficulty: 1,
    start: { position: [0, 2.0, 1.0], yaw: 0 },
    goal,
    checkpoints: [],
    platforms,
    anchors,
    hazards: [],
    bouncePads: [],
    collectibles,
    wind: { x: 0, z: 0 },
    length: Math.abs(goal.position[2]),
    theme: { ...region.theme },
  };
}

// ---------------------------------------------------------------------------
// Generic deterministic generation (stages 2..100)
// ---------------------------------------------------------------------------

function platformSizeForKind(rng, kind) {
  switch (kind) {
    case 'log':
      return [randRange(rng, 2.4, 3.2), randRange(rng, 3.6, 5.2)];
    case 'rock':
      return [randRange(rng, 3.0, 4.4), randRange(rng, 3.0, 4.4)];
    case 'mushroom':
      return [randRange(rng, 3.4, 4.6), randRange(rng, 3.4, 4.6)];
    case 'leaf':
      return [randRange(rng, 3.8, 5.2), randRange(rng, 3.4, 4.8)];
    case 'plank':
      return [randRange(rng, 2.2, 3.0), randRange(rng, 3.8, 5.4)];
    case 'stone':
      return [randRange(rng, 3.0, 4.2), randRange(rng, 3.0, 4.2)];
    case 'porch':
      return [randRange(rng, 5.0, 6.0), randRange(rng, 5.0, 6.0)];
    default:
      return [randRange(rng, 3.0, 4.0), randRange(rng, 3.0, 4.0)];
  }
}

export function getStageData(stageId) {
  const id = normalizeStageId(stageId);
  if (id === 1) return buildTutorialStage();

  const regionIndex = getRegionIndexForStage(id);
  const region = REGIONS[regionIndex - 1];
  const t = (id - 1) / (TOTAL_STAGES - 1); // 0..1 overall progression
  const difficulty = clamp(Math.round(1 + t * 9), 1, 10);

  const rng = mulberry32((Math.imul(id, 2654435761) ^ Math.imul(regionIndex, 40503)) >>> 0);

  // Platform chain ------------------------------------------------------
  const platformCount = clamp(5 + Math.floor(t * 7) + randInt(rng, 0, 2), 5, 14);
  const gapMin = 3 + t * 4.5;
  const gapMax = Math.min(REGION_MAX_GAP[regionIndex - 1], 6 + t * 9);
  const stepMaxY =
    regionIndex === 8 ? 3.6 : regionIndex === 7 ? 2.4 : Math.min(2.3, 1.1 + t * 1.2);
  const minTop = REGION_MIN_TOP[regionIndex - 1];
  const maxTop = REGION_MAX_TOP[regionIndex - 1];
  const kindPool = REGION_PLATFORM_KINDS[regionIndex - 1];

  const platforms = [];
  const rawX = [];
  let x = 0;
  let top = REGION_BASE_TOP[regionIndex - 1] + randRange(rng, -0.3, 0.5);
  let previousKind = null;

  for (let i = 0; i < platformCount; i += 1) {
    const isLast = i === platformCount - 1;
    let kind;
    if (isLast && regionIndex === 10) {
      kind = 'porch';
    } else {
      kind = kindPool[Math.floor(rng() * kindPool.length)];
      if (kind === previousKind && kindPool.length > 1) {
        const poolIndex = kindPool.indexOf(kind);
        kind = kindPool[(poolIndex + 1) % kindPool.length];
      }
    }
    previousKind = kind;

    const [sx, sz] = platformSizeForKind(rng, kind);

    let z;
    if (i === 0) {
      z = 0;
    } else {
      const prev = platforms[i - 1];
      const gap = randRange(rng, gapMin, gapMax);
      z = prev.position[2] - prev.size[2] / 2 - gap - sz / 2;
    }

    if (i > 0) {
      const xStepMax = 1.0 + t * 0.8;
      x = clamp(x + randRange(rng, -xStepMax, xStepMax), -7, 7);
      const deltaY = randRange(rng, -stepMaxY, stepMaxY);
      top = clamp(top + deltaY, minTop, maxTop);
    }
    rawX.push(x);

    platforms.push({
      position: [x, top - SY / 2, z],
      size: [sx, SY, sz],
      kind,
      rotY: kind === 'porch' ? 0 : randRange(rng, -0.14, 0.14),
    });
  }

  // Lateral drift: pull the raw random walk smoothly back toward 0 so the
  // goal platform finishes near the centre line.
  for (let i = 0; i < platforms.length; i += 1) {
    const p = i / Math.max(1, platforms.length - 1);
    const smooth = p * p * (3 - 2 * p);
    platforms[i].position[0] = clamp(rawX[i], -7, 7) * (1 - 0.85 * smooth);
  }

  const topOf = (platform) => platform.position[1] + platform.size[1] / 2;

  // Anchors: at least one above every gap, plus a second candidate on
  // some harder / wider gaps. Lifts are measured from platform centres;
  // because SY is uniform this also keeps the lift above top surfaces
  // inside the required 7..13 band.
  const anchorLiftMin = 7.6 + (difficulty - 1) * 0.28;
  const anchorLiftMax = Math.min(12.6, anchorLiftMin + 2.4);
  const anchors = [];
  const gapAnchors = []; // first anchor per gap, reused for collectibles
  const gaps = []; // { a, b, edgeA, edgeB, midX, midZ, width }

  for (let i = 1; i < platforms.length; i += 1) {
    const a = platforms[i - 1];
    const b = platforms[i];
    const edgeA = a.position[2] - a.size[2] / 2;
    const edgeB = b.position[2] + b.size[2] / 2;
    const width = edgeA - edgeB;
    const midX = (a.position[0] + b.position[0]) / 2;
    const midZ = (edgeA + edgeB) / 2;
    const baseY = Math.max(a.position[1], b.position[1]);
    gaps.push({ a, b, edgeA, edgeB, midX, midZ, width });

    const anchor = {
      position: [
        midX + randRange(rng, -2.5, 2.5),
        baseY + randRange(rng, anchorLiftMin, anchorLiftMax),
        midZ,
      ],
    };
    anchors.push(anchor);
    gapAnchors.push(anchor);

    const wantsSecond =
      width > 8 || (difficulty >= 6 && rng() < 0.35) || (width > 6.5 && rng() < 0.25);
    if (wantsSecond) {
      anchors.push({
        position: [
          midX + randRange(rng, -2.5, 2.5),
          baseY + randRange(rng, anchorLiftMin, anchorLiftMax),
          midZ + (rng() < 0.5 ? -1 : 1) * width * randRange(rng, 0.12, 0.22),
        ],
      });
    }
  }

  // Collectibles: 3..6 per stage, ~70% over gaps on swing arcs.
  const collectibleCount = randInt(rng, 3, 6);
  const overGapCount = Math.round(collectibleCount * 0.7);
  const collectibles = [];
  const pickCollectibleKind = () => {
    const r = rng();
    if (r < 0.7) return 'dew';
    if (r < 0.85) return 'berry';
    return 'seed';
  };

  const gapPool = gaps.map((_, index) => index);
  for (let c = 0; c < overGapCount; c += 1) {
    let gapIndex;
    if (gapPool.length > 0) {
      gapIndex = gapPool.splice(Math.floor(rng() * gapPool.length), 1)[0];
    } else {
      gapIndex = Math.floor(rng() * gaps.length);
    }
    const gap = gaps[gapIndex];
    const along = randRange(rng, 0.25, 0.75);
    const lowTop = Math.min(topOf(gap.a), topOf(gap.b));
    const highTop = Math.max(topOf(gap.a), topOf(gap.b));
    let y = lowTop + 0.9 + rng() * ((highTop - lowTop) + 1.2);
    y = Math.min(y, gapAnchors[gapIndex].position[1] - 2.0);
    collectibles.push({
      position: [
        lerp(gap.a.position[0], gap.b.position[0], along) + randRange(rng, -0.8, 0.8),
        y,
        lerp(gap.edgeA, gap.edgeB, along),
      ],
      kind: pickCollectibleKind(),
    });
  }
  for (let c = overGapCount; c < collectibleCount; c += 1) {
    const platform = platforms[Math.floor(rng() * platforms.length)];
    collectibles.push({
      position: [
        platform.position[0] + randRange(rng, -1, 1) * Math.max(0, platform.size[0] / 2 - 0.6),
        topOf(platform) + 1.3,
        platform.position[2] + randRange(rng, -1, 1) * Math.max(0, platform.size[2] / 2 - 0.6),
      ],
      kind: pickCollectibleKind(),
    });
  }

  // Hazards ---------------------------------------------------------------
  const hazards = [];
  if (regionIndex === 5) {
    // Water below most gaps, on a low plane well under the platforms.
    const waterGaps = new Set();
    gaps.forEach((gap, index) => {
      if (rng() < 0.85) waterGaps.add(index);
    });
    const wanted = Math.ceil(gaps.length * 0.6);
    for (let index = 0; waterGaps.size < wanted && index < gaps.length; index += 1) {
      waterGaps.add(index);
    }
    for (const index of waterGaps) {
      const gap = gaps[index];
      hazards.push({
        position: [gap.midX, 0.45, gap.midZ],
        size: [gap.width + 6, 0.9, gap.width + 3],
        kind: 'water',
      });
    }
  }
  if (regionIndex === 4 || regionIndex === 6) {
    // Thorns tucked at platform corners/edges, never on landing centres.
    for (let i = 1; i < platforms.length - 1; i += 1) {
      if (rng() >= 0.22) continue;
      const platform = platforms[i];
      const signX = rng() < 0.5 ? -1 : 1;
      const signZ = rng() < 0.5 ? -1 : 1;
      hazards.push({
        position: [
          platform.position[0] + signX * (platform.size[0] / 2 - 0.55),
          topOf(platform) + 0.25,
          platform.position[2] + signZ * (platform.size[2] / 2 - 0.55),
        ],
        size: [1.15, 0.5, 1.15],
        kind: 'thorns',
      });
    }
  }

  // Bounce pads (regions 2, 6, 10 only) ------------------------------------
  const bouncePads = [];
  if (regionIndex === 2 || regionIndex === 6 || regionIndex === 10) {
    for (let i = 1; i < platforms.length - 1; i += 1) {
      if (rng() >= 0.3) continue;
      const platform = platforms[i];
      bouncePads.push({
        position: [
          platform.position[0] + randRange(rng, -0.25, 0.25) * platform.size[0],
          topOf(platform) + 0.15,
          platform.position[2] + randRange(rng, -0.25, 0.25) * platform.size[2],
        ],
        size: [1.7, 0.3, 1.7],
        strength: randInt(rng, 13, 18),
      });
    }
    if (bouncePads.length === 0 && platforms.length > 2) {
      const platform = platforms[Math.floor(platforms.length / 2)];
      bouncePads.push({
        position: [platform.position[0], topOf(platform) + 0.15, platform.position[2]],
        size: [1.7, 0.3, 1.7],
        strength: randInt(rng, 13, 18),
      });
    }
  }

  // Checkpoints -------------------------------------------------------------
  const checkpoints = [];
  let checkpointCount = 0;
  if (regionIndex === 2) checkpointCount = 1;
  else if (regionIndex >= 3 && regionIndex <= 5) checkpointCount = 1;
  else if (regionIndex >= 6) checkpointCount = platforms.length >= 9 ? 2 : 1;

  if (checkpointCount > 0 && platforms.length > 2) {
    const picks =
      checkpointCount === 1
        ? [Math.floor(platforms.length / 2)]
        : [Math.floor(platforms.length / 3), Math.floor((2 * platforms.length) / 3)];
    for (const platformIndex of picks) {
      const clampedIndex = clamp(platformIndex, 1, platforms.length - 2);
      const platform = platforms[clampedIndex];
      checkpoints.push({
        position: [platform.position[0], topOf(platform), platform.position[2]],
      });
    }
  }

  // Start / goal / wind -------------------------------------------------------
  const first = platforms[0];
  const last = platforms[platforms.length - 1];
  const start = {
    position: [first.position[0], topOf(first), first.position[2] + first.size[2] / 4],
    yaw: 0,
  };
  const goal = {
    position: [last.position[0], topOf(last), last.position[2]],
  };

  let wind = { x: 0, z: 0 };
  if (regionIndex === 8) {
    wind = {
      x: round2((rng() < 0.5 ? -1 : 1) * randRange(rng, 1.2, 2.4)),
      z: round2(randRange(rng, -0.9, 0.9)),
    };
  } else if (regionIndex === 9) {
    wind = { x: round2(randRange(rng, -0.5, 0.5)), z: round2(randRange(rng, -0.3, 0.3)) };
  } else if (regionIndex === 10) {
    wind = { x: round2(randRange(rng, -0.3, 0.3)), z: 0 };
  }

  return {
    id,
    name: stageName(id, regionIndex),
    regionIndex,
    regionName: region.name,
    difficulty,
    start,
    goal,
    checkpoints,
    platforms,
    anchors,
    hazards,
    bouncePads,
    collectibles,
    wind,
    length: Math.abs(goal.position[2]),
    theme: { ...region.theme },
  };
}
