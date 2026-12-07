import * as THREE from 'three';

/**
 * CutsceneDirector — plays authored beat sequences (camera keys, actor
 * moves, timed dialogue lines, flags, sfx cues) from StoryData.
 *
 * Deterministic and independently skippable: skip() applies every
 * remaining flag immediately and finishes. With reducedMotion, camera
 * moves become hard cuts at beat boundaries instead of glides.
 *
 * ctx = {
 *   camera, spider (Object3D group),
 *   anchors: { start: V3, goal: V3 },
 *   actors: Map<string, Object3D>,   // 'moss' | 'luma' | 'vesper' | ...
 *   reducedMotion: boolean,
 * }
 * callbacks = { onLine(speakerId, text|null), onFlag(key, value), onSfx(name), onDone(id) }
 */

const _pos = new THREE.Vector3();
const _look = new THREE.Vector3();
const _fromPos = new THREE.Vector3();
const _toPos = new THREE.Vector3();
const _fromLook = new THREE.Vector3();
const _toLook = new THREE.Vector3();
const _smooth = (t) => t * t * (3 - 2 * t);

export class CutsceneDirector {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.playing = false;
    this.scene = null;
    this.beatIndex = -1;
    this.beatT = 0;
    this.ctx = null;
    this._actorFrom = new Map();
  }

  get isPlaying() { return this.playing; }

  play(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.playing = true;
    this.beatIndex = -1;
    this.beatT = 0;
    this._actorFrom.clear();
    // Seed camera keys from the live camera so the first beat glides in.
    _fromPos.copy(ctx.camera.position);
    ctx.camera.getWorldDirection(_look);
    _fromLook.copy(ctx.camera.position).add(_look);
    this._nextBeat();
  }

  skip() {
    if (!this.playing || !this.scene) return;
    // Apply every remaining beat's flags (progression effects survive skips),
    // then finish cleanly.
    for (let i = this.beatIndex; i < this.scene.beats.length; i++) {
      const b = this.scene.beats[i];
      if (b.flag && this.cb.onFlag) this.cb.onFlag(b.flag[0], b.flag[1]);
    }
    this._finish();
  }

  update(dt) {
    if (!this.playing || !this.scene) return false;
    const beat = this.scene.beats[this.beatIndex];
    if (!beat) { this._finish(); return false; }
    this.beatT += dt;
    const rawK = Math.min(1, this.beatT / Math.max(beat.dur, 0.01));
    const k = this.ctx.reducedMotion ? 1 : _smooth(rawK);

    // Camera glide between keys.
    if (beat.cam) {
      this.ctx.camera.position.lerpVectors(_fromPos, _toPos, k);
      _look.lerpVectors(_fromLook, _toLook, k);
      this.ctx.camera.lookAt(_look);
    }
    // Actor moves.
    if (beat.act) {
      const actor = this._actor(beat.act.actor);
      const from = this._actorFrom.get(beat.act.actor);
      if (actor && from && beat._moveToVec) {
        actor.position.lerpVectors(from, beat._moveToVec, k);
      }
    }
    if (rawK >= 1) {
      // Settle actor exactly at target (avoids float drift).
      if (beat.act) {
        const actor = this._actor(beat.act.actor);
        if (actor && beat._moveToVec) actor.position.copy(beat._moveToVec);
      }
      this._nextBeat();
    }
    return this.playing;
  }

  _nextBeat() {
    this.beatIndex++;
    this.beatT = 0;
    const beat = this.scene.beats[this.beatIndex];
    if (!beat) { this._finish(); return; }

    // Camera keys from the previous pose to this beat's pose.
    if (beat.cam) {
      _fromPos.copy(this.ctx.camera.position);
      // Previous look: current camera forward applied to its position.
      this.ctx.camera.getWorldDirection(_look);
      _fromLook.copy(this.ctx.camera.position).add(_look);
      this._resolveRef(beat.cam.at, beat.cam.offset, _toPos);
      const lookRef = beat.cam.look || beat.cam.at;
      this._resolveRef(lookRef, beat.cam.lookOffset, _toLook);
      if (this.ctx.reducedMotion) {
        this.ctx.camera.position.copy(_toPos);
        this.ctx.camera.lookAt(_toLook);
      }
    }
    // Actor move setup.
    if (beat.act) {
      const actor = this._actor(beat.act.actor);
      if (actor) {
        this._actorFrom.set(beat.act.actor, actor.position.clone());
        if (beat.act.moveTo) {
          if (!beat._moveToVec) beat._moveToVec = new THREE.Vector3();
          this._resolveRef(beat.act.moveTo, null, beat._moveToVec);
          // Stop beside actors instead of overlapping them.
          if (typeof beat.act.moveTo === 'string' && beat.act.moveTo.startsWith('actor:')) {
            _pos.copy(actor.position).sub(beat._moveToVec); _pos.y = 0;
            if (_pos.lengthSq() < 0.01) _pos.set(0, 0, 1);
            _pos.normalize().multiplyScalar(1.4);
            beat._moveToVec.add(_pos);
            beat._moveToVec.y = actor.position.y;
          }
        }
        if (beat.act.face) {
          const target = this._resolveRef(beat.act.face, null, _pos);
          if (target) actor.rotation.y = Math.atan2(target.x - actor.position.x, target.z - actor.position.z);
        }
      }
    }
    if (beat.say && this.cb.onLine) this.cb.onLine(beat.say.speaker, beat.say.text);
    if (beat.flag && this.cb.onFlag) this.cb.onFlag(beat.flag[0], beat.flag[1]);
    if (beat.sfx && this.cb.onSfx) this.cb.onSfx(beat.sfx);
    this._currentActActor = beat.act?.actor || null;
  }

  _finish() {
    if (!this.playing) return;
    this.playing = false;
    if (this.cb.onLine) this.cb.onLine(null, null);
    const id = this.scene?.id;
    this.scene = null;
    if (this.cb.onDone) this.cb.onDone(id);
  }

  _actor(id) {
    if (id === 'spider') return this.ctx.spider;
    return this.ctx.actors?.get(id) || null;
  }

  /** Resolve an anchor reference (+ optional offset) into `out`. Returns out or null. */
  _resolveRef(ref, offset, out) {
    if (!ref || !out) return null;
    if (Array.isArray(ref)) {
      out.set(ref[0], ref[1], ref[2]);
    } else if (ref === 'start') {
      out.copy(this.ctx.anchors.start);
    } else if (ref === 'goal') {
      out.copy(this.ctx.anchors.goal);
    } else if (ref === 'above-start') {
      out.copy(this.ctx.anchors.start).add(_pos.set(0, 13, -16));
    } else if (ref === 'spider') {
      out.copy(this.ctx.spider.position);
    } else if (typeof ref === 'string' && ref.startsWith('actor:')) {
      const a = this._actor(ref.slice(6));
      if (!a) return null;
      out.copy(a.position);
    } else {
      return null;
    }
    if (offset) out.add(_pos.set(offset[0], offset[1], offset[2]));
    return out;
  }
}
