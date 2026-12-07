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
 * Spawns objective props (map fragments, sleeping lights, broken silk
 * points) resolved against the stage's shape-aware surfaces, handles
 * proximity reveal/collect/connect, and records progress idempotently
 * into story.quests (persisted by the Game callback). Nothing here is
 * on the critical path: missing every objective still completes the game.
 *
 * callbacks = { onObjective(questId, objectiveId, pos, type), onSave() }
 */
export class QuestManager {
  constructor(scene, story, callbacks = {}) {
    this.scene = scene;
    this.story = story;
    this.cb = callbacks;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.props = []; // {questId, objective, type, group, pos, revealed, done, baseY}
    this._silkLines = [];
    this._mats = null;
  }

  _materials() {
    if (this._mats) return this._mats;
    this._mats = {
      parchment: new THREE.MeshStandardMaterial({ color: 0xf3e6cf, roughness: 0.9 }),
      ribbon: new THREE.MeshStandardMaterial({ color: 0xc94f38, roughness: 0.8 }),
      lightDim: new THREE.MeshStandardMaterial({ color: 0x8a7a4a, roughness: 0.6, emissive: 0xffc46b, emissiveIntensity: 0.25 }),
      lightLit: new THREE.MeshStandardMaterial({ color: 0xffe9a8, roughness: 0.3, emissive: 0xffc46b, emissiveIntensity: 2.2 }),
      silkNode: new THREE.MeshStandardMaterial({ color: 0xf6ead2, roughness: 0.7, emissive: 0xffe9b0, emissiveIntensity: 0.5 }),
      silkLine: new THREE.LineBasicMaterial({ color: 0xfff6dd, transparent: true, opacity: 0.9 }),
    };
    return this._mats;
  }

  _questUnlocked(questId) {
    const f = this.story.flags || {};
    switch (questId) {
      case 'mossMap': return f.metMoss === true;
      case 'lumaLights': return f.lumaFriend === true;
      case 'vesperRoute': return f.vesperReconciled === true || (this.story.seenCutscenes || []).includes('reconciliation');
      default: return false;
    }
  }

  _isDone(questId, objectiveId) {
    const { done } = questProgress(this.story, questId);
    void done;
    const field = questId === 'mossMap' ? 'fragments' : questId === 'lumaLights' ? 'lit' : 'connected';
    return (this.story.quests?.[questId]?.[field] || []).includes(objectiveId);
  }

  spawnForStage(stageId, runtime) {
    this.clear();
    const platforms = runtime?.stage?.platforms;
    const colliders = runtime?.colliders || [];
    if (!platforms?.length) return;
    const rand = mulberry(stageId * 7919 + 17);
    const mat = this._materials();

    for (const quest of Object.values(QUESTS)) {
      if (!this._questUnlocked(quest.id)) continue;
      for (const obj of quest.objectives) {
        if (obj.stage !== stageId) continue;
        if (this._isDone(quest.id, obj.id)) continue;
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
        const g = new THREE.Group();
        g.position.set(px, py, pz);
        let head = null;
        if (obj.type === 'fragment') {
          const scroll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.85, 10), mat.parchment);
          scroll.rotation.z = Math.PI / 2.2;
          scroll.castShadow = true;
          const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 6, 14), mat.ribbon);
          ribbon.rotation.y = Math.PI / 2.2;
          g.add(scroll, ribbon);
          head = scroll;
        } else if (obj.type === 'light') {
          const orb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 16, 12), mat.lightDim.clone());
          orb.castShadow = false;
          g.add(orb);
          head = orb;
        } else { // silk point
          const node = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), mat.silkNode);
          node.castShadow = true;
          g.add(node);
          head = node;
        }
        void rand;
        this.group.add(g);
        this.props.push({
          questId: quest.id, objective: obj, type: obj.type,
          group: g, head, pos: g.position.clone(), baseY: py,
          revealed: obj.type !== 'light', done: false, phase: rand() * 6.28,
        });
      }
    }
  }

  update(dt, t, playerPos) {
    for (const prop of this.props) {
      if (prop.done && prop.type !== 'light') continue;
      const g = prop.group;
      // Gentle bob/spin (frozen when player is far — cheap cull by distance).
      const d = _v.copy(prop.pos).distanceTo(playerPos);
      if (d < 30) {
        g.position.y = prop.baseY + Math.sin(t * 1.8 + prop.phase) * 0.12;
        g.rotation.y += dt * (prop.type === 'light' ? 0.4 : 0.9);
        if (prop.head && prop.type === 'light') {
          const target = prop.revealed ? 2.2 : 0.25;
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
    if (prop.type === 'silk') {
      // Restored strand: a sagging silk line from the node down to the platform surface.
      const top = prop.pos.clone();
      const bottom = prop.pos.clone(); bottom.y = prop.baseY - (prop.objective.offset?.[1] || 5.5) + 0.3;
      const mid = top.clone().add(bottom).multiplyScalar(0.5); mid.x += 0.6;
      const curve = new THREE.QuadraticBezierCurve3(top, mid, bottom);
      const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(14));
      const line = new THREE.Line(geo, this._materials().silkLine);
      this.group.add(line);
      this._silkLines.push(line);
    }
    if (newly && this.cb.onObjective) this.cb.onObjective(prop.questId, prop.objective.id, prop.pos.clone(), prop.type);
    if (this.cb.onSave) this.cb.onSave();
    if (!keepVisible) {
      this.group.remove(prop.group);
      prop.group.visible = false;
      this.props = this.props.filter((p) => p !== prop);
    }
  }

  clear() {
    this.group.clear();
    this.props = [];
    this._silkLines = [];
  }

  dispose() {
    this.clear();
    if (this.group.parent) this.group.parent.remove(this.group);
  }
}
