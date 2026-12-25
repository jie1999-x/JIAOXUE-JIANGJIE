// 正方体截面 · 数学模型（棱长 2，中心在原点，y 轴竖直向上）
export const VERTICES = [
  { name: 'A',  p: [-1, -1,  1] },
  { name: 'B',  p: [ 1, -1,  1] },
  { name: 'C',  p: [ 1, -1, -1] },
  { name: 'D',  p: [-1, -1, -1] },
  { name: 'A₁', p: [-1,  1,  1] },
  { name: 'B₁', p: [ 1,  1,  1] },
  { name: 'C₁', p: [ 1,  1, -1] },
  { name: 'D₁', p: [-1,  1, -1] },
];

export const EDGES = [
  [0, 1], [1, 2], [2, 3], [3, 0],
  [4, 5], [5, 6], [6, 7], [7, 4],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

// 六条棱的中点（共面 x + y + z = 0），按环绕顺序 E F H I J G
export const HEX = [
  { name: 'E', edge: 'AB',   p: [ 0, -1,  1] },
  { name: 'F', edge: 'BC',   p: [ 1, -1,  0] },
  { name: 'H', edge: 'CC₁',  p: [ 1,  0, -1] },
  { name: 'I', edge: 'C₁D₁', p: [ 0,  1, -1] },
  { name: 'J', edge: 'D₁A₁', p: [-1,  1,  0] },
  { name: 'G', edge: 'AA₁',  p: [-1,  0,  1] },
];

export const GIVEN = ['E', 'F', 'G'];

export const SECTION = {
  edge: Math.SQRT2,
  apothem: Math.sqrt(6) / 2,
  area: 3 * Math.sqrt(3),
  normal: [1, 1, 1],
};

export const SPHERE = { radius: Math.sqrt(3) };

export const O = [0, 0, 0];

export function lerp(a, b, t) { return a + (b - a) * t; }
export function clamp01(x) { return Math.max(0, Math.min(1, x)); }
export function ramp(t, a, b) { return clamp01((t - a) / (b - a)); }
export function ease(x) { const t = clamp01(x); return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
