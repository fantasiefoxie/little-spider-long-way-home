import * as THREE from 'three';
import { QUESTS } from './StoryData.js';
import { platformColliders, surfaceHeightAt } from '../physics/PlatformShapes.js';
import { recordObjective, questProgress } from './NarrativeState.js';

const _v = new THREE.Vector3();

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * QuestManager — optional companion side-quest objectives in the world.
 *
 * Restoration rules (NP02.1):
 *  - fragments: collected ⇒ absent forever; uncollected spawn normally.
 *  - lights: collected ⇒ respawn KINDLED (bright + halo) and re-register
 *    their usable web anchor; uncollected spawn sleeping (reveal is
 *    proximity-based and not persisted, by design).
 *  - silk points: collected ⇒ no node, but the restored silk strand is
 *    rebuilt from saved progress; uncollected spawn as broken nodes.
 * Prop builders are shared between the collect path and the restore path
 * so the two can never drift apart.
 *
 * Resource ownership: shared geometries/materials live on the manager and
 * are disposed only in dispose(); per-prop cloned materials (light orbs)
 * and per-strand geometries are tracked and disposed in clear().
 * Both are idempotent (double clear/dispose is a no-op).
 *
 * callbacks = { onObjective(questId, objectiveId, pos, type), onReveal(questId, objectiveId, pos), onSave() }
 */
export class QuestManager {
  constructor(scene, story, callbacks = {}) {
    this.scene = scene;
    this.story = story;
    this.cb = callbacks;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.props = []; // {questId, objective, type, group, head, pos, baseY, revealed, kindled, done, phase, ownMats:[], ownGeos:[]}
    this._silkLines = [];
    this._runtime = null;
    this._disposed = false;
    this._shared = null; // {geos:{}, mats:{}} created lazily, disposed in dispose()
  }

  _sharedRes() {
    if (this._shared) return this._shared;
    const geos = {
      scroll: new THREE.CylinderGeometry(0.16, 0.16, 0.85, 10),
      ribbon: new THREE.TorusGeometry(0.19, 0.045, 6, 14),
      orb: new THREE.SphereGeometry(0.34, 16, 12),
      halo: new THREE.TorusGeometry(0.58, 0.05, 8, 24),
      node: new THREE.SphereGeometry(0.22, 12, 10),
    };
    const mats = {
      parchment: new THREE.MeshStandardMaterial({ color: 0xf3e6cf, roughness: 0.9 }),
      ribbon: new THREE.MeshStandardMaterial({ color: 0xc94f38, roughness: 0.8 }),
      lightBase: new THREE.MeshStandardMaterial({ color: 0xffe9a8, roughness: 0.35, emissive: 0xffc46b, emissiveIntensity: 0.25 }),
      halo: new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
      silkNode: new THREE.MeshStandardMaterial({ color: 0xf6ead2, roughness: 0.7, emissive: 0xffe9b0, emissiveIntensity: 0.5 }),
      silkLine: new THREE.LineBasicMaterial({ color: 0xfff6dd, transparent: true, opacity: 0.9 }),
    };
    this._shared = { geos, mats };
    return this._shared;
  }

  _questUnlocked(questId) {
    // NP02.1 Phase 6 decision: objectives are *early discoveries* — they
    // become available once the giver has been met, before any formal
    // acceptance dialogue. The offer/accept flags gate the RETURN
    // conversations, not discovery. Documented in COMPANION_DESIGN.md.
    const f = this.story.flags || {};
    switch (questId) {
      case 'mossMap': return f.metMoss === true;
      case 'lumaLights': return f.lumaFriend === true;
      case 'vesperRoute': return f.vesperReconciled === true || (this.story.seenCutscenes || []).includes('reconciliation');
      default: return false;
    }
  }

  _isDone(questId, objectiveId) {
    const field = questId === 'mossMap' ? 'fragments' : questId === 'lumaLights' ? 'lit' : 'connected';
    return (this.story.quests?.[questId]?.[field] || []).includes(objectiveId);
  }

  /** Register a usable web anchor (deduped within 0.6u). Returns true if added. */
  _registerAnchor(pos) {
    const anchors = this._runtime?.anchorPoints;
    if (!anchors) return false;
    for (const a of anchors) {
      if (a.distanceToSquared(pos) < 0.36) return false;
    }
    anchors.push(pos.clone());
    return true;
  }

  // ---------------------------------------------------------- prop builders
  // Shared by the initial-spawn and restored-world paths by design.
  _buildFragmentProp() {
    const { geos, mats } = this._sharedRes();
    const g = new THREE.Group();
    const scroll = new THREE.Mesh(geos.scroll, mats.parchment);
    scroll.rotation.z = Math.PI / 2.2;
    scroll.castShadow = true;
    const ribbon = new THREE.Mesh(geos.ribbon, mats.ribbon);
    ribbon.rotation.y = Math.PI / 2.2;
    g.add(scroll, ribbon);
    return { group: g, head: scroll, ownMats: [], ownGeos: [] };
  }

  _buildLightProp(kindled) {
    const { geos, mats } = this._sharedRes();
    const g = new THREE.Group();
    const ownMat = mats.lightBase.clone(); // per-prop cloned material (disposed with the prop)
    const orb = new THREE.Mesh(geos.orb, ownMat);
    orb.castShadow = false;
    const halo = new THREE.Mesh(geos.halo, mats.halo);
    halo.rotation.x = Math.PI / 2.4;
    halo.visible = !!kindled;
    if (kindled) {
      ownMat.emissiveIntensity = 3.2;
      orb.scale.setScalar(1.3);
    }
    g.add(orb, halo);
    return { group: g, head: orb, halo, ownMats: [ownMat], ownGeos: [] };
  }

  _buildSilkStrand(top, bottom) {
    const { mats } = this._sharedRes();
    const mid = top.clone().add(bottom).multiplyScalar(0.5);
    mid.x += 0.6;
    const curve = new THREE.QuadraticBezierCurve3(top, mid, bottom);
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(14));
    const line = new THREE.Line(geo, mats.silkLine);
    return { line, geo };
  }

  _buildSilkNodeProp() {
    const { geos, mats } = this._sharedRes();
    const g = new THREE.Group();
    const node = new THREE.Mesh(geos.node, mats.silkNode);
    node.castShadow = true;
    g.add(node);
    return { group: g, head: node, ownMats: [], ownGeos: [] };
  }

  // ---------------------------------------------------------- spawn / restore
  spawnForStage(stageId, runtime) {
    this.clear();
    this._runtime = runtime || null;
    const platforms = runtime?.stage?.platforms;
    const colliders = runtime?.colliders || [];
    if (!platforms?.length) return;
    const rand = mulberry(stageId * 7919 + 17);

    for (const quest of Object.values(QUESTS)) {
      if (!this._questUnlocked(quest.id)) continue;
      for (const obj of quest.objectives) {
        if (obj.stage !== stageId) continue;
        const idx = Math.min(platforms.length - 1, Math.max(0, obj.platform < 0 ? platforms.length - 1 : obj.platform));
        const plat = platforms[idx];
        const px = plat.position[0] + (obj.offset?.[0] || 0);
        const pz = plat.position[2] + (obj.offset?.[2] || 0);
        let surf = null;
        for (const c of platformColliders(plat)) {
          const y = surfaceHeightAt(c, px, pz);
          if (y !== null && (surf === null || y > surf)) surf = y;
        }
        if (surf === null) surf = plat.position[1] + plat.size[1] / 2;
        const py = surf + (obj.offset?.[1] || 0);
        const pos = new THREE.Vector3(px, py, pz);
        const done = this._isDone(quest.id, obj.id);
        const phase = rand() * 6.28;

        if (obj.type === 'fragment') {
          if (done) continue; // collected fragments stay gone
          const built = this._buildFragmentProp();
          built.group.position.copy(pos);
          this.group.add(built.group);
          this.props.push({ questId: quest.id, objective: obj, type: obj.type, phase, pos: pos.clone(), baseY: py, revealed: true, kindled: false, done: false, ...built });
        } else if (obj.type === 'light') {
          const built = this._buildLightProp(done);
          built.group.position.copy(pos);
          this.group.add(built.group);
          this.props.push({
            questId: quest.id, objective: obj, type: obj.type, phase,
            pos: pos.clone(), baseY: py,
            revealed: done, kindled: done, done,
            ...built,
          });
          if (done) this._registerAnchor(_v.set(pos.x, pos.y + 7.5, pos.z)); // restored usable anchor
        } else if (obj.type === 'silk') {
          if (done) {
            // Restored strand only — the collectible node does not respawn.
            const bottom = new THREE.Vector3(pos.x, surf + 0.3, pos.z);
            const { line, geo } = this._buildSilkStrand(pos.clone(), bottom);
            this.group.add(line);
            this._silkLines.push({ line, geo });
            this.props.push({
              questId: quest.id, objective: obj, type: obj.type, phase,
              pos: pos.clone(), baseY: py, revealed: true, kindled: false, done: true,
              group: new THREE.Group(), head: null, ownMats: [], ownGeos: [], // strand geo owned by _silkLines
            });
          } else {
            const built = this._buildSilkNodeProp();
            built.group.position.copy(pos);
            this.group.add(built.group);
            this.props.push({ questId: quest.id, objective: obj, type: obj.type, phase, pos: pos.clone(), baseY: py, revealed: true, kindled: false, done: false, ...built });
          }
        }
      }
    }
  }

  update(dt, t, playerPos) {
    for (const prop of this.props) {
      const g = prop.group;
      const d = _v.copy(prop.pos).distanceTo(playerPos);
      if (d < 30 && g.parent) {
        g.position.y = prop.baseY + Math.sin(t * 1.8 + prop.phase) * 0.12;
        g.rotation.y += dt * (prop.type === 'light' ? 0.4 : 0.9);
        if (prop.head && prop.type === 'light') {
          const target = prop.kindled ? 3.2 : prop.revealed ? 2.2 : 0.25;
          prop.head.material.emissiveIntensity += (target - prop.head.material.emissiveIntensity) * Math.min(1, dt * 4);
        }
      }
      if (prop.done) continue;
      if (prop.type === 'fragment') {
        _v.set(prop.pos.x, prop.pos.y + 0.3, prop.pos.z);
        if (_v.distanceTo(playerPos) < 1.6) this._complete(prop, playerPos);
      } else if (prop.type === 'light') {
        if (!prop.revealed && d < 5) {
          prop.revealed = true;
          if (this.cb.onReveal) this.cb.onReveal(prop.questId, prop.objective.id, prop.pos.clone());
        }
        if (prop.revealed && d < 1.7) this._complete(prop, playerPos, true);
      } else if (prop.type === 'silk') {
        if (d < 2.4) this._complete(prop, playerPos, true);
      }
    }
  }

  _complete(prop, playerPos, keepVisible = false) {
    if (prop.done) return;
    prop.done = true;
    const newly = recordObjective(this.story, prop.questId, prop.objective.id);

    if (prop.type === 'light') {
      // Kindled: brighter, halo ring on, and a REAL usable web anchor.
      prop.kindled = true;
      if (prop.halo) prop.halo.visible = true;
      if (prop.head) prop.head.scale.setScalar(1.3);
      this._registerAnchor(_v.set(prop.pos.x, prop.pos.y + 7.5, prop.pos.z));
    }
    if (prop.type === 'silk') {
      const bottom = prop.pos.clone();
      bottom.y = prop.baseY - (prop.objective.offset?.[1] || 5.5) + 0.3;
      const { line, geo } = this._buildSilkStrand(prop.pos.clone(), bottom);
      this.group.add(line);
      this._silkLines.push({ line, geo }); // strand geo owned by _silkLines (disposed in clear)
    }
    if (newly && this.cb.onObjective) this.cb.onObjective(prop.questId, prop.objective.id, prop.pos.clone(), prop.type);
    if (this.cb.onSave) this.cb.onSave();
    if (!keepVisible) {
      this.group.remove(prop.group);
      prop.group.visible = false;
      this._disposeProp(prop);
      this.props = this.props.filter((p) => p !== prop);
    }
  }

  _disposeProp(prop) {
    for (const geo of prop.ownGeos || []) { geo.dispose(); }
    for (const mat of prop.ownMats || []) { mat.dispose(); }
    prop.ownGeos = [];
    prop.ownMats = [];
  }

  clear() {
    for (const prop of this.props) this._disposeProp(prop);
    for (const s of this._silkLines) s.geo.dispose();
    this._silkLines = [];
    this.props = [];
    this.group.clear();
  }

  dispose() {
    if (this._disposed) return;
    this._disposed = true;
    this.clear();
    if (this._shared) {
      for (const geo of Object.values(this._shared.geos)) geo.dispose();
      for (const mat of Object.values(this._shared.mats)) mat.dispose();
      this._shared = null;
    }
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}
