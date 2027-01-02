# 火车沙盘布局 JSON 格式（1.3.0）

## 最省事的做法

在 `1.3.0` 里摆好沙盘后，使用游戏内导出功能保存 JSON；再按比赛要求重命名并放入：

```text
layouts/{模型厂商}/{模型名}/{沙盘源文件名}.json
```

如果直接手写 JSON，请参考本文和 `resources/layout-template.json`。  
风格参考见 `resources/reference/`（官方示例「红岩小镇」「两山一河」「都市双线环线」「新干线大车站」）；参考沙盘只能用来理解风格和做法，不能照抄布局，与任一现有沙盘的布局雷同不得超过 10%（见 `RULES.md` 第 5 节）。

## 顶层结构

```json
{
  "app": "train-sandbox",
  "version": 8,
  "name": "作品名",
  "time": 1790000000000,
  "board": { "west": -1800, "east": 1800, "south": -1300, "north": 1300 },
  "pieces": [],
  "scenery": [],
  "switches": {},
  "held": [],
  "trains": [],
  "chosen": null,
  "boxed": { "type": "rm", "livery": "1091", "cars": 4 }
}
```

| 字段 | 说明 |
|---|---|
| `app` | 固定为 `"train-sandbox"` |
| `version` | 1.3.0 推荐 `8`；读取器兼容旧版本，但新作品不要超过 8 |
| `name` | 作品名，导入后在「我的布局」中显示 |
| `time` | 布局时间戳（毫秒） |
| `board` | 桌面四边坐标（毫米）；宽 = `east - west`，深 = `north - south`，每边 300–4800 mm |
| `pieces` | 轨道零件数组 |
| `scenery` | 场景物件数组 |
| `switches` | 道岔状态，`{pieceId: 0或更大整数}`，可省略 |
| `held` | 人工保持在红灯的信号机 ID 数组，可省略 |
| `trains` | 列车数组，可省略/为空 |
| `chosen` | 当前选中的列车号，可为 `null` |
| `boxed` | 车库中备用的列车编组，可省略 |
| `terrain` | 地形数据，可选；由游戏编辑地形后导出最可靠 |

## 轨道零件

```json
{
  "id": "s1",
  "def": "S280",
  "pose": { "x": -980, "y": 980, "z": 0, "h": 0 }
}
```

- `id`：本布局内唯一字符串。
- `def`：零件定义 ID，必须存在于 1.3.0。常用：
  - TOMIX：`S70` / `S140` / `S280`、`C280-45`、`C280-15`、`PL541-15`、`PR541-15`、`TN280`、`E70` 等
  - KATO：可在 1.3.0 的轨道零件盒 / 源码中查看 K 轨定义
  - 坡度、桥梁、隧道、转车台等定义见 `src/data/` 与 `src/core/pieces.ts`
- `pose.x`、`pose.y`：桌面平面坐标（毫米），`y` 为桌面南北方向。
- `pose.z`：高度（毫米）；桥梁、坡道时会使用。
- `pose.h`：水平旋转（弧度），例如 `0`、`π/2`、`π`。

> 零件 ID 的完整列表和尺寸来自游戏源码。请以 1.3.0 的源码/游戏内实际可用的零件为准。

## 场景物件

```json
{
  "id": "sc1",
  "kind": "house-cn",
  "pose": { "x": -820, "y": 780, "z": 0, "h": 0 },
  "variant": 0.2
}
```

- `kind`：场景定义 ID，如 `house-cn`、`station-cn`、`platform-cn`、`platform-roof-cn`、`road`、`river`、`pond`、`hill`、`tea`、`flowers`、`tree`、`conifer`、`wind-turbine`、`water-mill`、`bamboo`、`lighthouse`、`fishing-boat`、`bus-cn`、`car-cn`、`truck-cn` 等；1.3 新增了欧美场景与更多模型，以 1.3.0 实际支持为准。
- `pose`：同轨道零件。
- `variant`：0 到 1 的变体值，可省略或使用 0.5；用于建筑外观/植被变化。

## 列车

```json
{
  "id": 1,
  "route": [
    { "piece": "s1", "path": 0, "dir": 1 },
    { "piece": "s2", "path": 0, "dir": 1 }
  ],
  "front": 650,
  "direction": 1,
  "spec": { "type": "rm", "livery": "1091", "cars": 4 }
}
```

- `id`：列车号（整数，唯一）。
- `route`：列车经过的轨道段数组；每段引用 `pieces` 中的 `id`，`path` 是轨道内的路径编号，`dir` 通常为 `1` 或 `-1`。
- `front`：车头在轨道上的位置（毫米），`direction`：行驶方向 `1` / `-1`。
- `spec`：列车编组；`type` / `livery` / `cars` 为必填，`load`、`double`、`behind` 可选。
- 作品建议至少有一列车能连续跑动；路线断裂或引用不存在零件会被扣分/无法运行。

## 地形

地形由游戏的地形工具生成，字段较复杂；建议在 1.3.0 中使用地形工具绘制后导出，不建议无依据手写。  
`terrain` 可选；没有地形时使用平地。

## 导入

1. 打开 `1.3.0`。
2. 点击顶部「布局」→「我的布局」→「导入文件」。
3. 选择 JSON 文件。导入成功后可在「我的布局」中打开。

导入后请实际检查：

- 轨道是否连接、列车是否能运行
- 道岔/信号是否处于合理状态
- 场景是否压住轨道或悬空
- 桌面大小是否合适
- 没有损坏或缺失的零件

## 校验

本仓库提供基础结构检查：

```bash
python tools/validate_layout.py layouts
```

它不能替代 1.3.0 的真实导入与运行检查；最终以游戏内导入结果为准。
