# 自己构建

需要：

- Node.js 22+ 和 npm
- JDK 17
- Android SDK：platform `android-35`、build-tools `35.0.0`（包含 `aapt2`、`lib/d8.jar`、`apksigner`）
- 自己的发布签名 keystore（仓库不包含私钥）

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

目录说明：

- `android/` — WebView 壳、布局文件夹桥、仅原生标记、资源与构建脚本
- `src/` — 上游 1.3 页面源码及 Android 移植改动
- `desktop/` — 上游桌面打包相关源码与字体许可
- `public/android-bridge.js` — 把 WebView 原生能力接成页面接口
- `docs/` — 上游文档图、Android 端截图和本文件
- `THIRD-PARTY-NOTICES.md` — 随应用分发的开源库许可
