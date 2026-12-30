# 火车沙盘 · Android APK 移植版

[zyu1123/train-sandbox](https://github.com/zyu1123/train-sandbox) 的 Android 移植版，非官方作品。
原项目用 Electron 在 Windows / macOS 上运行；这个版本把同一套页面装进 Android 系统 WebView。
APK 约 4.2 MB，不内置浏览器内核，也没有任何额外权限。

- 最新 Release：见 [Releases](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/releases)
- 当前版本：**1.1.0.v005**（上游 1.1.0，迭代 005）
- 包名：`io.github.zyu1123.trainsandbox`
- 布局示例：[examples/火车沙盘-江南春晓.json](examples/火车沙盘-江南春晓.json) — 在「布局 → 我的布局 → 导入文件」里选它即可
- 源代码许可：[PolyForm Noncommercial 1.0.0](LICENSE)。这是 source-available 许可，**不是 OSI 认证的开源许可证**，禁止商业使用。

![零件盒：轨道/场景在标题右边，左栏分类、右栏零件](docs/android-parts.png)
![示例布局 江南春晓](docs/android-jiangnan.png)
![驾驶室前方视角](docs/android-cab.png)

（图为 1040×468 横屏下的界面；手机上的 WebView 会按屏幕缩放。）

## 安装与运行

1. 从 [Releases](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/releases) 下载对应版本的 APK，或使用仓库外构建的安装包。
2. Android 8.0（API 26）及以上；横屏使用。
3. 完全离线：不申请任何权限，不读取公共存储，不需要网络。
4. 页面依赖系统 **Android System WebView** 的 WebGL2；请保持 WebView 较新。
5. 自签名 APK 第一次安装时，系统会要求允许安装未知来源应用。
6. 发布包使用维护者统一的发布签名；仓库不包含签名私钥。后续版本请用同一签名覆盖安装，才能保留存档。

## 能做什么

原版功能全部保留：铺轨 / 场景 / 桥隧、最多 6 列车、编组、信号与进站选股道、运行、合成音效、12 张示例布局、布局存取 / 导出 / 导入、零件清单复制与 CSV、布局检查、俯视 / 斜视 / 跟车 / 前方视角、桌面大小和撤销 / 重做。

Android 端与触屏有关的操作：

| 桌面版 | Android 版 |
| --- | --- |
| 手里零件 `R` 旋转、`F` 换端 | 搭建时上方触摸条的“旋转”“换端” |
| `Delete` 删除选中物 | 选中后触摸条的“删除” |
| `Esc` 放下 / 关闭 | 触摸条“放下”；Android 返回键也会发 `Esc`（连按两次退出） |
| 鼠标滚轮 / 右键 / WASD | 单指拖动平移，双指缩放和旋转 |
| 零件盒拖到桌上 | 点零件拿起来，再点桌面放下 |
| 悬停预览、再点击放置 | 地图上**先点一下预览**，在相近位置再点一下才放下；点远一点只是挪动预览。鼠标、触控笔在 Android 版里同样按两下。桌面版仍是一下。 |
| 拖 `.json` 到窗口 | “布局 → 我的布局 → 导入文件”，或用文件管理器“打开方式 / 分享”给火车沙盘 |
| 导出文件 | 系统“保存到…”文件选择器 |
| 更改布局文件夹 | 系统文件夹选择器（SAF），之后读写都在该文件夹 |

其他 Android 端改动：

- **零件盒**：标题和说明仍在顶部，字号缩小 20%；`轨道 / 场景` 选择器放在“零件盒”标题右侧。下方从分类开始分两栏：左侧是分类 / 筛选的大菜单（选轨道时只到“信号”，选场景时从“车站”开始），右侧是具体可选的零件。
- **右侧调度面板**：面板框内右上角有一个墨线 `v`，点击收起；收起后右下角有“调度”按钮可恢复。收起 / 展开**不改变地图视角**。
- **前方视角**：在驾驶室视角中左右拖动屏幕，可以左右微调视线，最多 ±20°；切换视角后归零。
- **桌面大小**：最大支持 **9600 × 9600 mm**（桌面大小面板的滑条范围也扩大到此）。
- 应用内提示（例如“存好了”）显示在触摸条和所有面板之上，不会被遮住。
- 不内置 Electron / Chromium，APK 无 `.so`，运行时复用系统 WebView；退到后台时先让页面保存，再暂停 WebView 定时器；不启用 `largeHeap`；渲染清晰度沿用原版自适应逻辑。

## 桌面大小

“桌面大小”里的宽 / 深滑条现在支持 300–9600 mm；相机、阴影范围和保存校验都按 9600 × 9600 的上限调整。超过上限的尺寸在读取旧布局时会被拒绝并回退到默认桌面。

## 布局文件

布局文件是普通 JSON，一个文件一张桌子。导入后会把布局存进当前布局文件夹。示例 `examples/火车沙盘-江南春晓.json` 是一圈带待避线的环线，里面有水乡小镇、湖心亭、砖塔、四合院、稻田、花田、柳树以及一列人民型蒸汽客车和一列东风 4B 客车。

布局文件夹默认是应用专属的
`Android/data/io.github.zyu1123.trainsandbox/files/layouts`；
可用界面上的“更改位置”改到自己在系统里选的文件夹（Android 11+ 的 `Android/data` 限制导致“打开文件夹”只能显示和复制路径）。

## 版本号与发布节奏

- 版本号规则：`{上游 package.json 版本}.v{迭代次数，三位}`，例如 `1.1.0.v005`。
- 迭代次数记录在 `android/iteration.txt`。`versionCode` 由上游主 / 次 / 修版本和迭代次数计算，保证递增。
- **每累计到 5 的倍数（v005、v010、v015…）发布一次 GitHub Release**。当前 `1.1.0.v005` 是首个公开 Release。v001–v003 是本地迭代版本。
- 每次发布附带 APK、布局示例和对应源码。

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

# 可选：把产物复制到手机下载目录；已经有构建好的页面时可跳过 vite 构建
COPY_TO=/sdcard/Download/DSH-Go SKIP_WEB=1 ./android/build.sh
```

产物在 `dist-android/火车沙盘-<版本>.apk`。构建脚本不使用 Gradle，也不依赖 AndroidX：它用 aapt2、javac 和 d8 手工打包，因此 APK 很小。签名使用 `apksigner`，包含 v1 / v2 / v3。

`android/build.sh` 不包含任何密钥、密码或个人路径；CI 或本地构建请通过环境变量提供。`ANDROID_SDK`、`ANDROID_BUILD_TOOLS`、`ANDROID_JAR`、`AAPT2`、`APKSIGNER`、`D8_JAR` 可按需覆盖。

## 目录

- `android/` — WebView 壳、布局文件夹桥、资源与构建脚本
- `src/` — 原版的页面源码（React + three.js）
- `desktop/` — 原版桌面打包相关源码与字体许可
- `examples/` — 可导入的布局文件
- `public/android-bridge.js` — 把 WebView 原生能力接成页面接口
- `docs/` — 上游文档图与 Android 端截图
- `THIRD-PARTY-NOTICES.md` — 随应用分发的开源库许可

## 相对上游的改动

- `android/`：完整 Android 壳（`MainActivity.java`、`LayoutStore.java`）、资源、图标、构建脚本。
- `index.html`：1040 CSS 像素宽视口、Android 桥脚本。
- `public/android-bridge.js`：`window.layoutFolder`、剪贴板、保存对话框。
- `src/main.tsx`、`src/ui/saveAs.ts`、`src/ui/App.tsx`、`src/ui/TouchKeys.tsx`、`src/ui/styles/android.css`：Android 文件导入、导出、触屏操作条与短屏适配。
- `src/ui/Controller.tsx`、`src/ui/styles/controller.css`、`src/app/panel.ts`：框内收起调度面板。
- `src/ui/parts/PartsBox.tsx`、`src/ui/parts/SceneryParts.tsx`、`src/ui/styles/parts.css`：零件盒双栏布局与标题右侧的轨道/场景选择器。
- `src/scene/track/BuildLayer.tsx`、`src/scene/Scene.tsx`：触屏两下放置与预览保持。
- `src/scene/camera/CameraRig.tsx`、`src/scene/Table.tsx`、`src/core/board.ts`：驾驶室左右微调、大桌面相机/阴影范围、9600 mm 上限。
- `src/ui/styles/hints.css`：提示显示在操作条之上。

## 许可与声明

- 原项目 `zyu1123/train-sandbox` 的代码、模型和图片使用 **PolyForm Noncommercial 1.0.0** 授权；允许在非商业目的下使用、修改、转发，转发须附带许可。本移植版的修改同样按该许可提供。**不得商用。**
- 该许可不是 OSI 认证的开源许可证，仓库按上游要求公开源码（source-available），并非放弃版权。
- 字体：悠哉字体（Yozai），SIL Open Font License 1.1，见 `desktop/licenses/Yozai-OFL.txt`。
- 第三方开源库的许可见 `THIRD-PARTY-NOTICES.md`；APK 内也附带 `LICENSE.txt`、`Yozai-OFL.txt` 和 `licenses.md`。
- 本作品为个人非官方作品，与各铁路公司、车辆厂、模型厂无关；车身上的公司标志、车名和涂装归各自权利人所有，不在上述授权范围内。轨道零件尺寸参考 TOMIX Fine Track，TOMIX 是株式会社トミーテック的商标；购买请支持官方正版。
- Android 移植、界面调整与打包：Rainstone103。原始项目与作者：zyu1123。

## 致谢

感谢原项目作者 zyu1123 做出这个沙盘，以及所有让原项目得以运行的开放源代码作者。
