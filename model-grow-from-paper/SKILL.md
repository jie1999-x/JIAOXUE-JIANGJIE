---
name: model-grow-from-paper
description: 制作「几何/科学模型从试卷或书页上长出来」的动态微课、演示片与配套互动网页。当用户要求一比一复刻某条"模型从纸面生长"的演示视频（正方体截面、立体几何、函数曲面、物理装置等），或提到"从试卷长出来""动态微课+互动课件"、给出参考短片要求复刻其生长镜头时使用。
---

# 模型从纸面生长

## 四条铁律

1. **锚点先于动画**。纸面上必须有一张印刷的 2D 题图，3D 模型底面与它重合。没有锚点的"从纸里长出来"一律会被判定为"凭空出现"。
2. **整块形变，不许画线**。生长是一个实体在压扁→鼓起→立起。禁止逐条画棱、逐条连线、整体等比缩放撑高，那是"在纸上绘图"而不是"长出来"。
3. **先抽帧再动手**。把参考片逐帧看完、列出元素与时间点再写代码。凭封面印象编分镜必返工。
4. **投影放 CSS 层**。3D 场景里的半透明大平面（CanvasTexture 阴影、AdditiveBlending 光晕）在 swiftshader 下会让整页 HTML 随机白屏。

## 工作流

### 1. 读参考片

```bash
curl -sL -A "Mozilla/5.0" "https://www.iesdouyin.com/share/video/<id>/" | grep -o 'play_addr[^}]*'
curl -sL -A "Mozilla/5.0" "<playwm 直链>" -o /tmp/ref.mp4
ffprobe -v error -show_entries format=duration:stream=width,height,r_frame_rate /tmp/ref.mp4

# 生长段密集抽帧（间隔 ≤0.1s）
for t in 1.70 1.80 1.90 2.00 2.10; do ffmpeg -y -v error -ss $t -i /tmp/ref.mp4 -frames:v 1 /tmp/f/$t.png; done
```

逐帧记录：纸面元素、题图位置、模型出现/立起/离地的时刻、有无投影、相机是否推近、字幕节奏。

### 2. 定页面骱架

单页 HTML，z-index 从小到大：木桌底 → 试卷（HTML 排版 + 印刷题图 `<svg class="qfig">`）→ CSS 投影/光晕 → WebGL canvas → 标签层 → 讲解面板 → 字幕条 → 工具栏。

那张印刷题图 SVG 就是锚点，必须先存在，再谈生长。

### 3. 标定锚点

模型底面中心必须投影到题图中心，误差 ≤2px。用数值迭代，不要手算（透视下手算必错）：

```js
for (let i = 0; i < 6; i++) {
  root.position.set(x, root.position.y, z);
  const c = baseCenterPx();
  const ex = target[0] - c[0], ez = target[1] - c[1];
  if (Math.abs(ex) < 2 && Math.abs(ez) < 2) break;
  root.position.set(x + 0.1, root.position.y, z); const cx = baseCenterPx();
  root.position.set(x, root.position.y, z + 0.1); const cz = baseCenterPx();
  const j11 = (cx[0]-c[0])/0.1, j12 = (cz[0]-c[0])/0.1;
  const j21 = (cx[1]-c[1])/0.1, j22 = (cz[1]-c[1])/0.1;
  const det = j11*j22 - j12*j21;
  x += (ex*j22 - j12*ez)/det;  z += (j11*ez - ex*j21)/det;
}
```

`target` 取题图 `getBoundingClientRect()` 中心（此时试卷 transform 必须已应用）。细节见 `references/calibration.md`。

### 4. 写生长曲线

```js
const g     = clamp01((t - T0) / (T1 - T0));
const eg    = g * g * (3 - 2 * g);                  // smoothstep
const sy    = 0.028 + 0.972 * Math.pow(eg, 2.0);    // 前段极扁，后段拉起
const widen = 0.46 + 0.54 * eg + 0.05 * Math.sin(Math.PI * g);
const lift  = 0.34 * Math.sin(Math.PI * g) * sm((g - 0.32) / 0.34);
root.scale.set(widen, sy, widen);
root.position.set(BASE.x, (sy - 1) + lift, BASE.z); // 底面恒在 y=-1（纸面）
```

`(sy - 1)` 保证缩放后底面仍贴纸面；`pow(eg, 2)` 让头几十毫秒几乎不动，避免"一出现就是个盒子"。

### 5. 相机与材质

- `PerspectiveCamera(15, w/h, ...)`，相机距原点 27–30，`lookAt` 略低于中心。fov 24+ 会把正方体渲成"上小下大"的棱台。
- 棱用 `TubeGeometry`，半径 0.018–0.02（棱长 2 的模型），金属色 + 高光。
- **每条棱独立材质**，update 里逐条赋 `mat.opacity`；共享材质会一起亮灭。

### 6. 逐帧渲染

`scripts/render_frames.py`：起静态服务 → headless chromium → 每帧 `window.__seek(t)` → 截图。

必须：先 `wait_for_function("window.__ready===true")`，再预热 **2200ms**（否则首帧白）；
每帧 seek 后等 **500ms**；发现全白补渲那几帧。

### 7. 合成与交付

```bash
ffmpeg -y -framerate 20 -start_number 0 -i frames/%05d.jpg -i bgm.wav \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart -shortest out.mp4
```

再用 `scripts/build_offline.py` 内联成单文件 HTML（断网可开、无外链、无二维码），另发在线版。

## 验收清单

- [ ] 第 0 帧是完整试卷，不是白屏
- [ ] 生长首帧：薄片压在印刷题图上，纸上无突兀空白
- [ ] 生长中能看到实体变厚，不是线条浮现
- [ ] 长成后模型底面仍在题图位置，未整体漂移
- [ ] 投影跟随底面，模型立起时投影变长变淡
- [ ] 标签不出画（clamp 到 20..w-20）
- [ ] 全片无白帧、无 pageerror
- [ ] 单文件 HTML 断网可打开、无外部请求

## 常见坑

见 `references/pitfalls.md`：白屏、材质 opacity 丢失、标签溢出、seek 精度、发布参数互斥。
