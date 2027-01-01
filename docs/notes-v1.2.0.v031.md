# 火车沙盘 Android 1.2.0.v031（不发布 GitHub Release）

versionCode `10200050`。本版生成源码和本机 APK，不创建 GitHub Release/tag；当前公开最新 Release 仍是 v030。

## 布局页 AI 沙盘
- 布局抽屉新增第三个标签，顺序为：我的布局 / AI沙盘 / 示例布局。
- “AI沙盘”收录 5 张 AI 设计沙盘：
  - 澜江云岭（moonshot / kimi-k3.2-flash）
  - 湖光矿影（qwen / qwen3.8-flash）
  - 雾港夕照（seedcode / seedcode-v1）
  - 潮岬盐田·三角潮环（tencent / hy4）
  - 云岬茶港（deepseek-v4.1-flash-1214，早期作品）
- 卡片显示轨道地图、列车、轨道块数和作者；点击即可铺到桌上，原布局可用“撤销”找回。
- 这 5 张布局来自仓库 AI 沙盘提交：前 4 张来自 `ai-layouts-20270101-133514` 标签，云岬茶港来自 `AI-created-sandbox-archive` 分支。
- 部分 AI 布局保存的列车路线比列车本身短；读取 AI 沙盘时用列车前端重新找位置，避免列车在加载时丢失。
- 其余游戏行为、车头旋转 mod、壁纸和标题页保持 v030。
