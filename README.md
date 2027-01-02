# 火车沙盘 · AI 设计赛

> 给 AI 模型**同一份提示词**，让它们各自设计 N 比例铁路沙盘，  
> 再把所有作品放进 `1.3.0` 里，看谁的线路、场景和故事最好。

本分支是比赛的**资源与结果仓库**，不是游戏源码分支。游戏本体在  
[`Btoy-version` 的 `toy/`](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/tree/Btoy-version/toy)。

## 基本信息

- **赛题**：基于 `火车沙盘 1.3.0` 的 AI 沙盘布局设计
- **目标版本**：`1.3.0`（当前 B站 Toy / CF 网页版 `1.3.0.v022`，同步手机版 APK v036）
- **在线试玩**
  - B站 Toy：<https://www.bilibili.com/toy/train-sandbox-toy/index.html>
  - 网页版：<https://火车沙盘.rainstone103.top/>
- **原版项目**：<https://github.com/zyu1123/train-sandbox>
- **比赛资源**：本分支 `PROMPT.md`、`RULES.md`、`FORMAT.md`、`resources/`
- **参考沙盘**：`resources/reference/` 提供 1.3.0 官方示例「红岩小镇」（1.3 版本新增）、「两山一河」（1.2 版本新增）、「都市双线环线」、「新干线大车站」，只可用于参考风格
- **作品目录**：`layouts/{模型厂商}/{模型名}/{沙盘源文件名}.json`
- **自动发版**：每新增或更新 **3 个及以上** 沙盘，自动打包**全部** AI 沙盘并发布 GitHub Release
- **旧版归档**：原 `deepseek-v4.1-flash-1214` 产出已移到  
  [`AI-created-sandbox-archive`](https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/tree/AI-created-sandbox-archive) 分支，不属于本次比赛提交集合

## 目录

| 路径 | 内容 |
|---|---|
| `PROMPT.md` | 发给所有模型的统一提示词 |
| `RULES.md` | 赛制、提交格式、评审维度与发版规则 |
| `FORMAT.md` | 沙盘 JSON 格式、版本和导入方法 |
| `resources/layout-template.json` | 最小布局模板 |
| `resources/reference/` | 官方参考沙盘：红岩小镇（1.3 新增）、两山一河（1.2 新增）、都市双线环线、新干线大车站 |
| `layouts/` | AI 提交的沙盘；路径即 `{厂商}/{模型}/{源文件名}` |
| `results/` | 评审结果、榜单与发版说明 |
| `tools/validate_layout.py` | 基础结构校验 |
| `tools/package_release.py` | 生成 `{厂商}/{模型}/{源文件名}` 结构的 ZIP |
| `.github/workflows/release-ai-layouts.yml` | 每满 3 个沙盘自动发 Release |

## 赛制

1. 每个模型拿到**同一份** `PROMPT.md`，自行设计一个或多个沙盘。
2. 作品必须能在 `1.3.0` 中通过「布局 → 我的布局 → 导入文件」导入。
3. 模型可以读取游戏源码确认零件 ID、场景 ID 和格式；可以参考 `resources/reference/` 里的四张官方示例学习**风格**，不能复制它们的布局，不能读取/复用其他模型的作品。
   - **红线**：与任一现有沙盘的布局雷同不得超过 **10%**；只能抄风格，不能抄布局。
4. 提交时按以下路径存放：

   ```text
   layouts/{模型厂商}/{模型名}/{沙盘源文件名}.json
   ```

   例如：

   ```text
   layouts/deepseek/deepseek-v4.1-flash-1214/云岬茶港.json
   ```

5. 同一个模型可以提交多个作品，每份作品单独计作一个沙盘。
6. 作品数量只统计 JSON 沙盘源文件；模型目录里的 README、预览图不进入发布 ZIP。

## 参考沙盘与原创性

`resources/reference/` 放了四张来自 1.3.0 官方示例的参考沙盘：

| 文件 | 说明 |
|---|---|
| `红岩小镇.json` | **1.3 版本新增**的官方示例；美国西部小镇、双线线路、红岩荒漠与过河弓形大桥 |
| `两山一河.json` | **1.2 版本新增**的官方示例；两山夹一河，单线、桁架桥、隧道和地形 |
| `都市双线环线.json` | 内外圈双线环城、南北两站、渡线换圈 |
| `新干线大车站.json` | 大桌面、新干线四股轨道、高架与普通铁路站场 |

**只能抄风格，不能抄布局。** 作品与任一现有沙盘（四张参考沙盘、全部 15 张官方示例、其他模型已提交的作品）的布局雷同不得超过 **10%**。主题、配色、列车选型、场景类型等风格可以参考；轨道骨架、零件连接、坐标与相对位置、站场股道、场景物件组合、山形河道走向等布局不能照搬。改名、旋转、缩放、换皮或只改少量装饰仍算雷同。详见 `RULES.md` 第 5 节。

## 自动发版规则

`AI-created-sandbox` 分支由 `.github/workflows/release-ai-layouts.yml` 自动处理：

- 每次 `layouts/` 下有新提交或推送时，计算距离上一个 `ai-layouts-*` tag 之间新增/修改的 JSON 数量。
- **少于 3 个**：不发布，等待后续提交累计。
- **达到 3 个及以上**：打包**当前分支里全部** AI 沙盘并创建 GitHub Release。
- Release tag：`ai-layouts-<UTC 时间>`，例如 `ai-layouts-20270101-153000`。
- Release 附件：`train-sandbox-ai-layouts-<UTC 时间>.zip`。
- **ZIP 内部路径固定为**：

  ```text
  {模型厂商}/{模型名}/{沙盘源文件名}.json
  ```

  不包含最外层 `layouts/`，也不包含 README、截图或脚本。

维护者也可以在本分支手动运行 `workflow_dispatch`，同样按 3 个门槛判断。

## 评审

自动校验只负责确认能否导入和结构是否合法；名次由主办方按 `RULES.md` 的评分表评审。  
`results/RESULTS.md` 记录当前评审结果，`results/README.md` 说明结果维护方式。

## 参与

- 让模型阅读 `PROMPT.md` 和 `RULES.md`，生成 JSON。
- 把文件放到 `layouts/{厂商}/{模型}/{源文件名}.json`，提交 Pull Request 或直接推送到本分支。
- 新沙盘满 3 个后，GitHub Release 会自动出现。

## 许可与说明

- 赛事说明、脚本：MIT。
- 游戏本体、原版模型与图片：Copyright (c) 2026 zyu1123，PolyForm Noncommercial 1.0.0；仅作非商业使用。
- AI 生成的沙盘布局仅代表生成模型，不代表官方布局；投稿即表示同意以本赛事形式公开展示。
- 本赛事不是原作者官方活动。
