# Toy 移植记录

## 目标环境

- B站 Toy 静态托管：`https://www.bilibili.com/toy/<slug>/index.html`
- Toy SDK 3.x（线上实测 3.3.3）：容器状态、方向 / 沉浸模式、云存储
- 手机 B站 App 9.9.0+ 才支持 `getContainerState` / `setContainerMode`；Web 预览会抛 `unsupported`，均已静默降级

## 布局视口与安全区

手机 Toy 的 shell 用 iframe 打开作品，iframe 的真实宽度是 844 等 CSS 像素时，`viewport width=1040`
在 iframe 里不生效，v002 因此只显示了 1040 设计稿的左边一块（标题竖排、右侧调度台被切掉）。

v003 改为：

- `viewport` 是 `width=device-width`。
- `.app` 仍是 1040 设计宽度，`container.ts` 在每次尺寸变化时写
  `--toy-stage-w` / `--toy-stage-h` / `--toy-stage-scale`（`width` 取 `max(1040, innerWidth)`，
  `scale = innerWidth / width`），CSS 用 `transform: scale()` 把整个舞台铺到宿主视口。
- 舞台内部看到的尺寸一直是 1040×480.6（844×390 的手机上），所以 Canvas、面板、文字和点击目标
  不需要任何响应式分支。R3F 的 `Canvas` 传 `resize={{ scroll: false, offsetSize: true }}`，
  否则 `getBoundingClientRect` 会返回缩放后的 844，画布只占舞台的 81%。
- Toy SDK 的 `safeArea` 是真实 CSS 像素，写入 `--toy-safe-*` 前乘以 `1 / scale`；顶部只取
  `min(safeArea.top, 4px)`，右侧 / 底部 / 左侧仍照 SDK 的值。
- 顶栏单独缩到自身的 90%（`html[data-toy-page='1'] .topbar { transform: scale(.9); transform-origin: 0 0 }`），
  因此它上移并变矮，右侧也会自然空出约 10% 的宽度。B站右上角的气泡落在这段空位里，不需要把整张画面缩小；
  画布、调度台、零件盒仍按完整 1040 舞台尺寸绘制。

安全区不能写在 `.app` 的 `padding` 上：面板都是 `position: absolute`，绝对定位的包含块是 padding box，
`padding-top` 并不会把它们顶下去。因此 App 的内容包在 `.app-body` 中，`.app-body` 用
`inset: var(--toy-safe-top) var(--toy-safe-right) var(--toy-safe-bottom) var(--toy-safe-left)`。

## 方向

火车沙盘设计稿是 1040 × 468 的横屏。页面启动时直接请求容器切换方向，**不画任何竖屏页面**：

- 触屏设备请求 `setContainerMode({ orientation: 'landscape', immersive: true })`；桌面端只请求 landscape。
- 初始请求发生在渲染前；首屏 SDK 通道尚未就绪时，启动后 1.3 秒、2.8 秒各补一次，页面从后台回来和方向变化时也会再请求。
- 转屏成功时容器进入横屏 / 沉浸模式；`onContainerChange` 随后把安全区降为实际值，容器模块继续负责安全区让位。
- 请求失败时（Web 预览、旧版 B站 App）不创建引导卡、不提供“继续竖屏”按钮，也不额外占一层 DOM。
- 参考桌球 Toy 的顺序：先走平台 `setContainerMode`；仍竖屏时，在玩家真正点击或按键后尝试 Fullscreen +
  `screen.orientation.lock('landscape')`，等待 1.2 秒看是否真的转过去。整个过程不创建任何竖屏页面。

## 首屏加载

手机 Toy 上 v002 打开很慢，v003 起的取舍（v005 继续沿用）：

- `index.html` 内联加载卡（约 2 KB），模块脚本还没到时先显示「正在铺桌子…」。
- 手写字体从主 CSS 拆成 `font-*.css`，由 `requestIdleCallback` 异步加载；主 CSS 从约 750 KB 降到 31 KB。
- 生成字体子集时 `keepBeside: false`：不再把 62 个通用 / 拉丁 / 假名回退字体（约 2.68 MB）打进 Toy 包，
  只保留 CSS 里实际字形子集。界面上没出现过的自定义名字回退到系统楷体。
- 音效不在首屏同步预合成：1.2 的 `startSound()` 把首次唤醒推迟约 1.2 秒，并只合成当时需要的声音；Toy 不再额外加 3.5 秒的空闲 Worker。
- 没有本地存档时，Toy 默认打开「起步小圈」（16 块轨道、62 个场景、2 列车），而不是对象多几倍的「小镇环线」。
  桌面版和已有存档不受影响。
- v004 本地 844×390（字体热缓存）模拟：FCP 约 0.09 秒，Canvas 首次画完约 0.50 秒。
- v005 合入 1.2 后，无缓存首次加载在无 GPU 的 headless 环境约 5.3 秒（新增 1.2 资源解析 + 模型准备），
  二次热加载 Canvas 约 0.53 秒；内联加载卡保证这段时间不是白屏。

## 进入横屏后的搬运说明

`ToyNotice` 是普通 React 覆盖层，放在 `.app-body` 内，因此跟随舞台缩放、也给宿主头部让位：

- 只在 `inToyContainer()` 为真、且 `innerWidth >= innerHeight` 后出现；启动时如果还在竖屏，监听 resize /
  `onContainerChange`，并在 0.35 / 1.3 / 2.6 秒各补查一次。
- 每个浏览器会话只显示一次（`sessionStorage: train-sandbox:toy-notice:v1`）；用户点「我知道了，开始搭建」后才写入。
- 弹窗展示时用捕获阶段的 `keydown` 监听挡住游戏快捷键；按钮自动获得焦点。
- 仓库地址只写成可选的纯文本，不做成外链——Toy 不允许作品内跳站外。
- 文案：原作者 B站 UID 175974006、原版 GitHub 开源、AI 搬运适配、本搬运版在 APK 仓库的 `Btoy-version` 分支开源、
  B站水印用于溯源且无法撤销、版权和最终解释权归原作者；脚注保留 PolyForm Noncommercial 1.0.0。

## 云存档格式

`train_meta` 是 JSON，形状如下：

```json
{
  "v": 1,
  "at": 1798637447831,
  "a": { "n": 12, "h": "r32kj1", "l": 10052, "t": 1798637447509 },
  "b": { "n": 12, "h": "c9b21d", "l": 10160, "t": 1798637447105 }
}
```

- `a` 当前桌面、`b` 我的布局；每块是 Base64 ASCII 字符串，最多 900 字符。
- 键总数上限 128：1 个 meta + 1 个 sound + 最多 126 个块。
- 写入前会校验每个值不超过 1024 字节；写入后如果分块变少，用一次 `removeCloudStorage(keys)` 清掉旧尾块。
- 启动时先读 meta/sound（一次请求），再按 meta 里的数量批量读块（第二次请求）；没有轮询。
- 我的布局以云端为准，本地 `localStorage` 只是缓存；缓存最多约 4,000,000 字符，可以只保存一部分。
- 保存布局时先更新应用内列表；本地有空间就同时写入本地缓存，没有空间就直接上传云端并立即冲刷。云端恢复后，本地按「具名优先、较新优先」写入能放下的部分，页面仍显示完整的云端布局列表。
- 当前桌面仍然先写本地，约 9 秒后合并上云；启动时只在云端更「新且未被本次会话交互改过」时采用云端当前桌面。
- 初次进入没有本地存档时，不能把启动自动保存的默认示例误判成玩家编辑；用 `hadLocalActiveAtStart` / `userInteracted` 区分。
- 采用云端当前桌面后重新加载页面，并暂时禁止旧页面的 `pagehide` 自动保存写回旧桌面。
- 一张示例桌子约 10–160 KB，gzip + Base64 后约 5–44 块；8 张较大布局共 107 个云键的实测通过。

### v007 本地缓存只存一部分，布局以云端为主

- `putOnShelf` 在本地缓存满或不可用时，如果处于 Toy 容器内就接受这次保存，不再让「存满了」挡住布局保存；并派发 `train:shelf-overflow` 事件让云端立即冲刷。
- 云端保存不再从 `localStorage` 读布局列表，而是读取应用当前 `kept` 状态，因此本地放不下的布局也会进入云存档。
- 云端恢复时，即使本地缓存写不下，`kept` 状态仍按云端的完整列表设置；本地只按「具名优先、较新优先」缓存能放下的部分。
- 新增 `shelf-cloud.test.ts`：验证本地缓存满时 Toy 仍接受保存并转由云端保存；无 Toy 云存储时仍拒绝。
- 浏览器实测（模拟 Toy SDK、本地塞入 4,000,000 字符占位）：本地缓存满后保存布局，本地新键不存在，云端立即出现 6 个分块 + meta；重新载入页面后，布局从云端恢复到「我的布局」，画布正常。

### v008 设置页加入原作者主页入口（仅 Btoy）

- 设置面板底部新增“原作者”一栏和「前往原作者主页」按钮，目标为 `https://space.bilibili.com/175974006`。
- 使用普通 `<a target="_blank" rel="noopener noreferrer">` 在新标签页打开，明确不在 Toy iframe 内加载作者主页。
- 设置面板底部增加一行 `Toy 迭代号（008）`，迭代号从 `toy-version.txt` 读取。
- Btoy 的 `.topbar` 提升到 `z-index: 20`，避免设置面板向下覆盖控制器时被遮住；CF 镜像不受影响。
- 只修改 Btoy 的 `Settings.tsx` 与 `slips.css`；CF 镜像保持原样，不带此入口。

### v010 同步 APK v008 / v009，高级放置设置的平台差异

- 同步 APK `1.2.0.v008` / `v009`：外挂 T/K 轨道系统选择器、轨道/场景两栏零件盒、三指平移（`forcedPan`）、首次点按位置修正、自动吸附与无碰撞开关。
- 自动吸附允许所有端使用：`autoSnap` 只关闭额外的同长宽组件对齐；轨道端口、道路端头、贴轨与贴边等原生吸附始终保留。
- 无碰撞在所有端显示开关，但只有触屏能开启；桌面点按时提示“不支持该版本”，实际仍不允许重叠。`cursor.ts` 中 `overlap = isTouchDevice() && noCollision`。
- `BuildLayer` 保留 Toy 的 `isTouchDevice()` 判定和 CSS 缩放下的 `box.width / box.height` 射线修正；`CameraRig` 保留双指旋转 / 平移的 `dragRatio` 校正，并合并上游的三指平移逻辑。
- Btoy 与 CF 版本统一为 `1.2.0.v010`；CF 继续保留自己的横屏修复和设置页「下载APK版」按钮。

### v011 同步 APK v010 的三个独立外挂选择条

- 轨道系统、轨枕、坡道拆成三个独立 `parts-strip`，固定在零件盒右侧，尺寸约为原来的 80%。
- 轨枕条只在当前分类原版有轨枕选项时显示；坡道条只在当前分类有坡道且选中可走坡道的铁轨时显示；隐藏任一条不改变其他条位置。
- 版本统一为 `1.2.0.v011`。

### v012 修复外挂选择条在 Windows / 桌面字体下的重叠

- 根因：三个选择条使用固定 `top: 20/108/222px`，Windows 字体度量或文字换行后，前一条高度超过预留距离，就会与下一条边框 / 文字重叠。
- 改为 `.parts-strips` 绝对定位容器 + `display:flex; flex-direction:column; gap:6px`，三个 `.parts-strip` 改为 `position:static`，高度各自自适应，固定间距不再依赖字体。
- 版本统一为 `1.2.0.v012`。

### v013 设置页「转横屏」按钮

- 设置面板新增“屏幕”一栏和「转横屏」按钮。
- Btoy 调用 Toy 容器的 `setContainerMode({ orientation: 'landscape' })`；CF 在触屏点击时重新走“先请求全屏、再调用 `screen.orientation.lock('landscape')`”的路径。
- 设置面板内容过长时限制高度并允许纵向滚动，防止底部按钮落在屏幕外。

### v014 同步 APK v019 / v020 的开始页面（Btoy 不使用 iframe）

- APK v020 的开始页用两个 iframe 各自运行一个实时场景做交叉淡入淡出；B站 Toy 环境不能使用 iframe，所以 Btoy / CF 采用 v019 的单场景方案：同一个页面内切换官方示例，用纸张遮罩（`.title-fade`）淡出、切换并预热下一段后再淡入，不引入 iframe、不截图。
- 新增 `src/ui/TitleScreen.tsx`、`src/ui/styles/title.css`、`src/app/title.ts`；标题页显示版本号（读取 `toy-version.txt`）、新开沙盘、继续旅程、创意工坊（无碰撞 / 自动吸附 / 大地图 mod）。Btoy 没有“结束模拟”（网页无法自行退出应用）。
- 演示期间 `quietSounds(true)` 静音、`pauseAutosave(true)` 暂停写盘；离开标题页后恢复。`startTitleDemo()` 会先备份真实桌面，点“继续旅程”原样恢复。
- 同步 v020 的 0.95 倍演示速度、80–120 km/h 随机目标速度、相机向左偏移 5% 给右侧菜单留位置、`titleSnap()` 让镜头直接到位。
- 同步“大地图 mod”：`largeMap` 关闭时桌面最大 4800 × 4800 mm，打开可到 9600 × 9600 mm；已存在的更大桌面不会被缩小，只是不能继续增大。
- 开始页里的无碰撞开关在桌面端同样提示“不支持该版本”；自动吸附所有端可用。
- 标题页位于 `.app-body` 内，安全区由 Toy 容器变量处理，`title.css` 不再使用 APK 的 `--safe-*` 变量。

### v015 同步 APK v024 的壁纸功能（网页降级为下载图片）

- 同步 `takeSnapshot()` / `SnapshotTaker`：在墨线渲染完成后读取 Canvas 当前画面并转为 JPEG；截图只包含沙盘场景，不含任何按钮、面板或弹窗。
- APK 用 `AndroidBridge.setWallpaper(kind, image)` 交给系统壁纸管理器；Btoy / CF 没有该桥接，`WallpaperButtons` 改为把图片下载为 `train-sandbox-home-wallpaper.jpg` / `train-sandbox-lock-wallpaper.jpg`，用户可在相册中手动设为桌面或锁屏。
- 标题页“创意工坊”和设置页都加入壁纸一栏；标题页只在场景准备完成后启用按钮。
- APK v024 的隐藏 iframe 场景 20Hz 降频 / 可见场景 1.75× 分辨率上限只针对 v020 的双 iframe 标题页；Btoy / CF 使用单场景，天然没有隐藏场景，因此不需要这套 iframe 性能逻辑。

### v016 撤掉壁纸功能

- 按维护者要求，Btoy 与 CF 都移除设置页和标题页创意工坊里的“壁纸”入口，并删除 `Snapshot.tsx` / `WallpaperButtons.tsx` 及其引用；网页版不保留壁纸下载。

## 触屏

APK 分支用 `window.AndroidBridge` 判断触屏。Toy 版改为 `(pointer: coarse)` 或移动端 UA + touch；
桌面鼠标仍是一点即放，触屏则是「第一下预览、原地第二下才放下」。旋转 / 换端 / 放下 / 删除工具条沿用原 APK 分支。

### 1.2 双指手势在缩放舞台下不跟手的修复

- `OrbitControls` 用 `element.clientHeight` 把手指位移折算成转角；Toy 的舞台经 CSS 缩放后，
  `clientHeight` 是 1040 设计稿的高度（476 px），而手指位移是屏幕高度（约 386 px），所以旋转 / 平移偏慢约 19%。
- `CameraRig` 创建控件后包一层 `rotateLeft` / `rotateUp` / `pan`：参数乘以
  `designHeight / visualHeight = page.clientHeight / page.getBoundingClientRect().height`。三个方法在每帧都会重新读这个比例，
  转屏、缩放后仍然成立。单指平移与双指旋转都跟手；点击仍由 R3F 自己按 `offsetSize` 的舞台坐标处理。
- `BuildLayer` 的触屏射线从 `(clientX - box.left) / size.width` 改为除以屏幕实际 `box.width` / `box.height`，
  因此缩放舞台上的两下放置仍落在手指下方。
- 本机验证：844×390 下比例 1.2334；调用 `controls.rotateLeft(0.1)` 后相机方位角变化 0.12334 rad（等于 0.1 × 1.2334），
  未包装时只有 0.1 rad。

### v006 触屏默认精细画质（APK v006 体验优化）

- 原版 APK 用 `AndroidBridge` 判断手机外壳；Toy / CF 没有 Android 外壳，改用 `isTouchDevice()`：
  `(pointer: coarse)` 或移动端 UA + touch。手机、平板进入 Toy 默认选择「精细」画质；桌面鼠标仍是「自动」，也可在设置里手动切换。
- 精细模式在触屏上不再先降低分辨率：`ladder('fine', …)` 直接取 `min(max(fine.finest, screen), 3)` 的清晰度，
  并且只保留一档 60 帧；渲染压力通过降低帧率消化，画面线条更清楚。没有 `AndroidBridge` 的桌面保持原来的两档（清晰 60 帧 + 降分辨率 30 帧）。
- 相关测试改为 `touch-quality.test.ts`：在测试中让 `isTouchDevice()` 为真（`__TOY_TEST__`），
  验证 1040×468、屏幕倍率 2.32 时精细档只有 1 步，`rate: 60` 且 `fineness >= 2.32`。
- 同时同步 APK v015 的观景退出修复：触屏观景时显示常驻「退出观景」按钮，提示文字从 Esc 改为「返回键」。

## 验证

- `npm run typecheck`
- `npm run test:toy`（除上游 `desktop/layouts.test.ts` 的 Windows chmod 用例外通过）
- `touch-quality.test.ts` 通过（触屏精细档保持屏幕分辨率）
- 浏览器中加载真实构建，配合模拟 Toy SDK 验证：
  - 安全区 56 px 时：844×390 手机上顶栏 top≈15.4 px、right≈750.5 px（0.9 倍后），画布仍为 844×390；1120×540 上顶栏 top≈18 px、right≈996.8 px，画布仍为 1120×540
  - 844×390 iframe：`.app` 舞台 1040×480.6、scale 0.8115，标题不再换行，调度台完整可见；Canvas 的 CSS 尺寸 844×390、绘制缓冲 1040×481
  - 触屏两段式点按：第一次 0 块 + ghost，第二次 1 块
  - 云存档：当前桌面 6 块、布局 12 块；多布局 107 个键、最大 value 900；新设备恢复 active + shelf
  - 启动即自动 `setContainerMode({orientation:'landscape',immersive:true})`，页面不生成竖屏引导 DOM
- `toy_doctor.py dist --slug train-sandbox-toy` → 0 error / 0 warning

## v023：同步上游 APK v057（v036→v057）

- 并入上游引擎改动：相机近裁剪 / 视线修正、绘制缓存、0–100 性能评分与自动画质帧率、轮轨声与鸣笛多普勒。
- AI 沙盘更新为 8 张（新增赤岩矿谷、花丘薰风·薰衣草丘陵线、松岭云栈、云栖茶谷；移除云岬茶港），并新增后台 `aiWorker` 预构建 AI 表格。
- Toy 保留单页自绘标题页、无 iframe、无实时壁纸；CF 保留双 iframe 标题页，并把新增 `aiWorker` 一起内嵌进单文件离线 HTML（共 4 个 worker）。

## v024：同步上游 APK v068（v057→v068）

- 新增“活城市”造景动效：车、船、行人在运转模式按 AI 活动，低端机和掉帧时自动降级；Toy/CF 在创意工坊提供“活城市”开关。
- 画质改为纯手动选择（`auto` 已移除），默认 `fine`；`CHOICES` 与设置文案同步调整。
- 新增逻辑 FPS 显示、120Hz 请求、大场景分批挂载、道路拖动、右侧通行与弯道路径修正等引擎更新；保留 Toy 单页 / CF 双 iframe 自定义标题外壳。

## v025：同步上游 APK v075（v068→v075）

- 新增“调度员”mod（站名、时刻表、自动调速/停靠/折返/扳道岔/转车台/出入库），Toy/CF 创意工坊提供开关；游戏内顶栏增加“调度员”入口。
- 新增日志记录与设置页日志导出（APK 可用）；语言改为跟随系统（中文简体 / 其他英语），移除原手动语言切换。
- 双击站台/站房显示站名、连续站台合并车站、自动运行方向与到站判断修正等；保留 Toy 单页 / CF 双 iframe 标题外壳。
