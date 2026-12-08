// Cherry Mine Fire (1909): hay-car fire, rescue cage trips, 259 lost
// (never shown, stated plainly), 21 eight-day men behind a barricade,
// daylight emergence, memorial. Respectful throughout.
// update(id,f,camera) poses all (pure). Bridge look values unchanged.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { staticFile } from "remotion";
import { Batch, boxGeo, V, lam, prop, Kit, kitClone } from "./build";
import { beam, ctex, planksHD, grassHD, cloudHD, roofHD } from "./paint";
import { LIGHTS, LOOK, LightPreset } from "./lights";
import { TONE, CHAR, twoTone, untone } from "./shade";
import { NOINK } from "./ink";
import { Pool, Actor, Fx, stage, splashFx, sparkFx } from "./cast";
import { FPS, D0, SHOTS, camAt, smooth, clamp01, FOREGROUND, ShotDef } from "./story";

const KENNEY = ["tree_oak", "tree_default", "tree_fat", "tree_cone", "tree-high-round", "plant_bushLarge",
  "plant_bush", "hedge", "flower_redA", "flower_yellowA", "flower_purpleA", "grass_large", "grass"];
let kitP: Promise<Kit> | null = null;
export const loadKit = () => {
  if (!kitP) {
    const loader = new GLTFLoader();
    kitP = Promise.all(KENNEY.map((n) => loader.loadAsync(staticFile(`bridge/kenney/${n}.glb`)).then((g) => [n, g.scene] as const).catch(() => [n, null] as const)))
      .then((list) => Object.fromEntries(list.filter((e) => e[1]).map(([n, s]) => [n, s!])) as Kit);
  }
  return kitP;
};
const discTex = () => ctex("sunDisc", 128, 128, (g) => {
  const gr = g.createRadialGradient(64, 64, 58, 64, 64, 64); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr; g.fillRect(0, 128 - 128, 128, 128);
});
const haloTex = () => ctex("sunHalo", 256, 256, (g) => {
  const im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const u = Math.hypot(x - 127.5, y - 127.5) / 128;
    const a = (0.55 * Math.exp(-((u / 0.25) ** 2)) + 0.35 * Math.exp(-((u / 0.6) ** 2))) * (1 - Math.min(1, Math.max(0, (u - 0.8) / 0.2)));
    const i = (y * 256 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = Math.round(255 * Math.min(1, a));
  }
  g.putImageData(im, 0, 0);
});
const SUN_SHOT: Record<number, { az?: number; el?: number }> = {
  1: { az: 165, el: 20 }, 2: { az: 162 }, 3: { az: 162 }, 4: { az: 162 }, 5: { az: 162 },
  6: { az: 162 }, 7: { az: 162 }, 8: { az: 162 }, 9: { az: 162 }, 10: { az: 162 },
  11: { az: 165, el: 20 }, 12: { az: 165, el: 18 }, 13: { az: 165, el: 20 }, 14: { az: 162 }, 15: { az: 165, el: 18 },
};
function quadUp(x0: number, x1: number, z0: number, z1: number, u: number, v: number, dy = 0) {
  const y = D0 + dy, g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, y, z1, x1, y, z1, x1, y, z0, x0, y, z1, x1, y, z0, x0, y, z0], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, 0, u, v, 0, v], 2));
  return g;
}
const mesh = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
};
const bx = (mat: THREE.Material, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
  mesh(boxGeo(V(x0, y0, z0), V(x1, y1, z1), 0), mat);
const sph = (mat: THREE.Material, r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 18, 14), mat, x, y, z); m.scale.set(sx, sy, sz); return m;
};
const cyl = (mat: THREE.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, seg = 16) =>
  mesh(new THREE.CylinderGeometry(r0, r1, h, seg), mat, x, y, z);
const cableBetween = (mat: THREE.Material, a: THREE.Vector3, b: THREE.Vector3, r = 0.045) => {
  const d = b.clone().sub(a), len = d.length();
  const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};

export class World {
  root = new THREE.Group();
  private pool = new Pool();
  private actors: Actor[] = [];
  private fxs: Fx[] = [];
  private hemi: THREE.HemisphereLight; private sun: THREE.DirectionalLight; private fill: THREE.DirectionalLight;
  private sky: THREE.Mesh; private skyMat: THREE.ShaderMaterial;
  private fog = new THREE.Fog("#bccbec", 25, 420);
  private sunDisc: THREE.Sprite; private sunHalo: THREE.Sprite;
  private sunCache = new Map<number, THREE.Vector3>();
  private cloudMaps: Record<"day" | "golden", THREE.Texture[]>;
  private clouds: THREE.Mesh[] = [];
  private fgs: { o: THREE.Object3D; a: number; b: number }[] = [];
  private surface = new THREE.Group(); private cutaway = new THREE.Group();
  private tunnel = new THREE.Group(); private barricade = new THREE.Group();
  private home = new THREE.Group(); private memorial = new THREE.Group();
  private cage = new THREE.Group(); private cage2 = new THREE.Group();
  private hayCar = new THREE.Group(); private flames = new THREE.Group();
  private jarLid = new THREE.Group(); private flag = new THREE.Group();
  private wheel = new THREE.Group(); private drip: THREE.Mesh | null = null;
  private smoke: THREE.Mesh[] = []; private sparks: THREE.Mesh[] = [];
  private frustum = new THREE.Frustum();
  private m4 = new THREE.Matrix4(); private v = new THREE.Vector3(); private sph2 = new THREE.Sphere();

  constructor(kit: Kit) {
    const R = this.root;
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() },
        c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, e: { value: new THREE.Vector4() } },
      vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec3 c0, c1, c2, c3, c4; uniform vec4 e; varying vec3 vP;
        void main(){ float el = asin(clamp(normalize(vP).y, -1.0, 1.0));
          vec3 c = mix(c0, c1, smoothstep(0.0, e.x, el));
          c = mix(c, c2, smoothstep(e.x, e.y, el));
          c = mix(c, c3, smoothstep(e.y, e.z, el));
          c = mix(c, c4, smoothstep(e.z, e.w, el));
          gl_FragColor = vec4(c, 1.0); }`,
      side: THREE.BackSide, depthWrite: false, fog: false,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1100, 48, 24), this.skyMat);
    this.sky.renderOrder = -1; this.sky.frustumCulled = false; this.sky.layers.set(NOINK);
    R.add(this.sky);
    this.sunDisc = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex(), color: new THREE.Color(6.0, 4.4, 2.4), fog: false, depthWrite: false }));
    this.sunHalo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex(), color: new THREE.Color(1, 1, 1), fog: false, depthWrite: false, depthTest: true,
      transparent: true, blending: THREE.AdditiveBlending }));
    this.sunDisc.renderOrder = -0.5; this.sunHalo.renderOrder = 5;
    for (const m of [this.sunDisc, this.sunHalo]) { m.frustumCulled = false; m.layers.set(NOINK); R.add(m); }
    this.hemi = new THREE.HemisphereLight("#cfe6ff", "#6c5c8c", 1.1);
    this.sun = new THREE.DirectionalLight("#fff0d6", 2.6);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(4096, 4096);
    this.fill = new THREE.DirectionalLight("#9fb8ff", 0.35);
    R.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target);
    this.cloudMaps = { day: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.day.cloud)), golden: [0, 1, 2, 3].map((k) => cloudHD(k, LOOK.golden.cloud)) };
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3, d = 620 + (i % 3) * 60;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: this.cloudMaps.day[i % 4], color: new THREE.Color(1.1, 1.1, 1.1), transparent: true, depthWrite: false, fog: false }));
      const w = 130 + (i % 4) * 30;
      m.position.set(Math.cos(a) * d, 120 + (i % 4) * 38, Math.sin(a) * d); m.scale.set(w, w / 2, 1);
      m.layers.set(NOINK); this.clouds.push(m); R.add(m);
    }
    const M = (key: string, color: string) => lam(key, () => ({ color }));
    const cream = M("cream", "#f2e3c2"), white = M("white", "#f7f2e4"), stone = M("stoneGrey", "#b8ab94");
    const steelD = M("steelDark", "#3d444c"), black = M("nearBlack", "#23262e");
    const steel = twoTone(new THREE.MeshPhongMaterial({ color: "#7e8894", specular: "#d8dde2", shininess: 45 }), 0.15);
    const wood = lam("woodBeam", () => ({ map: beam() }));
    const planks = lam("planksHD", () => ({ map: planksHD() }));
    const glassSolid = M("glassSolid", "#7fb6c9");
    const red = M("signalRed", "#c0353a"), yellow = M("ochre", "#e8b93a"), gold = M("medalGold", "#e8b93a");
    const navyHull = M("navyHull", "#38506b"), navyHull2 = M("navyHull2", "#2e435c");
    const teal = M("seaTeal", "#2f7fa3"), seaDeep = M("seaDeep", "#1d5a7a"), sandM = M("seabed", "#c9b183");
    const brass = M("brass", "#b07a3a"), rubber = M("rubber", "#2a2a30");
    const chamberPaint = M("chamberYellow", "#e8a13a"), chamberTrim = M("chamberRed", "#c0353a");


    const coal = M("coalBlack", "#26242c"), earth = M("earthBrown", "#6e5238"), earthD = M("earthDark", "#4c3826");
    const rockM = M("mineRock", "#5d564e"), timber = lam("timberBeam", () => ({ map: beam() }));
    const hayM = M("hayGold", "#d9a84e"), grassM = lam("mineGrass", () => ({ map: grassHD() }));
    const flameO = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.1, 0.25) });
    const flameY = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 2.0, 0.6) });
    const lampGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.8, 0.9) });
    const houseCols = ["#e8d9b8", "#d9b48f", "#c9d4dc", "#e3c2a8", "#d8cfae"];
    const mkHouse = (G: THREE.Group, x: number, z: number, w: number, h: number, ci: number) => {
      const hg = new THREE.Group(); hg.position.set(x, 0, z);
      hg.add(bx(M("mineHouse" + ci, houseCols[ci % 5]), -w / 2, 0, -2.2, w / 2, h, 2.2));
      const rf = mesh(new THREE.ConeGeometry(w * 0.72, 2.2, 4), lam("mineRoof" + (ci % 2), () => ({ map: roofHD(ci % 2 ? "#8f97a8" : "#a34a3a", ci % 2 === 1) })), 0, h + 1.1, 0);
      rf.rotation.y = Math.PI / 4; rf.scale.set(1.12, 1, 0.85); hg.add(rf);
      for (const wx of [-w / 4, w / 4]) hg.add(bx(glassSolid, wx - 0.5, h * 0.42, 2.2, wx + 0.5, h * 0.42 + 1.3, 2.32));
      hg.add(bx(wood, -0.55, 0, 2.2, 0.55, 2.1, 2.34));
      G.add(hg);
    };
    // ---------- rescue cage (hero prop, animated) ----------
    const mkCage = (G: THREE.Group) => {
      G.add(bx(steelD, -1.35, 0, -1.0, 1.35, 0.22, 1.0));
      G.add(bx(steelD, -1.35, 2.55, -1.0, 1.35, 2.78, 1.0));
      for (const px of [-1.28, -0.43, 0.43, 1.28]) for (const pz of [-0.95, 0.95])
        G.add(cyl(steel, 0.055, 0.055, 2.55, px, 1.38, pz, 8));
      for (const py of [0.85, 1.7]) { G.add(bx(steel, -1.35, py, 0.92, 1.35, py + 0.09, 1.0)); G.add(bx(steel, -1.35, py, -1.0, 1.35, py + 0.09, -0.92)); }
      G.add(cyl(steelD, 0.07, 0.07, 3.6, 0, 4.5, 0, 8)); // hoist cable
      const lamp = sph(lampGlow, 0.2, 0, 2.35, 0.8); lamp.castShadow = false; G.add(lamp);
      G.traverse((o) => { o.frustumCulled = false; });
    };
    mkCage(this.cage); mkCage(this.cage2); this.cage2.scale.setScalar(0.72);
    R.add(this.cage, this.cage2);
    // US flag (stripes + canton, no labels)
    {
      const F = this.flag;
      F.add(cyl(steelD, 0.05, 0.06, 4.6, 0, 2.3, 0, 8));
      for (let i = 0; i < 7; i++) F.add(bx(i % 2 ? white : red, 0.06, 2.9 + i * 0.22, -0.025, 2.5, 3.12 + i * 0.22, 0.025));
      F.add(bx(M("flagBlue", "#2c4a7c"), 0.06, 3.56, -0.035, 1.2, 4.44, 0.035));
      R.add(F);
    }
    // ---------- surface: tipple, shaft house, town, coal piles ----------
    {
      const G = this.surface, b = new Batch();
      b.add(quadUp(-70, 70, -55, 35, 46, 30, -0.05), grassM);
      b.add(quadUp(-13, 13, -11, 7, 11, 8, 0.0), M("mineYard", "#b3a488"));
      for (let i = 0; i < 12; i++) {
        const x = -30 + i * 5.6, z = i % 2 ? 10.5 : -16 - (i % 3) * 3;
        if (Math.abs(x) < 13 && z > 0) continue;
        prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", x, 0, z, 6.5 + (i % 4));
      }
      b.build(G, false);
      // steel tipple tower over the main shaft (cage travels inside)
      const T = new THREE.Group(); T.position.set(0, 0, -2.2);
      for (const px of [-2.5, 2.5]) for (const pz of [-1.9, 1.9]) {
        const leg = cyl(steelD, 0.17, 0.22, 11.5, px * 0.82, 5.6, pz * 0.82, 10);
        leg.rotation.z = px > 0 ? 0.075 : -0.075; T.add(leg);
      }
      for (const py of [2.6, 5.4, 8.2, 10.9]) {
        T.add(bx(steelD, -2.45, py, 1.72, 2.45, py + 0.22, 1.94));
        T.add(bx(steelD, -2.45, py, -1.94, 2.45, py + 0.22, -1.72));
        T.add(bx(steelD, -2.45, py, -1.83, -2.23, py + 0.22, 1.83));
        T.add(bx(steelD, 2.23, py, -1.83, 2.45, py + 0.22, 1.83));
      }
      for (const sx of [-1, 1]) { const diag = cyl(steel, 0.09, 0.09, 6.4, sx * 1.25, 6.8, 1.83, 8); diag.rotation.z = sx * 0.62; T.add(diag); }
      const W = this.wheel; W.position.set(0, 10.15, 0);
      const rim = mesh(new THREE.TorusGeometry(1.55, 0.17, 10, 30), steelD); W.add(rim);
      for (let i = 0; i < 4; i++) { const sp = cyl(steelD, 0.09, 0.09, 3.0, 0, 0, 0, 8); sp.rotation.z = (i / 4) * Math.PI; W.add(sp); }
      W.add(sph(brass, 0.34, 0, 0, 0)); T.add(W);
      T.add(bx(red, -2.9, 11.15, -2.3, 2.9, 11.55, 2.3)); // cap
      G.add(T);
      // shaft collar + dark opening
      G.add(bx(stone, -2.1, 0, -4.0, 2.1, 0.55, -0.4));
      G.add(bx(black, -1.55, 0.5, -3.5, 1.55, 0.62, -0.9));
      // engine / fan house + chimney, second shaft headframe smaller
      const eh = new THREE.Group(); eh.position.set(-14.5, 0, -12.5);
      eh.add(bx(M("engineHouse", "#b5654a"), -3.4, 0, -2.6, 3.4, 4.4, 2.6));
      const erf = mesh(new THREE.ConeGeometry(4.8, 2.4, 4), lam("engineRoof", () => ({ map: roofHD("#8f97a8", true) })), 0, 5.6, 0);
      erf.rotation.y = Math.PI / 4; erf.scale.set(1.12, 1, 0.85); eh.add(erf);
      for (const wx of [-1.8, 0, 1.8]) eh.add(bx(glassSolid, wx - 0.55, 1.7, 2.6, wx + 0.55, 3.2, 2.72));
      eh.add(cyl(M("chimneyBrick", "#9c5240"), 0.62, 0.85, 7.5, 2.6, 6.5, -1.2, 14));
      eh.add(cyl(black, 0.66, 0.66, 0.5, 2.6, 10.35, -1.2, 14));
      G.add(eh);
      const fan = new THREE.Group(); fan.position.set(15.5, 0, -12.5);
      fan.add(bx(cream, -2.8, 0, -2.3, 2.8, 3.6, 2.3));
      const fanRoof = cyl(M("fanRoof", "#7d8c9a"), 2.9, 2.9, 5.8, 0, 3.6, 0, 18);
      fanRoof.rotation.z = Math.PI / 2; fanRoof.scale.set(1, 1, 0.55); fan.add(fanRoof);
      const fanWheel = mesh(new THREE.TorusGeometry(1.25, 0.16, 10, 26), steelD, 0, 1.9, 2.36); fan.add(fanWheel);
      for (let i = 0; i < 3; i++) { const sp = cyl(steelD, 0.08, 0.08, 2.4, 0, 1.9, 2.36, 8); sp.rotation.z = (i / 3) * Math.PI; fan.add(sp); }
      G.add(fan);
      for (let i = 0; i < 6; i++) mkHouse(G, -24 + i * 9.2, -23 - (i % 2) * 3, 6.2, 5 + ((i * 41) % 3), i);
      // coal piles, rails, loaded cars
      for (const [px, pz, ps] of [[-11, 2.5, 2.6], [11.5, 1.5, 3.1], [14, -4, 2.2]] as const) {
        const pile = mesh(new THREE.ConeGeometry(ps, ps * 1.05, 18), coal, px, ps * 0.5, pz); G.add(pile);
      }
      for (const rz of [5.2, 6.0]) G.add(bx(steel, -20, 0.08, rz, 20, 0.2, rz + 0.14));
      for (let i = 0; i < 16; i++) G.add(bx(wood, -18 + i * 2.4, 0, 5.0, -17.5 + i * 2.4, 0.09, 6.3));
      for (const cx of [-13.5, 13.5]) {
        const car = new THREE.Group(); car.position.set(cx, 0.35, 5.62);
        car.add(bx(steelD, -1.9, 0.35, -0.95, 1.9, 1.55, 0.95));
        car.add(sph(coal, 1.5, 0, 1.6, 0, 1.25, 0.42, 0.62));
        for (const wx of [-1.3, 1.3]) for (const wz of [-0.7, 0.7]) {
          const wh = cyl(black, 0.42, 0.42, 0.18, wx, 0.05, wz, 14); wh.rotation.x = Math.PI / 2; car.add(wh);
        }
        G.add(car);
      }
      R.add(G);
    }
    // ---------- cutaway: three seams, two shafts ----------
    {
      const G = this.cutaway;
      G.add(bx(earth, -17, -9, -8, 17, 7.6, -6.8)); // earth face
      G.add(bx(M("cutGrass", "#7d9c52"), -17, 7.6, -8, 17, 8.15, -6.8));
      for (const [ly, lc] of [[5.9, "#8a6a4a"], [3.7, "#75563c"], [1.5, "#5f4630"]] as const)
        G.add(bx(M("strata" + ly, lc), -17, ly, -6.85, 17, ly + 0.55, -6.72));
      for (const ly of [6.45, 4.25, 2.05]) { // coal seams (dark galleries)
        G.add(bx(black, -15.5, ly - 1.15, -6.8, 15.5, ly, -6.55));
        for (let i = 0; i < 9; i++) G.add(bx(timber, -14 + i * 3.5, ly - 1.15, -6.52, -13.55 + i * 3.5, ly, -6.4));
        G.add(bx(timber, -15.5, ly - 0.28, -6.52, 15.5, ly, -6.4));
        for (let i = 0; i < 7; i++) { const gl = sph(lampGlow, 0.13, -12 + i * 4, ly - 0.55, -6.35); gl.castShadow = false; G.add(gl); }
      }
      for (const sx of [-4.2, 5.2]) { // shafts
        G.add(bx(black, sx - 0.95, 0.9, -6.8, sx + 0.95, 8.1, -6.5));
        for (let i = 0; i < 6; i++) G.add(bx(wood, sx - 0.95, 1.6 + i * 1.1, -6.48, sx + 0.95, 1.78 + i * 1.1, -6.38));
      }
      // mini tipple on top
      for (const px of [-6.2, -2.2]) G.add(cyl(steelD, 0.13, 0.16, 4.6, px, 10.3, -7.3, 8));
      G.add(bx(steelD, -6.6, 12.4, -7.6, -1.8, 12.75, -7.0));
      const mw = mesh(new THREE.TorusGeometry(0.95, 0.13, 10, 24), steelD, -4.2, 11.5, -7.3); G.add(mw);
      const b = new Batch();
      for (let i = 0; i < 7; i++) prop(b, kit, i % 2 ? "tree_oak" : "tree_cone", -15 + i * 5, 8.1, -9.5, 5.5 + (i % 3));
      b.build(G, false);
      R.add(G);
    }
    // ---------- tunnel: timbers, rails, hay car, torches, mule ----------
    const mkTunnel = (G: THREE.Group, dark: boolean) => {
      G.add(bx(dark ? earthD : rockM, -17, -0.35, -7, 17, 0, 10));
      G.add(bx(dark ? M("tunnelWallD", "#3d2f22") : M("tunnelWall", "#57463a"), -17, 0, -7.2, 17, 10, -6.6));
      G.add(bx(coal, -17, 3.1, -6.65, 17, 5.4, -6.5)); // coal seam band
      for (let i = 0; i < 12; i++) // coal lumps in seam
        G.add(sph(coal, 0.32 + ((i * 37) % 10) / 28, -15 + i * 2.75, 3.6 + ((i * 53) % 14) / 9, -6.42, 1, 0.8, 0.5));
      for (const tx of [-12, -7.5, -3, 3, 7.5, 12]) { // timber sets
        G.add(bx(timber, tx - 0.28, 0, -5.6, tx + 0.28, 5.6, -5.0));
        G.add(bx(timber, tx - 2.3, 5.6, -5.6, tx + 2.3, 6.25, -5.0));
      }
      for (const rz of [0.4, 1.25]) G.add(bx(steel, -17, 0.1, rz, 17, 0.22, rz + 0.13));
      for (let i = 0; i < 15; i++) G.add(bx(wood, -16 + i * 2.3, 0, 0.2, -15.5 + i * 2.3, 0.1, 1.6));
      for (const tx of [-9.5, -1, 8.5]) { // wall torches
        G.add(cyl(wood, 0.07, 0.09, 1.1, tx, 3.5, -6.3, 8));
        const fl = mesh(new THREE.ConeGeometry(0.3, 0.95, 10), flameO, tx, 4.45, -6.3);
        fl.castShadow = false; fl.layers.set(NOINK); G.add(fl);
        const fl2 = mesh(new THREE.ConeGeometry(0.16, 0.6, 10), flameY, tx, 4.35, -6.28);
        fl2.castShadow = false; fl2.layers.set(NOINK); G.add(fl2);
      }
    };
    {
      const G = this.tunnel; mkTunnel(G, false);
      // hay car under a torch
      const HC = this.hayCar; HC.position.set(0, 0.35, 0.85);
      HC.add(bx(steelD, -1.9, 0.35, -0.95, 1.9, 1.5, 0.95));
      HC.add(bx(M("carTrim", "#8c4a3a"), -1.95, 1.42, -1.0, 1.95, 1.62, 1.0));
      for (const wx of [-1.3, 1.3]) for (const wz of [-0.72, 0.72]) {
        const wh = cyl(black, 0.44, 0.44, 0.18, wx, 0.02, wz, 14); wh.rotation.x = Math.PI / 2; HC.add(wh);
      }
      for (let i = 0; i < 7; i++) HC.add(sph(hayM, 0.62, -1.45 + i * 0.48, 1.85 + ((i * 41) % 10) / 26, ((i * 29) % 10) / 14 - 0.35, 1.15, 0.72, 1));
      HC.traverse((o) => { o.frustumCulled = false; });
      G.add(HC);
      // flames over the hay (scaled in update)
      const FL = this.flames;
      for (let i = 0; i < 9; i++) {
        const fl = mesh(new THREE.ConeGeometry(0.42, 1.9, 10), i % 2 ? flameO : flameY, -1.5 + i * 0.38, 0.95, ((i * 31) % 10) / 16 - 0.3);
        fl.castShadow = false; fl.layers.set(NOINK); FL.add(fl);
      }
      FL.position.set(0, 2.15, 0.85); G.add(FL);
      for (let i = 0; i < 16; i++) { // smoke puffs
        const sm = sph(new THREE.MeshBasicMaterial({ color: "#8a8f9a", transparent: true, opacity: 0.35 }), 0.55, 0, 0, 0);
        sm.castShadow = false; sm.layers.set(NOINK); sm.visible = false; this.smoke.push(sm); R.add(sm);
      }
      for (let i = 0; i < 18; i++) { // sparks
        const sp = sph(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 1.6, 0.4) }), 0.07, 0, 0, 0);
        sp.castShadow = false; sp.layers.set(NOINK); sp.visible = false; this.sparks.push(sp); R.add(sp);
      }
      // mule waiting by the car (gentle, unharmed, led away in cast story)
      const mule = new THREE.Group(); mule.position.set(5.6, 0, -1.6); mule.rotation.y = -0.35;
      const muleM = M("muleGrey", "#8a7a68");
      mule.add(sph(muleM, 1.05, 0, 1.55, 0, 1.45, 0.85, 0.78));
      mule.add(sph(muleM, 0.52, 1.75, 2.05, 0, 1.25, 0.85, 0.7));
      mule.add(sph(M("muleMuzzle", "#c9b8a4"), 0.34, 2.35, 1.85, 0, 1.1, 0.75, 0.7));
      for (const ez of [-0.3, 0.3]) { const ear = mesh(new THREE.ConeGeometry(0.16, 0.85, 8), muleM, 1.45, 2.85, ez); ear.rotation.z = -0.25; mule.add(ear); }
      for (const lx of [-0.95, 0.95]) for (const lz of [-0.42, 0.42]) mule.add(cyl(muleM, 0.14, 0.17, 1.25, lx, 0.62, lz, 8));
      mule.add(bx(M("muleHarness", "#6e4a32"), -0.25, 1.55, -0.85, 0.25, 2.35, 0.85));
      const tail = cyl(muleM, 0.07, 0.1, 1.1, -1.55, 1.7, 0, 8); tail.rotation.z = 0.5; mule.add(tail);
      G.add(mule);
      // coal tubs + picks + lanterns
      for (const cx of [-8.5, -6.2, 9.8]) {
        G.add(bx(steelD, cx - 1.1, 0.3, -2.6, cx + 1.1, 1.35, -1.2));
        G.add(sph(coal, 0.95, cx, 1.42, -1.9, 1.15, 0.4, 0.7));
      }
      R.add(G);
    }
    // ---------- barricade chamber: earth/timber wall, seep, lanterns ----------
    {
      const G = this.barricade; mkTunnel(G, true);
      const wall = new THREE.Group(); wall.position.set(4.6, 0, -2.2); wall.rotation.y = 0.5;
      for (let lvl = 0; lvl < 4; lvl++) for (let i = 0; i < 4; i++)
        wall.add(bx(lvl % 2 ? timber : earth, -3.2 + i * 1.65, lvl * 1.05, -0.45, -1.65 + i * 1.65, lvl * 1.05 + 1.0, 0.45));
      wall.add(bx(timber, -3.4, 4.2, -0.5, 3.4, 4.75, 0.5));
      G.add(wall);
      // seeping water: wet streak + drip + pool + cup
      G.add(bx(M("wetStreak", "#2e4a5a"), -6.4, 1.2, -6.48, -5.7, 4.6, -6.4));
      const drip = sph(new THREE.MeshBasicMaterial({ color: "#bfe3f2" }), 0.11, -6.05, 3.4, -6.25, 0.8, 1.5, 0.8);
      drip.castShadow = false; drip.layers.set(NOINK); this.drip = drip; G.add(drip);
      const pool = cyl(M("seepPool", "#3e7fa3"), 1.15, 1.15, 0.1, -6.05, 0.06, -5.2, 20);
      pool.scale.z = 0.7; pool.castShadow = false; G.add(pool);
      G.add(cyl(brass, 0.3, 0.24, 0.5, -5.2, 0.25, -4.6, 12));
      for (const lx of [-3.4, 0.6]) { // lanterns on floor
        G.add(bx(steelD, lx - 0.24, 0, -3.4, lx + 0.24, 0.62, -2.95));
        const gl = sph(lampGlow, 0.2, lx, 0.36, -3.17); gl.castShadow = false; G.add(gl);
      }
      // resting planks / blankets
      for (const bxPos of [-8.8, 1.8]) {
        G.add(bx(planks, bxPos - 2.2, 0.32, -4.6, bxPos + 2.2, 0.52, -3.1));
        G.add(bx(M("blanketGrey", "#7d8c9a"), bxPos - 0.6, 0.52, -4.65, bxPos + 2.2, 0.78, -3.05));
      }
      R.add(G);
    }
    // ---------- home analogy: sealing a jar ----------
    {
      const G = this.home;
      G.add(bx(M("homeFloor", "#b98d5f"), -16, -0.35, -8, 16, 0, 10));
      G.add(bx(M("homeWall", "#f2dfc0"), -16, 0, -8.2, 16, 10.5, -7.6));
      G.add(bx(glassSolid, -11, 3.8, -7.65, -6, 8.2, -7.5));
      G.add(bx(white, -8.65, 3.8, -7.58, -8.35, 8.2, -7.46));
      G.add(bx(M("curtainRed", "#b54a52"), -11.7, 3.6, -7.55, -10.7, 8.5, -7.35));
      G.add(bx(M("curtainRed2", "#b54a52"), -6.3, 3.6, -7.55, -5.3, 8.5, -7.35));
      G.add(bx(wood, 6.2, 5.4, -7.62, 10.4, 8.2, -7.48));
      G.add(bx(M("pictureMine", "#8a9c6a"), 6.5, 5.7, -7.5, 10.1, 7.9, -7.42));
      G.add(bx(steelD, 7.9, 5.9, -7.4, 8.15, 7.7, -7.34)); G.add(bx(steelD, 8.55, 5.9, -7.4, 8.8, 7.7, -7.34));
      G.add(bx(steelD, 7.8, 7.55, -7.4, 8.9, 7.8, -7.34));
      G.add(bx(planks, -4.6, 1.95, -2.6, 4.6, 2.3, 2.2));
      for (const [lx, lz] of [[-4.1, -2.1], [4.1, -2.1], [-4.1, 1.7], [4.1, 1.7]] as const)
        G.add(bx(wood, lx - 0.22, 0, lz - 0.22, lx + 0.22, 1.95, lz + 0.22));
      // giant preserving jar with preserves + air pocket
      const jar = new THREE.Group(); jar.position.set(0, 2.3, -0.2);
      const glassJar = twoTone(new THREE.MeshPhongMaterial({ color: "#cfe3e8", specular: "#ffffff", shininess: 80, transparent: true, opacity: 0.45, side: THREE.DoubleSide }), 0.1);
      const jarWall = mesh(new THREE.CylinderGeometry(1.35, 1.45, 3.1, 24, 1, true), glassJar, 0, 1.55, 0);
      jar.add(jarWall);
      jar.add(cyl(glassJar, 1.45, 1.45, 0.22, 0, 0.11, 0, 24));
      jar.add(cyl(M("preserves", "#b54a52"), 1.28, 1.36, 1.9, 0, 1.1, 0, 22));
      for (let i = 0; i < 8; i++) jar.add(sph(M("cherryFruit", "#8c2438"), 0.3, Math.sin(i * 2.4) * 0.85, 0.6 + (i % 4) * 0.42, Math.cos(i * 2.4) * 0.85));
      const rim = mesh(new THREE.TorusGeometry(1.32, 0.12, 10, 28), glassJar, 0, 3.12, 0);
      rim.rotation.x = Math.PI / 2; jar.add(rim);
      G.add(jar);
      const LID = this.jarLid;
      LID.add(cyl(M("lidRed", "#c0353a"), 1.5, 1.5, 0.34, 0, 0.17, 0, 24));
      LID.add(cyl(cream, 1.52, 1.52, 0.14, 0, -0.04, 0, 24)); // rubber seal ring
      LID.add(sph(brass, 0.3, 0, 0.48, 0));
      LID.traverse((o) => { o.frustumCulled = false; });
      G.add(LID);
      const rug = cyl(M("rug", "#2c6aa8"), 4.2, 4.2, 0.08, 0, 0.05, 3.2, 28); rug.scale.z = 0.66; G.add(rug);
      const sofa = new THREE.Group(); sofa.position.set(-8.6, 0, -3.4);
      sofa.add(bx(M("sofa", "#4a7d8c"), -2.9, 0.45, -1.15, 2.9, 1.35, 1.15));
      sofa.add(bx(M("sofa2", "#3e6d7c"), -2.9, 1.35, -1.15, 2.9, 2.7, -0.55));
      G.add(sofa);
      R.add(G);
    }
    // ---------- memorial: obelisk, rows of stones, flowers, station ----------
    {
      const G = this.memorial, b = new Batch();
      b.add(quadUp(-70, 70, -55, 35, 46, 30, -0.05), grassM);
      b.add(quadUp(-16, 16, -12, 9, 13, 9, 0.0), M("memStone", "#b8ab94"));
      for (let i = 0; i < 12; i++) {
        const x = -30 + i * 5.6, z = i % 2 ? 10.5 : -15 - (i % 3) * 3;
        if (Math.abs(x) < 13 && z > 0) continue;
        prop(b, kit, i % 3 ? "tree_oak" : "tree_fat", x, 0, z, 6.5 + (i % 4));
      }
      b.build(G, false);
      G.add(bx(stone, -2.6, 0, -3.4, 2.6, 0.7, 0.6));
      G.add(bx(cream, -2.9, 0.7, -3.7, 2.9, 1.0, 0.9));
      const ob = mesh(new THREE.CylinderGeometry(0.55, 1.15, 6.4, 4), stone, 0, 4.2, -1.4);
      ob.rotation.y = Math.PI / 4; G.add(ob);
      const obTop = mesh(new THREE.ConeGeometry(0.78, 1.1, 4), cream, 0, 7.95, -1.4);
      obTop.rotation.y = Math.PI / 4; G.add(obTop);
      G.add(bx(brass, -1.4, 0.18, 0.62, 1.4, 0.62, 0.78)); // blank plaque, no labels
      // rows of small white memorial stones (the 259, symbolic rows)
      for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
        const sx = -11.2 + i * 2.8, sz = -8.5 - row * 2.3;
        if (Math.abs(sx) < 3.4 && row === 0) continue;
        G.add(bx(white, sx - 0.42, 0, sz - 0.14, sx + 0.42, 1.05, sz + 0.14));
        G.add(sph(white, 0.42, sx, 1.05, sz, 1, 0.55, 0.34));
      }
      const flowerCols = ["#e8762a", "#e8b93a", "#c25a7a", "#f7f2e4"];
      for (let i = 0; i < 26; i++) {
        const fx = -12 + ((i * 61) % 240) / 10, fz = 2.2 + ((i * 37) % 50) / 10;
        G.add(sph(M("memFlower" + (i % 4), flowerCols[i % 4]), 0.26, fx, 0.34, fz, 1, 0.75, 1));
        G.add(cyl(M("flowerStem", "#4c8c52"), 0.045, 0.055, 0.34, fx, 0.17, fz, 6));
      }
      mkHouse(G, -13.5, -7, 6.4, 5.2, 1); // rescue station house
      mkHouse(G, 13.5, -7, 6.4, 5.6, 3);
      R.add(G);
    }
    for (const fg of FOREGROUND) {
      const o = kitClone(kit, fg.kit, fg.s ?? 1);
      if (!o) continue;
      o.position.set(...fg.pos); o.rotation.y = fg.yaw ?? 0; o.visible = false;
      this.fgs.push({ o, a: fg.a, b: fg.b }); R.add(o);
    }
  }
  private shotSun(id: number, s: ShotDef, L: LightPreset) {
    let v = this.sunCache.get(id);
    if (v) return v;
    let fx = 0, fz = 0;
    for (let f = s.a; f < s.b; f += 3) {
      const c = camAt(id, f), x = c.look[0] - c.pos[0], z = c.look[2] - c.pos[2], n = Math.hypot(x, z) || 1;
      fx += x / n; fz += z / n;
    }
    const n = Math.hypot(fx, fz) || 1; fx /= n; fz /= n;
    const az = THREE.MathUtils.degToRad(SUN_SHOT[id]?.az ?? L.az), el = THREE.MathUtils.degToRad(SUN_SHOT[id]?.el ?? L.el);
    const hx = fx * Math.cos(az) - fz * Math.sin(az), hz = fz * Math.cos(az) + fx * Math.sin(az);
    v = new THREE.Vector3(hx * Math.cos(el), Math.sin(el), hz * Math.cos(el)).normalize();
    this.sunCache.set(id, v);
    return v;
  }
  private actor(i: number) { while (this.actors.length <= i) this.actors.push(new Actor(this.root)); return this.actors[i]; }
  private fx(i: number) { while (this.fxs.length <= i) this.fxs.push(new Fx(this.root)); return this.fxs[i]; }

  update(id: number, f: number, cam: THREE.PerspectiveCamera, scene: THREE.Scene) {
    const t = f / FPS, s = SHOTS[id - 1], tau = s.tau(t), L = LIGHTS[s.light];
    const c = camAt(id, f);
    cam.position.set(...c.pos); cam.up.set(0, 1, 0); cam.lookAt(...c.look); cam.rotateZ(c.roll);
    cam.fov = c.fov; cam.near = 0.2; cam.far = 1500; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const focus = V(...c.look), dist = cam.position.distanceTo(focus);
    cam.layers.enable(NOINK);
    const K = LOOK[s.light], sunDir = this.shotSun(id, s, L);
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemiI;
    this.sun.color.set(L.sunCol); this.sun.intensity = L.sunI;
    let Rr = THREE.MathUtils.clamp(dist * 1.15 + 7, 12, 95);
    if (s.light === "golden") Rr = Math.max(Rr, 30);
    this.sun.position.copy(focus).addScaledVector(sunDir, 220); this.sun.target.position.copy(focus);
    const sc = this.sun.shadow.camera;
    sc.left = -Rr; sc.right = Rr; sc.top = Rr; sc.bottom = -Rr; sc.near = 20; sc.far = 480; sc.updateProjectionMatrix();
    this.sun.shadow.bias = L.bias; this.sun.shadow.normalBias = L.normalBias * (Rr / 12);
    this.fill.intensity = 0;
    TONE.uLitCol.value.set(...L.lit); TONE.uShadeCol.value.set(...L.shade); TONE.uShadeLift.value.set(...L.lift);
    TONE.uLambert.value = L.lambert; TONE.uSideK.value = L.sideK; TONE.uTerm.value = L.term; TONE.uBounce.value.set(...LOOK[s.light].bounce); TONE.uSat.value = LOOK[s.light].sat;
    CHAR.uCharTint.value.set(...L.charTint); CHAR.uCharShade.value = L.charShade; CHAR.uGrad.value = L.charGrad;
    CHAR.uBodyGrad.value = L.bodyGrad; CHAR.uSideTint.value.set(...L.sideTint);
    const su = this.skyMat.uniforms;
    K.sky.c.forEach((h, i) => untone(h, su["c" + i].value));
    const e = K.sky.e.map((deg) => THREE.MathUtils.degToRad(deg));
    su.e.value.set(e[1], e[2], e[3], e[4]);
    this.sky.position.copy(cam.position);
    untone(L.fog, this.fog.color); this.fog.near = L.fogNear; this.fog.far = L.fogFar;
    scene.fog = this.fog; scene.background = null;
    const showSun = s.light === "golden";
    this.sunDisc.visible = this.sunHalo.visible = showSun;
    if (showSun) {
      this.sunDisc.position.copy(cam.position).addScaledVector(sunDir, 900);
      this.sunDisc.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(1.7)));
      this.sunHalo.position.copy(this.sunDisc.position); this.sunHalo.scale.setScalar(2 * 900 * Math.tan(THREE.MathUtils.degToRad(24)));
      (this.sunHalo.material as THREE.SpriteMaterial).color.set(L.sunDisc).multiplyScalar(1.3);
    }
    for (let i = 0; i < this.clouds.length; i++) {
      const m = this.clouds[i], mat = m.material as THREE.MeshBasicMaterial;
      m.lookAt(cam.position.x, m.position.y, cam.position.z);
      mat.map = this.cloudMaps[s.light][i % 4];
      m.visible = id === 1 || id === 2 || id === 7 || id === 8 || id === 12 || id === 14 || id === 15;
    }
    for (const g of this.fgs) g.o.visible = f >= g.a && f < g.b && g.a < s.b && g.b > s.a;

    // ---- sets per shot ----
    this.surface.visible = id === 1 || id === 2 || id === 7 || id === 8 || id === 12 || id === 14;
    this.cutaway.visible = id === 3;
    this.tunnel.visible = id === 4 || id === 5 || id === 6 || id === 13;
    this.barricade.visible = id === 9 || id === 11;
    this.home.visible = id === 10;
    this.memorial.visible = id === 15;
    this.cage.visible = id === 1 || id === 2 || id === 3 || id === 7 || id === 8 || id === 14;
    this.cage2.visible = id === 3;
    this.flag.visible = id === 15;
    this.flag.position.set(6.8, 0, 1.5);
    this.flag.rotation.y = Math.sin(t * 1.8) * 0.14;
    this.wheel.rotation.z = t * 0.9;

    // ---- hero posing per shot (anchors from words.json) ----
    if (id === 1) { // hook: cage rises into golden light, eight-day men emerge
      const rise = smooth((tau - 0.4) / 2.9);
      this.cage.position.set(0, -1.4 + rise * 2.6, -2.2);
    } else if (id === 2) { // setting: cage descends with the morning shift
      const down = smooth((tau - 5.2) / 3.0);
      this.cage.position.set(0, 1.2 - down * 2.4, -2.2);
    } else if (id === 3) { // cutaway: cages travel the two shafts
      const u = (tau - 8.64) / 3.61;
      this.cage.position.set(-4.2, 6.9 - smooth(u) * 4.6, -5.9);
      this.cage2.position.set(5.2, 2.3 + smooth(u) * 4.2, -5.9);
    } else if (id === 4) { // torches: hay car waits, no flame yet
      this.flames.visible = false;
      this.hayCar.position.x = Math.sin(t * 0.8) * 0.08;
    } else if (id === 5) { // hay catches fire beneath the torch
      const ign = smooth((tau - 18.55) / 0.9);
      this.flames.visible = ign > 0.02;
      this.flames.scale.set(0.5 + ign * 0.7, 0.3 + ign * 1.35 + Math.sin(t * 11) * 0.08 * ign, 1);
      this.hayCar.position.x = 0;
    } else if (id === 6) { // alarm late, timbers burn (distant, no one shown)
      const grow = smooth((tau - 21.5) / 2.2);
      this.flames.visible = true;
      this.flames.scale.set(1 + grow * 1.5, 1.2 + grow * 1.1 + Math.sin(t * 12) * 0.09, 1.2);
      this.hayCar.position.x = smooth((tau - 22.4) / 1.2) * 2.6;
      this.flames.position.x = this.hayCar.position.x;
    } else if (id === 7) { // escaped + rescuers ride the cage again and again
      const trip = Math.abs(Math.sin((tau - 23.99) * 1.55));
      this.cage.position.set(0, -1.2 + trip * 2.9, -2.2);
      this.flames.visible = false;
    } else if (id === 8) { // seventh trip too late; sealing; quiet (cage empty, slow)
      const u = smooth((tau - 28.26) / 3.4);
      const seal = smooth((tau - 34.42) / 1.8);
      this.cage.position.set(0, 1.7 - u * 2.7 + seal * 2.2, -2.2);
      this.flames.visible = false;
    } else if (id === 9 || id === 11) { // barricade / seep water waiting
      if (this.drip) {
        const cyc = (t * 0.55) % 1;
        this.drip.position.y = 3.5 - cyc * 3.2;
        this.drip.visible = cyc < 0.92;
      }
    } else if (id === 10) { // jar lid seals down
      const seal = smooth((tau - 42.1) / 1.7);
      this.jarLid.position.set(0, 7.15 - seal * 1.62 + Math.sin(t * 2) * 0.05 * (1 - seal), -0.2);
      this.jarLid.rotation.z = Math.sin(t * 1.8) * 0.05 * (1 - seal);
      this.jarLid.rotation.y = seal * 1.4;
    } else if (id === 12) { // rescuers search above
      this.flames.visible = false;
    } else if (id === 13) { // eighth day: meeting in the tunnel, lanterns
      this.flames.visible = false;
      this.hayCar.position.x = -6.5;
    } else if (id === 14) { // climbed into daylight, golden
      const rise = smooth((tau - 55.44) / 2.6);
      this.cage.position.set(0, -1.5 + rise * 2.9, -2.2);
    } else if (id === 15) { // memorial, golden, still
      this.flames.visible = false;
    }
    if (id !== 6) this.flames.position.x = 0;

    // ---- smoke / sparks (fire shots only, gentle) ----
    this.smoke.forEach((sm, i) => {
      sm.visible = id === 6 || (id === 5 && tau > 18.55);
      if (!sm.visible) return;
      const cyc = ((t * 0.16 + i / 16) % 1);
      sm.position.set(this.flames.position.x + Math.sin(i * 2.1 + t) * 0.7 + cyc * 1.6, 3.6 + cyc * 4.6, 0.7);
      sm.scale.setScalar(0.7 + cyc * 1.9);
      (sm.material as THREE.MeshBasicMaterial).opacity = 0.32 * Math.sin(cyc * Math.PI);
    });
    this.sparks.forEach((sp, i) => {
      sp.visible = id === 6 || (id === 5 && tau > 18.55);
      if (!sp.visible) return;
      const cyc = ((t * 0.5 + i / 18) % 1);
      sp.position.set(this.flames.position.x - 1.4 + ((i * 53) % 28) / 10 + Math.sin(i * 3 + t * 6) * 0.3, 2.8 + cyc * 3.4, 0.9);
      (sp.material as THREE.MeshBasicMaterial).opacity = 1;
    });

    // ---- cast + effects ----
    const right = V(0, 0, 0).setFromMatrixColumn(cam.matrixWorld, 0);
    const st = stage(id, t, { pos: cam.position, right }, 0);
    splashFx(tau, st); sparkFx(tau, st, 0);
    this.frustum.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const tint = s.light === "golden" ? "#ffcf9e" : "#ffffff";
    let ai = 0;
    const used: Actor[] = [];
    for (const p of st.places) {
      const sc2 = p.scale ?? 1;
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y + 1.1 * sc2, p.z), 3.5))) continue;
      const a = this.actor(ai++);
      const [w, h, k] = p.size ?? [300, 500, 0.5];
      a.r = this.pool.req(p.key, w, h, k, p.draw);
      a.mesh.visible = true;
      a.mesh.position.set(p.x, p.y, p.z);
      a.mesh.rotation.set(0, p.yaw ?? Math.atan2(cam.position.x - p.x, cam.position.z - p.z), p.roll ?? 0);
      a.mesh.scale.set(p.mirror ? -sc2 : sc2, sc2, sc2);
      if (a.mat.emissiveMap) a.mat.emissive.set(tint);
      a.mesh.castShadow = L.actorShadow;
      used.push(a);
    }
    for (let i = ai; i < this.actors.length; i++) this.actors[i].mesh.visible = false;
    let fi = 0;
    const fused: Fx[] = [];
    for (const p of st.fx) {
      if (!this.frustum.intersectsSphere(this.sph2.set(this.v.set(p.x, p.y, p.z), Math.max(p.w, p.h)))) continue;
      const e2 = this.fx(fi++);
      e2.r = this.pool.req(p.key, p.cw, p.ch, 1, p.draw);
      e2.use(!!p.soft);
      e2.mesh.visible = true;
      e2.mesh.position.set(p.x, p.y, p.z);
      if (p.flat) e2.mesh.rotation.set(-Math.PI / 2, 0, p.rot ?? 0);
      else { e2.mesh.quaternion.copy(cam.quaternion); e2.mesh.rotateZ(p.rot ?? 0); }
      e2.mesh.scale.set(p.w, p.h, 1);
      fused.push(e2);
    }
    for (let i = fi; i < this.fxs.length; i++) this.fxs[i].mesh.visible = false;
    this.pool.flush();
    for (const a of used) a.bind();
    for (const e2 of fused) e2.bind();
    return focus;
  }
}
