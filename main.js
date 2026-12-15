import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export const ROSTER = [
  ['lotus_lady', 'Lotus Lady'],
  ['watermelon_brute', 'Watermelon Brute'],
  ['sunflower_suit', 'Sunflower in Suit'],
  ['sunflower_goggles', 'Sunflower Mage'],
  ['ginger_root', 'Ginger Root'],
  ['red_ninja', 'Red Ninja'],
  ['cactus_sunglasses', 'Cool Cactus'],
  ['mangosteen', 'Mangosteen'],
  ['bokchoy_spearman', 'Bok Choy Spearman'],
];

// ---------------- ctx (per spec) ----------------
const grad = new THREE.DataTexture(new Uint8Array([90,90,90,255, 180,180,180,255, 255,255,255,255]), 3, 1, THREE.RGBAFormat);
grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
const matCache = new Map();
function mat(c, o = {}) {
  const key = [c, o.emissive ?? '', o.metal ? 1 : 0, o.side ?? '', o.transparent ? 1 : 0, o.opacity ?? 1].join('|');
  if (matCache.has(key)) return matCache.get(key);
  let m;
  if (o.metal) {
    m = new THREE.MeshStandardMaterial({ color: c, metalness: 0.85, roughness: 0.32, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1 });
    if (o.emissive) m.emissive = new THREE.Color(o.emissive);
  } else {
    m = new THREE.MeshToonMaterial({ color: c, gradientMap: grad, ...(o.emissive ? { emissive: o.emissive } : {}), side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1 });
  }
  matCache.set(key, m);
  return m;
}
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.BackSide });
function outline(mesh, t = 0.012) {
  if (!mesh || !mesh.geometry) return null;
  if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
  const o = new THREE.Mesh(mesh.geometry, outlineMat);
  o.scale.setScalar(1 + t / (mesh.geometry.boundingSphere?.radius || 0.1));
  o.castShadow = false; o.receiveShadow = false;
  mesh.add(o);
  return o;
}
const ctx = { THREE, mat, outline };

// ---------------- renderer / scene ----------------
const params = new URLSearchParams(location.search);
const $ = (id) => document.getElementById(id);
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x083038, 16, 34);
{
  const g = new THREE.SphereGeometry(40, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x041a20) }, mid: { value: new THREE.Color(0x0b3a42) }, bot: { value: new THREE.Color(0x105055) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vP; uniform vec3 top, mid, bot; void main(){ float h = clamp(vP.y/40.0*0.5+0.5,0.0,1.0); vec3 c = h<0.5 ? mix(bot,mid,h*2.0) : mix(mid,top,(h-0.5)*2.0); gl_FragColor = vec4(c,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
  });
  const dome = new THREE.Mesh(g, m); dome.renderOrder = -10; scene.add(dome);
}
scene.add(new THREE.HemisphereLight(0xcff4ff, 0x1d3a3a, 1.25));
const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
key.position.set(3.2, 6.5, 4.2);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 1; key.shadow.camera.far = 22;
key.shadow.camera.left = -6; key.shadow.camera.right = 6; key.shadow.camera.top = 6; key.shadow.camera.bottom = -6;
key.shadow.bias = -0.0006; key.shadow.normalBias = 0.02; key.shadow.radius = 6;
scene.add(key); scene.add(key.target);
const rim = new THREE.DirectionalLight(0x6ff5e2, 1.6);
rim.position.set(-3.5, 3.2, -4.0); scene.add(rim);
const fill = new THREE.DirectionalLight(0xbcd8ff, 0.45);
fill.position.set(-4, 1.5, 3); scene.add(fill);

const floor = new THREE.Mesh(new THREE.CircleGeometry(26, 96), new THREE.MeshStandardMaterial({ color: 0x0f4249, roughness: 0.92, metalness: 0.0 }));
floor.rotation.x = -Math.PI / 2; floor.position.y = -0.012; floor.receiveShadow = true; scene.add(floor);
floor.material.onBeforeCompile = (sh) => { sh.uniforms.fadeCol = { value: new THREE.Color(0x0b3a42) }; sh.vertexShader = 'varying float vFD;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFD = length(position.xy);'); sh.fragmentShader = 'varying float vFD; uniform vec3 fadeCol;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, fadeCol, smoothstep(6.0, 20.0, vFD));\n#include <opaque_fragment>'); };

const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 120);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, minPolarAngle: 0.25, maxPolarAngle: 1.48, minDistance: 1.0, maxDistance: 22, rotateSpeed: 0.75 });
controls.enabled = false;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const easeInOut = (x) => { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };

function makeDisc(accent) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.66, 0.07, 64), new THREE.MeshStandardMaterial({ color: 0x16525a, roughness: 0.6, metalness: 0.1 }));
  base.position.y = -0.035; base.receiveShadow = true; base.castShadow = true; g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.014, 8, 80), new THREE.MeshBasicMaterial({ color: new THREE.Color(accent || '#6ff3e0') }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.002; g.add(ring);
  return g;
}

function makeLabel(text, accent) {
  const S = 2, W = 256 * S, H = 64 * S;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.font = '700 ' + (26 * S) + 'px system-ui,-apple-system,"Segoe UI",Roboto,sans-serif';
  const tw = Math.min(W - 30 * S, g.measureText(text).width);
  const pw = tw + 34 * S, ph = 42 * S, x = (W - pw) / 2, y = (H - ph) / 2, r = ph / 2;
  g.fillStyle = 'rgba(4,20,26,.72)';
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + pw, y, x + pw, y + ph, r); g.arcTo(x + pw, y + ph, x, y + ph, r); g.arcTo(x, y + ph, x, y, r); g.arcTo(x, y, x + pw, y, r); g.closePath(); g.fill();
  g.lineWidth = 2.5 * S; g.strokeStyle = accent || '#6ff3e0'; g.stroke();
  g.fillStyle = '#f2fffc'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, W / 2, H / 2 + 1 * S, W - 40 * S);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(1.25, 1.25 * H / W, 1);
  return sp;
}

function makeDomLabel(text, accent) {
  const el = document.createElement('div'); el.className = 'lab'; el.textContent = text;
  el.style.borderColor = accent || '#6ff3e0';
  $('labels').appendChild(el);
  return { el, opacity: 1, visible: true, get material() { return this; } };
}
const _lv = new THREE.Vector3();
function placeLabels() {
  const w = window.innerWidth, h = window.innerHeight;
  chars.forEach(c => {
    if (!c || !c.label || !c.label.el || !c.slot) return;
    const L = c.label;
    const show = state.mode === 'gallery' && c.root.visible;
    L.el.style.opacity = show ? L.opacity : 0;
    L.el.style.visibility = show ? 'visible' : 'hidden';
    if (!show) return;
    _lv.set(c.root.position.x, -0.02, c.root.position.z + 0.58).project(camera);
    const x = (_lv.x * 0.5 + 0.5) * w, y = (-_lv.y * 0.5 + 0.5) * h + 4;
    L.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 0)`;
    L.el.style.display = _lv.z < 1 ? '' : 'none';
  });
}

// bounds over visible meshes only (ignore hidden pooled FX meshes some characters keep around)
const _bb = new THREE.Box3();
function visibleBox(root) {
  const box = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverseVisible(o => {
    if (!o.isMesh || !o.geometry) return;
    if (o.material && o.material.isMeshBasicMaterial && o.material.side === THREE.BackSide && o.parent && o.parent.isMesh) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    _bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    box.union(_bb);
  });
  return box;
}

function placeholder(name) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.4, 8, 24), new THREE.MeshToonMaterial({ color: 0x2c5a63, gradientMap: grad, transparent: true, opacity: 0.75 }));
  m.position.y = 0.5; g.add(m);
  return { group: g, update() {}, trigger() {}, name, accent: '#6b8f96', placeholder: true };
}

// fade others out in close-up
function setFade(c, a) {
  if (c.fadeA === a) return; c.fadeA = a;
  if (!c.fadeMats) {
    const map = new Map();
    c.root.traverse(o => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (!map.has(m)) map.set(m, { t: m.transparent, o: m.opacity, d: m.depthWrite }); }); });
    c.fadeMats = map;
  }
  c.fadeMats.forEach((orig, m) => {
    if (a >= 0.999) { m.transparent = orig.t; m.opacity = orig.o; m.depthWrite = orig.d; }
    else { m.transparent = true; m.opacity = orig.o * a; m.depthWrite = orig.d && a > 0.6; }
    m.needsUpdate = true;
  });
}

// ---------------- characters ----------------
const chars = [];
async function loadAll() {
  const bust = Date.now();
  await Promise.all(ROSTER.map(async ([id, fallbackName], i) => {
    let api = null, err = null;
    try {
      const mod = await import('./characters/' + id + '.js?v=' + bust);
      const create = mod.default;
      if (typeof create !== 'function') throw new Error('no default export function');
      api = create(ctx);
      if (!api || !api.group) throw new Error('create() did not return {group}');
    } catch (e) { err = e; api = null; }
    const missing = !!err;
    if (missing) { api = placeholder(fallbackName); console.warn('[' + id + '] unavailable:', err && err.message); }
    const ch = { id, i, api, missing, error: err ? String(err.message || err) : null, name: api.name || fallbackName, accent: api.accent || '#6ff3e0' };
    const holder = new THREE.Group();
    api.group.updateMatrixWorld(true);
    let box = visibleBox(api.group);
    let size = box.getSize(new THREE.Vector3());
    ch.rawHeight = size.y;
    const fit = new THREE.Group();
    fit.add(api.group); holder.add(fit);
    if (size.y > 1e-4) {
      const s = 1 / size.y;
      fit.scale.setScalar(s);
      fit.position.set(-(box.min.x + box.max.x) / 2 * s, -box.min.y * s, -(box.min.z + box.max.z) / 2 * s);
    }
    holder.updateMatrixWorld(true);
    box = visibleBox(holder); size = box.getSize(new THREE.Vector3());
    ch.size = size;
    ch.tris = 0;
    holder.traverse(o => {
      if (o.isMesh && o.geometry) {
        const ix = o.geometry.index;
        ch.tris += (ix ? ix.count : o.geometry.attributes.position.count) / 3;
        const isOutline = o.material && o.material.isMeshBasicMaterial && o.material.side === THREE.BackSide;
        if (!isOutline && !o.isSprite) { o.castShadow = true; o.receiveShadow = true; }
      }
    });
    ch.holder = holder;
    ch.disc = makeDisc(ch.accent);
    ch.label = makeDomLabel(missing ? ch.name + ' (soon)' : ch.name, ch.accent);

    const root = new THREE.Group();
    root.add(holder); root.add(ch.disc);
    scene.add(root);
    ch.root = root;
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(Math.max(size.x, 0.6) * 1.05, 1.12, Math.max(size.z, 0.6) * 1.05), new THREE.MeshBasicMaterial({ visible: false }));
    proxy.position.y = 0.53; root.add(proxy); ch.proxy = proxy;
    ch.trigCount = 0;
    chars[i] = ch;
  }));
}

function layoutGallery() {
  const portrait = camera.aspect < 0.85;
  const sx = portrait ? 1.45 : 2.0, sz = portrait ? 2.5 : 2.6;
  chars.forEach((c, k) => {
    const r = Math.floor(k / 3), col = k % 3;
    const x = (col - 1) * sx;
    const z = (r - 1) * sz + (col === 1 ? -0.2 : 0.14);
    c.slot = new THREE.Vector3(x, 0, z);
    c.slotRot = -x * 0.07;
  });
}

// ---------------- camera ----------------
const cam = { fromPos: new THREE.Vector3(), fromTgt: new THREE.Vector3(), toPos: new THREE.Vector3(), toTgt: new THREE.Vector3(), t: 1, dur: 1.1 };
const state = { mode: 'gallery', sel: -1, time: 0, frozen: false, orbited: false };

function galleryCamera() {
  const aspect = camera.aspect, tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tanH = tanV * aspect;
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  chars.forEach(c => { minX = Math.min(minX, c.slot.x - 0.75); maxX = Math.max(maxX, c.slot.x + 0.75); minZ = Math.min(minZ, c.slot.z - 0.7); maxZ = Math.max(maxZ, c.slot.z + 1.5); });
  const w = maxX - minX, d = maxZ - minZ;
  const dist = Math.max(2.3 / 2 / tanV, w / 2 / tanH) * 1.04 + d * 0.5;
  const dir = new THREE.Vector3(0, 0.62, 1).normalize();
  const tgt = new THREE.Vector3(0, 0.3, (minZ + maxZ) / 2 + 0.1);
  return { tgt, pos: tgt.clone().add(dir.multiplyScalar(dist)) };
}
function focusCamera(c) {
  const aspect = camera.aspect, tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), tanH = tanV * aspect;
  const W = Math.max(c.size.x, c.size.z, 0.7);
  let dist;
  if (aspect < 0.8) { const wantH = 2.5; dist = Math.max(wantH / 2 / tanV, (W * 1.1) / 2 / tanH) * 1.05; }
  else dist = Math.max(2.35, Math.max(1.6 / 2 / tanV, (W * 1.15 + 0.2) / 2 / tanH) * 1.1);
  const ty = 0.5;
  
  const dir = new THREE.Vector3(0.32, 0.22, 1).normalize();
  const tgt = new THREE.Vector3(c.slot.x, ty, c.slot.z);
  return { tgt, pos: tgt.clone().add(dir.multiplyScalar(dist)) };
}
function flyTo(goal, dur = 1.1) {
  cam.fromPos.copy(camera.position); cam.fromTgt.copy(controls.target);
  cam.toPos.copy(goal.pos); cam.toTgt.copy(goal.tgt);
  cam.t = 0; cam.dur = dur; controls.enabled = false;
}
function applyCam(goal) { camera.position.copy(goal.pos); controls.target.copy(goal.tgt); controls.update(); cam.t = 1; }

function focus(i) {
  if (i < 0 || !chars[i]) return;
  state.mode = 'focus'; state.sel = i;
  flyTo(focusCamera(chars[i]), 1.0);
  updateUI();
}
function unfocus() {
  state.mode = 'gallery';
  flyTo(galleryCamera(), 1.0);
  updateUI();
}
function updateUI() {
  const f = state.mode === 'focus';
  $('back').style.display = f ? 'block' : 'none';
  const t = $('title');
  t.textContent = f && chars[state.sel] ? chars[state.sel].name : '';
  t.style.opacity = f ? 1 : 0;
}
$('back').onclick = () => unfocus();

// ---------------- picking ----------------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(ev) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hits = ray.intersectObjects(chars.map(c => c.proxy), false);
  if (!hits.length) return null;
  return chars.find(c => c.proxy === hits[0].object) || null;
}
function safeTrigger(c) {
  if (!c || c.missing) return;
  try { if (c.api.trigger) c.api.trigger(); c.trigCount++; } catch (e) { console.warn('[' + c.id + '] trigger error', e); c.triggerError = String(e.message || e); }
}
let down = null;
canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dtm = performance.now() - down.t; down = null;
  if (moved > 8 || dtm > 600) return;
  const c = pick(e);
  if (!c) { if (state.mode === 'focus') unfocus(); return; }
  $('hint').classList.add('gone');
  safeTrigger(c);
  if (state.mode === 'gallery') focus(c.i);
  else if (state.sel !== c.i) focus(c.i);
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' || e.buttons) return;
  canvas.style.cursor = pick(e) ? 'pointer' : (state.mode === 'focus' ? 'grab' : 'default');
});
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') unfocus();
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const d = e.key === 'ArrowRight' ? 1 : -1;
    const n = chars.length; const cur = state.mode === 'focus' ? state.sel : -1;
    focus(((cur + d) % n + n) % n);
  }
  if (e.key === ' ' && state.mode === 'focus') { e.preventDefault(); safeTrigger(chars[state.sel]); }
});

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  layoutGallery();
  if (state.mode === 'gallery') { if (cam.t >= 1) applyCam(galleryCamera()); else flyTo(galleryCamera(), 0.6); }
  else if (cam.t >= 1 && !state.orbited) applyCam(focusCamera(chars[state.sel]));
}
window.addEventListener('resize', resize);
controls.addEventListener('start', () => { state.orbited = true; });

// ---------------- loop ----------------
let last = performance.now();
function update(dt) {
  state.time += dt; const t = state.time;
  chars.forEach(c => {
    if (!c || !c.slot) return;
    c.root.position.lerp(c.slot, 1 - Math.exp(-6 * dt));
    const wantRot = state.mode === 'focus' && state.sel === c.i ? 0 : c.slotRot;
    c.root.rotation.y += (wantRot - c.root.rotation.y) * (1 - Math.exp(-5 * dt));
    const dim = state.mode === 'focus' && state.sel !== c.i;
    c.root.visible = !dim;
    try { if (c.api.update) c.api.update(t, dt); } catch (e) { if (!c.updateError) { c.updateError = String(e.message || e); console.warn('[' + c.id + '] update error', e); } }
  });
  if (cam.t < 1) {
    cam.t = Math.min(1, cam.t + dt / cam.dur);
    const e = easeInOut(cam.t);
    camera.position.lerpVectors(cam.fromPos, cam.toPos, e);
    controls.target.lerpVectors(cam.fromTgt, cam.toTgt, e);
    if (cam.t >= 1) { controls.enabled = state.mode === 'focus'; state.orbited = false; }
  }
  if (controls.enabled) controls.update();
}
function render() { renderer.render(scene, camera); placeLabels(); }
function frame(now) {
  requestAnimationFrame(frame);
  if (state.frozen) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); render();
  if (!window.DONE && state.time > 1.0) window.DONE = true;
}

Object.assign(window, {
  __focus: (id) => { const i = chars.findIndex(c => c.id === id); focus(i); },
  __gallery: () => unfocus(),
  __trigger: (id) => { const c = chars.find(c => c.id === id); safeTrigger(c); },
  __freeze: () => { state.frozen = true; },
  __step: (sec) => { for (let s = 0; s < sec - 1e-6; s += 1 / 60) update(Math.min(1 / 60, sec - s)); render(); },
  __report: () => chars.map(c => ({ id: c.id, name: c.name, missing: c.missing, error: c.error, updateError: c.updateError || null, triggerError: c.triggerError || null, rawHeight: +c.rawHeight.toFixed(3), size: c.size.toArray().map(v => +v.toFixed(2)), tris: Math.round(c.tris), triggers: c.trigCount })),
  __state: () => ({ mode: state.mode, sel: state.sel }),
});

async function boot() {
  resize();
  await loadAll();
  layoutGallery();
  chars.forEach(c => { c.root.position.copy(c.slot); c.root.rotation.y = c.slotRot; });
  resize();
  applyCam(galleryCamera());
  if (params.get('focus')) {
    const i = chars.findIndex(c => c.id === params.get('focus'));
    if (i >= 0) { state.mode = 'focus'; state.sel = i; applyCam(focusCamera(chars[i])); controls.enabled = true; }
  }
  updateUI();
  $('loading').classList.add('gone');
  if (params.has('freeze')) {
    state.frozen = true;
    window.__step(parseFloat(params.get('warm') || '1.5'));
    if (params.get('trigger')) { const tg = params.get('trigger'); chars.forEach(c => { if (tg === 'all' || c.id === tg) safeTrigger(c); }); window.__step(parseFloat(params.get('at') || '0.6')); }
    if (state.mode === 'gallery') applyCam(galleryCamera()); else applyCam(focusCamera(chars[state.sel]));
    render();
    window.DONE = true;
  }
}
boot().catch(e => { console.error(e); $('loading').querySelector('span').textContent = 'Failed to start: ' + e.message; });
requestAnimationFrame(frame);
