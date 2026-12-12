# STATUS archive

## Done

- 2026-11-06 Released `@rockshin/tao-ui@0.0.47`: Form feedback colors/compact spacing, Cascader mobile improvements and docs styling, integrated with RTL/locales from 0.0.45–46. Project gates, Release/CI/Pages, npm tarball integrity and local ai-portal acceptance passed. See `.logs/release-0.0.47/verification.md`.
- 2026-11-06 Fixed Form subpath error/required styles and compacted feedback spacing; fields without validation/messages no longer reserve an empty line. Required gates and local Chrome desktop/mobile/RTL/dark/horizontal consumer checks passed; released in 0.0.47. See `.logs/form-feedback-20261106/verification.md`.
- 2026-11-06 Released `@rockshin/tao-ui@0.0.46`: 17 locale packs, localized dates/numbers and component messages, plus vector logo and bilingual website update. Project/CI/release/Pages gates, live browser checks and fresh-cache npm React 18/19 consumer checks passed.
- 2026-11-06 Released `@rockshin/tao-ui@0.0.45` with complete RTL direction/interaction fixes and the React 18 Segmented crash fix. Review, project gates, Release/CI/Pages and real npm React 18/19 consumer/browser checks passed; bilingual docs deployed. Icons unchanged. See `.logs/rtl-0.0.45/verification.md`.
- 2026-11-05 Released `@rockshin/tao-ui@0.0.44` (Form.scrollToField, optional focus, nested/List/noStyle fields and bilingual examples) to npm latest and deployed docs. Release/CI/Pages and real npm React 18/19 consumer/browser checks passed. See `.logs/release-0.0.44/verification.md`.
- 2026-11-05 Aligned Cascader with Select: hover clear/suffix switching and mobile bottom Drawer with search, single commit, multiple Done/cancel and keyboard navigation. React 18/19, package/docs gates and local Chrome touch/docs previews passed; released in 0.0.47. See `.logs/cascader-mobile-20261105/verification.md`.
- 2026-11-05 Centered Cascader expansion arrows in popup and inline panel rows. Required package gates and local Chrome desktop/390px LTR/RTL alignment and selection checks passed; released in 0.0.47. See `.logs/cascader-alignment-20261105/verification.md`.
- 2026-11-05 Unified docs styling with the home specimen: site-wide paper/ink tokens (guide no longer teal), jade accent (hue 170, clear of success green) on navigation/links, numbered examples on dotted jade specimen paper, borderless neutral inline code, two-column examples whose card tops align per pair (subgrid, natural card heights); home seed rotation now starts with jade (replacing teal). Lint, typecheck, docs build/check and local Chrome desktop/390px/dark checks passed; deployed with 0.0.47.
- 2026-11-05 Fixed the Chinese Agent top-nav duplicate locale prefix (with generated-page link validation) and added GitHub About description/topics; deployed. See `.logs/agent-nav-20261105/verification.md`.
- 2026-11-05 Released `@rockshin/tao-ui@0.0.43` with the bilingual Motion homepage, Collapse, Input APIs, component fixes, and search and agent discovery. Verified npm consumers on React 18/19.
- 2026-11-05 Released `@rockshin/tao-ui@0.0.42` with 37 native catalog entries and bilingual examples, made the repo public, and deployed Pages with complete Chinese sidebar labels.
- 2026-11-04 Released 0.0.41 (Select scrolling); expanded bilingual examples with phone/desktop iframe previews, responsive review fixes (`RESPONSIVE.md`), 6px default radius, Input/Switch/Textarea fixes, Rspress 2.1.0.
- 2026-10-28–10-30 Released 0.0.40; completed field/picker/overlay/selection ARIA semantics (real screen-reader validation outstanding).
- 2026-10-15–10-20 Monorepo (bun workspaces, tao-icons 0.0.1 staged pending 2FA), Rslib 1.0, TypeScript 7; Table sticky header/expandable/summary and oklab colour mixing; Select clear hit area.
- 2026-10-12 drop Popover's popup+30 stacking so Select/Menu/DatePicker popups opened inside a Popover paint above it
- 2026-10-05 release v0.0.36 with deeper Table data view and Select selection modules; preserve public behavior and React 18/19 support, complete two review rounds
- 2026-09 rollup: ship React 18.2/19 dual verification, per-component CSS imports, fixed Table headers/shadows and large-table selection, searchable multi-select/tags refinements, and picker/Splitter/Form/Popover fixes
- 2026-08-09–2026-08-28 ship bilingual Rspress documentation and interactive examples, add Pages CI, and refresh design guidance (Pages hosting blocked; see Known issues)
- 2026-08-09–2026-08-28 align Popover behavior, harden picker/Select/Sonner lifecycles, and improve Button/Input/Textarea styling and customization
- 2026-08 rollup: strengthen accessibility, SSR, public types and CI checks; standardize Semantic DOM and tokens; refine Input and Select layout
- 2026-07 rollup: ship Sonner, dark mode and provider themes; improve editable pickers, searchable Select, and nested overlay behavior; align control layout and design documentation
