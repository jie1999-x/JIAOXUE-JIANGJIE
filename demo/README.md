# demo —— 正方体截面与外接球（模型从试卷长出来）

这是 `model-grow-from-paper` 方法的一份完整可运行示例：一张模拟高考卷铺在桌面上，
第 18 题下方印着一个 2D 正方体，3D 墨青立方体从那张小图上整块鼓起，
然后依次点亮 E、F、G，长出截面正六边形、算面积、画对角线、套外接球。

页面是 1440×1080 的设计画布，整页等比缩放，手机 / 平板 / 白板 / 离线文件都能跑。

## 跑起来

页面用 ES Module 从 `three` 取库，缺一个本地副本就起不来。放两份文件即可：

```bash
cd demo
mkdir -p vendor
# 任意方式取到 three r150 的 module 构建
curl -L -o vendor/three.module.js \
  https://unpkg.com/three@0.150.1/build/three.module.js
```

然后起一个静态服务（`file://` 直开会被 CORS 挡住）：

```bash
python3 -m http.server 8899 --bind 127.0.0.1
# 浏览器打开 http://127.0.0.1:8899/index.html
```

页面暴露了三个给录制用的钩子：

| 钩子 | 作用 |
|---|---|
| `window.__ready` | 场景与材质就绪，可以开始 seek |
| `window.__total()` | 整片时长（秒） |
| `window.__seek(t)` | 跳到第 t 秒并重绘一帧 |

## 出片

```bash
# 逐帧截图（默认 20fps，输出到 frames2/）
python3 ../model-grow-from-paper/scripts/render_frames.py \
  --url http://127.0.0.1:8899/index.html --out frames2 --fps 20

# 合成成片（要配乐就再加 -i bgm.wav 与 -c:a aac -shortest）
ffmpeg -framerate 20 -i frames2/%05d.jpg \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p \
  -movflags +faststart out/final.mp4
```

`scripts/render_frames.py` 里的两个等待是踩坑换来的：等页面自报 `window.__ready === true`
之后再预热 2200ms，每帧 `seek` 之后等 500ms，少一个就会出现整白帧。
脚本支持 `--resume`：跳过已存在且大于 20KB 的帧，中断后重跑是续渲，不会从头再来。

## 打包成单个离线 HTML

```bash
# three 的 UMD 构建只有 r150 及更早版本才有
curl -sL https://unpkg.com/three@0.150.1/build/three.min.js -o three.min.js
python3 ../model-grow-from-paper/scripts/build_offline.py \
  --web . --three three.min.js --out offline.html   # 默认读 ./index.html
```

它把 CSS、HTML、四个模块和 three UMD 全部内联成一个文件，断网可开。

## 改内容要动哪里

| 想改的东西 | 位置 |
|---|---|
| 卷面版式、题目文字、纸面上那张题图 | `index.html` 的 `.paper` 块与 `<svg class="qfig">` |
| 立方体在纸上的落点 | `js/scene.js` 的 `BASE = { x, z }`（必须数值标定，不能手算） |
| 生长曲线、相机、棱管粗细 | `js/scene.js` |
| 分镜时间轴、字幕文案 | `js/script.js` 的 `TOTAL / SUBS / SOLVE` |
| 顶点标签位置、结论贴片避让 | `js/app.js` 的 `VLAB / MOFF / MODEL_BOX` |
| 整体配色 | `index.html` 的 CSS 变量式硬编码色值 + `js/scene.js` 顶部的五个颜色常量 |

配色是「墨青瓷白」：深墨青桌面、冷瓷白卷面、深青棱管（`0x0a6a77`）、
饱和青截面边（`0x22c6c0`），对角线用珊瑚红 `0xff5f7a` 作全片唯一的暖色强调。
改色时注意两点：截面边靠**粗细**（0.0325）压过棱管（0.0212）来分层，不只靠明度；
卷面的洗白层 `#veil` 必须留在 `.paper` 内部，放到舞台层会把深色桌面一起洗白。
