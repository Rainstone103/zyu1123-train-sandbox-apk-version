# 火车沙盘 · Android APK 移植版

[zyu1123/train-sandbox](https://github.com/zyu1123/train-sandbox) 的 Android 移植版，非官方作品。
当前上游版本为 **1.2.0**；原项目用 Electron 在 Windows / macOS 上运行，这里把同一套页面装进 Android 系统 WebView。
APK 不内置浏览器内核；除设置系统壁纸所需的普通 `SET_WALLPAPER` 权限外，没有额外权限。

- 最新公开 Release：见 [Releases](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/releases)（当前为 **1.2.0.v025**）
- 当前版本：**1.2.0.v025**（上游 1.2.0，第 025 号修改版）
- 包名：`io.github.zyu1123.trainsandbox`
- 源代码许可：[PolyForm Noncommercial 1.0.0](LICENSE)。这是 source-available 许可，**不是 OSI 认证的开源许可证**，禁止商业使用。
- 主分支不附带 AI 生成的布局；AI 生成的沙盘放在 **`AI-created-sandbox`** 分支的 `deepseek-v4.1-flash-1214/` 目录，不混入官方内置布局。

![标题页：实时官方沙盘场景、车头视角与四个入口](docs/android-title.png)
![零件盒：标题右边是轨道/场景/地形，左栏分类，右栏零件](docs/android-parts.png)
![上游 1.2 地形](docs/terrain.webp)
![驾驶室前方视角](docs/android-cab.png)

## 安装与运行

1. 从 [Releases](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/releases) 下载最新 APK。
2. Android 8.0（API 26）及以上；横屏使用。
3. 完全离线：不申请任何权限，不读取公共存储，不需要网络。
4. 页面依赖系统 **Android System WebView** 的 WebGL2；请保持 WebView 较新。
5. 自签名 APK 第一次安装时，系统要求允许安装未知来源应用。
6. 发布包使用维护者统一的发布签名；仓库不包含签名私钥。后续版本请用同一签名覆盖安装，才能保留存档。使用了地形、K 轨或 1.2 新零件的布局，旧版 1.1.0 的包打不开，请使用本版或更新版本。

## 上游 1.2 的内容

- **地形**：零件盒新增“地形”页，可以堆山、挖低、挖河、抹顺、整平、复原；一次涂抹算一步，可以撤销。Android 上用一根手指按住沙盘拖动即可。
- **隧道和桥**：山堆过普通轨道会自动变成隧道；河从铁路桥和高架下面流过，桥墩一直立到河底；房子和树跟着地面升降。
- **第 13 个官方示例布局“两山一河”**：两条隧道、两座铁路桥，可以继续改地形。
- **K 轨**：轨道零件盒里 T 轨（TOMIX）和 K 轨（KATO）分开放，中间用转接轨接上；另有伸缩轨、转车台、机车库、更多角度的弯道、宽边轨道、岛式/高架站台等。
- **全选搬动、道岔高亮、急弯慢行、重联和长编组、观景模式、画质设置**等 1.2 功能。
- 标题页：启动时第一张官方沙盘立即开始运行，标题页保留“正在摆桌子……”20 秒，等场景画面和镜头都准备好后再显示沙盘；每段模拟 20 秒，模拟以 0.95 倍速运行；每列车的功率按“最高速度 × 功率 / 100 = 80～120 km/h 中的随机目标”设置。标题页同时运行两个独立的场景；隐藏场景只跑 20Hz 模拟、不重绘画面，提前 20 秒备好下一段，可见场景的标题渲染分辨率上限为 1.75 倍，以减少标题页卡顿；到切换时两个实时场景交叉淡入淡出，不再用截图，也没有纸面空帧或加载帧；只有 OPPO / Realme / OnePlus 自动使用挖孔安全区，其他屏幕不做安全区，场景铺满。标题与四个按钮在右侧，使用圆角、半透明奶白毛玻璃，无纸张底纹；菜单为“新开沙盘 / 继续旅程 / 创意工坊 / 结束模拟”。
- 本移植版保留并适配了 Android 触屏操作：零件盒、两下放置（落在第一次点到的位置）、搭建时三指平移、收起调度面板、前方视角左右微调、大桌面 mod（关闭 4800×4800，开启 9600×9600）、系统保存对话框等；模组面板中有自动吸附与无碰撞开关。
- **系统壁纸**：游戏“模组”和标题页“创意工坊”可把当前沙盘场景设成桌面壁纸或锁屏壁纸；图片只含场景，不含操作界面。ColorOS 系机型的锁屏会调用系统壁纸确认界面。

## 相对上游的改动

- `android/`：完整 Android 壳（`MainActivity.java`、`LayoutStore.java`）、资源、图标、构建脚本。
- `index.html`：1040 CSS 像素宽视口、Android 桥脚本。
- `public/android-bridge.js`：`window.layoutFolder`、剪贴板、保存对话框。
- `src/main.tsx`、`src/ui/saveAs.ts`、`src/ui/App.tsx`、`src/ui/TouchKeys.tsx`、`src/ui/styles/android.css`：Android 文件导入、导出、触屏操作条与短屏适配。
- `src/ui/Controller.tsx`、`src/ui/styles/controller.css`、`src/app/panel.ts`：框内墨线 `v` 收起调度面板，右下角“调度”恢复；收起 / 展开不改变地图视角。
- `src/ui/parts/PartsBox.tsx`、`src/ui/parts/SceneryParts.tsx`、`src/ui/styles/parts.css`：零件盒主从布局。标题和说明字号缩小 20%，`轨道 / 场景 / 地形` 选择器在标题右侧；轨道系统 T / K、轨枕和坡道选择器拆成三个独立的外挂条，固定在零件盒右侧，字体和控件约为原来的 80%；当前分类原版没有轨枕选项时自动隐藏轨枕条，当前分类没有坡道或没选中可走坡道的铁轨时自动隐藏坡道条，隐藏任一条不会移动其他条的位置；轨道和场景从分类开始分两栏，左栏是分类，右栏是具体零件；地形页显示地形工具。
- `src/scene/track/BuildLayer.tsx`、`src/scene/Scene.tsx`：触屏零件两下放置（第一次预览，相近位置第二次才落下，落下位置以第一次为准）；搭建时三指拖动强制平移，不放下零件、不涂地形。
- `src/scene/camera/CameraRig.tsx`、`src/scene/Table.tsx`、`src/core/board.ts`：驾驶室左右微调 ±20°、大桌面相机和阴影范围、9600 × 9600 mm 上限。
- `src/ui/TitleScreen.tsx`、`src/app/title.ts`：标题页与实时沙盘演示；演示时暂停自动保存，继续时恢复缓存，新开时清空；标题演示按 10 秒轮换并淡入淡出、慢放。
- `src/ui/Mods.tsx`、`src/ui/Settings.tsx`：顶栏新增“模组”面板，放置无碰撞、自动吸附与大地图 mod；设置面板保留画质与道岔指示。
- `src/app/taste.ts`：无碰撞（组件可重叠）、自动吸附（只控制额外的同长宽组件对齐；轨道端口、道路端头、贴轨、车道等原生吸附始终保留）与大地图 mod（4800/9600）开关。
- `src/ui/styles/hints.css`：应用内提示显示在触摸条和所有面板之上。

## Android 触屏操作

| 桌面版 | Android 版 |
| --- | --- |
| `R` 旋转、`F` 换端 | 搭建时触摸条“旋转”“换端” |
| `Delete` 删除选中物 | 选中后触摸条“删除” |
| `Esc` 放下 / 关闭 | 触摸条“放下”；Android 返回键也发 `Esc`（连按两次退出应用） |
| 鼠标滚轮 / 右键 / WASD | 单指拖动平移，双指缩放和旋转；搭建时三指拖动强制平移 |
| 零件盒拖到桌上 | 点零件拿起来，再点桌面放下 |
| 鼠标悬停预览 | 轨道 / 场景零件先点一下预览，在相近位置再点一下才放下（落在第一次点到的位置）；地形工具按住屏幕拖动 |
| 拖 `.json` 到窗口 | “布局 → 我的布局 → 导入文件”，或用文件管理器“打开方式 / 分享”给火车沙盘 |
| 导出文件 | 系统“保存到…”文件选择器 |
| 更改布局文件夹 | 系统文件夹选择器（SAF），之后读写都在该文件夹 |

## 零件盒与桌面

- 零件盒标题和说明仍在顶部，字号缩小 20%；`轨道 / 场景 / 地形` 选择器放在“零件盒”标题右侧。
- 轨道：T / K 轨选择器外挂在零件盒右侧；盒内分两栏，左栏是“常用 / 直线 / 曲线 / …”分类和枕木、坡道等筛选，右栏是当前分类的零件卡片。
- 场景：左栏分类，右栏场景卡片。
- 地形：单列显示堆山、挖低、挖河、抹顺、整平、复原六种工具和刷子大小；按住沙盘拖动来改地形。
- 桌面大小最大支持 **9600 × 9600 mm**；相机、阴影范围和读取旧布局的尺寸校验都按这个上限处理。

## 布局文件

布局文件是普通 JSON，一个文件一张桌子。导入后会把布局存进当前布局文件夹；应用内置 13 个上游官方示例布局。主分支不额外附带 AI 生成的布局，AI 布局在 `AI-created-sandbox` 分支里。

布局文件夹默认是应用专属的
`Android/data/io.github.zyu1123.trainsandbox/files/layouts`；
可用界面上的“更改位置”改到自己在系统里选的文件夹（Android 11+ 的 `Android/data` 限制导致“打开文件夹”只能显示和复制路径）。

## 版本号与发布节奏

- 版本号规则：`{上游 package.json 版本}.v{第几次修改，三位}`，例如 `1.2.0.v005`。每次打包递增一版，都会把 APK 给维护者并推送源码；通常每累计到 5 的倍数（v005、v010、v015…）才把包体上传到 GitHub Release。`v007` 按维护者的特别安排发布；`v015` 已撤回，`v017`、`v024`、`v025` 按维护者的特别安排发布。
- 修改次数记录在 `android/iteration.txt`。Android 的内部 `versionCode` 不随版本名重编而下降：`android/version-code.txt` 记住上次使用的编号，每次打包只增不减（当前基线为 `10200042`，即 v025 的编号；之后每次打包继续递增）。
- `v005` 是第 5 次修改；`v006` 修复画质（只推源码）；`v007` 修复桥的颜色选择器遮挡零件编号；`v008` 加入外挂轨道选择器、三指平移、双击首位放置、自动吸附与无碰撞开关；`v009` 明确自动吸附开关只控制额外同长宽对齐，轨道端口、道路端头与贴边等原生吸附始终保留；`v010` 把轨枕与坡道选择器也外挂，拆成三个独立条并缩到约 80%，按原分类条件自动隐藏；`v011` 加入标题页、实时沙盘演示、模组面板与大地图 mod（只推源码）；`v012`–`v014` 继续调整标题页的安全区、15 秒分段、预建下一段、静音与毛玻璃；`v015` 加入标题页开场视频（事后撤回）；`v017` 去掉视频，保留“正在摆桌子……”加载提示、15 秒启动预缓存与标题 UI 点击声，顶部横条改用原生安全区；标题页切换继续预建下一段并遮住新场景几帧。`v018` 把加载提高到 20 秒、标题模拟恢复原速，切换时新场景先跑 20 秒；顶部横条撑满屏幕、内容让开安全区，翻转手机后重新读取挖孔安全区；`v019` 只对 OPPO / Realme / OnePlus 自动读取挖孔安全区，其他屏幕按普通屏幕处理（无安全区），横条压缩到全部按钮可见，运行时的调度面板保持横向；`v020` 把上方横条和运转调度栏恢复上游 1.2.0 原版（忽略安全区），横条额外保留“模组”菜单并整体字号缩至 0.9 倍。`v024` 加入锁屏 / 桌面壁纸控件并公开发布；`v025` 修复 ColorOS 直接写锁屏被系统忽略的问题，锁屏改用系统确认界面。当前最新 Release 为 `v025`。
- 每次发布附带 APK 和对应源码。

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

产物在 `dist-android/火车沙盘-<版本>.apk`。构建脚本不使用 Gradle，也不依赖 AndroidX：它用 aapt2、javac 和 d8 手工打包，因此 APK 较小（约 4.8 MB）。签名使用 `apksigner`，包含 v1 / v2 / v3。

`android/build.sh` 不包含任何密钥、密码或个人路径；CI 或本地构建请通过环境变量提供。`ANDROID_SDK`、`ANDROID_BUILD_TOOLS`、`ANDROID_JAR`、`AAPT2`、`APKSIGNER`、`D8_JAR` 可按需覆盖。

## 目录

- `android/` — WebView 壳、布局文件夹桥、资源与构建脚本
- `src/` — 原版的页面源码（React + three.js）
- `desktop/` — 原版桌面打包相关源码与字体许可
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

## 致谢

感谢原项目作者 zyu1123 做出这个沙盘及 1.2 的地形、K 轨和观景模式，以及所有让原项目得以运行的开源代码作者。
