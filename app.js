import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { BOOTH, ZONES, OPS } from './data.js';
import { buildBooth } from './booth.js';

const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === 'class' ? (e.className = v) : k.startsWith('on') ? e.addEventListener(k.slice(2), v) : e.setAttribute(k, v);
  e.append(...kids.filter(k => k != null));
  return e;
};
const circled = id => (/^\d+$/.test(id) && +id <= 20 ? String.fromCharCode(0x2460 + +id - 1) : id);

/* ---------- media modal ---------- */
const FULL = {
  astra: [{ src: 'full_astra', title: '아스트라 1인칭 플레이 (90초)' }],
  nexus: [{ src: 'full_nexus', title: '넥서스 1인칭 플레이 (90초)' }],
  sueur: [{ src: 'full_sueur', title: '수에르 1인칭 플레이 (90초)' }],
  obs: [{ src: 'full_obs', title: '넥서스 3인칭 플레이 (90초). 실제 옵저버 화면 대신 넣은 영상' }],
  trailer: [{ src: 'full_dmitri', title: '드미트리 트레일러' }, { src: 'full_suzune', title: '스즈네 트레일러' }, { src: 'full_ren', title: '렌 트레일러' }],
};
const modal = $('#modal'), modalBody = $('#modalBody'), modalCap = $('#modalCap');
function openVideo(key, i = 0) {
  const list = FULL[key], item = list[i];
  const v = el('video', { src: `assets/video/${item.src}.mp4`, controls: '', autoplay: '', playsinline: '' });
  const pick = list.length > 1 ? el('span', {}, ...list.map((it, k) => el('button', { type: 'button', 'aria-pressed': String(k === i), onclick: () => openVideo(key, k) }, it.title.replace(' 트레일러', '')))) : null;
  modalBody.replaceChildren(v);
  modalCap.replaceChildren(item.title, pick ?? '');
  if (!modal.open) modal.showModal();
}
function openImage(src, caption) {
  modalBody.replaceChildren(el('img', { src, alt: caption }));
  modalCap.replaceChildren(caption);
  if (!modal.open) modal.showModal();
}
const closeModal = () => { modalBody.replaceChildren(); modal.close(); };
$('#modalClose').addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
modal.addEventListener('close', () => modalBody.replaceChildren());

/* ---------- zone cards ---------- */
const items = $('#items');
for (const z of ZONES) {
  items.append(el('li', { class: 'card', id: `z-${z.id}` },
    el('h3', {}, el('button', { type: 'button', onclick: () => setZone(z.id) }, el('span', { class: 'n' }, circled(z.id)), z.title)),
    el('p', {}, z.spec),
    z.screen ? el('p', { class: 'scr' }, z.screen) : null,
    z.est.length ? el('p', { class: 'est' }, '추정: ' + z.est.join(' · ')) : null,
    z.buy.length ? el('p', { class: 'buy' }, '제작: ', ...z.buy.flatMap(([n, u], i) => [i ? ' · ' : '', u ? el('a', { href: u, target: '_blank', rel: 'noopener' }, n) : n])) : null,
    z.photos.length ? el('div', { class: 'thumbs' }, ...z.photos.map(p => el('button', { type: 'button', 'aria-label': `${z.title} 사진 크게 보기`, onclick: () => openImage(`assets/${p}`, z.title) },
      el('img', { src: `assets/${p}`, alt: '', loading: 'lazy', decoding: 'async' })))) : null,
  ));
}
$('#team').textContent = 'OFFLIMITS · ' + OPS.team.join(' · ');

/* ---------- operation section ---------- */
function netSvg() {
  const pcs = [...Array(6)].map((_, i) => `<rect x="270" y="${8 + i * 36}" width="96" height="28" fill="none" stroke="currentColor"/><text x="318" y="${27 + i * 36}" text-anchor="middle">PC ${i + 1}${i ? '' : ' 호스트'}</text><line x1="226" y1="116" x2="270" y2="${22 + i * 36}" stroke="currentColor" opacity=".6"/>`).join('');
  return `<svg viewBox="0 0 540 232" role="img" aria-label="네트워크 구성도: 공유기와 8포트 허브에 PC 6대 유선 연결, PC 1에서 44인치 TV로 HDMI 10m">
  <g style="color:#d9d5ea"><rect x="8" y="100" width="92" height="32" fill="none" stroke="currentColor"/><text x="54" y="121" text-anchor="middle">공유기</text>
  <line x1="100" y1="116" x2="132" y2="116" stroke="currentColor"/>
  <rect x="132" y="100" width="94" height="32" fill="none" stroke="currentColor"/><text x="179" y="121" text-anchor="middle">8포트 허브</text>
  ${pcs}
  <line x1="366" y1="22" x2="410" y2="22" stroke="#b9a8ff"/><text x="388" y="52" text-anchor="middle" style="font-size:11px">HDMI 10m</text>
  <rect x="410" y="8" width="122" height="28" fill="none" stroke="#b9a8ff"/><text x="471" y="27" text-anchor="middle">44″ 옵저버 TV</text>
  <rect x="410" y="196" width="122" height="28" fill="none" stroke="currentColor" stroke-dasharray="4 3"/><text x="471" y="215" text-anchor="middle">32″ TV · USB 단독</text></g></svg>`;
}
const table = (rows, head) => el('table', {}, head ? el('thead', {}, el('tr', {}, ...head.map(h => el('th', { scope: 'col' }, h)))) : null,
  el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map((c, i) => i ? el('td', {}, c) : el('th', { scope: 'row' }, c))))));
const ops = $('#opsGrid');
const net = el('section', { class: 'net wide' }, el('h3', {}, '네트워크', el('small', {}, 'Network')), el('p', {}, OPS.network.note));
net.insertAdjacentHTML('beforeend', netSvg());
ops.append(
  net,
  el('section', { class: 'pw' }, el('h3', {}, '전원', el('small', {}, 'Power')), el('p', {}, OPS.powerNote),
    ...OPS.power.flatMap(([n, what, w, pct]) => [el('p', {}, `${n} · ${what} · 약 ${w.toLocaleString()}W (${pct}%)`), el('div', { class: 'b', role: 'img', 'aria-label': `${n} 부하 ${pct}%` }, el('span', { style: `width:${pct}%` }))])),
  el('section', {}, el('h3', {}, '관객 조작', el('small', {}, 'Controls')), el('p', {}, OPS.match), el('p', {}, '처음 온 관객에게 한 줄로: “' + OPS.oneLine + '”'),
    table(OPS.controls.map(([k, v]) => [el('kbd', {}, k), v]))),
  el('section', { class: 'wide' }, el('h3', {}, '운영 중 실제로 생긴 문제', el('small', {}, 'Troubleshooting')), table(OPS.issues, ['증상', '조치'])),
  el('section', {}, el('h3', {}, '일정', el('small', {}, 'Schedule')), table(OPS.schedule.map(([d, p, w]) => [d, `${p} · ${w}`]))),
);

/* ---------- 3D ---------- */
const view = $('#view');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch {
  $('#load').textContent = '이 브라우저에서는 3D를 표시할 수 없습니다. 오른쪽 목록과 사진으로 볼 수 있어요.';
  throw new Error('WebGL unavailable');
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;
view.prepend(renderer.domElement);
const labels = new CSS2DRenderer();
Object.assign(labels.domElement.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
view.append(labels.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x06050c);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.18;

const manager = new THREE.LoadingManager(() => $('#load').hidden = true);
manager.onError = url => console.warn('failed to load', url);
const booth = buildBooth(manager);
scene.add(booth.group);

// lights: gallery is dark, light comes from track spots on the back wall, banners, seats and goods corner
const hemi = new THREE.HemisphereLight(0x9c96cc, 0x24140c, 0.2);
scene.add(hemi);
const spot = (from, to, intensity, color = 0xfff1dc, angle = 0.5) => {
  const s = new THREE.SpotLight(color, intensity, 0, angle, 0.85, 2);
  s.position.set(...from); s.target.position.set(...to);
  scene.add(s, s.target);
  return s;
};
spot([-1.8, 3.4, -1.7], [-1.9, 1.6, -3.15], 22);
spot([1.8, 3.4, -1.7], [1.9, 1.6, -3.15], 22);
spot([0, 3.4, -0.4], [0, 1.6, -2.75], 16, 0xffffff, 0.42);
spot([1.6, 3.4, -1.0], [3.37, 1.5, -1.1], 12);
spot([-1.2, 3.4, 0.6], [-2.2, 0.75, 0.2], 6, 0xffffff, 0.8);
spot([2.0, 3.4, 1.4], [2.8, 1.0, 2.35], 10);

// video screens (one <video> per loop, shared by monitors that show the same map)
const videos = {};
function loopTexture(key) {
  if (!videos[key]) {
    const v = Object.assign(document.createElement('video'), { src: `assets/video/loop_${key}.mp4`, muted: true, loop: true, playsInline: true, preload: 'auto' });
    v.setAttribute('playsinline', '');
    v.play().catch(() => {});
    const t = new THREE.VideoTexture(v);
    t.colorSpace = THREE.SRGBColorSpace;
    videos[key] = { v, t };
  }
  return videos[key].t;
}
for (const s of booth.screens) s.material = new THREE.MeshBasicMaterial({ map: loopTexture(s.userData.loop), toneMapped: false });
const playAll = on => Object.values(videos).forEach(({ v }) => (on ? v.play().catch(() => {}) : v.pause()));
document.addEventListener('visibilitychange', () => playAll(!document.hidden));
document.addEventListener('pointerdown', () => playAll(true), { once: true });

// cameras
const persp = new THREE.PerspectiveCamera(40, 1, 0.05, 80);
const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
let cam = persp;
const controls = new OrbitControls(persp, renderer.domElement);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, minDistance: 0.6, maxDistance: 22, maxPolarAngle: Math.PI / 2 - 0.02 });
const oControls = new OrbitControls(ortho, renderer.domElement);
Object.assign(oControls, { enableRotate: false, enabled: false, screenSpacePanning: true });

const VIEWS = {
  persp: { pos: [5.6, 5.2, 7.6], target: [0, 1.0, -0.2], fov: 40 },
  top: { pos: [0, 12.5, 0.5], target: [0, 0, 0], fov: 40 },
  front: { pos: [0, 1.7, 10.5], target: [0, 1.4, 0], fov: 36 },
  eye: { pos: [0, 1.6, 4.6], target: [0, 1.3, -1.5], fov: 62 },
};

let anim = null;
function flyTo({ pos, target, fov = 45 }, ms = 900) {
  if (drawing) setDrawing(null);
  // portrait screens: step back so the same framing still fits the narrow width
  const q1 = new THREE.Vector3(...target), k = persp.aspect < 1 ? Math.min(1.8, 1.1 / persp.aspect) : 1;
  const p1 = new THREE.Vector3(...pos).sub(q1).multiplyScalar(k).add(q1);
  anim = { t0: performance.now(), ms, p0: persp.position.clone(), q0: controls.target.clone(), f0: persp.fov, p1, q1, f1: fov };
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) anim.ms = 1;
}
function stepAnim(now) {
  if (!anim) return;
  const k = Math.min(1, (now - anim.t0) / anim.ms), e = k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2;
  persp.position.lerpVectors(anim.p0, anim.p1, e);
  controls.target.lerpVectors(anim.q0, anim.q1, e);
  persp.fov = anim.f0 + (anim.f1 - anim.f0) * e;
  persp.updateProjectionMatrix();
  if (k === 1) anim = null;
}

/* labels and dimensions */
const labelGroup = new THREE.Group();
scene.add(labelGroup);
const labelEls = {};
for (const z of ZONES) {
  const b = el('button', { class: 'lbl', type: 'button', 'aria-label': `${z.id}번 ${z.title}로 이동` }, z.id);
  b.style.pointerEvents = 'auto';
  b.addEventListener('click', () => setZone(z.id));
  labelEls[z.id] = b;
  const o = new CSS2DObject(b);
  o.userData.zone = z.id;
  o.position.set(...z.anchor);
  labelGroup.add(o);
}
const dimMat = new THREE.LineBasicMaterial({ color: 0xd9d5ea, transparent: true, opacity: 0.7 });
function dim(a, b, text, offset = [0, 0, 0]) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const tick = A.clone().sub(B).normalize().cross(new THREE.Vector3(0, 1, 0)).multiplyScalar(0.08);
  if (tick.lengthSq() < 1e-6) tick.set(0.08, 0, 0);
  const g = new THREE.BufferGeometry().setFromPoints([A, B, A.clone().add(tick), A.clone().sub(tick), B.clone().add(tick), B.clone().sub(tick)]);
  const line = new THREE.LineSegments(g, dimMat);
  const o = new CSS2DObject(el('div', { class: 'dim' }, text));
  o.position.copy(A.clone().add(B).multiplyScalar(0.5)).add(new THREE.Vector3(...offset));
  line.userData.axis = o.userData.axis = B.clone().sub(A).normalize();
  labelGroup.add(line, o);
}
const { w: W, d: D, h: H } = BOOTH;
dim([-W / 2, 0.02, D / 2 + 0.45], [W / 2, 0.02, D / 2 + 0.45], '6,754');
dim([W / 2 + 0.45, 0.02, -D / 2], [W / 2 + 0.45, 0.02, D / 2], '6,309');
dim([W / 2 + 0.2, 0, -D / 2 - 0.2], [W / 2 + 0.2, H, -D / 2 - 0.2], '천장 3,500 (추정)');
dim([-1.22, 3.48, -2.75], [1.22, 3.48, -2.75], '현수막 1,200 × 2');

/* cutaway walls: hide a wall when the camera is on its outer side */
const tmp = new THREE.Vector3();
function updateCutaways() {
  for (const c of booth.cutaways) c.obj.visible = drawing ? !(drawing === 'plan' && c.normal.y > 0) : tmp.copy(cam.position).sub(c.point).dot(c.normal) < 0;
}

/* drawing mode: orthographic line drawings */
let drawing = null, lines = null;
const clip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.3);
function buildLines() {
  lines = new THREE.Group();
  const m = new THREE.LineBasicMaterial({ color: 0xe8ebf0 });
  const mc = new THREE.LineBasicMaterial({ color: 0x8b8fa0 });
  booth.group.updateMatrixWorld(true);
  booth.group.traverse(o => {
    if (!o.isMesh || o.userData.noEdge) return;
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, o.userData.curtain ? 60 : 30), o.userData.curtain || o.userData.ceiling ? mc : m);
    e.matrixAutoUpdate = false;
    e.matrix.copy(o.matrixWorld);
    e.userData.ceiling = o.userData.ceiling;
    lines.add(e);
  });
  scene.add(lines);
}
const DRAW = {
  plan: { name: '평면도 Floor Plan', pos: [0, 20, 0], up: [0, 0, -1], look: [0, 0, 0], span: [W + 1.6, D + 1.8], note: '위에서 내려다본 배치' },
  elev: { name: '정면도 Front Elevation', pos: [0, 1.75, 20], up: [0, 1, 0], look: [0, 1.75, 0], span: [W + 1.6, H + 0.8], note: '통로에서 본 입면' },
  side: { name: '측면 단면도 Side Section', pos: [20, 1.75, 0], up: [0, 1, 0], look: [0, 1.75, 0], span: [D + 1.6, H + 0.8], note: 'x = 300 지점에서 자른 서쪽 절반' },
};
function fitOrtho() {
  if (!drawing) return;
  const [sw, sh] = DRAW[drawing].span, a = view.clientWidth / view.clientHeight;
  const hh = Math.max(sh, sw / a) / 2;
  Object.assign(ortho, { left: -hh * a, right: hh * a, top: hh, bottom: -hh });
  ortho.updateProjectionMatrix();
}
function setDrawing(name) {
  drawing = name;
  if (name && !lines) buildLines();
  view.classList.toggle('drawing', !!name);
  scene.background.set(name ? 0x090b12 : 0x06050c);
  booth.group.visible = !name;
  if (lines) {
    lines.visible = !!name;
    for (const l of lines.children) {
      l.visible = !(name === 'plan' && l.userData.ceiling);
      l.material.clippingPlanes = name === 'side' ? [clip] : null;
    }
  }
  const dir = name ? new THREE.Vector3(...DRAW[name].pos).normalize() : null;
  const showLbl = $('#tl').getAttribute('aria-pressed') === 'true';
  for (const o of labelGroup.children) {
    const facing = dir && o.userData.axis && Math.abs(o.userData.axis.dot(dir)) > 0.9;
    const farSide = name === 'side' && o.userData.zone && o.position.x > 0.3;
    o.visible = !facing && !farSide && (showLbl || !o.isLineSegments);
  }
  const tb = $('#tblock');
  tb.hidden = !name;
  if (name) {
    const d = DRAW[name];
    ortho.position.set(...d.pos); ortho.up.set(...d.up); ortho.lookAt(...d.look); ortho.zoom = 1;
    oControls.target.set(...d.look);
    fitOrtho();
    tb.replaceChildren(el('b', {}, d.name), el('span', { class: 's' }, d.note), el('span', { class: 'v' }, '6,754 × 6,309'), el('span', { class: 's' }, 'OFFLIMITS 부스 · 단위 mm · 실측과 사진 추정'));
  }
  cam = name ? ortho : persp;
  controls.enabled = !name; oControls.enabled = !!name;
  for (const b of document.querySelectorAll('#bar [data-d]')) b.setAttribute('aria-pressed', String(b.dataset.d === name));
  if (name) for (const b of document.querySelectorAll('#bar [data-v]')) b.setAttribute('aria-pressed', 'false');
}

/* zones */
let current = null;
function setZone(id) {
  const z = ZONES.find(z => z.id === id);
  if (!z) return;
  current = id;
  flyTo(z.cam);
  $('#zone').hidden = false;
  $('#zone').textContent = `${circled(z.id)} ${z.title}`;
  $('#back').hidden = false;
  for (const c of items.children) c.setAttribute('aria-current', String(c.id === `z-${id}`));
  for (const [k, b] of Object.entries(labelEls)) b.setAttribute('aria-current', String(k === id));
  const card = $(`#z-${id}`), list = $('.list');
  if (getComputedStyle(list).overflowY === 'auto') list.scrollTo({ top: card.offsetTop - list.offsetTop, behavior: 'smooth' });
  for (const b of document.querySelectorAll('#bar [data-v]')) b.setAttribute('aria-pressed', 'false');
}
function setView(name) {
  current = null;
  flyTo(VIEWS[name]);
  $('#zone').hidden = true;
  $('#back').hidden = true;
  for (const c of items.children) c.setAttribute('aria-current', 'false');
  for (const b of Object.values(labelEls)) b.setAttribute('aria-current', 'false');
  for (const b of document.querySelectorAll('#bar [data-v]')) b.setAttribute('aria-pressed', String(b.dataset.v === name));
}
$('#back').addEventListener('click', () => setView('persp'));

/* toolbar */
$('#bar').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.v) setView(b.dataset.v);
  else if (b.dataset.d) setDrawing(drawing === b.dataset.d ? null : b.dataset.d);
  else if (b.id === 'tl') { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); view.classList.toggle('hide-lbl', !on); labelGroup.children.forEach(o => { if (o.isLineSegments) o.visible = on; }); }
  else if (b.id === 'lt') { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', String(on)); hemi.intensity = on ? 1.6 : 0.2; scene.environmentIntensity = on ? 0.6 : 0.18; renderer.toneMappingExposure = on ? 1.35 : 1; }
  else if (b.id === 'cap') capture();
});
function capture() {
  renderer.render(scene, cam);
  renderer.domElement.toBlob(blob => {
    const a = el('a', { href: URL.createObjectURL(blob), download: `honjae_booth_${drawing ?? 'view'}.png` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
}
addEventListener('keydown', e => {
  if (e.target.closest('input,textarea,dialog') || e.metaKey || e.ctrlKey || e.altKey) return;
  if (/^[0-9]$/.test(e.key)) setZone(e.key === '0' ? '10' : e.key);
  else if (e.key === 'Escape' && !modal.open) setView('persp');
});

/* clicking a screen opens its video */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
const pickScreen = e => {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, cam);
  const hit = ray.intersectObjects([...booth.screens, ...booth.group.children.filter(o => o.visible)], true)[0];
  return hit && booth.screens.includes(hit.object) ? hit.object : null;
};
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || drawing) return;
  const s = pickScreen(e);
  if (s) openVideo(s.userData.full);
});
renderer.domElement.addEventListener('pointermove', e => {
  if (e.buttons || drawing) return;
  renderer.domElement.style.cursor = pickScreen(e) ? 'pointer' : '';
});

/* size and loop */
function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h, false);
  labels.setSize(w, h);
  persp.aspect = w / h; persp.updateProjectionMatrix();
  fitOrtho();
}
new ResizeObserver(resize).observe(view);
resize();
let visible = true;
new IntersectionObserver(([en]) => { visible = en.isIntersecting; playAll(visible); }).observe(view);

persp.position.set(...VIEWS.persp.pos);
controls.target.set(...VIEWS.persp.target);
flyTo(VIEWS.persp, 1);
renderer.setAnimationLoop(now => {
  if (!visible) return;
  stepAnim(now);
  (drawing ? oControls : controls).update();
  updateCutaways();
  renderer.render(scene, cam);
  labels.render(scene, cam);
});
window.__booth = { scene, setView, setZone, setDrawing, flyTo };   // for automated screenshots
