import { defaultStory, sanitizeStory } from '../narrative/NarrativeState.js';

const SAVE_KEY = 'little-spider-save-v1';
export const TOTAL_STAGES = 100;

/** Default fresh save. */
export function defaultSave() {
  return {
    unlockedStage: 1,
    completed: [], // stage ids in completion order
    dew: {}, // { [stageId]: [collectibleIndices] }
    lastStage: 1,
    muted: false,
    quality: 'high',
    sensitivity: 1,
    hints: [], // onboarding hint ids already shown
    checkpoints: {}, // { [stageId]: checkpointIndex } — furthest mid-stage respawn reached
    reducedMotion: false,
    story: defaultStory(), // narrative progression (Narrative Pass 01)
  };
}

const intIn = (v, lo, hi, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.trunc(n))) : fallback;
};

/**
 * Coerce arbitrary parsed JSON into a valid save. Corrupted or partially
 * written saves (wrong types, out-of-range values, junk entries) degrade
 * to safe defaults field-by-field instead of crashing gameplay code that
 * assumes arrays/objects/numbers.
 */
export function sanitizeSave(raw) {
  const save = defaultSave();
  if (!raw || typeof raw !== 'object') return save;

  save.unlockedStage = intIn(raw.unlockedStage, 1, TOTAL_STAGES, 1);
  save.lastStage = intIn(raw.lastStage, 1, TOTAL_STAGES, save.unlockedStage);

  if (Array.isArray(raw.completed)) {
    // Drop (don't clamp) invalid ids: a clamped 250→100 would fabricate progress.
    save.completed = [...new Set(
      raw.completed.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v >= 1 && v <= TOTAL_STAGES),
    )];
  }
  // Unlock must cover every completed stage +1 (self-healing progression).
  if (save.completed.length) {
    save.unlockedStage = Math.max(save.unlockedStage, Math.min(TOTAL_STAGES, Math.max(...save.completed) + 1));
  }

  if (raw.dew && typeof raw.dew === 'object' && !Array.isArray(raw.dew)) {
    for (const [key, val] of Object.entries(raw.dew)) {
      const stageId = intIn(key, 1, TOTAL_STAGES, -1);
      if (stageId < 1 || !Array.isArray(val)) continue;
      save.dew[stageId] = [...new Set(
        val.map((v) => Number(v)).filter((v) => Number.isInteger(v) && v >= 0 && v <= 63),
      )].sort((a, b) => a - b);
    }
  }

  if (raw.checkpoints && typeof raw.checkpoints === 'object' && !Array.isArray(raw.checkpoints)) {
    for (const [key, val] of Object.entries(raw.checkpoints)) {
      const stageId = Number(key);
      const idx = Number(val);
      if (Number.isInteger(stageId) && stageId >= 1 && stageId <= TOTAL_STAGES &&
          Number.isInteger(idx) && idx >= 0 && idx <= 15) save.checkpoints[stageId] = idx;
    }
  }

  if (Array.isArray(raw.hints)) {
    save.hints = [...new Set(raw.hints.filter((h) => typeof h === 'string' && h.length > 0 && h.length <= 32))];
  }

  save.story = sanitizeStory(raw.story);
  save.muted = typeof raw.muted === 'boolean' ? raw.muted : false;
  save.reducedMotion = typeof raw.reducedMotion === 'boolean' ? raw.reducedMotion : false;
  save.quality = ['high', 'medium', 'low'].includes(raw.quality) ? raw.quality : 'high';
  const sens = Number(raw.sensitivity);
  save.sensitivity = Number.isFinite(sens) ? Math.min(2, Math.max(0.4, sens)) : 1;
  return save;
}

export function loadSave() {
  try {
    const rawText = localStorage.getItem(SAVE_KEY);
    if (!rawText) return defaultSave();
    return sanitizeSave(JSON.parse(rawText));
  } catch {
    return defaultSave();
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    /* storage unavailable (private mode) — game still runs */
  }
}

/** Total dew drops collected across all stages. */
export function totalDew(save) {
  let n = 0;
  for (const key of Object.keys(save.dew)) n += save.dew[key].length;
  return n;
}

/** Record completion of a stage with the dew indices gathered this run. */
export function recordComplete(save, stageId, dewIndices) {
  if (!save.completed.includes(stageId)) save.completed.push(stageId);
  save.unlockedStage = Math.max(save.unlockedStage, Math.min(TOTAL_STAGES, stageId + 1));
  save.lastStage = stageId;
  // A completed stage starts fresh next time (no stale checkpoint resume).
  if (save.checkpoints) delete save.checkpoints[stageId];
  if (dewIndices && dewIndices.length) {
    const existing = new Set(save.dew[stageId] || []);
    for (const i of dewIndices) existing.add(i);
    save.dew[stageId] = [...existing].sort((a, b) => a - b);
  }
  writeSave(save);
}

/** Remember the furthest mid-stage checkpoint reached (resume + respawn). */
export function recordCheckpoint(save, stageId, checkpointIndex) {
  if (!save.checkpoints) save.checkpoints = {};
  const prev = save.checkpoints[stageId] ?? -1;
  if (checkpointIndex > prev) {
    save.checkpoints[stageId] = checkpointIndex;
    writeSave(save);
  }
}

export function hasProgress(save) {
  return save.completed.length > 0 || save.unlockedStage > 1;
}
