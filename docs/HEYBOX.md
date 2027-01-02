# 小黑盒小程序移植记录

## 版本

- 上游：`zyu1123/train-sandbox` 1.3.0（exe 版）
- 起点：`Rainstone103/zyu1123-train-sandbox-apk-version` 的 `main` 分支 `1.3.0.v036`
- 手机版 v033：去掉搭建模式单指框选（`TouchArea`），单指拖拽改回移动视角；框选仍用顶部按钮 / `B` 键，三指平移保留。
- 手机版 v034–v036：前方/驾驶室摄像机抬高 0.25 倍；招牌贴图绘制后补一帧刷新；AI 布局地图 SVG 裁切在卡片内；标题页 15 秒作者署名浮窗（文本改为「小黑盒小程序版本」）；超宽屏标题菜单两列。v034 的 `index.html` 超宽 viewport JS 不适用于本移植的设备宽度 + CSS 舞台缩放方案，超宽屏适配由 `heybox/container.ts` 完成。
- 本分支：`小黑盒toy-version`，当前版本 `1.3.0.v002`（清单 SemVer `1.3.1`）
- 小程序 ID：`01a2d1c8-c251-7025-b381-af3671422eda`

## 为什么没有双 iframe 标题页

小黑盒小程序构建器（hb-sdk 0.10.3）在小程序页面里注入的 CSP 为：

```text
default-src 'none'; connect-src 'none'; frame-src 'none'; child-src 'none'; worker-src 'none'; ...
```

`frame-src` 与 `child-src` 都是 `none`，CF 版的双 iframe 标题页无法在小黑盒里加载。
因此采用 Btoy 版的单场景实时沙盘标题页：同一页面里先铺一个示例，交叉淡入时重建场景。

## 平台能力适配

- `hbSDK.viewport.setDisplay({ orientation: 'landscape', fullscreen: true })`：全屏横屏，`show` 事件后重新请求。
- `hbSDK.viewport.getWindowInfo()`：读取安全区，写入 `--toy-safe-*`（沿用 Btoy 的舞台 CSS 变量名）。
- 1040 设计宽度的 CSS 缩放舞台：`src/heybox/container.ts`，实际视口小于 1040 时等比缩小。
- 触摸判定：`isTouchDevice()`，不再依赖 `AndroidBridge`。
- 页面不上网：构建后的 `connect-src 'none'`，代码里没有 fetch/XHR。

## 去掉的能力

- 仅原生模式（`nativeMode.ts`、`NativeOnlyButton.tsx`、标题页入口、`taste.ts` / `App.tsx` / `TopBar.tsx` / `Layouts.tsx` 中的开关）。
- Android 壳：实时壁纸安装、返回键退出、`Android/data` 文件桥、`public/android-bridge.js`。
- 标题页「结束模拟」。
- Web Worker 路径：`plans.ts` 改为主线程逐帧规划；`orders.ts` 关闭后台车体生成；`sound/shelf.ts` 在 Worker 创建失败时回退主线程合成。
- B 站 Toy 云存档（`src/toy/cloud.ts`）：本版使用 `localStorage`。

## 搬运说明弹窗

`src/ui/HeyboxNotice.tsx`，每会话显示一次，横屏后出现：

- 标题：小黑盒小程序 · 搬运说明
- 原作者 UID、开源仓库与分支 `小黑盒toy-version`
- 不包含 B 站水印说明（按要求删除）
- 许可提示与「我知道了，开始搭建」
