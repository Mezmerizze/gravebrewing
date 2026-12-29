/**
 * The merch rail as a real 3D scene (three.js).
 *
 * Garments are thin two-sided cloth shells textured from a 2D canvas, hung on hangers from a
 * metal rail. Each piece is a little physics object: it slides along the rail, turns on its
 * hook, swings and rocks like a pendulum, and its cloth trails behind the motion.
 *
 * World units are CSS pixels at z = 0, so the scene lines up with the CSS rail it replaces.
 * Loaded lazily by Merch.astro; if WebGL is unavailable the CSS rail simply stays.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  body,
  neck,
  neckHole,
  HOOD_FRONT,
  HOOD_OPENING,
  POCKET,
  CUFFS,
  HEM,
  FOLDS,
  type PieceData,
} from './merch-garments';

export interface RailOptions {
  section: HTMLElement;
  rack: HTMLElement;
  canvas: HTMLCanvasElement;
  pieces: PieceData[];
  assets: { photo: string; logoFull: string; logoSkull: string };
  reduceMotion: boolean;
  /** Ask the page to select a piece (-1 clears). The page calls back into `setActive`. */
  onSelect: (index: number) => void;
}
export interface Rail {
  setActive: (index: number) => void;
}

const VB_W = 240;
const VB_H = 300;
const TEX_SCALE = 3;
const BLEED = 48; // canvas extends this far above and below the rack so swings are not clipped
const STEM = 42;
const BONE = '#e6ddc8';
const DEG = Math.PI / 180;

/* ------------------------------------------------------------------ */
/* Textures: garments are painted on a 2D canvas, front and back       */
/* ------------------------------------------------------------------ */

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

const sheet = (w = VB_W, h = VB_H) => {
  const c = document.createElement('canvas');
  c.width = w * TEX_SCALE;
  c.height = h * TEX_SCALE;
  const g = c.getContext('2d')!;
  g.scale(TEX_SCALE, TEX_SCALE);
  return [c, g] as const;
};

/** An image recoloured to a flat ink, like a one-colour screen print. */
const tinted = (img: HTMLImageElement, ink: string, w: number, h: number) => {
  const [c, g] = sheet(w, h);
  g.drawImage(img, 0, 0, w, h);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = ink;
  g.fillRect(0, 0, w, h);
  return c;
};

const spaced = (g: CanvasRenderingContext2D, em: number, px: number) => {
  if ('letterSpacing' in g) (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${em * px}px`;
};

function paintCloth(g: CanvasRenderingContext2D, fabric: string, outline: string) {
  const path = new Path2D(outline);
  g.fillStyle = fabric;
  g.fill(path);
  // Baked soft shading. Kept light: the real lights do most of the work.
  const side = g.createLinearGradient(0, 0, VB_W, 0);
  side.addColorStop(0, 'rgb(0 0 0 / 0.26)');
  side.addColorStop(0.22, 'rgb(0 0 0 / 0.04)');
  side.addColorStop(0.55, 'rgb(255 255 255 / 0.04)');
  side.addColorStop(0.8, 'rgb(0 0 0 / 0.07)');
  side.addColorStop(1, 'rgb(0 0 0 / 0.28)');
  g.fillStyle = side;
  g.fill(path);
  const drop = g.createLinearGradient(0, 0, 0, VB_H);
  drop.addColorStop(0, 'rgb(0 0 0 / 0.08)');
  drop.addColorStop(0.3, 'rgb(0 0 0 / 0)');
  drop.addColorStop(1, 'rgb(0 0 0 / 0.16)');
  g.fillStyle = drop;
  g.fill(path);
}

function paintRib(g: CanvasRenderingContext2D, d: string) {
  g.save();
  g.clip(new Path2D(d));
  g.fillStyle = 'rgb(0 0 0 / 0.12)';
  g.fillRect(0, 0, VB_W, VB_H);
  g.fillStyle = 'rgb(0 0 0 / 0.22)';
  for (let x = 0; x < VB_W; x += 4) g.fillRect(x, 0, 1.4, VB_H);
  g.restore();
}

function paintTrims(g: CanvasRenderingContext2D, p: PieceData) {
  g.lineCap = 'round';
  g.strokeStyle = 'rgb(0 0 0 / 0.2)';
  g.lineWidth = 1.2;
  g.setLineDash([3, 3]);
  const armpit = p.cut === 'tee' ? 88 : 100;
  g.stroke(new Path2D(`M48 ${armpit} L54 34 M192 ${armpit} L186 34`));
  g.setLineDash([]);
  if (p.cut !== 'tee') {
    paintRib(g, CUFFS);
    paintRib(g, HEM);
  }
  g.strokeStyle = 'rgb(0 0 0 / 0.1)';
  g.lineWidth = 6;
  g.stroke(new Path2D(FOLDS));
}

interface Art {
  photo: HTMLImageElement;
  logoFull: HTMLImageElement;
  logoSkull: HTMLImageElement;
}

function paintPrint(g: CanvasRenderingContext2D, p: PieceData, art: Art) {
  const print = p.print;
  const cx = VB_W / 2;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  if (print.kind === 'photo') {
    const w = 110.4;
    const h = (w * 510) / 420;
    const [c, pg] = sheet(w, h);
    pg.drawImage(art.photo, 0, 0, w, h);
    // Feather the photo's edges so its dark fabric melts into the drawn tee
    pg.globalCompositeOperation = 'destination-in';
    pg.save();
    pg.translate(w / 2, h / 2);
    pg.scale(w * 0.62, h * 0.58);
    const fade = pg.createRadialGradient(0, 0, 0.78, 0, 0, 1);
    fade.addColorStop(0, '#000');
    fade.addColorStop(1, 'transparent');
    pg.fillStyle = fade;
    pg.fillRect(-1, -1, 2, 2);
    pg.restore();
    g.globalCompositeOperation = 'lighten';
    g.drawImage(c, 64.8, 48, w, h);
    g.globalCompositeOperation = 'source-over';
    return;
  }
  g.fillStyle = print.ink;
  if (print.kind === 'logo') {
    const w = 100.8;
    const h = (w * 948) / 800;
    g.drawImage(tinted(art.logoFull, print.ink, w, h), cx - w / 2, VB_H * (p.cut === 'hoodie' ? 0.26 : 0.22), w, h);
  } else if (print.kind === 'skull') {
    const w = 74.6;
    const h = (w * 541) / 400;
    const top = VB_H * 0.22;
    g.drawImage(tinted(art.logoSkull, print.ink, w, h), cx - w / 2, top, w, h);
    g.font = "21.6px 'Metal Mania', fantasy";
    g.fillText(print.line, cx, top + h + 5);
  } else if (print.kind === 'words') {
    let y = VB_H * 0.24;
    print.lines.forEach((line, i) => {
      const small = i === 1 && print.lines.length > 2;
      const px = small ? 14.4 : 26.4;
      g.font = `${px}px 'Metal Mania', fantasy`;
      g.fillText(line.toUpperCase(), cx, y);
      y += px * 0.98;
    });
    if (print.small) {
      g.font = "700 8.2px 'Chakra Petch', sans-serif";
      spaced(g, 0.14, 8.2);
      g.fillText(print.small.toUpperCase(), cx, y + 7);
      spaced(g, 0, 1);
    }
  } else {
    const zig = (y: number) => {
      g.beginPath();
      for (let i = 0; i <= 10; i++) g.lineTo(48 + i * 14.4, y + (i % 2 ? 2 : 11));
      g.strokeStyle = print.ink;
      g.lineWidth = 2.2;
      g.lineJoin = 'miter';
      g.stroke();
    };
    const top = VB_H * 0.3;
    zig(top);
    g.font = "20.2px 'Metal Mania', fantasy";
    g.fillText(print.line, cx, top + 20);
    zig(top + 46);
  }
}

function paintFront(p: PieceData, art: Art) {
  const [c, g] = sheet();
  paintCloth(g, p.fabric, body(p.cut));
  if (p.cut === 'hoodie') {
    paintCloth(g, p.fabric, HOOD_FRONT);
    g.fillStyle = 'rgb(0 0 0 / 0.55)';
    g.fill(new Path2D(HOOD_OPENING));
    g.strokeStyle = BONE;
    g.lineWidth = 2.4;
    g.lineCap = 'round';
    g.stroke(new Path2D('M110 52 L107 122 M130 52 L133 122'));
    g.fillStyle = 'rgb(0 0 0 / 0.12)';
    g.fill(new Path2D(POCKET));
    g.strokeStyle = 'rgb(0 0 0 / 0.2)';
    g.lineWidth = 1.2;
    g.setLineDash([3, 3]);
    g.stroke(new Path2D(POCKET));
    g.setLineDash([]);
  } else {
    g.fillStyle = 'rgb(0 0 0 / 0.45)';
    g.fill(new Path2D(neckHole(p.cut)));
    const n = neck(p.cut);
    g.strokeStyle = 'rgb(0 0 0 / 0.28)';
    g.lineWidth = 5;
    g.stroke(new Path2D(`M${n.l} 14 Q120 ${n.dip} ${n.r} 14`));
  }
  paintTrims(g, p);
  paintPrint(g, p, art);
  return c;
}

function paintBack(p: PieceData, art: Art) {
  const [c, g] = sheet();
  paintCloth(g, p.fabric, body(p.cut, 21));
  paintTrims(g, p);
  const n = neck(p.cut);
  g.strokeStyle = 'rgb(0 0 0 / 0.28)';
  g.lineWidth = 5;
  g.stroke(new Path2D(`M${n.l} 14 Q120 21 ${n.r} 14`));
  let y = 46;
  if (p.cut === 'hoodie') {
    // The hood hangs down the back
    const hood = 'M82 16 Q120 6 158 16 Q174 72 120 114 Q66 72 82 16 Z';
    paintCloth(g, p.fabric, hood);
    g.strokeStyle = 'rgb(0 0 0 / 0.3)';
    g.lineWidth = 1.4;
    g.stroke(new Path2D(hood));
    g.stroke(new Path2D('M120 8 L120 113'));
    y = 128;
  }
  // Small neck print on the back of every piece
  const ink = 'ink' in p.print ? p.print.ink : BONE;
  const w = 30;
  const h = (w * 541) / 400;
  g.drawImage(tinted(art.logoSkull, ink, w, h), VB_W / 2 - w / 2, y, w, h);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'top';
  g.font = "700 7px 'Chakra Petch', sans-serif";
  spaced(g, 0.16, 7);
  g.fillText('GRAVE BREWING CO.', VB_W / 2 + 0.5, y + h + 5);
  return c;
}

function paintTag(price: number) {
  const w = 46;
  const h = 22;
  const [c, g] = sheet(w, h);
  g.fillStyle = BONE;
  g.beginPath();
  g.roundRect(0, 0, w, h, [2, 6, 6, 2]);
  g.fill();
  g.fillStyle = '#0b0813';
  g.beginPath();
  g.arc(7, h / 2, 2.4, 0, Math.PI * 2);
  g.fill();
  g.font = "700 12.5px 'JetBrains Mono', monospace";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(`$${price}`, w / 2 + 5, h / 2 + 1);
  return c;
}

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgb(255 255 255 / 1)');
  grad.addColorStop(0.35, 'rgb(255 255 255 / 0.35)');
  grad.addColorStop(1, 'rgb(255 255 255 / 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return c;
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

/** A cloth panel: gently bellied so front and back form a shell, with drape folds toward the hem. */
function clothGeometry() {
  const geo = new THREE.PlaneGeometry(VB_W, VB_H, 30, 36);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) / (VB_W / 2);
    const v = pos.getY(i) / VB_H + 0.5;
    const belly = 1 - u * u;
    const thick = VB_W * 0.03 * belly * (0.45 + 0.55 * v);
    const folds = Math.cos(u * Math.PI * 3.5) * VB_W * 0.01 * belly * (1 - v) * (1 - v);
    pos.setZ(i, thick + folds);
  }
  geo.computeVertexNormals();
  return geo;
}

interface BendShader {
  uniforms: { uBend: { value: THREE.Vector2 } };
}

function clothMaterial(texture: THREE.Texture) {
  // Lambert: cloth is matte, and a specular sheen would turn the black pieces grey
  const mat = new THREE.MeshLambertMaterial({
    map: texture,
    alphaTest: 0.5,
    alphaToCoverage: true,
  });
  const bend = { value: new THREE.Vector2() };
  mat.userData.bend = bend;
  // The hem trails behind the hanger's motion: bend grows with the square of the distance from the top
  mat.onBeforeCompile = (shader) => {
    (shader as unknown as BendShader).uniforms.uBend = bend;
    shader.vertexShader =
      'uniform vec2 uBend;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         float hang = 1.0 - uv.y;
         hang *= hang;
         transformed.x += uBend.x * hang;
         transformed.z += uBend.y * hang;`,
      );
  };
  return mat;
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

interface PieceState {
  pivot: THREE.Group;
  turn: THREE.Group;
  tag: THREE.Group;
  bends: { value: THREE.Vector2 }[];
  hit: THREE.Mesh[];
  base: number;
  x: number;
  vx: number;
  rot: number;
  vrot: number;
  swing: number;
  vswing: number;
  rock: number;
  vrock: number;
  coasting: boolean;
}

export async function createRail(opts: RailOptions): Promise<Rail> {
  const { section, rack, canvas, pieces, reduceMotion } = opts;

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const [photo, logoFull, logoSkull] = await Promise.all([
    loadImage(opts.assets.photo),
    loadImage(opts.assets.logoFull),
    loadImage(opts.assets.logoSkull),
    document.fonts.load("24px 'Metal Mania'"),
    document.fonts.load("700 12px 'Chakra Petch'"),
    document.fonts.load("700 12px 'JetBrains Mono'"),
  ]);
  const art: Art = { photo, logoFull, logoSkull };

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(20, 1, 50, 6000);

  /* ----- Lights ----- */
  scene.add(new THREE.HemisphereLight(0xe4def2, 0x1a1326, 0.9));
  const key = new THREE.DirectionalLight(0xfff6ee, 2.0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 1024);
  key.shadow.radius = 7;
  key.shadow.bias = -0.0008;
  scene.add(key, key.target);
  // Coloured rim lights sit behind and to the left, so they catch edges and the backs of
  // pieces as they spin without tinting the prints
  const rimAcid = new THREE.DirectionalLight(0x39ff14, 0.9);
  rimAcid.position.set(-700, 200, -350);
  const rimPink = new THREE.DirectionalLight(0xff007f, 0.7);
  rimPink.position.set(-300, 700, -500);
  scene.add(rimAcid, rimPink);
  // A follow spot that slides along to whichever piece is turned
  const follow = new THREE.SpotLight(0xffe3f4, 0, 0, 0.17, 1, 0);
  scene.add(follow, follow.target);

  /* ----- Rail ----- */
  const steel = new THREE.MeshStandardMaterial({ color: 0xcfc8da, metalness: 1, roughness: 0.3, envMapIntensity: 2.2 });
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 1, 24), steel);
  bar.rotation.z = Math.PI / 2;
  bar.castShadow = true;
  const capGeo = new THREE.BoxGeometry(14, 28, 22);
  const capMat = new THREE.MeshStandardMaterial({ color: 0x5d5568, metalness: 0.9, roughness: 0.5, envMapIntensity: 1 });
  const capL = new THREE.Mesh(capGeo, capMat);
  const capR = new THREE.Mesh(capGeo, capMat);
  const railGroup = new THREE.Group();
  railGroup.add(bar, capL, capR);
  scene.add(railGroup);

  // Invisible wall behind the rail that only shows the garments' shadows over the photo
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.42 }));
  wall.position.z = -70;
  wall.receiveShadow = true;
  scene.add(wall);

  /* ----- Pieces ----- */
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const toTexture = (c: HTMLCanvasElement) => {
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = maxAniso;
    return t;
  };
  const cloth = clothGeometry();
  const hangerMat = new THREE.MeshStandardMaterial({ color: 0x2b2533, metalness: 0.4, roughness: 0.45, envMapIntensity: 1.2 });
  const ringGeo = new THREE.TorusGeometry(10, 1.6, 10, 28);
  const stemGeo = new THREE.CylinderGeometry(1.5, 1.5, STEM - 10, 8);
  const shoulderGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-64, -STEM - 30, 0),
      new THREE.Vector3(-32, -STEM - 18, 0),
      new THREE.Vector3(0, -STEM - 5, 0),
      new THREE.Vector3(32, -STEM - 18, 0),
      new THREE.Vector3(64, -STEM - 30, 0),
    ]),
    24,
    2.6,
    8,
  );
  const tagGeo = new THREE.PlaneGeometry(46, 22);

  const state: PieceState[] = pieces.map((p, i) => {
    const pivot = new THREE.Group();
    const turn = new THREE.Group();
    pivot.add(turn);

    const ring = new THREE.Mesh(ringGeo, steel);
    ring.rotation.y = Math.PI / 2;
    ring.position.y = -2.4;
    pivot.add(ring);
    const stem = new THREE.Mesh(stemGeo, steel);
    stem.position.y = -10 - (STEM - 10) / 2;
    turn.add(stem, new THREE.Mesh(shoulderGeo, hangerMat));

    const bends: { value: THREE.Vector2 }[] = [];
    const hit: THREE.Mesh[] = [];
    [paintFront(p, art), paintBack(p, art)].forEach((painted, side) => {
      const tex = toTexture(painted);
      const mat = clothMaterial(tex);
      const mesh = new THREE.Mesh(cloth, mat);
      mesh.position.y = -STEM + 3 - VB_H / 2;
      mesh.rotation.y = side * Math.PI;
      mesh.castShadow = true;
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({
        depthPacking: THREE.RGBADepthPacking,
        map: tex,
        alphaTest: 0.5,
      });
      mesh.userData.piece = i;
      bends.push(mat.userData.bend);
      hit.push(mesh);
      turn.add(mesh);
    });

    // Toe tag with the price, tied to the hook so it stays readable while the garment turns
    const tag = new THREE.Group();
    tag.position.set(3, -13, 5);
    const tagMesh = new THREE.Mesh(
      tagGeo,
      new THREE.MeshStandardMaterial({ map: toTexture(paintTag(p.price)), roughness: 0.8, side: THREE.DoubleSide, envMapIntensity: 0.3 }),
    );
    tagMesh.position.set(27, -6, 0);
    tag.add(tagMesh);
    tag.rotation.z = -0.22;
    pivot.add(tag);

    scene.add(pivot);
    return { pivot, turn, tag, bends, hit, base: 0, x: 0, vx: 0, rot: 1.27, vrot: 0, swing: 0, vswing: 0, rock: 0, vrock: 0, coasting: false };
  });
  const hitMeshes = state.flatMap((s) => s.hit);

  /* ----- Dust motes drifting through the light ----- */
  const MOTES = reduceMotion ? 0 : 110;
  const motePos = new Float32Array(MOTES * 3);
  const moteCol = new Float32Array(MOTES * 3);
  const moteSeed = new Float32Array(MOTES);
  const palette = [new THREE.Color(0x39ff14), new THREE.Color(0xff007f), new THREE.Color(0x9d00ff), new THREE.Color(0xfff1d8)];
  for (let i = 0; i < MOTES; i++) {
    moteSeed[i] = Math.random() * 100;
    palette[i % palette.length].toArray(moteCol, i * 3);
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  moteGeo.setAttribute('color', new THREE.BufferAttribute(moteCol, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      size: 9,
      map: new THREE.CanvasTexture(softDot()),
      vertexColors: true,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  motes.frustumCulled = false;
  if (MOTES) scene.add(motes);

  /* ----- Layout: mirror the CSS rail's measurements ----- */
  const L = { w: 1, h: 1, gw: 240, step: 120, shift: 70, railY: 0, camD: 1000, rest: 73 * DEG, scale: 1 };
  const cssPx = (name: string) => {
    const raw = getComputedStyle(section).getPropertyValue(name).trim();
    const n = parseFloat(raw);
    return raw.endsWith('rem') ? n * parseFloat(getComputedStyle(document.documentElement).fontSize) : n;
  };
  const scatterMotes = () => {
    for (let i = 0; i < MOTES; i++) {
      motePos[i * 3] = (Math.random() - 0.5) * L.w;
      motePos[i * 3 + 1] = (Math.random() - 0.5) * L.h;
      motePos[i * 3 + 2] = (Math.random() - 0.5) * 420;
    }
  };
  const layout = () => {
    L.w = rack.clientWidth;
    L.h = rack.clientHeight + BLEED * 2;
    L.gw = cssPx('--gw');
    const slot = cssPx('--slot');
    const gap = cssPx('--gap');
    L.step = slot + gap;
    L.shift = (L.gw - slot) / 2 + gap / 2;
    L.rest = Math.abs(parseFloat(getComputedStyle(section).getPropertyValue('--rest')) || 73) * DEG;
    L.scale = L.gw / VB_W;
    L.railY = L.h / 2 - BLEED - 16;
    renderer.setSize(L.w, L.h, false);
    camera.aspect = L.w / L.h;
    L.camD = L.h / 2 / Math.tan((camera.fov / 2) * DEG);
    camera.updateProjectionMatrix();

    const railLen = Math.min(L.w - 32, 1280);
    bar.scale.y = railLen;
    capL.position.x = -railLen / 2;
    capR.position.x = railLen / 2;
    railGroup.position.y = L.railY;
    wall.scale.set(L.w * 1.4, L.h * 1.4, 1);

    key.position.set(L.w * 0.08, L.h * 0.55, 900);
    key.target.position.set(0, -L.h * 0.05, 0);
    const cam = key.shadow.camera;
    cam.left = -L.w * 0.6;
    cam.right = L.w * 0.6;
    cam.top = L.h * 0.7;
    cam.bottom = -L.h * 0.7;
    cam.near = 300;
    cam.far = 1600;
    cam.updateProjectionMatrix();

    state.forEach((s, i) => {
      s.base = (i - (state.length - 1) / 2) * L.step;
      s.pivot.scale.setScalar(L.scale);
      s.pivot.position.y = L.railY;
    });
    scatterMotes();
  };

  /* ----- State and physics ----- */
  let active = -1;
  let drag: { i: number; id: number; startX: number; startRot: number; lastX: number; lastT: number; moved: boolean } | null = null;
  const look = { x: 0, y: 0, tx: 0, ty: 0, scroll: 0 };
  let followPower = 0;
  let followX = 0;

  /** Where each piece wants to hang. The turned piece stays fully on screen and the others
   *  slide clear of it, squeezing closer together if the rail runs out of room (phones). */
  const targets: number[] = state.map(() => 0);
  const computeTargets = () => {
    const n = state.length;
    if (active < 0) {
      for (let i = 0; i < n; i++) targets[i] = state[i].base;
      return;
    }
    const room = Math.max(0, L.w / 2 - L.gw / 2 - 10);
    const ax = THREE.MathUtils.clamp(state[active].base, -room, room);
    targets[active] = ax;
    const edge = L.w / 2 - 24;
    for (const dir of [-1, 1]) {
      const count = dir < 0 ? active : n - 1 - active;
      if (!count) continue;
      const spacing = count > 1 ? THREE.MathUtils.clamp((edge - (L.step + L.shift) - dir * ax) / (count - 1), 12, L.step) : L.step;
      const first = Math.min(L.step + L.shift, Math.max(L.gw * 0.42, edge - dir * ax - spacing * (count - 1)));
      for (let k = 0; k < count; k++) targets[active + dir * (k + 1)] = ax + dir * (first + spacing * k);
    }
  };
  const targetX = (i: number) => targets[i];
  const kick = (i: number, swing: number, rock = 0) => {
    if (reduceMotion) return;
    const s = state[i];
    s.vswing = THREE.MathUtils.clamp(s.vswing + swing, -1.1, 1.1);
    s.vrock = THREE.MathUtils.clamp(s.vrock + rock, -0.9, 0.9);
  };

  const step = (dt: number, t: number) => {
    computeTargets();
    state.forEach((s, i) => {
      // Slide along the rail
      const ax = 70 * (targetX(i) - s.x) - 14 * s.vx;
      s.vx += ax * dt;
      s.x += s.vx * dt;

      // Turn on the hook. `phi` is the angle the camera sees this piece from, so every
      // piece shows the same amount of its front no matter where it hangs.
      const phi = Math.atan2(s.x, L.camD);
      if (drag?.i === i && drag.moved) {
        /* rotation is driven by the pointer */
      } else if (s.coasting) {
        s.rot += s.vrot * dt;
        s.vrot *= Math.exp(-2.4 * dt);
        if (Math.abs(s.vrot) < 1.4) s.coasting = false;
      } else {
        let target: number;
        if (i === active) {
          const face = -phi * 0.5;
          target = face + Math.PI * Math.round((s.rot - face) / Math.PI); // front or back, whichever is nearer
        } else {
          const rest = L.rest + i * 0.7 * DEG - phi;
          target = rest + Math.PI * 2 * Math.round((s.rot - rest) / (Math.PI * 2));
        }
        s.vrot += (55 * (target - s.rot) - 8.5 * s.vrot) * dt;
        s.rot += s.vrot * dt;
      }

      // Pendulum: swing along the rail (driven by sliding) and rock around it
      const breeze = reduceMotion ? 0 : Math.sin(t * 0.7 + i * 1.3) * 0.05 + Math.sin(t * 1.9 + i * 2.1) * 0.015;
      s.vswing += (-30 * s.swing - 1.5 * s.vswing - (ax / 220) * 0.4 + breeze) * dt;
      s.swing += s.vswing * dt;
      s.vrock += (-26 * s.rock - 1.3 * s.vrock + breeze * 0.6) * dt;
      s.rock += s.vrock * dt;

      if (reduceMotion) {
        s.swing = s.rock = s.vswing = s.vrock = 0;
      }

      s.pivot.position.x = s.x;
      s.pivot.rotation.set(s.rock, 0, s.swing);
      s.turn.rotation.y = s.rot;
      s.tag.rotation.z = -0.22 - s.swing * 1.4 - s.vswing * 0.1;

      // Cloth lag, expressed in the garment's own axes
      const wx = THREE.MathUtils.clamp(-s.vswing * 26 - s.vx * 0.02, -16, 16);
      const wz = THREE.MathUtils.clamp(-s.vrock * 26, -14, 14);
      const cos = Math.cos(s.rot);
      const sin = Math.sin(s.rot);
      const lx = wx * cos - wz * sin;
      const lz = wx * sin + wz * cos;
      s.bends[0].value.set(lx, lz);
      s.bends[1].value.set(-lx, -lz);
    });

    // Follow spot
    const lit = active >= 0;
    followPower += ((lit ? 1.5 : 0) - followPower) * Math.min(1, dt * 5);
    if (lit) followX += (state[active].x - followX) * Math.min(1, dt * 6);
    follow.intensity = followPower;
    follow.position.set(followX * 0.8, L.railY + 220, 760);
    follow.target.position.set(followX, L.railY - 190 * L.scale, 0);

    // Camera drifts with the pointer and with the page scroll
    look.x += (look.tx - look.x) * Math.min(1, dt * 3.5);
    look.y += (look.ty - look.y) * Math.min(1, dt * 3.5);
    camera.position.set(look.x * 70, look.y * 28 + look.scroll * 46, L.camD);
    camera.lookAt(0, look.scroll * 10, 0);

    for (let i = 0; i < MOTES; i++) {
      const seed = moteSeed[i];
      motePos[i * 3] += Math.sin(t * 0.4 + seed) * 6 * dt;
      motePos[i * 3 + 1] += (5 + (seed % 9)) * dt;
      if (motePos[i * 3 + 1] > L.h / 2) motePos[i * 3 + 1] = -L.h / 2;
    }
    if (MOTES) moteGeo.attributes.position.needsUpdate = true;
  };

  /* ----- Pointer ----- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pick = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    return hits.length ? (hits[0].object.userData.piece as number) : -1;
  };

  let hovered = -1;
  let dwell = 0;
  let lastX: number | null = null;
  let lastT = 0;
  const setHover = (i: number) => {
    if (i === hovered) return;
    hovered = i;
    clearTimeout(dwell);
    canvas.style.cursor = i < 0 ? '' : i === active ? 'grab' : 'pointer';
    // A short dwell so brushing past only rocks the hangers instead of spinning each one
    if (i >= 0 && i !== active) dwell = window.setTimeout(() => hovered === i && !drag && opts.onSelect(i), 120);
  };

  canvas.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (drag && e.pointerId === drag.id) {
      const s = state[drag.i];
      if (!drag.moved && Math.abs(e.clientX - drag.startX) > 6) {
        drag.moved = true;
        s.coasting = false;
        canvas.style.cursor = 'grabbing';
        if (active !== drag.i) opts.onSelect(drag.i);
      }
      if (drag.moved) {
        const next = drag.startRot + (e.clientX - drag.startX) * 0.011;
        const dt = Math.max(8, now - drag.lastT) / 1000;
        s.vrot = THREE.MathUtils.clamp((next - s.rot) / dt, -14, 14);
        s.rot = next;
        drag.lastT = now;
      }
      return;
    }
    if (e.pointerType !== 'mouse') return;
    const r = canvas.getBoundingClientRect();
    const px = e.clientX - r.left - r.width / 2;
    if (lastX !== null) {
      const speed = (px - lastX) / Math.max(8, now - lastT);
      state.forEach((s, i) => {
        if ((lastX! - s.x) * (px - s.x) < 0) kick(i, speed * 0.45, 0.35);
      });
    }
    lastX = px;
    lastT = now;
    setHover(pick(e));
  });
  canvas.addEventListener('pointerleave', () => {
    lastX = null;
    if (!drag) setHover(-1);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const i = pick(e);
    if (i < 0) return;
    drag = { i, id: e.pointerId, startX: e.clientX, startRot: state[i].rot, lastX: e.clientX, lastT: performance.now(), moved: false };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      /* synthetic pointers cannot be captured */
    }
  });
  const release = (e: PointerEvent, cancelled: boolean) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { i, moved } = drag;
    drag = null;
    canvas.style.cursor = hovered >= 0 ? 'grab' : '';
    if (moved) state[i].coasting = Math.abs(state[i].vrot) > 1.4;
    else if (!cancelled) {
      clearTimeout(dwell);
      opts.onSelect(active === i ? -1 : i);
    }
  };
  canvas.addEventListener('pointerup', (e) => release(e, false));
  canvas.addEventListener('pointercancel', (e) => release(e, true));

  if (!reduceMotion) {
    section.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = section.getBoundingClientRect();
      look.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
      look.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
    });
    section.addEventListener('pointerleave', () => (look.tx = look.ty = 0));
  }

  /* ----- Loop: only while the section is on screen ----- */
  let visible = false;
  let raf = 0;
  let prev = 0;
  let greeted = false;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - prev) / 1000 || 0.016);
    prev = now;
    if (!reduceMotion) {
      const r = section.getBoundingClientRect();
      const vh = window.innerHeight;
      look.scroll = THREE.MathUtils.clamp((vh / 2 - (r.top + r.height / 2)) / ((vh + r.height) / 2), -1, 1);
    }
    step(dt, now / 1000);
    renderer.render(scene, camera);
  };
  const run = () => {
    const should = visible && !document.hidden;
    if (should && !raf) {
      prev = performance.now();
      raf = requestAnimationFrame(frame);
      if (!greeted) {
        greeted = true;
        // A ripple runs down the rail the first time it comes into view
        state.forEach((_, i) => setTimeout(() => kick(i, 0.75, 0.3), 250 + i * 80));
      }
    } else if (!should && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  }).observe(canvas);
  document.addEventListener('visibilitychange', run);
  new ResizeObserver(() => {
    layout();
    if (!raf) renderer.render(scene, camera);
  }).observe(rack);

  layout();
  state.forEach((s, i) => {
    s.x = s.base;
    s.rot = L.rest + i * 0.7 * DEG - Math.atan2(s.x, L.camD);
  });
  step(0.016, 0);
  renderer.render(scene, camera);

  return {
    setActive(index) {
      if (index === active) return;
      const before = active;
      active = index;
      if (before >= 0) state[before].coasting = false;
      if (index >= 0) {
        if (before < 0) followX = state[index].x;
        kick(index, 0, -0.45);
      }
      canvas.style.cursor = hovered < 0 ? '' : hovered === active ? 'grab' : 'pointer';
    },
  };
}
