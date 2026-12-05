# tao-ui 项目指南

## 新组件开发清单

每个新组件必须包含：

1. **组件文件** `src/components/<name>/<name>.tsx` + `<name>.css`
2. **Semantic DOM** — 定义 `<Name>SemanticPart` 类型，props 加 `classNames` / `styles`
3. **导出** — 在 `src/index.tsx` 导出组件、Props 类型、SemanticPart 类型
4. **测试** `tests/<name>/<name>.test.tsx`
5. **Story** `stories/<name>.stories.tsx`，按 antd 分类放 title
6. **Build 验证** — `rslib build` 通过（含 d.ts）

### Semantic DOM 规范

每个组件暴露 `classNames` 和 `styles` prop，按语义部件定制内部 DOM：

```tsx
import { cx, type SemanticClassNames, type SemanticStyles } from '../../utils/semantic';

export type ExampleSemanticPart = 'root' | 'header' | 'body';

export interface ExampleProps {
  classNames?: SemanticClassNames<ExampleSemanticPart>;
  styles?: SemanticStyles<ExampleSemanticPart>;
  className?: string; // 合并到 root
}

// JSX 中应用：
<div className={cx(classNames?.root, className)} style={styles?.root}>
  <div className={cx(classNames?.header)} style={styles?.header}>...</div>
</div>
```

规则：
- `className` prop 通过 `cx(classNames?.root, className)` 与 `classNames.root` 合并
- 只暴露用户真正会定制的部件，不要把每个 DOM 节点都暴露
- SemanticPart 类型必须导出，方便消费方使用
- Table 等复杂组件用点号命名：`'header.cell' | 'body.row'`

### Storybook 分类（参考 antd）

| 分类 | 示例组件 |
|------|---------|
| `通用 General/` | Button |
| `布局 Layout/` | Stack, FormLayout |
| `导航 Navigation/` | Tabs, Pagination |
| `数据录入 Data Entry/` | Input, Select, Checkbox, Radio, Switch, DatePicker, Form |
| `数据展示 Data Display/` | Table |
| `反馈 Feedback/` | Drawer |
| `配置 Config/` | TaoProvider |

### 样式规范

- CSS 变量前缀 `--tao-*`，data 属性 `data-tao-*`
- `theme.css` 由 `src/provider/tao-provider.tsx` 导入（未依赖 `tao-provider` 的组件/布局自行导入 `../../theme/theme.css`）；`control.css` 仅由实际渲染 `data-tao-control` 的表单控件导入。`src/index.tsx` 和 `src/entries/*.ts` 保持纯 barrel（不直接 import CSS），`package.json` 的 `sideEffects` 仅保留 `["**/*.css"]`，确保 Rspack/Webpack 等打包器可按组件 tree-shake CSS。
- 全库统一 CSS 级联层：`theme.css` 声明 `@layer base, components;` 并将 token 放在 `@layer base`，`control.css` 放在 `@layer components.control`，所有组件与布局 CSS 必须包在 `@layer components` 中（禁止无层或另起 `@layer tao`）。
- 自有 DOM 用 data 属性驱动样式，不用 className。底层 rc 引擎生成的 DOM 无法注入 data 属性时，允许在组件的 `data-tao-*` 根作用域内匹配其稳定结构类；消费方的 `className` 仍仅用于语义定制。
- 颜色用 OKLCH + `color-mix()`；**彩色 × 中性色（bg-base / bg-container）的混色用 `in oklab`**——`in oklch` 会按最短弧插值色相，低比例混色会被中性色的 hue（70 / 0）带偏，蓝色主题色变成粉/桃色灰（table hover、selected 已踩过）
- 动画只允许 `opacity`, `transform`, `background-color`, `border-color`, `color`

### TaoProvider 继承

组件通过 `useTaoConfig()` 继承 `size` / `disabled` / `variant`，本地 prop 优先。

## 消费方本地 link 使用指南

**场景**：在别的项目里 link 本仓库的包目录（`"@rockshin/tao-ui": "link:../../../personal/tao-ui/packages/tao-ui"`），一改一试。

**消费方 `vite.config.ts` 必须加**：
```ts
export default defineConfig({
  resolve: { dedupe: ["react", "react-dom"] },
  optimizeDeps: { exclude: ["@rockshin/tao-ui"] },
});
```

- `resolve.dedupe`：**必需**。tao-ui 是 monorepo workspace 包，自己 devDeps 装了 react（dev/test/story 需要），bun 把 react 提升到 monorepo 根 `node_modules/react`；symlink 后 Node 模块解析会从那里拿一份，消费方拿另一份 → 两份 React 实例 → `Invalid hook call` 整页白屏。dedupe 强制走消费方版本，唯一的解。（这不是 tao-ui 端能修的——peer/external 都已配对，问题在 Node 解析算法。）
- `optimizeDeps.exclude`：性能优化。vite 不 pre-bundle tao-ui，你 rebuild `dist` 后直接 HMR，不用每次 `vite --force` 清 `.vite/deps`。

**开发流程**：
```
在仓库根目录：bun run build:tao-ui   # rebuild dist；因为是 symlink，消费方立刻可见
浏览器：⌘⇧R                          # 硬刷拿新 CSS/JS
```

不需要在消费方 `pnpm install` 或 `--force` 重启 vite。

**回归 npm**：切回 `"@rockshin/tao-ui": "^0.0.5"` 时，`optimizeDeps.exclude` 可去掉（享受 pre-bundle 加速），`resolve.dedupe` 建议留着（React lib 消费方通用护栏）。
