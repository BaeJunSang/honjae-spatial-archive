// Builds the OFFLIMITS booth geometry. Coordinates follow data.js:
// origin = booth floor centre, +X east (visitor's right), +Z south (entrance), Y up, metres.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { BOOTH } from './data.js';

const W = BOOTH.w, D = BOOTH.d, H = BOOTH.h;
const X0 = W / 2, Z0 = D / 2;
const CURTAIN_TOP = 2.92;           // 1200 × 2700 curtain plus rail, 추정
const BANNER = { top: 3.35, z: -2.75, r: 0.28, len: 6.0, w: 1.2 };

const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
const M = {
  wall: mat(0xd6d2cb, { roughness: 0.95 }),
  ceiling: mat(0x0d0d10, { roughness: 1 }),
  curtain: mat(0x2b2a31, { roughness: 0.92, side: THREE.DoubleSide }),
  curtainBand: mat(0x3a3942, { roughness: 0.9 }),
  rail: mat(0x1a1a1d, { metalness: 0.6, roughness: 0.4 }),
  cloth: mat(0x101013, { roughness: 0.95 }),
  black: mat(0x16161a, { roughness: 0.5 }),
  white: mat(0xe9e9ec, { roughness: 0.45 }),
  chrome: mat(0xb9bcc4, { metalness: 0.9, roughness: 0.25 }),
  chair: mat(0x3c4135, { roughness: 0.8 }),
  keyboard: mat(0xdedde4, { roughness: 0.5, emissive: 0x3a2a66, emissiveIntensity: 0.25 }),
  gridLight: new THREE.MeshBasicMaterial({ color: 0x5d5f6e }),
  panelLight: new THREE.MeshBasicMaterial({ color: 0xf2f2f6 }),
  screenOff: new THREE.MeshBasicMaterial({ color: 0x0f1220 }),
  bannerBack: mat(0x12101c, { roughness: 0.9, side: THREE.BackSide }),
};

let loader;
const texCache = {};
function tex(path) {
  if (!texCache[path]) {
    const t = loader.load(path);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    texCache[path] = t;
  }
  return texCache[path];
}
const texMat = (path, o = {}) => mat(0xffffff, { map: tex(path), roughness: 0.8, ...o });

function box(w, h, d, m, x = 0, y = 0, z = 0, parent) {  // y = bottom
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y + h / 2, z);
  parent?.add(mesh);
  return mesh;
}
function rbox(w, h, d, r, m, x, y, z, parent) {  // y = centre
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), m);
  mesh.position.set(x, y, z);
  parent?.add(mesh);
  return mesh;
}
function cyl(r, h, m, x, y, z, parent, seg = 20) {  // y = bottom
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
  mesh.position.set(x, y + h / 2, z);
  parent?.add(mesh);
  return mesh;
}
// plane showing only part [u0,u1] of a texture
function plane(w, h, m, u0 = 0, u1 = 1) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
  return new THREE.Mesh(g, m);
}

function woodTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 1024;
  const g = c.getContext('2d');
  const strips = 16, sw = c.width / strips;   // 2 m tile, 0.125 m strips
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < strips; i++) {
    let y = -rnd() * 400;
    while (y < c.height) {
      const len = 260 + rnd() * 380, k = 0.75 + rnd() * 0.4;
      g.fillStyle = `rgb(${74 * k | 0},${31 * k | 0},${19 * k | 0})`;
      g.fillRect(i * sw, y, sw, len);
      for (let s = 0; s < 6; s++) {  // grain
        g.fillStyle = `rgba(20,6,2,${0.05 + rnd() * 0.08})`;
        g.fillRect(i * sw + rnd() * sw, y, 1 + rnd() * 2, len);
      }
      g.fillStyle = 'rgba(10,3,1,.7)';
      g.fillRect(i * sw, y, sw, 2);
      y += len;
    }
    g.fillStyle = 'rgba(10,3,1,.6)';
    g.fillRect(i * sw, 0, 2, c.height);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

// gathered curtain: wavy plane, length along local X, facing local +Z
function curtain(len, parent) {
  const g = new THREE.PlaneGeometry(len, CURTAIN_TOP - 0.02, Math.ceil(len / 0.025), 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + len / 2;
    p.setZ(i, 0.045 * Math.sin(u * Math.PI * 2 / 0.21) + 0.018 * Math.sin(u * 2.7 + 1.3));
  }
  g.computeVertexNormals();
  const grp = new THREE.Group();
  const m = new THREE.Mesh(g, M.curtain);
  m.position.y = (CURTAIN_TOP - 0.02) / 2 + 0.01;
  grp.add(m);
  box(len, 0.07, 0.11, M.curtainBand, 0, 1.92, 0, grp);   // gathered band seen in every photo
  box(len, 0.03, 0.04, M.rail, 0, CURTAIN_TOP, 0, grp);
  parent.add(grp);
  return grp;
}

function chair(parent, x, z, rotY) {
  const c = new THREE.Group();
  for (let k = 0; k < 5; k++) {
    const leg = box(0.3, 0.025, 0.035, M.black, 0, 0.04, 0, c);
    leg.geometry.translate(0.15, 0, 0);
    leg.rotation.y = k * Math.PI * 2 / 5;
  }
  cyl(0.025, 0.42, M.chrome, 0, 0.06, 0, c);
  rbox(0.48, 0.07, 0.46, 0.02, M.chair, 0, 0.48, 0, c);
  const back = rbox(0.46, 0.44, 0.05, 0.02, M.chair, 0, 0.78, -0.24, c);
  back.rotation.x = -0.12;
  c.position.set(x, 0, z);
  c.rotation.y = rotY;
  parent.add(c);
}

// 27" monitor facing local +Z; returns the screen mesh
function monitor(parent, x, z, rotY, size = [0.615, 0.365], y = 0.735) {
  const m = new THREE.Group();
  box(0.22, 0.015, 0.17, M.black, 0, 0, 0, m);
  box(0.04, 0.32, 0.03, M.black, 0, 0.015, -0.03, m);
  const [w, h] = size;
  rbox(w, h, 0.03, 0.006, M.black, 0, 0.12 + h / 2, 0, m);
  const screen = plane(w - 0.018, h - 0.03, M.screenOff);
  screen.position.set(0, 0.12 + h / 2 + 0.005, 0.0162);
  m.add(screen);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return screen;
}

// desk 1800×600×750 with black cloth; local X = long axis, local +Z = front (banner side), players at -Z
function desk(parent, len, x, z, rotY, banners, seats) {
  const d = new THREE.Group();
  const depth = 0.6, top = 0.75;
  box(len, 0.035, depth, M.cloth, 0, top - 0.035, 0, d);
  box(len, top - 0.07, 0.01, M.cloth, 0, 0.05, depth / 2 - 0.005, d);       // front drape
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(0.018, top - 0.035, M.black, sx * (len / 2 - 0.05), 0, sz * (depth / 2 - 0.05), d, 8);
  for (const b of banners) {   // {path, from, to (local x), u0, u1, face:'front'|'end'}
    const w = b.to - b.from;
    const p = plane(w, 0.55, texMat(b.path, { roughness: 0.7 }), b.u0 ?? 0, b.u1 ?? 1);
    if (b.face === 'end') {
      p.rotation.y = Math.PI / 2;
      p.position.set(len / 2 + 0.008, top - 0.3, depth / 2 - w / 2);
    } else p.position.set((b.from + b.to) / 2, top - 0.3, depth / 2 + 0.008);
    d.add(p);
  }
  const screens = [];
  for (const s of seats) {   // {x (local), loop, full, title}
    const scr = monitor(d, s.x, -0.02, Math.PI);
    scr.userData = { loop: s.loop, full: s.full, title: s.title };
    screens.push(scr);
    box(0.44, 0.022, 0.14, M.keyboard, s.x, top, -0.2, d);
    box(0.06, 0.02, 0.1, M.black, s.x + 0.3, top, -0.2, d);
    chair(d, s.x, -0.78, 0);
    box(0.21, 0.45, 0.45, M.white, s.x + (s.x < 0 ? -0.32 : 0.32), 0, 0.02, d);  // PC tower under the desk
  }
  d.position.set(x, 0, z);
  d.rotation.y = rotY;
  parent.add(d);
  return screens;
}

function hangingBanner(parent, path, xc) {
  const { top, z, r, len, w } = BANNER;
  const vert = top - r, arc = Math.PI / 2 * r;
  const segs = 200;
  const g = new THREE.PlaneGeometry(w, 1, 1, segs);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = (0.5 - p.getY(i)) * len;
    let y, zz;
    if (s <= vert) { y = top - s; zz = z; }
    else if (s <= vert + arc) { const f = (s - vert) / r; y = r - r * Math.sin(f); zz = z + r - r * Math.cos(f); }
    else { y = 0.006; zz = z + r + (s - vert - arc); }
    p.setXYZ(i, p.getX(i) + xc, y, zz);
  }
  g.computeVertexNormals();
  const front = new THREE.Mesh(g, texMat(path, { roughness: 0.75 }));
  const back = new THREE.Mesh(g, M.bannerBack);
  back.userData.noEdge = true;
  parent.add(front, back);
}

function textCanvas(lines, w = 360, h = 640) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#1b2250'); grad.addColorStop(1, '#0d1030');
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = '600 34px "Noto Serif KR", serif';
  g.fillText(lines[0], w / 2, 90);
  g.fillStyle = '#ffffffee'; g.fillRect(w * 0.18, 130, w * 0.64, 260);
  g.fillStyle = '#c9d0ff'; g.font = '22px "Noto Serif KR", serif';
  lines.slice(1).forEach((l, i) => g.fillText(l, w / 2, 450 + i * 36));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function buildBooth(manager) {
  loader = new THREE.TextureLoader(manager);
  const group = new THREE.Group();
  const cutaways = [];   // walls hidden when the camera is outside them
  const screens = [];

  // floor: booth + aisle strip in front, then dark ground
  const wood = woodTexture();
  wood.repeat.set(W / 2, (D + 2.4) / 2);
  // glossy gallery floor: a planar mirror under a partly transparent wood layer
  const mirror = new Reflector(new THREE.PlaneGeometry(W, D + 2.4), { textureWidth: 768, textureHeight: 768, color: 0x5a5a5a, clipBias: 0.003 });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.set(0, 0.0005, 1.2);
  mirror.userData.noEdge = true;
  group.add(mirror);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D + 2.4),
    new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, transparent: true, opacity: 0.84 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.002, 1.2);
  group.add(floor);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), mat(0x07060b, { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.005;
  ground.userData.noEdge = true;
  group.add(ground);

  // walls (thin boxes just outside the booth line)
  const wall = (w, h, d, x, z, normal) => {
    const g = new THREE.Group();
    box(w, h, d, M.wall, x, 0, z, g);
    group.add(g);
    cutaways.push({ obj: g, point: new THREE.Vector3(x, 0, z), normal: new THREE.Vector3(...normal) });
    return g;
  };
  wall(W + 0.16, H, 0.08, 0, -Z0 - 0.04, [0, 0, -1]);
  const left = wall(0.08, H, D, -X0 - 0.04, 0, [-1, 0, 0]);
  const right = wall(0.08, H, D, X0 + 0.04, 0, [1, 0, 0]);

  // curtains: left 6 widths over the full depth; right 4 widths (1 at the back, 3 in front)
  const cl = curtain(D, left);
  cl.rotation.y = Math.PI / 2; cl.position.set(-X0 + 0.07, 0, 0);
  const crBack = curtain(1.15, right);
  crBack.rotation.y = -Math.PI / 2; crBack.position.set(X0 - 0.07, 0, -Z0 + 0.575);
  const crFront = curtain(3.4, right);
  crFront.rotation.y = -Math.PI / 2; crFront.position.set(X0 - 0.07, 0, Z0 - 1.7);

  // ceiling: black slab, lit grid channels, square recessed lights
  const ceil = new THREE.Group();
  box(W + 0.16, 0.05, D + 0.08, M.ceiling, 0, H, 0, ceil);
  for (let k = -2; k <= 2; k++) {
    box(0.03, 0.01, D, M.gridLight, k * 1.25, H - 0.012, 0, ceil);
    box(W, 0.01, 0.03, M.gridLight, 0, H - 0.012, k * 1.2, ceil);
  }
  for (const [x, z] of [[-1.875, -1.8], [0.625, -0.6], [-0.625, 1.8], [1.875, 1.8]]) box(0.62, 0.01, 0.62, M.panelLight, x, H - 0.015, z, ceil);
  for (const [x, z] of [[-1.7, -1.6], [1.7, -1.6], [0, -0.6], [1.9, -1.0], [-1.6, 0.8], [2.2, 1.4]]) cyl(0.045, 0.14, M.black, x, H - 0.16, z, ceil, 12);
  ceil.traverse(o => { o.userData.ceiling = true; });
  group.add(ceil);
  cutaways.push({ obj: ceil, point: new THREE.Vector3(0, H, 0), normal: new THREE.Vector3(0, 1, 0) });

  // 1–2. PC seats: three 1800 desks in one row along the left curtain, players face east (photos DSC_6194, DSC_6111, 11.27)
  const rowX = -2.25;
  const seat = (x, key, name) => ({ x, loop: key, full: key, title: `${name} 1인칭 플레이` });
  [[1.95, [seat(-0.45, 'astra', '아스트라'), seat(0.45, 'nexus', '넥서스')]],
   [0, [seat(-0.45, 'sueur', '수에르'), seat(0.45, 'astra', '아스트라')]],
   [-1.95, [seat(-0.45, 'nexus', '넥서스'), seat(0.45, 'sueur', '수에르')]]]
    .forEach(([z, seats]) => screens.push(...desk(group, 1.8, rowX, z, Math.PI / 2, [], seats)));
  // desk-front banners hang as one continuous run: ORIGIN 1800 · centre L 1200 · centre R 1200 · SEVERANCE 1800
  let zRun = 2.98;
  for (const [path, w] of [['desk_origin', 1.8], ['desk_center_l', 1.2], ['desk_center_r', 1.2], ['desk_severance', 1.8]]) {
    const b = plane(w, 0.55, texMat(`assets/tex/${path}.jpg`, { roughness: 0.7 }));
    b.rotation.y = Math.PI / 2;
    b.position.set(rowX + 0.308, 0.45, zRun - w / 2);
    group.add(b);
    zRun -= w;
  }

  // 3. hanging banners
  hangingBanner(group, 'assets/tex/banner_l.jpg', -0.62);
  hangingBanner(group, 'assets/tex/banner_r.jpg', 0.62);
  const bar = cyl(0.012, 2.7, M.rail, 0, 0, 0, group, 8);
  bar.rotation.z = Math.PI / 2; bar.position.set(0, BANNER.top + 0.02, BANNER.z);
  for (const x of [-1.2, 1.2]) cyl(0.004, H - BANNER.top, M.rail, x, BANNER.top, BANNER.z, group, 6);

  // 4. 44" observer TV on a rolling stand
  const tv44 = new THREE.Group();
  for (const sx of [-0.22, 0.22]) {
    box(0.05, 1.45, 0.04, M.black, sx, 0.06, -0.06, tv44);
    box(0.06, 0.04, 0.62, M.black, sx, 0.05, -0.06, tv44);
    for (const sz of [-0.33, 0.21]) cyl(0.03, 0.05, M.black, sx, 0, sz, tv44, 10);
  }
  box(0.5, 0.04, 0.04, M.black, 0, 0.4, -0.06, tv44);
  rbox(0.99, 0.575, 0.05, 0.008, M.black, 0, 1.42, -0.02, tv44);
  const s44 = plane(0.974, 0.548, M.screenOff);
  s44.position.set(0, 1.42, 0.006);
  s44.userData = { loop: 'obs', full: 'obs', title: '넥서스 3인칭 플레이 (옵저버 화면 대신)' };
  tv44.add(s44); screens.push(s44);
  tv44.position.set(2.25, 0, -2.45); tv44.rotation.y = -0.3;
  group.add(tv44);

  // 5. 32" video TV on a white pole stand, entrance left
  const tv32 = new THREE.Group();
  cyl(0.26, 0.03, M.white, 0, 0, 0, tv32, 32);
  cyl(0.025, 1.2, M.white, 0, 0.03, -0.03, tv32, 12);
  rbox(0.73, 0.43, 0.04, 0.008, M.white, 0, 1.35, -0.005, tv32);
  const s32 = plane(0.705, 0.398, M.screenOff);
  s32.position.set(0, 1.35, 0.016);
  s32.userData = { loop: 'trailer', full: 'trailer', title: '캐릭터 트레일러' };
  tv32.add(s32); screens.push(s32);
  tv32.position.set(-2.95, 0, 3.15); tv32.rotation.y = 0.95;
  group.add(tv32);

  // 6. X banners, entrance right
  const xb = (path, x, z, rot) => {
    const g = new THREE.Group();
    const p = plane(0.6, 1.8, texMat(path, { roughness: 0.6 }));
    p.position.set(0, 0.08 + 0.9, 0);
    g.add(p);
    for (const s of [-1, 1]) {
      const rod = cyl(0.006, 1.9, M.black, 0, 0, 0, g, 6);
      rod.position.set(0, 0.98, -0.12); rod.rotation.z = s * 0.3;
    }
    box(0.5, 0.03, 0.3, M.black, 0, 0, -0.1, g);
    g.position.set(x, 0, z); g.rotation.y = rot;
    group.add(g);
  };
  xb('assets/tex/xbanner_2.jpg', 2.45, 2.55, -0.55);
  xb('assets/tex/xbanner_1.jpg', 3.05, 2.2, -0.55);

  // 7. goods corner against the white stretch of the right wall
  const goods = new THREE.Group();
  box(0.55, 0.03, 1.1, M.black, 0, 0.72, 0, goods);
  for (const sx of [-0.25, 0.25]) for (const sz of [-0.52, 0.52]) cyl(0.012, 0.72, M.chrome, sx, 0, sz, goods, 8);
  const gm = monitor(goods, 0.02, -0.22, -Math.PI / 2, [0.54, 0.32], 0.75);
  gm.material = new THREE.MeshBasicMaterial({ map: tex('assets/tex/card_3.jpg'), toneMapped: false });
  const peg = new THREE.Group();
  box(0.02, 0.5, 0.56, M.black, 0, 0, 0, peg);
  for (let i = 0; i < 7; i++) {
    const c = plane(0.085, 0.128, texMat(`assets/tex/card_${i + 1}.jpg`, { roughness: 0.4 }));
    c.rotation.y = -Math.PI / 2;
    c.position.set(-0.012, 0.09 + (i < 4 ? 0.23 : 0.08), -0.2 + (i % 4) * 0.13 + (i < 4 ? 0 : 0.065));
    peg.add(c);
  }
  peg.position.set(0.12, 0.75, 0.25);
  goods.add(peg);
  const poster = plane(0.21, 0.297, texMat('assets/tex/poster_2.jpg'));
  poster.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  poster.position.set(-0.05, 0.752, 0.32);
  goods.add(poster);
  // cheer-message screen on a box stand
  box(0.32, 0.8, 0.4, M.black, 0.05, 0, -0.85, goods);
  rbox(0.05, 0.72, 0.42, 0.006, M.black, 0.05, 1.2, -0.85, goods);
  const cheer = plane(0.39, 0.69, new THREE.MeshBasicMaterial({ map: textCanvas(['응원의 한 마디', 'QR로 남겨 주세요']), toneMapped: false }));
  cheer.rotation.y = -Math.PI / 2; cheer.position.set(0.02, 1.2, -0.85);
  goods.add(cheer);
  chair(goods, -0.6, -0.1, Math.PI / 2);
  goods.position.set(X0 - 0.33, 0, -0.95);
  group.add(goods);

  // 8. posters on the white wall above the goods desk
  [[-1.75, 2.45], [-1.4, 2.05], [-1.0, 2.3], [-0.6, 2.55]].forEach(([z, y], i) => {
    const p = plane(0.3, 0.42, texMat(`assets/tex/poster_${i + 1}.jpg`, { roughness: 0.7 }));
    p.rotation.y = -Math.PI / 2;
    p.position.set(X0 - 0.005, y, z);
    group.add(p);
  });

  group.traverse(o => { if (o.isMesh && (o.geometry.parameters?.widthSegments ?? 0) > 40) o.userData.curtain = true; });
  return { group, cutaways, screens };
}
