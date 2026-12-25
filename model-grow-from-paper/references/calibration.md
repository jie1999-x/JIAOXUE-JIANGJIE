# 锚点标定

目标：让 3D 模型的**底面中心**在屏幕上落在纸面那张印刷题图的**中心**，误差 ≤2px，且模型立起后不回弹漂移。

## 为什么不能手算

用射线与 `y = -1` 平面求交，得到的世界坐标只对"那个单点"成立。模型的可见轮廓由四个底角组成，四角的世界 x、z 各不相同，透视下它们不共享同一个缩放因子。实测同一 BASE 下：

- 单点反算给出屏幕 (185, 482)
- 四个底角的实际投影中心落在 (236, 467)

差 70px，肉眼一眼看出"没压上"。所以必须用量出来的投影反推，而不是解析反推。

## 标定流程

1. 先把试卷的入场动画跑到生长时刻（`__seek(T0 + 0.2)`），此时 `paper` 的 `translate / rotate / scale` 已应用。
2. 量题图：`document.querySelector('.paper .qfig').getBoundingClientRect()`，取 `left + width/2`、`top + height/2`。
3. 给 `BASE` 一个初值，用 `baseCenterPx()` 量底面中心：

```js
function baseCenterPx() {
  root.updateMatrixWorld(true);
  const p = new THREE.Vector3(0, -1, 0).applyMatrix4(root.matrixWorld);
  const q = p.clone().project(camera);
  return [(q.x + 1) / 2 * W, (-q.y + 1) / 2 * H];
}
```

4. 用数值雅可比迭代（见 SKILL.md 第 3 步），一般 1–2 轮收敛。
5. 把收敛后的 `(x, z)` 写回 `scene.js` 的 `BASE`，重新截图复验。

## 三个易错点

**底面高度**：`root.position.y = (sy - 1) + lift` 里，`lift` 在生长前段必须为 0（或极小），否则底面离纸面，投影也对不上。lift 的起点建议放在 `g > 0.32`。

**题图位置**：如果题图在整张纸的左下角（例如对开双页卷的第 18 题），模型锚定它后面向左边出画。两种处理：

- 把该图 SVG 用 `position:relative;left:XXpx` 往中间挪（题图与题面文字本就分离，几十像素的位移不违和）；
- 或把整页改成单页特写，让题图天然靠中。

不要为了居中而放弃锚定——宁可偏左，也不要"凭空居中"。

**标签与球**：模型平移后，所有标签（顶点、中点、截面积、外接球 R）和球壳都跟着 BASE 走。标签要 `clamp(20, W-20)`，否则左边那列全被切掉；chip 类标签在 `x - 260 < 24` 时翻到右侧摆放。

## 生长后不要让模型漂移

锁定 `BASE` 不变，只改 `scale` 与极小的 `lift`。任何横向平移都会让观众发现"它不在原来那张图上了"。
