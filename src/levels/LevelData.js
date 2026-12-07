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
      timeOfDay: 'midday',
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
      timeOfDay: 'morning',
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
      timeOfDay: 'afternoon',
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
      timeOfDay: 'twilight',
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
      timeOfDay: 'afternoon',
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
      timeOfDay: 'midday',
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
      timeOfDay: 'evening',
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
      timeOfDay: 'evening',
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
    pattern: 'chain',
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

// Curated showcase stages (Quality Pass 03 Phase 5): forced traversal
// patterns, integrated into the pattern choice below so generation follows
// the forced pattern's own construction path (vertical steps, gauntlet gap
// widening, branch optional platforms). Stage 1 and stage 100 are untouched.
const SHOWCASE_PATTERNS = {
  10: 'branch',
  20: 'gauntlet',
  30: 'vertical',
  40: 'branch',
  50: 'gauntlet',
  60: 'branch',
  70: 'vertical',
  80: 'gauntlet',
  90: 'branch',
};

// Traversal pattern picker (Quality Pass 02). Weights are the target mix;
// eligibility gates use the file's 1-based regionIndex (1..10):
//   arc      regionIndex >= 2
//   vertical regionIndex >= 2
//   branch   regionIndex >= 2
//   gauntlet regionIndex >= 5
// Region 1 is always 'chain' (its stages are the gentle on-ramp, and stage 1
// is forced to 'chain' in buildTutorialStage above).
function pickTraversalPattern(rng, regionIndex, stageId) {
  // Showcase override: bypasses the eligibility gates above (e.g. branch in
  // region 1, gauntlet in region 2) but changes nothing else about the draw.
  if (SHOWCASE_PATTERNS[stageId]) return SHOWCASE_PATTERNS[stageId];
  if (regionIndex < 2) return 'chain';
  const weighted = [
    ['chain', 45],
    ['arc', 20],
    ['vertical', 15],
    ['branch', 12],
  ];
  if (regionIndex >= 5) weighted.push(['gauntlet', 8]);
  const total = weighted.reduce((sum, [, weight]) => sum + weight, 0);
  // Stratified roll: the stage's slot within its region (0..9) picks a
  // decile stratum and the seeded draw jitters inside it, so the realised
  // mix tracks the target weights instead of wandering with plain rolls.
  const localIndex = (stageId - 1) % 10;
  let roll = ((localIndex + rng()) / 10) * total;
  for (const [name, weight] of weighted) {
    if (roll < weight) return name;
    roll -= weight;
  }
  return 'chain';
}

function shuffledIndices(rng, indices) {
  const result = [...indices];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

// Curated showcase kind remaps (Quality Pass 03 Phase 5). Main-chain
// platforms only (optional platforms are inserted later and never touched);
// sizes and positions are kept. All picks are deterministic and drawn from a
// dedicated seeded stream, so the main and pattern PRNG streams -- and thus
// every non-showcase stage layout -- are undisturbed. Records every remapped
// index in `remappedIndices` so moving-platform selection can avoid undoing
// a showcase kind, and returns a majority plan for stages 40/70 so the
// >=60% share can be re-checked after moving selection.
function applyShowcaseKindRemap(platforms, stageId, gauntletGapIndex, remappedIndices) {
  if (!SHOWCASE_PATTERNS[stageId]) return null;
  const rng = mulberry32((Math.imul(stageId, 2654435761) ^ 0x53484f57) >>> 0);
  const topOfPlatform = (platform) => platform.position[1] + platform.size[1] / 2;
  const candidates = platforms
    .map((_, index) => index)
    .filter((index) => platforms[index].kind !== 'porch');
  const setKind = (index, kind) => {
    if (index < 0 || index >= platforms.length) return;
    if (platforms[index].kind === 'porch') return;
    platforms[index].kind = kind;
    remappedIndices.add(index);
  };

  if (stageId === 10) {
    // The 3 largest main platforms (footprint area, lowest index wins ties).
    const byArea = [...candidates].sort((a, b) => {
      const areaA = platforms[a].size[0] * platforms[a].size[2];
      const areaB = platforms[b].size[0] * platforms[b].size[2];
      return areaB - areaA || a - b;
    });
    byArea.slice(0, 3).forEach((index) => setKind(index, 'mushroom'));
  } else if (stageId === 20 || stageId === 50 || stageId === 80) {
    // The two platforms flanking the gauntlet gap.
    const kind = stageId === 20 ? 'mushroom' : stageId === 50 ? 'stone' : 'plank';
    if (gauntletGapIndex >= 0) {
      setKind(gauntletGapIndex, kind);
      setKind(gauntletGapIndex + 1, kind);
    }
  } else if (stageId === 30) {
    // Tallest-top platforms (up to 3).
    const byTop = [...candidates].sort((a, b) => {
      const topDiff = topOfPlatform(platforms[b]) - topOfPlatform(platforms[a]);
      return topDiff || a - b;
    });
    byTop.slice(0, 3).forEach((index) => setKind(index, 'log'));
  } else if (stageId === 40 || stageId === 70) {
    // Majority (>=60% of main, seeded pick) to one kind.
    const kind = stageId === 40 ? 'log' : 'stone';
    const order = shuffledIndices(rng, candidates);
    const targetCount = Math.ceil(platforms.length * 0.6);
    order.slice(0, Math.min(targetCount, order.length)).forEach((index) => setKind(index, kind));
    return { kind, targetCount, order };
  } else if (stageId === 60) {
    // Up to 3 to mushroom (seeded pick).
    shuffledIndices(rng, candidates)
      .slice(0, 3)
      .forEach((index) => setKind(index, 'mushroom'));
  } else if (stageId === 90) {
    // Up to 3 to plank and 2 to stone (seeded pick, distinct platforms).
    const order = shuffledIndices(rng, candidates);
    order.slice(0, 3).forEach((index) => setKind(index, 'plank'));
    order.slice(3, 5).forEach((index) => setKind(index, 'stone'));
  }
  return null;
}

export function getStageData(stageId) {
  const id = normalizeStageId(stageId);
  if (id === 1) return buildTutorialStage();

  const regionIndex = getRegionIndexForStage(id);
  const region = REGIONS[regionIndex - 1];
  const t = (id - 1) / (TOTAL_STAGES - 1); // 0..1 overall progression
  const difficulty = clamp(Math.round(1 + t * 9), 1, 10);

  const rng = mulberry32((Math.imul(id, 2654435761) ^ Math.imul(regionIndex, 40503)) >>> 0);

  // Traversal pattern (Quality Pass 02): drawn from a separate PRNG stream
  // so pattern selection never perturbs the main generation stream — a
  // 'chain' stage keeps the exact pre-pattern layout.
  const patternRng = mulberry32(
    (Math.imul(id, 2654435761) ^ Math.imul(regionIndex, 40503) ^ 0x70617474) >>> 0,
  );
  const pattern = pickTraversalPattern(patternRng, regionIndex, id);
  let arcPhase = 0;
  let arcAmp = 0;
  if (pattern === 'arc') {
    arcPhase = randRange(patternRng, 0, Math.PI * 2);
    arcAmp = clamp(randRange(patternRng, 3, 5.4) + (regionIndex - 2) * 0.22, 3, 6);
  }

  // Platform chain ------------------------------------------------------
  const platformCount = clamp(5 + Math.floor(t * 7) + randInt(rng, 0, 2), 5, 14);

  // Pattern plans that depend on the chain length (patternRng stream only).
  let verticalSteps = null;
  if (pattern === 'vertical') {
    verticalSteps = [];
    let sign = patternRng() < 0.5 ? 1 : -1;
    for (let i = 1; i < platformCount; i += 1) {
      if (patternRng() < 0.38) sign = -sign; // sign runs, e.g. up, up, down
      verticalSteps.push(sign * randRange(patternRng, 1.8, 2.5));
    }
  }
  let gauntletGapIndex = -1;
  let gauntletTargetWidth = 0;
  let gauntletRestKind = 'leaf';
  let gauntletRestSize = 2.2;
  if (pattern === 'gauntlet') {
    gauntletTargetWidth = randRange(patternRng, 17, 22);
    gauntletGapIndex = randInt(patternRng, 1, Math.max(1, platformCount - 3));
    gauntletRestKind = patternRng() < 0.5 ? 'leaf' : 'stone';
    gauntletRestSize = randRange(patternRng, 2.0, 2.4);
  }
  let branchPlan = null;
  if (pattern === 'branch') {
    const optionalCount = randInt(patternRng, 1, 2);
    const eligibleGaps = [];
    for (let g = 1; g <= platformCount - 3; g += 1) eligibleGaps.push(g);
    const chosenGaps = [];
    while (chosenGaps.length < Math.min(optionalCount, eligibleGaps.length)) {
      const pick = Math.floor(patternRng() * eligibleGaps.length);
      chosenGaps.push(eligibleGaps.splice(pick, 1)[0]);
    }
    chosenGaps.sort((a, b) => a - b);
    branchPlan = chosenGaps.map((gapIndex) => ({
      gapIndex,
      collectibleCount: randInt(patternRng, 1, 2),
      sideSign: patternRng() < 0.5 ? -1 : 1,
      sideOffset: randRange(patternRng, 5, 8),
      nearerIsA: patternRng() < 0.5,
    }));
  }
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

  // Traversal-pattern transforms of the main chain (mutually exclusive).
  // Anchors / collectibles / hazards below are computed from the transformed
  // positions, so every derived placement rule stays as before.
  if (pattern === 'arc') {
    // x_i = sin(i*0.65 + phase) * amp, shifted by sin(phase)*amp so the
    // chain still starts at x = 0; the last two steps blend back to x ~ 0.
    const phaseOffset = Math.sin(arcPhase) * arcAmp;
    const arcXs = platforms.map((_, i) => {
      let xArc = Math.sin(i * 0.65 + arcPhase) * arcAmp - phaseOffset;
      xArc = clamp(xArc, -7, 7);
      if (i === platforms.length - 1) xArc = 0;
      else if (i === platforms.length - 2) xArc *= 0.45;
      return xArc;
    });
    // Floor the realised amplitude: a short chain can sample only a flat
    // stretch of the sine, so scale (shape preserved) up to the seeded amp.
    let arcMaxAbs = 0;
    for (let i = 0; i < arcXs.length - 1; i += 1) {
      arcMaxAbs = Math.max(arcMaxAbs, Math.abs(arcXs[i]));
    }
    const arcTarget = Math.max(2.8, arcAmp * 0.85);
    const arcScale = arcMaxAbs > 0.01 && arcMaxAbs < arcTarget ? arcTarget / arcMaxAbs : 1;
    platforms.forEach((platform, i) => {
      platform.position[0] = clamp(arcXs[i] * arcScale, -7, 7);
    });
  } else if (pattern === 'vertical' && verticalSteps) {
    const verticalStartTop = topOf(platforms[0]);
    const floorTop = Math.max(minTop, verticalStartTop - 3);
    let currentTop = verticalStartTop;
    for (let i = 1; i < platforms.length; i += 1) {
      let nextTop = currentTop + verticalSteps[i - 1];
      if (nextTop > maxTop) nextTop = currentTop - Math.abs(verticalSteps[i - 1]);
      if (nextTop < floorTop) nextTop = currentTop + Math.abs(verticalSteps[i - 1]);
      nextTop = clamp(nextTop, minTop, maxTop);
      platforms[i].position[1] = nextTop - SY / 2;
      currentTop = nextTop;
    }
  } else if (pattern === 'gauntlet' && gauntletGapIndex >= 0) {
    const gapA = platforms[gauntletGapIndex];
    const gapB = platforms[gauntletGapIndex + 1];
    const currentWidth =
      gapA.position[2] - gapA.size[2] / 2 - (gapB.position[2] + gapB.size[2] / 2);
    const widen = gauntletTargetWidth - currentWidth;
    if (widen > 0) {
      for (let i = gauntletGapIndex + 1; i < platforms.length; i += 1) {
        platforms[i].position[2] -= widen;
      }
    }
  }

  // Curated showcase kind remaps (Quality Pass 03 Phase 5): main chain only,
  // sizes/positions unchanged. Moving-platform selection is deferred until
  // after bounce pads are generated (below) so it can avoid pad platforms;
  // it draws from patternRng only, so deferring it perturbs no other stream.
  const showcaseRemapIndices = new Set();
  const showcaseMajorityPlan = applyShowcaseKindRemap(
    platforms,
    id,
    gauntletGapIndex,
    showcaseRemapIndices,
  );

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

    if (pattern === 'gauntlet' && i - 1 === gauntletGapIndex) {
      // Exactly two anchors over the widened gap, at its thirds.
      const makeThirdAnchor = (frac) => ({
        position: [
          lerp(a.position[0], b.position[0], frac) + randRange(rng, -1.5, 1.5),
          baseY + randRange(rng, anchorLiftMin, anchorLiftMax),
          lerp(edgeA, edgeB, frac),
        ],
      });
      const firstThird = makeThirdAnchor(1 / 3);
      const secondThird = makeThirdAnchor(2 / 3);
      anchors.push(firstThird, secondThird);
      gapAnchors.push(firstThird);
      continue;
    }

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

  // Collectibles: 3..6 per stage, ~70% over gaps on swing arcs. Branch
  // stages reserve room for the optional-platform collectibles so the
  // total (main + branch) stays <= 6.
  let collectibleCount = randInt(rng, 3, 6);
  if (branchPlan) {
    const branchExtras = branchPlan.reduce((sum, entry) => sum + entry.collectibleCount, 0);
    collectibleCount = Math.min(collectibleCount, Math.max(1, 6 - branchExtras));
  }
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
  if (id === 50 && pattern === 'gauntlet' && gauntletGapIndex >= 0) {
    // Stage 50 showcase: guarantee water under the gauntlet gap with its
    // top ~3 below the lower flanking platform's top. If no hazard covers
    // the gap midpoint, add one sized to the gap (same sizing as region 5
    // water); if a covering plane sits at stream level, raise it instead.
    const gauntletGap = gaps[gauntletGapIndex];
    if (gauntletGap) {
      const covering = hazards.filter(
        (hazard) =>
          hazard.kind === 'water' &&
          Math.abs(hazard.position[0] - gauntletGap.midX) <= hazard.size[0] / 2 &&
          Math.abs(hazard.position[2] - gauntletGap.midZ) <= hazard.size[2] / 2,
      );
      const lowerTop = Math.min(topOf(gauntletGap.a), topOf(gauntletGap.b));
      const targetTop = lowerTop - 3;
      const hasAtTargetHeight = covering.some(
        (hazard) => Math.abs(hazard.position[1] + hazard.size[1] / 2 - targetTop) <= 0.5,
      );
      if (!hasAtTargetHeight && covering.length > 0) {
        // A region-5 plane already covers the midpoint but sits at stream
        // level; raise the closest covering plane to ~3 below the lower
        // flanking top instead of stacking a duplicate hazard.
        covering.sort((h1, h2) => {
          const d1 =
            (h1.position[0] - gauntletGap.midX) ** 2 + (h1.position[2] - gauntletGap.midZ) ** 2;
          const d2 =
            (h2.position[0] - gauntletGap.midX) ** 2 + (h2.position[2] - gauntletGap.midZ) ** 2;
          return d1 - d2;
        });
        const hazard = covering[0];
        hazard.position[1] = targetTop - hazard.size[1] / 2;
      } else if (!hasAtTargetHeight) {
        hazards.push({
          position: [gauntletGap.midX, targetTop - 0.45, gauntletGap.midZ],
          size: [gauntletGap.width + 6, 0.9, gauntletGap.width + 3],
          kind: 'water',
        });
      }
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

  // Moving platform spec: 'vertical' / 'gauntlet' stages in 1-based
  // regionIndex >= 4 get exactly one mid-chain plank/log marked moving
  // (never the first two or last two platforms). Checkpoint platforms are
  // avoided when an alternative exists; if the eligible window holds no
  // plank/log at all (e.g. stone/mushroom region pools), the chosen
  // platform's kind becomes 'plank' (size/position unchanged).
  // QP03 Phase 5 (bounce-pad x moving fix): selection runs here, after pads
  // above are generated. A candidate conflicts when a pad lies inside its
  // XZ footprint expanded by 1.0 (or its centre is within 3.5u XZ of a pad);
  // pad-free candidates win when any exists, otherwise any eligible
  // platform is used. Showcase-remapped platforms are avoided when an
  // alternative exists so their curated kinds survive the plank conversion.
  if ((pattern === 'vertical' || pattern === 'gauntlet') && regionIndex >= 4) {
    const checkpointIndices = new Set();
    let previewCheckpointCount = 0;
    if (regionIndex === 2) previewCheckpointCount = 1;
    else if (regionIndex >= 3 && regionIndex <= 5) previewCheckpointCount = 1;
    else if (regionIndex >= 6) previewCheckpointCount = platforms.length >= 9 ? 2 : 1;
    if (previewCheckpointCount > 0 && platforms.length > 2) {
      const picks =
        previewCheckpointCount === 1
          ? [Math.floor(platforms.length / 2)]
          : [Math.floor(platforms.length / 3), Math.floor((2 * platforms.length) / 3)];
      for (const pick of picks) {
        checkpointIndices.add(clamp(pick, 1, platforms.length - 2));
      }
    }
    const eligible = [];
    for (let i = 2; i <= platforms.length - 3; i += 1) eligible.push(i);
    const isMovableKind = (platform) => platform.kind === 'plank' || platform.kind === 'log';
    const conflictsWithBouncePad = (platform) =>
      bouncePads.some((pad) => {
        const inExpandedFootprint =
          Math.abs(pad.position[0] - platform.position[0]) <= platform.size[0] / 2 + 1.0 &&
          Math.abs(pad.position[2] - platform.position[2]) <= platform.size[2] / 2 + 1.0;
        const dx = pad.position[0] - platform.position[0];
        const dz = pad.position[2] - platform.position[2];
        return inExpandedFootprint || dx * dx + dz * dz < 3.5 * 3.5;
      });
    const padFree = eligible.filter((i) => !conflictsWithBouncePad(platforms[i]));
    const pool = padFree.length > 0 ? padFree : eligible;
    // Preference tiers (original movable/checkpoint order, with showcase
    // remap avoidance refined inside each tier so a curated kind is only
    // converted when no same-tier alternative exists).
    const tiers = [
      (i) =>
        isMovableKind(platforms[i]) &&
        !checkpointIndices.has(i) &&
        !showcaseRemapIndices.has(i),
      (i) => isMovableKind(platforms[i]) && !checkpointIndices.has(i),
      (i) => !checkpointIndices.has(i) && !showcaseRemapIndices.has(i),
      (i) => !checkpointIndices.has(i),
      (i) => isMovableKind(platforms[i]) && !showcaseRemapIndices.has(i),
      (i) => isMovableKind(platforms[i]),
      (i) => !showcaseRemapIndices.has(i),
      () => true,
    ];
    let candidates = [];
    for (const tier of tiers) {
      candidates = pool.filter(tier);
      if (candidates.length > 0) break;
    }
    const chosenIndex = candidates[Math.floor(patternRng() * candidates.length)];
    if (!isMovableKind(platforms[chosenIndex])) platforms[chosenIndex].kind = 'plank';
    platforms[chosenIndex].moving = {
      axis: 'x',
      amplitude: randRange(patternRng, 1.2, 2.2),
      speed: randRange(patternRng, 0.5, 0.9),
      phase: randRange(patternRng, 0, Math.PI * 2),
    };
  }

  // Majority showcases (40/70): if moving selection converted a remapped
  // platform to 'plank', restore the >=60% share on a non-moving platform.
  if (showcaseMajorityPlan) {
    const { kind, targetCount, order } = showcaseMajorityPlan;
    const countTargetKind = () => platforms.filter((p) => p.kind === kind).length;
    for (const index of order) {
      if (countTargetKind() >= targetCount) break;
      const platform = platforms[index];
      if (platform && !platform.moving && platform.kind !== 'porch' && platform.kind !== kind) {
        platform.kind = kind;
        showcaseRemapIndices.add(index);
      }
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
  if (id === 80) {
    // Stage 80 showcase: stronger canopy wind, capped at |wind.x| <= 6.
    wind = { x: clamp(round2(wind.x * 1.5), -6, 6), z: wind.z };
  }

  // Optional side / rest platforms (branch / gauntlet): inserted into the
  // returned array immediately after their neighbouring main platform. All
  // generation above used the pure main chain, so start / goal /
  // checkpoints / bounce pads / hazards are unaffected; the main chain is
  // the non-optional subsequence of `finalPlatforms`, in order.
  let finalPlatforms = platforms;
  const extraAnchors = [];
  const extraCollectibles = [];
  const insertionsAfter = new Map();
  const addInsertion = (afterIndex, platform) => {
    if (!insertionsAfter.has(afterIndex)) insertionsAfter.set(afterIndex, []);
    insertionsAfter.get(afterIndex).push(platform);
  };

  if (pattern === 'branch' && branchPlan) {
    for (const entry of branchPlan) {
      const gap = gaps[entry.gapIndex];
      const nearer = entry.nearerIsA ? gap.a : gap.b;
      const kind = kindPool[Math.floor(patternRng() * kindPool.length)];
      const [sx, sz] = platformSizeForKind(patternRng, kind);
      const optTop = topOf(nearer) + randRange(patternRng, -0.6, 0.6);
      const optPlatform = {
        position: [
          nearer.position[0] + entry.sideSign * entry.sideOffset,
          optTop - SY / 2,
          gap.midZ + randRange(patternRng, -0.8, 0.8),
        ],
        size: [sx, SY, sz],
        kind,
        rotY: randRange(patternRng, -0.14, 0.14),
        optional: true,
      };
      addInsertion(platforms.indexOf(nearer), optPlatform);
      extraAnchors.push({
        position: [
          optPlatform.position[0] + randRange(patternRng, -1, 1),
          optTop + randRange(patternRng, 6, 10),
          optPlatform.position[2] + randRange(patternRng, -1, 1),
        ],
      });
      for (let c = 0; c < entry.collectibleCount; c += 1) {
        const r = patternRng();
        extraCollectibles.push({
          position: [
            optPlatform.position[0] +
              randRange(patternRng, -1, 1) * Math.max(0, sx / 2 - 0.6),
            optTop + randRange(patternRng, 1.2, 2.4),
            optPlatform.position[2] +
              randRange(patternRng, -1, 1) * Math.max(0, sz / 2 - 0.6),
          ],
          kind: r < 0.7 ? 'dew' : r < 0.85 ? 'berry' : 'seed',
        });
      }
    }
  }

  if (pattern === 'gauntlet' && gauntletGapIndex >= 0) {
    const restA = platforms[gauntletGapIndex];
    const restB = platforms[gauntletGapIndex + 1];
    const restTop = Math.min(topOf(restA), topOf(restB)) - 0.5;
    const restPlatform = {
      position: [
        (restA.position[0] + restB.position[0]) / 2,
        restTop - SY / 2,
        (restA.position[2] - restA.size[2] / 2 + (restB.position[2] + restB.size[2] / 2)) / 2,
      ],
      size: [gauntletRestSize, SY, gauntletRestSize],
      kind: gauntletRestKind,
      rotY: randRange(patternRng, -0.14, 0.14),
      optional: true,
    };
    addInsertion(gauntletGapIndex, restPlatform);
  }

  if (insertionsAfter.size > 0) {
    finalPlatforms = [];
    platforms.forEach((platform, index) => {
      finalPlatforms.push(platform);
      const inserted = insertionsAfter.get(index);
      if (inserted) finalPlatforms.push(...inserted);
    });
  }

  if (id === 50) {
    // QP03 verifier fix: the showcase water guarantee must target the widest
    // FINAL gap (after the optional rest platform splits the gauntlet gap),
    // not just the internal pre-insertion gauntlet gap.
    let widest = null;
    for (let i = 0; i < finalPlatforms.length - 1; i += 1) {
      const a = finalPlatforms[i];
      const b = finalPlatforms[i + 1];
      const edgeGap = Math.abs(a.position[2] - b.position[2]) - a.size[2] / 2 - b.size[2] / 2;
      if (!widest || edgeGap > widest.gap) widest = { a, b, gap: edgeGap };
    }
    if (widest) {
      const midX = (widest.a.position[0] + widest.b.position[0]) / 2;
      const midZ = (widest.a.position[2] + widest.b.position[2]) / 2;
      const targetTop = Math.min(topOf(widest.a), topOf(widest.b)) - 3;
      const covering = hazards.find(
        (h) =>
          h.kind === 'water' &&
          Math.abs(h.position[0] - midX) <= h.size[0] / 2 &&
          Math.abs(h.position[2] - midZ) <= h.size[2] / 2,
      );
      if (covering) {
        if (Math.abs(covering.position[1] + covering.size[1] / 2 - targetTop) > 0.6) {
          covering.position[1] = targetTop - covering.size[1] / 2;
        }
      } else {
        hazards.push({
          position: [midX, targetTop - 0.45, midZ],
          size: [widest.gap + 6, 0.9, widest.gap + 3],
          kind: 'water',
        });
      }
    }
  }

  return {
    id,
    name: stageName(id, regionIndex),
    regionIndex,
    regionName: region.name,
    difficulty,
    pattern,
    start,
    goal,
    checkpoints,
    platforms: finalPlatforms,
    anchors: [...anchors, ...extraAnchors],
    hazards,
    bouncePads,
    collectibles: [...collectibles, ...extraCollectibles],
    wind,
    length: Math.abs(goal.position[2]),
    theme: { ...region.theme },
  };
}
