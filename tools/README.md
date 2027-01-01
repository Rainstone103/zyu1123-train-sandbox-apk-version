# 工具

## 校验

```bash
python tools/validate_layout.py layouts
```

检查 JSON 结构、路径、桌面尺寸、pose 字段、ID 唯一性和列车路线引用。  
它不能替代在 `1.2.0.v016` 中实际导入运行。

## 打包

```bash
python tools/package_release.py --output dist/train-sandbox-ai-layouts-test.zip
```

把 `layouts/` 下所有 JSON 以 `{厂商}/{模型}/{源文件名}.json` 放入 ZIP，不包含 `layouts/` 前缀和 README。

## 自动发版

`.github/workflows/release-ai-layouts.yml` 在 `AI-created-sandbox` 分支收到 `layouts/` 更新时运行：

- 距上一个 `ai-layouts-*` tag 有 **3 个及以上**新增/修改的 JSON：校验全部、打包全部、创建 Release
- 少于 3 个：不发布，等待累计
- 也可在 GitHub Actions 中手动 `workflow_dispatch`
