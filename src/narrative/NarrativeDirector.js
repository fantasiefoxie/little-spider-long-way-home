import * as THREE from 'three';
import { CUTSCENES, DIALOGUES, NPC_DIALOGUES, PLACEMENTS, SIGNS, STAGE_EVENTS } from './StoryData.js';
import { markCutsceneSeen, markDialogueComplete, setFlag, getFlag, recordChoice, questProgress } from './NarrativeState.js';

const _d = new THREE.Vector3();

/**
 * NarrativeDirector — observes the game, decides story events, and owns
 * story-state persistence. It never touches physics/collision directly;
 * the Game supplies positions and executes its decisions.
 *
 * callbacks = {
 *   onDialogue(treeId),            // Game opens DialogueRunner/UI
 *   onCutscene(sceneId),           // Game starts CutsceneDirector
 *   onSave(),                      // persist story (Game writes save)
 *   onDiscoverHiddenAnchor(pos),   // Luma reveals a thread (Game adds anchor)
 *   onRescueGlide(fromPos, toPos), // Moss silk-bridge glide (Game animates via NPCManager)
 * }
 */
export class NarrativeDirector {
  constructor(story, callbacks = {}) {
    this.story = story;
    this.cb = callbacks;
    this.stageId = null;
    this.runtime = null;
    this._signUse = new Map(); // `${stageId}:${flowerIdx}` -> count (cycles lines)
  }

  bindStage(stageId, runtime) {
    this.stageId = stageId;
    this.runtime = runtime;
  }

  placementsFor(stageId) {
    return PLACEMENTS[stageId] || [];
  }

  /**
   * Stage-entry event (checked by Game shortly after spawn settles).
   * Returns {type:'cutscene', id} or null. Seen scenes never re-fire.
   */
  onStageEnter(stageId) {
    const ev = STAGE_EVENTS[stageId];
    if (!ev) return null;
    if (ev.cutscene && !this.story.seenCutscenes.includes(ev.cutscene)) {
      return { type: 'cutscene', id: ev.cutscene };
    }
    return null;
  }

  /** Apply a story flag + persist (via Game save callback). */
  applyFlag(key, value) {
    setFlag(this.story, key, value);
    if (this.cb.onSave) this.cb.onSave();
  }

  markCutsceneDone(id) {
    markCutsceneSeen(this.story, id);
    const ch = CUTSCENES[id]?.chapter;
    if (ch && ch > this.story.chapter) this.story.chapter = ch;
    if (this.cb.onSave) this.cb.onSave();
  }

  markDialogueDone(id, choicesMade = []) {
    markDialogueComplete(this.story, id);
    for (const c of choicesMade) recordChoice(this.story, id, c);
    if (this.cb.onSave) this.cb.onSave();
  }

  hasSeenCutscene(id) { return this.story.seenCutscenes.includes(id); }
  flag(key) { return getFlag(this.story, key); }

  /**
   * Nearest interaction target for the prompt line. Priority:
   * NPC (any placed ally/vesper) > sign at checkpoint/goal flowers.
   * `actors` = [{id, kind:'npc'|'vesper', pos:Vector3, role}] from NPCManager.
   */
  getInteractionTarget(playerPos, actors) {
    let best = null;
    let bestD = Infinity;
    for (const a of actors || []) {
      const d = a.pos.distanceTo(playerPos);
      const radius = a.kind === 'vesper' ? 4.2 : 3.4;
      if (d < radius && d < bestD) {
        bestD = d;
        best = { kind: a.kind === 'vesper' ? 'vesper' : 'npc', id: a.id, role: a.role, pos: a.pos, label: this._npcLabel(a) };
      }
    }
    if (best) return best;

    // Signs live at checkpoint flowers and the goal flower.
    const rt = this.runtime;
    if (rt) {
      const flowers = [...(rt.checkpoints || []).map((c) => c.position), rt.goalPosition].filter(Boolean);
      for (let i = 0; i < flowers.length; i++) {
        const d = flowers[i].distanceTo(playerPos);
        if (d < 3.6 && d < bestD) {
          bestD = d;
          best = { kind: 'sign', id: `sign:${this.stageId}:${i}`, flowerIndex: i, pos: flowers[i], label: 'Read the carved sign' };
        }
      }
    }
    return best;
  }

  /** Relationship/quest-aware dialogue selection (flags, no numbers shown). */
  _variantDialogue(target) {
    const F = (k) => this.flag(k);
    if (target.id === 'moss') {
      if (target.role === 'streamlands' && !F('mossMapComplete') && questProgress(this.story, 'mossMap').complete) return 'moss_map_return';
      if (target.role === 'intro' && this.story.completedDialogues.includes('moss_grove1') && !F('mossMapOffered')) return 'moss_map_offer';
      // Signpost re-offer: if the intro offer was never taken up, Moss
      // offers again here (consumes mossMapStarted via the accept path).
      if (target.role === 'signpost' && F('metMoss') && !F('mossMapStarted')) return 'moss_map_offer';
      if (target.role === 'fallenfarewell' && F('mossFriend')) return 'moss_friend40';
      if (target.role === 'cameo' && F('mossMapComplete')) return 'moss_home100_map';
    }
    if (target.id === 'luma') {
      if (target.role === 'cameo' && !F('lumaLightsComplete') && questProgress(this.story, 'lumaLights').complete) return 'luma_lights_return';
      if (target.role === 'cameo' && F('lumaLightsComplete')) return 'luma_home100_lights';
      // Guide-hint reminder: she still thinks about the sleeping lights.
      if (target.role === 'cameo' && F('lumaGuideHint')) return 'luma_guide55';
    }
    if (target.id === 'vesper') {
      // NP02.1: selection by QUEST PROGRESS, not the completion flag (which
      // only the return dialogue itself writes — requiring it first was circular).
      if (target.role === 'cameo' && !F('vesperRouteSeen') && questProgress(this.story, 'vesperRoute').complete) return 'vesper_route_return';
      if (target.role === 'cameo' && F('vesperRouteComplete')) return 'vesper_home100_route';
    }
    return null;
  }

  _npcLabel(a) {
    const names = { moss: 'Moss', luma: 'Luma', vesper: 'Vesper' };
    return `Talk to ${names[a.id] || a.id}`;
  }

  /** Resolve a target into an action. Returns true when consumed. */
  interact(target) {
    if (!target) return false;
    if (target.kind === 'sign') {
      const region = Math.min(9, Math.max(0, Math.floor((this.stageId - 1) / 10)));
      const lines = SIGNS[region];
      const key = `${this.stageId}:${target.flowerIndex}`;
      const used = this._signUse.get(key) || 0;
      this._signUse.set(key, used + 1);
      const text = lines[(used + this.stageId + (target.flowerIndex || 0)) % lines.length];
      if (this.cb.onDialogue) this.cb.onDialogue(null, { signText: text });
      return true;
    }
    // Quest/relationship variants take precedence over the base tree.
    const variant = this._variantDialogue(target);
    if (variant && DIALOGUES[variant] && this.cb.onDialogue) {
      this.cb.onDialogue(variant);
      return true;
    }
    const dialogueId = NPC_DIALOGUES[`${target.id}:${target.role}`];
    if (dialogueId && DIALOGUES[dialogueId] && this.cb.onDialogue) {
      this.cb.onDialogue(dialogueId);
      return true;
    }
    // Actor present but no authored tree (cameo placement): generic greeting.
    if (this.cb.onDialogue) this.cb.onDialogue(null, { npcId: target.id, role: target.role });
    return true;
  }

  /** Per-frame checks: Luma's hidden-anchor reveal (stage 55). */
  update(playerPos, actors) {
    if (this.stageId !== 55 || this.flag('lumaAnchorFound')) return;
    const luma = (actors || []).find((a) => a.id === 'luma');
    if (!luma) return;
    if (luma.pos.distanceTo(playerPos) < 5) {
      this.applyFlag('lumaAnchorFound', true);
      // Hidden thread floats above the gap after Luma's platform.
      const plats = this.runtime?.stage?.platforms || [];
      const p = plats[3] || plats[0];
      if (p && this.cb.onDiscoverHiddenAnchor) {
        _d.set(p.position[0], p.position[1] + p.size[1] / 2 + 9, p.position[2] - 6);
        this.cb.onDiscoverHiddenAnchor(_d.clone());
      }
    }
  }
}
