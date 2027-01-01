# 火车沙盘 · B站 Toy 版（Btoy-version 分支）

本分支是 [zyu1123-train-sandbox-apk-version](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version) 的 Toy 渠道分支。
`main` 继续维护 Android APK；本分支在 `toy/` 下放 B站 Toy 的完整源码和已构建的 `toy/dist/`，不改动 Android 主线的构建。

- 当前 Toy 版本：**1.2.0.v015**（基于上游 Windows 版 1.2.0；Btoy 与 CF 版本统一）
- 发布状态：v001–v008、v010–v015 均已审核通过并上线（v009 跳过）；Btoy 网页版保留壁纸图片下载，CF 使用双 iframe 标题页且不含壁纸 mod
- 原版：zyu1123 / train-sandbox，B站 UID **175974006**
- Android / 触屏适配：Rainstone103
- Toy 移植：AI 搬运与适配，非官方版本
- 许可：PolyForm Noncommercial 1.0.0（见 `toy/LICENSE`），仅作非商业分发
- Toy 地址（仅链接可见）：<https://www.bilibili.com/toy/train-sandbox-toy/index.html>
- Toy ID：`71807046542336`
- 本分支首个提交：`9b13ba0 Add Bilibili Toy port (1.1.0.v003)`；v003 发布记录 `08822d0`

## 这个分支里有什么

```
toy/                         可直接构建、运行的 Toy 源码
  src/toy/                   Toy SDK：安全区、强制横屏、云存档分块、容器适配
  src/ui/ToyNotice.tsx       进入横屏后的搬运说明弹窗
  src/ui/styles/toy.css      1040 设计舞台缩放、安全区、说明弹窗样式
  tools/pack_toy.py          把 dist/ 打成 Toy 上传 zip
  tools/toy-harness.html     带 Toy SDK 桩的本地验证页
  docs/TOY.md                移植记录与实测
  dist/                      当前构建产物（可直接上传 Toy）
```

## 功能

原版功能保留：铺轨、场景、地形、桥隧、立体交叉、信号机与进站、最多 6 列车、重联和长编组、13 张示例布局（含「两山一河」）、视角与观景模式、音效、布局存取 / 导入导出、清单与检查、撤销 / 重做。

Toy 适配：

- 手机 iframe 按真实宽度把 1040 设计舞台整体缩放，不再依赖 `viewport width=1040`；画布以未缩放尺寸渲染。
- 标题栏（不是整张画面）在 Toy 页面缩到自身的 90%，并贴到顶部，右侧自然留出约 10% 避开 B站气泡；画布、调度台、零件盒不缩小。
- 沿用桌球 Toy 的做法：启动、重试、首次点击后依次请求 `setContainerMode(landscape)`，必要时回退 Fullscreen + 方向锁；不绘制竖屏页面。
- 进入横屏后先弹出搬运说明：原作者 UID、AI 搬运、本分支开源、B站水印不可撤销、版权归原作者。
- Toy 云存档：gzip + Base64 分块，最多 126 块 + 1 个 meta + 1 个 sound；我的布局以云端为主，本地 `localStorage` 只缓存能放下的部分。
- 我的布局：本地缓存满时不再拒绝保存，仍进入“我的布局”并立即上传云端；云端恢复后即使本地写不下，当前页面仍显示完整列表。
- 设置页（仅 Btoy）：底部有「前往原作者主页」按钮（新标签页打开 UID 175974006 的 B站 space）和 `Toy 迭代号（015）`。
- 开始页面：标题页 + 实时官方沙盘演示，支持新开沙盘、继续旅程、创意工坊（无碰撞 / 自动吸附 / 大地图 mod）。
- 壁纸：标题页创意工坊和设置页可生成当前场景图片；网页版下载图片，APK 版直接设系统壁纸。
- 高级设置：自动吸附所有端可用（只控制额外同长宽对齐）；无碰撞所有端显示，触屏可开关，桌面点按提示“不支持该版本”。
- 首屏优化：内联加载页、手写字体异步加载、Toy 首次进入默认「起步小圈」。
- 双指手势：`CameraRig` 按屏幕实际高度 / 1040 设计高度校正 `rotateLeft`、`rotateUp`、`pan`，修复 CSS 缩放下旋转 / 平移偏慢；`BuildLayer` 的触屏射线使用实际屏幕边界。
- 触屏画质：手机 / 平板默认「精细」画质，精细档保持屏幕分辨率、只保留一档 60 帧目标，渲染压力由节奏控制自动减少实际出图频率；桌面鼠标仍为「自动」，可在设置中切换。
- 发布包从约 6 MB 降到约 3.2 MB（内联手写字体只用到的字形，不再带 62 个回退字体文件）。

## 构建与发布

```bash
cd toy
npm ci --ignore-scripts
npm run typecheck
npm run test:toy
npm run build:toy
python tools/pack_toy.py
```

发布包只来自 `toy/dist/`。Toy CLI 更新（ID 已存在）：

```bash
toy update 71807046542336 dir-or-zip \
  --title "火车沙盘 Toy版" --category GAME \
  --visibility link-only --watermark \
  --icon art/icon.png --poster art/poster.png --yes
```

## 上游更新

当前 Toy 分支基于原版 1.2.0，已合入 APK 端 `1.2.0.v006` 的源码和触屏改动，并在 v007 调整了布局保存策略。
以后上游 / APK 再更新时，把新的触屏 / Android 改动合入 `toy/src`，更新 `toy/toy-version.txt`
的迭代序号并重新构建。版本规则：`{上游版本号}.v{三位累计迭代序号}`。

## 许可与署名

- 原版代码、模型、图片：Copyright (c) 2026 zyu1123，PolyForm Noncommercial 1.0.0。
- 界面手写字体 Yozai：SIL OFL 1.1；第三方声明见 `toy/THIRD-PARTY-NOTICES.md` 与构建生成的 `dist/licenses.md`。
- 本分支不是原作者发布或背书的版本。B站 Toy 的自定义水印由平台添加，用于溯源，无法由作者或搬运者撤销。
