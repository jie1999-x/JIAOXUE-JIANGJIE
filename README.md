# JIAOXUE-JIANGJIE

教学讲解素材制作技能集（Skill 仓库）。

这里的每个子目录都是一个可独立安装的 Skill，用于把「讲清楚一个知识点」这件事做成
可交付的素材：动态微课、演示片、互动网页。Skill 采用通用的 `SKILL.md` 格式，
豆包 / Claude 等支持 Skill 的 Agent 都能直接加载。

## 包含的技能

### model-grow-from-paper —— 模型从纸面生长

做「几何或科学模型从试卷、书页上长出来」的动态微课与配套互动网页。

解决的问题：让人相信模型是**从纸里长出来的**，而不是凭空出现在画面中间。

真实项目里踩过的坑都写在里面了：

- 为什么必须先在纸面上印一张 2D 题图当锚点；
- 为什么「逐条画棱」永远做不出生长感，必须整块实体形变；
- 透视下手算锚点坐标为什么必错（单点反算与四角投影能差 70px），怎么用数值雅可比迭代标定到 2px；
- 为什么纸面投影不能放在 3D 场景里（swiftshader 会整页白屏）；
- 相机 fov、棱管半径、逐条材质 opacity、标签出画这些参数级细节。

## 安装

把需要的子目录整个复制到你的技能目录：

```bash
# 以豆包为例，Windows
%LOCALAPPDATA%\Doubao\User Data\Default\.doubao\agent_mode\workspace\.user_skills\

# macOS / Linux 同类环境
<workspace>/.user_skills/
```

重启客户端后生效。目录结构保持原样，不要只复制 `SKILL.md`，
`references/` 和 `scripts/` 是技能的一部分。

## 使用

装好后用自然语言触发即可，例如：

> 照这条片子做一个模型从试卷上长出来的动态微课（附参考视频链接）

或直接点名：

> 用 model-grow-from-paper 做正方体截面的演示片和互动网页

## 目录结构

```
model-grow-from-paper/
├── SKILL.md                    四条铁律 + 7 步工作流 + 验收清单
├── references/
│   ├── calibration.md          锚点标定：为什么手算必错，迭代代码
│   └── pitfalls.md             白屏 / 材质 / 标签 / 相机 / 发布 等 8 个坑
└── scripts/
    ├── render_frames.py        逐帧截图器（等 __ready、每帧停 35ms、支持续渲）
    └── build_offline.py        多文件 ESM → 单个离线 HTML

demo/                           一份完整可运行示例：正方体截面与外接球
├── index.html                  1440×1080 设计画布的整页（卷面 / 解说栏 / 字幕条）
├── js/
│   ├── scene.js                3D 场景：锚点 BASE、生长曲线、相机、棱与截面
│   ├── app.js                  纸面投影、顶点标签、结论贴片避让
│   ├── geometry.js             立方体顶点、截面多边形、外接球几何
│   └── script.js               分镜时间轴：字幕文案与解题步骤
└── README.md                   跑法、出片命令、改内容改哪里
```

出片与打包复用 `model-grow-from-paper/scripts/` 下的两个脚本。

## demo：一份可运行的完整示例

`demo/` 是本仓库自写的一份实现，用来把上面那些参数变成能看到的东西：
一张卷子铺在桌面上，第 18 题下方印着 2D 正方体，立方体从那张图上整块鼓起，
依次点亮 E、F、G 长成截面正六边形，算面积 `3√3`、画对角线、最后套上外接球 `R=√3`。

```bash
cd demo && cat README.md      # 三分钟跑起来
```

跑起来需要一份 three r150 的 module 构建（仓库不内嵌第三方库），`demo/README.md` 里有一行命令。

## 这个仓库不包含什么

- 不包含任何参考视频、原片素材或其截图；
- 不包含他人制作的成片与页面文件，`demo/` 下的代码全部为本仓库自写；
- 不含第三方库本体、字体、图片、音频资源（three.js 由使用者按 `demo/README.md` 自行获取）。

## 致谢

`model-grow-from-paper` 的方法提炼自一次真实项目：复刻一条数学科普短视频里
「正方体从试卷上长出来」的效果。创意与原始呈现归原作者所有，本仓库只贡献
实现路径与工程经验。

## License

MIT，见 [LICENSE](LICENSE)。
