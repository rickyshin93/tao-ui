import {
  CheckIcon,
  LayersIcon,
  LayoutDashboardIcon,
  MonitorIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  SmartphoneIcon,
  SunIcon,
  ZapIcon,
} from '@rockshin/tao-icons';
import {
  Avatar,
  Button,
  DatePicker,
  enUS,
  Input,
  Segmented,
  Select,
  Slider,
  Switch,
  Table,
  type TableColumn,
  Tag,
  TaoProvider,
  zhCN,
} from '@rockshin/tao-ui';
import { useLang, withBase } from '@rspress/core/runtime';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { type HomeSeed, homeSeeds } from './home-seeds';

type ReleaseStatus = 'review' | 'ready' | 'shipped';
type ChannelId = 'web' | 'docs' | 'console' | 'api';
type ViewFilter = 'all' | ReleaseStatus;
type ViewportMode = 'desktop' | 'mobile';

interface ReleaseItem {
  id: string;
  titleZh: string;
  titleEn: string;
  ownerZh: string;
  ownerEn: string;
  channel: ChannelId;
  status: ReleaseStatus;
  rollout: number;
  notify: boolean;
  updatedZh: string;
  updatedEn: string;
}

const initialItems: ReleaseItem[] = [
  {
    id: 'REL-204',
    titleZh: 'Select 多选响应式标签布局',
    titleEn: 'Select responsive multi-tag layout',
    ownerZh: '林溪',
    ownerEn: 'Lin Xi',
    channel: 'web',
    status: 'shipped',
    rollout: 100,
    notify: true,
    updatedZh: '今天 10:15',
    updatedEn: 'Today 10:15',
  },
  {
    id: 'REL-205',
    titleZh: 'Form 路径校验与异步防重入',
    titleEn: 'Form path validation & async guard',
    ownerZh: '周予',
    ownerEn: 'Zhou Yu',
    channel: 'console',
    status: 'ready',
    rollout: 60,
    notify: true,
    updatedZh: '今天 09:42',
    updatedEn: 'Today 09:42',
  },
  {
    id: 'REL-206',
    titleZh: 'DatePicker 390px 底部抽屉手势',
    titleEn: 'DatePicker 390px bottom drawer',
    ownerZh: '陈默',
    ownerEn: 'Chen Mo',
    channel: 'web',
    status: 'review',
    rollout: 25,
    notify: true,
    updatedZh: '昨天 18:20',
    updatedEn: 'Yesterday',
  },
  {
    id: 'REL-207',
    titleZh: 'component-manifest 语义契约导出',
    titleEn: 'component-manifest semantic export',
    ownerZh: '沈昭',
    ownerEn: 'Shen Zhao',
    channel: 'api',
    status: 'ready',
    rollout: 80,
    notify: false,
    updatedZh: '昨天 15:08',
    updatedEn: 'Yesterday',
  },
  {
    id: 'REL-208',
    titleZh: '双语文档站暗色 Portal 透传',
    titleEn: 'Bilingual docs dark portal scope',
    ownerZh: '陆闻',
    ownerEn: 'Lu Wen',
    channel: 'docs',
    status: 'shipped',
    rollout: 100,
    notify: false,
    updatedZh: '12-09',
    updatedEn: 'Dec 09',
  },
];

export interface HomeWorkbenchProps {
  seedIndex: number;
  onSeedChange: (index: number) => void;
  stageDark: boolean;
  onStageDarkChange: (dark: boolean) => void;
  compact: boolean;
  onCompactChange: (compact: boolean) => void;
  radius: number;
}

export function HomeWorkbench({
  seedIndex,
  onSeedChange,
  stageDark,
  onStageDarkChange,
  compact,
  onCompactChange,
  radius,
}: HomeWorkbenchProps) {
  const zh = useLang() === 'zh';
  const [viewport, setViewport] = useState<ViewportMode>('desktop');
  const [viewFilter, setViewFilter] = useState<ViewFilter>('all');
  const [query, setQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState<ChannelId | undefined>();
  const [items, setItems] = useState<ReleaseItem[]>(initialItems);
  const [selectedId, setSelectedId] = useState<string>('REL-205');
  const [saving, setSaving] = useState<'idle' | 'loading' | 'done'>('idle');
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const seed: HomeSeed = homeSeeds[seedIndex];
  const stageSeed = stageDark ? seed.dark : seed.light;

  const demoId = zh ? '_zh_index_1' : '_en_index_1';
  const iframeSrc =
    import.meta.env.DEV && process.env.RSPRESS_IFRAME_DEV_PORT
      ? `http://${window.location.hostname}:${process.env.RSPRESS_IFRAME_DEV_PORT}/${demoId}`
      : withBase(`/~demo/${demoId}`);

  useEffect(() => {
    if (viewport !== 'mobile') return;
    const sync = () => {
      const target = iframeRef.current?.contentWindow;
      target?.postMessage({ type: 'theme-change', dark: stageDark }, '*');
      target?.postMessage(
        { type: 'home-phone', seed: stageSeed, compact },
        '*',
      );
    };
    const onMessage = (event: MessageEvent) => {
      if (
        event.source === iframeRef.current?.contentWindow &&
        (event.data?.type === 'home-phone-ready' ||
          event.data?.type === 'tao-demo-ready')
      ) {
        sync();
      }
    };
    window.addEventListener('message', onMessage);
    sync();
    return () => window.removeEventListener('message', onMessage);
  }, [viewport, stageDark, stageSeed, compact]);

  useEffect(() => {
    if (saving !== 'loading') return;
    const timer = window.setTimeout(() => setSaving('done'), 550);
    return () => window.clearTimeout(timer);
  }, [saving]);

  useEffect(() => {
    if (saving !== 'done') return;
    const timer = window.setTimeout(() => setSaving('idle'), 1600);
    return () => window.clearTimeout(timer);
  }, [saving]);

  const channelLabels: Record<ChannelId, string> = zh
    ? { web: '主站', docs: '文档', console: '后台', api: '契约' }
    : { web: 'Web', docs: 'Docs', console: 'Console', api: 'API' };

  const statusMeta: Record<ReleaseStatus, { label: string; dot: string }> = zh
    ? {
        review: { label: '审核中', dot: 'var(--tao-warning)' },
        ready: { label: '待发布', dot: 'var(--tao-primary)' },
        shipped: { label: '已上线', dot: 'var(--tao-success)' },
      }
    : {
        review: { label: 'In review', dot: 'var(--tao-warning)' },
        ready: { label: 'Ready', dot: 'var(--tao-primary)' },
        shipped: { label: 'Shipped', dot: 'var(--tao-success)' },
      };

  const filtered = items.filter((item) => {
    if (viewFilter !== 'all' && item.status !== viewFilter) return false;
    if (channelFilter && item.channel !== channelFilter) return false;
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const hay =
        `${item.id} ${item.titleZh} ${item.titleEn} ${item.ownerZh} ${item.ownerEn}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const activeItem =
    items.find((item) => item.id === selectedId) ?? filtered[0] ?? items[0];

  const updateActive = (patch: Partial<ReleaseItem>) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === activeItem.id ? { ...item, ...patch } : item,
      ),
    );
  };

  const handleCreate = () => {
    const nextNum = 204 + items.length;
    const id = `REL-${nextNum}`;
    const created: ReleaseItem = {
      id,
      titleZh: 'Token 暗色派生对比度校验',
      titleEn: 'Dark OKLCH contrast verification',
      ownerZh: '林溪',
      ownerEn: 'Lin Xi',
      channel: 'console',
      status: 'review',
      rollout: 10,
      notify: true,
      updatedZh: '刚刚',
      updatedEn: 'Just now',
    };
    setItems((prev) => [created, ...prev]);
    setViewFilter('all');
    setChannelFilter(undefined);
    setQuery('');
    setSelectedId(id);
  };

  const counts = {
    all: items.length,
    review: items.filter((i) => i.status === 'review').length,
    ready: items.filter((i) => i.status === 'ready').length,
    shipped: items.filter((i) => i.status === 'shipped').length,
  };

  const navItems: {
    id: ViewFilter;
    label: string;
    icon: typeof LayoutDashboardIcon;
    count: number;
  }[] = [
    {
      id: 'all',
      label: zh ? '全部发布' : 'All releases',
      icon: LayoutDashboardIcon,
      count: counts.all,
    },
    {
      id: 'review',
      label: zh ? '待审核' : 'In review',
      icon: ShieldCheckIcon,
      count: counts.review,
    },
    {
      id: 'ready',
      label: zh ? '待上线' : 'Ready',
      icon: ZapIcon,
      count: counts.ready,
    },
    {
      id: 'shipped',
      label: zh ? '已发布' : 'Shipped',
      icon: LayersIcon,
      count: counts.shipped,
    },
  ];

  const columns: TableColumn<ReleaseItem>[] = [
    {
      key: 'id',
      dataIndex: 'id',
      title: zh ? '编号' : 'ID',
      width: 96,
      render: (value) => <span className="tao-wb-mono">{String(value)}</span>,
    },
    {
      key: 'title',
      dataIndex: 'titleZh',
      title: zh ? '变更条目' : 'Release',
      render: (_, record) => (
        <div className="tao-wb-release-cell">
          <strong>{zh ? record.titleZh : record.titleEn}</strong>
          <span>
            {channelLabels[record.channel]} ·{' '}
            {zh ? record.updatedZh : record.updatedEn}
          </span>
        </div>
      ),
    },
    {
      key: 'owner',
      dataIndex: 'ownerZh',
      title: zh ? '负责人' : 'Owner',
      width: 112,
      responsive: ['md'],
      render: (_, record) => {
        const name = zh ? record.ownerZh : record.ownerEn;
        return (
          <div className="tao-wb-owner">
            <Avatar size="small">{name.slice(0, 1)}</Avatar>
            <span>{name}</span>
          </div>
        );
      },
    },
    {
      key: 'rollout',
      dataIndex: 'rollout',
      title: zh ? '灰度' : 'Rollout',
      width: 82,
      align: 'right',
      responsive: ['lg'],
      sorter: (a, b) => a.rollout - b.rollout,
      render: (value) => (
        <span className="tao-wb-mono">{`${String(value)}%`}</span>
      ),
    },
    {
      key: 'status',
      dataIndex: 'status',
      title: zh ? '状态' : 'Status',
      width: 108,
      render: (value) => {
        const meta = statusMeta[value as ReleaseStatus];
        return (
          <Tag
            variant="outlined"
            classNames={{ root: 'tao-wb-status-tag' }}
            icon={
              <span
                className="tao-wb-status-dot"
                style={{ background: meta.dot }}
                aria-hidden="true"
              />
            }
          >
            {meta.label}
          </Tag>
        );
      },
    },
  ];

  return (
    <section
      className="tao-wb-wrap"
      aria-label={zh ? '实时组件工作台' : 'Live component workbench'}
    >
      <div className="tao-wb-chrome">
        <div className="tao-wb-chrome-id">
          <span className="tao-wb-chrome-dot" aria-hidden="true" />
          <strong>
            {zh ? '青禾 · 发布工作台' : 'Fieldnote · Release Desk'}
          </strong>
          <span className="tao-wb-chrome-meta">
            {zh
              ? `${items.length} 条记录 · 实时组件`
              : `${items.length} records · live components`}
          </span>
        </div>

        <div className="tao-wb-controls">
          <div
            className="tao-wb-swatches"
            role="radiogroup"
            aria-label={zh ? '主题种子色' : 'Theme seed color'}
          >
            {homeSeeds.map((item, index) => (
              <label
                key={item.id}
                className="tao-wb-swatch"
                title={zh ? item.zh : item.en}
              >
                <input
                  type="radio"
                  name="hero-wb-seed"
                  checked={index === seedIndex}
                  onChange={() => onSeedChange(index)}
                />
                <span
                  style={{
                    background: stageDark ? item.dark : item.light,
                  }}
                />
                {index === seedIndex ? (
                  <motion.i
                    layoutId="tao-wb-swatch-ring"
                    className="tao-wb-swatch-ring"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  />
                ) : null}
                <span className="tao-sr-only">{zh ? item.zh : item.en}</span>
              </label>
            ))}
          </div>

          <span className="tao-wb-sep" aria-hidden="true" />

          <fieldset
            className="tao-wb-pill-group"
            aria-label={zh ? '界面密度' : 'Density'}
          >
            <button
              type="button"
              aria-pressed={!compact}
              onClick={() => onCompactChange(false)}
            >
              <SlidersHorizontalIcon size={13} />
              <span>{zh ? '默认' : 'Default'}</span>
            </button>
            <button
              type="button"
              aria-pressed={compact}
              onClick={() => onCompactChange(true)}
            >
              <span>{zh ? '紧凑' : 'Compact'}</span>
            </button>
          </fieldset>

          <fieldset
            className="tao-wb-pill-group"
            aria-label={zh ? '工作台外观' : 'Workbench appearance'}
          >
            <button
              type="button"
              aria-pressed={!stageDark}
              aria-label={zh ? '浅色工作台' : 'Light workbench'}
              onClick={() => onStageDarkChange(false)}
            >
              <SunIcon size={14} />
            </button>
            <button
              type="button"
              aria-pressed={stageDark}
              aria-label={zh ? '深色工作台' : 'Dark workbench'}
              onClick={() => onStageDarkChange(true)}
            >
              <MoonIcon size={14} />
            </button>
          </fieldset>

          <fieldset
            className="tao-wb-pill-group"
            aria-label={zh ? '视口尺寸' : 'Viewport size'}
          >
            <button
              type="button"
              aria-pressed={viewport === 'desktop'}
              onClick={() => setViewport('desktop')}
            >
              <MonitorIcon size={14} />
              <span>{zh ? '桌面' : 'Desktop'}</span>
            </button>
            <button
              type="button"
              aria-pressed={viewport === 'mobile'}
              onClick={() => setViewport('mobile')}
            >
              <SmartphoneIcon size={14} />
              <span>390px</span>
            </button>
          </fieldset>
        </div>
      </div>

      <TaoProvider
        locale={zh ? zhCN : enUS}
        theme={{
          mode: stageDark ? 'dark' : 'light',
          compact,
          token: {
            colorPrimary: stageSeed,
            borderRadius: radius,
          },
        }}
      >
        <div
          className="tao-wb-surface"
          data-dark={stageDark || undefined}
          data-viewport={viewport}
        >
          {viewport === 'desktop' ? (
            <div className="tao-wb-grid">
              <aside
                className="tao-wb-sidebar"
                aria-label={zh ? '状态视图' : 'Status views'}
              >
                <div className="tao-wb-sidebar-head">
                  {zh ? '队列视图' : 'Views'}
                </div>
                <nav className="tao-wb-nav">
                  {navItems.map((nav) => {
                    const Icon = nav.icon;
                    const active = viewFilter === nav.id;
                    return (
                      <button
                        key={nav.id}
                        type="button"
                        className="tao-wb-nav-item"
                        data-active={active || undefined}
                        aria-pressed={active}
                        onClick={() => setViewFilter(nav.id)}
                      >
                        <Icon size={15} />
                        <span>{nav.label}</span>
                        <span className="tao-wb-nav-count">{nav.count}</span>
                      </button>
                    );
                  })}
                </nav>
                <div className="tao-wb-sidebar-foot">
                  <span>{zh ? '主题种子' : 'Active seed'}</span>
                  <code>{zh ? seed.zh : seed.en}</code>
                </div>
              </aside>

              <div className="tao-wb-main">
                <div className="tao-wb-toolbar">
                  <Input
                    aria-label={zh ? '搜索发布记录' : 'Search releases'}
                    prefix={<SearchIcon size={14} />}
                    placeholder={
                      zh ? '搜索编号、变更或负责人…' : 'Filter by ID, release…'
                    }
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    allowClear
                    style={{ flex: '1 1 200px', minWidth: 160 }}
                  />
                  <Select
                    aria-label={zh ? '按渠道筛选' : 'Filter by channel'}
                    placeholder={zh ? '全部渠道' : 'All channels'}
                    allowClear
                    value={channelFilter}
                    onChange={(value) =>
                      setChannelFilter(value as ChannelId | undefined)
                    }
                    style={{ width: 128 }}
                    options={[
                      { label: channelLabels.web, value: 'web' },
                      { label: channelLabels.docs, value: 'docs' },
                      { label: channelLabels.console, value: 'console' },
                      { label: channelLabels.api, value: 'api' },
                    ]}
                  />
                  <DatePicker
                    aria-label={zh ? '计划日期' : 'Release date'}
                    placeholder={zh ? '上线日期' : 'Ship date'}
                    style={{ width: 144 }}
                  />
                  <Button icon={<PlusIcon size={14} />} onClick={handleCreate}>
                    {zh ? '新建' : 'New'}
                  </Button>
                </div>

                <div className="tao-wb-table-wrap">
                  <Table
                    rowKey="id"
                    columns={columns}
                    dataSource={filtered}
                    pagination={false}
                    variant="borderless"
                    rowClassName={(record) =>
                      record.id === activeItem.id ? 'tao-wb-row-selected' : ''
                    }
                    onRow={(record) => ({
                      onClick: () => setSelectedId(record.id),
                      style: { cursor: 'pointer' },
                    })}
                  />
                </div>
              </div>

              <aside
                className="tao-wb-inspector"
                aria-label={zh ? '条目检查器' : 'Release inspector'}
              >
                <div className="tao-wb-inspector-head">
                  <span className="tao-wb-mono">{activeItem.id}</span>
                  <Tag
                    variant="outlined"
                    classNames={{ root: 'tao-wb-status-tag' }}
                    icon={
                      <span
                        className="tao-wb-status-dot"
                        style={{
                          background: statusMeta[activeItem.status].dot,
                        }}
                        aria-hidden="true"
                      />
                    }
                  >
                    {statusMeta[activeItem.status].label}
                  </Tag>
                </div>
                <p className="tao-wb-inspector-title">
                  {zh ? activeItem.titleZh : activeItem.titleEn}
                </p>

                <div className="tao-wb-field">
                  <span className="tao-wb-field-label">
                    {zh ? '发布阶段' : 'Stage'}
                  </span>
                  <Segmented
                    block
                    aria-label={zh ? '发布阶段' : 'Stage'}
                    value={activeItem.status}
                    onChange={(value) =>
                      updateActive({ status: value as ReleaseStatus })
                    }
                    options={[
                      { label: zh ? '审核' : 'Review', value: 'review' },
                      { label: zh ? '待发' : 'Ready', value: 'ready' },
                      { label: zh ? '上线' : 'Live', value: 'shipped' },
                    ]}
                  />
                </div>

                <div className="tao-wb-field">
                  <span className="tao-wb-field-label">
                    {zh ? '目标渠道' : 'Channel'}
                  </span>
                  <Select
                    aria-label={zh ? '目标渠道' : 'Channel'}
                    value={activeItem.channel}
                    onChange={(value) =>
                      updateActive({ channel: value as ChannelId })
                    }
                    style={{ width: '100%' }}
                    options={[
                      { label: channelLabels.web, value: 'web' },
                      { label: channelLabels.docs, value: 'docs' },
                      { label: channelLabels.console, value: 'console' },
                      { label: channelLabels.api, value: 'api' },
                    ]}
                  />
                </div>

                <div className="tao-wb-field">
                  <div className="tao-wb-field-between">
                    <span className="tao-wb-field-label">
                      {zh ? '灰度比例' : 'Rollout'}
                    </span>
                    <span className="tao-wb-mono">{`${activeItem.rollout}%`}</span>
                  </div>
                  <Slider
                    min={0}
                    max={100}
                    step={5}
                    value={activeItem.rollout}
                    onChange={(value) => updateActive({ rollout: value })}
                    tooltip={{ open: false }}
                    ariaLabelForHandle={zh ? '灰度比例' : 'Rollout percentage'}
                  />
                </div>

                <div className="tao-wb-switch-line">
                  <span>{zh ? '变更自动通知' : 'Notify watchers'}</span>
                  <Switch
                    checked={activeItem.notify}
                    onChange={(checked) => updateActive({ notify: checked })}
                    aria-label={zh ? '变更自动通知' : 'Notify watchers'}
                  />
                </div>

                <div className="tao-wb-inspector-actions">
                  <Button
                    loading={saving === 'loading'}
                    icon={
                      saving === 'done' ? <CheckIcon size={14} /> : undefined
                    }
                    style={{ width: '100%' }}
                    onClick={() => setSaving('loading')}
                  >
                    {saving === 'done'
                      ? zh
                        ? '已应用变更'
                        : 'Changes applied'
                      : zh
                        ? '应用变更'
                        : 'Apply changes'}
                  </Button>
                </div>
              </aside>
            </div>
          ) : (
            <div className="tao-wb-mobile-view">
              <div className="tao-wb-phone-frame">
                <div className="tao-wb-phone-bar" aria-hidden="true">
                  <span>390 × 580</span>
                  <span>&lt; 576px</span>
                </div>
                <iframe
                  ref={iframeRef}
                  src={iframeSrc}
                  title={
                    zh
                      ? '390px 独立视口中的真实移动组件'
                      : 'Real mobile components in an independent 390px viewport'
                  }
                />
              </div>

              <div className="tao-wb-mobile-notes">
                <h3>
                  {zh
                    ? '同一份代码，窄屏自动切底部抽屉。'
                    : 'Same JSX, bottom drawers below 576px.'}
                </h3>
                <p>
                  {zh
                    ? '左侧运行在独立的 390px iframe 视口内。点击「发布渠道」「影响范围」或「计划上线」，直接体验组件根据视口断点自动切换的移动端交互。'
                    : 'The left pane runs inside an independent 390px iframe. Tap any Select or DatePicker to test the native bottom drawer triggered automatically below the 576px breakpoint.'}
                </p>
                <dl className="tao-wb-mobile-specs">
                  <div>
                    <dt>{zh ? '单选 · 一点即成' : 'Single select'}</dt>
                    <dd>
                      {zh
                        ? '带搜索与分组，点选后即提交并收起，无需重写移动端分支。'
                        : 'Searchable bottom drawer commits and dismisses on one tap.'}
                    </dd>
                  </div>
                  <div>
                    <dt>{zh ? '多选 · 草稿确认' : 'Draft-then-Done'}</dt>
                    <dd>
                      {zh
                        ? '多选在抽屉内保留草稿，点「完成」提交，下滑或取消则回滚。'
                        : 'Multi-select stages choices until Done; dismissing cancels cleanly.'}
                    </dd>
                  </div>
                  <div>
                    <dt>{zh ? '触控 · 44px 热区' : '44px touch targets'}</dt>
                    <dd>
                      {zh
                        ? '粗指针设备自动扩展控件与清除按钮热区，桌面尺寸保持不变。'
                        : 'Coarse pointers expand control hit areas without altering desktop sizing.'}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          )}
        </div>
      </TaoProvider>
    </section>
  );
}
