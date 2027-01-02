# 火车沙盘 · B站 Toy 版

> 本文件是 `Btoy-version` 分支首页；完整 Toy 工程位于 [`toy/`](toy/)，Android 版说明见 [`README-APK.md`](README-APK.md)。

[zyu1123/train-sandbox](https://github.com/zyu1123/train-sandbox) 的非官方 B站 Toy 移植版。

原版是一款钢笔墨水手绘风格的 N 比例铁路沙盘：自己铺轨、摆建筑、挑几列车放上去一起跑。
本版保留完整的网页游戏内容，只针对 B站 Toy 容器补充触屏、横屏、安全区、云存档和首屏优化。

- **在线地址**：<https://www.bilibili.com/toy/train-sandbox-toy/index.html>（仅链接可见）
- **网页版试玩**：<https://火车沙盘.rainstone103.top/>（我的 Cloudflare Pages 镜像）
- **当前版本**：`1.3.0.v022`（上游 Windows 版 `1.3.0`，Toy 移植第 22 次迭代；对标上游 exe 1.3）
- **源码分支**：[Rainstone103/zyu1123-train-sandbox-apk-version · `Btoy-version`](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/tree/Btoy-version)
- **触屏 / Android 适配**：[Rainstone103/zyu1123-train-sandbox-apk-version](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version)
- **许可**：[PolyForm Noncommercial 1.0.0](toy/LICENSE)，source-available，**不是** OSI 认证的开源许可，禁止商业使用
- 不包含任何收费、充电专属或广告功能

> **说明**：本版由 AI 搬运并适配，不是原作者发布或背书的官方版本。
> 原作者为 B站 UID **175974006**，原版源码和资产版权归原作者所有。

## 最近更新：v022

- **同步上游 APK v036 修复**：带文字招牌绘制后主动刷新一帧，修复“新干线大车站”等场景招牌漆黑。
- **AI 沙盘 / 布局卡片**：地图 SVG 裁剪在卡片内，不再溢出卡片和抽屉。

## 之前：v021

- **同步上游 APK v035**：标题页左下角新增 15 秒作者署名浮窗，毛玻璃面板，`<>` 内名字天蓝色，`免费` 红色；进入游戏后不显示。
- **版本统一**：Btoy 与 CF 统一为 `1.3.0.v021`。

## 之前：v020

- **同步上游 APK v034**：驾驶室（前方）摄像机抬高 0.25 倍，跟车与桌面视角不变。
- **3:1 / 4:1 超宽屏适配**：标题页在超宽屏使用两列按钮布局；CF 与 Btoy 的响应式舞台随实际宽度适配。
- **版本统一**：Btoy 与 CF 统一为 `1.3.0.v020`。

## 之前：v019

- **同步上游 APK v033 的触屏修正**：搭建模式下单指拖拽恢复为**移动桌面视角**；三指平移仍保留（搭建和运转都可用）。
- 框选继续由上方“框选”按钮或键盘 `B` 进入，不再因单指拖拽自动进入框选。
- **版本统一**：Btoy 与 CF 统一为 `1.3.0.v019`。

## 之前：v018

- **升级到上游 1.3.0（对标 exe 1.3 / APK v032）**：加入法国、德国、英国、瑞士、美国的 17 种欧美列车（TGV、欧洲之星、ICE、飞行苏格兰人、冰川快车、大男孩、Acela 等，按国家分在车库里）。
- **自由摘挂**：按 `X` 点车厢连接处可以把车厢留在股道，机车会自己挂上，不同车辆可以混编。
- **驾驶室转头改为官方 1.3 实现**：在“前方”里拖动鼠标/手指或 WASD 转头，可以回头看整列车；双击看回前方。旧的外置 90° 转头按钮 mod 已按上游撤掉。
- **天气、季节、昼夜**：右上角“天气”；春夏秋冬、清晨/白天/黄昏/夜晚、晴/阴/雨/雪/雾，夜间车灯、车窗、路灯和房屋灯会亮。
- **欧美场景与新的官方示例**：新增“阿尔卑斯山谷”“红岩小镇”；AI 沙盘页收录 5 张 AI 设计布局（含本赛事作品）。
- **大地图 mod 已移除**：按上游 1.3 固定最大桌面为 4800 × 4800 mm。
- **仅原生（网页版差异）**：创意工坊的“仅原生”会禁用无碰撞、自动吸附、AI 沙盘等模组 **7 天**，到期自动恢复；不写任何标记文件，标题页保持显示。
- **不包含实时壁纸**：网页版没有系统壁纸入口；APK 主线源码已同步至 v032。Btoy 继续保持单场景标题页（不使用 iframe），CF 保持双 iframe 标题页。
- **版本统一**：Btoy 与 CF 统一为 `1.3.0.v018`。

## 之前：v017

- 同步上游 APK v029 的网页可用功能：首次打开默认示例、标题场景随机提前与隐藏 12FPS、车头 90° 按钮（v018 已随上游 1.3 撤掉）。

## 之前：v016

- **撤掉壁纸功能**：Btoy 与 CF 都不包含壁纸按钮、壁纸截图或相关代码。
- **开始页差异**：Btoy 不使用 iframe，继续采用 v019 单场景淡出切换；CF 使用双 iframe 实时场景交叉淡入淡出。

## 原版功能

- 铺轨、场景、地形、桥隧、立体交叉、信号机与进站选股道
- TOMIX 与 KATO 两套轨道、转接轨、转车台、机车库、宽边与高架站台
- 最多 6 列车、重联和长编组、自由摘挂、货运、涂装、音效
- 15 张官方示例布局（含 1.3 的「阿尔卑斯山谷」「红岩小镇」、1.2 的「两山一河」）
- 欧美列车、自由摘挂、天气 / 季节 / 昼夜、自制模型与零件
- 俯视 / 斜视 / 跟车 / 前方驾驶室视角、观景模式与画质设置
- 桌面 300 × 300 mm 到 4800 × 4800 mm
- 布局存取、导入 / 导出 JSON、零件清单与 CSV、布局检查、撤销 / 重做

## Toy 平台适配

| 项目 | 做法 |
| --- | --- |
| 资源路径 | Vite 使用 `base: './'`，资源全部走相对路径，可部署在 `/toy/<slug>/` 下 |
| 手机布局 | 不再依赖 `viewport width=1040`。`.app` 保持 1040 设计尺寸，由 `container.ts` 按真实 CSS 宽度整体缩放；R3F Canvas 以未变换的布局尺寸渲染 |
| 标题栏避让 | 只在 Toy 页面把 `.topbar` 以左上角为原点缩到 90%；顶部只保留 4px 安全区。画布、调度台、零件盒不缩小，标题栏右侧自然留出约 10% 给 B站气泡 |
| 安全区 | `getContainerState()` / `onContainerChange()` 写入 `--toy-safe-*`，按舞台缩放比换算；顶部取 `min(安全区, 4px)`，其余边按 SDK 上报值 |
| 强制横屏 | 启动时请求 `setContainerMode({ orientation: 'landscape', immersive: true })`，随后补两次重试；首次真实点击后仍为竖屏时，回退到 Fullscreen + 屏幕方向锁。不绘制竖屏页面 |
| 触屏操作 | 识别 `(pointer: coarse)` 或移动端 UA + touch。显示「旋转 / 换端 / 放下 / 删除」工具条；桌上零件为两段式点按，先预览、原地再点一下才放下 |
| 双指手势 | `CameraRig` 用 `设计高度 / 屏幕实际高度` 校正 OrbitControls 的 `rotateLeft`、`rotateUp`、`pan`；`BuildLayer` 的触屏射线使用实际屏幕边界，缩放舞台下依然跟手 |
| 首屏提速 | `index.html` 内联加载页；手写字体 CSS 异步加载（约 0.69 MB）；音效不在首屏同步预合成；Toy 首次进入默认加载更轻的「起步小圈」示例 |
| 搬运说明 | 进入横屏后弹出说明卡（每个浏览器会话一次）：原作者 B站 UID、AI 搬运、本分支源码地址、B站水印不可撤销、版权归原作者 |
| 云存档 | 使用 Toy `getCloudStorage` / `setCloudStorage` 分块保存当前桌面、我的布局和音量；我的布局以云端为主，本地 `localStorage` 只缓存能放下的部分 |
| 发布包 | 只上传 `dist/` 的 22 个文件，zip 约 2.8 MB（1.3 新增语言包与欧美列车资源）；字体只内联界面实际用到的字形，入口页约 2 KB |

字体的取舍：界面上实际出现的汉字、拉丁字母和假名由悠哉字体子集显示；玩家自己输入、界面中从未出现过的生僻字会回退到系统楷体或默认字体。这样不用为不一定会出现的名字下载数 MB 字体。

### 精细画质的含义

画质分为「流畅 / 均衡 / 精细」三档，或交给电脑「自动」：

- **自动**：根据显卡能力在清晰度与帧率之间自动调整。
- **精细**：优先保证线条清晰。桌面端保留清晰 60 帧和降分辨率 30 帧两档；触屏端只保留保持屏幕分辨率的一档，目标 60 帧，渲染压力由 `Pace` 自动减少实际出图频率。
- **均衡 / 流畅**：适合性能有限的设备。

Toy 没有 Android 外壳，因此用 `isTouchDevice()` 代替 APK 的 `AndroidBridge` 判断：手机、平板默认「精细」，桌面鼠标默认「自动」。

## 云存档

Toy 单个云存储值约 1 KB、每个 Toy 最多 128 个键，而一张大桌子的 JSON 可达 100 KB 以上。本作先把文本用 `fflate` gzip 压缩，再做 Base64 分块，每块 900 个字符：

- `train_meta`：版本、时间、分块数量、校验和
- `train_sound`：音量设置
- `train_a_*`：当前桌面（自动存档）
- `train_b_*`：我的布局（具名布局优先，其次较新的）

最多 126 个分块键，加上 meta 和 sound 正好 128 个。云端超限时按「具名布局 > 自动留下 > 较新」的顺序保留能放下的内容，并在游戏里提示。

- **我的布局以云端为准**：本地缓存最多约 4,000,000 字符，放不下全部时只保留部分。保存布局先更新应用内列表；本地有空间就同时写 `localStorage`，没有空间就直接上传云端，并立即冲刷，不再等待 9 秒防抖。
- **启动恢复**：从云端读回完整的布局列表；本地缓存只写能放下的部分，按「具名优先、较新优先」排序。本地放不下不会影响当前页面显示。
- **当前桌面自动存档**：仍先写本地，约 9 秒后再合并上云；页面隐藏时立即冲刷。遇到 `307044` 限流按 0.9 秒、1.8 秒退避重试，不会在点击或每一帧里写云存储。

## 本地开发

要求 Node.js `^20.19.0 || >=22.12.0`（Vite 8 的要求；开发时使用 Node 24 / npm 11）。依赖通过 npm 安装：

```bash
cd toy
npm ci --ignore-scripts
npm run dev          # http://localhost:5173
npm run typecheck
npm run test:toy     # 使用线程池，避免 Windows 沙箱下 fork 被拦
npm run build:toy    # 产物在 dist/
```

测试说明：`npm test` 是原版 Vitest fork 池写法，在受限环境里会被拦。本分支增加 `test:toy` 使用线程池。
完整测试目前为 **1411 / 1412** 通过，唯一失败是原版 `toy/desktop/layouts.test.ts` 中依赖 `chmod 0555` 让文件夹不可写的用例；Windows 不会真的拒绝写入，因此与网页 / Toy 功能无关。

## 打包与发布

```bash
cd toy
npm run typecheck
npm run build:toy
python tools/pack_toy.py     # 生成 train-sandbox-toy-v1.3.0.v022.zip
```

在 `toy/` 目录向 B站 Toy 提交（Toy ID 已存在时使用 `update`）：

```bash
toy update 71807046542336 train-sandbox-toy-v1.3.0.v022.zip \
  --title "火车沙盘 Toy版" \
  --category GAME \
  --visibility link-only \
  --watermark \
  --icon art/icon.png \
  --poster art/poster.png \
  --yes
```

- 发布后 slug 不可修改。
- 审核中的版本不能再次 update（会返回 `307013`），需等审核结束。
- 发布前用 `toy_doctor.py` 做静态预检；当前 v022 zip 为 0 error / 0 warning。

## 版本规则与发布记录

版本号规则：`{上游 package.json 版本号}.v{三位累计迭代序号}`。迭代序号跨上游版本累计、不归零。

- **Toy ID**：`71807046542336`
- **标题**：火车沙盘 Toy版
- **可见性**：仅链接可见（`LINK_ONLY`）
- **水印**：开启
- **状态**：`v001`–`v008`、`v010`–`v022` 均已审核通过并上线（`v009` 跳过）
- **v004**：标题栏单独缩到 90% 并上移，避开 B站气泡
- **v005**：同步上游 1.2（地形、KATO 轨道、编组、观景模式等），修复双指旋转 / 平移不跟手
- **v006**：触屏默认精细画质、精细档保持屏幕分辨率，合入触屏「退出观景」
- **v007**：布局改为云端为主，本地缓存可只存一部分；本地满时仍可保存并立即上传云端
- **v008**：Btoy 设置页新增「前往原作者主页」按钮和 Toy 迭代号（008）
- **v010**：同步 APK v008 / v009；自动吸附所有端可用，无碰撞桌面点按提示“不支持该版本”；Btoy 与 CF 版本统一
- **v011**：同步 APK v010 的三个独立外挂选择条与按条件显示轨枕 / 坡道
- **v012**：修复 Windows 桌面字体下外挂选择条重叠，改为自适应纵向排列
- **v013**：设置页新增「转横屏」按钮；设置面板可滚动
- **v014**：同步 APK v019 / v020 的开始页面（Btoy 不使用 iframe，采用 v019 单场景淡出切换）
- **v015**：同步 APK v024 壁纸功能；网页版改为下载壁纸图片；CF 开始页使用双 iframe 交叉淡入淡出
- **v016**：按维护者要求撤掉壁纸功能，Btoy 与 CF 均不包含
- **v017**：同步 APK v029 的网页可用功能（首次打开默认示例、车头 90° 转向、标题模拟随机提前与隐藏 12FPS）；不含实时壁纸
- **v018**：升级上游 1.3.0（对标 exe 1.3 / APK v032）；新增欧美列车、自由摘挂、天气昼夜与 AI 沙盘页；网页版“仅原生”改为 7 天禁用模组、不写文件
- **v019**：同步 APK v033 触屏修正：搭建时单指拖拽恢复移动视角，框选仍用按钮/B，三指平移保留
- **v020**：同步 APK v034：驾驶室摄像机抬高 0.25 倍，3:1 / 4:1 超宽屏标题页两列布局
- **v021**：同步 APK v035：标题页左下角 15 秒作者署名浮窗
- **v022**：同步 APK v036：修复招牌漆黑与 AI 布局地图溢出

官方预览链接分别记录在 `publish.log`、`publish-v002.log` … `publish-v008.log`，以及 `publish-v010.log` … `publish-v022.log`（v009 跳过），可在已登录的 B站浏览器中打开。

本分支的 `toy/` 目录包含完整 Btoy 源码与构建产物；分支根目录保留随 APK 主线同步的 Android 代码，说明见 [`README-APK.md`](README-APK.md)。首个 Toy 提交为 `9b13ba0`。

## 目录

```
toy/src/toy/sdk.ts            SDK 探测、触屏判断、超时与退避
toy/src/toy/container.ts      安全区、容器视口与 1040 舞台缩放
toy/src/toy/orientation.ts    强制横屏 / 沉浸模式
toy/src/toy/codec.ts          gzip + Base64 分块编解码
toy/src/toy/cloud.ts          云存档读写、合并、清理、防抖与退避
toy/src/scene/drawing/        画质分级、节奏控制与触屏画质测试
toy/src/ui/ToyNotice.tsx      搬运说明弹窗
toy/src/ui/styles/toy.css     Toy 舞台、安全区与说明弹窗样式
toy/src/toy/*.test.ts         分块编解码测试
toy/tools/pack_toy.py         把 dist/ 打成 Toy 上传 zip
toy/tools/toy-harness.html    带 Toy SDK 桩的本地验证页
toy/docs/TOY.md               移植记录与实测数据
toy/dist/                     当前构建产物（可直接上传）
toy/public/                   随包分发的 LICENSE、NOTICE、第三方声明
toy/art/                      发布用封面与图标
```

## 许可与署名

- 原版代码、模型、图片：Copyright (c) 2026 zyu1123，**PolyForm Noncommercial 1.0.0**。
  完整文本见 [toy/LICENSE](toy/LICENSE)。这是 source-available 许可，不是开源许可；仅可非商业使用、修改、转发，并须保留本许可和署名。
- 原版手写字体 Yozai：SIL Open Font License 1.1。第三方声明由 `npm run build:toy` 生成到 `dist/licenses.md`，另见 [toy/THIRD-PARTY-NOTICES.md](toy/THIRD-PARTY-NOTICES.md)。
- Android / 触屏适配作者 Rainstone103：<https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version>
- 本作不是原作者发布或背书的版本。若原权利人要求下架，请立即停止分发。

**重要**：B站 Toy 平台可能提供充电、流量分成等商业化能力。由于原版采用非商业许可，在未取得原作者明确授权前，
本移植版不得开启任何付费 / 充电专属功能，也不应把该 Toy 当作商业作品运营。
