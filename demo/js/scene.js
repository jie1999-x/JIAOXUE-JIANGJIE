import * as THREE from 'three';
import { VERTICES, EDGES, HEX, SPHERE, clamp01 } from './geometry.js';

const GOLD = 0x0a6a77;
const GOLD_HI = 0x22c6c0;
const HEX_FILL = 0x0a7a86;
const DOT = 0xe9fffc;
const MDOT = 0x64f0e2;

const BASE = { x: -3.93, z: -0.412 };
export function buildScene(renderer) {
  const W = 1440, H = 1080;
  const scene = new THREE.Scene();
  scene.background = null;

  const camera = new THREE.PerspectiveCamera(15, W / H, 0.1, 300);
  camera.position.set(4.84, 13.60, 27.40);
  camera.lookAt(0, -0.34, 0);

  const spin = new THREE.Group();
  scene.add(spin);
  const root = new THREE.Group();
  spin.add(root);

  // —— 平面切片 d：平面 x+y+z=d 与立方体求交 ——
  const PLANE_N = new THREE.Vector3(1, 1, 1).normalize();
  const cutMat = new THREE.MeshBasicMaterial({
    color: 0x2ad6c8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
  });
  const cutMesh = new THREE.Mesh(new THREE.BufferGeometry(), cutMat);
  cutMesh.renderOrder = 8;
  root.add(cutMesh);

  const cutEdgeMat = new THREE.MeshBasicMaterial({
    color: 0x5df2e0, transparent: true, opacity: 0, depthWrite: false,
  });
  const cutEdgeGroup = new THREE.Group();
  root.add(cutEdgeGroup);

  function sectionPolygon(d) {
    const pts = [];
    const f = p => p.x + p.y + p.z - d;
    const cube = [];
    for (let x = -1; x <= 1; x += 2)
      for (let y = -1; y <= 1; y += 2)
        for (let z = -1; z <= 1; z += 2) cube.push(new THREE.Vector3(x, y, z));
    const seen = new Set();
    const key = p => `${p.x.toFixed(4)},${p.y.toFixed(4)},${p.z.toFixed(4)}`;
    const addP = p => { const k = key(p); if (!seen.has(k)) { seen.add(k); pts.push(p); } };

    const edges = [];
    cube.forEach((a, i) => cube.forEach((b, j) => {
      if (j <= i) return;
      const diff = [a.x - b.x, a.y - b.y, a.z - b.z].filter(v => Math.abs(v) > 0).length;
      if (diff === 1) edges.push([a, b]);
    }));
    edges.forEach(([a, b]) => {
      const fa = f(a), fb = f(b);
      if (Math.abs(fa) < 1e-9) { addP(a.clone()); return; }
      if (Math.abs(fb) < 1e-9) { addP(b.clone()); return; }
      if (fa * fb < 0) { const t = fa / (fa - fb); addP(a.clone().lerp(b, t)); }
    });
    if (pts.length < 3) return pts;

    // 以质心为原点、法向为轴排序
    const c = new THREE.Vector3();
    pts.forEach(p => c.add(p));
    c.multiplyScalar(1 / pts.length);
    let u = new THREE.Vector3(1, -1, 0).cross(PLANE_N);
    if (u.lengthSq() < 1e-6) u = new THREE.Vector3(1, 0, 0).cross(PLANE_N);
    u.normalize();
    const v = new THREE.Vector3().crossVectors(PLANE_N, u).normalize();
    pts.sort((p, q) => {
      const a1 = Math.atan2(p.clone().sub(c).dot(v), p.clone().sub(c).dot(u));
      const a2 = Math.atan2(q.clone().sub(c).dot(v), q.clone().sub(c).dot(u));
      return a1 - a2;
    });
    return pts;
  }

  let cutCache = { d: null, n: 0 };
  function setCut(d, progress) {
    cutMat.opacity = progress * 0.42;
    cutEdgeMat.opacity = progress * 0.95;
    cutMesh.visible = progress > 0.02;
    cutEdgeGroup.visible = progress > 0.02;
    if (cutCache.d !== d) {
      cutCache.d = d;
      const pts = sectionPolygon(d);
      cutCache.n = pts.length;
      cutEdgeGroup.clear();
      if (pts.length >= 3) {
        const positions = [];
        for (let i = 1; i < pts.length - 1; i++) {
          positions.push(...pts[0].toArray(), ...pts[i].toArray(), ...pts[i + 1].toArray());
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        g.computeVertexNormals();
        cutMesh.geometry.dispose();
        cutMesh.geometry = g;
        const linePts = [];
        for (let i = 0; i < pts.length; i++) {
          const b = pts[(i + 1) % pts.length];
          linePts.push(tube(pts[i], b, 0.026, cutEdgeMat, false));
        }
        linePts.forEach(m => { m.renderOrder = 12; cutEdgeGroup.add(m); });
      } else {
        cutMesh.geometry.dispose();
        cutMesh.geometry = new THREE.BufferGeometry();
      }
    }
    return cutCache.n;
  }

  const v = VERTICES.map(x => new THREE.Vector3(...x.p));

  // 立方体棱（有宽度，才立得起来）
  const edgeMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false });
  const edgeGroup = new THREE.Group();
  root.add(edgeGroup);
  const UNIT_Y = new THREE.Vector3(0, 1, 0);
  function tube(a, b, r, mat, fromStart) {
    const dir = b.clone().sub(a);
    const len = dir.length();
    const geo = new THREE.CylinderGeometry(r, r, len, 7, 1, false);
    if (fromStart) geo.translate(0, len / 2, 0);
    const m = new THREE.Mesh(geo, mat);
    if (fromStart) m.position.copy(a);
    else m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UNIT_Y, dir.normalize());
    return m;
  }
  const edgeTubes = [];
  EDGES.forEach(([a, b], idx) => {
    const kind = idx < 4 ? 'bottom' : idx < 8 ? 'top' : 'vert';
    const mat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false });
    const m = tube(v[a], v[b], 0.0212, mat, kind === "vert");
    m.renderOrder = 11;
    edgeGroup.add(m);
    edgeTubes.push({ mesh: m, mat, kind, i: idx < 4 ? idx : idx < 8 ? idx - 4 : idx - 8 });
  });

  const vDotGeo = new THREE.SphereGeometry(0.045, 14, 14);
  const vDots = v.map(p => {
    const m = new THREE.MeshBasicMaterial({ color: DOT, transparent: true, opacity: 0 });
    const d = new THREE.Mesh(vDotGeo, m); d.position.copy(p); d.renderOrder = 12; root.add(d);
    return { mesh: d, mat: m };
  });

  // 截面正六边形
  const hPts = HEX.map(x => new THREE.Vector3(...x.p));
  const hexGroup = new THREE.Group();
  root.add(hexGroup);

  const hexGeo = new THREE.BufferGeometry().setFromPoints(hPts);
  hexGeo.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
  const hexMat = new THREE.MeshBasicMaterial({
    color: HEX_FILL, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
  });
  const hexMesh = new THREE.Mesh(hexGeo, hexMat);
  hexMesh.renderOrder = 8;
  hexGroup.add(hexMesh);

  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xa8f7ef, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false,
  });
  const hexGlow = new THREE.Mesh(hexGeo.clone(), glowMat);
  hexGlow.scale.setScalar(1.14);
  hexGlow.renderOrder = 7;
  hexGroup.add(hexGlow);

  // 六条边（管状，可逐条生长）
  const hexEdges = [];
  for (let i = 0; i < 6; i++) {
    const a = hPts[i], b = hPts[(i + 1) % 6];
    const m = new THREE.MeshBasicMaterial({ color: GOLD_HI, transparent: true, opacity: 0, depthWrite: false });
    const mesh = tube(a, b, 0.0325, m, true);
    mesh.renderOrder = 9;
    hexGroup.add(mesh);
    hexEdges.push({ mesh, mat: m, a, b });
  }

  // 中点圆点
  const mDotGeo = new THREE.SphereGeometry(0.056, 14, 14);
  const mDots = hPts.map(p => {
    const m = new THREE.MeshBasicMaterial({ color: MDOT, transparent: true, opacity: 0 });
    const d = new THREE.Mesh(mDotGeo, m); d.position.copy(p); d.renderOrder = 12; hexGroup.add(d);
    return { mesh: d, mat: m };
  });

  // 对角线 DB₁
  const D = v[3], B1 = v[5];
  const dMat = new THREE.MeshBasicMaterial({ color: 0xff5f7a, transparent: true, opacity: 0, depthWrite: false });
  const dashGroup = new THREE.Group();
  root.add(dashGroup);
  {
    const dir = B1.clone().sub(D);
    const L = dir.length();
    const u = dir.clone().normalize();
    const seg = 0.115, gap = 0.085, r = 0.0135;
    let t0 = 0.06;
    while (t0 < L - 0.04) {
      const a = D.clone().add(u.clone().multiplyScalar(t0));
      const b = D.clone().add(u.clone().multiplyScalar(Math.min(t0 + seg, L - 0.02)));
      const m = tube(a, b, r, dMat, false);
      m.renderOrder = 10;
      dashGroup.add(m);
      t0 += seg + gap;
    }
  }

  // 垂直标记（红色小直角，位于 DB₁ 与截面交界附近）
  const raMat = new THREE.LineBasicMaterial({ color: 0xff6f7f, transparent: true, opacity: 0 });
  const raGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0.10, 0.0, -0.10),
    new THREE.Vector3(0.24, 0.0, -0.24),
    new THREE.Vector3(0.24, 0.14, -0.10),
  ]);
  const raLine = new THREE.Line(raGeo, raMat);
  raLine.renderOrder = 12;
  root.add(raLine);

  // 外接球
  const sphGeo = new THREE.SphereGeometry(SPHERE.radius, 16, 10);
  const sphMat = new THREE.MeshBasicMaterial({
    color: 0x7fe6ff, transparent: true, opacity: 0, wireframe: true, depthWrite: false,
  });
  const sphWire = new THREE.Mesh(sphGeo, sphMat);
  sphWire.renderOrder = 4;
  root.add(sphWire);

  const sphFillMat = new THREE.MeshBasicMaterial({
    color: 0x4fb9e6, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false,
  });
  const sphFill = new THREE.Mesh(sphGeo, sphFillMat);
  sphFill.renderOrder = 3;
  root.add(sphFill);

  function update(s) {
    spin.rotation.y = s.spinY !== undefined ? s.spinY : s.rotY;
    spin.rotation.x = s.spinX || 0;
    if (s.cutD !== undefined && s.cutD !== null) setCut(s.cutD, s.cutProg || 1);
    const g = s.grow;
    const sm = k => { const c = clamp01(k); return c * c * (3 - 2 * c); };
    const eg = g * g * (3 - 2 * g);

    // 整块从纸面鼓起来：极扁贴纸 → 立起 → 弹起 → 落定
    const sy = 0.028 + 0.972 * Math.pow(eg, 2.0);
    const widen = 0.46 + 0.54 * eg + 0.05 * Math.sin(Math.PI * g);
    const lift = 0.34 * Math.sin(Math.PI * clamp01(g)) * sm((g - 0.32) / 0.34);
    root.scale.set(widen, sy, widen);
    root.position.set(BASE.x, (sy - 1) + lift, BASE.z);
    const eOp = Math.min(1, 0.10 + g * 5.5);
    edgeMat.opacity = eOp;
    edgeTubes.forEach(e => { e.mat.opacity = eOp; });
    edgeGroup.visible = g > 0.004;



    vDots.forEach((d, i) => { d.mat.opacity = clamp01(s.vert * 9 - i * 0.55) * 0.95; });
    mDots.forEach((d, i) => { d.mat.opacity = clamp01(s.pts[i]); });

    hexEdges.forEach((e, i) => {
      const k = clamp01(s.edges[i]);
      e.mat.opacity = k > 0.01 ? 0.98 : 0;
      e.mesh.scale.y = Math.max(k, 0.0001);
      e.mesh.visible = k > 0.01;
    });

    hexGroup.visible = !s.hideHex;
    hexMat.opacity = s.fill * (0.30 + 0.04 * Math.sin(s.pulse * 2));
    glowMat.opacity = s.fill * 0.07;
    hexMesh.scale.setScalar(0.84 + 0.16 * s.fill);

    dMat.opacity = s.db1 * 0.98;
    dashGroup.visible = s.db1 > 0.02;
    raMat.opacity = s.db1 * 0.95;

    sphMat.opacity = s.sphere * 0.26;
    sphFillMat.opacity = s.sphere * 0.07;
  }

  const anchors = {
    A: v[0], B: v[1], C: v[2], D: v[3],
    A1: v[4], B1: v[5], C1: v[6], D1: v[7],
    E: hPts[0], F: hPts[1], H: hPts[2], I: hPts[3], J: hPts[4], G: hPts[5],
    O: new THREE.Vector3(0, 0, 0),
    midDB1: D.clone().add(B1).multiplyScalar(0.5),
    topSphere: new THREE.Vector3(0, SPHERE.radius, 0),
    rightSphere: new THREE.Vector3(SPHERE.radius * 0.72, 0, SPHERE.radius * 0.68),
  };

  return { scene, camera, root, spin, update, anchors, renderer, base: BASE, hexEdges, hexMesh, edgeGroup, setCut };
}
