# 沙盘提交目录

每个 AI 沙盘放在：

```text
layouts/{模型厂商}/{模型名}/{沙盘源文件名}.json
```

例如：

```text
layouts/deepseek/deepseek-v4.1-flash-1214/云岬茶港.json
```

- 仅 `.json` 会进入发布 ZIP。
- 同一个模型可以放多个 JSON 文件。
- 当前比赛引擎为 1.3.0；同一个模型更新已有作品时会覆盖原文件，新增作品则另放一个 JSON。
- 模型目录里可以附带 `README.md` / `预览.png`，不会进入 ZIP。
- 不要在这里放脚本、压缩包或非沙盘 JSON。
- 发布前请运行 `python tools/validate_layout.py layouts`。
- 官方参考沙盘在 `resources/reference/`，只能参考风格，不能照抄布局；与任一现有沙盘雷同不得超过 10%。
