/**
 * "Choose your poison" as a 3D scene (three.js): a bubbling cauldron you brew your beer in.
 *
 * Each quiz stage hangs three glowing ingredients over the cauldron. Picking one (in the scene,
 * in the arcade cabinet beside it, or with the 1/2/3 keys) throws it in: it splashes, and the
 * potion takes on its colour. After the last stage the matched can rises out of the brew.
 *
 * The cabinet stays the accessible interface; this scene mirrors it. Loaded lazily by
 * PoisonMatch.astro, and if WebGL is unavailable the quiz simply runs without it.
 */
import * as THREE from 'three';
import { buildIngredient, disposeIngredient, type Ingredient } from './poison-ingredients';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export interface CauldronOptions {
  wrap: HTMLElement;
  canvas: HTMLCanvasElement;
  logo: string;
  reduceMotion: boolean;
  /** The visitor picked ingredient `index` in the scene. */
  onPick: (index: number) => void;
  /** The visitor is pointing at ingredient `index` (-1 for none). */
  onHover: (index: number) => void;
}
export interface CanInfo {
  name: string;
  style: string;
  abv: number;
  color: string;
}
export interface StageItem {
  kind: Ingredient;
  /** Glow and splash colour */
  color: string;
}
export interface Cauldron {
  /** Hang a new set of ingredients, one per answer. */
  showStage: (items: StageItem[]) => void;
  /** Throw ingredient `index` into the cauldron. */
  pick: (index: number) => void;
  /** Highlight the ingredient that matches the answer being hovered in the cabinet. */
  highlight: (index: number) => void;
  /** Raise the matched can out of the brew. */
  result: (beer: CanInfo) => void;
  /** Back to an empty, simmering cauldron. */
  reset: () => void;
}

const IDLE = new THREE.Color(0x9d00ff);
const SURFACE_Y = 1.0;
const BONE = '#e6ddc8';

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

function softDot() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgb(255 255 255 / 1)');
  grad.addColorStop(0.3, 'rgb(255 255 255 / 0.4)');
  grad.addColorStop(1, 'rgb(255 255 255 / 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The little key-cap number that floats over each ingredient. */
function keyLabel(n: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgb(11 8 19 / 0.85)';
  g.fillRect(8, 8, 80, 80);
  g.strokeStyle = '#39ff14';
  g.lineWidth = 4;
  g.strokeRect(8, 8, 80, 80);
  g.fillStyle = '#39ff14';
  g.font = "700 52px 'JetBrains Mono', monospace";
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), 48, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A wrap-around can label: the beer's colour, its name twice, and the skull between. */
function canLabel(beer: CanInfo, skull: HTMLImageElement) {
  const W = 1024;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#0b0813';
  g.fillRect(0, 0, W, H);
  const wash = g.createLinearGradient(0, 0, 0, H);
  wash.addColorStop(0, beer.color);
  wash.addColorStop(0.55, '#0b0813');
  wash.addColorStop(1, beer.color);
  g.globalAlpha = 0.5;
  g.fillStyle = wash;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 1;
  g.fillStyle = beer.color;
  g.fillRect(0, 26, W, 8);
  g.fillRect(0, H - 34, W, 8);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const cx of [W * 0.25, W * 0.75]) {
    // Name, shrunk to fit its half of the can
    let px = 120;
    g.font = `${px}px 'Metal Mania', fantasy`;
    const words = beer.name.split(' ');
    const lines = words.length > 1 ? [words.slice(0, -1).join(' '), words[words.length - 1]] : words;
    const widest = Math.max(...lines.map((l) => g.measureText(l).width));
    px = Math.min(px, (px * 400) / widest);
    g.font = `${px}px 'Metal Mania', fantasy`;
    g.shadowColor = beer.color;
    g.shadowBlur = 26;
    g.fillStyle = '#fff';
    lines.forEach((l, i) => g.fillText(l, cx, H * 0.42 + (i - (lines.length - 1) / 2) * px * 0.95));
    g.shadowBlur = 0;
    g.fillStyle = BONE;
    g.font = "700 26px 'Chakra Petch', sans-serif";
    g.fillText(`${beer.style.toUpperCase()} · ${beer.abv}% ABV`, cx, H * 0.8);
  }
  // Skull marks on the two seams, tinted to the beer
  const sw = 120;
  const sh = (sw * skull.naturalHeight) / skull.naturalWidth;
  const tint = document.createElement('canvas');
  tint.width = sw;
  tint.height = sh;
  const tg = tint.getContext('2d')!;
  tg.drawImage(skull, 0, 0, sw, sh);
  tg.globalCompositeOperation = 'source-in';
  tg.fillStyle = beer.color;
  tg.fillRect(0, 0, sw, sh);
  for (const cx of [0, W * 0.5, W]) g.drawImage(tint, cx - sw / 2, H * 0.5 - sh / 2);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const easeOut = (k: number) => 1 - Math.pow(1 - k, 3);
const easeBack = (k: number) => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);

interface Tween {
  t: number;
  dur: number;
  update: (k: number) => void;
  done?: () => void;
}
interface Orb {
  index: number;
  group: THREE.Group;
  gem: THREE.Object3D;
  glow: THREE.Sprite;
  hit: THREE.Mesh;
  color: THREE.Color;
  home: THREE.Vector3;
  phase: number;
  scale: number;
  /** false once it has been thrown or dismissed */
  live: boolean;
}

export async function createCauldron(opts: CauldronOptions): Promise<Cauldron> {
  const { wrap, canvas, reduceMotion } = opts;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const [skull] = await Promise.all([
    loadImage(opts.logo),
    document.fonts.load("96px 'Metal Mania'"),
    document.fonts.load("700 26px 'Chakra Petch'"),
    document.fonts.load("700 52px 'JetBrains Mono'"),
  ]);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  const dot = softDot();
  const speed = reduceMotion ? 0 : 1; // idle motion off for reduced motion
  const quick = (s: number) => (reduceMotion ? 0.001 : s);

  /* ----- Lights ----- */
  scene.add(new THREE.HemisphereLight(0x9a8cc0, 0x0b0813, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.5);
  key.position.set(-2, 4, 5);
  scene.add(key);
  const brewLight = new THREE.PointLight(IDLE, 7, 6, 1.6);
  brewLight.position.set(0, SURFACE_Y + 0.55, 0.3);
  const fireLight = new THREE.PointLight(0xff6b1a, 5.5, 5.5, 1.5);
  fireLight.position.set(0, -0.05, 1.0);
  scene.add(brewLight, fireLight);

  /* ----- Cauldron ----- */
  const iron = new THREE.MeshStandardMaterial({ color: 0x1d1826, metalness: 0.85, roughness: 0.42, side: THREE.DoubleSide });
  const profile = [
    [0, 0.12],
    [0.55, 0.14],
    [0.9, 0.38],
    [1.02, 0.7],
    [0.95, 0.98],
    [0.85, 1.1],
    [0.93, 1.13],
    [0.93, 1.19],
    [0.8, 1.19],
    [0.8, 0.9],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const pot = new THREE.Group();
  pot.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 56), iron));
  const legGeo = new THREE.ConeGeometry(0.09, 0.34, 10);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2;
    const leg = new THREE.Mesh(legGeo, iron);
    leg.position.set(Math.cos(a) * 0.62, 0.03, Math.sin(a) * 0.62);
    leg.rotation.x = Math.PI;
    pot.add(leg);
  }
  const ringGeo = new THREE.TorusGeometry(0.16, 0.03, 8, 20);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(ringGeo, iron);
    ring.position.set(side * 1.0, 0.92, 0);
    ring.rotation.y = Math.PI / 2;
    ring.rotation.x = side * 0.5;
    pot.add(ring);
  }
  scene.add(pot);

  /* ----- The brew: a swirling, glowing surface ----- */
  const liquid = { color: IDLE.clone(), target: IDLE.clone(), flash: 0, boil: 0 };
  const brewMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uColor: { value: liquid.color }, uFlash: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime; uniform vec3 uColor; uniform float uFlash; varying vec2 vUv;
      void main(){
        vec2 p = vUv - 0.5;
        float r = length(p) * 2.0;
        float a = atan(p.y, p.x);
        float swirl = sin(a * 3.0 + r * 9.0 - uTime * 1.4) * 0.5 + 0.5;
        float ripple = sin(p.x * 26.0 + uTime * 2.1) * sin(p.y * 22.0 - uTime * 1.7);
        vec3 col = mix(uColor * 0.45, uColor * 1.35, swirl * 0.65 + ripple * 0.18);
        col += vec3(1.0) * pow(swirl, 6.0) * 0.25;
        col = mix(col, vec3(1.0), uFlash * 0.7);
        col *= 1.0 - smoothstep(0.75, 1.0, r) * 0.55;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const brew = new THREE.Mesh(new THREE.CircleGeometry(0.82, 56), brewMat);
  brew.rotation.x = -Math.PI / 2;
  brew.position.y = SURFACE_Y;
  scene.add(brew);

  // Glow that spills up out of the pot
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: dot, color: liquid.color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  halo.position.set(0, SURFACE_Y + 0.25, 0);
  halo.scale.set(3.4, 2.2, 1);
  scene.add(halo);

  /* ----- Bubbles ----- */
  const bubbleMat = new THREE.MeshBasicMaterial({ color: liquid.color.clone() });
  const bubbleGeo = new THREE.SphereGeometry(0.07, 12, 10);
  const bubbles = Array.from({ length: reduceMotion ? 0 : 12 }, () => {
    const mesh = new THREE.Mesh(bubbleGeo, bubbleMat);
    scene.add(mesh);
    return { mesh, t: Math.random(), rate: 0.35 + Math.random() * 0.5, size: 0.6 + Math.random() };
  });
  const placeBubble = (b: (typeof bubbles)[number]) => {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 0.66;
    b.mesh.position.set(Math.cos(a) * r, SURFACE_Y, Math.sin(a) * r);
  };
  bubbles.forEach(placeBubble);

  /* ----- Steam, splash and embers: three small particle pools ----- */
  const points = (count: number, size: number, opacity: number) => {
    const pos = new Float32Array(count * 3).fill(-99);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size, map: dot, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
    const obj = new THREE.Points(geo, mat);
    obj.frustumCulled = false;
    scene.add(obj);
    return { pos, geo, mat, count };
  };
  const steam = points(reduceMotion ? 0 : 60, 0.2, 0.4);
  const steamSeed = Float32Array.from({ length: steam.count }, () => Math.random() * 100);
  for (let i = 0; i < steam.count; i++) {
    steam.pos[i * 3] = (Math.random() - 0.5) * 1.1;
    steam.pos[i * 3 + 1] = SURFACE_Y + Math.random() * 1.6;
    steam.pos[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
  }
  const splash = points(48, 0.16, 0.95);
  const splashVel = new Float32Array(splash.count * 3);
  const embers = points(reduceMotion ? 0 : 28, 0.11, 0.9);
  embers.mat.color.set(0xff9a3c);
  const emberSeed = Float32Array.from({ length: embers.count }, () => Math.random() * 100);
  for (let i = 0; i < embers.count; i++) {
    embers.pos[i * 3] = (Math.random() - 0.5) * 1.6;
    embers.pos[i * 3 + 1] = Math.random() * 0.9 - 0.2;
    embers.pos[i * 3 + 2] = 0.5 + Math.random() * 0.6;
  }
  const flames = [0xff5500, 0xff9e2c, 0xff2a00].map((hex, i) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: dot, color: hex, transparent: true, opacity: 0.26, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    s.position.set((i - 1) * 0.38, -0.05, 0.7);
    scene.add(s);
    return s;
  });

  const burst = (color: THREE.Color, power: number) => {
    splash.mat.color.copy(color).lerp(new THREE.Color(0xffffff), 0.35);
    for (let i = 0; i < splash.count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.35;
      splash.pos[i * 3] = Math.cos(a) * r;
      splash.pos[i * 3 + 1] = SURFACE_Y + 0.05;
      splash.pos[i * 3 + 2] = Math.sin(a) * r;
      const out = (0.4 + Math.random() * 1.3) * power;
      splashVel[i * 3] = Math.cos(a) * out;
      splashVel[i * 3 + 1] = (2.2 + Math.random() * 2.4) * power;
      splashVel[i * 3 + 2] = Math.sin(a) * out;
    }
    liquid.flash = 1;
    liquid.boil = 1;
  };

  /* ----- Ingredients ----- */
  const hitGeo = new THREE.SphereGeometry(0.42, 10, 8);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  const labels = [1, 2, 3].map(keyLabel);
  const tweens: Tween[] = [];
  const tween = (dur: number, update: (k: number) => void, done?: () => void, delay = 0) =>
    tweens.push({ t: -delay, dur: quick(dur), update, done });

  let orbs: Orb[] = [];
  let hot = -1;
  let pointed = -1;
  const dropOrb = (orb: Orb) => {
    scene.remove(orb.group);
    disposeIngredient(orb.gem);
    orb.glow.material.dispose();
  };
  const dismiss = (orb: Orb) => {
    orb.live = false;
    const from = orb.scale;
    tween(0.25, (k) => (orb.scale = from * (1 - k)), () => dropOrb(orb));
  };

  /* ----- The can that rises at the end ----- */
  const can = new THREE.Group();
  const labelMat = new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.32, envMapIntensity: 2.4 });
  const alu = new THREE.MeshStandardMaterial({ color: 0xd2ccdc, metalness: 1, roughness: 0.25, envMapIntensity: 2.6 });
  const canBody = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.9, 56, 1, true), labelMat);
  canBody.position.y = 0.5;
  const lathe = (pts: number[][]) => new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 56), alu);
  can.add(
    canBody,
    lathe([[0, 1.07], [0.25, 1.07], [0.27, 1.09], [0.29, 1.07], [0.29, 1.04], [0.34, 0.95]]),
    lathe([[0.34, 0.05], [0.3, 0], [0.27, 0], [0, 0.03]]),
  );
  can.visible = false;
  scene.add(can);
  let canSpin = 0.9;
  let mode: 'play' | 'result' = 'play';

  /* ----- Camera and sizing ----- */
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  const resize = () => {
    const w = wrap.clientWidth;
    const h = wrap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Narrow views step back so all three ingredients stay in frame
    camera.userData.dist = camera.aspect < 1.15 ? 6.3 * (1.15 / camera.aspect) : 6.3;
    camera.updateProjectionMatrix();
  };

  /* ----- Frame ----- */
  const tmp = new THREE.Color();
  const step = (dt: number, t: number) => {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i];
      tw.t += dt;
      if (tw.t < 0) continue;
      const k = Math.min(1, tw.t / tw.dur);
      tw.update(k);
      if (k >= 1) {
        tweens.splice(i, 1);
        tw.done?.();
      }
    }

    // Potion colour eases toward whatever was last thrown in
    liquid.color.lerp(liquid.target, Math.min(1, dt * 3));
    liquid.flash = Math.max(0, liquid.flash - dt * 2.4);
    liquid.boil = Math.max(0, liquid.boil - dt * 0.8);
    brewMat.uniforms.uTime.value = t * speed;
    brewMat.uniforms.uFlash.value = liquid.flash;
    brewLight.color.copy(liquid.color);
    brewLight.intensity = 7 + liquid.flash * 14 + Math.sin(t * 7) * 0.5 * speed;
    (halo.material as THREE.SpriteMaterial).color.copy(liquid.color);
    (halo.material as THREE.SpriteMaterial).opacity = 0.5 + liquid.flash * 0.4;
    bubbleMat.color.copy(liquid.color).lerp(tmp.set(0xffffff), 0.4);
    steam.mat.color.copy(liquid.color);

    for (const b of bubbles) {
      b.t += dt * b.rate * (1 + liquid.boil * 3);
      if (b.t >= 1) {
        b.t = 0;
        placeBubble(b);
      }
      b.mesh.scale.setScalar(Math.sin(b.t * Math.PI) * b.size * (1 + liquid.boil * 0.6));
    }
    for (let i = 0; i < steam.count; i++) {
      steam.pos[i * 3] += Math.sin(t * 0.8 + steamSeed[i]) * 0.12 * dt;
      steam.pos[i * 3 + 1] += (0.25 + (steamSeed[i] % 5) * 0.06) * (1 + liquid.boil * 2) * dt;
      if (steam.pos[i * 3 + 1] > SURFACE_Y + 1.9) {
        steam.pos[i * 3] = (Math.random() - 0.5) * 1.1;
        steam.pos[i * 3 + 1] = SURFACE_Y;
        steam.pos[i * 3 + 2] = (Math.random() - 0.5) * 1.1;
      }
    }
    if (steam.count) steam.geo.attributes.position.needsUpdate = true;
    for (let i = 0; i < splash.count; i++) {
      if (splash.pos[i * 3 + 1] < -50) continue;
      splashVel[i * 3 + 1] -= 9 * dt;
      splash.pos[i * 3] += splashVel[i * 3] * dt;
      splash.pos[i * 3 + 1] += splashVel[i * 3 + 1] * dt;
      splash.pos[i * 3 + 2] += splashVel[i * 3 + 2] * dt;
      if (splash.pos[i * 3 + 1] < SURFACE_Y - 0.4) splash.pos[i * 3 + 1] = -99;
    }
    splash.geo.attributes.position.needsUpdate = true;
    for (let i = 0; i < embers.count; i++) {
      embers.pos[i * 3] += Math.sin(t * 1.3 + emberSeed[i]) * 0.2 * dt;
      embers.pos[i * 3 + 1] += (0.3 + (emberSeed[i] % 4) * 0.1) * dt;
      if (embers.pos[i * 3 + 1] > 0.9) embers.pos[i * 3 + 1] = -0.2;
    }
    if (embers.count) embers.geo.attributes.position.needsUpdate = true;
    flames.forEach((f, i) => {
      const flick = 0.8 + Math.sin(t * (9 + i * 2.3) + i) * 0.14 * speed + Math.sin(t * 23 + i * 4) * 0.06 * speed;
      f.scale.set(1.0 * flick, 1.5 * flick, 1);
    });
    fireLight.intensity = 4 + Math.sin(t * 11) * 0.8 * speed;

    for (const orb of orbs) {
      const isHot = orb.live && (orb.index === hot || orb.index === pointed);
      const want = orb.scale * (isHot ? 1.28 : 1);
      orb.group.scale.setScalar(THREE.MathUtils.lerp(orb.group.scale.x, want, Math.min(1, dt * 12)));
      if (orb.live) orb.group.position.y = orb.home.y + Math.sin(t * 1.6 + orb.phase) * 0.07 * speed;
      if (orb.gem.userData.faced) orb.gem.rotation.y = Math.sin(t * (isHot ? 2.4 : 1) + orb.phase) * 0.55 * speed;
      else orb.gem.rotation.y += dt * (isHot ? 2.6 : 0.8) * (reduceMotion ? 0 : 1);
      orb.gem.rotation.z = Math.sin(t * 1.1 + orb.phase) * 0.12 * speed;
      orb.glow.material.opacity = THREE.MathUtils.lerp(orb.glow.material.opacity, isHot ? 0.85 : 0.45, Math.min(1, dt * 10));
    }

    if (can.visible) {
      can.rotation.y += canSpin * dt;
      if (mode === 'result' && !dragging) canSpin += ((reduceMotion ? 0 : 0.9) - canSpin) * Math.min(1, dt * 1.5);
    }

    look.x += (look.tx - look.x) * Math.min(1, dt * 3.5);
    look.y += (look.ty - look.y) * Math.min(1, dt * 3.5);
    const d = camera.userData.dist as number;
    camera.position.set(look.x * 0.45, 2.0 + look.y * 0.2, d);
    camera.lookAt(0, 1.3, 0);
  };

  /* ----- Pointer: hover and click the ingredients, drag to spin the can ----- */
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let dragging = false;
  let dragX = 0;
  const pick = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const live = orbs.filter((o) => o.live && o.scale > 0.6).map((o) => o.hit);
    const hit = raycaster.intersectObjects(live, false)[0];
    return hit ? (hit.object.userData.index as number) : -1;
  };
  const setPointed = (i: number) => {
    if (i === pointed) return;
    pointed = i;
    opts.onHover(i);
    canvas.style.cursor = i >= 0 ? 'pointer' : mode === 'result' ? 'grab' : '';
  };
  canvas.addEventListener('pointermove', (e) => {
    if (dragging) {
      canSpin = THREE.MathUtils.clamp((e.clientX - dragX) * 0.35, -14, 14);
      dragX = e.clientX;
      return;
    }
    if (e.pointerType === 'mouse') {
      const r = canvas.getBoundingClientRect();
      if (!reduceMotion) {
        look.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
        look.ty = -(((e.clientY - r.top) / r.height) * 2 - 1);
      }
      setPointed(pick(e));
    }
  });
  canvas.addEventListener('pointerleave', () => {
    look.tx = look.ty = 0;
    if (!dragging) setPointed(-1);
  });
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const i = pick(e);
    if (i >= 0) {
      opts.onPick(i);
      setPointed(-1);
    } else if (mode === 'result') {
      dragging = true;
      dragX = e.clientX;
      canvas.style.cursor = 'grabbing';
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        /* synthetic pointers cannot be captured */
      }
    }
  });
  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    canvas.style.cursor = mode === 'result' ? 'grab' : '';
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  /* ----- Loop: only while on screen ----- */
  let visible = false;
  let raf = 0;
  let prev = 0;
  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.033, (now - prev) / 1000 || 0.016);
    prev = now;
    step(dt, now / 1000);
    renderer.render(scene, camera);
  };
  const run = () => {
    const should = visible && !document.hidden;
    if (should && !raf) {
      prev = performance.now();
      raf = requestAnimationFrame(frame);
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
    resize();
    if (!raf) renderer.render(scene, camera);
  }).observe(wrap);
  resize();
  step(0.016, 0);
  renderer.render(scene, camera);

  const sinkCan = () => {
    if (!can.visible) return;
    const from = can.position.y;
    tween(0.4, (k) => (can.position.y = from + (0.1 - from) * k), () => (can.visible = false));
  };

  return {
    showStage(items) {
      mode = 'play';
      sinkCan();
      orbs.filter((o) => o.live).forEach(dismiss);
      const spread = Math.min(1.18, 0.88 + items.length * 0.1);
      const fresh = items.map((item, i) => {
        const color = new THREE.Color(item.color);
        const group = new THREE.Group();
        const gem = buildIngredient(item.kind);
        const glow = new THREE.Sprite(
          new THREE.SpriteMaterial({ map: dot, color, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending }),
        );
        glow.scale.setScalar(1.3);
        glow.position.z = -0.3;
        const hit = new THREE.Mesh(hitGeo, hitMat);
        hit.userData.index = i;
        group.add(glow, gem, hit);
        const home = new THREE.Vector3((i - (items.length - 1) / 2) * spread, 2.25 - Math.abs(i - (items.length - 1) / 2) * 0.12, 0.25);
        group.position.copy(home);
        group.scale.setScalar(0);
        scene.add(group);
        const orb: Orb = { index: i, group, gem, glow, hit, color, home, phase: i * 1.7, scale: 0, live: true };
        tween(0.32, (k) => (orb.scale = orb.live ? easeBack(k) : orb.scale), undefined, quick(0.14 + i * 0.05));
        return orb;
      });
      orbs = [...orbs.filter((o) => !o.live), ...fresh];
    },
    pick(index) {
      const orb = orbs.find((o) => o.live && o.index === index);
      orbs.filter((o) => o.live && o !== orb).forEach(dismiss);
      if (!orb) return;
      orb.live = false;
      orb.scale = Math.max(orb.scale, 1);
      const from = orb.group.position.clone();
      const mid = new THREE.Vector3(from.x * 0.45, from.y + 0.75, 0.1);
      const to = new THREE.Vector3(0, SURFACE_Y, 0);
      tween(
        0.42,
        (k) => {
          const e = k * k;
          orb.group.position.set(
            (1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * mid.x + e * e * to.x,
            (1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * mid.y + e * e * to.y,
            (1 - e) * (1 - e) * from.z + 2 * (1 - e) * e * mid.z + e * e * to.z,
          );
          orb.scale = 1 - 0.45 * k;
        },
        () => {
          dropOrb(orb);
          orbs = orbs.filter((o) => o !== orb);
          if (mode === 'play') liquid.target.copy(liquid.target).lerp(orb.color, 0.6);
          burst(orb.color, 1);
        },
      );
    },
    highlight(index) {
      hot = index;
    },
    result(beer) {
      mode = 'result';
      orbs.filter((o) => o.live).forEach(dismiss);
      const color = new THREE.Color(beer.color);
      liquid.target.copy(color);
      labelMat.map?.dispose();
      labelMat.map = canLabel(beer, skull);
      labelMat.needsUpdate = true;
      can.visible = true;
      can.position.y = 0.1;
      can.scale.setScalar(0.85);
      canSpin = 9;
      // Wait for the last ingredient to land, then the can bursts out of the brew
      tween(
        0.78,
        (k) => {
          can.position.y = 0.1 + (1.5 - 0.1) * easeOut(k);
          can.scale.setScalar(0.85 + 0.25 * easeOut(k));
        },
        undefined,
        quick(0.42),
      );
      tween(0.01, () => {}, () => burst(color, 1.35), quick(0.42));
      canvas.style.cursor = 'grab';
    },
    reset() {
      mode = 'play';
      orbs.filter((o) => o.live).forEach(dismiss);
      sinkCan();
      liquid.target.copy(IDLE);
      canvas.style.cursor = '';
    },
  };
}
