# 火车沙盘 · 小黑盒小程序版

[zyu1123/train-sandbox](https://github.com/zyu1123/train-sandbox) 的小黑盒小程序移植版，非官方作品。

**当前版本：`1.3.0.v002`**（上游 1.3.0，第 002 号发布版本；同步手机版 APK v036）

- 小程序 ID：`01a2d1c8-c251-7025-b381-af3671422eda`
- 试玩链接：<https://web.xiaoheihe.cn/tools/common_share?user_miniprogram_id=01a2d1c8-c251-7025-b381-af3671422eda>
- 本分支：`小黑盒toy-version`
- 上游许可：[PolyForm Noncommercial 1.0.0](LICENSE)（source-available，禁止商用，非 OSI 认证开源许可）
- 字体：悠哉字体（Yozai），SIL OFL 1.1
- 搬运与适配：AI 搬运；原始项目与作者：zyu1123（B站 UID 175974006）

## 这个版本保留了什么

上游 1.3.0 的完整沙盘内容都保留：

- 铺轨、场景、地形、桥、隧道、站台、转车台、信号机、自由连接马路、自定义 3D 模型
- 欧美与中日列车、自由摘挂与混编、最多 99 列车、长编组
- 官方驾驶室转头、天气/季节/昼夜、观景模式、画质与性能设置
- 我的布局 / AI 沙盘 / 示例布局、布局文件导入导出
- 标题页单场景实时沙盘、标题场景交叉淡入淡出、15 秒作者署名浮窗（适配为小黑盒小程序版本）
- 触屏操作：两下放置、搭建时单指拖动移动视角、框选按钮 / B 键框选、三指平移、双指缩放/旋转、外挂零件条
- 无碰撞、自动吸附（可在「设置 → 高级设置」调整）

## 移植时做的平台适配

- **全屏横屏**：启动时调用 `hbSDK.viewport.setDisplay({ orientation: 'landscape', fullscreen: true })`，返回页面（`show` 事件）时重新请求；设置页另有「转横屏」按钮。
- **舞台缩放**：页面在宿主 iframe 里按真实 CSS 宽度显示，`1040` 设计宽度通过 `.app` 的 CSS 缩放适配手机横屏，画布和指针仍使用设计像素。
- **安全区**：通过 `hbSDK.viewport.getWindowInfo()` 读取宿主窗口安全区，写入 CSS 变量，避免状态栏/胶囊遮挡。
- **没有 iframe**：小黑盒构建产物的 CSP 是 `frame-src 'none'; child-src 'none'`，因此不使用 B 站 Toy / CF 版的双 iframe 标题页，改用单场景实时沙盘（同 Btoy 版）。
- **没有 Web Worker**：CSP 是 `worker-src 'none'`，示例布局规划改为主线程逐帧处理；音效合成在 Worker 创建失败时退回主线程；列车车体在主线程按需生成。
- **离线运行**：不申请 `network`，不发起网络请求；字体随包内联，设置与布局存 `localStorage`。
- **删掉「仅原生」开关**：标题页「创意工坊」与相关代码全部移除，模组/无碰撞/自动吸附不再有禁用入口。
- **删掉 Android 专属功能**：实时壁纸安装、返回键、退出应用、Android 文件目录桥、仅原生标记文件等不再包含。
- **标题页**：单场景实时沙盘；「新开沙盘 / 继续旅程 / 创意工坊」；不提供「结束模拟」。
- **搬运说明**：进入横屏后显示一次（每会话一次），说明原作者、开源分支与许可；不含 B 站水印说明。

## 构建与发布

```bash
npm install --ignore-scripts
npm run typecheck
npm test
npm run build
npx hb-sdk remote deploy --release-note "..."
```

`package.json` 的 `heybox.miniProgramId` 已填好。版本号规则为 `{上游 package.json 版本}.v{三位发布序号}`，发布序号记录在 `heybox-version.txt`，界面标题和设置页显示该版本号。由于 hb-sdk 要求 `package.json.version` 为合法 SemVer，第二次及以后发布的清单版本会递增（本次为 `1.3.1`），界面与仓库版本仍显示 `1.3.0.v002`。

## 目录

- `src/` — 上游 1.3.0 页面源码与小黑盒适配代码
- `src/heybox/` — 小黑盒容器、方向、安全区与触摸检测
- `src/ui/HeyboxNotice.tsx` — 搬运说明弹窗
- `index.html` — 入口页面（无外链脚本）
- `assets/` — 小程序图标与封面
- `licenses/` — 字体与第三方许可全文
- `docs/HEYBOX.md` — 移植记录
- `THIRD-PARTY-NOTICES.md`、`LICENSE` — 第三方与上游许可

## 许可与声明

- 原项目代码、模型和图片使用 **PolyForm Noncommercial 1.0.0** 授权；本移植版的修改同样按该许可提供，**不得商用**。
- 本作品为个人非官方作品，与各铁路公司、车辆厂、模型厂无关；车身上的公司标志、车名和涂装归各自权利人所有。
- 本搬运版不是原作者发布或背书的版本。
