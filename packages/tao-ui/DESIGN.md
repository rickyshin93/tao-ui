---
name: tao-ui
description: 克制、有序、AI-native 的 React 组件设计系统，最低支持 React 18.2，兼容 React 19
colors:
  primary: "oklch(0.205 0.01 70)"
  success: "oklch(0.555 0.14 155)"
  warning: "oklch(0.7 0.15 70)"
  error: "oklch(0.57 0.19 25)"
  canvas: "oklch(0.985 0.004 70)"
  surface: "oklch(1 0 0)"
  ink: "oklch(0.155 0.01 70)"
typography:
  body:
    fontFamily: "Geist Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5714
  label:
    fontFamily: "Geist Sans, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.6667
  code:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5714
rounded:
  xs: "2px"
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "10px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.canvas}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "32px"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 16px"
    height: "32px"
  input-outlined:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "32px"
  tag-solid:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.canvas}"
    rounded: "{rounded.sm}"
    padding: "2px 8px"
  tabs-active:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  popover-elevated:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.lg}"
    padding: "12px"
---

# Design System: tao-ui

> 道法自然 — 克制的、有序的、笃定的

本文档定义 tao-ui 的完整视觉语言。所有组件必须严格遵循这些 token，不允许硬编码值。

> **真值源**：`src/theme/theme.css`。本文档的数值与实现对齐；
> 若再次漂移，以 theme.css 为准并修文档。

---

## Overview

### Website brand mark

The website uses the approved blue block-T symbol with the lowercase `tao-ui` wordmark. Canonical vector artwork lives in [tao-ui.svg](docs/public/brand/tao-ui.svg); the wordmark is outlined from the supplied artwork and needs no font. [tao-ui-dark.svg](docs/public/brand/tao-ui-dark.svg) uses a light wordmark, and [tao-mark.svg](docs/public/brand/tao-mark.svg) is the standalone favicon/avatar symbol. Transparent backgrounds and the original proportions are preserved.

Navigation renders the same SVG geometry through `theme/brand-logo.tsx`, with a localized home-link name and theme-aware wordmark. The four blocks remain still by default, regroup once on hover or keyboard focus, and stay still under reduced motion. This identity does not change component theme tokens or the homepage seed palette.

**约束即自由**。tao-ui 通过严格的 token 系统消除视觉决策，让 AI（和人类）只需选择"用哪个组件"，而非"用什么颜色/间距/圆角"。

核心原则：
- 能用间距解决的不用线条
- 能用灰度解决的不用颜色
- 能用留白解决的不用装饰
- 一个 token 值只出现一次定义

---

## 2. Token 架构（参考 antd v6）

### 2.1 分层模型

```
Seed Token (用户配置入口)
    ↓  CSS calc() / color-mix() 自动派生
Derived Token (组件消费)
    ↓  组件内部引用
Component Token (可选的单组件覆盖)
```

与 antd 的区别：
- antd: 3 层 (Seed → Map → Alias) + CSS-in-JS runtime 派生
- tao-ui: 2 层 (Seed → Derived) + **纯 CSS 派生，零 JS runtime**
- antd 用 `@ant-design/colors` 在运行时算色板 → tao-ui 用 `color-mix(in oklch)` 在浏览器原生计算

### 2.2 Seed Token（用户唯一配置入口）

参考 antd v6 `SeedToken` 接口，精简为 tao-ui 实际需要的种子：

```ts
interface TaoSeedToken {
  // ---- 色彩种子 ----
  colorPrimary: string;       // 品牌主色 (默认: oklch(0.205 0.01 70)，近黑暖调)
  colorSuccess: string;       // 成功色   (默认: oklch(0.555 0.14 155))
  colorWarning: string;       // 警告色   (默认: oklch(0.7 0.15 70))
  colorError: string;         // 错误色   (默认: oklch(0.57 0.19 25))
  colorBgBase: string;        // 背景基色 (默认: oklch(0.985 0.004 70))
  colorTextBase: string;      // 文字基色 (默认: oklch(0.155 0.01 70))
  // colorBgSurface / colorTextLightSolid 目前仅 CSS 层种子
  // （dark scope 覆盖用），未暴露到 JS token——有需求再加。

  // ---- 尺寸种子 ----
  borderRadius: number;       // 基础圆角 px (默认: 6)
  fontSize: number;           // 基础字号 px (默认: 14)
  controlHeight: number;      // 控件基础高度 px (默认: 32)
  sizeUnit: number;           // 间距基础单位 px (默认: 4)
  sizeStep: number;           // 间距步长 (默认: 4)
  lineWidth: number;          // 边框宽度 px (默认: 1)

  // ---- 字体种子 ----
  fontFamily: string;
  fontFamilyCode: string;

  // ---- 动效种子 ----
  motionUnit: number;         // 动效时长单位 (默认: 0.1s)，0 表示关闭动画
  motion: boolean;            // 动效开关 (默认: true)

  // ---- z-index ----
  zIndexBase: number;         // 基础 z-index (默认: 0)
  zIndexPopupBase: number;    // 浮层基础 z-index (默认: 1000)
}
```

### 2.3 Derived Token（CSS 自动派生）

所有 Derived Token 在 CSS 中通过 `calc()` 和 `color-mix()` 从 Seed 自动计算。
**用户不需要手动设置任何 Derived Token。** 改一个 Seed → 所有下游自动跟随。

#### 2.3.1 色彩派生

参考 antd `ColorPrimaryMapToken`、`ColorSuccessMapToken` 等，每个语义色从 seed 派生出一组梯度：

```css
:root {
  /* == Seed == */
  --tao-color-primary:   oklch(0.205 0.01 70);
  --tao-color-success:   oklch(0.555 0.14 155);
  --tao-color-warning:   oklch(0.7 0.15 70);
  --tao-color-error:     oklch(0.57 0.19 25);
  --tao-color-bg-base:   oklch(0.985 0.004 70);
  --tao-color-text-base: oklch(0.155 0.01 70);
  /* 仅 CSS 层的种子（JS token 未暴露） */
  --tao-color-bg-surface: oklch(1 0 0);        /* dark scope 覆盖为深灰 */
  --tao-color-text-light-solid: oklch(0.985 0.004 70); /* 语义色上的固定浅文字 */

  /* == Primary 派生 == */
  --tao-primary:            var(--tao-color-primary);
  --tao-primary-hover:      color-mix(in oklch, var(--tao-color-primary) 80%, white);
  --tao-primary-active:     color-mix(in oklch, var(--tao-color-primary) 90%, black);
  --tao-primary-bg:         color-mix(in oklch, var(--tao-color-primary) 8%, var(--tao-color-bg-base));
  --tao-primary-bg-hover:   color-mix(in oklch, var(--tao-color-primary) 12%, var(--tao-color-bg-base));
  --tao-primary-border:     color-mix(in oklch, var(--tao-color-primary) 30%, var(--tao-color-bg-base));
  --tao-primary-fg:         var(--tao-color-bg-base);  /* 文字反色，随 bg-base 翻转 */

  /* == Error 派生 == */
  --tao-error:              var(--tao-color-error);
  --tao-error-hover:        color-mix(in oklch, var(--tao-color-error) 80%, white);
  --tao-error-active:       color-mix(in oklch, var(--tao-color-error) 90%, black);
  --tao-error-bg:           color-mix(in oklch, var(--tao-color-error) 6%, var(--tao-color-bg-base));
  --tao-error-border:       color-mix(in oklch, var(--tao-color-error) 30%, var(--tao-color-bg-base));
  --tao-error-fg:           var(--tao-color-text-light-solid); /* 固定浅，不随模式翻转 */

  /* == Success / Warning 派生 == */
  --tao-success:            var(--tao-color-success);
  --tao-success-bg:         color-mix(in oklch, var(--tao-color-success) 6%, var(--tao-color-bg-base));
  --tao-success-border:     color-mix(in oklch, var(--tao-color-success) 30%, var(--tao-color-bg-base));
  --tao-warning:            var(--tao-color-warning);
  --tao-warning-bg:         color-mix(in oklch, var(--tao-color-warning) 6%, var(--tao-color-bg-base));
  --tao-warning-border:     color-mix(in oklch, var(--tao-color-warning) 30%, var(--tao-color-bg-base));

  /* == 中性色派生 == */
  --tao-color-text:              var(--tao-color-text-base);
  --tao-color-text-secondary:    color-mix(in oklch, var(--tao-color-text-base) 65%, var(--tao-color-bg-base));
  --tao-color-text-tertiary:     color-mix(in oklch, var(--tao-color-text-base) 45%, var(--tao-color-bg-base));
  --tao-color-text-quaternary:   color-mix(in oklch, var(--tao-color-text-base) 30%, var(--tao-color-bg-base));

  --tao-color-fill:              color-mix(in oklch, var(--tao-color-text-base) 15%, var(--tao-color-bg-base));
  --tao-color-fill-secondary:    color-mix(in oklch, var(--tao-color-text-base) 10%, var(--tao-color-bg-base));
  --tao-color-fill-tertiary:     color-mix(in oklch, var(--tao-color-text-base) 6%, var(--tao-color-bg-base));
  --tao-color-fill-quaternary:   color-mix(in oklch, var(--tao-color-text-base) 3%, var(--tao-color-bg-base));

  /* 背景 3 级：container/elevated 从 bg-surface 种子派生，
     dark 换种子不换公式；elevated 向 white mix，暗色下自动提亮一层 */
  --tao-color-bg-layout:         color-mix(in oklch, var(--tao-color-text-base) 4%, var(--tao-color-bg-base));
  --tao-color-bg-container:      var(--tao-color-bg-surface);
  --tao-color-bg-elevated:       color-mix(in oklch, var(--tao-color-bg-surface) 94%, white);

  /* 边框 2 级：border-text-weight 种子浅色 12%、深色 36%；控件 hover 加 8 个百分点。
     secondary 保持 5% 半透明，跨底色无断层，弱于控件轮廓。 */
  --tao-color-border:            color-mix(in oklch, var(--tao-color-text-base) var(--tao-border-text-weight), var(--tao-color-bg-base));
  --tao-color-border-secondary:  color-mix(in oklch, var(--tao-color-text-base) 5%, transparent);
}
```

#### 2.3.2 圆角派生

shadcn 语义：sm/md/lg/xl 相对 base 递增，非等比（base=6 时 xs=2, sm=4, md=6, lg=8, xl=10）：

```css
:root {
  /* == Seed == */
  --tao-radius: 6px;

  /* == 派生 == */
  --tao-radius-xs:   2px;
  --tao-radius-sm:   calc(var(--tao-radius) - 2px);    /* 4 */
  --tao-radius-md:   var(--tao-radius);                 /* 6 */
  --tao-radius-lg:   calc(var(--tao-radius) + 2px);    /* 8 */
  --tao-radius-xl:   calc(var(--tao-radius) + 4px);    /* 10 */
  --tao-radius-2xl:  calc(var(--tao-radius) * 2);      /* 12 */
  --tao-radius-full: 9999px;
}
```

> CSS `calc()` 无法做 antd `genRadius()` 的分段逻辑。当前接受线性偏差；
> 若未来用户大改 borderRadius 需要精确映射，再在 TaoProvider JS 侧注入。

#### 2.3.3 控件高度派生

±4px 阶梯（对齐 shadcn h-8/h-9/h-10，与 antd 32 中档一致）：

```css
:root {
  /* == Seed == */
  --tao-control-height: 32px;

  /* == 派生 == */
  --tao-control-height-sm:  calc(var(--tao-control-height) - 4px);  /* 28 */
  --tao-control-height-lg:  calc(var(--tao-control-height) + 4px);  /* 36 */
}
```

#### 2.3.4 尺寸/间距派生

参考 antd `genSizeMapToken()` — 基于 `sizeUnit` 和 `sizeStep`：

```css
:root {
  /* == Seed == */
  --tao-size-unit: 4px;
  --tao-size-step: 4;

  /* == 派生 (antd 公式: sizeUnit * (sizeStep ± N)) == */
  --tao-size-xxs:  calc(var(--tao-size-unit) * (var(--tao-size-step) - 3));  /*  4px */
  --tao-size-xs:   calc(var(--tao-size-unit) * (var(--tao-size-step) - 2));  /*  8px */
  --tao-size-sm:   calc(var(--tao-size-unit) * (var(--tao-size-step) - 1));  /* 12px */
  --tao-size:      calc(var(--tao-size-unit) * var(--tao-size-step));         /* 16px */
  --tao-size-ms:   calc(var(--tao-size-unit) * var(--tao-size-step));         /* 16px (=size) */
  --tao-size-md:   calc(var(--tao-size-unit) * (var(--tao-size-step) + 1));  /* 20px */
  --tao-size-lg:   calc(var(--tao-size-unit) * (var(--tao-size-step) + 2));  /* 24px */
  --tao-size-xl:   calc(var(--tao-size-unit) * (var(--tao-size-step) + 4));  /* 32px */
  --tao-size-xxl:  calc(var(--tao-size-unit) * (var(--tao-size-step) + 8));  /* 48px */

  /* padding 语义别名 (参考 antd AliasToken padding 系列) */
  --tao-padding-xxs:  2px;
  --tao-padding-xs:   calc(var(--tao-size-unit) * 2);       /*  8px */
  --tao-padding-sm:   calc(var(--tao-size-unit) * 3);       /* 12px */
  --tao-padding:      calc(var(--tao-size-unit) * 4);       /* 16px */
  --tao-padding-md:   calc(var(--tao-size-unit) * 5);       /* 20px */
  --tao-padding-lg:   calc(var(--tao-size-unit) * 6);       /* 24px */
  --tao-padding-xl:   calc(var(--tao-size-unit) * 8);       /* 32px */

  /* margin 语义别名 (参考 antd AliasToken margin 系列) */
  --tao-margin-xxs:   calc(var(--tao-size-unit) * 1);       /*  4px */
  --tao-margin-xs:    calc(var(--tao-size-unit) * 2);       /*  8px */
  --tao-margin-sm:    calc(var(--tao-size-unit) * 3);       /* 12px */
  --tao-margin:       calc(var(--tao-size-unit) * 4);       /* 16px */
  --tao-margin-md:    calc(var(--tao-size-unit) * 5);       /* 20px */
  --tao-margin-lg:    calc(var(--tao-size-unit) * 6);       /* 24px */
  --tao-margin-xl:    calc(var(--tao-size-unit) * 8);       /* 32px */
  --tao-margin-xxl:   calc(var(--tao-size-unit) * 12);      /* 48px */
}
```

#### 2.3.5 字体派生

固定阶梯（不做 antd 的自然对数阶梯——CSS 无法指数运算，
而 14px 基线下的常用档位固定值即可覆盖）：

```css
:root {
  /* == Seed == */
  --tao-font-size: 14px;

  /* == 派生 == */
  --tao-font-size-xs:        12px;
  --tao-font-size-sm:        13px;
  --tao-font-size-base:      14px;   /* = seed */
  --tao-font-size-lg:        16px;
  --tao-font-size-xl:        20px;

  /* 行高 (antd: (fontSize + 8) / fontSize) */
  --tao-line-height:         1.5714;  /* (14+8)/14 */
  --tao-line-height-sm:      1.6667;  /* (12+8)/12 */
  --tao-line-height-lg:      1.5;     /* (16+8)/16 */
}
```

#### 2.3.6 动效派生

参考 antd `genCommonMapToken()` — 基于 `motionUnit` + `motionBase`：

```css
:root {
  /* == Seed == */
  --tao-motion-unit: 0.1s;

  /* == 派生 (antd: base + unit*N) == */
  --tao-motion-duration-fast: calc(var(--tao-motion-unit) * 1);  /* 0.1s */
  --tao-motion-duration-mid:  calc(var(--tao-motion-unit) * 2);  /* 0.2s */
  --tao-motion-duration-slow: calc(var(--tao-motion-unit) * 3);  /* 0.3s */

  /* 缓动曲线 */
  --tao-motion-ease-out:          cubic-bezier(0.215, 0.61, 0.355, 1);
  --tao-motion-ease-in-out:       cubic-bezier(0.645, 0.045, 0.355, 1);
  --tao-motion-ease-out-quint:    cubic-bezier(0.23, 1, 0.32, 1);
  /* 进场强调（Modal/Drawer/DatePicker 弹出）：起步快、收尾长 */
  --tao-motion-ease-out-expo:     cubic-bezier(0.16, 1, 0.3, 1);
}
```

#### 2.3.7 阴影派生

```css
:root {
  /* xs：按钮/输入的极细一道，让元素"浮起来一层"而不喧宾夺主 */
  --tao-box-shadow-xs:        0 1px 2px 0 oklch(0 0 0 / 0.05);
  --tao-box-shadow:           0 1px 2px oklch(0 0 0 / 0.04),
                              0 0 1px oklch(0 0 0 / 0.08);
  --tao-box-shadow-secondary: 0 2px 8px oklch(0 0 0 / 0.06),
                              0 0 1px oklch(0 0 0 / 0.06);
  --tao-box-shadow-tertiary:  0 1px 2px oklch(0 0 0 / 0.04);
}
```

> dark scope 整体加深（0.35–0.5 alpha）：半透明黑在暗底上不可见。

#### 2.3.8 语义别名 (Alias Token)

参考 antd `AliasToken`，为组件消费提供语义化变量：

```css
:root {
  /* 文字 (antd: colorTextPlaceholder, colorTextDisabled, colorTextHeading, colorTextLabel, colorTextDescription) */
  /* placeholder 用 tertiary(45%)：quaternary 对比度 ~2.2:1 偏飘；
     disabled 保持 quaternary 的"熄灭"感 */
  --tao-color-text-placeholder:  var(--tao-color-text-tertiary);
  --tao-color-text-disabled:     var(--tao-color-text-quaternary);
  --tao-color-text-heading:      var(--tao-color-text);
  --tao-color-text-label:        var(--tao-color-text-secondary);
  --tao-color-text-description:  var(--tao-color-text-tertiary);

  /* 背景 (antd: colorBgContainerDisabled, colorBgTextHover, colorBgTextActive) */
  --tao-color-bg-container-disabled: var(--tao-color-fill-tertiary);
  --tao-color-bg-text-hover:         var(--tao-color-fill-tertiary);
  --tao-color-bg-text-active:        var(--tao-color-fill-secondary);

  /* 控件交互 (antd: controlItemBgHover, controlItemBgActive, controlItemBgActiveHover) */
  --tao-control-item-bg-hover:         var(--tao-color-fill-tertiary);
  --tao-control-item-bg-active:        var(--tao-primary-bg);
  --tao-control-item-bg-active-hover:  var(--tao-primary-bg-hover);

  /* focus 环 (antd: controlOutline) — 3px ring，暗中性主色用 20% α 更透气 */
  --tao-control-outline:         color-mix(in oklch, var(--tao-color-primary) 20%, transparent);
  --tao-color-warning-outline:   color-mix(in oklch, var(--tao-color-warning) 25%, transparent);
  --tao-color-error-outline:     color-mix(in oklch, var(--tao-color-error) 25%, transparent);

  /* 遮罩与滚动提示阴影 */
  --tao-color-bg-mask:           oklch(0 0 0 / 0.1);   /* Modal/Drawer/Sheet dim 层 */
  --tao-color-shadow-hint:       oklch(0 0 0 / 0.05);  /* Table fixed 列、ScrollArea 渐变 */

  /* 分割线 (antd: colorSplit) */
  --tao-color-split: var(--tao-color-border-secondary);

  /* 字重 (antd: fontWeightStrong) */
  --tao-font-weight-strong: 600;

  /* 线宽 (antd: lineWidthBold = lineWidth + 1) */
  --tao-line-width-bold: calc(var(--tao-line-width) + 1px);

  /* 控件 padding (antd: controlPaddingHorizontal, controlPaddingHorizontalSM) */
  --tao-control-padding-horizontal:    var(--tao-padding-sm);   /* 12px */
  --tao-control-padding-horizontal-sm: var(--tao-padding-xs);   /*  8px */

  /* 加载态透明度 */
  --tao-opacity-loading: 0.65;
}
```

---

## 2.4 响应式断点（JS-only，已实现）

断点值对齐 antd v6：`xs <576 / sm ≥576 / md ≥768 / lg ≥992 / xl ≥1200 / xxl ≥1600`。

CSS 自定义属性无法用于 @media 查询，因此断点不做成 token，而是 JS 常量 +
`useBreakpoint()` hook（`src/utils/breakpoint.ts`，单例 matchMedia observer，
SSR 安全：首渲染返回 `{}` 桌面优先，hydration 后应用真实匹配）。

消费方式：
- `useBreakpoint()` / `useIsMobile()`（`< sm` 即手机）从包根导出。
- 响应式 prop 约定：接受 `Partial<Record<TaoBreakpoint, T>>` 的对象，
  匹配断点中最大者有定义值者胜出（`resolveResponsiveValue`）。
  已接入：`Stack direction/gap/align`、`Modal width`。
- 列显隐：`Table` 列 `responsive: TaoBreakpoint[]`（仅列出的断点匹配时渲染）。
- Select / DatePicker / RangePicker 的移动端底部 Drawer 路径即由
  `useIsMobile()` 驱动（可用 `mobile` prop 强制覆盖）。

---

## 3. TaoProvider（参考 antd ConfigProvider）

### 3.1 完整 API

参考 antd `ConfigProviderProps`，tao-ui 的 Provider 不仅管主题，还管全局行为：

```tsx
interface TaoProviderProps {
  children: React.ReactNode;

  // ---- 主题 (参考 antd theme) ----
  theme?: TaoThemeConfig;

  // ---- 全局 Size (参考 antd componentSize) ----
  /** 全局尺寸，所有子组件继承。组件自身 size prop 优先级更高 */
  size?: 'small' | 'medium' | 'large';

  // ---- 全局 Disabled (参考 antd componentDisabled) ----
  /** 全局禁用，所有子组件继承。用于"提交中"等场景一键禁用整个表单 */
  disabled?: boolean;

  // ---- 全局 Variant (参考 antd v6 Variants) ----
  /** 全局表单控件变体，所有 Input/Select 等继承 */
  variant?: 'outlined' | 'filled' | 'borderless';
}

interface TaoThemeConfig {
  /** 覆盖 Seed Token */
  token?: Partial<TaoSeedToken>;

  /** 明暗模式 (见 §3.5)。dark 输出 data-tao-theme="dark"，纯 CSS 算法 */
  mode?: 'light' | 'dark';

  /** 紧凑密度 (见 §3.5.2)。输出 data-tao-density="compact"，纯 CSS 算法 */
  compact?: boolean;

  /** 覆盖单个组件的 token (参考 antd ComponentsConfig) — 已实现，
      试点 Button / Input / FormField (见 §3.6) */
  components?: {
    Button?: Partial<ButtonComponentToken>;
    Input?: Partial<InputComponentToken>;
    FormField?: Partial<FormFieldComponentToken>;
  };

  /** 是否继承外层 TaoProvider 的主题 (默认 true) */
  inherit?: boolean;
}
```

### 3.2 全局 Size 传递（参考 antd componentSize + SizeContext）

antd 的 `componentSize` 通过 React Context 传递，每个组件内部 `const size = props.size ?? contextSize ?? 'middle'`。

```tsx
// 管理后台：全局用小尺寸提高信息密度
<TaoProvider size="small">
  <AdminApp />  {/* 所有 Button/Input/Select 自动变 small */}
</TaoProvider>

// 单个组件可覆盖
<TaoProvider size="small">
  <Input />                    {/* small */}
  <Button size="large">OK</Button>  {/* large，props 优先 */}
</TaoProvider>
```

组件内部消费：
```tsx
function Button({ size, ...props }: ButtonProps) {
  const { size: ctxSize } = useTaoConfig();
  const resolvedSize = size ?? ctxSize ?? 'medium';
  // ...
}
```

### 3.3 全局 Disabled（参考 antd componentDisabled）

```tsx
// 提交中 → 一键禁用整个表单
<TaoProvider disabled={isSubmitting}>
  <FormSection>
    <FormField label="Name"><Input /></FormField>
    <FormField label="Email"><Input /></FormField>
    <FormActions>
      <Button variant="primary" loading={isSubmitting}>Submit</Button>
    </FormActions>
  </FormSection>
</TaoProvider>
```

### 3.4 全局 Variant（参考 antd v6 Variants）

antd v6 引入 `Variants: ["outlined", "borderless", "filled", "underlined"]`，可在 ConfigProvider 级别统一设置。

```tsx
// 管理后台偏好 filled 风格（灰底无边框）
<TaoProvider variant="filled">
  <Input />     {/* 灰底填充，无边框 */}
  <Select />    {/* 灰底填充，无边框 */}
</TaoProvider>

// C端 portal 用 outlined 风格（白底带边框）
<TaoProvider variant="outlined">
  <Input />     {/* 白底，浅灰边框 */}
</TaoProvider>
```

tao-ui 支持 3 种 variant：

| Variant | 外观 | 适用场景 |
|---------|------|----------|
| `outlined` | 白底 + 边框 (默认) | Portal、表单页 |
| `filled` | 灰底填充，无边框 | 管理后台、紧凑布局 |
| `borderless` | 透明底，无边框 | 表格内编辑、嵌入式 |

### 3.5 主题模式（已实现：dark）

明暗模式不是硬编码另一套 token，而是**纯 CSS 算法**：`[data-tao-theme="dark"]`
scope 覆盖颜色 seed（bg-base/text-base/bg-surface/primary）和边框混色权重 + 少数「翻转方向
不同」的 derived token（shadows、primary hover/active、mask），其余派生全部由
`color-mix` 公式自动适配。零 JS runtime。

```tsx
// 暗色主题
<TaoProvider theme={{ mode: 'dark' }}>
  <App />
</TaoProvider>
```

实现机制：
- `TaoProvider` 把 `mode: 'dark'` 输出为元素上的 `data-tao-theme="dark"` 属性
- `mode` 经 context 继承（嵌套 provider 未声明时跟随父级），portal 浮层
  （Modal/Drawer/Select 下拉）通过 `TaoPortalScope` 重建该属性，不会逃出暗色作用域
- 已知限制：dark 内显式 `mode: 'light'` **不会**翻回亮色——CSS 自定义属性
  无法"撤销"祖先的 seed 覆盖。需要亮/暗混排时，把亮部移出 dark provider。

Dark scope 覆盖值（theme.css）：

```css
[data-tao-theme="dark"] {
  --tao-color-bg-base:    oklch(0.165 0.005 70);
  --tao-color-text-base:  oklch(0.922 0.005 70);
  --tao-color-bg-surface: oklch(0.21  0.005 70);
  --tao-border-text-weight: 36%; /* 浅色默认 12%；嵌套 provider 继承并重算边框 */
  --tao-color-primary:    oklch(0.922 0.005 70);  /* 近黑主色翻为近白 */
  /* + shadows 加深、mask 加深、focus outline α 提高、
     primary hover/active 改向深色 mix */
}
```

#### 3.5.2 Compact 算法（已实现）

对应 antd `compactAlgorithm`，纯 CSS 实现：`theme.compact: true` 输出
`data-tao-density="compact"`（经 context 级联、portal 透传，与 mode 同机制），
theme.css 的 compact scope 覆盖一组精选档位：

```css
[data-tao-density='compact'] {
  --tao-control-height: 28px;   /* 32 → 28，sm/lg 经 calc 自动跟随 (24/32) */
  /* padding/margin 各降一档：xs 4, sm 8, base 12, md 16, lg 20, xl 28 (xxl 40) */
}
```

决策记录：
- **不动 fontSize**（antd compact 同样不动字号；12px 对 CJK 过小）。
- **不动 size-step**（草稿曾计划 sizeStep 4→2，但 `calc(4px*(2-3))` 会产生
  负值破坏派生公式；compact 改为直接覆盖精选 derived 档位而非改 seed）。
- 已知限制：compact 覆盖的是固定档位而非公式；内层未声明 compact 的
  provider 会在自己元素上重算 derived，覆盖掉继承来的 compact 值
  （与 dark 的"无法撤销祖先覆盖"同源）。

### 3.6 Component Token（参考 antd ComponentTokenMap）— 已实现

每个组件有自己的 token，Provider 序列化为 `--tao-{component}-{kebab-key}`
CSS 变量（数字自动加 px 后缀，`fontWeight` 等无量纲键除外），组件 CSS 以
`var(--tao-button-x, <默认值>)` 回退链消费：

```tsx
// 让某个区域的 Button 变成 pill 形
<TaoProvider theme={{
  components: {
    Button: { borderRadius: 9999 },
  }
}}>
  <PillButtons />
</TaoProvider>
```

当前试点：Button / Input / FormField。其余组件按同模式增量接入
（先在组件 CSS 把声明改为回退链，再把键加进接口）。

只收录真实接线到 CSS 的 token；下列接口即真值源。

#### Button ComponentToken（参考 antd ButtonToken）

```ts
interface ButtonComponentToken {
  fontWeight?: CSSProperties['fontWeight'];
  borderRadius?: number;
  paddingInline?: number;         // 水平内边距
  paddingInlineSM?: number;
  paddingInlineLG?: number;
  primaryColor?: string;          // 主按钮文字色
  primaryShadow?: string;
  defaultColor?: string;          // secondary 按钮文字色
  defaultBg?: string;
  defaultBorderColor?: string;
  defaultHoverBg?: string;
  defaultHoverColor?: string;
  defaultHoverBorderColor?: string;
  contentFontSize?: number;
  contentFontSizeSM?: number;
  contentFontSizeLG?: number;
}
```

#### Input ComponentToken（参考 antd InputToken）

```ts
interface InputComponentToken {
  paddingInline?: number;
  paddingInlineSM?: number;
  paddingInlineLG?: number;
  hoverBorderColor?: string;
  activeBorderColor?: string;
  activeShadow?: string;          // focus ring
  errorActiveShadow?: string;
  hoverBg?: string;               // filled 变体
  activeBg?: string;              // filled 变体 focus
  inputFontSize?: number;
  inputFontSizeSM?: number;
  inputFontSizeLG?: number;
}
```

> 注：状态色 token 接线在 control.css 的共享 `[data-tao-control]` 规则上，
> 因此对 Textarea/InputNumber/Select 触发器同样生效。`paddingBlock*` 未收录：
> 内层输入的纵向 padding 是由控件高度光学推导的 calc，没有可覆盖的固定声明。

#### FormField ComponentToken（参考 antd FormToken）

```ts
interface FormFieldComponentToken {
  labelColor?: string;
  labelFontSize?: number;
  labelRequiredMarkColor?: string;  // 必填 * 号颜色
  itemGap?: number;                 // FormSection 内 FormField 之间的间距
  descriptionColor?: string;
  errorColor?: string;
  errorFontSize?: number;
}
```

### 3.7 嵌套 Provider

与 antd 一致，`TaoProvider` 可嵌套。子 Provider 只覆盖自己声明的变量，其余继承父级。
`size` / `disabled` / `variant` 同样级联：

```tsx
<TaoProvider size="medium" variant="outlined">
  <MainApp />

  {/* 侧栏：紧凑 + 填充风格 */}
  <TaoProvider size="small" variant="filled">
    <Sidebar />
  </TaoProvider>

  {/* 提交中：一键禁用 */}
  <TaoProvider disabled={isSubmitting}>
    <CheckoutForm />
  </TaoProvider>
</TaoProvider>
```

### 3.8 Hooks

#### `useTaoConfig()`（参考 antd ConfigProvider.useConfig）

```tsx
function useTaoConfig(): {
  size: 'small' | 'medium' | 'large';
  disabled: boolean;
  variant: 'outlined' | 'filled' | 'borderless';
}
```

组件内部用来读取 Provider 传递的全局配置。

#### `useTaoToken()`（参考 antd theme.useToken）— 已实现

```tsx
function useTaoToken(): {
  token: Record<TaoTokenName, string>;  // 所有 token 的 var() 引用
}
```

零 runtime 形态：返回的不是 JS 计算值，而是 `var(--tao-*)` 引用字符串，
可直接用于 inline style，由浏览器按当前作用域（dark / seed 覆盖 /
compact）实时解析：

```tsx
function CustomCard({ children }: { children: React.ReactNode }) {
  const { token } = useTaoToken();
  return (
    <div style={{
      borderRadius: token['--tao-radius-lg'],
      border: `var(--tao-line-width) solid ${token['--tao-color-border']}`,
      padding: token['--tao-padding-lg'],
    }}>
      {children}
    </div>
  );
}
```

另有 `tokenVar(name)` / `taoTokenNames` 从包根导出（同 `@rockshin/tao-ui/tokens`）。

### 3.9 实现原理

```tsx
const TaoConfigContext = createContext<TaoConfigContextValue>({
  size: 'medium',
  disabled: false,
  variant: 'outlined',
});

function TaoProvider({ theme, size, disabled, variant, children }: TaoProviderProps) {
  const parentConfig = useContext(TaoConfigContext);
  const inherit = theme?.inherit ?? true;

  // 合并配置 (子覆盖父)
  const config = useMemo(() => ({
    size: size ?? (inherit ? parentConfig.size : 'medium'),
    disabled: disabled ?? (inherit ? parentConfig.disabled : false),
    variant: variant ?? (inherit ? parentConfig.variant : 'outlined'),
  }), [size, disabled, variant, parentConfig, inherit]);

  // 计算 CSS 变量
  const style = useMemo(() => {
    const vars: Record<string, string> = {};
    const algorithm = resolveAlgorithm(theme?.algorithm);

    if (theme?.token) {
      const t = theme.token;

      // 色彩 seed → CSS 变量 (color-mix 在浏览器自动派生)
      if (t.colorPrimary)  vars['--tao-color-primary'] = t.colorPrimary;
      if (t.colorError)    vars['--tao-color-error'] = t.colorError;
      if (t.colorSuccess)  vars['--tao-color-success'] = t.colorSuccess;
      if (t.colorWarning)  vars['--tao-color-warning'] = t.colorWarning;
      if (t.colorBgBase)   vars['--tao-color-bg-base'] = t.colorBgBase;
      if (t.colorTextBase) vars['--tao-color-text-base'] = t.colorTextBase;

      // 尺寸 seed → CSS 变量 (calc 在浏览器自动派生)
      if (t.borderRadius != null) {
        const radii = genRadius(t.borderRadius); // antd 分段逻辑
        vars['--tao-radius'] = `${t.borderRadius}px`;
        vars['--tao-radius-xs'] = `${radii.borderRadiusXS}px`;
        vars['--tao-radius-sm'] = `${radii.borderRadiusSM}px`;
        vars['--tao-radius-lg'] = `${radii.borderRadiusLG}px`;
      }
      if (t.controlHeight != null) vars['--tao-control-height'] = `${t.controlHeight}px`;
      if (t.sizeUnit != null)      vars['--tao-size-unit'] = `${t.sizeUnit}px`;
      if (t.lineWidth != null)     vars['--tao-line-width'] = `${t.lineWidth}px`;

      // 字体 seed → JS 计算注入 (antd 自然对数阶梯)
      if (t.fontSize != null) {
        const sizes = genFontSizes(t.fontSize);
        vars['--tao-font-size'] = `${t.fontSize}px`;
        sizes.forEach((s, i) => {
          vars[`--tao-font-size-${i}`] = `${s.size}px`;
          vars[`--tao-line-height-${i}`] = `${s.lineHeight}`;
        });
      }

      if (t.fontFamily)     vars['--tao-font-family'] = t.fontFamily;
      if (t.fontFamilyCode) vars['--tao-font-family-code'] = t.fontFamilyCode;
    }

    // Algorithm 覆盖 (dark/compact 注入额外变量)
    if (algorithm) {
      Object.assign(vars, algorithm.derive(theme?.token ?? {}));
    }

    // Component Token 覆盖
    if (theme?.components) {
      for (const [comp, tokens] of Object.entries(theme.components)) {
        for (const [key, value] of Object.entries(tokens as Record<string, unknown>)) {
          vars[`--tao-${kebab(comp)}-${kebab(key)}`] = String(value);
        }
      }
    }

    return vars;
  }, [theme]);

  return (
    <TaoConfigContext.Provider value={config}>
      <div style={style} data-tao-provider>
        {children}
      </div>
    </TaoConfigContext.Provider>
  );
}
```

---

## Colors

### 4.1 色彩空间

所有颜色使用 **OKLCH**。OKLCH 感知均匀 — 相同 lightness 值在视觉上亮度一致。

### 4.2 色调哲学

所有中性色统一偏向 **hue 70**（温暖的琥珀/砂岩方向）。chroma 极低（0.003-0.01），肉眼几乎不可见，但潜意识上创造温暖感。

### 4.3 60-30-10 指导

| 比例 | 角色 | Token |
|------|------|-------|
| 60% | 表面和背景 | `--tao-color-bg-*` 系列 |
| 30% | 文字和边框 | `--tao-color-text-*` + `--tao-color-border-*` |
| 10% | 交互高亮 | `--tao-primary` + 语义色 |

---

## Typography

### 5.1 字体选择

| 角色 | 字体 | 理由 |
|------|------|------|
| **UI/正文** | **Geist Sans** | 几何骨架 + 人文主义细节，13-16px 下极清晰 |
| **等宽** | **Geist Mono** | 数字对齐完美，适合表格/代码/数值 |

**库不捆绑字体文件**（与 antd 一致——antd seed 就是纯系统栈，零 @font-face）。
字体加载策略（preload、子集化、display）是应用层决策，组件库强制下载字体
对所有消费方是负担；且 Geist 无 CJK 字形，中文场景本就走系统回退。

```css
:root {
  /* Geist 未安装时落到 antd 同款系统栈 + 显式 CJK */
  --tao-font-family: 'Geist Sans', -apple-system, BlinkMacSystemFont,
    'Segoe UI', Roboto, 'Helvetica Neue', Arial, 'Noto Sans',
    'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif;
  --tao-font-family-code: 'Geist Mono', ui-monospace, SFMono-Regular,
    Menlo, Consolas, 'Liberation Mono', monospace;
}
```

消费方启用 Geist（可选，一行安装）：

```bash
pnpm add @fontsource/geist-sans @fontsource/geist-mono
```

```ts
import '@fontsource/geist-sans/400.css';
import '@fontsource/geist-sans/500.css';
import '@fontsource/geist-sans/600.css';
import '@fontsource/geist-mono/400.css';
```

### 5.2 字重

```css
:root {
  --tao-font-weight-normal:   400;   /* 正文 */
  --tao-font-weight-medium:   500;   /* Label、导航项 */
  --tao-font-weight-strong:   600;   /* 标题、按钮 (antd: fontWeightStrong) */
}
```

> 不使用 700 (bold)。最重只到 600 — 克制。

### 5.3 规则

- 正文一律 `--tao-font-size-base` (14px)
- Label 使用 `--tao-font-size-sm` + `--tao-font-weight-medium`
- 单行最大宽度 `65ch`
- 不使用全大写（ALL CAPS）

---

## Layout

由 Seed Token `sizeUnit`(4) + `sizeStep`(4) 自动派生。详见 §2.3.4。

语义间距约定：

| 场景 | Token | 默认值 |
|------|-------|----|
| 组件内部 padding | `--tao-padding-xs` ~ `--tao-padding-sm` | 8-12px |
| 表单字段间距 | `--tao-padding-md` | 20px |
| 表单分组间距 | `--tao-padding-xl` | 32px |
| Label ↔ Input | `--tao-margin-xxs` + 2px | 6px |
| Input ↔ Error | `--tao-margin-xxs` | 4px |
| 页面侧边 padding | `--tao-padding-lg` | 24px |

规则：
- 兄弟元素间距一律用 `gap`，不用 margin
- 层级越高，间距越大
- 间距只从 token 里选

> 例外（光学常量）：少数为视觉对齐/阅读上限服务的固定值允许存在，
> 但必须在 CSS 里以 `/* optical constant */` 注释标注。当前清单：
> Tooltip/Popconfirm `max-width: 260px`、Popover title `min-width: 177px`、
> Tooltip `padding-block: 6px`、Form horizontal label 列 `160px`。

---

## Elevation & Depth

```css
:root {
  --tao-box-shadow:           /* 默认阴影 */;
  --tao-box-shadow-secondary: /* 浮层阴影 */;
  --tao-box-shadow-tertiary:  /* 微弱阴影 */;
  --tao-drop-shadow-popover:  /* 包含箭头轮廓的 Popover 阴影 */;
}
```

规则：
- 默认不加阴影。只有浮层（dropdown, popover, dialog）使用阴影
- Input/Button 不用 box-shadow 做装饰（focus ring 除外）

---

## Shapes

由 Seed Token `borderRadius`(6) 自动派生。详见 §2.3.2。

规则：
- 嵌套元素的圆角 = 外层圆角 - padding
- 一个组件内所有圆角来自同一级别或差一级

---

## 9. 边框系统

由 Seed Token `lineWidth`(1) 派生。

规则：
- 所有边框宽度 = `--tao-line-width`，默认 1px
- 边框颜色只用 `--tao-color-border` 或 `--tao-color-border-secondary`
- 禁止彩色侧边条（`border-left: 3px solid color`）

---

## 10. 动效系统

由 Seed Token `motionUnit`(0.1) 派生。详见 §2.3.6。

规则：
- 只 transition `opacity`, `transform`, `background-color`, `border-color`, `color`
- 不 animate `width`, `height`, `padding`, `margin`
- 高度展开用 `grid-template-rows: 0fr → 1fr`
- 尊重 `prefers-reduced-motion`: duration 设为 0
- 当 `motion: false` 时所有 duration 为 0

---

## 11. Focus 系统

```css
/* focus-visible 统一样式：3px ring box-shadow（比 antd 2px outline 更可见） */
box-shadow: 0 0 0 var(--tao-ring-width) var(--tao-control-outline);
/* --tao-ring-width: 3px；--tao-control-outline = primary 20% α */
```

规则：
- 只在 `focus-visible` 时显示（keyboard only）
- Error 状态下切换为 `--tao-color-error-outline`
- 禁止移除 focus 样式

---

## Components

### 12.1 Button

```
尺寸 (消费 --tao-control-height 派生):
  sm:   h=control-height-sm(28px), px=padding-xs(8px),  text=font-size-sm, radius-sm
  md:   h=control-height(32px),    px=padding(16px),    text=font-size-base, radius-md  (默认)
  lg:   h=control-height-lg(36px), px=padding(16px),    text=font-size-base, radius-md
  含 icon/loading 的 md/lg: px=padding-sm(12px)，补偿窄图标字框留白

变体:
  primary:     bg=primary, fg=primary-fg, shadow=xs
  outlined:    bg=transparent, border=primary, fg=primary, shadow=xs, hover:bg=primary-bg
  secondary:   bg=transparent, border=color-border, fg=color-text, shadow=xs (antd default)
  dashed:      bg=transparent, border=dashed color-border, fg=color-text, shadow=xs
  filled:      bg=fill-tertiary, fg=color-text, hover:bg=fill-secondary, active:bg=fill
  text:        bg=transparent, fg=color-text, hover:bg=bg-text-hover
  link:        bg=transparent, fg=primary, hover:fg=primary-hover, shadow=none
  ghost:       bg=transparent, fg=color-text-secondary, hover:bg=fill-tertiary
  bare:        保留语义/focus/disabled/loading，视觉由消费方 classNames/styles 控制
  destructive: bg=error, fg=error-fg, shadow=xs
  modifier:    danger (适配所有变体并切换 error focus ring), shape (default/round/circle), block

状态:
  hover:    bg=primary-hover (或 error-hover)
  active:   bg=primary-active
  disabled: opacity=opacity-loading
  loading:  icon 位 idle/spinner 双层 opacity 切换，无回流
```

> 不做 `active: scale(0.98)`——按压缩放偏 C 端体感，与本库的克制语言不搭。

API:
```tsx
<Button variant="primary" size="md" disabled loading>Submit</Button>
```

### 12.2 Input

```
尺寸 (消费 --tao-control-height 派生):
  sm:   h=control-height-sm(28px), px=padding-xs(8px), text=font-size-sm
  md:   h=control-height(32px),    px=padding-xs(8px), text=font-size-base  (默认；Textarea 同步)
  lg:   h=control-height-lg(36px), px=padding-sm(12px), text=font-size-lg

状态:
  default:    border=color-border, bg=transparent
  hover:      border 增强一档 (text-base 浅色 20% / 深色 44%)
  focus:      border=primary + 3px ring (control-outline)
  error:      border=error, ring=color-error-outline
  disabled:   bg=color-bg-disabled, fg=color-text-disabled

结构:
  [prefix?] [input] [suffix?]
  中号 prefix/suffix 靠边内边距及 prefix 与 input 间距=padding-xs(8px)；其他尺寸仍用 padding-sm
  React SVG prefix 自动 overlay，input 起始 padding=对应前缀边距 + 16px + 对应前缀间距
  Input / Textarea 聚焦前后保持相同的内边距与文字位置
  RangePicker 起止内容: text-align=start，禁止居中制造无意义的左侧留白
  PC DatePicker: 使用真实 input，按 format 严格解析，Enter/blur 提交；mobile 保持 button + Drawer
```

API:
```tsx
<Input size="md" placeholder="Enter email" prefix={<MailIcon />} error />
```

### 12.3 Select

```
触发器 = Input 一致
PC + showSearch: 单选、multiple、tags 的 trigger 内都使用真实 input，直接输入即打开并过滤
mobile: 保持 Drawer 搜索结构
下拉面板:
  bg=color-bg-elevated, border=color-border, shadow=box-shadow-secondary, radius=radius-lg
  item: h=control-height, px=padding-xs, text=font-size-base
  item hover: bg=control-item-bg-hover
  item selected: bg=control-item-bg-active, font-weight=font-weight-strong
```

API:
```tsx
<Select options={[...]} placeholder="Choose..." value={value} onChange={setValue} />
```

### 12.4 FormField / FormSection / FormActions

与之前定义一致，但所有硬编码值替换为 token 引用。

---

## 13. Layout 组件规范

### 13.1 Stack

垂直或水平排列子元素，约束间距。

```
Props:
  direction: 'vertical' | 'horizontal'  (默认 vertical)
  gap:       'sm' | 'md' | 'lg'         (默认 md)
    sm = --tao-size-xs   (8px)
    md = --tao-size      (16px)
    lg = --tao-size-lg   (24px)
  align: 'start' | 'center' | 'end' | 'stretch' (默认 stretch)
```

### 13.2 FormLayout (页面模板)

```
  max-width: 640px, 居中
  padding: --tao-padding-lg 四边
  section 间 gap 由组件自控
```

---

## Do's and Don'ts

| 不做 | 理由 |
|------|------|
| 渐变色文字 | AI slop 标志 |
| 彩色侧边条 | AI slop 标志 |
| 卡片嵌套卡片 | 视觉噪音 |
| 毛玻璃效果 | 装饰性大于功能性 |
| Bounce/elastic 动画 | 过时 |
| 纯黑 #000 / 纯白 #fff | 一律偏暖 |
| border-width > 1px | 除 focus ring 外无粗边框 |
| font-weight: 700 | 最重到 600 |
| ALL CAPS 文字 | 不用 |

> 例外：`--tao-color-bg-surface` 默认值为纯白 `oklch(1 0 0)`——刻意的，
> 让 popover/控件融入消费方的白底宿主；暖调由 bg-base 派生的其余中性色承担。

---

## 15. 文件结构

```
src/
  theme/
    theme.css            ← Seed + Derived token 定义（含 dark scope）
    control.css          ← 表单控件共享交互态 (outlined/filled/borderless)
  provider/
    tao-provider.tsx     ← TaoProvider 组件 + TaoPortalScope + context
  components/
    button/  input/  select/  table/  tag/  modal/  drawer/  ...
  layouts/
    stack/  form-layout/
  index.tsx
```

---

## 16. 文档站（精简组件参考）

> 适用于中英文首页和全部组件参考页。首页样式由 `styles/home-page.css` 管理，组件参考样式由 `styles/rspress.css` 管理，
> `theme/index.tsx` 使用原生 Layout 插槽和 HomeHero 扩展，不影响组件库 token。
> 对应场景说明：`.impeccable/surfaces/docs-index-mdx.md`。

组件参考视觉层位于 `styles/reference-page.css`，由 `styles/rspress.css` 引入。组件页使用 32px 标题（≤640px 时 28px）、26px 分区标题、15/17px 引言、17px 示例标题、13px 示例说明及 API、11/12px 包名与工具栏；示例圆角 16px。沿用首页视觉语言，但不沿用首页大标题尺度；标题锚点放在文字后方的正常行内流中，不侵入侧栏。这是文档站阅读尺度，不更改组件库字号与圆角 token。

- **目标**：让访问者完成安装、查组件、试效果、复制代码和查 API；参考 antd 的交互组织，保留 tao-ui 视觉。
- **首页**：组件样本册的 landing 版，动效用 Motion。首屏左侧大标题（逐行遮罩上移）、右侧简介与安装；其下是「拖动断点」舞台：带刻度的标尺与 576px 断点虚线，一个独立 iframe 视口的真实应用窗口在 780↔390px 间自动伸缩，越过断点时同一个 Select / DatePicker 从桌面下拉切换为底部抽屉；访客可拖动窗口右缘或用方向键调整（role=slider），一经操作即停止自动演示并提供「重新演示」，<640px 隐藏舞台。其下亮点跑马灯。组件索引之后、安装收尾之前安排移动端叙事：左侧 4 步（单选抽屉 / 多选草稿 / DatePicker 抽屉 / 44px 触控），右侧 sticky 手机壳内嵌独立 390px iframe（首页 mdx 中的 iframe-follow 演示 `_zh_index_1` / `_en_index_1`），滚动到哪一步就打开对应真实抽屉，访客可直接操作；≤900px 步骤变为胶囊切换。跑马灯后先展示种子色样本台（色卡、圆角、尺寸、明暗四轴驱动 8 格真实组件，视口内自动轮播，任何交互即停）、Input 语义部件解剖、6 格亮点 bento（深色穿透浮层、locale、紧凑密度、按组件引入、键盘可达、React 18.2/19 类型）、侧栏生成的组件索引与安装收尾。种子色同时染标题、浮动卡阴影、手机与全部示例；减少动态时关闭轮播、自动伸缩与跑马灯。
- **组件页**：延续首页样本册的中性纸面、Geist 字体、细线与钴蓝种子色。大标题配分类、包名和示例/API 锚点；示例说明、白色演示台和代码工具栏分层，示例仍使用组件自身 token。分类导航、页内目录和生成 API 保留原生交互。桌面和通用能力优先，移动端专属示例放在演示区末尾；设备模式沿用共享预览状态。代码就地展开和复制。常规示例桌面双列、手机单列；表格、复杂表单与布局示例使用通栏。
- **配色与字体**：首页是中性校样纸面（浅 `oklch(0.985 0.002 250)` / 深 `oklch(0.17 0.006 260)`）加细线，唯一的色相来自当前种子色：钴蓝、朱砂、青碧、赭石、苔绿、墨六档，各有浅/深两值，明确不使用紫色。种子色同时染色卡、标题第二行与全部示例组件。组件参考页沿用同一纸面与首页默认钴蓝（浅 `oklch(0.5 0.19 258)` / 深 `oklch(0.74 0.13 255)`），以阅读为主，不自动轮播色彩。字体为自托管 Geist Sans / Geist Mono 与系统 CJK 字体；Mono 只用于代码、token 值与规格注释。
- **站点尺度**：首页标题 44–96px、分区标题 30–56px、正文 15–18px；代码和规格注释 10.5–13px。样本台与解剖面板 16px 圆角，内部用 1px 细线分格而非卡片。样本台桌面为色卡列 + 四列样本格，≤1180px 色卡转为横条，≤900px 两列，≤480px 单列；首页使用正常文档滚动。这些尺度仅属于站点，示例组件通过 TaoProvider 公开 token 定制。
- **交互与适配**：保留原生搜索、语言切换、导航抽屉和锚点恢复；代码及 API 宽表格局部横滚。复制失败明确提示，展开按钮保留键盘操作和状态语义。
- **设备演示**：移动场景和通知示例使用独立 iframe；手机视口 390 × 640，桌面视口 960 × 560，外壳按可用宽度缩放但不改变内部视口。设备切换保留示例状态，深色模式跟随站点；手机壳不模拟操作系统、软键盘或触摸硬件。
- **范围**：本次样本册首页重设计仅更新本地预览；官网部署单独安排。
