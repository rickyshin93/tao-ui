import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  BellIcon,
  BoxIcon,
  CalendarIcon,
  CheckIcon,
  CodeIcon,
  CommandIcon,
  CompassIcon,
  CopyIcon,
  CpuIcon,
  EyeIcon,
  FileCodeIcon,
  FilterIcon,
  GitBranchIcon,
  GlobeIcon,
  GridIcon,
  KeyboardIcon,
  LayersIcon,
  LayoutDashboardIcon,
  ListIcon,
  PackageIcon,
  PaletteIcon,
  PlusIcon,
  RefreshCwIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  TerminalIcon,
  UsersIcon,
  ZapIcon,
} from '@rockshin/tao-icons';
import {
  DatePicker,
  enUS,
  Input,
  Segmented,
  TaoProvider,
  zhCN,
} from '@rockshin/tao-ui';
import { useLang } from '@rspress/core/runtime';
import { Link } from '@rspress/core/theme';
import { useState } from 'react';
import enMeta from '../en/components/_meta.json';
import zhMeta from '../zh/components/_meta.json';

const sampleIcons = [
  ['Search', SearchIcon],
  ['Layers', LayersIcon],
  ['Command', CommandIcon],
  ['Code', CodeIcon],
  ['Terminal', TerminalIcon],
  ['Palette', PaletteIcon],
  ['Sliders', SlidersHorizontalIcon],
  ['Calendar', CalendarIcon],
  ['Globe', GlobeIcon],
  ['Shield', ShieldCheckIcon],
  ['Package', PackageIcon],
  ['Dashboard', LayoutDashboardIcon],
  ['Bag', ShoppingBagIcon],
  ['Users', UsersIcon],
  ['Bell', BellIcon],
  ['Compass', CompassIcon],
  ['Cpu', CpuIcon],
  ['Branch', GitBranchIcon],
  ['Filter', FilterIcon],
  ['Grid', GridIcon],
  ['List', ListIcon],
  ['Eye', EyeIcon],
  ['Box', BoxIcon],
  ['Zap', ZapIcon],
  ['Settings', SettingsIcon],
  ['FileCode', FileCodeIcon],
  ['Keyboard', KeyboardIcon],
  ['Sparkles', SparklesIcon],
  ['Copy', CopyIcon],
  ['Check', CheckIcon],
  ['Plus', PlusIcon],
  ['Refresh', RefreshCwIcon],
] as const;

export function HomeEcosystem({
  seedColor,
  dark,
}: {
  seedColor: string;
  dark: boolean;
}) {
  const zh = useLang() === 'zh';
  const prefix = zh ? '/zh' : '';
  const [iconQuery, setIconQuery] = useState('');
  const [demoChinese, setDemoChinese] = useState(zh);
  const [keyFocus, setKeyFocus] = useState(1);

  const visibleIcons = iconQuery.trim()
    ? sampleIcons.filter(([name]) =>
        name.toLowerCase().includes(iconQuery.trim().toLowerCase()),
      )
    : sampleIcons.slice(0, 18);

  return (
    <section className="tao-section" aria-labelledby="tao-eco-title">
      <div className="tao-section-header">
        <h2 id="tao-eco-title">
          {zh
            ? '工程克制，完整生态随箱即用。'
            : 'Engineered with restraint. Complete out of the box.'}
        </h2>
        <p>
          {zh
            ? '从 2,126 枚同源描边图标、零 @rc-component 依赖的纯 CSS 分层，到 17 种语言包与可直接参考的电商运营工作台，所有能力按同一套秩序协同工作。'
            : 'From 2,126 matching icons and zero-@rc-component layered CSS to 17 locales and a full operations showcase, every layer follows one grammar.'}
        </p>
      </div>

      <div className="tao-eco-grid">
        <article className="tao-eco-cell">
          <div className="tao-eco-cell-top">
            <div className="tao-eco-icon-head">
              <h3>{zh ? '2,126 枚同源图标库' : '2,126 matching icons'}</h3>
              <Link
                href={`${prefix}/components/icons`}
                className="tao-inline-link"
              >
                <span>{zh ? '全部图标' : 'Browse icons'}</span>
                <ArrowUpRightIcon size={14} />
              </Link>
            </div>
            <p>
              {zh
                ? '@rockshin/tao-icons 统一 24px 画布与 1.8px 圆角描边，零运行时依赖，支持按单个图标子路径引入。'
                : '@rockshin/tao-icons ships 24px, 1.8px-stroke React modules with zero runtime dependencies and per-icon subpath imports.'}
            </p>
          </div>
          <div className="tao-eco-icon-stage">
            <div className="tao-eco-icon-search">
              <SearchIcon size={14} />
              <input
                type="search"
                aria-label={zh ? '筛选精选图标' : 'Filter sample icons'}
                placeholder={
                  zh
                    ? '筛选精选图标（如 search / code）…'
                    : 'Filter sample icons…'
                }
                value={iconQuery}
                onChange={(event) => setIconQuery(event.target.value)}
              />
            </div>
            <ul className="tao-eco-icon-matrix">
              {visibleIcons.map(([name, Icon]) => (
                <li key={name} className="tao-eco-icon-item" title={name}>
                  <Icon size={18} />
                  <span>{name}</span>
                </li>
              ))}
              {visibleIcons.length === 0 ? (
                <li className="tao-eco-icon-empty">
                  {zh
                    ? '未匹配，去图标库查看全部 2,126 枚'
                    : 'No match here — search all 2,126 icons'}
                </li>
              ) : null}
            </ul>
          </div>
        </article>

        <article className="tao-eco-cell">
          <div className="tao-eco-cell-top">
            <h3>
              {zh
                ? '纯 CSS @layer 与按需 Tree-shake'
                : 'Layered CSS & component-level tree-shaking'}
            </h3>
            <p>
              {zh
                ? '彻底移除所有 @rc-component/* 运行时依赖。根入口与子路径均可按组件精简 CSS，样式严格落在 @layer base / components，外部覆盖零权重冲突。'
                : 'Zero @rc-component/* dependencies. Subpath and root imports tree-shake unused styles cleanly inside @layer base and @layer components.'}
            </p>
          </div>
          <div className="tao-eco-arch-stage">
            <pre className="tao-eco-code">
              <code>
                <span>
                  <i>import</i> {'{ Button }'} <i>from</i>{' '}
                  <b>{"'@rockshin/tao-ui/button'"}</b>
                  {';'}
                </span>
                <span>
                  <i>import</i> {'{ Select }'} <i>from</i>{' '}
                  <b>{"'@rockshin/tao-ui/select'"}</b>
                  {';'}
                </span>
                <span>
                  <i>import</i> {'{ TaoProvider }'} <i>from</i>{' '}
                  <b>{"'@rockshin/tao-ui/provider'"}</b>
                  {';'}
                </span>
              </code>
            </pre>
            <dl className="tao-eco-metrics">
              <div>
                <dt>{zh ? '级联层级' : 'CSS layers'}</dt>
                <dd>@layer base &lt; components</dd>
              </div>
              <div>
                <dt>{zh ? '第三方 UI 引擎' : 'Legacy wrappers'}</dt>
                <dd>{zh ? '0 个 @rc-component' : 'Zero @rc-component'}</dd>
              </div>
              <div>
                <dt>{zh ? 'React 兼容' : 'React peer'}</dt>
                <dd>18.2+ &amp; 19</dd>
              </div>
            </dl>
          </div>
        </article>

        <article className="tao-eco-cell">
          <div className="tao-eco-cell-top">
            <h3>
              {zh
                ? '17 种语言包与完整键盘可达性'
                : '17 locales & full keyboard navigation'}
            </h3>
            <p>
              {zh
                ? 'locale 一键驱动内置文案、日历与地区格式；所有表单与浮层内建 ARIA 语义与可见焦点环，不碰鼠标即可完成操作。'
                : 'One locale prop drives built-in strings, calendars, and formats. Forms and overlays preserve ARIA semantics and visible keyboard focus.'}
            </p>
          </div>
          <TaoProvider
            locale={demoChinese ? zhCN : enUS}
            theme={{
              mode: dark ? 'dark' : 'light',
              token: { colorPrimary: seedColor },
            }}
          >
            <div className="tao-eco-i18n-stage">
              <div className="tao-eco-i18n-row">
                <Segmented
                  aria-label={zh ? '演示语言' : 'Demo locale'}
                  value={demoChinese ? 'zh' : 'en'}
                  onChange={(value) => setDemoChinese(value === 'zh')}
                  options={[
                    { label: '简体中文', value: 'zh' },
                    { label: 'English', value: 'en' },
                  ]}
                />
                <DatePicker
                  aria-label={zh ? '地区日期示例' : 'Localized date sample'}
                  style={{ width: 176 }}
                />
              </div>
              <div className="tao-eco-locales-line" aria-hidden="true">
                <span>zh-CN</span>
                <span>en-US</span>
                <span>ja-JP</span>
                <span>ko-KR</span>
                <span>de-DE</span>
                <span>fr-FR</span>
                <span>ar-EG</span>
                <span>+10</span>
              </div>
              <div className="tao-eco-kbd-strip">
                <div className="tao-eco-kbd-keys" aria-hidden="true">
                  <kbd>Tab</kbd>
                  <kbd>↓</kbd>
                  <kbd>Enter</kbd>
                  <kbd>Esc</kbd>
                </div>
                <fieldset
                  className="tao-eco-kbd-options"
                  aria-label={zh ? '键盘焦点演示' : 'Keyboard focus sample'}
                >
                  {['React 18.2', 'React 19', 'RTL'].map((label, idx) => (
                    <button
                      key={label}
                      type="button"
                      className="tao-eco-kbd-opt"
                      data-focused={keyFocus === idx || undefined}
                      onClick={() => setKeyFocus(idx)}
                    >
                      {label}
                    </button>
                  ))}
                </fieldset>
              </div>
            </div>
          </TaoProvider>
        </article>

        <article className="tao-eco-cell tao-eco-cell--showcase">
          <div className="tao-eco-cell-top">
            <div className="tao-eco-icon-head">
              <h3>
                {zh
                  ? '真实案例：青禾商城工作台'
                  : 'Full showcase: Fieldnote Store'}
              </h3>
              <Link
                href={`${prefix}/showcase/commerce`}
                className="tao-inline-link"
              >
                <span>{zh ? '打开示例' : 'Launch app'}</span>
                <ArrowUpRightIcon size={14} />
              </Link>
            </div>
            <p>
              {zh
                ? '覆盖经营概览、订单、商品、客户、团队与安全设置的完整多页后台，全部仅由 tao-ui 与 tao-icons 搭建。'
                : 'A complete multi-page commerce console covering overview, orders, catalog, customers, team, and settings — built exclusively with tao-ui and tao-icons.'}
            </p>
          </div>
          <Link
            href={`${prefix}/showcase/commerce`}
            className="tao-eco-showcase-frame"
          >
            <div className="tao-eco-sc-bar" aria-hidden="true">
              <span>
                {zh ? '青禾商城 · 经营日报' : 'Fieldnote · Daily Brief'}
              </span>
              <span>/showcase/commerce</span>
            </div>
            <div className="tao-eco-sc-kpis" aria-hidden="true">
              <div>
                <span>{zh ? '近 30 日营收' : '30d revenue'}</span>
                <strong>{zh ? '¥ 1.28M' : '$1.28M'}</strong>
              </div>
              <div>
                <span>{zh ? '有效订单' : 'Orders'}</span>
                <strong>3,842</strong>
              </div>
              <div>
                <span>{zh ? '履约准时率' : 'On-time'}</span>
                <strong>98.2%</strong>
              </div>
            </div>
            <div className="tao-eco-sc-ledger" aria-hidden="true">
              <div>
                <span>{zh ? '直营官网' : 'Direct web'}</span>
                <b>62%</b>
              </div>
              <div>
                <span>{zh ? '企业大客户' : 'B2B accounts'}</span>
                <b>27%</b>
              </div>
              <div>
                <span>{zh ? '合作渠道' : 'Partner channels'}</span>
                <b>11%</b>
              </div>
            </div>
            <span className="tao-eco-sc-cta">
              {zh ? '进入可交互完整工作台' : 'Enter interactive workspace'}
              <ArrowRightIcon size={14} />
            </span>
          </Link>
        </article>
      </div>
    </section>
  );
}

type MetaEntry = { type: string; label: string; name?: string };

interface ComponentGroup {
  title: string;
  items: { path: string; name: string; label: string }[];
}

function groupMeta(meta: MetaEntry[]): ComponentGroup[] {
  const groups: ComponentGroup[] = [];
  for (const entry of meta) {
    if (entry.type === 'section-header') {
      groups.push({ title: entry.label, items: [] });
    } else if (entry.name) {
      const [name, ...rest] = entry.label.split(' ');
      groups
        .at(-1)
        ?.items.push({ path: entry.name, name, label: rest.join(' ') });
    }
  }
  return groups;
}

export function HomeComponentIndex() {
  const zh = useLang() === 'zh';
  const prefix = zh ? '/zh' : '';
  const groups = groupMeta((zh ? zhMeta : enMeta) as MetaEntry[]);
  const totalCount = groups.reduce((sum, g) => sum + g.items.length, 0);

  const [activeGroup, setActiveGroup] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(false);

  const normalizedQuery = query.trim().toLowerCase();
  const flatItems = groups.flatMap((group) =>
    group.items.map((item) => ({ ...item, group: group.title })),
  );

  const matching = flatItems.filter((item) => {
    if (
      !normalizedQuery &&
      activeGroup !== 'all' &&
      item.group !== activeGroup
    ) {
      return false;
    }
    if (normalizedQuery) {
      const text = `${item.name} ${item.label} ${item.group}`.toLowerCase();
      return text.includes(normalizedQuery);
    }
    return true;
  });

  const showLimit =
    !normalizedQuery && activeGroup === 'all' && !expanded
      ? 24
      : matching.length;
  const visible = matching.slice(0, showLimit);

  return (
    <section className="tao-section" aria-labelledby="tao-index-title">
      <div className="tao-index-top">
        <div>
          <h2 id="tao-index-title">
            {zh
              ? `${totalCount} 个组件，即查即用。`
              : `${totalCount} components, ready to compose.`}
          </h2>
          <p className="tao-index-sub">
            {zh
              ? '每页附可运行示例、复制代码与自动生成的 TypeScript API 表。'
              : 'Every page ships runnable examples, copyable source, and a generated TypeScript API table.'}
          </p>
        </div>
        <div className="tao-index-search">
          <Input
            aria-label={zh ? '搜索组件' : 'Search components'}
            prefix={<SearchIcon size={14} />}
            placeholder={zh ? '按名称筛选组件…' : 'Filter components…'}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            allowClear
            style={{ width: 240 }}
          />
        </div>
      </div>

      <div
        className="tao-index-tabs"
        role="tablist"
        aria-label={zh ? '组件分类' : 'Component categories'}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeGroup === 'all'}
          className="tao-index-tab"
          onClick={() => setActiveGroup('all')}
        >
          <span>{zh ? '全部' : 'All'}</span>
          <em>{totalCount}</em>
        </button>
        {groups.map((group) => (
          <button
            key={group.title}
            type="button"
            role="tab"
            aria-selected={activeGroup === group.title}
            className="tao-index-tab"
            onClick={() => {
              setActiveGroup(group.title);
              setQuery('');
            }}
          >
            <span>{group.title}</span>
            <em>{group.items.length}</em>
          </button>
        ))}
      </div>

      <ul className="tao-index-grid">
        {visible.map((item) => (
          <li key={item.path}>
            <Link href={`${prefix}/components/${item.path}`}>
              <span className="tao-index-name">{item.name}</span>
              <span className="tao-index-meta">{item.label || item.group}</span>
            </Link>
          </li>
        ))}
      </ul>

      {matching.length === 0 ? (
        <p className="tao-index-empty">
          {zh ? '没有匹配的组件条目。' : 'No matching component found.'}
        </p>
      ) : null}

      {matching.length > showLimit ? (
        <div className="tao-index-more">
          <button
            type="button"
            className="tao-index-more-btn"
            onClick={() => setExpanded(true)}
          >
            {zh
              ? `展开全部 ${matching.length} 个组件`
              : `Show all ${matching.length} components`}
          </button>
        </div>
      ) : null}
    </section>
  );
}
