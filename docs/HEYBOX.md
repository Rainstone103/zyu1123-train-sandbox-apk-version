# 小黑盒小程序移植记录

## 版本

- 上游：`zyu1123/train-sandbox` 1.3.0（exe 版）
- 起点：`Rainstone103/zyu1123-train-sandbox-apk-version` 的 `main` 分支 `1.3.0.v068`
- 手机版 v033：去掉搭建模式单指框选（`TouchArea`），单指拖拽改回移动视角；框选仍用顶部按钮 / `B` 键，三指平移保留。
- 手机版 v034–v036：前方/驾驶室摄像机抬高 0.25 倍；招牌贴图绘制后补一帧刷新；AI 布局地图 SVG 裁切在卡片内；标题页 15 秒作者署名浮窗（文本改为「小黑盒小程序版本」）；超宽屏标题菜单两列。v034 的 `index.html` 超宽 viewport JS 不适用于本移植的设备宽度 + CSS 舞台缩放方案，超宽屏适配由 `heybox/container.ts` 完成。
- 手机版 v058–v068：新增「活城市」mod（车/船/行人 AI；车辆靠右 4 mm；道路弯路真实圆弧；固定 20Hz 步进；低端机不启用；精细画质掉帧按行人→船→车暂停）；右下角 FPS 逻辑帧率；移除自动画质改为手动流畅/均衡/精细（默认精细）；大地图景物每帧 260 件分批挂载；框选模式单指平移/双指画框；自由道路单指拖线、双击结束；操作区换行修复；活城市开关加入标题页与游戏内设置（我们放在游戏内「设置 → 高级设置」）；FPS 样式 `hud.css`。
- 手机版 v041–v057：AI 沙盘更新为 8 张（新增花丘薰风·薰衣草丘陵线、松岭云栈、云栖茶谷，移除云岬茶港等旧项）；性能评分与按分档的自动画质/帧率；标题页改为 8 张场景图每 3 秒轮播（本移植因 iframe 被 CSP 禁止，始终轮播，不进入双 iframe 动态场景）；前方模式近裁剪面恢复 2、取消抬高与侧向探出、隧道内保持中线；轮轨声轨缝声按整列车长度分组；AI 布局后台 Worker 预构建不移植，改为点开时主线程构建。
- 手机版 v037–v040：标题页「模组设置」逐项启用/禁用（无碰撞、自动吸附、AI 沙盘、驾驶舱转头、前方视角抬高、轮轨声、鸣笛多普勒；壁纸/仅原生两项不移植）；AI 沙盘更新到 `ai-layouts-20270102-022220`（新增赤岩矿谷、移除云岬茶港，四张更新）；布局地图按全部内容等比缩放；点按蓝闪与文字选择关闭；低端机默认自动画质；触摸缩放/旋转关闭阻尼；驾驶舱转头后可回正；轮轨声与鸣笛多普勒可关闭。
- 本分支：`小黑盒toy-version`，当前版本 `1.3.0.v005`（清单 SemVer `1.3.4`）
- 小程序 ID：`01a2d1c8-c251-7025-b381-af3671422eda`

## 为什么没有双 iframe 标题页

小黑盒小程序构建器（hb-sdk 0.10.3）在小程序页面里注入的 CSP 为：

```text
default-src 'none'; connect-src 'none'; frame-src 'none'; child-src 'none'; worker-src 'none'; ...
```

`frame-src` 与 `child-src` 都是 `none`，CF 版的双 iframe 标题页无法在小黑盒里加载。
因此采用 Btoy 版的单场景实时沙盘标题页：同一页面里先铺一个示例，交叉淡入时重建场景。

## 平台能力适配

- **强制横屏**：不再调用 `hbSDK.viewport.setDisplay`。宿主窗口竖屏时，`#root` 交换宽高并 `rotate(90deg)`（与一杆清台相同）；宿主已是横屏时不旋转。旋转时通过输入适配把 pointer 的 clientX/clientY/offsetX/offsetY、`getBoundingClientRect`、`elementFromPoint` 映射回未旋转的逻辑坐标。
- **标题页**：`TitleScreen.tsx` 使用 8 张场景图轮播（`src/ui/assets/title/title-1..8.webp`），不会启动标题 WebGL 场景；`main.tsx` 也不再调用 `startTitleDemo`。
- **性能评分**：`src/app/device.ts` 给出 0–100 分，`pacing.ts` / `pace.ts` / `quality.ts` 据此选择自动档位，设置页显示评分。
- **AI 布局**：`src/data/ai-layouts` 为 v057 的 8 张；未移植 `aiWorker.ts` 后台预构建，点开时主线程构建。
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
