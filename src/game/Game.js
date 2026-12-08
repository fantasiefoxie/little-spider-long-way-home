import * as THREE from 'three';
import { Spider } from '../player/Spider.js';
import { SpiderController, MAX_ROPE_LENGTH } from '../player/SpiderController.js';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera.js';
import { WorldBuilder } from '../world/WorldBuilder.js';
import { LevelManager } from '../levels/LevelManager.js';
import { AudioManager } from '../audio/AudioManager.js';
import { UI } from '../ui/UI.js';
import { loadSave, writeSave, recordComplete, recordCheckpoint, totalDew, TOTAL_STAGES } from './GameState.js';
import { findBestAnchor } from '../physics/SwingPhysics.js';
import { NarrativeDirector } from '../narrative/NarrativeDirector.js';
import { DialogueRunner } from '../narrative/DialogueRunner.js';
import { CutsceneDirector } from '../narrative/CutsceneDirector.js';
import { DIALOGUES, CUTSCENES, CHARACTERS } from '../narrative/StoryData.js';
import { DialogueUI } from '../ui/DialogueUI.js';
import { NPCManager } from '../actors/NPCManager.js';
import { EnemyManager } from '../actors/EnemyManager.js';
import { QuestManager } from '../narrative/QuestManager.js';
import { questProgress, unlockMemory } from '../narrative/NarrativeState.js';
import { MEMORIES } from '../narrative/StoryData.js';
import { buildSpatialGrid, groundHeightAt, topSurfaceWithinReach } from '../physics/CollisionSystem.js';
import { shiftShape } from '../physics/PlatformShapes.js';
import { getStageData } from '../levels/LevelData.js';

const FINALE_LINES = [
  [1.2, 'luma', 'Oh! Look at her. She waited all this time…'],
  [2.7, 'moss', 'Told you the paths come back. Mostly.'],
  [4.1, 'vesper', '…So this is what you were hurrying to. Go on, then. Home.'],
];

const LORE = [
  ['A tiny carved sign: "the garden was home, once."', 'Someone left the gate open. The forest is so big…', 'Home smells like warm rain and baked bread.'],
  ['Giant mushrooms, pulsing softly. Home for someone, maybe.', 'A dewdrop the size of a pearl. Breakfast!', 'The grove hums a low, sleepy tune.'],
  ['Roots older than the house. Older than the garden.', 'High webs sparkle between the branches.', 'Something vast and gentle lives up there.'],
  ['A fallen giant, now a bridge for the small.', 'Moss cushions every landing here.', 'The forest makes room for those who pass kindly.'],
  ['The stream remembers every stone it carries.', 'Best not to swim. Little spiders, big rivers.', 'Waterfall song: home lies past the sound of it.'],
  ['Glowing caps light the way for night wanderers.', 'Fireflies spell out a word you almost know.', 'It is dark here, but never lonely.'],
  ['This tree was already ancient when the house was built.', 'A hollow big enough for a whole village of beetles.', 'Up, up — the roots remember the sky.'],
  ['The wind here carries scents of… somewhere familiar.', 'Treetops like islands in a green sea.', 'Just beyond the canopy: a fence. A garden. Home.'],
  ['A garden fork, enormous as a fallen bridge.', 'Familiar things, grown strange by distance.', 'A watering can. A path. A gate latch painted blue.'],
  ['You know this porch. You know these sounds.', 'Someone is waiting. Someone always was.', 'Home.'],
];

// Canonical lighting presets keyed by region timeOfDay (LevelData now emits
// only these strings). Multipliers tune sun/ambient/fog per preset while the
// theme's own colours still come through.
const LIGHT_PRESETS = {
  morning:   { dir: [-0.55, 0.75, -0.35], sun: 1.0,  hemi: 1.0,  fog: 1.0,  floor: 0.5 },
  midday:    { dir: [0.25, 1.0, -0.2],    sun: 1.25, hemi: 1.1,  fog: 1.18, floor: 0.55 },
  afternoon: { dir: [0.5, 0.72, -0.3],    sun: 1.05, hemi: 0.95, fog: 1.0,  floor: 0.5 },
  evening:   { dir: [0.78, 0.34, 0.28],   sun: 0.85, hemi: 0.8,  fog: 0.92, floor: 0.45 },
  twilight:  { dir: [-0.35, 0.3, 0.55],   sun: 0.62, hemi: 0.95, fog: 0.82, floor: 0.58 },
  night:     { dir: [0.2, 0.55, 0.4],     sun: 0.4,  hemi: 0.65, fog: 0.7,  floor: 0.42 },
};

export class Game {
  constructor(container) {
    this.container = container;
    this.save = loadSave();
    this.state = 'title'; // title | playing | paused | completing | complete
    this.stageId = this.save.lastStage || 1;
    this.sessionDew = new Set();
    this.respawnPoint = new THREE.Vector3();
    this._suppressLockPause = false;
    this._lockUnavailable = false; // pointer lock denied -> drag-look fallback stays playable
    this._stepTimer = 0;
    this._loreCooldown = new Map();
    this._elapsed = 0;
    // Fixed-timestep machinery + game-feel timers.
    this._accumulator = 0;
    this._hitStop = 0;
    this._grace = 0; // post-respawn i-frames
    this.renderPos = new THREE.Vector3();
    this.frameStats = { input: 0, physics: 0, update: 0, render: 0, total: 0, median: 0, p95: 0 };
    this._frameRing = new Float32Array(240);
    this._frameRingIdx = 0;
    this._frameRingCount = 0;
    this._frameStatsCalls = 0;

    this._initRenderer();
    this._initScene();
    // Quality is applied after the scene exists: shadow-map settings live on
    // the sun light, which _initScene creates.
    this._applyQuality(this.save.quality || 'high');
    this._initActors();
    this._initUI();
    this._initNarrative();
    this._initInput();
    this._buildParticles();
    this._loadStage(this.stageId, { backdrop: true });
    this.ui.showTitle(this.save);
    this._bindKeys();

    // Debug/testing hooks + autoplay for screenshots & automated playtests.
    window.__game = this;
    if (new URLSearchParams(location.search).has('debug')) {
      this._debugEl = document.createElement('pre');
      this._debugEl.style.cssText = 'position:fixed;left:10px;bottom:10px;z-index:70;background:rgba(16,26,16,.82);color:#ffe9b0;font:12px/1.5 monospace;padding:8px 10px;border-radius:8px;pointer-events:none;white-space:pre';
      document.body.appendChild(this._debugEl);
    }
    const params = new URLSearchParams(location.search);
    if (params.has('stage')) this.stageId = THREE.MathUtils.clamp(parseInt(params.get('stage')) || 1, 1, 100);
    if (params.has('autoplay')) {
      this.startStage(this.stageId);
    }

    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this._loop());
  }

  // ---------------------------------------------------------------- setup
  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.container.appendChild(this.renderer.domElement);
    // WebGL context loss: controlled message + reload on restore (save is intact).
    const canvasEl = this.renderer.domElement;
    this._ctxLostEl = document.createElement('div');
    this._ctxLostEl.style.cssText = 'position:fixed;inset:0;display:none;place-items:center;background:rgba(16,26,16,.88);color:#ffe9c4;z-index:90;font-family:Georgia,serif;text-align:center;padding:24px';
    this._ctxLostEl.innerHTML = '<div><div style="font-size:28px;margin-bottom:10px">🕷️ The forest flickered…</div><div>Your graphics context was lost (driver reset or tab pressure).<br>Your progress is saved — restoring shortly.</div></div>';
    document.body.appendChild(this._ctxLostEl);
    canvasEl.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this._ctxLostEl.style.display = 'grid';
    });
    canvasEl.addEventListener('webglcontextrestored', () => {
      this._ctxLostEl.style.display = 'none';
      location.reload();
    });
    window.addEventListener('resize', () => this._resize());
  }

  _applyQuality(q) {
    this.save.quality = q;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const settings = {
      high: { dpr: Math.min(dpr, 2), shadow: 2048 },
      medium: { dpr: Math.min(dpr, 1.5), shadow: 1024 },
      low: { dpr: 1, shadow: 1024 },
    }[q] || { dpr, shadow: 2048 };
    this.renderer.setPixelRatio(settings.dpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    if (this.sun) {
      this.sun.shadow.mapSize.set(settings.shadow, settings.shadow);
      if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    }
  }

  _resize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    // Re-apply pixel ratio: DPR can change when moving across monitors.
    const cap = { high: 2, medium: 1.5, low: 1 }[this.save.quality] || 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this._updateParticleScale();
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9fd4a8);
    // Gradient sky dome (top colour per region, warm hazy horizon).
    this.skyUniforms = {
      topColor: { value: new THREE.Color(0x87bfe8) },
      horizonColor: { value: new THREE.Color(0xd9eecb) },
      uTime: { value: 0 },
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(280, 24, 14),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; uniform float uTime; varying vec3 vP; void main(){ vec3 n = normalize(vP); float h = clamp(n.y * 1.6 + 0.12, 0.0, 1.0); float band = sin(n.y * 90.0 + sin(atan(n.z, n.x) * 3.0 + uTime * 0.05) * 1.5) * 0.012; vec3 col = mix(horizonColor, topColor, pow(h, 0.75)) + band; gl_FragColor = vec4(col, 1.0); }',
      }),
    );
    skyDome.frustumCulled = false;
    this.scene.add(skyDome);
    this.skyDome = skyDome;
    // Far plane as tight as the view allows (fog ends ~140u) for depth precision.
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 320);

    this.hemi = new THREE.HemisphereLight(0xcfe8ff, 0x5d7a45, 0.85);
    this.scene.add(this.hemi);
    this.ambient = new THREE.AmbientLight(0xffe9c4, 0.25);
    this.scene.add(this.ambient);

    this.sun = new THREE.DirectionalLight(0xffe3b3, 2.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const s = 60;
    this.sun.shadow.camera.left = -s; this.sun.shadow.camera.right = s;
    this.sun.shadow.camera.top = s; this.sun.shadow.camera.bottom = -s;
    this.sun.shadow.camera.near = 1; this.sun.shadow.camera.far = 180;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.sunDir = new THREE.Vector3(-0.55, 0.75, -0.35);

    // Warm bounce fill from below-opposite for the GI approximation feel.
    this.fill = new THREE.DirectionalLight(0xffd9a8, 0.35);
    this.fill.position.set(-30, -10, 40);
    this.scene.add(this.fill);
  }

  _initActors() {
    this.spider = new Spider();
    this.scene.add(this.spider.group);
    this.controller = new SpiderController(this.spider.group);
    this.camCtrl = new ThirdPersonCamera(this.camera, this.renderer.domElement);
    this.camCtrl.setSensitivity(this.save.sensitivity || 1);

    // Anchor highlight: pulsing ring+sphere on the best available anchor
    // (and a white marker on the engaged anchor while swinging).
    this.anchorHint = new THREE.Group();
    this.anchorHintMat = new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
    const hintBall = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), this.anchorHintMat);
    const hintRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.05, 8, 24), this.anchorHintMat);
    this.anchorHint.add(hintBall, hintRing);
    this.anchorHint.visible = false;
    this.scene.add(this.anchorHint);
    this._seenHints = new Set(this.save.hints || []);
    this._attachCount = 0;
    this._movedDist = 0;
    this._prevSwinging = false;
    this._lastToastAt = -10;
    this._lastPosForMove = new THREE.Vector3();

    // Web visuals: taut cylinder + sagging line + miss tracer.
    this.webGroup = new THREE.Group();
    const webMat = new THREE.MeshBasicMaterial({ color: 0xfffdf2, transparent: true, opacity: 0.95 });
    this.webCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), webMat);
    this.webBlob = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), webMat);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3));
    this.webLine = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xfffdf2, transparent: true, opacity: 0.85 }));
    this.missMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
    this.missCylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 5), this.missMat);
    this.webGroup.add(this.webCylinder, this.webBlob, this.webLine, this.missCylinder);
    this.webCylinder.visible = this.webLine.visible = this.webBlob.visible = this.missCylinder.visible = false;
    this.scene.add(this.webGroup);
    this._missTimer = 0;

    // Web line-of-sight raycaster (shot-time only, not per frame).
    this._webRaycaster = new THREE.Raycaster();
    this._webRaycaster.near = 0.7;

    // Fade overlay for respawn/stage transitions.
    this.fadeEl = document.createElement('div');
    this.fadeEl.style.cssText = 'position:fixed;inset:0;background:#101a10;opacity:0;pointer-events:none;transition:opacity .18s;z-index:60';
    document.body.appendChild(this.fadeEl);

    this._footPlantY = new Array(8).fill(null);
    this._footBases = this.spider.footBases();
    this.audio = new AudioManager();
    this.audio.setMuted(!!this.save.muted);
    this.worldBuilder = new WorldBuilder(this.scene);
    this.levels = new LevelManager(this.scene, this.worldBuilder);
    this.npcManager = new NPCManager(this.scene);
    this.enemyManager = new EnemyManager(this.scene);
  }

  _initNarrative() {
    this.dialogueUI = new DialogueUI(document.getElementById('ui-root'));
    this.dialogueUI.onAdvance = () => this._advanceDialogue();
    this.dialogueUI.onChoice = (i) => this._chooseDialogue(i);

    this.cutsceneDirector = new CutsceneDirector({
      onLine: (speaker, text) => {
        if (speaker === null) this.dialogueUI.hide();
        else {
          const ch = CHARACTERS[speaker] || CHARACTERS.sign;
          this.dialogueUI.showLine(speaker, text);
          this.dialogueUI.nextEl.style.visibility = 'hidden';
        }
      },
      onFlag: (k, v) => this.director.applyFlag(k, v),
      onSfx: (name) => this.audio.sfx(name),
      onDone: (id) => this._onCutsceneDone(id),
    });

    this.questManager = new QuestManager(this.scene, this.save.story, {
      onObjective: (questId, objId, pos, type) => this._onQuestObjective(questId, objId, pos, type),
      onReveal: (questId, objId, pos) => {
        this.burst(pos, 0xffc46b, 10, 1.5, 1.5);
        this.audio.sfx('collect', this._panFor(pos));
      },
      onSave: () => writeSave(this.save),
    });

    this.director = new NarrativeDirector(this.save.story, {
      onSave: () => { writeSave(this.save); this._checkMemories(); },
      onDialogue: (treeId, opts) => this._openDialogue(treeId, opts),
      onDiscoverHiddenAnchor: (pos) => {
        this.runtime.anchorPoints.push(pos.clone());
        this.burst(pos, 0xffe9a8, 22, 3, 3);
        this.audio.sfx('collect', this._panFor(pos));
        this.ui.toast('✨ Luma lights a hidden thread!', 'A new anchor gleams in her light.');
      },
    });
    this._pendingStory = null;
    this._dialogue = null; // {runner, treeId, signMode, choicesMade}
    this._cutsceneT = 0;
  }

  _initUI() {
    const on = (name) => () => {
      this.audio.init();
      this.audio.sfx('click');
    };
    this.ui = new UI({
      onPlay: () => { on()(); this.ui.hideAll(); this.startStage(1, { fresh: true }); },
      onContinue: () => { on()(); this.ui.hideAll(); this.startStage(this.save.lastStage || 1); },
      onSelectStage: (id) => { on()(); this.ui.hideLevelSelect(); this.ui.hidePause(); this.startStage(id); },
      onRestart: () => { on()(); this.ui.hidePause(); this._reloadStage(); },
      onResume: () => { on()(); this.ui.hidePause(); this.resume(); },
      onQuitToTitle: () => { on()(); this.ui.hidePause(); this.ui.hideLevelSelect(); this.quitToTitle(); },
      onNextStage: () => { on()(); this.startStage(Math.min(TOTAL_STAGES, this.stageId + 1)); },
      onReplayStage: () => { on()(); this._reloadStage(); },
      onOpenLevels: () => { on()(); this.ui.showLevelSelect(this.save); },
      onOpenMemories: () => {
        on()();
        this._memoriesReturn = this.state === 'paused' ? 'pause' : 'title';
        this.ui.showMemories?.(this._memoryEntries());
      },
      onCloseMemories: () => {
        this.ui.hideMemories?.();
        if (this._memoriesReturn === 'pause') this.ui.showPause(this.save);
        else this.ui.showTitle(this.save);
      },
      onBackFromLevels: () => {
        on()(); this.ui.hideLevelSelect();
        if (this.state === 'paused') this.ui.showPause();
        else if (this.state === 'title') this.ui.showTitle(this.save);
      },
      onSetMuted: (m) => { this.save.muted = m; writeSave(this.save); this.audio.init(); this.audio.setMuted(m); this.ui.setMuted(m); },
      onSetReducedMotion: (v) => {
        this.save.reducedMotion = v;
        writeSave(this.save);
        this._applyReducedMotion();
        this.ui.setReducedMotion?.(v);
      },
      onSetQuality: (q) => { this._applyQuality(q); writeSave(this.save); },
      onSetSensitivity: (v) => { this.save.sensitivity = v; this.camCtrl.setSensitivity(v); writeSave(this.save); },
    });
    this.ui.setMuted(!!this.save.muted);
    this._applyReducedMotion();
    this.ui.setReducedMotion?.(!!this.save.reducedMotion);
  }

  /** Accessibility: reduced motion (shake off, gentler FOV, no streaks/pulses/hit-stop). */
  _applyReducedMotion() {
    const on = !!this.save.reducedMotion;
    this.camCtrl.reducedMotion = on;
    document.getElementById('ui-root')?.classList.toggle('reduced-motion', on);
  }

  _initInput() {
    this.keys = new Set();
    this.mouseDown = false;
    const canvas = this.renderer.domElement;

    canvas.addEventListener('click', () => {
      this.audio.init();
      if (this.state === 'finale') { this._finaleSkip = true; return; }
      if (this.state === 'playing' && document.pointerLockElement !== canvas) this._requestLock();
    });

    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      if (!locked && this.state === 'playing' && !this._suppressLockPause) {
        // Esc pressed (browser exits lock) — show pause, release web.
        this.controller.releaseWeb(false);
        this.mouseDown = false;
        this.state = 'paused';
        this.ui.showPause();
        this.audio.setSwing(0);
      }
      if (locked) this._suppressLockPause = false;
    });
    // Some browsers fail lock without a rejected promise; treat the error
    // event the same as a denial so the drag-look fallback stays playable.
    document.addEventListener('pointerlockerror', () => { this._lockUnavailable = true; });

    document.addEventListener('mousedown', (e) => {
      if (e.button !== 0 || this.state !== 'playing') return;
      if (!canUseMouseActions(document.pointerLockElement === canvas, this._lockUnavailable)) return;
      this.audio.init();
      this.mouseDown = true;
      this._tryAttachWeb();
    });
    document.addEventListener('mouseup', (e) => {
      if (e.button !== 0) return;
      if (this.mouseDown && this.controller.swinging) {
        this.burst(this.controller.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xffffff, 8, 1.6, 1);
        this.controller.releaseWeb(false, true);
        this.audio.sfx('webRelease');
      }
      this.mouseDown = false;
    });

    // SINGLE wheel router: reel the web while swinging, zoom the camera
    // otherwise. (The camera no longer listens for wheel events itself,
    // so one physical wheel turn can never do both.)
    document.addEventListener('wheel', (e) => {
      if (this.state !== 'playing') return;
      if (!canUseMouseActions(document.pointerLockElement === canvas, this._lockUnavailable)) return;
      const dir = Math.sign(e.deltaY);
      if (this.controller.swinging) this.controller.reel(dir * 1.6);
      else this.camCtrl.zoomBy(dir * 1.2);
    }, { passive: true });

    // Window focus loss (alt-tab etc.) also pauses — pointer-lock exit alone
    // misses cases where lock was never engaged (drag-look fallback).
    window.addEventListener('blur', () => {
      if (['playing', 'dialogue', 'cutscene'].includes(this.state)) this.pauseGame();
    });

    document.addEventListener('visibilitychange', () => {
      // Same path as an alt-tab pause: releases the web and clears held input.
      if (document.hidden) this.pauseGame();
    });
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') e.preventDefault();
      this.keys.add(e.code);
      this.audio.init();
      if (this.state === 'finale' && !e.repeat) { this._finaleSkip = true; return; }
      if (this.state === 'dialogue') {
        if (e.code === 'Escape') { this.pauseGame(); return; }
        if (!e.repeat && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) this._advanceDialogue();
        else if (!e.repeat && /^Digit[1-9]$/.test(e.code)) this._chooseDialogue(Number(e.code.slice(5)) - 1);
        return;
      }
      if (this.state === 'cutscene') {
        if (e.code === 'KeyP' || e.code === 'Escape') { this.pauseGame(); return; }
        if (!e.repeat && this._cutsceneT > 0.8) this.cutsceneDirector.skip();
        return;
      }
      if (this.state === 'playing') {
        if (e.code === 'Space' && !e.repeat) {
          if (this.controller.swinging) {
            this.burst(this.controller.position.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xffe9a8, 10, 1.8, 1.2);
            this.controller.releaseWeb(true, true);
            this.audio.sfx('webRelease');
            this.audio.sfx('jump');
          } else {
            // The spring-off is itself the jump: do not also queue a ground
            // jump, or landing within the buffer window auto-jumps.
            this._jumpQueued = true;
          }
        }
        if (e.code === 'KeyE' && !e.repeat) this._tryInteract();
        if (e.code === 'KeyP') this.pauseGame();
        if (e.code === 'Escape' && document.pointerLockElement !== this.renderer.domElement) this.pauseGame();
      } else if (this.state === 'paused' && (e.code === 'KeyP' || e.code === 'Escape')) {
        this.resume();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      // Prevent Space from re-activating a focused UI button mid-game.
      if (e.code === 'Space' && this.state === 'playing') e.preventDefault();
    });
  }

  _requestLock() {
    const canvas = this.renderer.domElement;
    if (document.pointerLockElement !== canvas) {
      this._suppressLockPause = false;
      const p = canvas.requestPointerLock?.();
      if (p && p.catch) {
        p.catch(() => {
          if (this._lockUnavailable) return;
          this._lockUnavailable = true;
          this._hint('lockfallback', 'Aim without mouse capture', 'Hold Left Mouse to look and shoot.');
        });
      }
    }
  }

  _exitLock(suppress = true) {
    this._suppressLockPause = suppress;
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // ------------------------------------------------------------ particles
  // Pooled particle system (preallocated, reused forever): per-particle
  // size/alpha life curves and drag, driven by a tiny fragment shader.
  _buildParticles() {
    const MAX = 400;
    this._pMax = MAX;
    this._pPos = new Float32Array(MAX * 3);
    this._pCol = new Float32Array(MAX * 3);
    this._pVel = new Float32Array(MAX * 3);
    this._pLife = new Float32Array(MAX);
    this._pMaxLife = new Float32Array(MAX);
    this._pBaseSize = new Float32Array(MAX);
    this._pSize = new Float32Array(MAX);
    this._pAlpha = new Float32Array(MAX);
    for (let i = 0; i < MAX; i++) this._pPos[i * 3 + 1] = -999;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this._pPos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this._pCol, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this._pSize, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this._pAlpha, 1));
    this.particleMat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 600 } },
      transparent: true,
      depthWrite: false,
      vertexShader: [
        'attribute float aSize;', 'attribute float aAlpha;', 'attribute vec3 aColor;',
        'uniform float uScale;', 'varying float vA;', 'varying vec3 vC;',
        'void main(){ vA = aAlpha; vC = aColor;',
        ' vec4 mv = modelViewMatrix * vec4(position, 1.0);',
        ' gl_PointSize = aSize * uScale / max(0.1, -mv.z);',
        ' gl_Position = projectionMatrix * mv; }',
      ].join('\n'),
      fragmentShader: [
        'varying float vA;', 'varying vec3 vC;',
        'void main(){',
        ' float d = length(gl_PointCoord - 0.5);',
        ' float a = smoothstep(0.5, 0.08, d) * vA;',
        ' if (a < 0.01) discard;',
        ' gl_FragColor = vec4(vC, a); }',
      ].join('\n'),
    });
    this.particlePoints = new THREE.Points(geo, this.particleMat);
    this.particlePoints.frustumCulled = false;
    this.particlePoints.renderOrder = 10;
    this.scene.add(this.particlePoints);
    this._pCursor = 0;
    this._updateParticleScale();
  }

  _updateParticleScale() {
    if (!this.particleMat) return;
    const h = this.renderer.domElement.height || window.innerHeight;
    this.particleMat.uniforms.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(31)));
  }

  burst(position, colorHex, count = 18, speed = 4, up = 3) {
    // Pool-exhaustion visibility: warn instead of silently overwriting live particles.
    let alive = 0;
    for (let i = 0; i < this._pMax; i++) if (this._pLife[i] > 0) alive++;
    if (alive > this._pMax - count) console.warn(`[particles] pool near exhaustion: ${alive}/${this._pMax} alive`);
    const c = new THREE.Color(colorHex);
    for (let n = 0; n < count; n++) {
      const i = this._pCursor;
      this._pCursor = (this._pCursor + 1) % this._pMax;
      this._pPos[i * 3] = position.x; this._pPos[i * 3 + 1] = position.y; this._pPos[i * 3 + 2] = position.z;
      const th = Math.random() * Math.PI * 2;
      const sp = speed * (0.4 + Math.random() * 0.8);
      this._pVel[i * 3] = Math.cos(th) * sp;
      this._pVel[i * 3 + 1] = Math.random() * up;
      this._pVel[i * 3 + 2] = Math.sin(th) * sp;
      this._pCol[i * 3] = c.r; this._pCol[i * 3 + 1] = c.g; this._pCol[i * 3 + 2] = c.b;
      const life = 0.6 + Math.random() * 0.7;
      this._pLife[i] = life;
      this._pMaxLife[i] = life;
      this._pBaseSize[i] = 0.13 + Math.random() * 0.13;
      this._pSize[i] = this._pBaseSize[i];
      this._pAlpha[i] = 0;
    }
    const attrs = this.particlePoints.geometry.attributes;
    attrs.position.needsUpdate = true;
    attrs.aColor.needsUpdate = true;
    attrs.aSize.needsUpdate = true;
    attrs.aAlpha.needsUpdate = true;
  }

  _updateParticles(dt) {
    let any = false;
    const drag = Math.max(0, 1 - 2.4 * dt);
    for (let i = 0; i < this._pMax; i++) {
      if (this._pLife[i] <= 0) continue;
      any = true;
      this._pLife[i] -= dt;
      if (this._pLife[i] <= 0) {
        this._pPos[i * 3 + 1] = -999;
        this._pAlpha[i] = 0;
        continue;
      }
      // Gravity + drag, then integrate.
      this._pVel[i * 3 + 1] -= 5 * dt;
      this._pVel[i * 3] *= drag; this._pVel[i * 3 + 1] *= drag; this._pVel[i * 3 + 2] *= drag;
      this._pPos[i * 3] += this._pVel[i * 3] * dt;
      this._pPos[i * 3 + 1] += this._pVel[i * 3 + 1] * dt;
      this._pPos[i * 3 + 2] += this._pVel[i * 3 + 2] * dt;
      // Life curves: fast fade-in, ease-out fade, shrink over life.
      const f = this._pLife[i] / this._pMaxLife[i]; // 1 -> 0
      this._pAlpha[i] = Math.pow(f, 0.6) * Math.min(1, (1 - f) * 10 + 0.02) * 0.95;
      this._pSize[i] = this._pBaseSize[i] * (0.55 + 0.45 * f);
    }
    if (any) {
      const attrs = this.particlePoints.geometry.attributes;
      attrs.position.needsUpdate = true;
      attrs.aSize.needsUpdate = true;
      attrs.aAlpha.needsUpdate = true;
    }
  }

  // ------------------------------------------------------------ stage flow
  _loadStage(stageId, opts = {}) {
    this.runtime = this.levels.load(stageId, this.save);
    // Story cleanup: never carry a stale dialogue/cutscene across a stage load
    // (e.g. Restart from the pause menu while a dialogue is open).
    if (this._dialogue) { this._dialogue = null; this.dialogueUI?.hide(); }
    if (this.cutsceneDirector?.isPlaying) this.cutsceneDirector.skip();
    this.camCtrl.frozen = false;
    this.stageId = stageId;
    this.stage = this.runtime.stage;
    this.sessionDew = new Set();
    this._applyTheme(this.stage.theme);
    this.audio.setRegion(this.stage.regionIndex);
    this.audio.setFinale(false);
    this.respawnPoint.copy(this.runtime.startPosition);
    this.controller.reset(this.runtime.startPosition, this.runtime.startYaw);
    this.controller.victoryMode = false;
    this.spider.setVictory(false);
    // Spatial partitioning for collision broadphase + fixed-step reset.
    // Moving colliders are excluded from the static grid and merged per query.
    const moving = this.runtime.movingPlatforms || [];
    this.colliderGrid = buildSpatialGrid(this.runtime.colliders.filter((c) => !c.moveDelta), 8);
    this._colliderQuery = (pos, r, out) => {
      this.colliderGrid.query(pos.x, pos.y, pos.z, r, out);
      for (const m of moving) out.push(m.collider);
      return out;
    };
    this._simTime = 0;
    this._movedDist = 0;
    this._lastPosForMove.copy(this.runtime.startPosition);
    if (this.anchorHint) this.anchorHint.visible = false;
    this._accumulator = 0;
    this._hitStop = 0;
    this._grace = 0;
    this.spider.group.visible = true;
    this.spider.group.position.copy(this.runtime.startPosition);
    this.renderPos.copy(this.runtime.startPosition);
    this.camCtrl.reset(this.runtime.startPosition, this.runtime.startYaw + Math.PI);
    // Refresh-resume: if a mid-stage checkpoint was reached earlier, spawn
    // there instead of the stage start (respawn point follows).
    const savedCp = this.save.checkpoints?.[stageId];
    if (savedCp !== undefined && this.runtime.checkpoints?.[savedCp]) {
      const cpPos = this.runtime.checkpoints[savedCp].position;
      this.respawnPoint.copy(cpPos);
      this.controller.reset(cpPos, this.runtime.startYaw);
      this.spider.group.position.copy(cpPos);
      this.renderPos.copy(cpPos);
      this.camCtrl.reset(cpPos, this.runtime.startYaw + Math.PI);
    }
    this._updateSun(true);
    // Actors & enemies for this stage (authored placements from StoryData).
    if (this.director) {
      this.director.bindStage(stageId, this.runtime);
      const placements = this.director.placementsFor(stageId);
      this.npcManager.dispose();
      this.enemyManager.dispose();
      this.npcManager.spawnForStage(stageId, this.runtime, placements);
      this.enemyManager.spawnForStage(stageId, this.runtime, placements);
      this.questManager.spawnForStage(stageId, this.runtime);
      // Authored companion segments for this stage. Luma's follow starts
      // only AFTER her intro has been seen (never during its cutscene).
      if (stageId === 51 && this.npcManager.setFollow && this.save.story.seenCutscenes.includes('luma_intro')) {
        this.npcManager.setFollow('luma', () => this.controller.position, { x: 1.8, y: 1.6, z: 1.8 });
      }
      // Stage-90 revisit: if the reconciliation was already witnessed, the
      // cutscene won't replay to start Vesper's lead — restore it here,
      // mirroring Luma's stage-51 revisit branch above.
      if (stageId === 90 && this.npcManager.setFollow && this.save.story.seenCutscenes.includes('reconciliation')) {
        this.npcManager.setFollow('vesper', () => this._vesperLeadTarget(), { x: 0, y: 0, z: 0 });
      }
      if (stageId === 55 && this.npcManager.gotoPoint) {
        const plat = this.runtime.stage.platforms[3] || this.runtime.stage.platforms[0];
        if (plat) {
          this.npcManager.gotoPoint('luma', new THREE.Vector3(plat.position[0], plat.position[1] + plat.size[1] / 2 + 9, plat.position[2] - 6), 2.2);
        }
      }
      // Stage-entry story event (fires shortly after spawn settles).
      const ev = this.director.onStageEnter(stageId);
      this._pendingStory = ev && !opts.backdrop ? { ...ev, t: 0 } : null;
    }
    // Precompile shaders for the new stage under the fade cover (no mid-game hitches),
    // refresh render lists, and raise texture anisotropy to the device cap (once per texture).
    this.renderer.renderLists.dispose();
    this._applyAnisotropy();
    this.renderer.compile(this.scene, this.camera);
    if (!opts.backdrop) this._syncHUD();
  }

  _applyAnisotropy() {
    if (!this._anisoSet) this._anisoSet = new WeakSet();
    const target = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const group = this.runtime && this.runtime.group;
    if (!group) return;
    group.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        const tex = m && m.map;
        if (tex && !this._anisoSet.has(tex)) {
          tex.anisotropy = target;
          tex.needsUpdate = true;
          this._anisoSet.add(tex);
        }
      }
    });
  }

  /** Stereo pan (-0.8..0.8) of a world position relative to the camera — cheap positional audio. */
  _panFor(pos) {
    _panDir.copy(pos).sub(this.camera.position);
    const d = _panDir.length();
    if (d < 0.5) return 0;
    this.camCtrl.right(_panRight);
    return THREE.MathUtils.clamp((_panDir.multiplyScalar(1 / d).dot(_panRight)) * 0.9, -0.8, 0.8);
  }

  _applyTheme(theme) {
    // Sky dome follows the region palette (WorldBuilder still sets fog/background colour).
    const skyC = new THREE.Color(theme.skyColor ?? 0x87bfe8);
    this.skyUniforms.topColor.value.copy(skyC);
    this.skyUniforms.horizonColor.value.copy(skyC)
      .lerp(new THREE.Color(theme.fogColor ?? 0xd9eecb), 0.55)
      .lerp(new THREE.Color(0xfff3d9), 0.18);
    if (this.controller) this.skyDome.position.copy(this.controller.position);

    const preset = LIGHT_PRESETS[theme.timeOfDay] || LIGHT_PRESETS.morning;
    this.hemi.color.set(theme.hemisphereSky ?? 0xcfe8ff);
    this.hemi.groundColor.set(theme.hemisphereGround ?? 0x5d7a45);
    this.hemi.intensity = Math.max((theme.ambientIntensity ?? 0.85) * preset.hemi, preset.floor);
    this.ambient.intensity = this.hemi.intensity * 0.3;
    this.sun.color.set(theme.sunColor ?? 0xffe3b3);
    this.sun.intensity = (theme.sunIntensity ?? 2.2) * preset.sun;
    this.sunDir.set(preset.dir[0], preset.dir[1], preset.dir[2]);
    this.fill.color.set(theme.sunColor ?? 0xffd9a8);
    this.fill.intensity = theme.timeOfDay === 'twilight' || theme.timeOfDay === 'night' ? 0.12 : 0.35;
    // Atmospheric density per preset (fog was just set from theme by WorldBuilder):
    // twilight/night pull the fog closer for mood; floors in LevelManager keep it playable.
    if (this.scene.fog) {
      this.scene.fog.near *= preset.fog;
      this.scene.fog.far *= preset.fog;
    }
  }

  _updateSun(force = false) {
    const p = this.controller.position;
    if (this.skyDome) this.skyDome.position.copy(p);
    const gx = Math.round(p.x / 4) * 4;
    const gy = Math.round(p.y / 4) * 4;
    const gz = Math.round(p.z / 4) * 4;
    if (force || gx !== this._sunGrid?.x || gy !== this._sunGrid?.y || gz !== this._sunGrid?.z) {
      this._sunGrid = { x: gx, y: gy, z: gz };
      this.sun.position.set(gx + this.sunDir.x * 70, gy + this.sunDir.y * 70, gz + this.sunDir.z * 70);
      this.sun.target.position.set(gx, gy, gz);
    }
  }

  startStage(stageId, opts = {}) {
    this.ui.hideAll();
    this._fade(() => {
      if (opts.fresh) {
        // A fresh run must not resume a checkpoint saved earlier: clear it
        // BEFORE the load, which reads it for spawn placement.
        delete this.save.checkpoints?.[stageId];
        this.save.completed = this.save.completed.filter((id) => id !== stageId);
        // Fresh run keeps unlocks and dew already earned.
      }
      this._loadStage(stageId);
      this.save.lastStage = stageId;
      writeSave(this.save);
    });
    this.state = 'playing';
    this.ui.showHUD();
    this._syncHUD();
    const sd = getStageData(stageId);
    const rawName = sd.name || '';
    const title = /^stage\s*\d+/i.test(rawName) ? rawName : `Stage ${stageId} — ${rawName}`;
    this.ui.toast(title, sd.regionName || '');
    // Stage-1 onboarding runs through the contextual hint system in the loop.
    this._requestLock();
  }

  _reloadStage() {
    this.ui.hidePause();
    this.ui.hideAll();
    this._fade(() => this._loadStage(this.stageId));
    this.state = 'playing';
    this.ui.showHUD();
    this._syncHUD();
    this._requestLock();
  }

  pauseGame() {
    if (!['playing', 'dialogue', 'cutscene'].includes(this.state)) return;
    this._prePauseState = this.state;
    if (this.state === 'playing') this.controller.releaseWeb(false);
    this.mouseDown = false;
    this._exitLock(true);
    this.state = 'paused';
    this.ui.showPause(this.save);
    this.audio.setSwing(0);
    this.audio.sfx('click');
  }

  resume() {
    if (this.state !== 'paused') return;
    this.ui.hidePause();
    const back = this._prePauseState || 'playing';
    this._prePauseState = null;
    this.state = back;
    if (back === 'playing') this._requestLock();
  }

  quitToTitle() {
    this._exitLock(true);
    this.state = 'title';
    this.controller.releaseWeb(false);
    this.audio.setSwing(0);
    this.ui.hideAll();
    this.ui.showTitle(this.save);
    this._loadStage(this.save.lastStage || 1, { backdrop: true });
  }

  _completeStage() {
    if (this.state !== 'playing' && this.state !== 'finale') return;
    const id = this.stageId;
    const dewIdx = [...this.save.dew[id] || []];
    recordComplete(this.save, id, dewIdx);
    this.save.lastStage = id;
    writeSave(this.save);
    this.controller.victoryMode = true;
    this.spider.setVictory(true);
    this.audio.sfx('victory');
    this.burst(this.runtime.goalPosition.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xffd76a, 60, 7, 6);
    this.burst(this.controller.position.clone().add(new THREE.Vector3(0, 1, 0)), 0xff9ecb, 40, 5, 5);
    this._completeTimer = 1.25;
    this.state = 'completing';
    this._exitLock(true);
  }

  /**
   * Stage-100 homecoming: a short, skippable sequence — the spider walks
   * to a resting place by the human, the human notices and waves, the
   * camera settles into a wide two-shot, then the normal completion
   * (victory + finale overlay) plays. Any key/click after 1 s skips.
   */
  _startFinale() {
    if (this.state !== 'playing') return;
    this.state = 'finale';
    this._finaleT = 0;
    this._finaleSkip = false;
    this.controller.releaseWeb(false);
    this.controller.velocity.set(0, 0, 0);
    this.controller.grounded = true;
    const humanPos = this.runtime.human?.group?.position;
    const goal = this.runtime.goalPosition;
    this._finaleHumanPos = humanPos ? humanPos.clone() : goal.clone();
    // Resting place: on the porch, between the goal flower and the human.
    _finTo.copy(goal).sub(this._finaleHumanPos); _finTo.y = 0;
    if (_finTo.lengthSq() < 0.01) _finTo.set(0, 0, 1);
    _finTo.normalize();
    this._finaleRest = this._finaleHumanPos.clone().addScaledVector(_finTo, 1.7);
    this._finaleRest.y = goal.y;
    this._exitLock(true);
    this.audio.setFinale(true);
    this.audio.setSwing(0);
    this.ui.promptInteraction(null);
    this._finaleLineIdx = 0;
    // Finale lines adapt to completed companion quests (texture, not outcome).
    const lines = [[1.2, 'luma', 'Oh! Look at her. She waited all this time…']];
    if (this.director.flag('lumaLightsComplete')) lines.push([1.9, 'luma', 'Every light we woke is still awake. I checked. Twice.']);
    lines.push([2.7, 'moss', 'Told you the paths come back. Mostly.']);
    if (this.director.flag('mossMapComplete')) lines.push([3.4, 'moss', '(he unrolls the repaired map with great ceremony)']);
    if (this.director.flag('vesperRouteComplete')) lines.push([4.1, 'vesper', 'The nursery line holds. All the way home.']);
    else if (this.director.flag('vesperShownIntent')) lines.push([4.15, 'vesper', 'You showed me your silk, open-palmed. I have not forgotten.']);
    else if (this.director.flag('vesperConfronted')) lines.push([4.2, 'vesper', '…So this is what you were hurrying to. I watched you dodge my scouts. Go on, then. Home.']);
    else lines.push([4.2, 'vesper', '…So this is what you were hurrying to. Go on, then. Home.']);
    this._finaleLines = lines;
    this.ui.toast('Almost home…', 'Someone is waiting on the porch.');
  }

  /** Wide two-shot camera for the homecoming (finale + stage-100 completion). */
  _updateFinaleCamera(dt, distMul = 1) {
    const p = this.controller.position;
    const humanPos = this._finaleHumanPos || this.runtime.goalPosition;
    const rest = this._finaleRest || p;
    _finMid.copy(p).add(humanPos).multiplyScalar(0.5);
    _finMid.y = rest.y + 2.0;
    _finCam.copy(rest).sub(humanPos); _finCam.y = 0;
    if (_finCam.lengthSq() < 0.01) _finCam.set(0, 0, 1);
    _finCam.normalize();
    const camSideX = -_finCam.z, camSideZ = _finCam.x;
    // From the spider's side, never inside the human or the house wall.
    _finCam.set(
      rest.x + _finCam.x * 8.5 * distMul + camSideX * 4.5 * distMul,
      rest.y + 3.4 * distMul,
      rest.z + _finCam.z * 8.5 * distMul + camSideZ * 4.5 * distMul,
    );
    this.camera.position.lerp(_finCam, 1 - Math.exp(-1.4 * dt));
    this.camera.lookAt(_finMid);
  }

  _finishFinale() {
    this.dialogueUI.hide();
    this.director.applyFlag('homecomingDone', true);
    this.audio.setFinale(false);
    const arm = this.runtime.human?.armR;
    if (arm) arm.rotation.z = 0;
    this.state = 'playing'; // _completeStage guards on playing|finale
    this._completeStage();
  }

  _respawn(hazard = false) {
    this._fade(() => {
      this.controller.reset(this.respawnPoint, this.runtime.startYaw);
      this.spider.group.position.copy(this.respawnPoint);
      this.renderPos.copy(this.respawnPoint);
      // The teleport is not player movement: keep onboarding distance
      // tracking honest and drop any buffered jump from before the fade.
      this._lastPosForMove.copy(this.respawnPoint);
      this._jumpQueued = false;
      this.camCtrl.reset(this.respawnPoint, this.runtime.startYaw + Math.PI);
      this.burst(this.respawnPoint.clone().add(new THREE.Vector3(0, 1, 0)), 0xbfe3ff, 16, 2.5, 2);
    });
    // I-frames: brief hazard immunity (with blink) so respawn can't chain-die.
    this._grace = 0.9;
    this.audio.sfx(hazard ? 'splash' : 'respawn');
  }

  _fade(mid) {
    // Load/reset SYNCHRONOUSLY under the fade cover: deferring the load
    // let gameplay triggers fire against the previous stage (e.g. the old
    // goal re-completing when pressing "Next Stage").
    this.fadeEl.style.opacity = '1';
    if (mid) mid();
    setTimeout(() => { this.fadeEl.style.opacity = '0'; }, 90);
  }

  _syncHUD() {
    if (!this.stage) return;
    const owned = (this.save.dew[this.stageId] || []).length;
    this.ui.updateHUD({
      stageId: this.stageId,
      totalStages: TOTAL_STAGES,
      regionName: this.stage.regionName,
      dew: totalDew(this.save),
      stageDew: owned,
      stageDewTotal: this.runtime?.collectibles.length || 0,
    });
  }

  // ------------------------------------------------------------ gameplay
  /**
   * Line-of-sight for a web shot from `from` to `to`: blocked if the ray
   * passes through a solid platform AABB (shrunk slightly) or hits a
   * substantial occluder mesh (trunks, branches, house) before the anchor.
   */
  _isWebBlocked(from, to) {
    const rt = this.runtime;
    if (!rt) return false;
    const dist = from.distanceTo(to);
    if (dist < 2) return false;
    _losDir.copy(to).sub(from).multiplyScalar(1 / dist);
    this._webRaycaster.set(from, _losDir);
    this._webRaycaster.far = dist - 1.1;
    for (const box of rt.colliders) {
      _losBox.copy(box).expandByScalar(-0.18);
      if (this._webRaycaster.ray.intersectsBox(_losBox, _losHit)) {
        const hitDist = _losHit.distanceTo(from);
        // Ignore hits in the first 1.2u: the ledge you're falling past must
        // not veto the rescue web to the branch directly above it.
        if (hitDist > 1.2 && hitDist < dist - 1.0) return true;
      }
    }
    if (rt.occluders && rt.occluders.length) {
      if (this._webRaycaster.intersectObjects(rt.occluders, false).length) return true;
    }
    return false;
  }

  _memoryEntries() {
    return MEMORIES.map((m) => ({ ...m, unlocked: this.save.story.memories.includes(m.id) }));
  }

  /** Unlock any newly-earned Forest Memories (idempotent, persisted). */
  _checkMemories() {
    const story = this.save.story;
    let changed = false;
    for (const m of MEMORIES) {
      if (story.memories.includes(m.id)) continue;
      const hit =
        (m.flag && this.director.flag(m.flag)) ||
        (m.cutscene && story.seenCutscenes.includes(m.cutscene)) ||
        (m.dialogue && story.completedDialogues.includes(m.dialogue));
      if (hit && unlockMemory(story, m.id)) {
        changed = true;
        this.ui.toast(`📖 Memory remembered — ${m.title}`, '');
        this.audio.sfx('collect');
      }
    }
    if (changed) writeSave(this.save);
  }

  _onQuestObjective(questId, objId, pos, type) {
    const colors = { fragment: 0xffd76a, light: 0xffc46b, silk: 0xfff6dd };
    this.burst(pos, colors[type] || 0xffffff, 20, 3.2, 3);
    this.audio.sfx('collect', this._panFor(pos));
    const { done, total, complete } = questProgress(this.save.story, questId);
    const giverName = { mossMap: 'Moss', lumaLights: 'Luma', vesperRoute: 'Vesper' }[questId] || 'your friend';
    if (complete) {
      this.ui.toast('✦ Quest complete!', `Return to ${giverName} when the way is kind.`);
    } else if (type === 'fragment') {
      this.ui.toast(`Map fragment recovered (${done}/${total})`, 'Moss will want the last one.');
    } else if (type === 'light') {
      this.ui.toast(`Light kindled (${done}/${total})`, 'Luma is one light closer.');
    } else {
      this.ui.toast(`Silk reconnected (${done}/${total})`, 'The nursery route holds a little better.');
    }
    void objId;
  }

  /** Show a contextual onboarding hint once (persisted), rate-limited by toasts. */
  _hint(id, title, sub = '') {
    if (this._seenHints.has(id)) return;
    if (!this._pendingHints) this._pendingHints = [];
    if (this._elapsed - this._lastToastAt < 2.5) {
      // Queue instead of dropping: one-frame transitions (e.g. web release)
      // would otherwise lose the hint forever if it fires too soon after
      // the previous toast.
      if (!this._pendingHints.some((h) => h.id === id)) this._pendingHints.push({ id, title, sub });
      return;
    }
    this._showHint(id, title, sub);
  }

  _showHint(id, title, sub) {
    this._seenHints.add(id);
    this.save.hints = [...this._seenHints];
    writeSave(this.save);
    this._lastToastAt = this._elapsed;
    this.ui.toast(title, sub);
  }

  /** Flush one queued hint when the toast rate-limit window has passed. */
  _flushPendingHint() {
    if (!this._pendingHints?.length) return;
    if (this._elapsed - this._lastToastAt < 2.5) return;
    const next = this._pendingHints.shift();
    if (next && !this._seenHints.has(next.id)) this._showHint(next.id, next.title, next.sub);
  }

  /** Contextual Stage-1 tutorial steps + first-time swing milestones (any stage). */
  _updateOnboarding() {
    this._flushPendingHint();
    const ctl = this.controller;
    const dx = ctl.position.x - this._lastPosForMove.x;
    const dz = ctl.position.z - this._lastPosForMove.z;
    this._movedDist += Math.hypot(dx, dz);
    this._lastPosForMove.copy(ctl.position);

    if (this.stageId === 1) {
      if (!this._seenHints.has('move') && this._movedDist > 2.5) {
        this._hint('move', 'Walk with WASD', 'The grass is springy — SPACE jumps the gaps.');
      }
      if (!this._seenHints.has('jump') && ctl.grounded &&
          ctl.position.z < this.runtime.startPosition.z - 5) {
        this._hint('jump', 'SPACE to jump', 'Aim for the next branch, or leap the gap.');
      }
      // After walking (move hint seen) and genuinely airborne — not the
      // spawn snap-gap fall in the first frames.
      if (!this._seenHints.has('aim') && this._seenHints.has('move') && this._movedDist > 1.5 &&
          !ctl.grounded && !ctl.swinging && (ctl.mode === 'jump' || ctl.mode === 'fall')) {
        this._hint('aim', 'Aim with the mouse', 'HOLD Left Mouse to shoot a web at the glowing branch.');
      }
      if (!this._seenHints.has('swing') && this._attachCount === 1) {
        this._hint('swing', "You're swinging!", 'Pump with WASD · release Left Mouse to fly · SPACE springs off.');
      }
    }
    if (!this._seenHints.has('release') && this._prevSwinging && !ctl.swinging) {
      this._hint('release', 'Let go when it levels', 'Release while the swing is fast and level to launch further.');
    }
    if (!this._seenHints.has('reattach') && this._attachCount >= 2) {
      this._hint('reattach', 'Mid-air reattach!', 'Shoot a new web before you land to chain swings together.');
    }
    this._prevSwinging = ctl.swinging;
  }

  /** Pulsing marker on the best visible anchor (or the engaged one while swinging). */
  _updateAnchorHint(dt) {
    const ctl = this.controller;
    if (this.state !== 'playing') {
      this.anchorHint.visible = false;
      this._hintTarget = null;
      return;
    }
    // The anchor search + line-of-sight costs scale with the level, so it
    // runs at 15 Hz (usual aim-assist rate) instead of every frame; the
    // marker itself still animates every frame.
    this._anchorHintT = (this._anchorHintT || 0) - dt;
    let target = null;
    let engaged = false;
    if (ctl.swinging) {
      target = ctl.swing.anchor;
      engaged = true;
      this._anchorHintT = 0; // refresh immediately after attach/release
    } else if (this._anchorHintT <= 0) {
      const origin = _hintOrigin.copy(this.renderPos); origin.y += 0.55;
      const aim = this.camCtrl.aimDirection(_hintAim);
      const hit = findBestAnchor(origin, aim, this.runtime.anchorPoints, MAX_ROPE_LENGTH, (a, b) => this._isWebBlocked(a, b));
      target = hit ? hit.anchor : null;
      this._hintTarget = target;
      this._anchorHintT = 1 / 15;
    } else {
      target = this._hintTarget;
    }
    if (!target) { this.anchorHint.visible = false; return; }
    this.anchorHint.visible = true;
    this.anchorHint.position.copy(target);
    this.anchorHint.lookAt(this.camera.position);
    const pulse = this.save.reducedMotion ? 1 : 1 + Math.sin(this._elapsed * 6) * 0.14;
    this.anchorHint.scale.setScalar((engaged ? 0.75 : 1) * pulse);
    this.anchorHintMat.color.setHex(engaged ? 0xfff6e0 : 0xffd76a);
    this.anchorHintMat.opacity = engaged ? 0.4 : 0.6;
  }

  _tryAttachWeb() {
    if (!this.runtime) return;
    const origin = this.controller.position.clone().add(new THREE.Vector3(0, 0.55, 0));
    const aim = this.camCtrl.aimDirection(new THREE.Vector3());
    const hit = findBestAnchor(origin, aim, this.runtime.anchorPoints, MAX_ROPE_LENGTH, (a, b) => this._isWebBlocked(a, b));
    this.audio.sfx('webShoot');
    if (hit) {
      this.controller.attachWeb(hit.anchor);
      this.audio.sfx('webAttach');
      this._attachCount++;
      this.burst(hit.anchor, 0xffffff, 10, 1.6, 0.8);
    } else {
      // Miss tracer along the aim direction.
      const end = origin.clone().addScaledVector(aim, 34);
      this._missFrom = origin;
      this._missTo = end;
      this._missTimer = 0.28;
    }
  }

  _tryInteract() {
    if (this.state !== 'playing') return;
    const target = this.director.getInteractionTarget(this.renderPos, this.npcManager.getInteractables());
    if (target) this.director.interact(target);
  }

  // ---------------------------------------------------------- dialogue
  _openDialogue(treeId, opts = {}) {
    if (this.state !== 'playing') return;
    this.state = 'dialogue';
    this.controller.releaseWeb(false);
    this.controller.velocity.set(0, 0, 0);
    this.camCtrl.frozen = true;
    this._exitLock(true);
    this.audio.setSwing(0);
    this.audio.sfx('click');
    this.ui.promptInteraction(null);
    this.anchorHint.visible = false;
    this.dialogueUI.showSkipHint(false);

    if (opts.signText) {
      this._dialogue = { signMode: true, treeId: null };
      this.dialogueUI.showLine('sign', opts.signText);
      return;
    }
    const tree = DIALOGUES[treeId];
    if (!tree) { this._closeDialogue(); return; }
    const choicesMade = [];
    const runner = new DialogueRunner(tree, {
      onNode: (node) => {
        this.dialogueUI.showLine(node.speaker, node.text);
        if (node.choices) this.dialogueUI.showChoices(node.choices);
      },
      onEffect: (e) => this.director.applyFlag(e.flag, e.value),
      onChoice: (choice) => choicesMade.push(choice.choiceId || choice.label),
      onEnd: (id) => {
        this.director.markDialogueDone(id, choicesMade);
        this._closeDialogue();
      },
    });
    this._dialogue = { runner, treeId, signMode: false };
    runner.start();
  }

  _advanceDialogue() {
    if (this.state !== 'dialogue' || !this._dialogue) return;
    if (this._dialogue.signMode) { this._closeDialogue(); return; }
    if (this._dialogue.runner.hasChoices) return; // must pick
    this.audio.sfx('click');
    this._dialogue.runner.advance();
  }

  _chooseDialogue(index) {
    if (this.state !== 'dialogue' || !this._dialogue?.runner) return;
    this.audio.sfx('click');
    this._dialogue.runner.choose(index);
  }

  _closeDialogue() {
    const wasRescue = this._dialogue && this.director.flag('mossRescueReady') && this.stageId === 35;
    this._dialogue = null;
    this.dialogueUI.hide();
    if (this.state === 'dialogue') {
      this.state = 'playing';
      this.camCtrl.frozen = false;
      this._requestLock();
    }
    // Moss rescue beat: after the bridge dialogue, Moss glides across the silk to the spider.
    if (wasRescue && this.npcManager.glideActorTo) {
      const to = this.controller.position.clone();
      this.npcManager.glideActorTo('moss', to, 3.2);
    }
  }

  // ---------------------------------------------------------- cutscenes
  _startCutscene(id) {
    const scene = CUTSCENES[id];
    if (!scene) return;
    this._pendingStory = null;
    this.state = 'cutscene';
    this._cutsceneT = 0;
    this.dialogueUI.showSkipHint(false);
    this.controller.releaseWeb(false);
    this.controller.velocity.set(0, 0, 0);
    this.camCtrl.frozen = true;
    this._exitLock(true);
    this.audio.setSwing(0);
    this.ui.promptInteraction(null);
    this.anchorHint.visible = false;
    this._cutsceneOwned = new Set(this.npcManager.getActorsMap().keys());
    this.cutsceneDirector.play(scene, {
      camera: this.camera,
      spider: this.spider.group,
      anchors: { start: this.runtime.startPosition, goal: this.runtime.goalPosition },
      actors: this.npcManager.getActorsMap(),
      reducedMotion: !!this.save.reducedMotion,
    });
  }

  /** Stage-90 lead point: 6u ahead of the spider's facing, 3.2u up. */
  _vesperLeadTarget() {
    const yaw = this.controller.facingYaw;
    return _leadPos.set(
      this.controller.position.x + Math.sin(yaw) * 6,
      this.controller.position.y + 3.2,
      this.controller.position.z + Math.cos(yaw) * 6,
    );
  }

  _onCutsceneDone(id) {
    this.director.markCutsceneDone(id);
    this.dialogueUI.hide();
    // Restore gameplay: spider to its logical spot (opening deposits her at start).
    if (id === 'opening') {
      this.controller.reset(this.runtime.startPosition, this.runtime.startYaw);
      this.renderPos.copy(this.runtime.startPosition);
    } else {
      this.controller.position.copy(this.spider.group.position);
      this.controller.prevPosition.copy(this.controller.position);
      this.controller.velocity.set(0, 0, 0);
    }
    this.camCtrl.reset(this.controller.position, this.runtime.startYaw + Math.PI);
    this.camCtrl.frozen = false;
    this.state = 'playing';
    // Stage-51: Luma's follow segment begins only now that her intro is done.
    if (id === 'luma_intro' && this.npcManager.setFollow) {
      this.npcManager.setFollow('luma', () => this.controller.position, { x: 1.8, y: 1.6, z: 1.8 });
      this.director.applyFlag('lumaFriend', true); // befriended by witnessing the intro (skip-safe)
    }
    // Stage-90 cooperative beat: Vesper takes point through her former territory.
    if (id === 'reconciliation' && this.npcManager.setFollow) {
      this.npcManager.setFollow('vesper', () => this._vesperLeadTarget(), { x: 0, y: 0, z: 0 });
    }
    this.fadeEl.style.opacity = '1';
    setTimeout(() => { this.fadeEl.style.opacity = '0'; }, 120);
  }

  _checkTriggers(dt) {
    const rt = this.runtime;
    const p = this.controller.position;
    const center = _center.copy(p).add(_halfUp);

    // Collectibles.
    for (const c of rt.collectibles) {
      if (c.taken) continue;
      if (center.distanceToSquared(c.position) < 1.9) {
        c.taken = true;
        c.mesh.visible = false;
        this.sessionDew.add(c.index);
        this.controller.extendFlow(); // dew keeps a momentum chain alive
        const owned = new Set(this.save.dew[this.stageId] || []);
        owned.add(c.index);
        this.save.dew[this.stageId] = [...owned].sort((a, b) => a - b);
        writeSave(this.save);
        this.audio.sfx('collect', this._panFor(c.position));
        this.burst(c.position, c.kind === 'berry' ? 0xff7a6b : c.kind === 'seed' ? 0xffcf5e : 0x9fe8ff, 14, 3, 3);
        this._syncHUD();
      }
    }

    // Mid-stage checkpoints (walk-over activation).
    for (let ci = 0; ci < rt.checkpoints.length; ci++) {
      const cp = rt.checkpoints[ci];
      if (!cp.activated && center.distanceTo(cp.position.clone().add(_halfUp)) < 2.1) {
        cp.activated = true;
        this.respawnPoint.copy(cp.position);
        recordCheckpoint(this.save, this.stageId, ci); // survives refresh mid-stage
        this.spider.setCelebrate();
        if (!this._seenHints.has('checkpoint')) {
          this._seenHints.add('checkpoint');
          this.save.hints = [...this._seenHints];
          writeSave(this.save);
        }
        this.audio.sfx('checkpoint', this._panFor(cp.position));
        this.burst(cp.position.clone().add(_halfUp), 0xffd76a, 24, 3.5, 4);
        this.ui.toast('Checkpoint 🌸', 'You will wake here.');
      }
    }

    // Goal. (Stage 100 diverts into the homecoming sequence instead.)
    if (center.distanceTo(rt.goalPosition.clone().add(_halfUp)) < 2.5) {
      // Vesper's route-return dialogue sits beside the goal: let the player
      // converse first instead of the finale pre-empting the interaction.
      if (this.stageId === TOTAL_STAGES && !this.director.flag('vesperRouteSeen') &&
          questProgress(this.save.story, 'vesperRoute').complete) {
        const vesper = this.npcManager.getActor('vesper');
        if (vesper && vesper.position.distanceTo(p) < 4.5) return;
      }
      if (this.stageId === TOTAL_STAGES) this._startFinale();
      else this._completeStage();
      return;
    }

    // Interaction prompt: nearest story target wins; flowers keep their
    // functional hints when no NPC/sign is nearer.
    let prompt = null;
    const target = this.director.getInteractionTarget(this.renderPos, this.npcManager.getInteractables());
    if (target) {
      prompt = target.label;
    } else {
      for (const cp of rt.checkpoints) {
        if (p.distanceTo(cp.position) < 4) { prompt = !cp.activated ? 'Touch the flower to set your checkpoint' : 'A checkpoint flower'; break; }
      }
      if (!prompt && p.distanceTo(rt.goalPosition) < 5) prompt = this.stageId === 100 ? 'Someone is waiting…' : 'The goal flower — almost there!';
    }
    this.ui.promptInteraction(prompt);
  }

  _collectInput() {
    const fwd = this.camCtrl.forward(new THREE.Vector3());
    const right = this.camCtrl.right(new THREE.Vector3());
    const k = this.keys;
    return {
      moveX: (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0),
      moveZ: (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0),
      jumpPressed: !!this._jumpQueued,
      jumpHeld: k.has('Space'),
      boost: k.has('ShiftLeft') || k.has('ShiftRight'),
      camForward: fwd,
      camRight: right,
    };
  }

  _updateWebVisual(dt, renderPos) {
    const ctl = this.controller;
    const body = _body.copy(renderPos).add(_halfUp);
    if (ctl.swinging) {
      const anchor = ctl.swing.anchor;
      const dist = body.distanceTo(anchor);
      const taut = dist > ctl.swing.ropeLength * 0.9;
      const perfect = ctl.isPerfectWindow(); // gold strand = release now scores
      this.webBlob.visible = true;
      this.webBlob.position.copy(anchor);
      if (taut) {
        this.webCylinder.visible = true;
        this.webLine.visible = false;
        _placeCylinder(this.webCylinder, anchor, body);
        // Tension feedback: the strand warms in colour and thickens under load.
        const thick = 1 + ctl.tension * 0.9;
        this.webCylinder.scale.x = thick;
        this.webCylinder.scale.z = thick;
        if (perfect) this.webCylinder.material.color.setHex(0xffd76a);
        else this.webCylinder.material.color.copy(_webCold).lerp(_webHot, ctl.tension);
      } else {
        this.webCylinder.visible = false;
        this.webLine.visible = true;
        this.webLine.material.color.setHex(perfect ? 0xffd76a : 0xfffdf2);
        const pos = this.webLine.geometry.attributes.position;
        const sag = (ctl.swing.ropeLength - dist) * 0.4 + 0.15;
        for (let i = 0; i < 24; i++) {
          const t = i / 23;
          const x = THREE.MathUtils.lerp(anchor.x, body.x, t);
          const y = THREE.MathUtils.lerp(anchor.y, body.y, t) - Math.sin(t * Math.PI) * sag;
          const z = THREE.MathUtils.lerp(anchor.z, body.z, t);
          pos.setXYZ(i, x, y, z);
        }
        pos.needsUpdate = true;
      }
    } else {
      this.webCylinder.visible = this.webLine.visible = this.webBlob.visible = false;
    }

    if (this._missTimer > 0 && this._missFrom) {
      this._missTimer -= dt;
      this.missCylinder.visible = true;
      this.missMat.opacity = Math.max(0, this._missTimer / 0.28) * 0.7;
      _placeCylinder(this.missCylinder, this._missFrom, this._missTo);
    } else {
      this.missCylinder.visible = false;
    }
  }

  // ------------------------------------------------------------ main loop
  _loop() {
    const tStart = performance.now();
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this._elapsed += dt;
    if (this.skyUniforms) this.skyUniforms.uTime.value = this._elapsed;
    const rt = this.runtime;
    if (!rt) return;

    if (this.state === 'title' || this.state === 'complete') {
      // Scenic idle backdrop.
      const t = this._elapsed * 0.12;
      const c = this.controller.position;
      this.spider.group.position.copy(c);
      this.camera.position.set(c.x + Math.sin(t) * 10, c.y + 3.5 + Math.sin(this._elapsed * 0.3) * 0.8, c.z + Math.cos(t) * 10);
      this.camera.lookAt(c.x, c.y + 1, c.z);
      this.spider.update(dt, { mode: this.state === 'complete' ? 'victory' : 'idle', speed: 0, velocity: _zero, tension: 0 });
      this.worldBuilder.update(dt, this._elapsed, c);
      this._updateSun();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'paused') {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'finale') {
      this._finaleT += dt;
      const ctl = this.controller;
      const p = ctl.position;
      const humanPos = this._finaleHumanPos;
      const rest = this._finaleRest;

      // Walk to the resting place beside the human, then settle & face them.
      _finTo.copy(rest).sub(p); _finTo.y = 0;
      const distRest = _finTo.length();
      const walking = distRest > 0.12;
      let walkSpeed = 0;
      if (walking) {
        _finTo.normalize();
        walkSpeed = 1.5;
        p.addScaledVector(_finTo, Math.min(distRest, walkSpeed * dt));
        ctl.prevPosition.copy(p);
      }
      const faceYaw = Math.atan2(humanPos.x - p.x, humanPos.z - p.z);
      let dy = faceYaw - ctl.facingYaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      ctl.facingYaw += dy * (1 - Math.exp(-6 * dt));
      _finYawQ.setFromAxisAngle(_YUP, ctl.facingYaw);
      this.spider.group.quaternion.copy(_finYawQ);
      this.spider.group.position.copy(p);
      this._computeFootPlant(rt.colliders);
      this.spider.update(dt, {
        mode: walking ? 'walk' : 'idle',
        speed: walkSpeed,
        velocity: walking ? _finTo.clone().multiplyScalar(walkSpeed) : _zero,
        tension: 0,
        grounded: true,
        footPlantY: this._footPlantY,
      });

      // The human notices: gentle wave after a beat (arm rigged by WorldBuilder).
      const arm = rt.human?.armR;
      if (arm) {
        if (this._finaleT > 1.8 && this._finaleT < 4.4) {
          arm.rotation.z = -2.1 + Math.sin(this._finaleT * 6.5) * 0.45;
        } else {
          arm.rotation.z *= Math.max(0, 1 - dt * 3);
        }
      }

      // Ally cameo lines over the reunion (timed, non-interactive).
      const finaleLines = this._finaleLines || FINALE_LINES;
      while (this._finaleLineIdx < finaleLines.length && this._finaleT >= finaleLines[this._finaleLineIdx][0]) {
        const [, who, text] = finaleLines[this._finaleLineIdx++];
        this.dialogueUI.showLine(who, text);
        this.dialogueUI.nextEl.style.visibility = 'hidden';
      }

      // Camera: slow settle into a wide two-shot of spider + human.
      this._updateFinaleCamera(dt, 1);

      this.worldBuilder.update(dt, this._elapsed, p);
      this._updateSun();
      this._updateParticles(dt);
      if ((this._finaleSkip && this._finaleT > 1.0) || this._finaleT > 5.4) this._finishFinale();
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'dialogue') {
      this.npcManager.update(dt, this._elapsed, this.renderPos, { actionsFrozen: true });
      let lookTarget = null;
      const spk = this._dialogue?.runner?.current()?.speaker;
      if (spk && spk !== 'sign') {
        const a = this.npcManager.getActor(spk);
        if (a) lookTarget = a.position;
      }
      this.controller.grounded = true;
      this._computeFootPlant(rt.colliders);
      this.spider.update(dt, {
        mode: 'idle', speed: 0, velocity: _zero, tension: 0, grounded: true,
        footPlantY: this._footPlantY, lookTarget,
      });
      this.camCtrl.update(dt, this.renderPos, _zero, rt.colliders, rt.occluders);
      this.worldBuilder.update(dt, this._elapsed, this.renderPos);
      this._updateSun();
      this._updateParticles(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'cutscene') {
      this._cutsceneT += dt;
      // Skipping is allowed after 0.8 s; make that discoverable.
      this.dialogueUI.showSkipHint(this._cutsceneT > 0.8);
      const actingSpider = this.cutsceneDirector._currentActActor === 'spider';
      this.cutsceneDirector.update(dt);
      if (this.cutsceneDirector.isPlaying) {
        this.npcManager.update(dt, this._elapsed, this.renderPos, { cutsceneOwnedIds: this._cutsceneOwned });
        if (actingSpider) this.renderPos.copy(this.spider.group.position);
        this._computeFootPlant(rt.colliders);
        this.spider.update(dt, {
          mode: actingSpider ? 'fall' : 'idle', speed: 0, velocity: _zero, tension: 0,
          grounded: !actingSpider, footPlantY: this._footPlantY,
        });
        this.worldBuilder.update(dt, this._elapsed, this.renderPos);
        this._updateSun();
        this._updateParticles(dt);
      }
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.state === 'completing') {
      this._completeTimer -= dt;
      this.spider.group.position.copy(this.controller.position);
      this.controller.velocity.multiplyScalar(1 - Math.min(1, dt * 3));
      this.spider.update(dt, { mode: 'victory', speed: 0, velocity: this.controller.velocity, tension: 0 });
      this.worldBuilder.update(dt, this._elapsed, this.controller.position);
      if (this.stageId === TOTAL_STAGES) this._updateFinaleCamera(dt, 1.3); // keep the wide homecoming framing
      else this.camCtrl.update(dt, this.controller.position, this.controller.velocity, rt.colliders, rt.occluders);
      this._updateSun();
      this._updateParticles(dt);
      if (this._completeTimer <= 0) {
        this.state = 'complete';
        const isFinal = this.stageId === TOTAL_STAGES;
        this.ui.showComplete({
          stageId: this.stageId,
          isFinal,
          dewCollected: (this.save.dew[this.stageId] || []).length,
          dewTotal: rt.collectibles.length,
        });
        if (isFinal) this.ui.toast('🏡 You made it home.', `The long way is over — ${totalDew(this.save)} dew drops gathered along the road.`);
      }
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // --- playing: fixed 60 Hz physics, interpolated rendering ---
    // Stage-entry story event fires once the player has settled in.
    if (this._pendingStory) {
      this._pendingStory.t += dt;
      if (this._pendingStory.t > 0.9) {
        const ev = this._pendingStory;
        this._pendingStory = null;
        if (ev.type === 'cutscene') this._startCutscene(ev.id);
      }
    }
    const tInput = performance.now();
    const input = this._collectInput();

    // Hit-stop: brief slow-motion on heavy impacts (input still buffered).
    let timeScale = 1;
    if (this._hitStop > 0 && !this.save.reducedMotion) { this._hitStop -= dt; timeScale = 0.08; }
    this._accumulator = Math.min(this._accumulator + dt * timeScale, 0.25);
    const FIXED = 1 / 60;
    const physWorld = { colliders: rt.colliders, colliderQuery: this._colliderQuery, hazards: rt.hazards, wind: rt.wind };
    let steps = 0;
    while (this._accumulator >= FIXED && steps < 5) {
      this._simTime += FIXED;
      this._updateMovingPlatforms();
      this.controller.update(FIXED, input, physWorld);
      // Enemies decide on the same fixed clock; contact = knockback (never death).
      const pHidden = this._isPlayerHidden(rt);
      if (pHidden && !this._wasHidden) {
        this._hint('hidden', 'Hidden in the leaves', 'Stay still. They lose your trail.');
      }
      this._wasHidden = pHidden;
      for (const ev of this.enemyManager.update(FIXED, this.controller.position, rt.colliders, {
        playerVel: this.controller.velocity,
        playerHidden: pHidden,
      })) {
        this._handleEnemyEvent(ev);
      }
      input.jumpPressed = false; // edge consumed by first step; buffer lives in controller
      this._accumulator -= FIXED;
      steps++;
    }
    if (steps === 5) this._accumulator = 0; // drop backlog rather than spiral
    if (steps > 0) this._jumpQueued = false;
    // WD07: first arrival on the ground layer — teach the new rules once.
    if (this.controller.grounded && rt.groundY !== undefined &&
        this.controller.position.y <= rt.groundY + 0.6) {
      this._hint('groundfall', 'Down on the forest floor', 'Swing back up to a branch — or hide in the leaf piles.');
    }
    const tPhysics = performance.now();

    // Render interpolation between the last two physics states.
    const alpha = THREE.MathUtils.clamp(this._accumulator / FIXED, 0, 1);
    this.renderPos.lerpVectors(this.controller.prevPosition, this.controller.position, alpha);
    this.spider.group.position.copy(this.renderPos);

    const ev = this.controller.events;
    if (ev.jumped) this.audio.sfx('jump');
    if (ev.bounced) {
      this.audio.sfx('bounce', this._panFor(this.controller.position));
      this.spider.triggerLand(0.4);
      this.camCtrl.addTrauma(0.28);
      this._hitStop = Math.max(this._hitStop, 0.03);
    }
    if (ev.landed > 3) {
      this.spider.triggerLand(Math.min(1.8, ev.landed / 11));
      this.audio.sfx('land');
      this.camCtrl.addTrauma(THREE.MathUtils.clamp(ev.landed / 38, 0.12, 0.55));
      if (ev.landed > 15) this._hitStop = Math.max(this._hitStop, 0.055);
      this.burst(this.controller.position.clone().add(new THREE.Vector3(0, 0.2, 0)), 0xd8c9a3, 8, 2, 1);
    }
    if (ev.perfect) {
      // Perfect release: the Flow chain grew. Gold burst + rising chime;
      // teach the mechanic once, then celebrate chain milestones.
      const p = this.controller.position.clone().add(new THREE.Vector3(0, 0.6, 0));
      this.burst(p, 0xffd76a, 12 + ev.perfect * 4, 3.2, 2.6);
      this.audio.sfx('perfect', this._panFor(this.controller.position));
      if (!this._seenHints.has('perfect')) {
        this._hint('perfect', 'Perfect release', 'Chain them without touching ground to build Flow.');
      } else if (ev.perfect === 3 || ev.perfect === 5) {
        this.ui.toast(`Flow ×${ev.perfect}`, 'Momentum carried.');
      }
    }
    this.controller.clearEvents();

    // Footsteps.
    const hSpeed = Math.hypot(this.controller.velocity.x, this.controller.velocity.z);
    if (this.controller.grounded && hSpeed > 1.2) {
      this._stepTimer -= dt;
      if (this._stepTimer <= 0) {
        this.audio.sfx('step');
        this._stepTimer = THREE.MathUtils.clamp(2.6 / hSpeed, 0.18, 0.45);
      }
    }

    // I-frames after respawn: hazards ignored, spider blinks at ~10 Hz.
    this._grace = Math.max(0, this._grace - dt);
    this.spider.group.visible = this._grace > 0 ? (Math.floor(this._elapsed * 12) % 2 === 0) : true;

    // Hazard / fall respawn.
    const fellOut = this.controller.position.y < rt.killY;
    if ((this.controller.hazardHit && this._grace <= 0) || fellOut) {
      this.controller.releaseWeb(false);
      this.camCtrl.addTrauma(0.35);
      this._respawn(!!this.controller.hazardHit && !fellOut);
      this.controller.hazardHit = null;
    }

    this._checkTriggers(dt);
    if (this.state !== 'playing') { // completed during triggers
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Swing audio feedback.
    this.audio.setSwing(this.controller.swinging ? 0.25 + this.controller.tension * 0.75 : 0);

    // Allies idle/animate; narrative proximity checks (Luma's hidden thread).
    this.npcManager.update(dt, this._elapsed, this.renderPos);
    this.questManager.update(dt, this._elapsed, this.renderPos);
    this.director.update(this.renderPos, this.npcManager.getInteractables());

    // Spider animation state (freezes during hit-stop via timeScale).
    this._computeFootPlant(rt.colliders);
    this._updateOnboarding();
    this._updateAnchorHint(dt);
    // Curiosity target: watch the web while swinging, else the nearest dew
    // or the goal flower when close.
    let lookTarget = this.controller.swinging ? this.controller.swing.anchor : null;
    let lookDistSq = 49; // 7u
    if (!lookTarget) {
      for (const c of rt.collectibles) {
        if (c.taken) continue;
        const d = c.position.distanceToSquared(this.renderPos);
        if (d < lookDistSq) { lookDistSq = d; lookTarget = c.position; }
      }
      if (!lookTarget && this.renderPos.distanceToSquared(rt.goalPosition) < 100) lookTarget = rt.goalPosition;
    }
    // Landing anticipation: falling fast toward a surface just below.
    let landingSoon = false;
    if (!this.controller.grounded && this.controller.velocity.y < -4) {
      const g = groundHeightAt(this.renderPos.x, this.renderPos.z, rt.colliders);
      landingSoon = g !== null && g < this.renderPos.y + 0.2 && g > this.renderPos.y - 2.4;
    }
    // Speed streaks at big momentum (off with reduced motion).
    if (!this.save.reducedMotion && hSpeed > 15 && Math.floor(this._elapsed * 60) % 2 === 0) {
      this.burst(this.renderPos, 0xffffff, 1, 0.7, 0.5);
    }
    this.spider.update(dt * timeScale, {
      mode: this.controller.mode,
      speed: hSpeed,
      velocity: this.controller.velocity,
      tension: this.controller.tension,
      grounded: this.controller.grounded,
      footPlantY: this._footPlantY,
      lookTarget,
      landingSoon,
      turn: this.controller.turnRate,
      anchor: this.controller.swinging ? this.controller.swing.anchor : null,
    });

    this.worldBuilder.update(dt, this._elapsed, this.renderPos);
    this.camCtrl.update(dt, this.renderPos, this.controller.velocity, rt.colliders, rt.occluders);
    // WD07: never let the camera sink below the ground layer.
    if (rt.groundY !== undefined) {
      this.camera.position.y = Math.max(this.camera.position.y, rt.groundY + 0.5);
    }
    this._updateWebVisual(dt, this.renderPos);
    this._updateParticles(dt);
    this._updateSun();
    const tUpdate = performance.now();
    this.renderer.render(this.scene, this.camera);
    this._recordFrameStats(tInput - tStart, tPhysics - tInput, tUpdate - tPhysics, performance.now() - tUpdate);
  }

  /**
   * Per-foot ground heights (raycast-down against colliders) converted to
   * spider-local Y, so stance feet plant on the actual surface. Null when
   * airborne or over a void (procedural targets take over).
   */
  _computeFootPlant(colliders) {
    const ctl = this.controller;
    if (!ctl.grounded) { this._footPlantY.fill(null); return; }
    const bodyY = this.spider.body.position.y;
    const originY = this.renderPos.y + bodyY;
    for (let i = 0; i < 8; i++) {
      const b = this._footBases[i];
      _footTmp.set(b.x, 0, b.z).applyAxisAngle(_YUP, ctl.facingYaw);
      const wx = this.renderPos.x + _footTmp.x;
      const wz = this.renderPos.z + _footTmp.z;
      const top = groundHeightAt(wx, wz, colliders);
      this._footPlantY[i] = topSurfaceWithinReach(top, this.renderPos.y) ? (top - originY) : null;
    }
  }

  /** WD07/09 stealth state: grounded on the ground layer, still, in a
   * leaf pile or a ground shrub. */
  _isPlayerHidden(rt) {
    if (!this.controller.grounded || rt.groundY === undefined) return false;
    const pos = this.controller.position;
    if (pos.y > rt.groundY + 1.2) return false;
    const hSpeed = Math.hypot(this.controller.velocity.x, this.controller.velocity.z);
    if (hSpeed > 1.6) return false;
    const inSpot = (s) => Math.hypot(pos.x - s.x, pos.z - s.z) < s.r;
    return (rt.hidingSpots?.some(inSpot) || false) || (rt.shrubHides?.some(inSpot) || false);
  }

  /** Enemy events from the fixed-step EnemyManager: telegraphs warn, hits knock back. */
  _handleEnemyEvent(ev) {
    if (ev.type === 'stun') {
      // Pounce landed: bounce off the stunned enemy.
      this.controller.velocity.y = Math.max(this.controller.velocity.y, 7);
      this.audio.sfx('bounce', this._panFor(ev.pos || this.controller.position));
      this.burst((ev.pos || this.controller.position).clone().add(new THREE.Vector3(0, 0.6, 0)), 0xffffff, 10, 2.2, 2);
      return;
    }
    if (ev.type === 'telegraph') {
      if (this._elapsed - (this._lastWarnAt || 0) > 0.8) {
        this._lastWarnAt = this._elapsed;
        this.audio.sfx('warning', this._panFor(ev.pos || this.controller.position));
      }
      return;
    }
    if (ev.type === 'hit' && this._grace <= 0) {
      const p = this.controller.position;
      _finTo.copy(p).sub(ev.pos); _finTo.y = 0;
      if (_finTo.lengthSq() < 0.01) _finTo.set(0, 0, 1);
      _finTo.normalize();
      this.controller.velocity.x += _finTo.x * 8.5;
      this.controller.velocity.z += _finTo.z * 8.5;
      this.controller.velocity.y = Math.max(this.controller.velocity.y, 3.5);
      this.controller.releaseWeb(false);
      this.controller.breakFlow();
      this._grace = 1.0; // i-frames: no chain hits
      this.camCtrl.addTrauma(0.3);
      this.spider.triggerLand(0.6);
      this.audio.sfx('hit', this._panFor(this.controller.position));
      this.burst(p.clone().add(new THREE.Vector3(0, 0.5, 0)), 0xffd76a, 10, 2.5, 2);
    }
  }

  /** Advance moving platforms one fixed step (mesh + collider + carry delta). */
  _updateMovingPlatforms() {
    const list = this.runtime && this.runtime.movingPlatforms;
    if (!list || !list.length) return;
    for (const m of list) {
      const off = Math.sin(this._simTime * m.speed + m.phase) * m.amplitude;
      _mpTarget.copy(m.base).addScaledVector(m.axis, off);
      m.delta.copy(_mpTarget).sub(m.group.position);
      m.group.position.copy(_mpTarget);
      m.group.updateMatrix(); // platform groups may have frozen matrices (static optimisation) — refresh local matrix explicitly
      m.collider.min.add(m.delta);
      m.collider.max.add(m.delta);
      shiftShape(m.collider.shape, m.delta);
    }
  }

  /** Frame-budget instrumentation: EMA of input/physics/update/render ms vs 16.67 ms. */
  _recordFrameStats(inputMs, physMs, updMs, renderMs) {
    const s = this.frameStats;
    const k = 0.08;
    s.input += (inputMs - s.input) * k;
    s.physics += (physMs - s.physics) * k;
    s.update += (updMs - s.update) * k;
    s.render += (renderMs - s.render) * k;
    s.total = s.input + s.physics + s.update + s.render;
    // Ring buffer of total frame times → median/p95 every 30 frames.
    this._frameRing[this._frameRingIdx] = s.total;
    this._frameRingIdx = (this._frameRingIdx + 1) % this._frameRing.length;
    this._frameRingCount = Math.min(this._frameRingCount + 1, this._frameRing.length);
    if (++this._frameStatsCalls % 30 === 0 && this._frameRingCount > 10) {
      const sorted = Array.from(this._frameRing.slice(0, this._frameRingCount)).sort((a, b) => a - b);
      s.median = sorted[Math.floor(sorted.length * 0.5)];
      s.p95 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
    }
    if (this._debugEl && this._elapsed - (this._lastDebug || 0) > 0.5) {
      this._lastDebug = this._elapsed;
      const f = (n) => n.toFixed(2);
      this._debugEl.textContent =
        `frame ${f(s.total)}ms / 16.67ms (60fps) median ${f(s.median)} p95 ${f(s.p95)}\ninput ${f(s.input)} · physics ${f(s.physics)}\nupdate ${f(s.update)} · render ${f(s.render)}`;
    }
  }
}

/**
 * Mouse-driven actions (web shot, reel) need either pointer lock or, when
 * lock is unavailable, the drag-look fallback (hold Left Mouse to aim).
 */
export function canUseMouseActions(pointerLocked, lockUnavailable) {
  return pointerLocked || lockUnavailable;
}

const _webCold = new THREE.Color(0xfffdf2);
const _webHot = new THREE.Color(0xffb056);
const _hintOrigin = new THREE.Vector3();
const _hintAim = new THREE.Vector3();
const _losDir = new THREE.Vector3();
const _losHit = new THREE.Vector3();
const _losBox = new THREE.Box3();
const _mpTarget = new THREE.Vector3();
const _finTo = new THREE.Vector3();
const _finMid = new THREE.Vector3();
const _finCam = new THREE.Vector3();
const _finYawQ = new THREE.Quaternion();
const _leadPos = new THREE.Vector3();
const _panDir = new THREE.Vector3();
const _panRight = new THREE.Vector3();
const _footTmp = new THREE.Vector3();
const _YUP = new THREE.Vector3(0, 1, 0);
const _center = new THREE.Vector3();
const _body = new THREE.Vector3();
const _halfUp = new THREE.Vector3(0, 0.5, 0);
const _zero = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

function _placeCylinder(mesh, a, b) {
  _dir.copy(b).sub(a);
  const len = Math.max(_dir.length(), 1e-4);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(1, len, 1);
  _q.setFromUnitVectors(_up, _dir.multiplyScalar(1 / len));
  mesh.quaternion.copy(_q);
}
