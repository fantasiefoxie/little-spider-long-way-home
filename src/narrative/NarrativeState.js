import { CUTSCENE_IDS, DIALOGUE_IDS, QUESTS, MEMORY_IDS } from './StoryData.js';

/**
 * Narrative save state — pure logic, no DOM/physics.
 *
 * story = {
 *   seenCutscenes: string[],       // completed (or skipped-with-effects) scenes
 *   completedDialogues: string[],  // dialogue trees finished at least once
 *   flags: { [key]: boolean|string|number },
 *   choices: { [dialogueId]: string[] }, // chosen choice ids per dialogue
 *   chapter: number                // furthest chapter reached (1..10)
 * }
 *
 * Sanitization is strict: unknown ids are dropped (content may be renamed
 * between versions without breaking saves), collections are size-capped,
 * flags are validated to scalar types.
 */

const MAX_SEEN = 64;
const MAX_FLAGS = 64;
const MAX_CHOICES_PER_DIALOGUE = 16;

export function defaultStory() {
  return {
    seenCutscenes: [],
    completedDialogues: [],
    flags: {},
    choices: {},
    chapter: 1,
    quests: {
      mossMap: { fragments: [] },
      lumaLights: { lit: [] },
      vesperRoute: { connected: [] },
    },
    memories: [],
  };
}

const QUEST_FIELDS = { mossMap: 'fragments', lumaLights: 'lit', vesperRoute: 'connected' };

export function sanitizeQuests(raw) {
  const out = defaultStory().quests;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [questId, field] of Object.entries(QUEST_FIELDS)) {
    const valid = new Set((QUESTS[questId]?.objectives || []).map((o) => o.id));
    const list = raw[questId]?.[field];
    if (Array.isArray(list)) {
      out[questId][field] = [...new Set(list.filter((v) => typeof v === 'string' && valid.has(v)))];
    }
  }
  return out;
}

/** Idempotent objective recording. Returns true when newly recorded. */
export function recordObjective(story, questId, objectiveId) {
  const field = QUEST_FIELDS[questId];
  if (!field || !story.quests?.[questId]) return false;
  const list = story.quests[questId][field];
  if (list.includes(objectiveId)) return false;
  list.push(objectiveId);
  return true;
}

export function questProgress(story, questId) {
  const field = QUEST_FIELDS[questId];
  const total = QUESTS[questId]?.objectives.length || 0;
  const done = field ? (story.quests?.[questId]?.[field].length || 0) : 0;
  return { done, total, complete: total > 0 && done >= total };
}

export function unlockMemory(story, memoryId) {
  if (!story.memories.includes(memoryId)) {
    story.memories.push(memoryId);
    return true;
  }
  return false;
}

const validId = (v, set) => typeof v === 'string' && set.has(v);

export function sanitizeStory(raw) {
  const story = defaultStory();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return story;

  if (Array.isArray(raw.seenCutscenes)) {
    story.seenCutscenes = [...new Set(raw.seenCutscenes.filter((v) => validId(v, CUTSCENE_IDS)))].slice(0, MAX_SEEN);
  }
  if (Array.isArray(raw.completedDialogues)) {
    story.completedDialogues = [...new Set(raw.completedDialogues.filter((v) => validId(v, DIALOGUE_IDS)))].slice(0, MAX_SEEN);
  }
  if (raw.flags && typeof raw.flags === 'object' && !Array.isArray(raw.flags)) {
    let n = 0;
    for (const [k, v] of Object.entries(raw.flags)) {
      if (n >= MAX_FLAGS) break;
      if (typeof k !== 'string' || k.length === 0 || k.length > 40) continue;
      if (typeof v === 'boolean' || (typeof v === 'string' && v.length <= 40) ||
          (typeof v === 'number' && Number.isFinite(v))) {
        story.flags[k] = v;
        n++;
      }
    }
  }
  if (raw.choices && typeof raw.choices === 'object' && !Array.isArray(raw.choices)) {
    for (const [dlgId, list] of Object.entries(raw.choices)) {
      if (!DIALOGUE_IDS.has(dlgId) || !Array.isArray(list)) continue;
      story.choices[dlgId] = list.filter((c) => typeof c === 'string' && c.length <= 40).slice(0, MAX_CHOICES_PER_DIALOGUE);
    }
  }
  const ch = Number(raw.chapter);
  story.chapter = Number.isInteger(ch) ? Math.min(10, Math.max(1, ch)) : 1;
  story.quests = sanitizeQuests(raw.quests);
  if (Array.isArray(raw.memories)) {
    story.memories = [...new Set(raw.memories.filter((v) => typeof v === 'string' && MEMORY_IDS.has(v)))].slice(0, 32);
  }
  return story;
}

export function markCutsceneSeen(story, id) {
  if (!story.seenCutscenes.includes(id)) story.seenCutscenes.push(id);
}

export function markDialogueComplete(story, id) {
  if (!story.completedDialogues.includes(id)) story.completedDialogues.push(id);
}

export function setFlag(story, key, value) {
  story.flags[key] = value;
}

export function getFlag(story, key) {
  return story.flags[key];
}

export function recordChoice(story, dialogueId, choiceId) {
  if (!story.choices[dialogueId]) story.choices[dialogueId] = [];
  story.choices[dialogueId].push(choiceId);
}

export function chapterForStage(stageId) {
  return Math.min(10, Math.max(1, Math.floor((stageId - 1) / 10) + 1));
}
