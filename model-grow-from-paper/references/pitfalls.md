# 常见坑

## 整页随机白屏

现象：偶发只渲染出 z-index ≥ 30 的层（面板、工具栏、字幕），试卷与木桌全白。

根因：3D 场景里放了**大面积半透明平面**——`CanvasTexture` 画的纸面投影（4.6×4.6）、`AdditiveBlending` 的生长光晕（3.6×3.6），在 swiftshader 下会让整页 layer 不绘制。

做法：把投影与光晕移到 DOM 层，用两个 `div` + `radial-gradient` + `blur`，由 JS 按 `g` 改 `opacity` 与 `transform: scale()`，z-index 压在 canvas 之下。删掉 3D 里那两个 mesh 后，12 个时间点复测 0 白屏。

## 首帧白屏

渲染脚本进页面立刻截图会得到全白（页面尚未 paint）。进页面后先 `wait 2200ms`，每帧 `seek` 后再 `wait 500ms`。已经在跑的渲染如果发现 `00000–00002` 是白帧，单独补渲这三帧。

## 立方体突然消失

给 12 条棱逐条设 `opacity` 时，如果材质仍是共享的 `edgeMat`，赋值只会作用到最后一个引用；改用独立材质后又忘了在 update 里逐条赋值，结果全是 0。正确做法：建 `edgeGroup` 时每条 `new MeshBasicMaterial()`，update 里 `for (const e of edges) e.mat.opacity = eOp`。

## 相机把正方体渲成棱台

`fov = 24`、相机距离 15 时，正方体前后面透视差过大，看着像"上小下大"的台体，不像正方体。改 `fov = 15`、相机距原点 27–30，接近等轴测。

## 标签飞出画面

模型锚在纸面左侧时，`A`、`A₁`、`G` 这些顶点的标签（偏移 -20 ~ -24px）会跑到负坐标被裁掉，外接球阶段的 chip 更是整块消失。统一在 `mkLab` 里 `clamp(x, 20, W-20)`、`clamp(y, 18, H-18)`，并对左右 chip 做"靠边翻到另一侧"。

## seek 精度

`__seek(t)` 里如果同时驱动 rAF 动画和 CSS transition，截图会拍到过渡中间态。渲染时把 `play` 循环停掉，只走 `render(t)` 的确定性路径。

## 发布参数互斥

用 lark-cli 之类的发布器时，`--file-path` 与 `--access-scope` 常常不能同用，会报 `invalid_argument`。发布后必须查到 `status = finished` 才算成功，不能只看"已提交"。

## 单文件离线

`three.module.js` 是 ESM，单文件 HTML 里用 `file://` 打开时 `import` 会被 CORS 拦。做法：取 UMD 版 `three.min.js` 内联，正则去掉其余模块文件的 `import` / `export` 语句，按依赖顺序拼进同一个 `<script>`。
