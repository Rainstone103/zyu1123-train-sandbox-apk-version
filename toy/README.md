# 火车沙盘 · B站 Toy 移植版

[zyu1123/train-sandbox](https://github.com/zyu1123/train-sandbox) 的非官方 B站 Toy 版本。
原版是用钢笔墨水手绘风格做的 N 比例铁路沙盘：自己铺轨、摆房子、挑几列车放上去一起跑。

- 当前版本：**1.2.0.v006**（对应上游 Windows 版 1.2.0，Toy 移植第 6 次迭代）
- 本次改动：同步 APK v006 的画质体验优化——触屏默认使用**精细画质**，精细模式在手机上保持屏幕分辨率、以较少帧数换取清晰度；同时合入 APK v015 的触屏「退出观景」按钮
- 触屏 / Android 适配参考：[Rainstone103/zyu1123-train-sandbox-apk-version](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version)
- Toy 源码分支：[Rainstone103/zyu1123-train-sandbox-apk-version · `Btoy-version`](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/tree/Btoy-version)
- 源可用许可：[PolyForm Noncommercial 1.0.0](LICENSE)，**不是** OSI 认证的开源许可，禁止商业使用
- 本移植不包含任何收费、充电专属或广告功能

> **版本号规则**：`{上游 package.json 的版本号}.v{三位迭代序号}`。迭代序号跨上游版本累计、不归零；
> 本作首次移植为 `v001`，以后每次发布递增 `v002`、`v003`……

## 这个 Toy 版保留了什么

原版 / Android 版能做的都保留：

- 铺轨、场景、地形、桥隧、立体交叉、信号机与进站选股道
- TOMIX 与 KATO 两套轨道、转接轨、转车台、机车库、宽边与高架站台
- 最多 6 列车、重联和长编组、货运、涂装、声效
- 13 张官方示例布局（含 1.2 的「两山一河」），俯视 / 斜视 / 跟车 / 前方驾驶室视角、观景模式与画质设置
- 桌面 300 × 300 mm 到 9600 × 9600 mm
- 布局存取、导入 / 导出 JSON、零件清单与 CSV、布局检查、撤销 / 重做

## Toy 平台新增的适配

| 项目 | 做法 |
| --- | --- |
| 入口路径 | Vite `base: './'`，所有资源用相对路径，能在 `/toy/<slug>/` 下加载 |
| 手机布局 | 不再依赖 `viewport width=1040`。`.app` 仍是 1040 设计尺寸，由 `container.ts` 按真实 CSS 宽度整体缩放，铺满 844×390 等手机横屏；R3F 以未变换的布局尺寸渲染 |
| 标题栏避让 | 只在 Toy 页面把 `.topbar` 以左上角为原点缩到 90%；顶栏只保留 4px 顶部安全区，画布与调度台不缩小。顶栏右侧因此空出约 10% 给 B站气泡 |
| SDK | 页面顶部按协议相对地址加载 Toy 官方 SDK |
| 新详情页安全区 | `getContainerState()` / `onContainerChange()` 写入 `--toy-safe-*`，安全区按 `1 / 舞台缩放比` 换算；顶部只取 4px，右侧气泡由标题栏避让解决 |
| 手机方向 | 沿用桌球 Toy 的顺序：渲染前直接请求 `setContainerMode({ orientation: 'landscape', immersive: true })`，首屏补两次，必要时在首次点击后回退到 Fullscreen + 屏幕方向锁；**不提供竖屏页面** |
| 触屏操作 | 触屏设备显示「旋转 / 换端 / 放下 / 删除」工具条；桌上零件改为两段式点按，先预览、原地再点一下才放下 |
| 双指旋转 | 舞台被 CSS 缩放后，OrbitControls 仍按未缩放的 `clientHeight` 折算手指角度。`CameraRig` 用屏幕实际尺寸 / 设计尺寸的比值校正 `rotateLeft`、`rotateUp`、`pan`，双指旋转与平移现在跟手。零件两下放置的射线也改用屏幕实际边界 |
| 首屏提速 | `index.html` 内联一个小加载页；手写字体 CSS（约 0.69 MB）改为异步加载；音效不在首屏同步预合成；Toy 首次进入使用更轻的「起步小圈」示例 |
| 搬运说明 | 进入横屏后先弹出说明卡（每个浏览器会话一次）：原作者 B站 UID 175974006、AI 搬运、本搬运版 GitHub 分支、B站水印不可撤销、版权归原作者 |
| 云存档 | 用 Toy `getCloudStorage` / `setCloudStorage` 分块保存当前桌面、我的布局和音量设置 |
| 本地缓存 | 仍然先写 `localStorage`；云存档只是备份，离线 / 预览页写入失败也能全功能使用 |
| 包体 | 仅上传 `dist/`，入口 `index.html` 约 2 KB、小于 1 MB；只内联手写字体中实际用到的字形，不再随包附带 62 个通用字体回退文件 |
| 发布 | 仅链接访问（`link-only`）、开启访问者水印 |

字体的取舍：界面里实际出现的汉字、拉丁字母和假名仍由悠哉字体子集显示；玩家自己输入、界面里从未出现过的生僻字会回退到系统的楷体 / 默认字体。这样不用为不一定会出现的名字下载几 MB 的字体文件。

### 云存档怎么放进 1 KB 的 Toy 云存储键

Toy 的单个云存储值约 1 KB，每个 Toy 最多 128 个键，而一张大桌子的 JSON 可以到 100 KB 以上。
本作先把文本用 `fflate` gzip 压缩，再做 Base64 分块，每块 900 个字符：

- `train_meta`：版本、时间、分块数量、校验和
- `train_sound`：音量设置
- `train_a_*`：当前桌面（自动存档）
- `train_b_*`：`我的布局`（具名布局优先，其次较新的）

一次 `setCloudStorage` 批量写入；云端超限时按「具名 > 自动留下 > 较新」的顺序留下能放下的布局，并在游戏里提示。
自动存档在本地写入后延迟约 9 秒再合并上云，页面隐藏时立即冲刷；遇到 `307044` 按 0.9 秒、1.8 秒退避重试，
不会在点击或每一帧里写云存储。

## 本地运行

```bash
npm ci --ignore-scripts
npm run dev                 # http://localhost:5173
npm run typecheck
npm run test:toy            # 使用线程池，避免 Windows 沙箱下 fork 被拦
npm run build:toy           # 产物在 dist/
```

`npm test` 在原版写法里用 Vitest 默认的 fork 池；在本机的受限环境里 fork 被拒，所以本分支增加了
`test:toy` 脚本。原版 `desktop/layouts.test.ts` 里有一个依赖 `chmod 0555` 让文件夹不可写的用例，
Windows 上不会真的拒绝写入，因此这条会失败；它与网页 / Toy 功能无关。

## 打包、预检与 Toy CLI 发布

```bash
npm run build:toy
python ../toy_doctor.py dist --slug train-sandbox-toy --poster art/poster.png
python tools/pack_toy.py    # 生成 train-sandbox-toy-v1.2.0.v006.zip

toy create dist \
  --title "火车沙盘 Toy版" \
  --slug train-sandbox-toy \
  --category GAME \
  --visibility link-only \
  --watermark \
  --icon art/icon.png \
  --poster art/poster.png \
  --yes
```

后续版本把 `create` 换成 `update <toy_id> dist ...`，并递增 `toy-version.txt`。
`toy update` 的 `--icon` 和 `--poster` 按 CLI 当前要求传入；发布后 slug 不可修改。
审核中的版本不能再次 update（`307013`），需等审核结束。

**发布记录**：Toy ID `71807046542336`。`v001`–`v006` 均已审核通过并上线（仅链接可见、水印开启）；
`v006` 同步 APK v006 的画质优化：触屏默认精细画质，精细模式保持屏幕分辨率、以较少帧数换取清晰度；并合入 v015 的触屏「退出观景」。
地址：<https://www.bilibili.com/toy/train-sandbox-toy/index.html>。
v001 – v006 的官方预览链接分别见 `publish.log`、`publish-v002.log`、`publish-v003.log`、`publish-v004.log`、`publish-v005.log`、`publish-v006.log`，在已登录的 B站浏览器中打开。

**源码发布**：APK 仓库 `Rainstone103/zyu1123-train-sandbox-apk-version` 已新建分支
[`Btoy-version`](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/tree/Btoy-version)，
首个提交 `9b13ba0` 包含 `toy/` 完整源码、构建产物、发布预检和测试工具；之后的 `08822d0`、`0715eb2`、
`e415e74` 分别记录 v003、v004 的发布；`v005`、`v006` 的源码也会同步到该分支；`main` 的 Android 端未改动。

## 目录

```
src/toy/sdk.ts            SDK 探测、触屏判断、超时与退避
src/toy/container.ts      安全区、容器视口
src/toy/orientation.ts    启动时强制横屏 / 沉浸模式
src/toy/codec.ts          gzip + Base64 分块
src/toy/cloud.ts          云存档读写、合并、清理与防抖
src/toy/*.test.ts         分块编解码测试
src/ui/styles/toy.css     安全区布局
public/                   随包分发的 LICENSE、NOTICE、第三方声明
art/                      发布用 4:3 封面与 256×256 图标
tools/pack_toy.py         把 dist/ 打成 Toy 上传 zip
```

## 许可与署名

- 原版代码、模型、图片：Copyright (c) 2026 zyu1123，**PolyForm Noncommercial 1.0.0**。
  完整文本见 [LICENSE](LICENSE)。这是 source-available 许可，不是开源许可；仅可非商业使用、修改、转发，并须保留本许可和署名。
- 原版手写字体 Yozai：SIL Open Font License 1.1；Third-party 声明随 `npm run build:toy` 生成到 `dist/licenses.md`，另见 [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md)。
- Android 触屏适配作者 Rainstone103 的贡献见其仓库；本 Toy 移植基于该分支的触屏改造。
- 本作不是原作者发布或背书的版本。若原权利人要求下架，请立即停止分发。

**重要**：B站 Toy 平台可能提供充电、流量分成等商业化能力。由于原版采用非商业许可，在未取得原作者明确授权前，
本移植版不得开启任何付费 / 充电专属功能，也不应把该 Toy 当作商业作品运营。
