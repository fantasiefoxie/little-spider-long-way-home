import * as THREE from 'three';

/**
 * ActorFactory — procedural storybook actors for Narrative Pass 01.
 *
 * buildActor(kind, rand) -> THREE.Group
 *   kind: 'moss' | 'luma' | 'vesper' | 'scout' | 'bramble'
 *   rand: optional seeded random function () => [0,1) (a function, or an
 *         object with .next()/.random()); used only for small variations.
 *
 * Conventions (contract):
 *   - Group origin at the ground / feet centre.
 *   - Actor faces +Z (head towards +Z).
 *   - castShadow on the main meshes.
 *   - group.userData.parts = { body, head, wingL?, wingR?, abdomen?,
 *       antennaL?, antennaR?, legs?, glowMat?, horn?, stinger? }
 *     `head` / `abdomen` are pivot Groups (so managers can turn the head,
 *     wiggle the abdomen); `wingL`/`wingR` are pivot Groups at the thorax;
 *     antennae are pivot Groups at the head; `legs` is a Group whose
 *     children are per-leg pivots. Local left is -X, right is +X.
 *   - Geometries and (almost all) materials are module-level shared
 *     instances — building many actors allocates only meshes/groups.
 *     The one exception is Luma's glowMat, cloned per actor so managers
 *     can pulse emissiveIntensity per firefly.
 *   - No external assets, no DOM / CanvasTexture — plain colours only,
 *     following ART_DIRECTION (rounded forms, warm palette, moss green).
 */

const GEO = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  capsule: new THREE.CapsuleGeometry(0.5, 1, 4, 14),
  cylinder: new THREE.CylinderGeometry(0.5, 0.5, 1, 10),
  tapered: new THREE.CylinderGeometry(0.32, 0.5, 1, 10),
  cone: new THREE.ConeGeometry(0.5, 1, 14),
  torus: new THREE.TorusGeometry(0.5, 0.11, 10, 28),
};

const MAT = {
  mossBody: new THREE.MeshStandardMaterial({ color: 0x5d4026, roughness: 0.85 }),
  mossHead: new THREE.MeshStandardMaterial({ color: 0x4e3520, roughness: 0.8 }),
  tuft: new THREE.MeshStandardMaterial({ color: 0x7fb84d, roughness: 1 }),
  tuftLight: new THREE.MeshStandardMaterial({ color: 0x9ccb6b, roughness: 1 }),
  legBrown: new THREE.MeshStandardMaterial({ color: 0x4a3421, roughness: 0.9 }),
  eye: new THREE.MeshStandardMaterial({ color: 0x201209, roughness: 0.22, metalness: 0.05 }),
  eyeHi: new THREE.MeshBasicMaterial({ color: 0xfff6dd }),
  antenna: new THREE.MeshStandardMaterial({ color: 0x3d2b18, roughness: 0.7 }),
  antennaTip: new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.8 }),
  lumaThorax: new THREE.MeshStandardMaterial({ color: 0x7d5f35, roughness: 0.75 }),
  lumaHead: new THREE.MeshStandardMaterial({ color: 0x5f4728, roughness: 0.8 }),
  wing: new THREE.MeshBasicMaterial({
    color: 0xfdf1cf, transparent: true, opacity: 0.35,
    side: THREE.DoubleSide, depthWrite: false,
  }),
  waspThorax: new THREE.MeshStandardMaterial({ color: 0x6e4520, roughness: 0.65 }),
  waspHead: new THREE.MeshStandardMaterial({ color: 0x54331a, roughness: 0.7 }),
  waspDark: new THREE.MeshStandardMaterial({ color: 0x33241a, roughness: 0.7 }),
  waspCaramel: new THREE.MeshStandardMaterial({ color: 0xd99a44, roughness: 0.6 }),
  stinger: new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.4 }),
  mandible: new THREE.MeshStandardMaterial({ color: 0x3a2817, roughness: 0.75 }),
  brambleShell: new THREE.MeshStandardMaterial({ color: 0x6e4a2f, roughness: 1 }),
  brambleHead: new THREE.MeshStandardMaterial({ color: 0x593a24, roughness: 1 }),
  brambleBelly: new THREE.MeshStandardMaterial({ color: 0xa9825a, roughness: 1 }),
  thorn: new THREE.MeshStandardMaterial({ color: 0x67743a, roughness: 1 }),
  horn: new THREE.MeshStandardMaterial({ color: 0xc0aa82, roughness: 0.8 }),
};

let _fallbackSeed = 0x2545f491;

function _mulberry32(seed) {
  let s = seed | 0;
  return function next() {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function _resolveRand(rand) {
  if (typeof rand === 'function') return rand;
  if (rand && typeof rand.next === 'function') {
    return () => {
      const v = rand.next();
      return (v && typeof v.value === 'number') ? v.value : Math.random();
    };
  }
  if (rand && typeof rand.random === 'function') return () => rand.random();
  _fallbackSeed = (_fallbackSeed + 0x9e3779b9) | 0;
  return _mulberry32(_fallbackSeed);
}

/** Small centred jitter in [-amt, amt]. */
function _j(rand, amt) {
  return (rand() * 2 - 1) * amt;
}

function _mesh(parent, geo, mat, pos, scale, rot) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (scale) m.scale.set(scale[0], scale[1], scale[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true;
  parent.add(m);
  return m;
}

function _finish(group, parts, kind) {
  group.userData.kind = kind;
  group.userData.parts = parts;
  group.traverse((o) => {
    if (o.isMesh) o.castShadow = !o.userData.noCastShadow;
  });
  return group;
}

function _addEyes(head, eyeX, eyeY, eyeZ, r) {
  for (const side of [-1, 1]) {
    _mesh(head, GEO.sphere, MAT.eye, [side * eyeX, eyeY, eyeZ], [r, r, r]);
    const hi = _mesh(
      head, GEO.sphere, MAT.eyeHi,
      [side * eyeX - side * r * 0.3, eyeY + r * 0.4, eyeZ + r * 0.8],
      [r * 0.35, r * 0.35, r * 0.35],
    );
    hi.userData.noCastShadow = true;
  }
}

/** Antenna pivots (children of the head group so head turns carry them). */
function _addAntennae(head, { x, y, z, length, radius, tiltX, tiltZ, mat = MAT.antenna }) {
  const out = {};
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * x, y, z);
    pivot.rotation.set(tiltX, 0, -side * tiltZ);
    pivot.userData.baseRotX = tiltX;
    pivot.userData.baseRotZ = pivot.rotation.z;
    pivot.userData.side = side;
    _mesh(pivot, GEO.tapered, mat, [0, length / 2, 0], [radius * 2, length, radius * 2]);
    const tipR = radius * 1.9;
    _mesh(pivot, GEO.sphere, MAT.antennaTip, [0, length, 0], [tipR, tipR, tipR]);
    head.add(pivot);
    if (side < 0) out.antennaL = pivot; else out.antennaR = pivot;
  }
  return out;
}

/**
 * Six legs as a Group of hip pivots. 'stubby' beetle legs plant a foot at
 * y≈0; 'dangling' flyer legs hang below the thorax (feet near y≈0 too).
 */
function _addLegs(parent, { hipX, hipY, zs, style, legLen, radius, mat }) {
  const legs = new THREE.Group();
  for (const side of [-1, 1]) {
    zs.forEach((z, i) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * hipX, hipY, z);
      pivot.userData.baseRotX = 0;
      pivot.userData.index = (side < 0 ? 0 : 3) + i;
      if (style === 'stubby') {
        _mesh(pivot, GEO.sphere, mat,
          [side * legLen * 0.3, -radius * 0.8, 0],
          [legLen * 0.55, radius * 1.7, radius * 1.9]);
        _mesh(pivot, GEO.sphere, mat,
          [side * legLen * 0.58, -hipY + radius * 1.45, 0.02],
          [radius * 2.3, radius * 1.55, radius * 2.5]);
      } else {
        _mesh(pivot, GEO.cylinder, mat,
          [side * legLen * 0.3, -legLen * 0.42, 0],
          [radius * 2, legLen, radius * 2],
          [0, 0, side * 0.52]);
        const tipR = radius * 1.7;
        _mesh(pivot, GEO.sphere, mat,
          [side * legLen * 0.58, -legLen * 0.86, 0],
          [tipR, tipR, tipR]);
      }
      legs.add(pivot);
    });
  }
  parent.add(legs);
  return legs;
}

/** One translucent wing on a thorax pivot; returns the pivot group. */
function _addWing(parent, { side, x, y, z, length, width, sweep }) {
  const pivot = new THREE.Group();
  pivot.position.set(side * x, y, z);
  pivot.rotation.y = side * sweep; // swept-back at rest
  pivot.userData.baseRotY = pivot.rotation.y;
  pivot.userData.side = side;
  const wing = _mesh(pivot, GEO.sphere, MAT.wing,
    [side * length * 0.42, 0.015, -length * 0.07],
    [length * 0.5, 0.015, width * 0.5],
    [0, -side * 0.12, 0]);
  wing.userData.noCastShadow = true;
  parent.add(pivot);
  return pivot;
}

function _buildMoss(rand) {
  const group = new THREE.Group();

  const legs = _addLegs(group, {
    hipX: 0.23, hipY: 0.24, zs: [-0.26, -0.05, 0.16],
    style: 'stubby', legLen: 0.3, radius: 0.045, mat: MAT.legBrown,
  });

  // Flattened capsule body (axis Y rotated onto Z), dark brown.
  const body = _mesh(group, GEO.capsule, MAT.mossBody,
    [0, 0.3, -0.05], [0.6, 0.44, 0.36], [Math.PI / 2, 0, 0]);

  // ---- Moss tuft: his namesake — 2–3 flattened green spheres on back ----
  const tuftSpots = [
    [-0.1, 0.5, -0.16],
    [0.09, 0.53, -0.02],
    [-0.02, 0.5, 0.12],
  ];
  const tuftCount = 2 + Math.floor(rand() * 2); // 2..3
  for (let i = 0; i < tuftCount; i++) {
    const [bx, by, bz] = tuftSpots[i];
    _mesh(group, GEO.sphere, i % 2 ? MAT.tuftLight : MAT.tuft,
      [bx + _j(rand, 0.03), by, bz + _j(rand, 0.03)],
      [0.17, 0.07, 0.16]);
  }

  // ---- Head (pivot group at the neck) ----
  const head = new THREE.Group();
  head.position.set(0, 0.31, 0.36);
  group.add(head);
  _mesh(head, GEO.sphere, MAT.mossHead, [0, 0, 0], [0.21, 0.18, 0.19]);
  _addEyes(head, 0.09, 0.03, 0.16, 0.045);
  for (const side of [-1, 1]) { // little mouth palps
    _mesh(head, GEO.sphere, MAT.legBrown,
      [side * 0.07, -0.08, 0.17], [0.035, 0.03, 0.035]);
  }
  const ant = _addAntennae(head, {
    x: 0.08, y: 0.13, z: 0.04,
    length: 0.28 + rand() * 0.04, radius: 0.011, tiltX: 0.38, tiltZ: 0.35,
  });

  return _finish(group, {
    body, head, legs,
    antennaL: ant.antennaL, antennaR: ant.antennaR,
  }, 'moss');
}

function _buildLuma(rand) {
  const group = new THREE.Group();

  const legs = _addLegs(group, {
    hipX: 0.07, hipY: 0.3, zs: [-0.08, 0.01, 0.1],
    style: 'dangling', legLen: 0.3, radius: 0.014, mat: MAT.antenna,
  });

  // Glowing abdomen — per-actor material so the pulse is independent.
  const glowMat = new THREE.MeshStandardMaterial({
    color: 0xffca66, emissive: 0xffa62b, emissiveIntensity: 1.6, roughness: 0.4,
  });
  const abdomen = _mesh(group, GEO.sphere, glowMat,
    [0, 0.33, -0.15], [0.13, 0.115, 0.17]);

  const body = _mesh(group, GEO.sphere, MAT.lumaThorax,
    [0, 0.35, 0.03], [0.11, 0.1, 0.13]);

  const head = new THREE.Group();
  head.position.set(0, 0.37, 0.17);
  group.add(head);
  _mesh(head, GEO.sphere, MAT.lumaHead, [0, 0, 0], [0.115, 0.105, 0.105]);
  _addEyes(head, 0.055, 0.015, 0.085, 0.042);
  const ant = _addAntennae(head, {
    x: 0.045, y: 0.09, z: 0.03,
    length: 0.16 + rand() * 0.02, radius: 0.008, tiltX: 0.45, tiltZ: 0.4,
  });

  const wingL = _addWing(group, {
    side: -1, x: 0.055, y: 0.42, z: -0.01, length: 0.52, width: 0.2, sweep: 0.5,
  });
  const wingR = _addWing(group, {
    side: 1, x: 0.055, y: 0.42, z: -0.01, length: 0.52, width: 0.2, sweep: 0.5,
  });

  return _finish(group, {
    body, head, legs, abdomen, glowMat,
    wingL, wingR,
    antennaL: ant.antennaL, antennaR: ant.antennaR,
  }, 'luma');
}

function _buildVesper(rand) {
  const group = new THREE.Group();

  const legs = _addLegs(group, {
    hipX: 0.13, hipY: 0.48, zs: [0.2, 0.02, -0.16],
    style: 'dangling', legLen: 0.48, radius: 0.018, mat: MAT.waspDark,
  });

  const body = _mesh(group, GEO.sphere, MAT.waspThorax,
    [0, 0.56, 0.08], [0.22, 0.24, 0.3]);
  // Narrow waist between thorax and abdomen.
  _mesh(group, GEO.cylinder, MAT.waspDark,
    [0, 0.57, -0.2], [0.16, 0.24, 0.16], [Math.PI / 2, 0, 0]);

  // ---- Striped abdomen (pivot at the waist): caramel sphere + 3 bands ----
  const abdomen = new THREE.Group();
  abdomen.position.set(0, 0.58, -0.18);
  group.add(abdomen);
  _mesh(abdomen, GEO.sphere, MAT.waspCaramel, [0, 0, -0.28], [0.26, 0.24, 0.4]);
  const bands = [
    [-0.12, 0.46, 0.44],
    [-0.3, 0.52, 0.48],
    [-0.47, 0.38, 0.36],
  ];
  for (const [bz, sx, sy] of bands) {
    _mesh(abdomen, GEO.torus, MAT.waspDark,
      [0, 0, bz + _j(rand, 0.008)], [sx, sy, 0.8]);
  }

  // ---- Head ----
  const head = new THREE.Group();
  head.position.set(0, 0.6, 0.4);
  group.add(head);
  _mesh(head, GEO.sphere, MAT.waspHead, [0, 0, 0], [0.2, 0.19, 0.18]);
  _addEyes(head, 0.105, 0.02, 0.13, 0.068);
  const ant = _addAntennae(head, {
    x: 0.07, y: 0.16, z: 0.04,
    length: 0.36 + rand() * 0.04, radius: 0.012, tiltX: 0.3, tiltZ: 0.4,
    mat: MAT.waspDark,
  });
  for (const side of [-1, 1]) { // mandibles, tips forward
    _mesh(head, GEO.cone, MAT.mandible,
      [side * 0.09, -0.1, 0.17], [0.07, 0.18, 0.07], [Math.PI / 2, 0, -side * 0.3]);
  }

  const wingL = _addWing(group, {
    side: -1, x: 0.11, y: 0.74, z: 0.02, length: 0.95, width: 0.38, sweep: 0.38,
  });
  const wingR = _addWing(group, {
    side: 1, x: 0.11, y: 0.74, z: 0.02, length: 0.95, width: 0.38, sweep: 0.38,
  });

  // Stinger cone at the rear of the abdomen, pointing backwards (-Z).
  _mesh(group, GEO.sphere, MAT.waspDark, [0, 0.58, -0.84], [0.07, 0.07, 0.07]);
  const stinger = _mesh(group, GEO.cone, MAT.stinger,
    [0, 0.56, -0.94], [0.09, 0.3, 0.09], [-Math.PI / 2, 0, 0]);

  return _finish(group, {
    body, head, legs, abdomen, stinger,
    wingL, wingR,
    antennaL: ant.antennaL, antennaR: ant.antennaR,
  }, 'vesper');
}

function _buildBramble(rand) {
  const group = new THREE.Group();

  const legs = _addLegs(group, {
    hipX: 0.4, hipY: 0.26, zs: [-0.38, -0.08, 0.22],
    style: 'stubby', legLen: 0.34, radius: 0.06, mat: MAT.brambleHead,
  });

  _mesh(group, GEO.sphere, MAT.brambleBelly, [0, 0.21, -0.04], [0.47, 0.17, 0.42]);
  const body = _mesh(group, GEO.sphere, MAT.brambleShell,
    [0, 0.4, -0.08], [0.55, 0.4, 0.48]);

  // Thorn cones along the spine, seated on the dome surface.
  const thornXZ = [
    [0, -0.38], [-0.18, -0.2], [0.18, -0.08], [-0.12, 0.1], [0.13, 0.22],
  ];
  for (const [tx, tz] of thornXZ) {
    const q = (tx / 0.55) ** 2 + ((tz + 0.08) / 0.48) ** 2;
    const sy = 0.4 + 0.4 * Math.sqrt(Math.max(0, 1 - q));
    _mesh(group, GEO.cone, MAT.thorn,
      [tx + _j(rand, 0.015), sy + 0.05, tz],
      [0.08, 0.24 + rand() * 0.04, 0.08],
      [-0.45, 0, (tx >= 0 ? -1 : 1) * 0.25]);
  }

  // ---- Head + forward horn ----
  const head = new THREE.Group();
  head.position.set(0, 0.36, 0.4);
  group.add(head);
  _mesh(head, GEO.sphere, MAT.brambleHead, [0, 0, 0], [0.25, 0.21, 0.21]);
  _addEyes(head, 0.1, 0.04, 0.17, 0.05);
  const ant = _addAntennae(head, {
    x: 0.09, y: 0.16, z: 0.06,
    length: 0.18 + rand() * 0.02, radius: 0.012, tiltX: 0.5, tiltZ: 0.45,
  });
  _mesh(head, GEO.sphere, MAT.horn, [0, 0.04, 0.18], [0.09, 0.09, 0.09]);
  const horn = _mesh(group, GEO.cone, MAT.horn,
    [0, 0.4, 0.66], [0.15, 0.36, 0.15], [Math.PI / 2, 0, 0]);

  return _finish(group, {
    body, head, legs, horn,
    antennaL: ant.antennaL, antennaR: ant.antennaR,
  }, 'bramble');
}

/**
 * Build one actor. Origin at ground/feet centre, facing +Z.
 * @param {'moss'|'luma'|'vesper'|'scout'|'bramble'} kind
 * @param {Function|object} [rand] seeded random source for small variations
 * @returns {THREE.Group}
 */
export function buildActor(kind, rand) {
  const r = _resolveRand(rand);
  switch (kind) {
    case 'moss':
      return _buildMoss(r);
    case 'luma':
      return _buildLuma(r);
    case 'vesper':
      return _buildVesper(r);
    case 'scout': {
      const g = _buildVesper(r); // same builder path, simplified by scale
      g.scale.setScalar(0.55);
      g.userData.kind = 'scout';
      return g;
    }
    case 'bramble':
      return _buildBramble(r);
    default:
      throw new Error(`buildActor: unknown kind "${kind}"`);
  }
}
