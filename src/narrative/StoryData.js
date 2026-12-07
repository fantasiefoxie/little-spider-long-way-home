/**
 * StoryData — all narrative content for Little Spider (data-driven).
 *
 * Schema notes for content authors:
 * - DIALOGUES[id] = { id, chapter, start?, nodes: { nodeId: {
 *     speaker: 'moss'|'luma'|'vesper'|'spider'|'sign',
 *     text: string (spider lines are parenthetical gestures),
 *     next?: nodeId, choices?: [{label, choiceId, next, setFlag|effects}],
 *     effects?: [{flag, value}], end?: true } } }
 * - CUTSCENES[id] = { id, stage, chapter, beats: [{
 *     dur: seconds,
 *     cam?: { at: 'start'|'goal'|'spider'|'actor:<id>', offset: [x,y,z],
 *             look: 'start'|'goal'|'spider'|'actor:<id>', lookOffset?: [x,y,z] },
 *     say?: { speaker, text },
 *     act?: { actor: 'spider'|'moss'|'luma'|'vesper', moveTo?: [x,y,z], face?: 'spider'|'goal'|'start' },
 *     flag?: [key, value], sfx?: string }] }
 *   Camera/actor positions resolve against the live stage at play time.
 * - PLACEMENTS[stageId] = [{ kind:'npc'|'enemy'|'vesper', id, platform:int|-1(last),
 *     offset:[dx,dy,dz], role? }] — platform index into the FINAL platforms
 *   array (incl. optionals); resolution clamps to bounds.
 * - STAGE_EVENTS[stageId] = { cutscene?: id, dialogue?: id } fired on first entry.
 */

export const CHARACTERS = {
  spider: { name: 'Little Spider', color: '#b06a3b', icon: '🕷️' },
  moss: { name: 'Moss', color: '#7a8c4f', icon: '🪲' },
  luma: { name: 'Luma', color: '#e8c85a', icon: '✨' },
  vesper: { name: 'Vesper', color: '#c94f38', icon: '🐝' },
  sign: { name: 'A carved sign', color: '#8a6a45', icon: '🌿' },
  human: { name: 'The Human', color: '#d9a066', icon: '🏡' },
};

export const CHAPTERS = [
  { chapter: 1, name: 'The Separation', stages: [1, 10] },
  { chapter: 2, name: "A Beetle's Map", stages: [11, 20] },
  { chapter: 3, name: 'The First Pursuit', stages: [21, 30] },
  { chapter: 4, name: 'A Bridge for Friends', stages: [31, 40] },
  { chapter: 5, name: 'The Flooded Nest', stages: [41, 50] },
  { chapter: 6, name: 'The Little Light', stages: [51, 60] },
  { chapter: 7, name: 'The Old Roots', stages: [61, 70] },
  { chapter: 8, name: "Vesper's Territory", stages: [71, 80] },
  { chapter: 9, name: 'A Way Through', stages: [81, 90] },
  { chapter: 10, name: 'Home', stages: [91, 100] },
];

// Environmental sign texts (converted from the QP LORE toasts), region-indexed 0..9.
export const SIGNS = [
  ['A tiny carved sign: “the garden was home, once.”', 'Someone left the gate open. The forest is so big…', 'Home smells like warm rain and baked bread.', 'Paint flakes slowly off the fence pickets.', 'Ants carry crumbs like little harvest flags.', 'The fence is taller than the whole sky was.'],
  ['Giant mushrooms, pulsing softly. Home for someone, maybe.', 'A dewdrop the size of a pearl. Breakfast!', 'The grove hums a low, sleepy tune.', 'Spores drift like slow green snow.', 'A snail leaves a silver road behind it.', 'Someone swept the fallen leaves into a nest here.'],
  ['Roots older than the house. Older than the garden.', 'High webs sparkle between the branches.', 'Something vast and gentle lives up there.', 'Canopy shadow, cool as a cellar.', 'Roots knit the dark together, below and above.', 'A woodpecker drums somewhere far off.'],
  ['A fallen giant, now a bridge for the small.', 'Moss cushions every landing here.', 'The forest makes room for those who pass kindly.', 'Ring-counts older than anyone who walks here now.', 'Moss pillows the fallen timber soft.', 'Beetles hold parliament in the bark.'],
  ['The stream remembers every stone it carries.', 'Best not to swim. Little spiders, big rivers.', 'Waterfall song: home lies past the sound of it.', 'Pebbles polished by a thousand springs.', 'Dragonflies stitch the air above the water.', 'The far bank smells of rain on the way.'],
  ['Glowing caps light the way for night wanderers.', 'Fireflies spell out a word you almost know.', 'It is dark here, but never lonely.', 'First stars, early and shy.', 'Moth dust settles gold on the bark.', 'Warm air rises from the darkening grass.'],
  ['This tree was already ancient when the house was built.', 'A hollow big enough for a whole village of beetles.', 'Up, up — the roots remember the sky.', 'Carved initials, softened over by time.', 'The trunk remembers being a whole forest.', 'An owl heartbeats somewhere in the branches.'],
  ['The wind here carries scents of… somewhere familiar.', 'Treetops like islands in a green sea.', 'Just beyond the canopy: a fence. A garden. Home.', 'Clouds below, level with your feet.', 'Birdsong traded for wind-song, up here.', 'The home-smell is stronger here: warm wood and rain.'],
  ['A garden fork, enormous as a fallen bridge.', 'Familiar things, grown strange by distance.', 'A watering can. A path. A gate latch painted blue.', 'Wheel ruts big as rivers, long abandoned.', 'A button the size of a cartwheel rests here.', 'The gate latch is painted the wrong blue — unmistakably hers.'],
  ['You know this porch. You know these sounds.', 'Someone is waiting. Someone always was.', 'Home.', 'The porch boards creak in the same place.', 'Her footsteps, worn into the wood like a path.', 'Almost there. Almost home.'],
];

// Authored actor/enemy placements per stage (see schema note above).
export const PLACEMENTS = {
  11: [{ kind: 'moss', id: 'moss', platform: 1, offset: [0, 0, 0], role: 'intro' }],
  // WD07 ground-layer brambles: patrol the forest floor beside the route
  // (one per region; EnemyManager role 'ground' — surface Y from the
  // ground collider, ±6u patrol bounds).
  13: [{ kind: 'bramble', id: 'groundbramble', platform: 3, offset: [5, 0, 0], role: 'ground' }],
  27: [{ kind: 'bramble', id: 'groundbramble', platform: 3, offset: [5, 0, 0], role: 'ground' }],
  41: [{ kind: 'bramble', id: 'groundbramble', platform: 3, offset: [5, 0, 0], role: 'ground' }],
  54: [{ kind: 'bramble', id: 'groundbramble', platform: 3, offset: [5, 0, 0], role: 'ground' }],
  63: [{ kind: 'bramble', id: 'groundbramble', platform: 3, offset: [5, 0, 0], role: 'ground' }],
  74: [{ kind: 'bramble', id: 'groundbramble', platform: 3, offset: [5, 0, 0], role: 'ground' }],
  84: [{ kind: 'bramble', id: 'groundbramble', platform: 3, offset: [5, 0, 0], role: 'ground' }],
  94: [{ kind: 'bramble', id: 'groundbramble', platform: 3, offset: [5, 0, 0], role: 'ground' }],
  17: [{ kind: 'moss', id: 'moss', platform: 2, offset: [0, 0, 0], role: 'signpost' }],
  18: [{ kind: 'scout', id: 'scout', platform: 3, offset: [0, 3.5, 0], role: 'cameo' }],
  21: [
    { kind: 'scout', id: 'scout', platform: 2, offset: [0, 3.5, 0] },
    { kind: 'scout', id: 'scout', platform: 5, offset: [0, 3.5, 0] },
  ],
  26: [{ kind: 'scout', id: 'scout', platform: 4, offset: [0, 3.5, 0] }],
  31: [{ kind: 'bramble', id: 'bramble', platform: 3, offset: [0, 0, 0] }],
  35: [
    { kind: 'moss', id: 'moss', platform: 4, offset: [0, 0, 0], role: 'stranded' },
    { kind: 'bramble', id: 'bramble', platform: 2, offset: [0, 0, 0] },
  ],
  30: [{ kind: 'moss', id: 'moss', platform: 2, offset: [0, 0, 0], role: 'deepforest' }],
  40: [{ kind: 'moss', id: 'moss', platform: 1, offset: [0, 0, 0], role: 'fallenfarewell' }],
  89: [{ kind: 'vesper', id: 'vesper', platform: 3, offset: [0, 3.4, 0], role: 'watch' }],
  44: [
    { kind: 'moss', id: 'moss', platform: 1, offset: [0, 0, 0], role: 'streamlands' },
    { kind: 'scout', id: 'scout', platform: 5, offset: [0, 3.5, 0] },
  ],
  45: [
    { kind: 'vesper', id: 'vesper', platform: 2, offset: [0, 3.2, 0], role: 'nest' },
    { kind: 'scout', id: 'scout', platform: 6, offset: [0, 3.5, 0] },
  ],
  51: [{ kind: 'luma', id: 'luma', platform: 1, offset: [0.8, 1.2, 0], role: 'intro' }],
  55: [
    { kind: 'luma', id: 'luma', platform: 3, offset: [0, 1.4, 0], role: 'guide' },
    { kind: 'scout', id: 'scout', platform: 5, offset: [0, 3.5, 0] },
  ],
  60: [
    { kind: 'luma', id: 'luma', platform: 2, offset: [0.8, 1.2, 0], role: 'cameo' },
    { kind: 'bramble', id: 'bramble', platform: 5, offset: [0, 0, 0] },
  ],
  65: [
    { kind: 'moss', id: 'moss', platform: 2, offset: [-1.2, 0, 0], role: 'roots' },
    { kind: 'luma', id: 'luma', platform: 2, offset: [1.4, 1.3, 0.5], role: 'roots' },
    { kind: 'scout', id: 'scout', platform: 6, offset: [0, 3.5, 0] },
  ],
  70: [
    { kind: 'bramble', id: 'bramble', platform: 3, offset: [0, 0, 0] },
    { kind: 'scout', id: 'scout', platform: 5, offset: [0, 3.5, 0] },
  ],
  75: [
    { kind: 'vesper', id: 'vesper', platform: 1, offset: [0, 3.4, 0], role: 'confront' },
    { kind: 'luma', id: 'luma', platform: 2, offset: [0.8, 1.4, 0], role: 'canopy' },
    { kind: 'scout', id: 'scout', platform: 4, offset: [0, 3.5, 0] },
    { kind: 'scout', id: 'scout', platform: 7, offset: [0, 3.5, 0] },
  ],
  80: [
    { kind: 'scout', id: 'scout', platform: 3, offset: [0, 3.5, 0] },
    { kind: 'scout', id: 'scout', platform: 6, offset: [0, 3.5, 0] },
    { kind: 'bramble', id: 'bramble', platform: 4, offset: [0, 0, 0] },
  ],
  85: [{ kind: 'luma', id: 'luma', platform: 2, offset: [0.8, 1.2, 0], role: 'cameo' }],
  90: [
    { kind: 'moss', id: 'moss', platform: 1, offset: [-1.4, 0, 0.6], role: 'reconcile' },
    { kind: 'luma', id: 'luma', platform: 1, offset: [1.6, 1.4, 0.8], role: 'reconcile' },
    { kind: 'vesper', id: 'vesper', platform: 1, offset: [0, 3.4, -0.8], role: 'reconcile' },
  ],
  95: [{ kind: 'luma', id: 'luma', platform: 2, offset: [0.8, 1.2, 0], role: 'approach' }],
  100: [
    { kind: 'moss', id: 'moss', platform: -1, offset: [-2.6, 0, 1.6], role: 'cameo' },
    { kind: 'luma', id: 'luma', platform: -1, offset: [2.8, 1.6, 1.2], role: 'cameo' },
    { kind: 'vesper', id: 'vesper', platform: -1, offset: [3.2, 3.2, -2.2], role: 'cameo' },
  ],
};

// NPC placement role -> dialogue tree id (content authored to these ids).
export const NPC_DIALOGUES = {
  'moss:intro': 'moss_grove1',
  'moss:signpost': 'moss_advice17',
  'moss:stranded': 'moss_rescue',
  'moss:streamlands': 'moss_streamlands44',
  'moss:roots': 'moss_roots65',
  'moss:reconcile': 'moss_reconcile90',
  'moss:cameo': 'moss_home100',
  'luma:intro': 'luma_intro51',
  'luma:guide': 'luma_guide55',
  'luma:canopy': 'luma_canopy75',
  'luma:cameo': 'luma_cameo85',
  'luma:roots': 'luma_roots65',
  'luma:reconcile': 'luma_reconcile90',
  'luma:approach': 'luma_approach95',
  'vesper:nest': 'vesper_nest45',
  'vesper:confront': 'vesper_confront75',
  'vesper:reconcile': 'vesper_reconcile90',
  'vesper:watch': 'vesper_watch89',
  'moss:deepforest': 'moss_deep30',
  'moss:fallenfarewell': 'moss_fallen40',
};

// Stage-entry events: cutscene/dialogue fired (once, unless repeatable) on first entry.
export const STAGE_EVENTS = {
  1: { cutscene: 'opening' },
  11: { cutscene: 'moss_intro' },
  21: { cutscene: 'first_pursuit' },
  45: { cutscene: 'flooded_nest' },
  51: { cutscene: 'luma_intro' },
  65: { cutscene: 'old_roots' },
  75: { cutscene: 'vesper_confrontation' },
  90: { cutscene: 'reconciliation' },
  95: { cutscene: 'final_approach' },
};

// Dialogue trees — filled by the Narrative Pass content work (see schema above).
export const DIALOGUES = {
  moss_grove1: {
    id: 'moss_grove1',
    chapter: 2,
    start: 'start',
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Easy. Mind the drop — storm moved that branch. Or didn’t. Either way, mind it.',
        effects: [{ flag: 'metMoss', value: true }],
        next: 'hub',
      },
      hub: {
        speaker: 'moss',
        text: 'I’m Moss. I keep a map. The forest keeps editing it. Ask your questions while it behaves.',
        choices: [
          { label: 'Ask about the forest', choiceId: 'forest', next: 'forestLore' },
          { label: 'Ask about home', choiceId: 'home', next: 'homeTender' },
        ],
      },
      forestLore: {
        speaker: 'moss',
        text: 'Forest paths? Torn up. Silk routes snapped, shelters drowned, old bridges gone. Storm did a thorough job.',
        next: 'close',
      },
      homeTender: {
        speaker: 'moss',
        text: 'Home? …Past the grove. Past the trees being difficult about it. You’ll get there.',
        next: 'close',
      },
      close: {
        speaker: 'moss',
        text: 'Walk with me a stretch, if you like. Trade you route for company. Fair enough?',
        end: true,
      },
    },
  },
  moss_advice17: {
    id: 'moss_advice17',
    chapter: 2,
    start: 'start',
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Signpost’s right, for once. Stay high where you can. Low routes flood when it rains — and it will rain.',
        next: 'advice',
      },
      advice: {
        speaker: 'moss',
        text: 'Long swings over the wet bits. Your thread does the walking here, not your feet. Don’t dawdle.',
        end: true,
      },
    },
  },
  moss_rescue: {
    id: 'moss_rescue',
    chapter: 4,
    start: 'start',
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Oh. Good. Company. I’m stuck — high, stranded, and pretending this was the plan.',
        next: 'concern',
      },
      concern: {
        speaker: 'spider',
        text: '(looks up — Moss is wedged high above, waving one leg very bravely)',
        next: 'hub',
      },
      hub: {
        speaker: 'moss',
        text: 'Broken thread took me up. The drop put me here. I can get down. Probably. Eventually.',
        choices: [
          {
            label: 'Reach out a thread',
            choiceId: 'reach',
            next: 'rescueReady',
            setFlag: { mossRescueReady: true },
            effects: [{ flag: 'mossRescueReady', value: true }],
          },
          { label: 'Ask if he’s hurt', choiceId: 'hurtAsk', next: 'hurt' },
        ],
      },
      hurt: {
        speaker: 'moss',
        text: 'Hurt? Bruised dignity. Legs all work. Mostly. — Right. New topic.',
        end: true,
      },
      rescueReady: {
        speaker: 'spider',
        text: '(unspools a thread upward, testing the knot with two careful tugs)',
        effects: [{ flag: 'mossRescueReady', value: true }],
        next: 'postRescue',
      },
      postRescue: {
        speaker: 'moss',
        text: '— Hah. Steady. Steady… I’m down. I’m down. Little spider, I owe you better than a map.',
        next: 'friendClose',
      },
      friendClose: {
        speaker: 'moss',
        text: 'Call it what it is, then. Friends. Don’t make it strange.',
        effects: [{ flag: 'mossFriend', value: true }],
        end: true,
      },
    },
  },
  moss_streamlands44: {
    id: 'moss_streamlands44',
    chapter: 5,
    start: 'start',
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Streamlands. Mind the water — it’s faster than it looks, and less apologetic.',
        next: 'wasps',
      },
      wasps: {
        speaker: 'moss',
        text: 'Wasps patrol the banks today. Scout ahead. If you hear wings, don’t argue. Swing.',
        next: 'after',
      },
      after: {
        speaker: 'moss',
        text: 'After? The nest. Vesper’s. You’ll understand her better there. Probably not like her. Understand, though.',
        end: true,
      },
    },
  },
  moss_roots65: {
    id: 'moss_roots65',
    chapter: 7,
    start: 'start',
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Old roots. These were paths before paths were fashionable. That knot’s older than the house.',
        next: 'discovery',
      },
      discovery: {
        speaker: 'moss',
        text: 'Storm damage, all the way down the routes. Same breaks as the nest. Same as everywhere, I’d wager.',
        next: 'close',
      },
      close: {
        speaker: 'moss',
        text: 'Map needs redrawing. Forest-wide. Cheerful work. Someone’s got to hold the pen… er, thread.',
        end: true,
      },
    },
  },
  moss_reconcile90: {
    id: 'moss_reconcile90',
    chapter: 9,
    start: 'start',
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Boundary. Route’s torn here — properly torn. We mend it, we pass it. Simple. I’m nervous, that’s all.',
        next: 'steady',
      },
      steady: {
        speaker: 'spider',
        text: '(pats Moss’s shell twice — steady, steady — then offers up a loop of silk)',
        next: 'encourage',
      },
      encourage: {
        speaker: 'moss',
        text: 'Right. Right. You start the thread, I’ll check the knots. You’ve done harder crossings before breakfast.',
        end: true,
      },
    },
  },
  moss_home100: {
    id: 'moss_home100',
    chapter: 10,
    start: 'start',
    nodes: {
      start: {
        speaker: 'moss',
        text: 'You made it. Told you the map would behave eventually.',
        next: 'close',
      },
      close: {
        speaker: 'moss',
        text: 'Home suits you. Don’t let the garden flood. Walk the fence line sometime.',
        end: true,
      },
    },
  },
  luma_intro51: {
    id: 'luma_intro51',
    chapter: 6,
    start: 'start',
    nodes: {
      start: {
        speaker: 'luma',
        text: 'Oh! Oh — hello! You’re new, and small, and going exactly my way. Probably. Are you?',
        next: 'hub',
      },
      hub: {
        speaker: 'luma',
        text: 'I’m Luma! I light the interesting bits. This bit is interesting. What are we doing, what are we doing?',
        choices: [
          {
            label: 'Encourage her',
            choiceId: 'encourage',
            next: 'friend',
            setFlag: { lumaFriend: true },
            effects: [{ flag: 'lumaFriend', value: true }],
          },
          { label: 'Ask about the dark', choiceId: 'askDark', next: 'darkFear' },
        ],
      },
      darkFear: {
        speaker: 'luma',
        text: 'The dark? It’s only — big. And quiet. And… I sing to it sometimes. It sings back, sometimes. It’s fine!',
        next: 'friend',
      },
      friend: {
        speaker: 'luma',
        text: 'Then we’re adventuring together! Stay close to the light, little spider. I’ll be the twinkly bit.',
        effects: [{ flag: 'lumaFriend', value: true }],
        end: true,
      },
    },
  },
  luma_guide55: {
    id: 'luma_guide55',
    chapter: 6,
    start: 'start',
    nodes: {
      start: {
        speaker: 'luma',
        text: 'This way — no, that way! Look: the thread only shows when my light does. Sneaky anchor!',
        next: 'hidden',
      },
      hidden: {
        speaker: 'luma',
        text: 'There. Caught you, hidden thing. Swing when the light’s on it, okay? I’ll fuss until it catches.',
        effects: [{ flag: 'lumaGuideHint', value: true }],
        next: 'close',
      },
      close: {
        speaker: 'luma',
        text: 'See? Lost-but-less. That’s basically found, in my experience.',
        end: true,
      },
    },
  },
  luma_roots65: {
    id: 'luma_roots65',
    chapter: 7,
    start: 'start',
    nodes: {
      start: {
        speaker: 'luma',
        text: 'Oh! These roots are ancient-ancient. That one’s a thinking root. It knows things.',
        next: 'reframe',
      },
      reframe: {
        speaker: 'luma',
        text: 'If the storm broke everything… then everything needs mending. That’s not scary. That’s a list!',
        next: 'close',
      },
      close: {
        speaker: 'luma',
        text: 'A very long list. But lists have ends, and ends have — ooh, a beetle!',
        end: true,
      },
    },
  },
  luma_canopy75: {
    id: 'luma_canopy75',
    chapter: 8,
    start: 'start',
    nodes: {
      start: {
        speaker: 'luma',
        text: 'Okay! Canopy! Big sky, bigger wasp. Stay near my light and we’ll be bravely lost together.',
        next: 'guide',
      },
      guide: {
        speaker: 'luma',
        text: 'When Vesper looms — she looms professionally — keep swinging. I’ll glow the way through.',
        end: true,
      },
    },
  },
  luma_cameo85: {
    id: 'luma_cameo85',
    chapter: 9,
    start: 'start',
    nodes: {
      start: {
        speaker: 'luma',
        text: 'Boundary! I brought the light — and glowberries, in case heroics need snacks.',
        next: 'close',
      },
      close: {
        speaker: 'luma',
        text: 'If anything needs finding, I’m your twinkle. Point me at it.',
        end: true,
      },
    },
  },
  luma_reconcile90: {
    id: 'luma_reconcile90',
    chapter: 9,
    start: 'start',
    nodes: {
      start: {
        speaker: 'luma',
        text: 'Everyone at the torn route! This is my favourite sort of everyone. Working everyone.',
        next: 'encourage',
      },
      encourage: {
        speaker: 'luma',
        text: 'Moss holds knots, I hold light, spider holds silk — what holds Vesper? …Probably pride. Carry on!',
        end: true,
      },
    },
  },
  luma_approach95: {
    id: 'luma_approach95',
    chapter: 10,
    start: 'start',
    nodes: {
      start: {
        speaker: 'luma',
        text: 'There it is! Garden light! I knew it had a smell — warm, and bake-y, and home-y!',
        next: 'tender',
      },
      tender: {
        speaker: 'luma',
        text: 'Go on, then. I’ll hover here and be proud at you from a respectful twinkle-distance.',
        end: true,
      },
    },
  },
  vesper_nest45: {
    id: 'vesper_nest45',
    chapter: 5,
    start: 'start',
    nodes: {
      start: {
        speaker: 'vesper',
        text: 'Halt. You are in patrolled air, above a damaged nursery. State your business — briefly.',
        next: 'hub',
      },
      hub: {
        speaker: 'vesper',
        text: 'Swing through here again and I will count it as trespass. Well?',
        choices: [
          {
            label: 'Ask why she’s attacking',
            choiceId: 'askWhy',
            next: 'whyReveal',
            setFlag: { vesperUnderstood: true },
            effects: [{ flag: 'vesperUnderstood', value: true }],
          },
          {
            label: 'Offer help',
            choiceId: 'offerHelp',
            next: 'helpOffer',
            setFlag: { vesperUnderstood: true },
            effects: [{ flag: 'vesperUnderstood', value: true }],
          },
          { label: 'Stay silent', choiceId: 'staySilent', next: 'silentReact' },
        ],
      },
      whyReveal: {
        speaker: 'vesper',
        text: 'Why? Because the storm tore my silk routes — and my young’s shelter with them. Your swinging frays what remains.',
        effects: [{ flag: 'vesperUnderstood', value: true }],
        next: 'whyClose',
      },
      whyClose: {
        speaker: 'vesper',
        text: '…You listened. That is not nothing. Go on, then — carefully.',
        end: true,
      },
      helpOffer: {
        speaker: 'vesper',
        text: 'Help. From the creature whose threads cross mine at speed? …Do not touch the nursery silk. Mend the route line. That only.',
        effects: [{ flag: 'vesperUnderstood', value: true }],
        next: 'helpClose',
      },
      helpClose: {
        speaker: 'vesper',
        text: 'If you meant it — prove it at the route, not in words. …I will be watching, which is also a kind of thanks, here.',
        end: true,
      },
      silentReact: {
        speaker: 'spider',
        text: '(says nothing — small, still, pedipalps folded)',
        next: 'silentClose',
      },
      silentClose: {
        speaker: 'vesper',
        text: 'Silence. Hm. Very well — wings down, little spider. This once, I will… allow the crossing.',
        end: true,
      },
    },
  },
  vesper_confront75: {
    id: 'vesper_confront75',
    chapter: 8,
    start: 'start',
    nodes: {
      start: {
        speaker: 'vesper',
        text: 'There you are. I have been counting your crossings in my air.',
        next: 'hub',
      },
      hub: {
        speaker: 'vesper',
        text: 'This canopy is not a thoroughfare. It is a nursery, a route, and a home. Answer.',
        choices: [
          { label: 'Ask about the nest', choiceId: 'askNest', next: 'nestTension' },
          {
            label: 'Show your silk — open-palm gesture',
            choiceId: 'showSilk',
            next: 'silkShown',
            setFlag: { vesperShownIntent: true },
            effects: [{ flag: 'vesperShownIntent', value: true }],
          },
        ],
      },
      nestTension: {
        speaker: 'vesper',
        text: 'The nest. You dare — …My brood sleep in torn silk because the routes failed. Need I draw you a diagram?',
        next: 'tensionClose',
      },
      tensionClose: {
        speaker: 'vesper',
        text: 'Keep to the edges. Do not cross above the nursery. I will be watching the line.',
        end: true,
      },
      silkShown: {
        speaker: 'spider',
        text: '(holds up a loop of silk, palms open — an offering, not a snare)',
        effects: [{ flag: 'vesperShownIntent', value: true }],
        next: 'silkClose',
      },
      silkClose: {
        speaker: 'vesper',
        text: 'Silk. Shown. …You mend, then, not merely travel. Hold that thought, little spider. You may need it.',
        end: true,
      },
    },
  },
  vesper_reconcile90: {
    id: 'vesper_reconcile90',
    chapter: 9,
    start: 'start',
    nodes: {
      start: {
        speaker: 'vesper',
        text: 'The route is mended. My patrol stands down — on this crossing, and the next ones.',
        next: 'cooperate',
      },
      cooperate: {
        speaker: 'vesper',
        text: 'You rebuilt what the storm broke. That is… the correct use of silk. Willingly. I concede it.',
        effects: [{ flag: 'vesperReconciled', value: true }],
        next: 'close',
      },
      close: {
        speaker: 'vesper',
        text: 'Cross, then. All of you. And — little spider — mind the nursery line. It is traffic, and kindness, now.',
        end: true,
      },
    },
  },

  // ---- NP02 quest + variant dialogues (manager-authored) ----
  moss_map_offer: {
    id: 'moss_map_offer',
    chapter: 2,
    nodes: {
      start: {
        speaker: 'moss',
        text: 'One more thing. My map’s in pieces — storm scattered them like confetti. Three scraps, out on the branches.',
        effects: [{ flag: 'mossMapOffered', value: true }],
        choices: [
          { label: 'I’ll gather them', choiceId: 'accept', next: 'accept', effects: [{ flag: 'mossMapStarted', value: true }] },
          { label: 'Why me?', choiceId: 'why', next: 'why' },
        ],
      },
      why: {
        speaker: 'moss',
        text: 'Because you’re the only one who travels the way the scraps fell. Up.',
        next: 'accept',
      },
      accept: {
        speaker: 'moss',
        text: 'Look for pale scrolls where the route forks. Bring them back and I’ll show you a proper map. …Not that I need the help.',
        effects: [{ flag: 'mossMapOffered', value: true }, { flag: 'mossMapStarted', value: true }],
        end: true,
      },
    },
  },
  moss_map_return: {
    id: 'moss_map_return',
    chapter: 5,
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Is that— give it here. No, gently. …That’s the whole shape of it. The whole forest, in my hands again.',
        effects: [{ flag: 'mossMapComplete', value: true }],
        next: 'close',
      },
      close: {
        speaker: 'moss',
        text: 'I told myself I only helped you for the route. …Keep the map copy. You drew half of it.',
        end: true,
      },
    },
  },
  luma_lights_return: {
    id: 'luma_lights_return',
    chapter: 9,
    nodes: {
      start: {
        speaker: 'luma',
        text: 'They’re all awake! Did you see? The whole path is blinking back at us!',
        effects: [{ flag: 'lumaLightsComplete', value: true }],
        next: 'close',
      },
      close: {
        speaker: 'luma',
        text: '(she loops a bright, happy circle and sheds sparkles like celebration confetti)',
        end: true,
      },
    },
  },
  vesper_route_return: {
    id: 'vesper_route_return',
    chapter: 10,
    nodes: {
      start: {
        speaker: 'vesper',
        text: 'The nursery line holds. Every point sound. …You tied knots like a weaver.',
        effects: [
          { flag: 'vesperRouteSeen', value: true },
          { flag: 'vesperRouteComplete', value: true },
        ],
        next: 'close',
      },
      close: {
        speaker: 'vesper',
        text: 'Guard duty, it turns out. May your threads never snap, little spider.',
        end: true,
      },
    },
  },
  moss_home100_map: {
    id: 'moss_home100_map',
    chapter: 10,
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Porch. House. Human. Told you the map would pay off. …Mind you stay this time.',
        next: 'close',
      },
      close: {
        speaker: 'spider',
        text: '(she rests a pedipalp on his head-case, brief and certain)',
        end: true,
      },
    },
  },
  luma_home100_lights: {
    id: 'luma_home100_lights',
    chapter: 10,
    nodes: {
      start: {
        speaker: 'luma',
        text: 'Porch light! And — oh — our light! They match! Everything matches!',
        next: 'close',
      },
      close: {
        speaker: 'spider',
        text: '(she looks from Luma to the window and back, happy and a little overwhelmed)',
        end: true,
      },
    },
  },
  vesper_home100_route: {
    id: 'vesper_home100_route',
    chapter: 10,
    nodes: {
      start: {
        speaker: 'vesper',
        text: 'The nursery sends its regards. And its thanks. Properly, this time.',
        next: 'close',
      },
      close: {
        speaker: 'vesper',
        text: 'Fly safe, little spider. Mind your own threads now.',
        end: true,
      },
    },
  },

  // ---- NP03 continuity additions (manager-authored) ----
  moss_deep30: {
    id: 'moss_deep30',
    chapter: 3,
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Deep Forest. Scouts above, roots below, and my map says — optimistic, for once — "through".',
        next: 'close',
      },
      close: {
        speaker: 'moss',
        text: 'Keep to the high threads, little one. I’ll be slow below. We’ll meet where the ground opens up.',
        end: true,
      },
    },
  },
  moss_fallen40: {
    id: 'moss_fallen40',
    chapter: 4,
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Fallen Woods behind us, stream ahead. You swing. I walk. It has worked so far, against several predictions.',
        next: 'close',
      },
      close: {
        speaker: 'spider',
        text: '(she touches the nearest timber twice — tap, tap — the way you pat a friend’s shoulder)',
        end: true,
      },
    },
  },
  moss_friend40: {
    id: 'moss_friend40',
    chapter: 4,
    nodes: {
      start: {
        speaker: 'moss',
        text: 'Still telling people I only came along for the route? …Tell them the route had excellent company.',
        next: 'close',
      },
      close: {
        speaker: 'spider',
        text: '(she bumps her head-case gently against his — the spider equivalent of a grin)',
        end: true,
      },
    },
  },
  vesper_watch89: {
    id: 'vesper_watch89',
    chapter: 9,
    nodes: {
      start: {
        speaker: 'vesper',
        text: 'You walk my airspace like you built it.',
        next: 'middle',
      },
      middle: {
        speaker: 'vesper',
        text: '…The nursery line nearly holds. Nearly. One more stretch of silk and it would.',
        next: 'close',
      },
      close: {
        speaker: 'spider',
        text: '(she looks at the torn route, then at Vesper — an offer, held still and clear)',
        end: true,
      },
    },
  },
};

// Cutscenes — beats schema above. 'opening' is fully authored (vertical slice);
// the rest are filled alongside DIALOGUES.
export const CUTSCENES = {
  opening: {
    id: 'opening',
    stage: 1,
    chapter: 1,
    beats: [
      {
        dur: 3.2,
        cam: { at: 'start', offset: [0, 2.2, 8.5], look: 'start', lookOffset: [0, 0.6, 0] },
        say: { speaker: 'sign', text: 'The garden by the house. Her whole world, in a few kind metres.' },
      },
      {
        dur: 3.4,
        cam: { at: 'start', offset: [4.5, 2.6, 6.5], look: 'spider' },
        say: { speaker: 'sign', text: 'A small web between the flowers — home, and homework, in one.' },
        act: { actor: 'spider', face: 'goal' },
      },
      {
        dur: 3.6,
        cam: { at: 'start', offset: [-5, 3.4, 7], look: 'goal', lookOffset: [0, 1.5, 0] },
        say: { speaker: 'sign', text: 'Then the sky went the colour of deep water…' },
        sfx: 'storm',
      },
      {
        dur: 4.2,
        cam: { at: 'spider', offset: [3.5, 1.8, 5.5], look: 'spider' },
        say: { speaker: 'spider', text: '(holds on — legs braced, pedipalps tasting the wind)' },
        act: { actor: 'spider', moveTo: 'above-start' },
        sfx: 'storm',
      },
      {
        dur: 3.4,
        cam: { at: 'goal', offset: [-4, 3, 8], look: 'spider' },
        say: { speaker: 'sign', text: 'The storm carried her past the fence, the trees, the whole familiar world.' },
      },
      {
        dur: 3.2,
        cam: { at: 'start', offset: [0, 2.4, 8], look: 'spider' },
        say: { speaker: 'sign', text: 'When the rain stopped, the garden was nowhere to be seen. But the forest was full of ways through.' },
        flag: ['chapter1_seen', true],
      },
    ],
  },
  moss_intro: {
    id: 'moss_intro',
    stage: 11,
    chapter: 2,
    beats: [
      {
        dur: 3.0,
        cam: { at: 'actor:moss', offset: [0, 2.2, 7], look: 'actor:moss', lookOffset: [0, 0.6, 0] },
        say: { speaker: 'sign', text: 'Ahead on the path: a beetle, studying the storm damage like a map.' },
      },
      {
        dur: 3.2,
        cam: { at: 'start', offset: [3, 2, 6], look: 'spider' },
        say: { speaker: 'spider', text: '(edges closer, pedipalp raised — hello?)' },
        act: { actor: 'spider', moveTo: 'actor:moss' },
      },
      {
        dur: 2.8,
        cam: { at: 'actor:moss', offset: [3, 1.8, 5], look: 'spider' },
        say: { speaker: 'moss', text: 'Careful. That branch — it moved in the storm. Everything did.' },
        act: { actor: 'moss', face: 'spider' },
      },
      {
        dur: 2.8,
        cam: { at: 'spider', offset: [2.5, 1.8, 5], look: 'actor:moss' },
        say: { speaker: 'moss', text: 'I’m Moss. I know a way through — if the forest still remembers it.' },
      },
    ],
  },
  first_pursuit: {
    id: 'first_pursuit',
    stage: 21,
    chapter: 3,
    beats: [
      {
        dur: 3.0,
        cam: { at: 'start', offset: [0, 2.2, 8], look: 'spider' },
        say: { speaker: 'sign', text: 'Something vast moved overhead — then was gone.' },
      },
      {
        dur: 2.4,
        cam: { at: 'spider', offset: [4, 2, 5], look: 'goal', lookOffset: [0, 1, 0] },
        say: { speaker: 'sign', text: 'A scout. Its shadow came first; its dive would come second.' },
        act: { actor: 'spider', face: 'goal' },
        sfx: 'warning',
      },
      {
        dur: 3.0,
        cam: { at: 'start', offset: [-4, 2.6, 7], look: 'spider' },
        say: { speaker: 'sign', text: 'Wait for the buzz to peak — then swing, and be elsewhere.' },
        sfx: 'warning',
      },
    ],
  },
  flooded_nest: {
    id: 'flooded_nest',
    stage: 45,
    chapter: 5,
    beats: [
      {
        dur: 3.2,
        cam: { at: 'actor:vesper', offset: [0, 2, 7.5], look: 'actor:vesper', lookOffset: [0, 0.6, 0] },
        say: { speaker: 'sign', text: 'The nest. Torn silk, flooded cells — a nursery the storm had unmade.' },
      },
      {
        dur: 3.0,
        cam: { at: 'spider', offset: [3, 2, 6], look: 'actor:vesper' },
        say: { speaker: 'vesper', text: 'Stop there. This air is not yours to cross.' },
      },
      {
        dur: 2.8,
        cam: { at: 'spider', offset: [-3, 1.8, 5.5], look: 'spider' },
        say: { speaker: 'spider', text: '(freezes — then looks at the torn silk, not the wasp)' },
      },
      {
        dur: 2.6,
        cam: { at: 'actor:vesper', offset: [4, 2.2, 6], look: 'spider' },
        say: { speaker: 'vesper', text: 'You see it, then. See what your kind’s swinging has done.' },
      },
    ],
  },
  luma_intro: {
    id: 'luma_intro',
    stage: 51,
    chapter: 6,
    beats: [
      {
        dur: 3.0,
        cam: { at: 'start', offset: [0, 2, 8], look: 'spider' },
        say: { speaker: 'sign', text: 'Dark, here. The sort of dark that swallows paths.' },
      },
      {
        dur: 3.0,
        cam: { at: 'spider', offset: [3.5, 1.8, 5.5], look: 'actor:luma' },
        say: { speaker: 'luma', text: 'Oh! Oh — a new shape! Hello! Are you lost, or are you adventuring?' },
        act: { actor: 'luma', moveTo: 'spider' },
      },
      {
        dur: 2.8,
        cam: { at: 'actor:luma', offset: [2.5, 1.5, 5], look: 'spider' },
        say: { speaker: 'luma', text: 'I’m Luma! I light up the interesting bits. This bit is interesting.' },
        act: { actor: 'luma', face: 'spider' },
      },
      {
        dur: 2.6,
        cam: { at: 'start', offset: [0, 2.4, 8], look: 'spider' },
        say: { speaker: 'spider', text: '(taps the ground twice — happy, and a little relieved)' },
      },
    ],
  },
  old_roots: {
    id: 'old_roots',
    stage: 65,
    chapter: 7,
    beats: [
      {
        dur: 3.4,
        cam: { at: 'start', offset: [0, 2.6, 9], look: 'start', lookOffset: [0, 0.8, 0] },
        say: { speaker: 'sign', text: 'Roots older than the house. The storm had reached even here.' },
      },
      {
        dur: 3.2,
        cam: { at: 'actor:moss', offset: [3, 2, 6], look: 'actor:luma' },
        say: { speaker: 'moss', text: 'Every old path is cut. Not just her nest. Not just the grove.' },
        act: { actor: 'moss', face: 'spider' },
      },
      {
        dur: 3.2,
        cam: { at: 'actor:luma', offset: [3, 1.8, 5.5], look: 'actor:moss' },
        say: { speaker: 'luma', text: 'So it’s everywhere? But look — the roots are still holding. Still reaching.' },
      },
      {
        dur: 3.8,
        cam: { at: 'spider', offset: [4, 2.2, 7], look: 'goal' },
        say: { speaker: 'spider', text: '(follows a root with one pedipalp, then another — connecting them, gently)' },
      },
    ],
  },
  vesper_confrontation: {
    id: 'vesper_confrontation',
    stage: 75,
    chapter: 8,
    beats: [
      {
        dur: 3.0,
        cam: { at: 'actor:vesper', offset: [0, 2, 7], look: 'spider' },
        say: { speaker: 'vesper', text: 'State your business in my air.' },
      },
      {
        dur: 2.8,
        cam: { at: 'spider', offset: [3, 1.8, 5.5], look: 'actor:vesper' },
        say: { speaker: 'spider', text: '(stops where she landed — legs open, still, unthreatening)' },
      },
      {
        dur: 3.2,
        cam: { at: 'actor:vesper', offset: [4, 2.2, 6], look: 'spider' },
        say: { speaker: 'vesper', text: 'Your routes cross my nursery routes. I have counted every torn thread.' },
        act: { actor: 'vesper', face: 'spider' },
      },
      {
        dur: 3.0,
        cam: { at: 'start', offset: [0, 2.4, 8], look: 'spider' },
        say: { speaker: 'sign', text: 'Neither of them moved. The canopy held its breath.' },
        flag: ['vesperConfronted', true],
      },
    ],
  },
  reconciliation: {
    id: 'reconciliation',
    stage: 90,
    chapter: 9,
    beats: [
      {
        dur: 3.4,
        cam: { at: 'start', offset: [0, 2.8, 9.5], look: 'start', lookOffset: [0, 0.8, 0] },
        say: { speaker: 'sign', text: 'A torn silk route, sagging between the branches. Work for small hands — and wings.' },
      },
      {
        dur: 3.6,
        cam: { at: 'actor:vesper', offset: [3.5, 2, 6], look: 'spider' },
        say: { speaker: 'vesper', text: 'You came back to mend it. Not to claim it. …Stand down, all of you.' },
        act: { actor: 'vesper', face: 'spider' },
      },
      {
        dur: 3.4,
        cam: { at: 'actor:moss', offset: [3, 2, 6], look: 'actor:vesper' },
        say: { speaker: 'moss', text: 'Route’s sound enough, then. Told you the map wasn’t the whole story.' },
      },
      {
        dur: 3.6,
        cam: { at: 'actor:luma', offset: [2.5, 1.8, 5.5], look: 'actor:vesper' },
        say: { speaker: 'luma', text: 'Look, look — it’s catching the light! A whole bridge, mended!' },
        flag: ['vesperReconciled', true],
      },
    ],
  },
  final_approach: {
    id: 'final_approach',
    stage: 95,
    chapter: 10,
    beats: [
      {
        dur: 3.2,
        cam: { at: 'goal', offset: [0, 2.5, 8], look: 'goal', lookOffset: [0, 1, 0] },
        say: { speaker: 'sign', text: 'Through the last trees: a porch light. Warm. Waiting.' },
      },
      {
        dur: 3.0,
        cam: { at: 'spider', offset: [3, 1.8, 6], look: 'goal' },
        say: { speaker: 'luma', text: 'Oh! That’s it — that’s home-shaped light, isn’t it?' },
        act: { actor: 'spider', moveTo: 'goal' },
      },
      {
        dur: 3.0,
        cam: { at: 'start', offset: [0, 2.4, 8], look: 'spider' },
        say: { speaker: 'spider', text: '(one excited hop — then two more, toward the light)' },
      },
    ],
  },
};

// ---------------------------------------------------------------- quests
// Optional companion side quests (NP02). Objectives spawn as props resolved
// against stage platforms at load; progress persists in save.story.quests.
export const QUESTS = {
  mossMap: {
    id: 'mossMap',
    giver: 'moss',
    offeredFlag: 'mossMapOffered',
    completeFlag: 'mossMapComplete',
    objectives: [
      { id: 'frag1', stage: 14, platform: 2, offset: [0, 0, 0], type: 'fragment', label: 'Map fragment — the grove bend' },
      { id: 'frag2', stage: 23, platform: 3, offset: [0, 0, 0], type: 'fragment', label: 'Map fragment — the deep hollow' },
      { id: 'frag3', stage: 38, platform: 4, offset: [0, 0, 0], type: 'fragment', label: 'Map fragment — the moving logs' },
    ],
  },
  lumaLights: {
    id: 'lumaLights',
    giver: 'luma',
    offeredFlag: 'lumaFriend',
    completeFlag: 'lumaLightsComplete',
    objectives: [
      { id: 'light1', stage: 52, platform: 2, offset: [0.6, 1.1, 0], type: 'light', label: 'A sleeping light' },
      { id: 'light2', stage: 56, platform: 3, offset: [-0.6, 1.1, 0], type: 'light', label: 'A sleeping light' },
      { id: 'light3', stage: 63, platform: 2, offset: [0.4, 1.1, 0.4], type: 'light', label: 'A sleeping light' },
      { id: 'light4', stage: 68, platform: 4, offset: [0, 1.1, -0.4], type: 'light', label: 'A sleeping light' },
    ],
  },
  vesperRoute: {
    id: 'vesperRoute',
    giver: 'vesper',
    offeredFlag: 'vesperReconciled',
    completeFlag: 'vesperRouteComplete',
    objectives: [
      { id: 'silk1', stage: 92, platform: 2, offset: [0, 5.5, 0], type: 'silk', label: 'Broken silk point' },
      { id: 'silk2', stage: 96, platform: 4, offset: [0, 5.5, 0], type: 'silk', label: 'Broken silk point' },
      { id: 'silk3', stage: 99, platform: 3, offset: [0, 5.5, 0], type: 'silk', label: 'Broken silk point' },
    ],
  },
};

// Forest Memories collection entries. Unlock condition: a story flag, a
// completed dialogue, or a seen cutscene (checked by Game._checkMemories).
export const MEMORIES = [
  { id: 'the_storm', title: 'The Storm', text: 'The night the sky took her home — and the long way back began.', hint: 'Where the journey began.', flag: 'chapter1_seen' },
  { id: 'moss_meeting', title: "A Beetle's Map", text: 'Moss, met among the mushrooms — cautious, dry, and secretly kind.', hint: 'Someone in the grove knows the paths.', flag: 'metMoss' },
  { id: 'moss_rescue', title: 'A Bridge for Friends', text: 'A thread across the Fallen Woods, and a friendship that needed no map.', hint: 'Help a beetle who is stuck high up.', flag: 'mossFriend' },
  { id: 'map_complete', title: 'The Whole Map', text: 'Every torn scrap gathered — the forest, remembered.', hint: 'Moss is missing pieces of his map…', flag: 'mossMapComplete' },
  { id: 'luma_meeting', title: 'The Little Light', text: 'Luma, who names every stone and fears no dark she hasn’t decorated.', hint: 'Something is glowing in the Twilight Forest.', flag: 'lumaFriend' },
  { id: 'luma_lights', title: 'A Thousand Little Lights', text: 'The old path remembers how to shine, one small light at a time.', hint: 'Luma misses the lights along an old path.', flag: 'lumaLightsComplete' },
  { id: 'vesper_nest', title: 'Why She Fights', text: 'A flooded nest, a hundred small hostages, and a captain doing her sums.', hint: 'See why the wasps guard their sky.', flag: 'vesperUnderstood' },
  { id: 'old_roots', title: 'The Old Roots', text: 'The storm broke connections everywhere — not just at the nest.', hint: 'Listen at the roots of the oldest tree.', cutscene: 'old_roots' },
  { id: 'nursery_route', title: 'The Broken Nursery Route', text: 'Silk reconnected, point by patient point. The way up is safe again.', hint: 'Vesper has a route that needs mending.', flag: 'vesperRouteComplete' },
  { id: 'homecoming', title: 'The Long Way Home', text: 'Porch light, a familiar hand, and everyone she met carrying a little of the road.', hint: 'Finish the journey.', flag: 'homecomingDone' },
];

export const QUEST_IDS = new Set(Object.keys(QUESTS));
export const OBJECTIVE_IDS = new Set(Object.values(QUESTS).flatMap((q) => q.objectives.map((o) => o.id)));
export const MEMORY_IDS = new Set(MEMORIES.map((m) => m.id));

export const CUTSCENE_IDS = new Set(Object.keys(CUTSCENES));
export const DIALOGUE_IDS = new Set(Object.keys(DIALOGUES));

export function chapterForStage(stageId) {
  return Math.min(10, Math.max(1, Math.floor((stageId - 1) / 10) + 1));
}
