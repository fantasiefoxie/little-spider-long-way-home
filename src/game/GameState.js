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
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw);
    return { ...defaultSave(), ...parsed };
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
  if (dewIndices && dewIndices.length) {
    const existing = new Set(save.dew[stageId] || []);
    for (const i of dewIndices) existing.add(i);
    save.dew[stageId] = [...existing].sort((a, b) => a - b);
  }
  writeSave(save);
}

export function hasProgress(save) {
  return save.completed.length > 0 || save.unlockedStage > 1;
}
