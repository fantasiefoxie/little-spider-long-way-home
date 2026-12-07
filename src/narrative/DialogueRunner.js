/**
 * Dialogue tree walker — pure logic, no DOM.
 *
 * Tree schema (in StoryData.DIALOGUES):
 *   {
 *     id, chapter,
 *     nodes: {
 *       startId: {
 *         speaker: 'moss'|'luma'|'vesper'|'spider'|'sign',
 *         text: string,
 *         next?: nodeId,                 // linear advance
 *         choices?: [{ label, next, setFlag?: {k:v}, choiceId }],
 *         effects?: [{ flag, value }],   // applied once when node is entered
 *         end?: true                     // advance past this node ends dialogue
 *       }
 *     }
 *   }
 *
 * The runner reports entered nodes/effects through callbacks; presentation
 * (UI panel, choices) is the host's job. Effects of a node fire exactly
 * once per run (re-entering a node via a loop does not re-fire).
 */
export class DialogueRunner {
  constructor(tree, callbacks = {}) {
    this.tree = tree;
    this.onNode = callbacks.onNode || null; // (node, nodeId)
    this.onEffect = callbacks.onEffect || null; // ({flag, value})
    this.onChoice = callbacks.onChoice || null; // (choice, dialogueId)
    this.onEnd = callbacks.onEnd || null;
    this.currentId = null;
    this.entered = new Set();
    this.done = false;
    this.effectsApplied = [];
  }

  start() {
    const startId = this.tree.start || Object.keys(this.tree.nodes)[0];
    this._enter(startId);
    return this.current();
  }

  current() {
    if (this.done || !this.currentId) return null;
    return { id: this.currentId, ...this.tree.nodes[this.currentId] };
  }

  get hasChoices() {
    const n = this.current();
    return !!(n && n.choices && n.choices.length);
  }

  /** Advance linearly (no-op when the node has choices — use choose()). */
  advance() {
    const node = this.current();
    if (!node || node.choices) return this.current();
    if (node.end || !node.next) return this._finish();
    this._enter(node.next);
    return this.current();
  }

  /** Pick a choice by index. Returns the new current node (or null when done). */
  choose(index) {
    const node = this.current();
    const choice = node?.choices?.[index];
    if (!choice) return this.current();
    if (this.onChoice) this.onChoice(choice, this.tree.id);
    if (choice.setFlag) {
      const entries = Array.isArray(choice.setFlag)
        ? choice.setFlag
        : Object.entries(choice.setFlag).map(([flag, value]) => ({ flag, value }));
      for (const e of entries) this._applyEffect(e);
    }
    if (choice.effects) for (const e of choice.effects) this._applyEffect(e);
    if (choice.next) this._enter(choice.next);
    else return this._finish();
    return this.current();
  }

  _enter(id) {
    this.currentId = id;
    const node = this.tree.nodes[id];
    if (!node) return this._finish();
    if (!this.entered.has(id)) {
      this.entered.add(id);
      if (node.effects) for (const e of node.effects) this._applyEffect(e);
    }
    if (this.onNode) this.onNode({ id, ...node }, id);
    // Terminal nodes (end:true) stay OPEN until the player advances —
    // advance() recognises them and finishes there. (Finishing here would
    // hide the final line before it can be read.)
    return node;
  }

  _applyEffect(effect) {
    this.effectsApplied.push(effect);
    if (this.onEffect) this.onEffect(effect);
  }

  _finish() {
    if (!this.done) {
      this.done = true;
      this.currentId = null;
      if (this.onEnd) this.onEnd(this.tree.id, this.effectsApplied);
    }
    return null;
  }
}
