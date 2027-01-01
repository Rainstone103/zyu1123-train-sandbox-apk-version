# 火车沙盘 · Android APK 移植版

[zyu1123/train-sandbox](https://github.com/zyu1123/train-sandbox) 的 Android 移植版，非官方作品。

**当前移植的上游版本是 1.3.0**（原版第 1.3 版；上游用 Electron 跑在 Windows / macOS 上，这里把同一套页面装进 Android System WebView）。界面字体是 **悠哉字体（Yozai）**，后备为 Kaiti SC / KaiTi；随包附 SIL OFL 许可。

- 最新公开 Release：[Releases](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/releases)（当前 **1.3.0.v032**）
- 当前版本：**1.3.0.v032**（上游 1.3.0，第 032 号修改版；versionCode 10300032）
- 包名：`io.github.zyu1123.trainsandbox`
- 源代码许可：[PolyForm Noncommercial 1.0.0](LICENSE)。这是 source-available 许可，**不是 OSI 认证的开源许可证**，禁止商用。

## 上游 1.3 新增内容（全部保留）

- **欧美列车**：法国、德国、英国、瑞士、美国的 17 种车；TGV、欧洲之星、ICE、飞行苏格兰人、冰川快车、大男孩、Acela 等，按国家分在车库里。
- **更多国车**：智能动车组多款涂装、CR300、CR200J 新涂装、和谐1D、东风4D，以及旧车的更多涂装。
- **最多 99 列车**，货物列车最多 120 节、机车客车最多 24 节。
- **自由摘挂**：按 `X` 点车厢连接处，车厢可以留在股道，机车会自己挂上，不同车辆可混编。
- **驾驶室点头看**：在“前方”里拖动鼠标/手指或 WASD 转头，能回头看整列车；双击看回前方。之前 Android 的外置 90° 转头 mod 已删除，统一按官方 1.3 实现。
- **欧美场景**、新的官方示例“阿尔卑斯山谷”和“红岩小镇”。
- **天气、季节、昼夜**：右上角“天气”；春、夏、秋、冬，清晨、白天、黄昏、夜晚，晴、阴、雨、雪、雾；“流转”会自己走过一天。夜里车灯、车窗、路灯和房屋灯会亮。
- **自由连接的马路**、**高架下摆马路/田地/河流/停车场**、**自定义 3D 模型**（可作为列车或场景，可导出分享）、**长按搬动**、**框选**、**坡度自定义**、**地形带动轨道自动升降**。
- 原版 1.2 的地形、隧道、桥、K 轨、站台、转车台、信号机、观景模式、画质和长编组等继续保留。

## 相对原版 1.3 的增减

### 增加的 Android / 移植功能

- **Android 壳**：APK、WebView 渲染、系统文件选择/保存、剪贴板、返回键、横屏、离线运行；Android 8.0+，依赖系统 WebView 的 WebGL2。
- **标题页**：上游 1.3 直接进沙盘，这里增加了标题页和实时沙盘演示。两个独立场景同时模拟，20 秒一段交叉淡入淡出；标题场景 0.95 倍速，隐藏场景 12FPS、不重绘；每个场景随机会比当前提前 0–8 秒开始；可见场景的渲染分辨率有上限。
- **第一次打开**：“新开沙盘”会先导入默认示例；真正进入沙盘超过约 0.0001 分钟后，再“新开沙盘”才是全新空地图。
- **实时壁纸**：车头 / 跟车 / 全景；使用**当前场景和当前车头**；全景俯视并随横竖屏旋转；所有列车遇断头、红灯或相遇自动掉头；壁纸只运行一个固定场景、不自动切换。车头/跟车画面约缩小到一半。
- **实时壁纸设置**：只在标题页“创意工坊”里调整帧率 5/15/20/30/60/Max 和画质粗糙/精细；Max 跟随系统最高刷新率，精细画质性能不足先降帧率；运行中的壁纸会重新载入。
- **Android 触屏**：两下放置、单指拖动框选、三指平移（搭建和运转都可用）、双指缩放/旋转；外挂轨道系统/轨枕/坡道选择条；手机版零件盒主从布局；收起调度面板；Android 返回键。
- **“我的布局 / AI沙盘 / 示例布局”**：新增 AI 沙盘页，内置 5 张 AI 设计布局（澜江云岭、湖光矿影、雾港夕照、潮岬盐田·三角潮环、云岬茶港），点卡片就能铺到桌上。
- **模组**：无碰撞、额外的同长宽自动吸附；标题页“创意工坊”提供“仅原生”开关（见下）。
- **字体与界面**：Android 版使用悠哉字体；标题页、按钮、手机安全区和零件盒适配。
- **OPPO / Realme / 一加** 自动读取挖孔安全区；其他屏幕按普通屏幕处理。

### 没有移植或暂时关闭的

- **Windows / macOS 桌面版**（Electron 安装器、桌面菜单等）不在 Android APK 中。
- **大地图 mod 已移除**：不再提供 9600 × 9600 mm 开关，桌面最大固定为 4800 × 4800 mm；旧版“换文件夹”功能也停用。
- **多语言**：上游 1.3 的系统语言翻译保留；但本移植新增的标题页、壁纸、AI 沙盘、模组等界面目前仍是中文。
- **旧的 90° 车头按钮 mod**：已按维护者要求撤掉，改为官方 1.3 的拖动/WASD/双击转头。
- 静态壁纸、锁屏壁纸等旧移植功能不包含在内；本移植只保留实时壁纸。

## 仅原生模式

只有标题页“创意工坊”里有一个 **仅原生** 按钮（游戏内“模组”没有）：

- 点击后会写入一个 0 字节标记文件：
  `Android/data/io.github.zyu1123.trainsandbox/files/test/don't load mod.lst`
- 写入后应用会重新载入：标题页、所有 mod（无碰撞、自动吸附、实时壁纸、AI沙盘等）都会关闭，直接进入原版 1.3 的沙盘界面。
- **只能手动删除上述文件才能关闭仅原生模式**；应用内没有关闭按钮。
- 读取旧数据：旧版内部 `layouts`、旧 SAF 布局文件夹和旧 WebView localStorage 仍会作为只读来源读取，复制到 Android/data。所有新写入都在 `Android/data/io.github.zyu1123.trainsandbox/files` 下；布局文件夹不再允许更改位置。
- 本版的布局、WebView localStorage（`data/webstorage.json`）和仅原生标记都在 `Android/data/io.github.zyu1123.trainsandbox/files` 下；旧位置只读兼容。

## Android 触屏操作

| 桌面版 | Android 版 |
| --- | --- |
| `R` 旋转、`F` 换端 | 搭建时触摸条“旋转”“换端” |
| `Delete` 删除选中物 | 选中后触摸条“删除” |
| `Esc` 放下 / 关闭 | 触摸条“放下”；Android 返回键也发 `Esc`（连按两次退出应用） |
| 鼠标左键拖动平移 / 框选 | 搭建时单指拖动框选；三指平移。运转时单指平移/旋转，三指平移 |
| 鼠标滚轮 / 右键 / WASD | 双指缩放和旋转；三指平移；外接键盘可用 |
| 零件盒拖到桌上 | 点零件拿起来，再点桌面放下 |
| 鼠标悬停预览 | 零件先点一下预览，再在相近位置点一下才放下；地形工具按住屏幕拖动 |
| 拖 `.json` / 模型到窗口 | “布局 → 我的布局 → 导入文件”或“我的”模型里用系统文件选择器；也可用文件管理器“打开方式 / 分享” |
| 导出文件 | 系统“保存到…”文件选择器 |

## 数据与版本

- 布局文件：`Android/data/io.github.zyu1123.trainsandbox/files/layouts`（过渡版可读取旧内部布局或旧 SAF 文件夹，复制后只写这里）。WebView 的 localStorage：`Android/data/io.github.zyu1123.trainsandbox/files/data/webstorage.json`。
- 仅原生标记：`Android/data/io.github.zyu1123.trainsandbox/files/test/don't load mod.lst`。
- 版本号规则：`{上游 package.json 版本}.v{第几次修改，三位}`。每次打包递增一版并推送源码；`v032` 为本次 1.3 更新公开发布。
- `v024`–`v027` 的 Release 已撤回；`v029`、`v031` 只推源码未发布 Release；`v028`、`v030` 按维护者安排发布。完整历史见下方。

## 构建

需要：

- Node.js 22+ 和 npm
- JDK 17
- Android SDK：platform `android-35`、build-tools `35.0.0`（包含 `aapt2`、`lib/d8.jar`、`apksigner`）
- 你自己的发布签名 keystore（仓库不包含私钥）

```bash
npm ci --ignore-scripts

export ANDROID_SDK=/path/to/android-sdk
export KEYSTORE=/path/to/your-release.keystore
export KEY_PASS='…'
export KEY_ALIAS=dsh

./android/build.sh

# 页面已经构建好时可只重打 APK；也可把产物复制到手机下载目录
COPY_TO=/sdcard/Download/DSH-Go SKIP_WEB=1 ./android/build.sh
```

产物在 `dist-android/火车沙盘-<版本>.apk`。构建脚本不使用 Gradle，也不依赖 AndroidX；签名使用 `apksigner`，包含 v1 / v2 / v3。

## 目录

- `android/` — WebView 壳、布局文件夹桥、仅原生标记、资源与构建脚本
- `src/` — 上游 1.3 页面源码及 Android 移植改动
- `desktop/` — 上游桌面打包相关源码与字体许可
- `public/android-bridge.js` — 把 WebView 原生能力接成页面接口
- `docs/` — 上游文档图与 Android 端截图
- `THIRD-PARTY-NOTICES.md` — 随应用分发的开源库许可

## 许可与声明

- 原项目 `zyu1123/train-sandbox` 的代码、模型和图片使用 **PolyForm Noncommercial 1.0.0** 授权；允许在非商业目的下使用、修改、转发，转发须附带许可。本移植版的修改同样按该许可提供。**不得商用。**
- 该许可不是 OSI 认证的开源许可证，仓库按上游要求公开源码（source-available），并非放弃版权。
- 字体：悠哉字体（Yozai），SIL Open Font License 1.1，见 `desktop/licenses/Yozai-OFL.txt`。
- 第三方开源库的许可见 `THIRD-PARTY-NOTICES.md`；APK 内也附带 `LICENSE.txt`、`Yozai-OFL.txt` 和 `licenses.md`。
- 本作品为个人非官方作品，与各铁路公司、车辆厂、模型厂无关；车身上的公司标志、车名和涂装归各自权利人所有，不在上述授权范围内。轨道零件尺寸参考 TOMIX Fine Track 与 KATO ユニトラック，相关商标归各自权利人；购买请支持官方正版。
- Android 移植、界面调整与打包：Rainstone103。原始项目与作者：zyu1123。

## 版本历史

- `v005`–`v010`：Android 移植早期；外挂轨道选择器、三指平移、两下放置、自动吸附和无碰撞开关。
- `v011`–`v020`：标题页、实时沙盘演示、模组面板；标题页全屏化、20 秒双场景、0.95 倍速、隐藏 12FPS；OPPO / Realme / 一加挖孔安全区；顶栏和调度栏恢复上游原版。
- `v024`–`v027`：静态壁纸、锁屏修复、实时壁纸、取消静态壁纸；v024–v027 的 Release 已撤回。
- `v028`：实时壁纸使用当前场景和当前车头；首次打开默认示例；列车自动掉头；当时的 90° 转头按钮 mod（v032 已删除）。
- `v029`：壁纸帧率和画质、标题场景随机提前 0–8 秒、隐藏 12FPS；不发布 Release。
- `v030`：90° 转头按钮做成可开关 mod（v032 已删除）；公开发布。
- `v031`：新增 AI 沙盘标签；不发布 Release。
- `v032`：移植上游 1.3；改用官方驾驶室转头；单指框选、三指平移；增加仅原生模式；布局、WebView 存储只写 Android/data；大地图 mod 移除；公开发布。

## 致谢

感谢原项目作者 zyu1123 做出这个沙盘及 1.3 的欧美列车、天气、模型、场景和公路，以及所有让原项目得以运行的开源代码作者。
