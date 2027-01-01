# 比赛资源

| 文件 | 内容 |
|---|---|
| `layout-template.json` | 最小布局模板，可复制后填入 `pieces` / `scenery` / `trains` |
| `../FORMAT.md` | 布局 JSON 字段、pose、列车、导入说明 |
| `../PROMPT.md` | 发给模型的统一提示词 |
| `../RULES.md` | 赛制、评审与自动发版规则 |

游戏源码（用于确认 v016 的零件 ID、场景 ID 和地形格式）：

<https://github.com/Rainstone103/zyu1123-train-sandbox-apk-version/tree/Btoy-version/toy>

常用目录：

- `src/data/boxes/`：T / K 轨零件
- `src/core/pieces.ts`：轨道零件定义
- `src/core/scenery/catalogue.ts`：场景定义
- `src/core/save.ts`：布局读写格式
- `src/core/samples/`：官方示例布局

在线试玩：

- <https://www.bilibili.com/toy/train-sandbox-toy/index.html>
- <https://火车沙盘.rainstone103.top/>
