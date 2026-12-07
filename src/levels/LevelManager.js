import * as THREE from 'three';
import { getStageData } from './LevelData.js';
import { groundHeightAt } from '../physics/CollisionSystem.js';
import { platformColliders, cloneShape, adjustBouncePadHeights } from '../physics/PlatformShapes.js';

/**
 * Loads a stage: builds the world via WorldBuilder, applies previously
 * collected dew (hidden), and exposes runtime data (colliders, hazards,
 * collectible/checkpoint state, snapped spawn/goal positions).
 *
 * Spawn and checkpoint positions are snapped to the collider top below
 * them, so data conventions (centre vs top) can never bury the spider.
 */
export class LevelManager {
  constructor(scene, worldBuilder) {
    this.scene = scene;
    this.worldBuilder = worldBuilder;
    this.runtime = null;
    this.stage = null;
  }

  load(stageId, save) {
    this.dispose();
    const stage = getStageData(stageId);
    // Normalise to the engine's 0-based region index (data uses 1..10).
    stage.regionIndex = THREE.MathUtils.clamp((stage.regionIndex ?? 1) - 1, 0, 9);
    // Visibility floors: never let fog/ambient swallow the playfield.
    stage.theme.fogNear = Math.max(stage.theme.fogNear ?? 25, 26);
    stage.theme.fogFar = Math.max(stage.theme.fogFar ?? 100, 105);
    // Seat bounce pads on the true (shape-aware) surface before building.
    adjustBouncePadHeights(stage);
    const built = this.worldBuilder.buildStage(stage);

    // Apply collected dew from the save.
    const owned = new Set((save && save.dew[stageId]) || []);
    built.collectibles.forEach((c, i) => {
      c.index = i;
      if (owned.has(i)) { c.taken = true; c.mesh.visible = false; }
    });

    const snap = (pos) => {
      const top = groundHeightAt(pos.x, pos.z, built.colliders);
      return new THREE.Vector3(pos.x, top !== null ? top + 0.06 : pos.y, pos.z);
    };

    const startPos = new THREE.Vector3().fromArray(stage.start.position);
    // Data yaw 0 means "face -Z" in three.js lookAt convention; our spider
    // faces +Z at yaw 0, so facing the -Z progression means yaw = PI.
    const startYaw = !stage.start.yaw ? Math.PI : stage.start.yaw;
    const goalPos = new THREE.Vector3().fromArray(stage.goal.position);
    const goalTop = groundHeightAt(goalPos.x, goalPos.z, built.colliders);
    if (goalTop !== null) goalPos.y = goalTop;

    // Mutate (don't copy) checkpoint entries so WorldBuilder.update sees
    // the `activated` flag the Game sets.
    const checkpoints = (built.checkpoints || []).map((cp) => {
      cp.position.copy(snap(cp.position));
      cp.activated = false;
      return cp;
    });

    let lowestTop = Infinity;
    for (const b of built.colliders) lowestTop = Math.min(lowestTop, b.max.y);
    if (!isFinite(lowestTop)) lowestTop = 0;

    // Promote plain {min,max} bounds to real THREE.Box3 instances so the
    // collision code can use Box3.clampPoint/intersectsSphere APIs.
    const toBox3 = (b) => {
      const bx = new THREE.Box3(b.min.clone(), b.max.clone()); // own copies — never alias builder vectors
      bx.kind = b.kind;
      if (b.strength !== undefined) bx.strength = b.strength;
      const sh = cloneShape(b.shape);
      if (sh) bx.shape = sh;
      return bx;
    };
    const colliders = built.colliders.map(toBox3);
    const hazards = (built.hazards || []).map(toBox3);

    // Moving platforms: link data spec -> mesh group + its (single) collider.
    // Collider emission order matches platformColliders() per platform, then bounce pads.
    const movingPlatforms = [];
    {
      let offset = 0;
      stage.platforms.forEach((p, i) => {
        const count = platformColliders(p).length;
        if (p.moving && built.platformGroups && built.platformGroups[i]) {
          const collider = colliders[offset];
          const group = built.platformGroups[i];
          const axis = new THREE.Vector3(
            p.moving.axis === 'x' ? 1 : 0,
            p.moving.axis === 'y' ? 1 : 0,
            p.moving.axis === 'z' ? 1 : 0,
          );
          const entry = {
            group, collider, axis,
            base: group.position.clone(),
            amplitude: p.moving.amplitude ?? 1.5,
            speed: p.moving.speed ?? 0.7,
            phase: p.moving.phase ?? 0,
            delta: new THREE.Vector3(),
          };
          collider.moveDelta = entry.delta;
          movingPlatforms.push(entry);
        }
        offset += count;
      });
    }

    this.runtime = {
      ...built,
      colliders,
      hazards,
      movingPlatforms,
      stage,
      startPosition: snap(startPos),
      startYaw,
      goalPosition: goalPos,
      checkpoints,
      killY: lowestTop - 16,
      wind: new THREE.Vector3(stage.wind?.x || 0, 0, stage.wind?.z || 0),
    };
    this.stage = stage;
    return this.runtime;
  }

  dispose() {
    if (this.runtime) {
      this.worldBuilder.dispose();
      this.runtime = null;
    }
  }
}
