import * as THREE from 'three';
import { buildScene } from './scene.js';
import { TOTAL, SUBS, SOLVE } from './script.js';
import { clamp01, ramp, ease } from './geometry.js';

const W = 1440, H = 1080;
const canvas = document.getElementById('c3d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.setClearAlpha(0);
renderer.outputEncoding = THREE.sRGBEncoding;

const sceneObj = buildScene(renderer);

const $ = id => document.getElementById(id);
const labLayer = $('labLayer');

function project(vec) {
  const p = vec.clone().project(sceneObj.camera);
  return { x: (p.x + 1) / 2 * W, y: (-p.y + 1) / 2 * H, behind: p.z > 1 };
}

// ---------- 三维状态 ----------
function state(t) {
  const grow = clamp01((t - 1.70) / (2.68 - 1.70));
  const vert = ramp(t, 2.55, 3.35);

  const pts = new Array(6).fill(0);
  pts[0] = ramp(t, 3.20, 3.40);            // E
  pts[1] = ramp(t, 3.45, 3.65);            // F
  pts[5] = ramp(t, 3.70, 3.90);            // G
  pts[2] = ramp(t, 5.38, 5.58);            // H
  pts[3] = ramp(t, 5.72, 5.92);            // I
  pts[4] = ramp(t, 5.96, 6.16);            // J

  const edges = new Array(6).fill(0);
  edges[0] = ramp(t, 3.78, 4.38);          // E→F
  edges[1] = ramp(t, 4.40, 5.00);          // F→H
  edges[5] = ramp(t, 5.00, 5.30);          // G→E
  edges[2] = ramp(t, 5.40, 5.72);          // H→I
  edges[3] = ramp(t, 5.74, 6.02);          // I→J
  edges[4] = ramp(t, 6.04, 6.20);          // J→G

  const fill = ease(ramp(t, 6.16, 6.72));
  const db1 = ease(ramp(t, 10.11, 10.85));
  const sphere = ease(ramp(t, 11.05, 12.25));

  const rotY = -0.20 + t * 0.016 + Math.max(0, t - 8.4) * 0.030;

  return {
    grow, vert, pts, edges, fill, db1, sphere, rotY, pulse: t,
    spinY: manual.spin ? manual.spinY : rotY,
    spinX: manual.spin ? manual.spinX : 0,
    cutD: manual.cut ? manual.cutD : null,
    cutProg: manual.cut ? 1 : 0,
    hideHex: manual.cut,
  };
}

// ---------- 标签 ----------
// 偏移量按 31px 字号重算，保证字母压在棱外侧、不糊在线上
const VLAB = [
  ['A', 'A', -34, 30], ['B', 'B', 34, 28], ['C', 'C', 38, -16], ['D', 'D', -38, -18],
  ['A1', 'A₁', -18, 30], ['B1', 'B₁', 12, -36], ['C1', 'C₁', 34, -22], ['D1', 'D₁', -28, -32],
];
const MLAB = ['E', 'F', 'H', 'I', 'J', 'G'];
const MOFF = [[-36, 28], [34, 26], [36, -22], [26, -32], [-46, -34], [-36, 28]];

// 讲到谁，谁点亮：顶点刚立起时闪一下，DB₁ 那一段让 D、B₁ 常亮
const HOT = [
  ['E', 3.30, 3.92], ['F', 3.56, 4.16], ['G', 3.82, 4.42],
  ['H', 5.48, 6.04], ['I', 5.82, 6.38], ['J', 6.06, 6.60],
  ['D', 10.22, 12.05], ['B1', 10.22, 12.05],
];
function hotOf(key, t) {
  let h = 0;
  for (const [k, a, b] of HOT) {
    if (k !== key) continue;
    h = Math.max(h, Math.min(ramp(t, a, a + 0.14), 1 - ramp(t, b - 0.20, b)));
  }
  return clamp01(h);
}

function mkLab(cls, html, x, y, op, hot) {
  const el = document.createElement('div');
  el.className = 'lab ' + cls + (hot ? ' hot' : '');
  el.innerHTML = html;
  el.style.left = Math.max(20, Math.min(1420, x)) + 'px';
  el.style.top = Math.max(18, Math.min(1062, y)) + 'px';
  el.style.opacity = op;
  labLayer.appendChild(el);
  return el;
}

// 立方体在画面里的占位（实测投影包围盒），结论贴片不许压上去
const MODEL_BOX = { x0: 24, y0: 220, x1: 438, y1: 660 };

function mkChip(html, x, y, op) {
  const el = mkLab('chip', html, x, y, op);
  const w = el.offsetWidth, h = el.offsetHeight;
  let cx = x;
  const hit = px => px + w / 2 > MODEL_BOX.x0 - 14 && px - w / 2 < MODEL_BOX.x1 + 14 &&
                     y + h / 2 > MODEL_BOX.y0 - 14 && y - h / 2 < MODEL_BOX.y1 + 14;
  if (hit(cx)) {
    if (MODEL_BOX.x1 + 18 + w / 2 < 985) cx = MODEL_BOX.x1 + 18 + w / 2;
    else if (MODEL_BOX.x0 - 18 - w / 2 > 22) cx = MODEL_BOX.x0 - 18 - w / 2;
  }
  el.style.left = Math.max(22, Math.min(985, cx)) + 'px';
  return el;
}

function drawLabels(t, s) {
  labLayer.innerHTML = '';
  const bp = sceneObj.base || { x: 0, z: 0 };
  const A = {};
  for (const k in sceneObj.anchors) A[k] = sceneObj.anchors[k].clone().add(new THREE.Vector3(bp.x, 0, bp.z));

  if (s.vert > 0.02) {
    VLAB.forEach(([key, txt, dx, dy], i) => {
      const op = clamp01(s.vert * 9 - i * 0.5) * 0.95;
      if (op <= 0.02) return;
      const p = project(A[key]);
      if (p.behind) return;
      mkLab('pt', txt, p.x + dx, p.y + dy, op, hotOf(key, t) > 0.5);
    });
  }

  MLAB.forEach((key, i) => {
    if (s.pts[i] < 0.05) return;
    const p = project(A[key]);
    if (p.behind) return;
    mkLab('pt', key, p.x + MOFF[i][0], p.y + MOFF[i][1], s.pts[i], hotOf(key, t) > 0.5);
  });

  const areaOp = ramp(t, 9.13, 9.45);
  if (areaOp > 0.02) {
    const c = project(A.O);
    mkChip('截面积 <b>= 3√3</b>', c.x, 500, areaOp);
  }

  const dOp = ramp(t, 10.55, 10.95);
  if (dOp > 0.02) {
    const p = project(A.midDB1);
    mkChip('DB₁ ⊥ 平面 EFG', p.x + 150, 380, dOp);
  }

  const sOp = ramp(t, 11.55, 11.95);
  if (sOp > 0.02) {
    mkChip('外接球 <b>R = √3</b>', 0, 300, sOp);
  }

  const cOp = ramp(t, 12.07, 12.35);
  if (cOp > 0.02) {
    // 切片提示已由字幕承担，不再叠一个贴片压在字幕上
  }
}

// ---------- 覆盖层 ----------
function drawPaper(t) {
  const paper = $('paper');
  const k = ease(ramp(t, 1.10, 1.72));
  const sc = 1 - 0.295 * k;
  const dx = k * 40;
  const dy = k * 32;
  paper.style.transformOrigin = '0 0';
  paper.style.transform = `translate(${dx}px, ${dy}px) rotate(-1.15deg) scale(${sc})`;

  const g = clamp01((t - 1.70) / (2.68 - 1.70));
  // 卷面在模型立起来后淡成底纹：保住"这是一张卷子"，同时让顶点字母不压在试卷文字上
  const vk = ramp(t, 2.50, 3.35);
  $('veil').style.opacity = 0.94 * vk;
  const shk = clamp01((g - 0.02) / 0.4);
  const sh = $('shadow'), gl = $('glow');
  sh.style.opacity = shk * 0.95 * (1 - 0.22 * clamp01(g));
  sh.style.transform = `scale(${0.52 + 0.56 * g}, ${0.46 + 0.62 * g})`;
  gl.style.opacity = clamp01(g / 0.10) * (1 - clamp01((g - 0.18) / 0.34)) * 0.95;
  gl.style.transform = `scale(${0.66 + 0.5 * clamp01(g / 0.4)})`;

  const hi = ramp(t, 1.05, 1.45);
  const t18 = $('tag18');
  t18.style.transform = `translate(-50%,-50%) scale(${1 + 0.10 * hi})`;
  t18.style.filter = hi > 0.5 ? 'drop-shadow(0 0 14px rgba(255,196,60,.85))' : 'none';
  t18.style.opacity = 1 - 0.92 * ramp(t, 2.55, 3.30);
  const tf = Math.max(0.55 * hi, 0.94 * ramp(t, 2.50, 3.30));
  ['tag19', 'tag20', 'tag21'].forEach(id => { $(id).style.opacity = 1 - tf; });
}

function drawPanel(t) {
  const k = ease(ramp(t, 1.14, 1.74));
  const panel = $('panel');
  panel.style.opacity = Math.min(1, k * 2.4);
  panel.style.transform = `translateX(${(1 - k) * 60}px)`;

  const tk = ease(ramp(t, 1.20, 1.80));
  const tools = $('tools');
  tools.style.opacity = Math.min(1, tk * 2.4);
  tools.style.transform = `translateY(${(1 - tk) * 30}px)`;

  const bk = ease(ramp(t, 1.16, 1.68));
  $('topbar').style.opacity = 1 - 0.35 * bk;
}

function drawSubs(t) {
  const sub = $('sub');
  let cur = null;
  for (const s of SUBS) if (t >= s.t0 && t < s.t1) cur = s;
  if (!cur) { sub.style.opacity = 0; return; }
  const inK = ramp(t, cur.t0, cur.t0 + 0.22);
  const outK = 1 - ramp(t, cur.t1 - 0.16, cur.t1);
  sub.style.opacity = Math.min(inK, outK);
  $('sn').textContent = cur.no;
  $('st').innerHTML = cur.text;
}

function drawSolve(t) {
  const shown = SOLVE.filter(s => t >= s.t);
  let html = '';
  shown.forEach((s, i) => {
    const isLast = i === shown.length - 1;
    const op = isLast ? ramp(t, s.t, s.t + 0.25) : 0.96;
    html += `<div class="sec" style="opacity:${op}">`;
    html += `<div class="h"><span class="num">${'一二三四五'[i]}、</span>${s.head.replace(/^[一二三四五]、/, '')}</div>`;
    s.lines.forEach(l => { html += `<div class="c">· ${l}</div>`; });
    html += `</div>`;
  });
  $('dbody').innerHTML = html;
}

function drawProgress(t) {
  const p = clamp01(t / TOTAL);
  $('pfill').style.width = (p * 100) + '%';
  $('pknob').style.left = (p * 100) + '%';
  $('ptime').textContent = t.toFixed(2) + ' / 12 秒';
}

function render(t) {
  const s = state(t);
  sceneObj.update(s);
  drawPaper(t);
  drawPanel(t);
  drawSubs(t);
  drawSolve(t);
  drawLabels(t, s);
  drawProgress(t);
  renderer.render(sceneObj.scene, sceneObj.camera);
}

// ---------- 交互 ----------
const manual = { spin: false, spinY: 0, spinX: 0, cut: false, cutD: 0 };
let curT = 0;
let playing = false;
let lastTs = 0;

function redraw() { render(curT); }

function fitCanvas() {
  const st = document.getElementById('stage');
  const s = Math.min(window.innerWidth / 1440, window.innerHeight / 1080);
  st.style.transform = `scale(${s})`;
  st.style.position = 'absolute';
  st.style.left = (window.innerWidth - 1440 * s) / 2 + 'px';
  st.style.top = (window.innerHeight - 1080 * s) / 2 + 'px';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

// 拖拽旋转
const cvs = $('c3d');
cvs.style.pointerEvents = 'auto';
cvs.style.touchAction = 'none';
let dragging = false, lx = 0, ly = 0;
cvs.addEventListener('pointerdown', e => {
  dragging = true; lx = e.clientX; ly = e.clientY;
  if (!manual.spin) { manual.spin = true; manual.spinY = state(curT).rotY; manual.spinX = 0; }
  cvs.setPointerCapture(e.pointerId);
});
cvs.addEventListener('pointermove', e => {
  if (!dragging) return;
  manual.spinY += (e.clientX - lx) * 0.009;
  manual.spinX = Math.max(-0.45, Math.min(0.45, manual.spinX + (e.clientY - ly) * 0.006));
  lx = e.clientX; ly = e.clientY;
  redraw();
});
cvs.addEventListener('pointerup', () => { dragging = false; });
cvs.addEventListener('pointercancel', () => { dragging = false; });

// 播放 / 暂停
function startPlay() {
  if (curT >= TOTAL - 0.05) curT = 0;
  playing = true; lastTs = 0;
  $('tplay').textContent = '❚❚';
  requestAnimationFrame(tick);
}
function stopPlay() { playing = false; $('tplay').textContent = '▶'; }
function tick(ts) {
  if (!playing) return;
  if (!lastTs) lastTs = ts;
  const dt = (ts - lastTs) / 1000;
  lastTs = ts;
  curT = Math.min(TOTAL, curT + dt);
  render(curT);
  if (curT >= TOTAL) { stopPlay(); return; }
  requestAnimationFrame(tick);
}
$('tplay').textContent = '▶';
$('tplay').addEventListener('click', () => { playing ? stopPlay() : startPlay(); });
$('tag18').addEventListener('click', () => { curT = 1.15; manual.spin = false; manual.cut = false; redraw(); });
$('tnarr').addEventListener('click', () => { curT = 0; startPlay(); });
$('tcut').addEventListener('click', () => {
  manual.cut = !manual.cut;
  $('tcut').classList.toggle('on', manual.cut);
  $('tprog').style.display = manual.cut ? 'none' : 'flex';
  $('dprog').style.display = manual.cut ? 'flex' : 'none';
  redraw();
});
$('dinput').addEventListener('input', e => {
  manual.cutD = parseFloat(e.target.value);
  $('dval').textContent = 'd = ' + manual.cutD.toFixed(2);
  redraw();
});
$('treset').addEventListener('click', () => {
  stopPlay(); curT = 0;
  manual.spin = false; manual.cut = false; manual.cutD = 0;
  $('tcut').classList.remove('on');
  $('tprog').style.display = 'flex';
  $('dprog').style.display = 'none';
  $('dinput').value = 0; $('dval').textContent = 'd = 0.00';
  redraw();
});

window.__scene = sceneObj;
window.__ready = true;
window.__total = () => TOTAL;
window.__seek = (sec) => { curT = sec; render(sec); };

render(0);
