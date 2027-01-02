# 比赛资源

| 文件 | 内容 |
|---|---|
| `layout-template.json` | 最小布局模板，可复制后填入 `pieces` / `scenery` / `trains` |
| `reference/README.md` | 官方参考沙盘说明与 10% 雷同红线 |
| `reference/红岩小镇.json` | 官方参考：**1.3 版本新增**，美国西部小镇、双线、红岩荒漠与过河弓形大桥 |
| `reference/两山一河.json` | 官方参考：**1.2 版本新增**，两山夹一河、单线、桁架桥、隧道与地形 |
| `reference/都市双线环线.json` | 官方参考：内外圈双线环城、南北两站、渡线换圈 |
| `reference/新干线大车站.json` | 官方参考：大桌面、新干线四股轨道、高架与普通铁路站场 |
| `../FORMAT.md` | 布局 JSON 字段、pose、列车、导入说明 |
| `../PROMPT.md` | 发给模型的统一提示词 |
| `../RULES.md` | 赛制、评审与自动发版规则 |

游戏源码（用于确认 1.3.0 的零件 ID、场景 ID 和地形格式）：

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

> 参考沙盘只能用来参考**风格**，不能照抄布局；参赛作品与任一现有沙盘的布局雷同不得超过 10%。详见 `reference/README.md` 和 `../RULES.md` 第 5 节。
