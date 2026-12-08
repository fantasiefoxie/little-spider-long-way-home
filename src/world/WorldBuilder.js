// Little Spider — The Long Way Home: procedural forest / storybook art.
// Builds every platform from displaced, organic geometry with canvas-painted
// textures, giant trees, instanced vegetation, atmosphere, and (stage 100)
// the house + seated human scale gag. Deterministic per stage id.

import * as THREE from 'three';
import { platformColliders, makeEllipsoidCollider } from '../physics/PlatformShapes.js';

// ---------------------------------------------------------------- seeded rand
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStageSeed(id) {
  let h = (Math.imul((id | 0) + 1, 2654435761)) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519) >>> 0;
  h ^= h >>> 13;
  return h >>> 0;
}
const rr = (rand, min, max) => min + rand() * (max - min);
const pick = (rand, arr) => arr[Math.floor(rand() * arr.length) % arr.length];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V3 = (a) => new THREE.Vector3(a[0] || 0, a[1] || 0, a[2] || 0);
const toColor = (c, fallback) => new THREE.Color(c !== undefined && c !== null ? c : fallback);

// Displace vertices by a *position-keyed* offset so duplicated vertices on
// non-indexed geometry (icosahedra, boxes) move together and don't crack.
function jitterByPosition(geom, amount, rand) {
  const pos = geom.attributes.position;
  const map = new Map();
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    let off = map.get(key);
    if (!off) {
      off = new THREE.Vector3(
        (rand() - 0.5) * 2 * amount,
        (rand() - 0.5) * 2 * amount,
        (rand() - 0.5) * 2 * amount,
      );
      map.set(key, off);
    }
    pos.setXYZ(i, v.x + off.x, v.y + off.y, v.z + off.z);
  }
  pos.needsUpdate = true;
  geom.computeVertexNormals();
  return geom;
}

// A jittered unit sphere, scaled by the caller via mesh.scale (organic blob).
function blobMesh(mat, rand, jitter = 0.13, w = 16, h = 12) {
  const geo = jitterByPosition(new THREE.SphereGeometry(1, w, h), jitter, rand);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// Capsule limb between two local points (used for the human figure).
function limbBetween(parent, a, b, radius, mat) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CapsuleGeometry(radius, Math.max(0.01, len - radius * 1.2), 4, 10);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// ------------------------------------------------------------ canvas textures
function makeCanvasTexture(size, draw, repeat = true) {
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.anisotropy = 4;
  return tex;
}

let _barkTex = null;
function barkTexture() {
  if (_barkTex) return _barkTex;
  const rand = mulberry32(7101);
  _barkTex = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#6e4b2e';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 110; i++) {
      const x = rand() * s;
      const dark = rand() < 0.6;
      ctx.strokeStyle = dark ? 'rgba(46,29,16,0.55)' : 'rgba(150,108,68,0.5)';
      ctx.lineWidth = rr(rand, 1.5, 5);
      ctx.beginPath();
      ctx.moveTo(x, -10);
      for (let y = 0; y <= s + 16; y += 32) {
        ctx.lineTo(x + Math.sin(y * 0.05 + i) * 4 + (rand() - 0.5) * 3, y);
      }
      ctx.stroke();
    }
    for (let i = 0; i < 7; i++) {
      const x = rand() * s, y = rand() * s;
      ctx.strokeStyle = 'rgba(40,25,13,0.7)';
      ctx.lineWidth = 2;
      for (let r = 3; r < 12; r += 3) {
        ctx.beginPath();
        ctx.ellipse(x, y, r * 0.7, r, 0.3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(92,120,62,${rr(rand, 0.12, 0.3)})`;
      ctx.beginPath();
      ctx.ellipse(rand() * s, rand() * s, rr(rand, 4, 16), rr(rand, 3, 8), rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return _barkTex;
}

let _woodTex = null;
function woodTexture() {
  if (_woodTex) return _woodTex;
  const rand = mulberry32(3203);
  _woodTex = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#a97c50';
    ctx.fillRect(0, 0, s, s);
    const bands = 4;
    for (let b = 0; b < bands; b++) {
      const y0 = (b * s) / bands;
      ctx.fillStyle = b % 2 ? 'rgba(255,220,170,0.08)' : 'rgba(80,50,20,0.08)';
      ctx.fillRect(0, y0, s, s / bands);
      ctx.fillStyle = 'rgba(58,36,16,0.85)';
      ctx.fillRect(0, y0, s, 3);
      for (let i = 0; i < 16; i++) {
        const y = y0 + rand() * (s / bands);
        ctx.strokeStyle = rand() < 0.5 ? 'rgba(120,82,44,0.5)' : 'rgba(210,168,116,0.5)';
        ctx.lineWidth = rr(rand, 0.8, 2.2);
        ctx.beginPath();
        ctx.moveTo(-6, y);
        for (let x = 0; x <= s + 6; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.04 + i) * 2.5);
        ctx.stroke();
      }
    }
  });
  return _woodTex;
}

let _leafTex = null;
function leafTexture() {
  if (_leafTex) return _leafTex;
  const rand = mulberry32(9107);
  _leafTex = makeCanvasTexture(256, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, s, s);
    g.addColorStop(0, '#86bd52');
    g.addColorStop(0.55, '#639f41');
    g.addColorStop(1, '#4c8438');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(180,220,130,0.18)' : 'rgba(46,96,32,0.18)';
      ctx.beginPath();
      ctx.ellipse(rand() * s, rand() * s, rr(rand, 6, 26), rr(rand, 4, 14), rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(220,245,180,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s / 2, 0);
    ctx.lineTo(s / 2, s);
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let y = 16; y < s; y += 24) {
      ctx.beginPath();
      ctx.moveTo(s / 2, y);
      ctx.lineTo(s / 2 - 34, y + 20);
      ctx.moveTo(s / 2, y);
      ctx.lineTo(s / 2 + 34, y + 20);
      ctx.stroke();
    }
  });
  return _leafTex;
}

let _groundTex = null;
function groundTexture() {
  if (_groundTex) return _groundTex;
  const rand = mulberry32(5511);
  _groundTex = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#3f6b2e';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      const shades = ['rgba(96,150,66,0.35)', 'rgba(46,84,34,0.35)', 'rgba(130,175,84,0.22)', 'rgba(70,110,52,0.4)'];
      ctx.fillStyle = pick(rand, shades);
      ctx.beginPath();
      ctx.ellipse(rand() * s, rand() * s, rr(rand, 5, 22), rr(rand, 3, 12), rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  _groundTex.repeat.set(10, 10);
  return _groundTex;
}

let _waterTex = null;
function waterTexture() {
  if (_waterTex) return _waterTex;
  const rand = mulberry32(2210);
  _waterTex = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#b8dfe9';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = rand() < 0.5 ? 'rgba(255,255,255,0.35)' : 'rgba(110,170,200,0.35)';
      ctx.beginPath();
      ctx.ellipse(rand() * s, rand() * s, rr(rand, 8, 34), rr(rand, 3, 10), (rand() - 0.5) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 26; i++) {
      ctx.lineWidth = rr(rand, 1, 2.5);
      const x = rand() * s, y = rand() * s;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rr(rand, 8, 26), y + (rand() - 0.5) * 4);
      ctx.stroke();
    }
  });
  return _waterTex;
}

let _mushroomTex = null;
function mushroomTexture() {
  if (_mushroomTex) return _mushroomTex;
  const rand = mulberry32(4711);
  _mushroomTex = makeCanvasTexture(256, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s * 0.72);
    g.addColorStop(0, '#e8965f');
    g.addColorStop(0.6, '#d9754a');
    g.addColorStop(1, '#bd5738');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 42; i++) {
      ctx.fillStyle = `rgba(252,238,205,${rr(rand, 0.55, 0.95)})`;
      ctx.beginPath();
      ctx.ellipse(rand() * s, rand() * s, rr(rand, 4, 15), rr(rand, 3, 9), rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return _mushroomTex;
}

let _stoneTex = null;
function stoneTexture() {
  if (_stoneTex) return _stoneTex;
  const rand = mulberry32(6613);
  _stoneTex = makeCanvasTexture(256, (ctx, s) => {
    ctx.fillStyle = '#8f8f85';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = rand() < 0.55 ? 'rgba(110,112,102,0.3)' : 'rgba(175,176,162,0.3)';
      ctx.beginPath();
      ctx.ellipse(rand() * s, rand() * s, rr(rand, 5, 24), rr(rand, 3, 12), rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    for (let i = 0; i < 34; i++) {
      ctx.fillStyle = `rgba(96,132,64,${rr(rand, 0.15, 0.4)})`;
      ctx.beginPath();
      ctx.ellipse(rand() * s, s * 0.45 + rand() * s * 0.55, rr(rand, 5, 18), rr(rand, 3, 9), rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return _stoneTex;
}

let _logEndTex = null;
function logEndTexture() {
  if (_logEndTex) return _logEndTex;
  _logEndTex = makeCanvasTexture(128, (ctx, s) => {
    ctx.fillStyle = '#d9b77e';
    ctx.fillRect(0, 0, s, s);
    for (let r = s * 0.48; r > 4; r -= rr(mulberry32(99 + r), 4, 7)) {
      ctx.strokeStyle = r % 2 < 1 ? 'rgba(150,105,55,0.65)' : 'rgba(190,150,95,0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(s / 2, s / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
  }, false);
  return _logEndTex;
}

let _dotTex = null;
function dotTexture() {
  if (_dotTex) return _dotTex;
  _dotTex = makeCanvasTexture(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.7)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, false);
  return _dotTex;
}

// Soft radial edge mask for water hazard planes (alphaMap). White in the
// centre fading to a transparent edge — encoded as white -> black because
// alphaMap samples the green channel (1 = opaque, 0 = transparent).
let _waterAlphaTex = null;
function waterAlphaTexture() {
  if (_waterAlphaTex) return _waterAlphaTex;
  _waterAlphaTex = makeCanvasTexture(128, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(255,255,255,1)');
    g.addColorStop(0.85, 'rgba(128,128,128,1)');
    g.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  }, false);
  return _waterAlphaTex;
}

// ------------------------------------------------------------ shared mats/geos
const _matCache = new Map();
function stdMat(color, opts = {}) {
  const {
    roughness = 0.9, metalness = 0, emissive = 0x000000, emissiveIntensity = 1,
    flatShading = false, map = null, bumpMap = null, bumpScale = 1,
  } = opts;
  const hex = color instanceof THREE.Color ? color.getHexString() : new THREE.Color(color).getHexString();
  // Key includes map/bump texture identity (uuid) so textured variants never
  // collide with untextured ones; tint differences already differ via hex.
  const key = `${hex}|${roughness}|${metalness}|${emissive}|${emissiveIntensity}|${flatShading ? 1 : 0}|${map ? map.uuid : ''}|${bumpMap ? bumpMap.uuid : ''}|${bumpScale}`;
  let m = _matCache.get(key);
  if (!m) {
    const params = { color, roughness, metalness, emissive, emissiveIntensity, flatShading };
    if (map) params.map = map;
    if (bumpMap) { params.bumpMap = bumpMap; params.bumpScale = bumpScale; }
    m = new THREE.MeshStandardMaterial(params);
    _matCache.set(key, m);
  }
  return m;
}

// Mutable per-stage trunk tint (hex); buildStage sets it from theme.trunkTint
// before any trees/platforms are built. barkMat goes through stdMat so a new
// tint hex yields a fresh cached material while same-tint calls share one.
let _trunkTintHex = 0x7a5a3a;
let _woodMat = null, _porchMat = null, _leafMat = null, _mushroomCapMat = null;
let _stoneMat = null, _logEndMat = null, _webMat = null;
const barkMat = () => stdMat(_trunkTintHex, { roughness: 0.95, map: barkTexture(), bumpMap: barkTexture(), bumpScale: 0.5 });
const woodMat = () => (_woodMat ??= new THREE.MeshStandardMaterial({ map: woodTexture(), bumpMap: woodTexture(), bumpScale: 0.3, roughness: 0.9 }));
const porchMat = () => (_porchMat ??= new THREE.MeshStandardMaterial({ map: woodTexture(), bumpMap: woodTexture(), bumpScale: 0.3, color: 0xb08a63, roughness: 0.92 }));
const leafMat = () => (_leafMat ??= new THREE.MeshStandardMaterial({ map: leafTexture(), roughness: 0.85, side: THREE.DoubleSide }));
const mushroomCapMat = () => (_mushroomCapMat ??= new THREE.MeshStandardMaterial({ map: mushroomTexture(), bumpMap: mushroomTexture(), bumpScale: 0.3, roughness: 0.75 }));
const stoneMat = () => (_stoneMat ??= new THREE.MeshStandardMaterial({ map: stoneTexture(), bumpMap: stoneTexture(), bumpScale: 0.35, roughness: 0.95 }));
const logEndMat = () => (_logEndMat ??= new THREE.MeshStandardMaterial({ map: logEndTexture(), roughness: 0.9 }));
const webMat = () => (_webMat ??= new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.32, depthWrite: false }));

const SHARED_GEOMS = new Set();
const _geomCache = new Map();
function sharedGeom(key, factory) {
  let g = _geomCache.get(key);
  if (!g) {
    g = factory();
    _geomCache.set(key, g);
    SHARED_GEOMS.add(g);
  }
  return g;
}
const grassBladeGeom = () => sharedGeom('grass', () => new THREE.ConeGeometry(0.05, 0.42, 5).translate(0, 0.21, 0));
const flowerHeadGeom = () => sharedGeom('flowerHead', () => new THREE.SphereGeometry(0.095, 8, 6));
const flowerStemGeom = () => sharedGeom('flowerStem', () => new THREE.CylinderGeometry(0.018, 0.028, 0.5, 5).translate(0, 0.25, 0));
const fernGeom = () => sharedGeom('fern', () => new THREE.ConeGeometry(0.17, 1.8, 6).translate(0, 0.9, 0));
const thornGeom = () => sharedGeom('thorn', () => new THREE.ConeGeometry(0.09, 0.65, 6).translate(0, 0.32, 0));
const silBlobGeom = () => sharedGeom('silBlob', () => new THREE.IcosahedronGeometry(1, 1));
const litterGeom = () => sharedGeom('litter', () => new THREE.CircleGeometry(1, 10));
const pebbleGeom = () => sharedGeom('pebble', () => new THREE.IcosahedronGeometry(1, 0));
const cocoonGeom = () => sharedGeom('cocoon', () => new THREE.CapsuleGeometry(0.06, 0.16, 3, 8));
const beetleBodyGeom = () => sharedGeom('beetleBody', () => new THREE.CapsuleGeometry(0.09, 0.22, 3, 8));
const beetleHeadGeom = () => sharedGeom('beetleHead', () => new THREE.SphereGeometry(0.09, 8, 6));
const acornBodyGeom = () => sharedGeom('acornBody', () => new THREE.ConeGeometry(0.14, 0.3, 10));
const acornCapGeom = () => sharedGeom('acornCap', () => new THREE.SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2));
const silTrunkGeom = () => sharedGeom('silTrunk', () => new THREE.CylinderGeometry(0.13, 0.22, 1, 6).translate(0, 0.5, 0));
const fallingLeafGeom = () => sharedGeom('fallLeaf', () => new THREE.PlaneGeometry(0.18, 0.23));
const wingGeom = () => sharedGeom('wing', () => new THREE.CircleGeometry(0.26, 12).scale(1, 0.68, 1).translate(0.26, 0, 0));

// ===================================================================== builder
export class WorldBuilder {
  constructor(scene) {
    this.scene = scene;
    this.group = null;
    this._resetAnim();
  }

  _resetAnim() {
    this._disposableMats = new Set();
    this._disposableTextures = new Set();
    this._waterTextures = [];
    this._collectibles = [];
    this._checkpointsAnim = [];
    this._bounceAnim = [];
    this._mushroomCaps = [];
    this._fireflies = null;
    this._fallLeaves = null;
    this._fallLeavesData = [];
    this._butterflies = [];
    this._beetles = [];
    this._lodTrees = []; // {x, z, detail:[meshes], far} — distance-LOD registry
    this._lodTimer = 0;
    this._flowerGroup = null;
    this._goalHead = null;
    this._goalLight = null;
    this._human = null;
    this._regionIndex = 0;
    this._leafSpeedMul = 1;
    this._leafBounds = null;
    this._dummy = new THREE.Object3D();
    this._tmpV = new THREE.Vector3();
    this._tmpV2 = new THREE.Vector3();
  }

  _trackMat(mat) {
    this._disposableMats.add(mat);
    return mat;
  }

  dispose() {
    if (this.group) {
      this.scene.remove(this.group);
      this.group.traverse((o) => {
        if (o.geometry && !SHARED_GEOMS.has(o.geometry)) o.geometry.dispose();
        if (o.isInstancedMesh && typeof o.dispose === 'function') o.dispose();
      });
      this.group = null;
    }
    for (const m of this._disposableMats) m.dispose();
    for (const t of this._disposableTextures) t.dispose();
    this._resetAnim();
  }

  // ---------------------------------------------------------- platform pieces
  _buildPlatform(p, rand, palette) {
    const g = new THREE.Group();
    g.position.copy(V3(p.position));
    g.rotation.y = p.rotY || 0;
    const [sx, sy, sz] = p.size;
    const moss = pick(rand, palette.moss);

    switch (p.kind) {
      case 'log': {
        const alongX = sx >= sz;
        const len = Math.max(sx, sz) * 0.99;
        const rad = Math.min(sx, sz) * 0.5;
        const lg = new THREE.Group();
        lg.rotation.y = alongX ? 0 : Math.PI / 2;
        g.add(lg);
        const geo = jitterByPosition(new THREE.CylinderGeometry(rad * 0.62, rad * 1.04, len, 14, 4), rad * 0.05, rand);
        const cyl = new THREE.Mesh(geo, barkMat());
        cyl.rotation.z = Math.PI / 2; // +Y (thin end) -> -X
        cyl.castShadow = cyl.receiveShadow = true;
        lg.add(cyl);
        // end discs: +X end is the fat (bottom) radius, -X the thin (top) radius
        const ends = [
          { x: len / 2 + 0.01, r: rad * 0.96, ry: Math.PI / 2 },
          { x: -len / 2 - 0.01, r: rad * 0.56, ry: -Math.PI / 2 },
        ];
        for (const e of ends) {
          const disc = new THREE.Mesh(new THREE.CircleGeometry(e.r, 16), logEndMat());
          disc.position.x = e.x;
          disc.rotation.y = e.ry;
          disc.receiveShadow = true;
          lg.add(disc);
        }
        for (let i = 0; i < 2; i++) {
          const patch = blobMesh(moss, rand, 0.1, 12, 8);
          patch.scale.set(len * rr(rand, 0.12, 0.2), rad * 0.24, rad * rr(rand, 0.4, 0.6));
          patch.position.set(rr(rand, -len * 0.3, len * 0.3), rad * 0.78, rr(rand, -rad * 0.3, rad * 0.3));
          lg.add(patch);
        }
        // stubby broken branch nub
        const nub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, 0.5, 8), barkMat());
        nub.position.set(rr(rand, -len * 0.25, len * 0.25), rad * 0.95, 0);
        nub.rotation.z = rr(rand, -0.6, -0.2);
        nub.castShadow = true;
        lg.add(nub);
        break;
      }

      case 'rock': {
        const geo = jitterByPosition(new THREE.IcosahedronGeometry(1, 1), 0.17, rand);
        const rock = new THREE.Mesh(geo, stdMat(0x8a8d84, { roughness: 0.95, flatShading: true }));
        rock.scale.set(sx / 2, sy / 2, sz / 2);
        rock.rotation.y = 0; // orientation comes from the platform group rotY (matches ellipsoid yaw)
        rock.castShadow = rock.receiveShadow = true;
        g.add(rock);
        const cap = blobMesh(moss, rand, 0.08, 14, 10);
        cap.scale.set(sx * 0.33, sy * 0.17, sz * 0.33);
        cap.position.set(rr(rand, -sx * 0.08, sx * 0.08), sy * 0.44, rr(rand, -sz * 0.08, sz * 0.08));
        g.add(cap);
        const pebble = blobMesh(stdMat(0x9a9d92, { roughness: 0.95, flatShading: true }), rand, 0.2, 10, 8);
        pebble.scale.set(sx * 0.16, sy * 0.2, sz * 0.16);
        pebble.position.set(sx * 0.34, -sy * 0.18, sz * 0.3);
        g.add(pebble);
        break;
      }

      case 'mushroom': {
        const stemH = sy * 0.62;
        const stemR = Math.min(sx, sz) * 0.21;
        const stemGeo = jitterByPosition(new THREE.CylinderGeometry(stemR * 0.72, stemR * 1.18, stemH, 12, 3), 0.03, rand);
        const stem = new THREE.Mesh(stemGeo, stdMat(0xf3e6cf, { roughness: 0.9 }));
        stem.position.y = -sy / 2 + stemH / 2;
        stem.castShadow = stem.receiveShadow = true;
        g.add(stem);
        const skirt = new THREE.Mesh(
          new THREE.TorusGeometry(stemR * 0.92, stemR * 0.16, 8, 16),
          stdMat(0xe8d9bd, { roughness: 0.9 }),
        );
        skirt.rotation.x = Math.PI / 2;
        skirt.position.y = -sy / 2 + stemH * 0.72;
        g.add(skirt);
        const capBaseY = -sy / 2 + stemH - 0.02;
        const cap = new THREE.Mesh(
          new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2),
          mushroomCapMat(),
        );
        cap.scale.set(sx / 2, sy * 0.38, sz / 2);
        cap.position.y = capBaseY;
        cap.castShadow = cap.receiveShadow = true;
        g.add(cap);
        this._mushroomCaps.push({ mesh: cap, baseScale: cap.scale.clone(), phase: rand() * Math.PI * 2 });
        const under = new THREE.Mesh(new THREE.CircleGeometry(1, 20), stdMat(0xf6ead2, { roughness: 0.95, emissive: 0x332211, emissiveIntensity: 0.4 }));
        under.scale.set(sx * 0.46, sz * 0.46, 1);
        under.rotation.x = Math.PI / 2;
        under.position.y = capBaseY + 0.015;
        g.add(under);
        const mossTop = blobMesh(moss, rand, 0.1, 12, 8);
        mossTop.scale.set(sx * 0.16, sy * 0.1, sz * 0.16);
        mossTop.position.set(sx * 0.22, sy * 0.44, -sz * 0.18);
        g.add(mossTop);
        break;
      }

      case 'leaf': {
        const geo = new THREE.SphereGeometry(1, 20, 14);
        // cup: lift the rim so the leaf reads as a shallow bowl
        const pos = geo.attributes.position;
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i);
          pos.setY(i, v.y + (v.x * v.x + v.z * v.z) * 0.32);
        }
        geo.computeVertexNormals();
        jitterByPosition(geo, 0.02, rand);
        const leaf = new THREE.Mesh(geo, leafMat());
        leaf.scale.set(sx / 2, sy / 2, sz / 2);
        leaf.rotation.y = 0; // group rotY orients the leaf; ellipsoid yaw matches
        leaf.castShadow = leaf.receiveShadow = true;
        g.add(leaf);
        const vein = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, Math.max(sx, sz) * 0.92, 6), stdMat(0xbfe08a, { roughness: 0.8 }));
        vein.rotation.z = Math.PI / 2;
        vein.position.set(0, sy * 0.3, 0);
        if (sx < sz) vein.rotation.set(Math.PI / 2, 0, 0);
        g.add(vein);
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 1.1, 8), stdMat(0x7d9b4e, { roughness: 0.9 }));
        stem.position.set(sx >= sz ? -sx / 2 - 0.35 : 0, -0.08, sx >= sz ? 0 : -sz / 2 - 0.35);
        if (sx >= sz) stem.rotation.z = Math.PI / 2.4;
        else stem.rotation.x = -Math.PI / 2.4;
        stem.castShadow = true;
        g.add(stem);
        break;
      }

      case 'plank': {
        const geo = jitterByPosition(new THREE.BoxGeometry(sx, sy, sz, 3, 1, 2), 0.012, rand);
        const plank = new THREE.Mesh(geo, woodMat());
        plank.castShadow = plank.receiveShadow = true;
        g.add(plank);
        for (const cx of [-1, 1]) {
          for (const cz of [-1, 1]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, sy + 0.75, 8), barkMat());
            post.position.set(cx * (sx / 2 - 0.18), 0.12, cz * (sz / 2 - 0.18));
            post.castShadow = true;
            g.add(post);
          }
        }
        for (const cz of [-1, 1]) {
          const beam = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.94, 0.14, 0.18), stdMat(0x8a6742, { roughness: 0.95 }));
          beam.position.set(0, -sy / 2 - 0.1, cz * (sz / 2 - 0.3));
          g.add(beam);
        }
        break;
      }

      case 'stone': {
        const geo = jitterByPosition(new THREE.SphereGeometry(1, 20, 14), 0.06, rand);
        const stone = new THREE.Mesh(geo, stoneMat());
        stone.scale.set(sx / 2, sy / 2, sz / 2);
        stone.rotation.y = 0; // group rotY orients the stone; ellipsoid yaw matches
        stone.castShadow = stone.receiveShadow = true;
        g.add(stone);
        const cap = blobMesh(moss, rand, 0.12, 12, 8);
        cap.scale.set(sx * 0.24, sy * 0.14, sz * 0.24);
        cap.position.set(rr(rand, -sx * 0.15, sx * 0.1), sy * 0.46, rr(rand, -sz * 0.15, sz * 0.1));
        g.add(cap);
        break;
      }

      case 'porch': {
        const geo = jitterByPosition(new THREE.BoxGeometry(sx, sy, sz, 4, 1, 3), 0.012, rand);
        const deck = new THREE.Mesh(geo, porchMat());
        deck.castShadow = deck.receiveShadow = true;
        g.add(deck);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.99, 0.2, 0.26), stdMat(0x8a6742, { roughness: 0.95 }));
        edge.position.set(0, sy / 2 - 0.06, sz / 2 - 0.13);
        g.add(edge);
        for (const cx of [-1, 1]) {
          for (const cz of [-1, 1]) {
            const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 2.4, 10), barkMat());
            post.position.set(cx * (sx / 2 - 0.35), -sy / 2 - 1.1, cz * (sz / 2 - 0.35));
            post.castShadow = true;
            g.add(post);
          }
        }
        break;
      }

      default: {
        const geo = jitterByPosition(new THREE.SphereGeometry(1, 16, 12), 0.08, rand);
        const m = new THREE.Mesh(geo, stoneMat());
        m.scale.set(sx / 2, sy / 2, sz / 2);
        m.castShadow = m.receiveShadow = true;
        g.add(m);
        break;
      }
    }
    return g;
  }

  // Small side mushrooms sprouting from a mushroom platform's stem/cap rim.
  _tinySideMushrooms(pg, p, rand) {
    const [sx, sy, sz] = p.size;
    const n = 2 + Math.floor(rand() * 2) + (this._regionIndex === 1 ? 2 : 0);
    for (let i = 0; i < n; i++) {
      const tiny = new THREE.Group();
      const h = rr(rand, 0.25, 0.45);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, h, 8), stdMat(0xf3e6cf, { roughness: 0.9 }));
      stem.position.y = h / 2;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mushroomCapMat());
      cap.scale.set(h * 0.95, h * 0.55, h * 0.95);
      cap.position.y = h;
      tiny.add(stem, cap);
      const onCap = rand() < 0.5;
      if (onCap) {
        tiny.position.set(rr(rand, -sx * 0.3, sx * 0.3), sy * rr(rand, 0.3, 0.44), rr(rand, -sz * 0.3, sz * 0.3));
        tiny.rotation.set(rr(rand, -0.3, 0.3), rand() * 3, rr(rand, -0.3, 0.3));
      } else {
        tiny.position.set(sx * rr(rand, 0.14, 0.22) * (rand() < 0.5 ? -1 : 1), sy * 0.05, sz * rr(rand, 0.1, 0.2));
        tiny.rotation.z = rr(rand, 0.5, 0.9) * (tiny.position.x < 0 ? -1 : 1);
      }
      pg.add(tiny);
    }
  }

  _leafCluster(parent, pos, scale, rand, palette) {
    const n = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const b = blobMesh(pick(rand, palette.canopy), rand, 0.16, 12, 9);
      const s = scale * rr(rand, 0.55, 1);
      b.scale.set(s * rr(rand, 0.9, 1.25), s * 0.55, s * rr(rand, 0.9, 1.25));
      b.position.set(
        pos.x + rr(rand, -scale * 0.5, scale * 0.5),
        pos.y + rr(rand, -scale * 0.15, scale * 0.3),
        pos.z + rr(rand, -scale * 0.5, scale * 0.5),
      );
      parent.add(b);
    }
  }

  _makeTree(x, z, groundY, height, rand, palette, occluders) {
    const g = new THREE.Group();
    g.position.set(x, groundY, z);
    // QP03 tree archetypes (region-gated): 0 young / 2 tall / 6 twisted / 7 canopy.
    const region = this._regionIndex;
    const effHeight = height * (region === 0 ? 0.78 : 1);
    const trunkH = effHeight * 0.58 * (region === 2 ? 1.35 : 1);
    const lowerGeo = jitterByPosition(new THREE.CylinderGeometry(0.55, 0.95, trunkH, 12, 4), 0.06, rand);
    const lower = new THREE.Mesh(lowerGeo, barkMat());
    lower.position.y = trunkH / 2;
    lower.castShadow = lower.receiveShadow = true;
    g.add(lower);
    occluders.push(lower);

    const bendMul = region === 6 ? 2.2 : 1;
    const bendX = rr(rand, -0.9, 0.9) * bendMul;
    const bendZ = rr(rand, -0.9, 0.9) * bendMul;
    const upperH = effHeight * 0.42;
    const upperGeo = jitterByPosition(new THREE.CylinderGeometry(0.3, 0.55, upperH, 10, 3), 0.05, rand);
    const upper = new THREE.Mesh(upperGeo, barkMat());
    upper.position.set(bendX * 0.55, trunkH + upperH / 2 - 0.4, bendZ * 0.55);
    const upperRotMul = region === 6 ? 1.6 : 1;
    upper.rotation.set(bendZ * 0.14 * upperRotMul, 0, -bendX * 0.14 * upperRotMul);
    upper.castShadow = true;
    g.add(upper);

    // Detail meshes swapped out by distance LOD (see update()).
    const detailMeshes = [];

    // Trunk moss: 2-3 small flattened blobs hugging the lower trunk surface.
    const mossCount = 2 + Math.floor(rand() * 2); // 2..3
    for (let i = 0; i < mossCount; i++) {
      const f = rr(rand, 0.3, 0.7);
      const trunkR = 0.95 + (0.55 - 0.95) * f; // lower-trunk taper (0.95 -> 0.55)
      const ang = rand() * Math.PI * 2;
      const mossBlob = blobMesh(pick(rand, palette.moss), rand, 0.12, 10, 8);
      const ms = rr(rand, 0.35, 0.6);
      mossBlob.scale.set(ms, ms * rr(rand, 0.3, 0.45), ms * rr(rand, 0.7, 1));
      mossBlob.position.set(
        Math.cos(ang) * trunkR * 0.92,
        trunkH * f,
        Math.sin(ang) * trunkR * 0.92,
      );
      mossBlob.rotation.y = -ang;
      g.add(mossBlob);
      detailMeshes.push(mossBlob);
    }

    // limbs reaching into the canopy
    for (let i = 0; i < 3; i++) {
      const limbLen = rr(rand, 2, 3.4) * (region === 7 ? 1.6 : 1);
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.2, limbLen, 8), barkMat());
      const holder = new THREE.Group();
      holder.position.set(bendX * 0.7, trunkH + upperH * rr(rand, 0.45, 0.8), bendZ * 0.7);
      holder.rotation.y = rand() * Math.PI * 2;
      limb.position.y = limbLen / 2;
      limb.rotation.z = rr(rand, 0.55, 0.95) * (region === 7 ? 0.55 : 1); // region 7 canopy: longer, more horizontal limbs
      limb.castShadow = true;
      holder.add(limb);
      g.add(holder);
      detailMeshes.push(holder);
    }

    // roots
    const rootCount = 5;
    for (let i = 0; i < rootCount; i++) {
      const holder = new THREE.Group();
      holder.rotation.y = (i / rootCount) * Math.PI * 2 + rand() * 0.4;
      const root = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.9, 7), barkMat());
      root.position.set(0.75, 0.3, 0);
      root.rotation.z = -1.05;
      const rootMul = this._regionIndex === 6 ? 1.45 : 1;
      root.scale.set(rootMul, rr(rand, 0.8, 1.25) * rootMul, 0.7 * rootMul);
      root.castShadow = root.receiveShadow = true;
      holder.add(root);
      g.add(holder);
      detailMeshes.push(holder);
    }

    const canopyY = trunkH + upperH * 0.72 + (region === 2 ? upperH * 0.35 : 0);
    const canopyCenter = new THREE.Vector3(bendX * 0.8, canopyY, bendZ * 0.8);
    let blobs = 4 + Math.floor(rand() * 3); // 4..6
    let blobScaleMul = 1;
    if (region === 0) blobs += 1; // young: one extra, rounder blob
    else if (region === 2) { blobs -= 1; blobScaleMul = 0.85; } // tall: fewer, smaller blobs
    else if (region === 6) { blobs = 3; blobScaleMul = 1.25; } // twisted: 3 larger blobs
    const blobYFactor = region === 0 ? 0.58 * 0.72 : region === 7 ? 0.58 * 0.42 : 0.58;
    const blobXzMul = region === 7 ? 1.2 : 1; // canopy: wider/flatter blobs
    for (let i = 0; i < blobs; i++) {
      const b = blobMesh(pick(rand, palette.canopy), rand, 0.18, 14, 10);
      const s = rr(rand, 1.8, 3.3) * (effHeight / 14) * blobScaleMul;
      b.scale.set(s * blobXzMul, s * blobYFactor, s * rr(rand, 0.85, 1.15) * blobXzMul);
      b.position.set(
        canopyCenter.x + rr(rand, -1.9, 1.9),
        canopyY + rr(rand, -0.6, 1.4),
        canopyCenter.z + rr(rand, -1.9, 1.9),
      );
      b.rotation.y = rand() * Math.PI;
      if (i >= 2) detailMeshes.push(b); // far LOD keeps the first two canopy blobs
      occluders.push(b); // canopy masses count as camera obstacles (QP03: spawn-inside-canopy fix)
      g.add(b);
    }
    this._lodTrees.push({ x, z, detail: detailMeshes, far: false });
    return { group: g, canopyY: groundY + canopyY + 1.2, x, z };
  }

  _fernsAt(parent, x, y, z, count, rand, fernMaterial) {
    for (let i = 0; i < count; i++) {
      const holder = new THREE.Group();
      holder.position.set(x + rr(rand, -0.5, 0.5), y, z + rr(rand, -0.5, 0.5));
      holder.rotation.y = (i / count) * Math.PI * 2 + rand() * 0.7;
      const frond = new THREE.Mesh(fernGeom(), fernMaterial);
      frond.position.set(0.55, 0.1, 0);
      frond.rotation.z = rr(rand, -1.15, -0.8);
      frond.scale.set(rr(rand, 0.55, 0.85), rr(rand, 0.45, 0.75), 0.4);
      frond.castShadow = frond.receiveShadow = true;
      holder.add(frond);
      parent.add(holder);
    }
  }

  _wateringCan(rand) {
    const g = new THREE.Group();
    const metal = stdMat(0x5f8a8b, { roughness: 0.45, metalness: 0.35 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.58, 0.85, 14), metal);
    body.position.y = 0.43;
    body.castShadow = body.receiveShadow = true;
    g.add(body);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 16), metal);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.86;
    g.add(rim);
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.05, 8, 16, Math.PI), metal);
    handle.position.set(-0.45, 0.55, 0);
    handle.rotation.z = Math.PI / 2;
    g.add(handle);
    const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.15, 1.15, 10), metal);
    spout.position.set(0.75, 0.38, 0);
    spout.rotation.z = -0.85;
    spout.castShadow = true;
    g.add(spout);
    const rose = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.3, 10), stdMat(0x4c7374, { roughness: 0.5, metalness: 0.3 }));
    rose.position.set(1.18, 0.62, 0);
    rose.rotation.z = -0.85;
    g.add(rose);
    g.rotation.y = rand() * Math.PI * 2;
    return g;
  }

  _terracottaPot(rand, palette) {
    const g = new THREE.Group();
    const terra = stdMat(0xb06a48, { roughness: 0.9 });
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.27, 0.55, 12), terra);
    pot.position.y = 0.28;
    pot.castShadow = pot.receiveShadow = true;
    g.add(pot);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.42, 0.14, 12), terra);
    rim.position.y = 0.56;
    g.add(rim);
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.36, 12), stdMat(0x4a3520, { roughness: 1 }));
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = 0.6;
    g.add(soil);
    for (let i = 0; i < 3; i++) {
      const leaf = new THREE.Mesh(fernGeom(), pick(rand, palette.canopy));
      leaf.scale.set(0.55, rr(rand, 0.35, 0.55), 0.3);
      leaf.position.set(rr(rand, -0.15, 0.15), 0.58, rr(rand, -0.15, 0.15));
      leaf.rotation.set(rr(rand, -0.4, 0.4), rand() * 3, rr(rand, -0.5, 0.5));
      leaf.castShadow = true;
      g.add(leaf);
    }
    return g;
  }

  _fenceAlong(pg, p, rand) {
    const [sx, sy, sz] = p.size;
    const topY = sy / 2;
    const fenceMat = stdMat(0x8a6742, { roughness: 0.95 });
    const length = Math.max(sx, sz) * 0.9;
    const posts = Math.max(3, Math.round(length / 1.3));
    const alongX = sx >= sz;
    for (let i = 0; i < posts; i++) {
      const t = -length / 2 + (i / (posts - 1)) * length;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.95, 8), fenceMat);
      post.position.set(alongX ? t : rand() * 0.06 - 0.03, topY + 0.45, alongX ? sz / 2 - 0.2 : t);
      if (!alongX) post.position.x = sx / 2 - 0.2;
      post.rotation.z = rr(rand, -0.05, 0.05);
      post.castShadow = true;
      pg.add(post);
    }
    for (const ry of [0.32, 0.66]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(alongX ? length : 0.09, 0.11, alongX ? 0.09 : length), fenceMat);
      rail.position.set(alongX ? 0 : sx / 2 - 0.2, topY + ry, alongX ? sz / 2 - 0.2 : 0);
      rail.castShadow = true;
      pg.add(rail);
    }
  }

  _glowMushroomCluster(parent, x, y, z, rand) {
    const stemMat = stdMat(0xe9f2e4, { roughness: 0.85 });
    const glowMat = stdMat(0x9fffe9, { roughness: 0.4, emissive: 0x53f2d0, emissiveIntensity: 1.05 });
    const n = 3 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      const h = rr(rand, 0.3, 0.75);
      const m = new THREE.Group();
      m.position.set(x + rr(rand, -0.7, 0.7), y, z + rr(rand, -0.7, 0.7));
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, h, 8), stemMat);
      stem.position.y = h / 2;
      const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), glowMat);
      cap.scale.set(h * 0.45, h * 0.3, h * 0.45);
      cap.position.y = h;
      cap.rotation.z = rr(rand, -0.2, 0.2);
      m.add(stem, cap);
      parent.add(m);
    }
  }

  _buildCollectible(kind, position, rand) {
    const g = new THREE.Group();
    g.position.copy(position);
    if (kind === 'dew') {
      const dew = new THREE.Mesh(
        new THREE.SphereGeometry(0.27, 16, 12),
        stdMat(0xcfeef5, { roughness: 0.15, metalness: 0.1, emissive: 0x9fd8e8, emissiveIntensity: 0.35 }),
      );
      dew.scale.y = 1.15;
      g.add(dew);
      const sparkle = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 8, 6),
        new THREE.MeshBasicMaterial({ color: 0xffffff }),
      );
      sparkle.position.set(0.13, 0.17, 0.2);
      g.add(sparkle);
    } else if (kind === 'berry') {
      const berry = new THREE.Mesh(
        new THREE.SphereGeometry(0.31, 16, 12),
        stdMat(0xd63b3b, { roughness: 0.3, emissive: 0x660f0f, emissiveIntensity: 0.45 }),
      );
      berry.scale.y = 0.92;
      berry.castShadow = true;
      g.add(berry);
      const leaf = new THREE.Mesh(fernGeom(), stdMat(0x5d8f3e, { roughness: 0.85 }));
      leaf.scale.set(0.55, 0.3, 0.2);
      leaf.position.set(0.08, 0.34, 0);
      leaf.rotation.z = -0.8;
      g.add(leaf);
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.04, 0.3, 6), stdMat(0x6e4b2e, { roughness: 0.95 }));
      stalk.position.set(-0.06, 0.36, 0);
      stalk.rotation.z = 0.35;
      g.add(stalk);
    } else {
      // seed: golden teardrop
      const gold = stdMat(0xe8b64c, { roughness: 0.35, metalness: 0.3, emissive: 0x8a5a00, emissiveIntensity: 0.5 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), gold);
      body.scale.set(0.23, 0.34, 0.23);
      body.castShadow = true;
      g.add(body);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 10), gold);
      tip.position.y = 0.4;
      g.add(tip);
      const sprout = new THREE.Mesh(fernGeom(), stdMat(0x7fb84d, { roughness: 0.85 }));
      sprout.scale.set(0.4, 0.28, 0.16);
      sprout.position.set(0.1, 0.48, 0);
      sprout.rotation.z = -0.9;
      g.add(sprout);
    }
    g.scale.setScalar(0.78); // dew/berry/seed read oversized at 1.0
    g.userData.basePos = position.clone();
    g.userData.phase = rand() * Math.PI * 2;
    return g;
  }

  _buildCheckpoint(position, rand) {
    const g = new THREE.Group();
    g.position.copy(position);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, 1.0, 8), stdMat(0x5d8f3e, { roughness: 0.9 }));
    stem.position.y = 0.5;
    stem.castShadow = true;
    g.add(stem);
    for (let i = 0; i < 2; i++) {
      const leaf = new THREE.Mesh(fernGeom(), stdMat(0x639f41, { roughness: 0.85 }));
      leaf.scale.set(0.5, 0.35, 0.2);
      leaf.position.set((i === 0 ? -1 : 1) * 0.16, 0.12, 0);
      leaf.rotation.z = (i === 0 ? 1 : -1) * 0.9;
      g.add(leaf);
    }
    const glowMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xffc46b,
      emissive: 0xff9d2e,
      emissiveIntensity: 0.75,
      roughness: 0.4,
    }));
    const head = new THREE.Group();
    head.position.y = 1.12;
    const bud = new THREE.Mesh(new THREE.SphereGeometry(0.27, 14, 10), glowMat);
    bud.scale.y = 0.82;
    bud.castShadow = true;
    head.add(bud);
    for (let i = 0; i < 5; i++) {
      const holder = new THREE.Group();
      holder.rotation.y = (i / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), glowMat);
      petal.scale.set(0.3, 0.09, 0.18);
      petal.position.set(0.34, -0.06, 0);
      petal.rotation.z = -0.45;
      holder.add(petal);
      head.add(holder);
    }
    g.add(head);
    return { mesh: g, glowMat };
  }

  _buildGoal(position, theme, rand, palette) {
    const g = new THREE.Group();
    g.position.copy(position);
    // arch of curved branches
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.13, 10, 28, Math.PI), barkMat());
    arch.position.y = 0.12;
    arch.rotation.y = rr(rand, -0.25, 0.25);
    arch.castShadow = true;
    g.add(arch);
    const vine = new THREE.Mesh(
      new THREE.TorusGeometry(1.68, 0.065, 8, 24, Math.PI),
      stdMat(0x5d8f3e, { roughness: 0.9 }),
    );
    vine.position.set(0.06, 0.16, 0.14);
    vine.rotation.z = 0.06;
    g.add(vine);
    for (const sx of [-1, 1]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 0.7, 8), barkMat());
      foot.position.set(sx * 1.88, 0.25, 0);
      foot.rotation.z = sx * 0.25;
      foot.castShadow = true;
      g.add(foot);
    }
    this._leafCluster(g, new THREE.Vector3(-1.85, 0.55, 0), 0.85, rand, palette);
    this._leafCluster(g, new THREE.Vector3(1.85, 0.55, 0), 0.85, rand, palette);

    // the big glowing flower
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 1.7, 8), stdMat(0x5d8f3e, { roughness: 0.9 }));
    stem.position.set(0, 0.85, 0.22);
    stem.castShadow = true;
    g.add(stem);
    const head = new THREE.Group();
    head.position.set(0, 1.82, 0.22);
    const petalColor = toColor(theme.accentColor, 0xffb84d).lerp(new THREE.Color(0xffd9a0), 0.45);
    const petalMat = stdMat(petalColor, { roughness: 0.6, emissive: 0xff9d2e, emissiveIntensity: 0.35 });
    for (let i = 0; i < 8; i++) {
      const holder = new THREE.Group();
      holder.rotation.z = (i / 8) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), petalMat);
      petal.scale.set(0.58, 0.17, 0.36);
      petal.position.set(0.52, 0, 0);
      petal.rotation.x = -0.38;
      petal.castShadow = true;
      holder.add(petal);
      head.add(holder);
    }
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.34, 16, 12),
      stdMat(0xffe9a8, { roughness: 0.35, emissive: 0xffb84d, emissiveIntensity: 2.1 }),
    );
    core.scale.y = 0.85;
    head.add(core);
    g.add(head);
    this._goalHead = head;

    const light = new THREE.PointLight(0xffc46b, 14, 10, 1.8);
    light.position.set(0, 2.0, 0.5);
    g.add(light);
    this._goalLight = light;
    return g;
  }

  // Stage-100 house + seated human (scale gag at the goal porch).
  _buildHouseAndHuman(goalPos, porchTopY, rand) {
    const house = new THREE.Group();
    house.position.set(goalPos.x + 0.6, porchTopY, goalPos.z - 7.2);
    const wallMat = this._trackMat(new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xf7ecd2, roughness: 0.95 }));
    const wall = new THREE.Mesh(new THREE.BoxGeometry(17, 13, 1.4), wallMat);
    wall.position.y = 3.4;
    wall.castShadow = wall.receiveShadow = true;
    house.add(wall);
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(1.3, 11.5, 7.5), wallMat);
    sideWall.position.set(8.4, 2.8, -3.2);
    sideWall.castShadow = sideWall.receiveShadow = true;
    house.add(sideWall);
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(17.3, 1.1, 1.7), stdMat(0x9a7a58, { roughness: 0.95 }));
    skirt.position.y = -2.6;
    house.add(skirt);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.45, 5.2), stdMat(0xb06a4a, { roughness: 0.9 }));
    roof.position.set(0, 9.7, 1.1);
    roof.rotation.x = 0.3;
    roof.castShadow = true;
    house.add(roof);

    // glowing window with frame + muntins + flower box
    const win = new THREE.Group();
    win.position.set(-3.0, 3.6, 0.72);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.1, 0.14), stdMat(0x7d5a3c, { roughness: 0.9 }));
    win.add(frame);
    const paneMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xffd98a, emissive: 0xffb84d, emissiveIntensity: 1.6, roughness: 0.4 }));
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.7), paneMat);
    pane.position.z = 0.09;
    win.add(pane);
    const muntinV = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.7, 0.05), stdMat(0x7d5a3c, { roughness: 0.9 }));
    muntinV.position.z = 0.12;
    const muntinH = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.1, 0.05), stdMat(0x7d5a3c, { roughness: 0.9 }));
    muntinH.position.z = 0.12;
    win.add(muntinV, muntinH);
    const sill = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.16, 0.4), stdMat(0x7d5a3c, { roughness: 0.9 }));
    sill.position.set(0, -1.68, 0.12);
    win.add(sill);
    const flowerBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.35, 0.4), stdMat(0x9a5a44, { roughness: 0.9 }));
    flowerBox.position.set(0, -1.45, 0.3);
    win.add(flowerBox);
    const flowerCols = [0xf28bb4, 0xffd166, 0xffffff];
    for (let i = 0; i < 5; i++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), stdMat(flowerCols[i % 3], { roughness: 0.6, emissive: flowerCols[i % 3], emissiveIntensity: 0.25 }));
      f.position.set(-0.9 + i * 0.45, -1.22, 0.32);
      win.add(f);
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), stdMat(0x639f41, { roughness: 0.9 }));
      tuft.scale.y = 0.6;
      tuft.position.set(-0.9 + i * 0.45, -1.3, 0.3);
      win.add(tuft);
    }
    house.add(win);

    // door + warm porch lamp
    const doorGroup = new THREE.Group();
    doorGroup.position.set(3.1, 0, 0.74);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.9, 3.5, 0.14), stdMat(0x9a5a44, { roughness: 0.85 }));
    door.position.y = 1.75;
    door.castShadow = true;
    doorGroup.add(door);
    const doorPane = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), paneMat);
    doorPane.position.set(0, 2.55, 0.09);
    doorGroup.add(doorPane);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), stdMat(0xe8b64c, { roughness: 0.3, metalness: 0.5 }));
    knob.position.set(0.68, 1.7, 0.14);
    doorGroup.add(knob);
    const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 0.9), stdMat(0x9a8a78, { roughness: 0.95 }));
    step.position.set(0, 0.05, 0.5);
    doorGroup.add(step);
    house.add(doorGroup);
    const lampBall = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), paneMat);
    lampBall.position.set(1.85, 3.7, 1.0);
    house.add(lampBall);
    const porchLight = new THREE.PointLight(0xffc46b, 18, 13, 1.8);
    porchLight.position.set(1.85, 3.7, 1.4);
    house.add(porchLight);

    // ---- seated human, huge beside the goal, facing the stage approach (+Z)
    const human = new THREE.Group();
    human.position.set(goalPos.x + 2.7, porchTopY, goalPos.z + 0.9);
    const skin = stdMat(0xf0c49c, { roughness: 0.7 });
    const hairMat = stdMat(0x6b4a33, { roughness: 0.95 });
    const sweater = stdMat(0xbb7150, { roughness: 0.95 });
    const pants = stdMat(0x5d6e8a, { roughness: 0.95 });
    const shoeMat = stdMat(0x6e4a3a, { roughness: 0.8 });

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.2, 1.25), stdMat(0x9a5a44, { roughness: 0.95 }));
    cushion.position.set(0, 0.1, 0.2);
    cushion.rotation.y = 0.08;
    cushion.castShadow = cushion.receiveShadow = true;
    human.add(cushion);

    const mug = new THREE.Group();
    mug.position.set(-1.25, 0, 0.85);
    const mugBody = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.3, 12), stdMat(0xf3e6cf, { roughness: 0.5 }));
    mugBody.position.y = 0.15;
    const mugHandle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.03, 6, 12, Math.PI), stdMat(0xf3e6cf, { roughness: 0.5 }));
    mugHandle.position.set(0.17, 0.15, 0);
    mugHandle.rotation.z = -Math.PI / 2;
    mug.add(mugBody, mugHandle);
    human.add(mug);

    const hips = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), pants);
    hips.scale.set(0.62, 0.42, 0.52);
    hips.position.set(0, 0.58, 0.08);
    hips.castShadow = true;
    human.add(hips);

    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 0.9, 6, 14), sweater);
    torso.position.set(0, 1.48, 0.02);
    torso.rotation.x = -0.07;
    torso.castShadow = true;
    human.add(torso);
    const shoulders = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), sweater);
    shoulders.scale.set(0.56, 0.27, 0.4);
    shoulders.position.set(0, 1.98, 0.02);
    shoulders.castShadow = true;
    human.add(shoulders);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.3, 10), skin);
    neck.position.set(0, 2.14, 0.03);
    human.add(neck);

    // legs seated: thighs forward (+Z), shins down to feet on the porch
    let armL = null, armR = null;
    for (const s of [-1, 1]) {
      const hip = new THREE.Vector3(s * 0.3, 0.62, 0.12);
      const knee = new THREE.Vector3(s * 0.36, 0.66, 1.0);
      const ankle = new THREE.Vector3(s * 0.38, 0.16, 1.08);
      limbBetween(human, hip, knee, 0.18, pants);
      limbBetween(human, knee, ankle, 0.135, pants);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), shoeMat);
      foot.scale.set(0.17, 0.1, 0.36);
      foot.position.set(s * 0.38, 0.09, 1.26);
      foot.castShadow = true;
      human.add(foot);
      // arms resting: shoulder -> elbow -> hands on knees. Built in a group
      // pivoted at the shoulder (rotation 0 = original pose) so Game can
      // rotate armR/armL for a wave without moving the shoulder joint.
      const shoulder = new THREE.Vector3(s * 0.52, 1.95, 0.08);
      const elbow = new THREE.Vector3(s * 0.64, 1.28, 0.42);
      const hand = new THREE.Vector3(s * 0.37, 0.82, 0.94);
      const armGroup = new THREE.Group();
      armGroup.position.copy(shoulder);
      human.add(armGroup);
      const elbowRel = elbow.clone().sub(shoulder);
      const handRel = hand.clone().sub(shoulder);
      limbBetween(armGroup, new THREE.Vector3(0, 0, 0), elbowRel, 0.135, sweater);
      limbBetween(armGroup, elbowRel, handRel, 0.11, sweater);
      const handMesh = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), skin);
      handMesh.scale.set(1, 0.62, 1.25);
      handMesh.position.copy(handRel);
      handMesh.castShadow = true;
      armGroup.add(handMesh);
      if (s === 1) armR = armGroup; else armL = armGroup;
    }

    // head on a neck pivot so it can turn toward the player
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 2.22, 0.04);
    headGroup.rotation.order = 'YXZ';
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 20, 16), skin);
    head.position.y = 0.3;
    head.castShadow = true;
    headGroup.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 14), hairMat);
    hair.scale.set(1, 0.82, 1);
    hair.position.set(0, 0.4, -0.07);
    hair.castShadow = true;
    headGroup.add(hair);
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 8), hairMat);
    bun.position.set(0, 0.58, -0.32);
    headGroup.add(bun);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), stdMat(0x2b1d14, { roughness: 0.4 }));
      eye.position.set(s * 0.14, 0.32, 0.345);
      headGroup.add(eye);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), stdMat(0xf2a488, { roughness: 0.8 }));
      cheek.scale.set(1, 0.8, 0.4);
      cheek.position.set(s * 0.21, 0.17, 0.31);
      headGroup.add(cheek);
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), skin);
      ear.scale.set(0.45, 0.8, 0.7);
      ear.position.set(s * 0.38, 0.28, 0);
      headGroup.add(ear);
    }
    const nose = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), skin);
    nose.scale.set(0.8, 1.1, 0.9);
    nose.position.set(0, 0.22, 0.38);
    headGroup.add(nose);
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 6, 12, Math.PI), stdMat(0x8a5540, { roughness: 0.7 }));
    smile.position.set(0, 0.16, 0.355);
    smile.rotation.z = Math.PI;
    headGroup.add(smile);
    human.add(headGroup);

    human.scale.setScalar(1.18);
    this._human = { group: human, headGroup, torso, armR, armL, baseHeadY: headGroup.position.y, yaw: 0, pitch: 0 };
    return { house, human, wall };
  }

  // ------------------------------------------------------------------- build
  buildStage(stage) {
    this.dispose();
    this._lodTrees = [];
    this._lodTimer = 0;
    const rand = mulberry32(hashStageSeed(stage.id || 1));
    this._fxRand = mulberry32(hashStageSeed((stage.id || 1) * 7919 + 13)); // seeded runtime scatter
    const theme = Object.assign(
      {
        skyColor: 0x9fd4e8, fogColor: 0xbfe3d8, fogNear: 18, fogFar: 70,
        sunColor: 0xffe3a3, accentColor: 0xffb84d, waterColor: 0x5fb6c9,
        grassTint: 0x6fa84e, canopyTint: 0x527a35, trunkTint: 0x7a5a3a,
      },
      stage.theme || {},
    );
    this.scene.background = new THREE.Color(theme.skyColor);
    this.scene.fog = new THREE.Fog(theme.fogColor, theme.fogNear, theme.fogFar);
    // Must be set before any trees/platforms are built (barkMat reads it).
    _trunkTintHex = toColor(theme.trunkTint, 0x7a5a3a).getHex();

    const group = new THREE.Group();
    this.group = group;
    this.scene.add(group);

    const platforms = stage.platforms || [];
    const anchors = stage.anchors || [];
    const hazardsData = stage.hazards || [];
    const bouncePadsData = stage.bouncePads || [];
    const collectiblesData = stage.collectibles || [];
    const checkpointsData = stage.checkpoints || [];
    const regionIndex = stage.regionIndex ?? 0;
    this._regionIndex = regionIndex;
    this._leafSpeedMul = regionIndex === 7 ? 1.6 : 1;

    const topOf = (p) => p.position[1] + p.size[1] / 2;
    let minTopY = Infinity, maxTopY = -Infinity;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const p of platforms) {
      minTopY = Math.min(minTopY, topOf(p));
      maxTopY = Math.max(maxTopY, topOf(p));
      minX = Math.min(minX, p.position[0] - p.size[0] / 2);
      maxX = Math.max(maxX, p.position[0] + p.size[0] / 2);
      minZ = Math.min(minZ, p.position[2] - p.size[2] / 2);
      maxZ = Math.max(maxZ, p.position[2] + p.size[2] / 2);
    }
    if (!platforms.length) {
      minTopY = 0; maxTopY = 4; minX = -10; maxX = 10; minZ = -30; maxZ = 10;
    }
    // WD07: ground layer sits 7.5u below the lowest platform top (was 14u
    // of void). The disc is now collidable — see ground collider below —
    // so falls land in the lower survival layer instead of the kill plane.
    const groundY = minTopY - 7.5;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    const halfW = Math.max(6, (maxX - minX) / 2);
    const halfL = Math.max(8, (maxZ - minZ) / 2);
    const avgTopY = (minTopY + maxTopY) / 2;

    // canopy palette: theme tint varied in lightness, quantized to 6 materials
    const canopyBase = toColor(theme.canopyTint, 0x527a35);
    const canopyPalette = [];
    for (let i = 0; i < 6; i++) {
      const c = canopyBase.clone();
      c.offsetHSL((rand() - 0.5) * 0.04, (rand() - 0.5) * 0.12, -0.09 + i * 0.035 + (rand() - 0.5) * 0.03);
      canopyPalette.push(stdMat(c, { roughness: 0.95 }));
    }
    const mossPalette = [
      stdMat(toColor(theme.grassTint, 0x6fa84e).offsetHSL(0, 0, -0.06), { roughness: 0.95 }),
      stdMat(toColor(theme.grassTint, 0x6fa84e).offsetHSL(0.01, 0.05, 0.04), { roughness: 0.95 }),
    ];
    const palette = { canopy: canopyPalette, moss: mossPalette };
    const fernMaterial = canopyPalette[4]; // lighter fronds read better in shade/twilight

    const colliders = [];
    const hazardsOut = [];
    const collectibles = [];
    const checkpoints = [];
    const occluders = [];
    const anchorPoints = [];
    const platformGroups = [];
    const anchorTrunkSpots = [];
    const hidingSpots = []; // WD07 ground-layer leaf piles (stealth cover)
    const steppingLogs = []; // WD07 intermediate root-logs (recovery steps)
    const forestDetail = { grass: 0, flowers: 0, shrubs: 0, logs: 0, rocks: 0, roots: 0, litter: 0 };
    const coverColliders = []; // WD09: standable log/rock cover (appended before ground)
    const shrubHides = []; // WD09: ground shrubs double as hiding spots

    // ------------------------------------------------------------ ground/depth
    const groundRadius = (Math.max(maxX - minX, maxZ - minZ) * 0.75 + 22) * 2;
    const groundMat = this._trackMat(new THREE.MeshStandardMaterial({ map: groundTexture(), color: 0x9db98a, roughness: 1 }));
    const ground = new THREE.Mesh(new THREE.CircleGeometry(groundRadius, 48), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(cx, groundY, cz);
    ground.receiveShadow = true;
    group.add(ground);

    const hillMat = stdMat(canopyBase.clone().offsetHSL(0, -0.05, -0.14), { roughness: 1 });
    for (let i = 0; i < 5; i++) {
      const hill = blobMesh(hillMat, rand, 0.05, 18, 12);
      const ang = rand() * Math.PI * 2;
      const dist = rr(rand, 1.05, 1.45);
      hill.scale.set(rr(rand, 10, 18), rr(rand, 3, 5.5), rr(rand, 8, 13));
      hill.position.set(
        cx + Math.cos(ang) * (halfW + 10) * dist,
        groundY + hill.scale.y * 0.15,
        cz + Math.sin(ang) * (halfL + 10) * dist,
      );
      group.add(hill);
      // A mound you can see is a mound you can stand on: give it the same
      // analytic ellipsoid collision as every other solid blob.
      colliders.push(makeEllipsoidCollider(hill.position, hill.scale, 'solid'));
    }

    const silMat = stdMat(canopyBase.clone().lerp(new THREE.Color(0x2c4a3a), 0.55).offsetHSL(0, 0, -0.05), { roughness: 1 });
    const silTrunkMat = stdMat(0x4c3a28, { roughness: 1 });
    const ringCount = 26;
    for (let i = 0; i < ringCount; i++) {
      const ang = (i / ringCount) * Math.PI * 2 + rr(rand, -0.08, 0.08);
      const rx = halfW + 24 + rand() * 6;
      const rz2 = halfL + 24 + rand() * 6;
      const tx = cx + Math.cos(ang) * rx;
      const tz = cz + Math.sin(ang) * rz2;
      const trunk = new THREE.Mesh(silTrunkGeom(), silTrunkMat);
      trunk.scale.set(1.4, 2.2, 1.4);
      trunk.position.set(tx, groundY, tz);
      group.add(trunk);
      const r = rr(rand, 2.6, 4.2);
      const h = rr(rand, 4.5, 7.5);
      const lowerBlob = new THREE.Mesh(silBlobGeom(), silMat);
      lowerBlob.scale.set(r, h * 0.5, r);
      lowerBlob.position.set(tx, groundY + 1.6 + h * 0.26, tz);
      lowerBlob.rotation.y = rand() * Math.PI * 2;
      group.add(lowerBlob);
      const upperBlob = new THREE.Mesh(silBlobGeom(), silMat);
      upperBlob.scale.set(r * 0.62, h * 0.36, r * 0.62);
      upperBlob.position.set(tx, groundY + 1.6 + h * 0.62, tz);
      upperBlob.rotation.y = rand() * Math.PI * 2;
      group.add(upperBlob);
    }

    // ------------------------------------------------------------ giant trees
    const treeInfos = [];
    const treeCount = 8 + Math.floor(rand() * 4); // 8..11
    let attempts = 0;
    while (treeInfos.length < treeCount && attempts < 80) {
      attempts++;
      let tx, tz;
      if (rand() < 0.78) {
        const side = rand() < 0.5 ? -1 : 1;
        tx = cx + side * (halfW + rr(rand, 5, 14));
        tz = rr(rand, minZ - 5, maxZ + 5);
      } else {
        tx = rr(rand, minX - 4, maxX + 4);
        tz = rand() < 0.75 ? minZ - rr(rand, 7, 15) : maxZ + rr(rand, 6, 12);
      }
      let blocked = false;
      for (const p of platforms) {
        if (Math.abs(tx - p.position[0]) < p.size[0] / 2 + 3 && Math.abs(tz - p.position[2]) < p.size[2] / 2 + 3) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      // WD07 height bands: short / medium / tall silhouettes.
      const hRoll = rand();
      const treeH = hRoll < 0.3 ? rr(rand, 6.5, 9) : hRoll < 0.75 ? rr(rand, 9.5, 13.5) : rr(rand, 14, 18);
      const info = this._makeTree(tx, tz, groundY, treeH, rand, palette, occluders);
      group.add(info.group);
      treeInfos.push(info);
    }
    for (const t of treeInfos) this._fernsAt(group, t.x, groundY + 0.1, t.z, 6, rand, fernMaterial);

    // Soft AO blob shadows grounding each giant tree (shared material).
    const aoMat = this._trackMat(new THREE.MeshBasicMaterial({
      map: dotTexture(), color: 0x000000, transparent: true, opacity: 0.34, depthWrite: false,
    }));
    for (const t of treeInfos) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(rr(rand, 2.2, 3.4), 24), aoMat);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(t.x, groundY + 0.05, t.z);
      disc.renderOrder = 2;
      disc.userData.noShadow = true;
      group.add(disc);
    }

    // WD07 hiding spots: leaf piles on the ground layer under/near the
    // route. Deterministic from the stage rand; player-hidden logic and
    // ground enemies read `hidingSpots` off the runtime.
    {
      const pileMat = stdMat(0x3d5a26, { roughness: 1 });
      const idxs = platforms.length
        ? [0.25, 0.55, 0.85].map((f) => Math.min(platforms.length - 1, Math.floor(platforms.length * f)))
        : [];
      for (const pi of idxs) {
        const pl = platforms[pi];
        const hx = THREE.MathUtils.clamp(pl.position[0] + rr(rand, 3, 5) * (rand() < 0.5 ? -1 : 1), cx - halfW - 4, cx + halfW + 4);
        const hz = THREE.MathUtils.clamp(pl.position[2] + rr(rand, -2, 2), cz - halfL - 4, cz + halfL + 4);
        const pile = blobMesh(pileMat, rand, 0.12, 12, 8);
        pile.scale.set(rr(rand, 1.5, 2.1), 0.38, rr(rand, 1.5, 2.1));
        pile.position.set(hx, groundY + 0.12, hz);
        pile.castShadow = pile.receiveShadow = true;
        group.add(pile);
        this._fernsAt(group, hx, groundY + 0.1, hz, 3, rand, fernMaterial);
        hidingSpots.push({ x: hx, y: groundY, z: hz, r: 1.9 });
      }
    }

    // ------------------------------------------------------------ platforms
    const silkStrandMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: 0xf5efdd, transparent: true, opacity: 0.5, depthWrite: false,
    }));
    const _up = new THREE.Vector3(0, 1, 0);
    for (const p of platforms) {
      const pg = this._buildPlatform(p, rand, palette);
      group.add(pg);
      platformGroups.push(pg);
      for (const c of platformColliders(p)) colliders.push(c);
      if (p.kind === 'mushroom') this._tinySideMushrooms(pg, p, rand);
      // WD07: suspended kinds (plank/leaf/porch) hang from visible silk
      // strands converging above the platform — deliberate support.
      if (p.kind === 'plank' || p.kind === 'leaf' || p.kind === 'porch') {
        const topY = topOf(p);
        const apex = new THREE.Vector3(p.position[0], topY + 5.5, p.position[2]);
        for (const sgn of [-1, 1]) {
          const foot = new THREE.Vector3(
            p.position[0] + sgn * p.size[0] * 0.35,
            topY + 0.05,
            p.position[2] + sgn * p.size[2] * 0.18,
          );
          const len = foot.distanceTo(apex);
          const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, len, 5), silkStrandMat);
          strand.position.copy(foot).add(apex).multiplyScalar(0.5);
          strand.quaternion.setFromUnitVectors(_up, apex.clone().sub(foot).normalize());
          strand.castShadow = false;
          group.add(strand);
        }
      }
    }

    // QP03 corner shrubs on ~40% of platforms (never centre-stage / on landings).
    {
      const shrubMat = stdMat(0x476b34, { roughness: 1 });
      platforms.forEach((p, idx) => {
        if (rand() >= 0.4) return;
        const pg = platformGroups[idx];
        if (!pg) return;
        const [sx, sy, sz] = p.size;
        const shrub = new THREE.Group();
        shrub.position.set(
          (rand() < 0.5 ? -1 : 1) * Math.max(0.3, sx / 2 - 0.6),
          sy / 2,
          (rand() < 0.5 ? -1 : 1) * Math.max(0.3, sz / 2 - 0.6),
        );
        shrub.rotation.y = rand() * Math.PI * 2;
        for (let i = 0; i < 3; i++) {
          const b = new THREE.Mesh(silBlobGeom(), shrubMat);
          const s = rr(rand, 0.5, 0.9);
          b.scale.set(s, s * rr(rand, 0.45, 0.65), s * rr(rand, 0.8, 1.1));
          b.position.set(rr(rand, -0.35, 0.35), b.scale.y * 0.55, rr(rand, -0.35, 0.35));
          b.rotation.y = rand() * Math.PI * 2;
          shrub.add(b);
        }
        pg.add(shrub);
      });
    }

    // QP03 ground litter: instanced fallen leaves around tree bases / stage bounds.
    {
      const COUNT = 260;
      forestDetail.litter = COUNT;
      const litter = new THREE.InstancedMesh(litterGeom(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), COUNT);
      litter.userData.noShadow = true;
      litter.receiveShadow = true;
      const dummy = this._dummy;
      const cols = [0x5d8f3e, 0x7fb84d, 0xd9a441, 0x8a6238, 0x6b4a2a].map((c) => new THREE.Color(c));
      const qFlat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
      const qYaw = new THREE.Quaternion();
      const qTilt = new THREE.Quaternion();
      const eTilt = new THREE.Euler();
      const yAxis = new THREE.Vector3(0, 1, 0);
      for (let i = 0; i < COUNT; i++) {
        let x, z;
        if (treeInfos.length && rand() < 0.55) {
          const t = pick(rand, treeInfos);
          const ang = rand() * Math.PI * 2;
          const rad = rr(rand, 0.8, 3.2);
          x = t.x + Math.cos(ang) * rad;
          z = t.z + Math.sin(ang) * rad;
        } else {
          x = rr(rand, cx - halfW - 4, cx + halfW + 4);
          z = rr(rand, cz - halfL - 4, cz + halfL + 4);
        }
        const s = rr(rand, 0.1, 0.3);
        dummy.position.set(x, groundY + 0.04, z);
        qYaw.setFromAxisAngle(yAxis, rand() * Math.PI * 2);
        eTilt.set(rr(rand, -0.16, 0.16), 0, rr(rand, -0.16, 0.16));
        qTilt.setFromEuler(eTilt);
        dummy.quaternion.copy(qYaw).multiply(qTilt).multiply(qFlat);
        dummy.scale.set(s * rr(rand, 0.8, 1.25), s, s);
        dummy.updateMatrix();
        litter.setMatrixAt(i, dummy.matrix);
        litter.setColorAt(i, pick(rand, cols));
      }
      dummy.quaternion.identity();
      dummy.scale.set(1, 1, 1);
      litter.instanceMatrix.needsUpdate = true;
      if (litter.instanceColor) litter.instanceColor.needsUpdate = true;
      if (typeof litter.computeBoundingSphere === 'function') litter.computeBoundingSphere();
      litter.frustumCulled = true;
      group.add(litter);
      this._disposableMats.add(litter.material);
    }

    // QP03 acorns at tree bases: instanced cone body + dome cap sharing transforms
    // (cap +0.09y offset baked into its instance matrices).
    {
      const COUNT = 8;
      const bodies = new THREE.InstancedMesh(acornBodyGeom(), stdMat(0x8a5a33, { roughness: 0.9 }), COUNT);
      const caps = new THREE.InstancedMesh(acornCapGeom(), stdMat(0xc9a06a, { roughness: 0.9 }), COUNT);
      bodies.userData.noShadow = true;
      caps.userData.noShadow = true;
      const dummy = this._dummy;
      for (let i = 0; i < COUNT; i++) {
        let bx, bz;
        if (treeInfos.length) {
          const t = pick(rand, treeInfos);
          const ang = rand() * Math.PI * 2;
          const rad = rr(rand, 0.9, 1.7);
          bx = t.x + Math.cos(ang) * rad;
          bz = t.z + Math.sin(ang) * rad;
        } else {
          bx = rr(rand, cx - halfW, cx + halfW);
          bz = rr(rand, cz - halfL, cz + halfL);
        }
        const yaw = rand() * Math.PI * 2;
        const s = rr(rand, 0.8, 1.3);
        const baseY = groundY + 0.16 * s;
        dummy.position.set(bx, baseY, bz);
        dummy.rotation.set(Math.PI, yaw, 0); // cone inverted: point down
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        bodies.setMatrixAt(i, dummy.matrix);
        dummy.position.set(bx, baseY + 0.09, bz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(s, s * 0.55, s);
        dummy.updateMatrix();
        caps.setMatrixAt(i, dummy.matrix);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      bodies.instanceMatrix.needsUpdate = true;
      caps.instanceMatrix.needsUpdate = true;
      if (typeof bodies.computeBoundingSphere === 'function') bodies.computeBoundingSphere();
      if (typeof caps.computeBoundingSphere === 'function') caps.computeBoundingSphere();
      group.add(bodies, caps);
    }

    // QP03 pebbles near platform bases on the ground.
    {
      const COUNT = 54;
      const pebbles = new THREE.InstancedMesh(pebbleGeom(), stdMat(0x8a8d84, { roughness: 0.95, flatShading: true }), COUNT);
      pebbles.userData.noShadow = true;
      const dummy = this._dummy;
      for (let i = 0; i < COUNT; i++) {
        let x, z;
        if (platforms.length) {
          const p = pick(rand, platforms);
          const ang = rand() * Math.PI * 2;
          x = p.position[0] + Math.cos(ang) * (p.size[0] / 2 + rr(rand, 0.4, 1.8));
          z = p.position[2] + Math.sin(ang) * (p.size[2] / 2 + rr(rand, 0.4, 1.8));
        } else {
          x = rr(rand, cx - halfW, cx + halfW);
          z = rr(rand, cz - halfL, cz + halfL);
        }
        const s = rr(rand, 0.08, 0.22);
        const syScale = s * rr(rand, 0.45, 0.7);
        dummy.position.set(x, groundY + syScale * 0.7, z);
        dummy.rotation.set(rand() * 3, rand() * 3, rand() * 3);
        dummy.scale.set(s, syScale, s * rr(rand, 0.8, 1.2));
        dummy.updateMatrix();
        pebbles.setMatrixAt(i, dummy.matrix);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      pebbles.instanceMatrix.needsUpdate = true;
      if (typeof pebbles.computeBoundingSphere === 'function') pebbles.computeBoundingSphere();
      group.add(pebbles);
    }

    // WD08 forest detailing: instanced grass/flowers + ground shrubs,
    // fallen logs, rock clusters, root arches. Visual only (no colliders),
    // deterministic from the stage rand, edge/tree-biased so the playable
    // line stays readable. Counts exposed on runtime.forestDetail.
    {
      const dummy = this._dummy;
      const edgeXZ = () => {
        const side = rand() < 0.5 ? -1 : 1;
        return {
          x: cx + side * rr(rand, halfW * 0.3, halfW + 3),
          z: rr(rand, minZ - 2, maxZ + 2),
        };
      };
      const treeXZ = (rMin, rMax) => {
        if (!treeInfos.length) return edgeXZ();
        const t = pick(rand, treeInfos);
        const ang = rand() * Math.PI * 2;
        const rad = rr(rand, rMin, rMax);
        return { x: t.x + Math.cos(ang) * rad, z: t.z + Math.sin(ang) * rad };
      };

      // Grass tufts (instanced cones, per-instance greens).
      {
        const COUNT = 900;
        forestDetail.grass = COUNT;
        const geo = new THREE.ConeGeometry(0.1, 0.55, 5);
        geo.translate(0, 0.26, 0);
        const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
        this._disposableMats.add(mat);
        const grass = new THREE.InstancedMesh(geo, mat, COUNT);
        grass.userData.noShadow = true;
        grass.receiveShadow = true;
        const cols = [0x5d9c3e, 0x74b84d, 0x4a7d33, 0x8fce5e].map((c) => new THREE.Color(c));
        for (let i = 0; i < COUNT; i++) {
          const { x, z } = rand() < 0.55 ? treeXZ(0.7, 4) : { x: rr(rand, cx - halfW - 4, cx + halfW + 4), z: rr(rand, cz - halfL - 4, cz + halfL + 4) };
          const s = rr(rand, 0.7, 1.6);
          dummy.position.set(x, groundY + 0.02, z);
          dummy.rotation.set(rr(rand, -0.18, 0.18), rand() * Math.PI * 2, rr(rand, -0.18, 0.18));
          dummy.scale.set(s, s * rr(rand, 0.8, 1.3), s);
          dummy.updateMatrix();
          grass.setMatrixAt(i, dummy.matrix);
          grass.setColorAt(i, pick(rand, cols));
        }
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        grass.instanceMatrix.needsUpdate = true;
        if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
        if (typeof grass.computeBoundingSphere === 'function') grass.computeBoundingSphere();
        grass.frustumCulled = true;
        group.add(grass);
      }

      // Flower heads sprinkled in the grass (instanced, bright colours).
      {
        const COUNT = 140;
        forestDetail.flowers = COUNT;
        const geo = new THREE.SphereGeometry(0.06, 6, 5);
        const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
        this._disposableMats.add(mat);
        const flowers = new THREE.InstancedMesh(geo, mat, COUNT);
        flowers.userData.noShadow = true;
        const cols = [0xffb7d5, 0xffe27a, 0xffffff, 0xc9a0ff, 0xff9d7a].map((c) => new THREE.Color(c));
        for (let i = 0; i < COUNT; i++) {
          const { x, z } = rand() < 0.6 ? treeXZ(0.8, 4.5) : edgeXZ();
          dummy.position.set(x, groundY + rr(rand, 0.12, 0.22), z);
          dummy.rotation.set(0, 0, 0);
          const s = rr(rand, 0.8, 1.4);
          dummy.scale.set(s, s * 0.7, s);
          dummy.updateMatrix();
          flowers.setMatrixAt(i, dummy.matrix);
          flowers.setColorAt(i, pick(rand, cols));
        }
        dummy.scale.set(1, 1, 1);
        flowers.instanceMatrix.needsUpdate = true;
        if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
        if (typeof flowers.computeBoundingSphere === 'function') flowers.computeBoundingSphere();
        flowers.frustumCulled = true;
        group.add(flowers);
      }

      // Ground shrubs: blob triples hugging tree bases and stage edges.
      {
        const COUNT = 10;
        forestDetail.shrubs = COUNT;
        for (let i = 0; i < COUNT; i++) {
          const { x, z } = rand() < 0.6 ? treeXZ(1.4, 3) : edgeXZ();
          shrubHides.push({ x, y: groundY, z, r: 1.35 });
          const shrub = new THREE.Group();
          shrub.position.set(x, groundY, z);
          shrub.rotation.y = rand() * Math.PI * 2;
          for (let j = 0; j < 3; j++) {
            const b = new THREE.Mesh(silBlobGeom(), pick(rand, palette.moss));
            const s = rr(rand, 0.55, 1.05);
            b.scale.set(s, s * rr(rand, 0.5, 0.7), s * rr(rand, 0.8, 1.1));
            b.position.set(rr(rand, -0.4, 0.4), b.scale.y * 0.55, rr(rand, -0.4, 0.4));
            b.rotation.y = rand() * Math.PI * 2;
            b.castShadow = b.receiveShadow = true;
            shrub.add(b);
          }
          group.add(shrub);
        }
      }

      // Fallen logs lying off the main line.
      {
        const COUNT = 3;
        forestDetail.logs = COUNT;
        for (let i = 0; i < COUNT; i++) {
          const { x, z } = edgeXZ();
          const len = rr(rand, 4, 7);
          const r = rr(rand, 0.32, 0.5);
          const yaw = rand() * Math.PI * 2;
          const log = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.12, len, 9), barkMat());
          log.rotation.order = 'YXZ';
          log.rotation.y = yaw;
          log.rotation.z = Math.PI / 2;
          log.position.set(x, groundY + r * 0.82, z);
          log.castShadow = log.receiveShadow = true;
          group.add(log);
          // WD09: fallen logs are standable cover (ellipsoid along the log axis).
          coverColliders.push(makeEllipsoidCollider(
            new THREE.Vector3(x, groundY + r * 0.82, z),
            new THREE.Vector3(len / 2, r, r),
            'cover', undefined, yaw,
          ));
        }
      }

      // Rock clusters at the stage edges.
      {
        const CLUSTERS = 8;
        const rockMat = stdMat(0x84887c, { roughness: 0.95, flatShading: true });
        for (let i = 0; i < CLUSTERS; i++) {
          const { x, z } = edgeXZ();
          const n = 1 + Math.floor(rand() * 3);
          let biggest = null;
          for (let j = 0; j < n; j++) {
            forestDetail.rocks++;
            const r = rr(rand, 0.22, 0.6);
            const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), rockMat);
            rock.position.set(
              x + rr(rand, -0.7, 0.7),
              groundY + r * 0.42,
              z + rr(rand, -0.7, 0.7),
            );
            rock.scale.y = rr(rand, 0.55, 0.8);
            rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
            rock.castShadow = rock.receiveShadow = true;
            group.add(rock);
            if (!biggest || r > biggest.r) biggest = { pos: rock.position.clone(), r, yaw: rock.rotation.y };
          }
          // WD09: the largest rock per cluster is standable cover.
          if (biggest && biggest.r >= 0.4) {
            coverColliders.push(makeEllipsoidCollider(
              biggest.pos,
              new THREE.Vector3(biggest.r * 1.05, biggest.r * 0.75, biggest.r * 1.05),
              'cover', undefined, biggest.yaw,
            ));
          }
        }
      }

      // Root arches gripping the soil at tree bases.
      {
        const COUNT = 6;
        for (let i = 0; i < COUNT && treeInfos.length; i++) {
          forestDetail.roots++;
          const t = pick(rand, treeInfos);
          const arch = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.11, 6, 12, Math.PI), barkMat());
          const ang = rand() * Math.PI * 2;
          arch.position.set(t.x + Math.cos(ang) * 0.95, groundY + 0.02, t.z + Math.sin(ang) * 0.95);
          arch.rotation.y = rand() * Math.PI * 2;
          arch.castShadow = arch.receiveShadow = true;
          group.add(arch);
          // WD09: the first two root arches carry low web anchors —
          // deliberate ground-level attachment points for recovery.
          if (forestDetail.roots <= 2) {
            anchorPoints.push(new THREE.Vector3(arch.position.x, groundY + 1.5, arch.position.z));
          }
        }
      }
    }

    // region 9/10 (and Garden Edge) dressing on platforms: fences, pots, cans
    if (regionIndex >= 8 || regionIndex === 0) {
      let potsPlaced = 0;
      let cansPlaced = 0;
      platforms.forEach((p, idx) => {
        const pg = platformGroups[idx];
        if ((p.kind === 'plank' || p.kind === 'porch' || p.kind === 'stone') && idx % 2 === 0) {
          this._fenceAlong(pg, p, rand);
        }
        if ((p.kind === 'porch' || p.kind === 'plank') && potsPlaced < 3 && idx % 2 === 1) {
          const pot = this._terracottaPot(rand, palette);
          pot.position.set(p.size[0] / 2 - 0.65, p.size[1] / 2, p.size[2] / 2 - 0.65);
          pg.add(pot);
          potsPlaced++;
        }
        if (p.kind === 'porch' && cansPlaced < 2) {
          const can = this._wateringCan(rand);
          can.scale.setScalar(1.45);
          can.position.set(-p.size[0] / 2 + 1.1, p.size[1] / 2, -p.size[2] / 2 + 1.0);
          pg.add(can);
          cansPlaced++;
        }
      });
    }

    // twilight region (index 5): glowing mushroom clusters (not on the spawn platform)
    if (regionIndex === 5 && platforms.length > 1) {
      for (let i = 0; i < 5; i++) {
        const p = pick(rand, platforms.slice(1));
        this._glowMushroomCluster(
          group,
          p.position[0] + rr(rand, -p.size[0] / 3, p.size[0] / 3),
          topOf(p),
          p.position[2] + rr(rand, -p.size[2] / 3, p.size[2] / 3),
          rand,
        );
      }
      for (let i = 0; i < 2; i++) {
        this._glowMushroomCluster(group, rr(rand, minX, maxX), groundY + 0.2, rr(rand, minZ, maxZ), rand);
      }
    }

    // ------------------------------------------------------------ bounce pads
    for (const bp of bouncePadsData) {
      const pos = V3(bp.position);
      const size = bp.size || [2, 0.6, 2];
      const padGroup = new THREE.Group();
      padGroup.position.copy(pos);
      const padGeo = jitterByPosition(new THREE.SphereGeometry(1, 16, 10), 0.03, rand);
      const pad = new THREE.Mesh(padGeo, mushroomCapMat());
      pad.scale.set(size[0] / 2, size[1] / 2, size[2] / 2);
      pad.castShadow = pad.receiveShadow = true;
      padGroup.add(pad);
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(size[0] * 0.16, size[0] * 0.22, size[1] * 0.9, 10), stdMat(0xf3e6cf, { roughness: 0.9 }));
      cushion.position.y = -size[1] * 0.55;
      padGroup.add(cushion);
      group.add(padGroup);
      this._bounceAnim.push({ mesh: padGroup, phase: rand() * Math.PI * 2 });
      colliders.push(makeEllipsoidCollider(
        pos,
        new THREE.Vector3(size[0] / 2 + 0.1, size[1] / 2, size[2] / 2 + 0.1),
        'bounce',
        bp.strength,
      ));
    }

    // ------------------------------------------------------------ anchors: branch through every point
    anchors.forEach((a) => {
      const anchorPos = V3(a.position);
      anchorPoints.push(anchorPos.clone());
      const ang = rand() * Math.PI * 2;
      const dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
      const branchLen = 5.0;
      const branchGeo = jitterByPosition(new THREE.CylinderGeometry(0.07, 0.17, branchLen, 10, 3), 0.02, rand);
      const branch = new THREE.Mesh(branchGeo, barkMat());
      branch.position.copy(anchorPos);
      branch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      branch.castShadow = true;
      group.add(branch);
      occluders.push(branch);

      const trunkEnd = anchorPos.clone().addScaledVector(dir, -branchLen / 2);
      // WD07: anchor trunks grow all the way down to the ground layer
      // (were 7.5u stubs ending mid-air).
      const trunkLen = Math.max(2, anchorPos.y - groundY + 0.4);
      const trunkGeo = jitterByPosition(new THREE.CylinderGeometry(0.3, 0.55, trunkLen, 10, 3), 0.05, rand);
      const trunk = new THREE.Mesh(trunkGeo, barkMat());
      trunk.position.set(trunkEnd.x, groundY + trunkLen / 2 - 0.2, trunkEnd.z);
      trunk.rotation.set(rr(rand, -0.06, 0.06), 0, rr(rand, -0.06, 0.06));
      trunk.castShadow = trunk.receiveShadow = true;
      group.add(trunk);
      occluders.push(trunk);
      anchorTrunkSpots.push(trunkEnd.clone());

      this._leafCluster(group, trunkEnd.clone().add(new THREE.Vector3(0, 1.7, 0)), 1.7, rand, palette);
      const tip = anchorPos.clone().addScaledVector(dir, branchLen / 2);
      this._leafCluster(group, tip.clone().add(new THREE.Vector3(0, 0.45, 0)), 1.25, rand, palette);
      // QP03 cocoon hanging from some branch tips.
      if (rand() < 0.35) {
        const cocoon = new THREE.Mesh(cocoonGeom(), stdMat(0xf3e6cf, { roughness: 0.9 }));
        cocoon.position.set(tip.x, tip.y - 0.32, tip.z);
        cocoon.rotation.set(rr(rand, -0.18, 0.18), 0, rr(rand, -0.18, 0.18));
        group.add(cocoon);
      }
      this._leafCluster(group, anchorPos.clone().add(new THREE.Vector3(rr(rand, -0.4, 0.4), 0.55, rr(rand, -0.4, 0.4))), 0.9, rand, palette);

      // Deep Forest / Ancient: a hanging vine at the branch tip.
      if (regionIndex === 2 || regionIndex === 6) {
        const vineLen = rr(rand, 1.4, 2.6);
        const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, vineLen, 6), barkMat());
        vine.position.set(tip.x, tip.y - vineLen / 2, tip.z);
        vine.castShadow = true;
        group.add(vine);
        const vineLeafMat = stdMat(0x5d8f3e, { roughness: 0.9 });
        for (let i = 0; i < 2; i++) {
          const blob = blobMesh(vineLeafMat, rand, 0.15, 10, 8);
          blob.scale.set(0.42, 0.26, 0.42);
          blob.position.set(
            tip.x + rr(rand, -0.18, 0.18),
            tip.y - vineLen + rr(rand, -0.08, 0.12),
            tip.z + rr(rand, -0.18, 0.18),
          );
          group.add(blob);
        }
      }
    });
    for (const spot of anchorTrunkSpots) {
      this._fernsAt(group, spot.x, spot.y - 5.6, spot.z, 3, rand, fernMaterial);
    }

    // ------------------------------------------------------------ hazards
    let waterfallPlaced = false;
    for (const hz of hazardsData) {
      const pos = V3(hz.position);
      const size = hz.size || [3, 0.4, 3];
      hazardsOut.push({
        min: new THREE.Vector3(pos.x - size[0] / 2, pos.y - size[1] / 2, pos.z - size[2] / 2),
        max: new THREE.Vector3(pos.x + size[0] / 2, pos.y + size[1] / 2, pos.z + size[2] / 2),
        kind: hz.kind,
      });
      if (hz.kind === 'water') {
        const wtex = waterTexture().clone();
        wtex.wrapS = THREE.RepeatWrapping;
        wtex.wrapT = THREE.RepeatWrapping;
        wtex.repeat.set(Math.max(1, size[0] / 3), Math.max(1, size[2] / 3));
        wtex.needsUpdate = true;
        this._disposableTextures.add(wtex);
        this._waterTextures.push(wtex);
        const wmat = this._trackMat(new THREE.MeshStandardMaterial({
          map: wtex,
          alphaMap: waterAlphaTexture(),
          color: theme.waterColor,
          transparent: true,
          opacity: 0.8,
          roughness: 0.2,
          metalness: 0.1,
          emissive: theme.waterColor,
          emissiveIntensity: 0.15,
          depthWrite: false,
        }));
        const plane = new THREE.Mesh(new THREE.PlaneGeometry(size[0] * 1.15, size[2] * 1.15), wmat);
        plane.rotation.x = -Math.PI / 2;
        plane.position.copy(pos);
        plane.userData.noShadow = true;
        plane.renderOrder = 3;
        group.add(plane);
        const foamMat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false }));
        const foam = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.035, 6, 32), foamMat);
        foam.rotation.x = Math.PI / 2;
        foam.scale.set(size[0], size[2], 1);
        foam.position.set(pos.x, pos.y + 0.03, pos.z);
        foam.userData.noShadow = true;
        foam.renderOrder = 4;
        group.add(foam);
        // Streamlands: one waterfall sheet hanging off the far (-Z) edge of
        // the first water hazard (top 3 above hazard centre, height 6).
        if (regionIndex === 4 && !waterfallPlaced) {
          waterfallPlaced = true;
          const ftex = waterTexture().clone();
          ftex.wrapS = THREE.RepeatWrapping;
          ftex.wrapT = THREE.RepeatWrapping;
          ftex.repeat.set(2, 3);
          ftex.needsUpdate = true;
          this._disposableTextures.add(ftex);
          this._waterTextures.push(ftex);
          const fmat = this._trackMat(new THREE.MeshStandardMaterial({
            map: ftex,
            color: theme.waterColor,
            transparent: true,
            opacity: 0.75,
            roughness: 0.2,
            metalness: 0.1,
            emissive: theme.waterColor,
            emissiveIntensity: 0.15,
            depthWrite: false,
            side: THREE.DoubleSide,
          }));
          const fall = new THREE.Mesh(new THREE.PlaneGeometry(size[0], 6), fmat);
          fall.position.set(pos.x, pos.y, pos.z - size[2] / 2);
          fall.userData.noShadow = true;
          fall.renderOrder = 3;
          group.add(fall);
        }
      } else if (hz.kind === 'thorns') {
        const thornGroup = new THREE.Group();
        thornGroup.position.copy(pos);
        const baseBlob = blobMesh(stdMat(0x3d5a2a, { roughness: 1 }), rand, 0.1, 12, 8);
        baseBlob.scale.set(size[0] / 2, Math.max(0.25, size[1] * 0.3), size[2] / 2);
        baseBlob.position.y = -size[1] / 2 + 0.15;
        thornGroup.add(baseBlob);
        const count = clamp(Math.round((size[0] * size[2]) / 1.5), 8, 20);
        const thornMats = [stdMat(0x7a2e2e, { roughness: 0.7 }), stdMat(0x4a6b2f, { roughness: 0.85 })];
        for (let i = 0; i < count; i++) {
          const cone = new THREE.Mesh(thornGeom(), pick(rand, thornMats));
          cone.position.set(rr(rand, -size[0] / 2, size[0] / 2), -size[1] / 2 + 0.15, rr(rand, -size[2] / 2, size[2] / 2));
          cone.rotation.set(rr(rand, -0.35, 0.35), rand() * 3, rr(rand, -0.35, 0.35));
          const s = rr(rand, 0.7, 1.6);
          cone.scale.set(s, s * rr(rand, 0.9, 1.8), s);
          cone.castShadow = true;
          thornGroup.add(cone);
        }
        group.add(thornGroup);
      }
    }

    // ------------------------------------------------------------ collectibles / checkpoints / goal
    for (const c of collectiblesData) {
      const pos = V3(c.position);
      const mesh = this._buildCollectible(c.kind, pos, rand);
      group.add(mesh);
      const entry = { mesh, position: pos.clone(), kind: c.kind, taken: false };
      collectibles.push(entry);
      this._collectibles.push(entry);
    }

    for (const cp of checkpointsData) {
      const pos = V3(cp.position);
      const { mesh, glowMat } = this._buildCheckpoint(pos, rand);
      group.add(mesh);
      const entry = { position: pos.clone(), mesh, activated: false };
      checkpoints.push(entry);
      this._checkpointsAnim.push({ entry, mat: glowMat });
    }

    // ------------------------------------------------------------ QP03 region landmarks (decor only, no colliders)
    if (regionIndex === 3 && platforms.length >= 2) {
      // Fallen Woods: giant fallen trunk spanning a middle gap.
      const gapIdx = Math.min(platforms.length - 2, Math.floor(platforms.length / 2));
      const pa = platforms[gapIdx];
      const pb = platforms[gapIdx + 1];
      const a = V3(pa.position);
      const b = V3(pb.position);
      const dirH = new THREE.Vector3(b.x - a.x, 0, b.z - a.z);
      const centreDist = dirH.length();
      if (centreDist > 1e-4) {
        dirH.normalize();
        const len = centreDist + 5;
        const fallen = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, len, 14), barkMat());
        fallen.position.set((a.x + b.x) / 2, Math.min(topOf(pa), topOf(pb)) - 2.4, (a.z + b.z) / 2);
        fallen.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dirH);
        fallen.castShadow = fallen.receiveShadow = true;
        group.add(fallen);
        for (let i = 0; i < 2; i++) {
          const mossBlob = blobMesh(pick(rand, palette.moss), rand, 0.1, 12, 8);
          const along = (i === 0 ? -0.25 : 0.28) * len;
          mossBlob.scale.set(rr(rand, 1.1, 1.7), rr(rand, 0.28, 0.42), rr(rand, 0.7, 1.0));
          mossBlob.position.set(
            fallen.position.x + dirH.x * along,
            fallen.position.y + 1.02,
            fallen.position.z + dirH.z * along,
          );
          mossBlob.rotation.y = Math.atan2(dirH.x, dirH.z);
          group.add(mossBlob);
        }
      }
    }
    if (regionIndex === 6 && platforms.length >= 3) {
      // Ancient Forest: hollow-trunk arch on a middle (non-moving) platform.
      let archIdx = Math.floor(platforms.length / 2);
      while (archIdx < platforms.length - 1 && platforms[archIdx].moving) archIdx++;
      if (archIdx >= platforms.length - 1) archIdx = platforms.length - 2;
      const p = platforms[archIdx];
      const archMat = this._trackMat(barkMat().clone());
      archMat.side = THREE.DoubleSide;
      const arch = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 2.6, 18, 1, true), archMat);
      arch.rotation.x = Math.PI / 2; // axis along Z (travel direction)
      arch.position.set(p.position[0] + p.size[0] * 0.26, topOf(p) + 1.5, p.position[2]);
      arch.castShadow = arch.receiveShadow = true;
      group.add(arch);
      const dark = new THREE.Mesh(new THREE.CircleGeometry(1.42, 18), stdMat(0x1a120b, { roughness: 1 }));
      dark.position.set(arch.position.x, arch.position.y, arch.position.z - 1.28);
      group.add(dark);
    }
    if (regionIndex === 7) {
      // Wild Canopy: distant canopy islands below the route.
      for (let i = 0; i < 3; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const baseX = cx + side * (halfW + rr(rand, 13, 18));
        const baseZ = minZ + (maxZ - minZ) * ((i + 0.5) / 3) + rr(rand, -3, 3);
        const baseY = minTopY - 9;
        for (let j = 0; j < 3; j++) {
          const blob = blobMesh(pick(rand, palette.canopy), rand, 0.14, 14, 10);
          blob.scale.set(rr(rand, 3, 4.6), rr(rand, 0.8, 1.25), rr(rand, 2.6, 4.2));
          blob.position.set(
            baseX + rr(rand, -1.6, 1.6),
            baseY + rr(rand, -0.4, 0.5),
            baseZ + rr(rand, -1.6, 1.6),
          );
          blob.rotation.y = rand() * Math.PI;
          group.add(blob);
        }
      }
    }
    if (regionIndex === 8) {
      // Forest Boundary: a giant shovel leaning on a stone/plank platform corner.
      const candidates = platforms
        .map((p, idx) => ({ p, idx }))
        .filter((e) => e.p.kind === 'stone' || e.p.kind === 'plank');
      if (candidates.length) {
        const { p, idx } = pick(rand, candidates);
        const pg = platformGroups[idx];
        const shovel = new THREE.Group();
        shovel.position.set(
          (rand() < 0.5 ? -1 : 1) * Math.max(0.4, p.size[0] / 2 - 0.7),
          p.size[1] / 2,
          (rand() < 0.5 ? -1 : 1) * Math.max(0.4, p.size[2] / 2 - 0.7),
        );
        shovel.rotation.y = rand() * Math.PI * 2;
        const holder = new THREE.Group();
        holder.rotation.z = 1.1;
        const blade = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.6, 10), stdMat(0x9aa0a6, { roughness: 0.35, metalness: 0.6 }));
        blade.scale.set(1, 1, 0.28);
        blade.rotation.x = Math.PI;
        blade.position.y = 0.24;
        blade.castShadow = true;
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), woodMat());
        handle.position.y = 0.45 + 1.1;
        handle.castShadow = true;
        holder.add(blade, handle);
        shovel.add(holder);
        pg.add(shovel);
      }
    }
    if (regionIndex === 4) {
      // Streamlands: wet glossy rocks at the edges of the first water hazard.
      const firstWater = hazardsData.find((hz) => hz.kind === 'water');
      if (firstWater) {
        const pos = V3(firstWater.position);
        const size = firstWater.size || [3, 0.4, 3];
        const wetMat = stdMat(0x596068, { roughness: 0.35 });
        const rockCount = 3 + Math.floor(rand() * 2); // 3..4
        for (let i = 0; i < rockCount; i++) {
          let rx, rz;
          const edge = i % 4;
          if (edge === 0) { rx = pos.x + rr(rand, -size[0] / 2, size[0] / 2); rz = pos.z - size[2] / 2 + rr(rand, -0.2, 0.2); }
          else if (edge === 1) { rx = pos.x + rr(rand, -size[0] / 2, size[0] / 2); rz = pos.z + size[2] / 2 + rr(rand, -0.2, 0.2); }
          else if (edge === 2) { rx = pos.x - size[0] / 2 + rr(rand, -0.2, 0.2); rz = pos.z + rr(rand, -size[2] / 2, size[2] / 2); }
          else { rx = pos.x + size[0] / 2 + rr(rand, -0.2, 0.2); rz = pos.z + rr(rand, -size[2] / 2, size[2] / 2); }
          const rock = new THREE.Mesh(pebbleGeom(), wetMat);
          const s = rr(rand, 0.5, 0.95);
          rock.scale.set(s, s * rr(rand, 0.45, 0.65), s * rr(rand, 0.8, 1.15));
          rock.position.set(rx, pos.y + rock.scale.y * 0.4, rz);
          rock.rotation.set(rand() * 3, rand() * 3, rand() * 3);
          rock.castShadow = rock.receiveShadow = true;
          group.add(rock);
        }
      }
    }

    const goalPos = V3(stage.goal ? stage.goal.position : [cx, maxTopY, minZ]);
    // goal decor sits a touch above the surface its position describes is already on it:
    // keep the group origin at goal position (platform top).
    let goalTopY = goalPos.y;
    if (platforms.length) {
      let best = null, bestD = Infinity;
      for (const p of platforms) {
        const d = Math.hypot(p.position[0] - goalPos.x, p.position[2] - goalPos.z);
        if (d < bestD) { bestD = d; best = p; }
      }
      if (best) goalTopY = topOf(best);
    }
    const goalDecorPos = goalPos.clone();
    goalDecorPos.y = goalTopY;
    const goalMesh = this._buildGoal(goalDecorPos, theme, rand, palette);
    group.add(goalMesh);

    // ------------------------------------------------------------ instanced grass
    {
      const COUNT = 1400;
      const grass = new THREE.InstancedMesh(grassBladeGeom(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), COUNT);
      grass.frustumCulled = false;
      grass.userData.noShadow = true;
      grass.receiveShadow = true;
      const dummy = this._dummy;
      const baseGrass = toColor(theme.grassTint, 0x6fa84e);
      const col = new THREE.Color();
      for (let i = 0; i < COUNT; i++) {
        let x, y, z;
        if (platforms.length && rand() < 0.72) {
          const p = pick(rand, platforms);
          let lx = rr(rand, -p.size[0] / 2, p.size[0] / 2);
          let lz = rr(rand, -p.size[2] / 2, p.size[2] / 2);
          if (rand() < 0.55) {
            // bias toward the platform edges
            if (rand() < 0.5) lx = (rand() < 0.5 ? -1 : 1) * (p.size[0] / 2 - rand() * 0.55);
            else lz = (rand() < 0.5 ? -1 : 1) * (p.size[2] / 2 - rand() * 0.55);
          }
          x = p.position[0] + lx;
          z = p.position[2] + lz;
          y = topOf(p) - 0.03;
          // keep grass off the very walking centre of porch decks: push to an edge
          if (p.kind === 'porch' && Math.abs(lx) < p.size[0] * 0.3 && Math.abs(lz) < p.size[2] * 0.3) {
            lx = (lx < 0 ? -1 : 1) * p.size[0] * 0.42;
          }
        } else {
          x = rr(rand, cx - halfW - 5, cx + halfW + 5);
          z = rr(rand, cz - halfL - 5, cz + halfL + 5);
          y = groundY;
        }
        // Keep the spider's spawn and goal moments unobscured.
        if (Math.hypot(x - stage.start.position[0], z - stage.start.position[2]) < 2.4) x += 2.6;
        if (Math.hypot(x - goalPos.x, z - goalPos.z) < 2.4) x -= 2.6;
        dummy.position.set(x, y, z);
        dummy.rotation.set(rr(rand, -0.32, 0.32), rand() * Math.PI * 2, rr(rand, -0.32, 0.32));
        dummy.scale.set(rr(rand, 0.8, 1.3), rr(rand, 0.5, 1.0), rr(rand, 0.8, 1.3));
        dummy.updateMatrix();
        grass.setMatrixAt(i, dummy.matrix);
        col.copy(baseGrass).offsetHSL(rr(rand, -0.03, 0.03), rr(rand, -0.1, 0.1), rr(rand, -0.14, 0.14));
        grass.setColorAt(i, col);
      }
      grass.instanceMatrix.needsUpdate = true;
      if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
      // Correct world-spanning bounds so frustum culling can skip the whole
      // instanced draw when the stage is off-screen.
      if (typeof grass.computeBoundingSphere === 'function') grass.computeBoundingSphere();
      grass.frustumCulled = true;
      group.add(grass);
      this._disposableMats.add(grass.material);
    }

    // ------------------------------------------------------------ instanced flowers (swaying group)
    {
      const COUNT = 150;
      const flowerGroup = new THREE.Group();
      flowerGroup.position.set(cx, avgTopY, cz);
      const heads = new THREE.InstancedMesh(flowerHeadGeom(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), COUNT);
      const stems = new THREE.InstancedMesh(flowerStemGeom(), stdMat(0x4e7d34, { roughness: 0.95 }), COUNT);
      heads.frustumCulled = false;
      stems.frustumCulled = false;
      heads.userData.noShadow = true;
      stems.userData.noShadow = true;
      const dummy = this._dummy;
      const flowerCols = [0xffd166, 0xffffff, 0xf7a8b8, 0xc3a6e8, 0xff9d5c].map((c) => new THREE.Color(c));
      flowerCols.push(toColor(theme.accentColor, 0xffb84d));
      for (let i = 0; i < COUNT; i++) {
        let x, yBase, z;
        if (platforms.length && rand() < 0.82) {
          const p = pick(rand, platforms);
          x = p.position[0] + rr(rand, -p.size[0] / 2 + 0.3, p.size[0] / 2 - 0.3);
          z = p.position[2] + rr(rand, -p.size[2] / 2 + 0.3, p.size[2] / 2 - 0.3);
          yBase = topOf(p);
        } else {
          x = rr(rand, cx - halfW - 3, cx + halfW + 3);
          z = rr(rand, cz - halfL - 3, cz + halfL + 3);
          yBase = groundY;
        }
        if (Math.hypot(x - stage.start.position[0], z - stage.start.position[2]) < 2.4) x += 2.6;
        if (Math.hypot(x - goalPos.x, z - goalPos.z) < 2.4) x -= 2.6;
        const stemH = rr(rand, 0.35, 0.75);
        const lx = x - cx;
        const lz = z - cz;
        dummy.rotation.set(rr(rand, -0.2, 0.2), rand() * 3, rr(rand, -0.2, 0.2));
        dummy.position.set(lx, yBase - avgTopY, lz);
        dummy.scale.set(1, stemH / 0.5, 1);
        dummy.updateMatrix();
        stems.setMatrixAt(i, dummy.matrix);
        dummy.position.set(lx, yBase - avgTopY + stemH, lz);
        const hs = rr(rand, 0.9, 1.8);
        dummy.scale.set(hs, hs * 0.85, hs);
        dummy.updateMatrix();
        heads.setMatrixAt(i, dummy.matrix);
        heads.setColorAt(i, pick(rand, flowerCols));
      }
      heads.instanceMatrix.needsUpdate = true;
      stems.instanceMatrix.needsUpdate = true;
      if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
      flowerGroup.add(stems, heads);
      group.add(flowerGroup);
      this._flowerGroup = flowerGroup;
      this._disposableMats.add(heads.material);
    }

    // ------------------------------------------------------------ spider webs between trees
    {
      const sorted = [...treeInfos].sort((a, b) => a.z - b.z);
      let websMade = 0;
      const webLimit = regionIndex === 2 ? Math.round(4 * 1.6) : 4; // Deep Forest: webs x1.6
      const webStep = regionIndex === 2 ? 1 : 2;
      for (let i = 0; i + 2 < sorted.length && websMade < webLimit; i += webStep) {
        const a = sorted[i];
        const b = sorted[i + 2];
        const dist = Math.hypot(b.x - a.x, b.z - a.z);
        if (dist > 34 || dist < 4) continue;
        const center = new THREE.Vector3((a.x + b.x) / 2, (a.canopyY + b.canopyY) / 2 - 1.2, (a.z + b.z) / 2);
        const radius = Math.min(2.9, dist * 0.26);
        const spokes = 7;
        const rim = [];
        for (let s = 0; s < spokes; s++) {
          const ang = (s / spokes) * Math.PI * 2;
          const r = radius * rr(rand, 0.85, 1.15);
          rim.push(new THREE.Vector2(Math.cos(ang) * r, Math.sin(ang) * r));
        }
        const pts = [];
        const pushPair = (p1, p2) => pts.push(p1.x, p1.y, p1.z ?? 0, p2.x, p2.y, p2.z ?? 0);
        const origin = { x: 0, y: 0, z: 0 };
        for (const rp of rim) pushPair(origin, rp);
        for (const frac of [0.32, 0.55, 0.8, 1]) {
          for (let s = 0; s < spokes; s++) {
            const p1 = { x: rim[s].x * frac, y: rim[s].y * frac, z: 0 };
            const p2 = rim[(s + 1) % spokes];
            const q2 = { x: p2.x * frac, y: p2.y * frac, z: 0 };
            const midAng = ((s + 0.5) / spokes) * Math.PI * 2;
            const midR = radius * frac * 0.97;
            const mid = { x: Math.cos(midAng) * midR, y: Math.sin(midAng) * midR - 0.09 * radius * frac, z: 0 };
            pushPair(p1, mid);
            pushPair(mid, q2);
          }
        }
        const webGeo = new THREE.BufferGeometry();
        webGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
        const web = new THREE.LineSegments(webGeo, webMat());
        web.position.copy(center);
        web.lookAt(cx, center.y, cz);
        web.frustumCulled = false;
        group.add(web);
        websMade++;
      }
    }

    // ------------------------------------------------------------ atmosphere: fireflies
    {
      const COUNT = 220;
      const positions = new Float32Array(COUNT * 3);
      const phases = new Float32Array(COUNT * 2);
      for (let i = 0; i < COUNT; i++) {
        positions[i * 3] = rr(rand, cx - halfW - 3, cx + halfW + 3);
        positions[i * 3 + 1] = rr(rand, minTopY - 1, maxTopY + 5);
        positions[i * 3 + 2] = rr(rand, cz - halfL - 3, cz + halfL + 3);
        phases[i * 2] = rand() * Math.PI * 2;
        phases[i * 2 + 1] = rand() * Math.PI * 2;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const fmat = this._trackMat(new THREE.PointsMaterial({
        size: 0.1,
        map: dotTexture(),
        transparent: true,
        opacity: 0.35,
        color: toColor(theme.accentColor, 0xffb84d).lerp(new THREE.Color(0xffd98a), 0.5),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        sizeAttenuation: true,
      }));
      const points = new THREE.Points(geo, fmat);
      points.frustumCulled = false;
      group.add(points);
      this._fireflies = { points, base: positions.slice(), phases, geo };
    }

    // ------------------------------------------------------------ falling leaves
    {
      const COUNT = 60;
      const leafMesh = new THREE.InstancedMesh(
        fallingLeafGeom(),
        this._trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide })),
        COUNT,
      );
      leafMesh.frustumCulled = false;
      leafMesh.userData.noShadow = true;
      const cols = [0x7fb84d, 0xa8c686, 0xe0b45a, 0xc97b4a, 0x639f41].map((c) => new THREE.Color(c));
      const dummy = this._dummy;
      for (let i = 0; i < COUNT; i++) {
        const d = {
          x: rr(rand, cx - halfW - 2, cx + halfW + 2),
          y: rr(rand, avgTopY, maxTopY + 9),
          z: rr(rand, cz - halfL - 2, cz + halfL + 2),
          fall: rr(rand, 0.5, 1.1),
          phase: rand() * Math.PI * 2,
          rx: rand() * 3,
          ry: rand() * 3,
          rz: rand() * 3,
          spin: rr(rand, 0.8, 2.4),
          scale: rr(rand, 0.8, 1.5),
        };
        this._fallLeavesData.push(d);
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.set(d.rx, d.ry, d.rz);
        dummy.scale.setScalar(d.scale);
        dummy.updateMatrix();
        leafMesh.setMatrixAt(i, dummy.matrix);
        leafMesh.setColorAt(i, pick(rand, cols));
      }
      leafMesh.instanceMatrix.needsUpdate = true;
      if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
      group.add(leafMesh);
      if (typeof leafMesh.computeBoundingSphere === 'function') leafMesh.computeBoundingSphere();
      leafMesh.frustumCulled = true;
      this._fallLeaves = leafMesh;
      this._leafBounds = { cx, cz, halfW, halfL, groundY, topY: maxTopY + 9 };
    }

    // ------------------------------------------------------------ butterflies
    {
      const wingCols = [0xf2a65a, 0xfdf6e3, 0x9fd8e8];
      const count = 3;
      for (let i = 0; i < count; i++) {
        let anchor = new THREE.Vector3(cx, avgTopY + 1.5, cz);
        if (platforms.length) {
          const p = pick(rand, platforms);
          anchor = new THREE.Vector3(p.position[0], topOf(p) + 1.4, p.position[2]);
        }
        const bGroup = new THREE.Group();
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.24, 3, 8), stdMat(0x4a3520, { roughness: 0.9 }));
        body.rotation.x = Math.PI / 2;
        bGroup.add(body);
        const wmat = stdMat(wingCols[i % wingCols.length], { roughness: 0.6, emissive: wingCols[i % wingCols.length], emissiveIntensity: 0.18 });
        wmat.side = THREE.DoubleSide;
        const wingR = new THREE.Group();
        const wrMesh = new THREE.Mesh(wingGeom(), wmat);
        wrMesh.rotation.x = -Math.PI / 2;
        wingR.add(wrMesh);
        const wingL = new THREE.Group();
        const wlMesh = new THREE.Mesh(wingGeom(), wmat);
        wlMesh.rotation.x = -Math.PI / 2;
        wlMesh.scale.x = -1;
        wingL.add(wlMesh);
        bGroup.add(wingR, wingL);
        bGroup.position.copy(anchor);
        bGroup.userData.noShadow = true;
        group.add(bGroup);
        this._butterflies.push({
          group: bGroup,
          wingL,
          wingR,
          anchor,
          phase: rand() * Math.PI * 2,
          speed: rr(rand, 0.25, 0.45),
          radius: rr(rand, 2.2, 4.2),
          vel: new THREE.Vector3(rr(rand, -0.5, 0.5), 0, rr(rand, -0.5, 0.5)),
          target: anchor.clone(),
          _scratch: new THREE.Vector3(),
        });
      }
    }

    // ------------------------------------------------------------ QP03 beetles (animated, at tree bases)
    {
      const bodyMat = stdMat(0x4a3520, { roughness: 0.65 });
      const headMat = stdMat(0x33241a, { roughness: 0.7 });
      for (let i = 0; i < 3; i++) {
        let anchor;
        if (treeInfos.length) {
          const t = pick(rand, treeInfos);
          anchor = new THREE.Vector3(t.x, groundY + 0.14, t.z);
        } else {
          anchor = new THREE.Vector3(cx, groundY + 0.14, cz);
        }
        const bGroup = new THREE.Group();
        const body = new THREE.Mesh(beetleBodyGeom(), bodyMat);
        body.rotation.x = Math.PI / 2; // capsule axis -> local Z (forward)
        body.castShadow = true;
        const head = new THREE.Mesh(beetleHeadGeom(), headMat);
        head.position.set(0, 0.02, 0.24);
        head.castShadow = true;
        bGroup.add(body, head);
        bGroup.position.copy(anchor);
        bGroup.rotation.y = rand() * Math.PI * 2;
        group.add(bGroup);
        this._beetles.push({
          group: bGroup,
          anchor,
          vel: new THREE.Vector3(rr(rand, -0.2, 0.2), 0, rr(rand, -0.2, 0.2)),
          phase: rand() * Math.PI * 2,
          radius: rr(rand, 1, 2.2),
          speed: rr(rand, 0.25, 0.5),
          target: anchor.clone(),
          _scratch: new THREE.Vector3(),
        });
      }
    }

    // ------------------------------------------------------------ light shafts
    {
      const count = 3 + Math.floor(rand() * 3); // 3..5
      for (let i = 0; i < count; i++) {
        let px = cx, pz = cz, py = avgTopY;
        if (platforms.length) {
          const p = pick(rand, platforms);
          px = p.position[0] + rr(rand, -2, 2);
          pz = p.position[2] + rr(rand, -2, 2);
          py = topOf(p);
        }
        const shaftMat = this._trackMat(new THREE.MeshBasicMaterial({
          color: 0xffe6a8,
          transparent: true,
          opacity: rr(rand, 0.018, 0.04),
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          side: THREE.DoubleSide,
          fog: false,
        }));
        const shaft = new THREE.Mesh(new THREE.ConeGeometry(rr(rand, 1.2, 2.4), 15, 16, 1, true), shaftMat);
        shaft.position.set(px, py + 7, pz);
        shaft.rotation.set(rr(rand, -0.16, 0.16), 0, rr(rand, 0.25, 0.45));
        shaft.userData.noShadow = true;
        shaft.renderOrder = 5;
        group.add(shaft);
      }
    }

    // ------------------------------------------------------------ stage 100: house + human
    if (stage.id === 100) {
      const { house, human, wall } = this._buildHouseAndHuman(goalPos, goalTopY, rand);
      group.add(house);
      group.add(human);
      occluders.push(wall);
    }

    // shadows on for solid meshes (skip transparent / marked noShadow)
    group.traverse((o) => {
      if (o.isMesh) {
        o.receiveShadow = true;
        const transparent = o.material && o.material.transparent;
        o.castShadow = !o.userData.noShadow && !transparent;
      }
    });

    // Freeze static matrices: the stage layout never moves, so per-frame
    // matrix composition is wasted work. Animated roots are re-enabled.
    group.traverse((o) => {
      if (o.isMesh || o.isGroup || o.isPoints) {
        o.matrixAutoUpdate = false;
        o.updateMatrix();
      }
    });
    const unfreeze = (root) => { if (root) root.traverse((o) => { o.matrixAutoUpdate = true; }); };
    for (const c of this._collectibles) unfreeze(c.mesh);
    for (const b of this._bounceAnim) unfreeze(b.mesh);
    for (const c of this._mushroomCaps) unfreeze(c.mesh);
    for (const cp of this._checkpointsAnim) unfreeze(cp.entry && cp.entry.mesh);
    for (const bf of this._butterflies) unfreeze(bf.group);
    for (const beetle of this._beetles) unfreeze(beetle.group);
    // Moving platforms must stay live: Game animates their group position
    // every fixed step, so their matrices cannot be frozen (QP03 Phase 0).
    platforms.forEach((p, i) => { if (p.moving) unfreeze(platformGroups[i]); });
    unfreeze(this._flowerGroup);
    unfreeze(this._goalHead);
    if (this._human) unfreeze(this._human.group);

    // WD07 recovery bounce pad: stages without authored pads get one on
    // the ground layer (mid-stage, off the main line) — a guaranteed way
    // back up alongside web-swinging. Collider order: platforms, authored
    // bounce pads, this pad, then the ground (LevelManager offsets rely
    // only on the platform segment).
    if (!bouncePadsData.length) {
      const rp = new THREE.Vector3(cx + halfW * 0.4, groundY + 0.45, cz);
      const padGroup = new THREE.Group();
      padGroup.position.copy(rp);
      const pad = new THREE.Mesh(jitterByPosition(new THREE.SphereGeometry(1, 16, 10), 0.03, rand), mushroomCapMat());
      pad.scale.set(1.1, 0.3, 1.1);
      pad.castShadow = pad.receiveShadow = true;
      padGroup.add(pad);
      const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 0.55, 10), stdMat(0xf3e6cf, { roughness: 0.9 }));
      cushion.position.y = -0.35;
      padGroup.add(cushion);
      group.add(padGroup);
      this._bounceAnim.push({ mesh: padGroup, phase: rand() * Math.PI * 2 });
      colliders.push(makeEllipsoidCollider(rp, new THREE.Vector3(1.2, 0.3, 1.2), 'bounce', 13));
    }

    // WD07 intermediate elevations: rooted stepping logs between the
    // ground layer and the route (jump hops + web finish). Runtime-only
    // (not in stage.platforms, so the QP04 validator/story are unchanged);
    // colliders appended after bounce pads, before the ground.
    if (platforms.length >= 3) {
      const stepIdxs = [platforms[Math.floor(platforms.length * 0.35)], platforms[Math.floor(platforms.length * 0.65)]];
      const stepSpecs = [
        { dy: 1.2, top: 1.6 },
        { dy: 3.0, top: 3.4 },
      ];
      stepIdxs.forEach((base, si) => {
        const spec = stepSpecs[si];
        const side = rand() < 0.5 ? -1 : 1;
        const sx = base.position[0] + side * rr(rand, 2.5, 4);
        const sz = base.position[2] + rr(rand, -3, 3);
        const stepObj = {
          kind: 'log',
          position: [sx, groundY + spec.dy, sz],
          size: [3.2, 0.8, 2.2],
          rotY: rr(rand, -0.3, 0.3),
        };
        const sg = this._buildPlatform(stepObj, rand, palette);
        group.add(sg);
        for (const c of platformColliders(stepObj)) colliders.push(c);
        // rooted support trunk from the log down to the ground layer
        const support = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.4, spec.dy + 0.4, 8), barkMat());
        support.position.set(sx, groundY + (spec.dy + 0.4) / 2 - 0.2, sz);
        support.castShadow = support.receiveShadow = true;
        group.add(support);
        steppingLogs.push({ x: sx, topY: groundY + spec.top, z: sz });
      });
    }

    // WD09 cover colliders (logs/rocks) join after bounce pads/steps,
    // before the ground (which stays last).
    for (const c of coverColliders) colliders.push(c);

    // WD07 ground collider: the visual disc becomes walkable terrain.
    // Top face at groundY; radius slightly inside the visual disc so the
    // edge reads as a real drop-off back to the kill plane.
    {
      const gr = groundRadius * 0.92;
      colliders.push({
        min: new THREE.Vector3(cx - gr, groundY - 1, cz - gr),
        max: new THREE.Vector3(cx + gr, groundY, cz + gr),
        kind: 'ground',
      });
    }

    const startPos = stage.start ? V3(stage.start.position) : new THREE.Vector3(cx, maxTopY, maxZ);
    return {
      group,
      colliders,
      hazards: hazardsOut,
      collectibles,
      checkpoints,
      goal: { position: goalPos.clone(), mesh: goalMesh },
      anchorPoints,
      startPosition: startPos,
      startYaw: stage.start && typeof stage.start.yaw === 'number' ? stage.start.yaw : 0,
      occluders,
      platformGroups,
      human: this._human,
      groundY,
      hidingSpots,
      steppingLogs,
      forestDetail,
      shrubHides,
    };
  }

  // ------------------------------------------------------------------ update
  update(dt, elapsed, playerPosition) {
    if (!this.group) return;
    const t = typeof elapsed === 'number' ? elapsed : 0;
    const step = typeof dt === 'number' && dt > 0 ? dt : 0.016;
    const dummy = this._dummy;

    // water drift
    for (const tex of this._waterTextures) {
      tex.offset.set((t * 0.025) % 1, (t * 0.013) % 1);
    }

    // fireflies / pollen drift
    if (this._fireflies) {
      const { geo, base, phases } = this._fireflies;
      const arr = geo.attributes.position.array;
      const n = phases.length / 2;
      for (let i = 0; i < n; i++) {
        const p1 = phases[i * 2];
        const p2 = phases[i * 2 + 1];
        arr[i * 3] = base[i * 3] + Math.sin(t * 0.5 + p1) * 0.7;
        arr[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.7 + p2) * 0.45;
        arr[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.42 + p1) * 0.7;
      }
      geo.attributes.position.needsUpdate = true;
    }

    // falling leaves
    if (this._fallLeaves && this._leafBounds) {
      const b = this._leafBounds;
      const list = this._fallLeavesData;
      for (let i = 0; i < list.length; i++) {
        const d = list[i];
        d.y -= d.fall * step * (this._leafSpeedMul || 1);
        d.x += Math.sin(t * 1.8 + d.phase) * step * 0.7;
        d.z += Math.cos(t * 1.5 + d.phase) * step * 0.5;
        d.rx += d.spin * step;
        d.ry += d.spin * 0.7 * step;
        d.rz += d.spin * 0.5 * step;
        if (d.y < b.groundY + 0.15) {
          d.y = b.topY + this._fxRand() * 2;
          d.x = b.cx + (this._fxRand() - 0.5) * 2 * (b.halfW + 2);
          d.z = b.cz + (this._fxRand() - 0.5) * 2 * (b.halfL + 2);
        }
        dummy.position.set(d.x, d.y, d.z);
        dummy.rotation.set(d.rx, d.ry, d.rz);
        dummy.scale.setScalar(d.scale);
        dummy.updateMatrix();
        this._fallLeaves.setMatrixAt(i, dummy.matrix);
      }
      this._fallLeaves.instanceMatrix.needsUpdate = true;
    }

    // butterflies: arrive steering toward a wandering target point
    for (const bf of this._butterflies) {
      bf.target.set(
        bf.anchor.x + Math.sin(t * bf.speed + bf.phase) * bf.radius,
        bf.anchor.y + Math.sin(t * 1.7 + bf.phase) * 0.5,
        bf.anchor.z + Math.cos(t * bf.speed * 0.8 + bf.phase) * bf.radius,
      );
      const desired = bf._scratch.copy(bf.target).sub(bf.group.position);
      const distT = desired.length();
      const maxSpeed = 1.7;
      if (distT > 1e-4) {
        // Arrive: scale desired speed down inside the slowing radius.
        const arriveScale = THREE.MathUtils.clamp(distT / 3.5, 0.15, 1);
        desired.multiplyScalar((maxSpeed * arriveScale) / distT);
      } else desired.set(0, 0, 0);
      // Steering = desired - current velocity, clamped to max force (~4× max speed/s).
      desired.sub(bf.vel);
      const maxForce = maxSpeed * 4;
      if (desired.length() > maxForce) desired.setLength(maxForce);
      bf.vel.addScaledVector(desired, step);
      bf.group.position.addScaledVector(bf.vel, step);
      if (bf.vel.lengthSq() > 0.001) {
        bf.group.rotation.y = Math.atan2(bf.vel.x, bf.vel.z);
      }
      const flap = 0.25 + Math.sin(t * 16 + bf.phase) * 0.8;
      bf.wingR.rotation.z = flap;
      bf.wingL.rotation.z = -flap;
    }

    // beetles: steer toward a point circling their tree-base anchor (max speed 0.35)
    for (const beetle of this._beetles) {
      beetle.target.set(
        beetle.anchor.x + Math.cos(t * beetle.speed + beetle.phase) * beetle.radius,
        beetle.anchor.y,
        beetle.anchor.z + Math.sin(t * beetle.speed + beetle.phase) * beetle.radius,
      );
      const desired = beetle._scratch.copy(beetle.target).sub(beetle.group.position);
      desired.y = 0;
      const distT = desired.length();
      if (distT > 1e-4) desired.multiplyScalar(0.35 / distT);
      else desired.set(0, 0, 0);
      beetle.vel.y = 0;
      beetle.vel.lerp(desired, Math.min(1, step * 3));
      if (beetle.vel.length() > 0.35) beetle.vel.setLength(0.35);
      beetle.group.position.addScaledVector(beetle.vel, step);
      beetle.group.position.y = beetle.anchor.y + Math.abs(Math.sin(t * 9 + beetle.phase)) * 0.015;
      if (beetle.vel.lengthSq() > 0.0004) {
        const targetYaw = Math.atan2(beetle.vel.x, beetle.vel.z);
        let diff = targetYaw - beetle.group.rotation.y;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        beetle.group.rotation.y += diff * Math.min(1, step * 6);
      }
    }

    // Distance LOD for giant trees (time-sliced: every ~0.3 s, with a
    // 55u→45u hysteresis band so trees near the threshold don't flicker).
    this._lodTimer += step;
    if (this._lodTimer > 0.3 && this._lodTrees.length) {
      this._lodTimer = 0;
      const px = Array.isArray(playerPosition) ? playerPosition[0] : (playerPosition?.x ?? 0);
      const pz = Array.isArray(playerPosition) ? playerPosition[2] : (playerPosition?.z ?? 0);
      for (const tree of this._lodTrees) {
        const dx = px - tree.x;
        const dz = pz - tree.z;
        const d2 = dx * dx + dz * dz;
        if (!tree.far && d2 > 55 * 55) {
          tree.far = true;
          for (const m of tree.detail) m.visible = false;
        } else if (tree.far && d2 < 45 * 45) {
          tree.far = false;
          for (const m of tree.detail) m.visible = true;
        }
      }
    }

    // flower sway (whole instanced group tilts gently about stage centre)
    if (this._flowerGroup) {
      this._flowerGroup.rotation.z = Math.sin(t * 0.9) * 0.012;
      this._flowerGroup.rotation.x = Math.cos(t * 0.7) * 0.008;
    }

    // collectibles bob + spin (skip taken)
    for (const entry of this._collectibles) {
      if (entry.taken) continue;
      const mesh = entry.mesh;
      const base = mesh.userData.basePos;
      if (base) mesh.position.y = base.y + Math.sin(t * 2 + (mesh.userData.phase || 0)) * 0.12;
      mesh.rotation.y += step * 1.4;
    }

    // checkpoint glow follows the activated flag the Game sets
    for (const cp of this._checkpointsAnim) {
      const target = cp.entry.activated ? 2.6 : 0.75;
      const cur = cp.mat.emissiveIntensity;
      cp.mat.emissiveIntensity = cur + (target - cur) * Math.min(1, step * 5);
    }

    // goal flower pulse + light breathing
    if (this._goalHead) {
      const s = 1 + Math.sin(t * 2.2) * 0.055;
      this._goalHead.scale.set(s, s, s);
    }
    if (this._goalLight) {
      this._goalLight.intensity = 14 + Math.sin(t * 2.2) * 3.5;
    }

    // bounce pads: gentle idle pulse
    for (const bp of this._bounceAnim) {
      const k = Math.sin(t * 2.4 + bp.phase) * 0.045;
      bp.mesh.scale.set(1 + k, 1 - k * 0.6, 1 + k);
    }

    // mushroom caps: subtle idle breathing
    for (const mc of this._mushroomCaps) {
      const k = 1 + Math.sin(t * 1.6 + mc.phase) * 0.02;
      mc.mesh.scale.set(mc.baseScale.x * k, mc.baseScale.y * (2 - k), mc.baseScale.z * k);
    }

    // stage-100 human: breathing + head turns toward the player
    if (this._human) {
      const h = this._human;
      const breath = Math.sin(t * 1.5);
      h.torso.scale.set(1 + breath * 0.025, 1 + breath * 0.012, 1 + breath * 0.03);
      h.headGroup.position.y = h.baseHeadY + breath * 0.03;
      if (playerPosition) {
        const pp = Array.isArray(playerPosition) ? this._tmpV2.set(playerPosition[0], playerPosition[1], playerPosition[2]) : playerPosition;
        h.headGroup.getWorldPosition(this._tmpV);
        const dx = pp.x - this._tmpV.x;
        const dy = pp.y - this._tmpV.y;
        const dz = pp.z - this._tmpV.z;
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        const targetYaw = clamp(Math.atan2(dx, dz), -1.0, 1.0);
        const targetPitch = clamp(-Math.asin(clamp(dy / len, -1, 1)), -0.3, 0.6);
        const k = Math.min(1, step * 4);
        h.yaw += (targetYaw - h.yaw) * k;
        h.pitch += (targetPitch - h.pitch) * k;
        h.headGroup.rotation.y = h.yaw;
        h.headGroup.rotation.x = h.pitch;
      }
    }
  }
}
