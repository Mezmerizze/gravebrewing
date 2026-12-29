/**
 * Low-poly ingredients for the cauldron quiz, one per answer. Each fits in a
 * sphere of roughly 0.3 units, is centred on the origin and faces +Z.
 */
import * as THREE from 'three';

export type Ingredient =
  | 'hop'
  | 'coffee'
  | 'lemon'
  | 'pineapple'
  | 'chocolate'
  | 'raspberry'
  | 'ghost'
  | 'wisp'
  | 'skull'
  | 'chilli'
  | 'candle'
  | 'moon';

/** Flat-shaded and slightly self-lit, so it reads against the dark scene. */
const mat = (hex: number, glow = 0.3, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: glow, roughness: 0.55, metalness: 0, flatShading: true, ...extra });
const DARK = 0x0b0813;

function mesh(geo: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  return m;
}

const lathe = (pts: [number, number][], segments = 10) =>
  new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), segments);

const TEARDROP: [number, number][] = [[0, -0.22], [0.12, -0.17], [0.18, -0.05], [0.15, 0.08], [0.07, 0.22], [0, 0.34]];

function eyes(g: THREE.Group, x: number, y: number, z: number, r: number) {
  const m = new THREE.MeshBasicMaterial({ color: DARK });
  const geo = new THREE.SphereGeometry(r, 8, 6);
  g.add(mesh(geo, m, -x, y, z), mesh(geo, m, x, y, z));
}

function hop() {
  const g = new THREE.Group();
  const green = mat(0x6fd62a, 0.3);
  const light = mat(0xa6f04a, 0.3);
  const scale = new THREE.SphereGeometry(0.085, 6, 5);
  // Overlapping bracts, row by row, narrowing to the tip.
  const rows = [0.1, 0.15, 0.16, 0.13, 0.08, 0.02];
  rows.forEach((radius, row) => {
    const n = row === rows.length - 1 ? 1 : 6;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + row * 0.52;
      const s = mesh(scale, (row + i) % 2 ? green : light, Math.cos(a) * radius, 0.2 - row * 0.085, Math.sin(a) * radius);
      s.scale.set(1, 1.25, 0.55);
      s.rotation.y = -a + Math.PI / 2;
      s.rotation.x = 0.35;
      g.add(s);
    }
  });
  g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 5), mat(0x3f8a1a), 0, 0.3, 0));
  return g;
}

function coffee() {
  const g = new THREE.Group();
  const brown = mat(0x9a5a2c, 0.35);
  const half = new THREE.SphereGeometry(0.2, 10, 8);
  for (const side of [-1, 1]) {
    const h = mesh(half, brown, side * 0.075, 0, 0);
    h.scale.set(0.62, 1.35, 0.7);
    g.add(h);
  }
  // The crease down the middle.
  const crease = mesh(new THREE.BoxGeometry(0.03, 0.4, 0.2), new THREE.MeshBasicMaterial({ color: 0x2a1408 }), 0, 0, 0.02);
  g.add(crease);
  g.rotation.z = 0.35;
  return g;
}

function lemon() {
  const g = new THREE.Group();
  const yellow = mat(0xffe23a, 0.35);
  const body = mesh(new THREE.SphereGeometry(0.2, 10, 8), yellow);
  body.scale.set(1.3, 1, 1);
  const nub = new THREE.ConeGeometry(0.07, 0.1, 8);
  const a = mesh(nub, yellow, 0.27, 0, 0);
  a.rotation.z = -Math.PI / 2;
  const b = mesh(nub, yellow, -0.27, 0, 0);
  b.rotation.z = Math.PI / 2;
  const leaf = mesh(new THREE.SphereGeometry(0.1, 6, 4), mat(0x4fc41e, 0.3), -0.2, 0.17, 0);
  leaf.scale.set(1.2, 0.2, 0.6);
  leaf.rotation.z = -0.6;
  g.add(body, a, b, leaf);
  g.rotation.z = 0.3;
  return g;
}

function pineapple() {
  const g = new THREE.Group();
  const body = mesh(new THREE.IcosahedronGeometry(0.19, 1), mat(0xffb01f, 0.35), 0, -0.08, 0);
  body.scale.set(1, 1.25, 1);
  g.add(body);
  const green = mat(0x3fbf2a, 0.3);
  const leaf = new THREE.ConeGeometry(0.045, 0.24, 4);
  for (let i = 0; i < 7; i++) {
    const outer = i < 6;
    const a = (i / 6) * Math.PI * 2;
    const l = mesh(leaf, green, outer ? Math.cos(a) * 0.05 : 0, outer ? 0.22 : 0.3, outer ? Math.sin(a) * 0.05 : 0);
    if (outer) {
      l.rotation.z = -Math.cos(a) * 0.6;
      l.rotation.x = Math.sin(a) * 0.6;
    }
    g.add(l);
  }
  return g;
}

function chocolate() {
  const g = new THREE.Group();
  const brown = mat(0x7a4424, 0.35);
  g.add(mesh(new THREE.BoxGeometry(0.36, 0.52, 0.05), brown));
  const block = new THREE.BoxGeometry(0.14, 0.13, 0.05);
  const top = mat(0x9a5a32, 0.35);
  for (let c = 0; c < 2; c++)
    for (let r = 0; r < 3; r++) {
      g.add(mesh(block, top, (c - 0.5) * 0.17, (r - 1) * 0.165, 0.04), mesh(block, top, (c - 0.5) * 0.17, (r - 1) * 0.165, -0.04));
    }
  g.rotation.z = 0.3;
  return g;
}

function raspberry() {
  const g = new THREE.Group();
  const red = mat(0xff2d6f, 0.4);
  const bead = new THREE.SphereGeometry(0.062, 7, 6);
  const n = 26;
  for (let i = 0; i < n; i++) {
    // Fibonacci spread over an egg that narrows toward the bottom.
    const v = 1 - (2 * (i + 0.5)) / n;
    const ring = Math.sqrt(1 - v * v);
    const a = i * 2.39996;
    const taper = 0.8 + 0.2 * v;
    g.add(mesh(bead, red, Math.cos(a) * ring * 0.15 * taper, v * 0.19 - 0.03, Math.sin(a) * ring * 0.15 * taper));
  }
  const green = mat(0x4fc41e, 0.3);
  const sepal = new THREE.ConeGeometry(0.04, 0.14, 4);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const s = mesh(sepal, green, Math.cos(a) * 0.06, 0.19, Math.sin(a) * 0.06);
    s.rotation.z = -Math.cos(a) * 1.25;
    s.rotation.x = Math.sin(a) * 1.25;
    g.add(s);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.1, 5), green, 0, 0.25, 0));
  return g;
}

function ghost() {
  const g = new THREE.Group();
  const geo = lathe([[0, 0.3], [0.1, 0.27], [0.17, 0.19], [0.2, 0.06], [0.2, -0.14], [0.23, -0.27]], 18);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < -0.2) p.setY(i, p.getY(i) + Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 6) * 0.045);
  }
  geo.computeVertexNormals();
  g.add(mesh(geo, mat(0xd4e2f0, 0.18, { flatShading: false, side: THREE.DoubleSide })));
  eyes(g, 0.07, 0.1, 0.17, 0.035);
  const mouth = mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: DARK }), 0, 0.0, 0.195);
  mouth.scale.y = 1.4;
  g.add(mouth);
  return g;
}

function wisp() {
  const g = new THREE.Group();
  const outer = mesh(lathe(TEARDROP, 9), mat(0xb46bff, 0.8, { transparent: true, opacity: 0.85 }), 0, -0.05, 0);
  const core = mesh(lathe(TEARDROP, 9), mat(0xf1dcff, 1), 0, -0.07, 0);
  core.scale.setScalar(0.55);
  g.add(outer, core);
  eyes(g, 0.065, -0.07, 0.16, 0.03);
  return g;
}

function skull() {
  const g = new THREE.Group();
  const bone = mat(0xe6ddc8, 0.35);
  const cranium = mesh(new THREE.IcosahedronGeometry(0.2, 1), bone, 0, 0.03, 0);
  cranium.scale.set(1, 0.95, 1.05);
  g.add(cranium, mesh(new THREE.BoxGeometry(0.2, 0.13, 0.19), bone, 0, -0.17, 0.04));
  eyes(g, 0.078, 0.01, 0.165, 0.058);
  const dark = new THREE.MeshBasicMaterial({ color: DARK });
  const nose = mesh(new THREE.ConeGeometry(0.03, 0.06, 3), dark, 0, -0.08, 0.2);
  g.add(nose);
  for (const x of [-0.05, 0, 0.05]) g.add(mesh(new THREE.BoxGeometry(0.012, 0.09, 0.02), dark, x, -0.19, 0.135));
  // A lich wears a crown.
  const gold = mat(0xffc531, 0.45, { metalness: 0.4, roughness: 0.35 });
  g.add(mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 10, 1, true), mat(0xffc531, 0.45, { metalness: 0.4, roughness: 0.35, side: THREE.DoubleSide }), 0, 0.2, 0));
  const spike = new THREE.ConeGeometry(0.035, 0.09, 4);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 2;
    g.add(mesh(spike, gold, Math.cos(a) * 0.15, 0.265, Math.sin(a) * 0.15));
  }
  return g;
}

function chilli() {
  const g = new THREE.Group();
  const geo = lathe([[0, 0.24], [0.085, 0.22], [0.1, 0.12], [0.085, -0.05], [0.05, -0.2], [0, -0.33]], 9);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const d = 0.24 - p.getY(i);
    p.setX(i, p.getX(i) + d * d * 0.75 - 0.1);
  }
  geo.computeVertexNormals();
  const green = mat(0x3fbf2a, 0.3);
  const stem = mesh(new THREE.CylinderGeometry(0.018, 0.026, 0.13, 5), green, -0.12, 0.31, 0);
  stem.rotation.z = 0.35;
  g.add(mesh(geo, mat(0xff2a1f, 0.4)), mesh(new THREE.ConeGeometry(0.075, 0.06, 6), green, -0.1, 0.25, 0), stem);
  g.rotation.z = -0.25;
  return g;
}

function candle() {
  const g = new THREE.Group();
  const wax = mat(0xefe4c8, 0.35);
  g.add(mesh(new THREE.CylinderGeometry(0.095, 0.1, 0.34, 10), wax, 0, -0.12, 0));
  const drip = new THREE.SphereGeometry(0.035, 6, 5);
  [[0.09, 0.02, 0.03], [-0.07, -0.01, 0.07], [0.02, 0.0, -0.095]].forEach(([x, y, z]) => {
    const d = mesh(drip, wax, x, y, z);
    d.scale.y = 1.8;
    g.add(d);
  });
  g.add(mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.06, 4), new THREE.MeshBasicMaterial({ color: DARK }), 0, 0.08, 0));
  const flame = mesh(lathe(TEARDROP, 8), mat(0xffa21f, 1.1), 0, 0.2, 0);
  flame.scale.setScalar(0.42);
  const core = mesh(lathe(TEARDROP, 8), mat(0xfff3b0, 1.2), 0, 0.18, 0);
  core.scale.setScalar(0.22);
  g.add(flame, core);
  return g;
}

function moon() {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.27, 0.899, Math.PI * 2 - 0.899, false);
  s.absarc(0.114, 0, 0.218, Math.PI * 2 - 1.3216, 1.3216, true);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 14 });
  geo.translate(0.05, 0, -0.035);
  g.add(mesh(geo, mat(0xbfd9ee, 0.22)));
  const star = new THREE.OctahedronGeometry(0.04, 0);
  g.add(mesh(star, mat(0xffffff, 1), 0.13, 0.07, 0), mesh(star, mat(0xffffff, 1), 0.2, -0.1, 0));
  g.children[2].scale.setScalar(0.6);
  g.rotation.z = 0.35;
  return g;
}

const BUILDERS: Record<Ingredient, () => THREE.Group> = { hop, coffee, lemon, pineapple, chocolate, raspberry, ghost, wisp, skull, chilli, candle, moon };

export function buildIngredient(kind: Ingredient): THREE.Group {
  const g = BUILDERS[kind]();
  // Wrap so the spin applied by the scene doesn't fight the model's own tilt.
  const holder = new THREE.Group();
  holder.add(g);
  holder.scale.setScalar(1.2);
  // Things with a face look at the visitor and sway instead of spinning away.
  holder.userData.faced = kind === 'ghost' || kind === 'wisp' || kind === 'skull';
  return holder;
}

export function disposeIngredient(obj: THREE.Object3D) {
  const seen = new Set<unknown>();
  obj.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const r of [m.geometry, m.material as THREE.Material]) {
      if (!seen.has(r)) {
        seen.add(r);
        r.dispose();
      }
    }
  });
}
