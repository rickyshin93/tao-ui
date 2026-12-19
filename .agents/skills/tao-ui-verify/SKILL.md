---
name: tao-ui-verify
description: 在 tao-ui 仓库复现和验收 @rockshin/tao-ui 的 React 18/19 组件问题，覆盖组件交互、响应式布局、Portal、国际化、导出和 CSS 分层。适用于定位问题、验证修复或补回归。图标生成与发布走各自的仓库流程。
---

# tao-ui 组件验证

从仓库根目录运行。依赖缺失时用 `bun install --frozen-lockfile`。浏览器脚本通过 playwright-core 启动本机 Google Chrome，使用独立的无头环境，无需开发服务器或历史构建。

## 找到用户操作

- 查 `packages/tao-ui/src/docs/components/<name>.doc.ts` 的 `source`、`story`、`tests`、`semanticParts` 和 `related`。组件名不确定时，按显示名、关键词或相邻功能搜同目录。用对应 Story 的公开 props 构造最小场景。
- 断点、草稿和触控规则见 `packages/tao-ui/RESPONSIVE.md`。语言继承、调用方覆盖、RTL 和数字精度见 `packages/tao-ui/INTERNATIONALIZATION.md`。
- 先把用户操作和预期写成可失败的断言，记录版本、步骤、输入和失败证据。检查原因后，在用户授权修复时改动对应实现，保留回归用例，原样复跑。

## 选择最小验证范围

- 组件行为从包目录跑，例如 `(cd packages/tao-ui && bun run test run tests/select/)`。替换成目标测试路径，默认覆盖两个 React 版本。涉及语言时加 `tests/i18n/ tests/locales/`。
- 导出、样式层和文案用 `bun run check:components`。涉及生成包的导出或 tree shaking 时再跑 `bun run build:tao-ui && bun run test:package`。
- 布局、焦点、键鼠或 Portal 用 `(cd packages/tao-ui && bun run verify:browser modal time-picker)`。组件名会包含其关联导出，也可以直接指定 `TimeRangePicker` 等单个导出。同一场景内的组件一起验证。省略参数可验证全部登记组件。
- 组合验收用 `bun run verify:tao-ui`，包含静态约束、相关单测和两个 React 版本的所有浏览器场景。单个场景失败后继续采集其余场景，最终返回非零退出码。用失败记录的 `scene` 单独复跑。
- 默认视口为 1024×800。Select 组合场景从 575px 触屏切到 576px，检查 Stack、Button、Textarea、多选草稿、中文搜索和阿拉伯语 RTL。调整宽度时保留触摸能力。Upload 使用浏览器文件选择器和本地回调模拟上传成功。

## 补充真实场景

在包目录的 `scripts/fixtures/browser/<group>.tsx` 用公开 API 增加示例，在 `scripts/browser/<group>.mjs` 添加对应操作和断言。键名用空格分隔场景覆盖的导出，第一个名字对应示例函数。分组和 Select 组合场景在 `scripts/browser/cases.mjs` 登记，示例入口为 `scripts/fixtures/verify-components.tsx`。`bun run check:components` 核对每个文档导出是否恰好登记一次。给已有组件补回归时扩展原场景。

通过角色和可访问名称定位，弹层从页面查找，几何检查用 `data-tao-*` 和实际边界。用公开回调区分草稿和提交，异步更新等待目标状态。需要保留关闭前的弹层或中间步骤时调用 `await snapshot()`，多张截图使用不同名称。

每次浏览器运行在根目录新建 `.logs/tao-ui-verify-*/`，路径见 `Browser evidence`。检查各版本 JSON、关键截图、控制台错误和退出码。失败时先读失败截图和断言，修复后比较新旧目录。报告实际验证的版本、范围、结果和未测边界。模拟视口不能证明真机键盘或读屏表现。
