# 火车沙盘 Android 1.3.0.v033

本次为公开发布，APK 为 `TrainSandbox-1.3.0.v033.apk`，versionCode `10300033`。v032 的 Release 和 tag 已撤回，由本版替代。

## 本版改动
- 搭建模式下的单指拖拽改回**移动桌面视角**；三指平移仍然保留（搭建和运转页都可用）。
- 框选仍由上方“框选”按钮 / 键盘 `B` 进入；不再因为单指拖拽自动进入框选。
- 其余与 v032 相同：上游 1.3.0 全部功能、官方驾驶室转头、单指框选已移除、仅原生模式、Android/data 存储、大地图 mod 已移除。

## 保留的 v032 行为
- 上游 1.3.0：欧美列车、99 列车、120 节货物、自由摘挂、官方驾驶室转头、欧美场景、天气昼夜、自由马路、自定义 3D 模型、长按搬动、框选、坡度、地形跟随轨道等。
- Android：标题页、首次默认示例、实时壁纸、AI 沙盘、OPPO 挖孔安全区、零件盒手机布局、官方触屏适配。
- 仅原生：只在标题页“创意工坊”有按钮；写入 `Android/data/io.github.zyu1123.trainsandbox/files/test/don't load mod.lst`；开启后标题页、所有 mod、上方“模组”菜单一并消失，开局按“继续”；只能删除该文件恢复。
- **三指平移不在仅原生模式的禁用名单中**：搭建和运转页都继续可用；单指拖拽移动视角也不受影响。
- 数据：布局、WebView localStorage、仅原生标记写入 `Android/data/io.github.zyu1123.trainsandbox/files`；旧位置只读兼容并复制；大地图 mod 已移除。

## 许可
PolyForm Noncommercial 1.0.0（source-available，禁止商用，非 OSI 认证开源许可证）；字体 Yozai，SIL OFL 1.1；第三方许可见 `THIRD-PARTY-NOTICES.md`。非官方移植。
