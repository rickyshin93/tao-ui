/* Mobile companion screen for the home workbench 390px viewport mode.
 * Runs inside an independent 390px iframe so Select and DatePicker genuinely
 * resolve their <576px bottom-drawer code path. */
import {
  Button,
  DatePicker,
  FormField,
  Select,
  Switch,
  TaoProvider,
  zhCN,
} from '@rockshin/tao-ui';
import { useEffect, useState } from 'react';

if (typeof window !== 'undefined' && window.parent !== window) {
  const nativeFocus = HTMLElement.prototype.focus;
  HTMLElement.prototype.focus = function focus(options?: FocusOptions) {
    if (!document.hasFocus()) return;
    nativeFocus.call(this, { ...options, preventScroll: true });
  };
}

const copy = {
  zh: {
    heading: '新建发布工单',
    sub: '青禾 · 移动端抽屉实测',
    channel: '发布渠道',
    scopes: '影响范围',
    scopesHolder: '选择多个模块',
    date: '计划上线',
    notify: '审核通过后自动通知',
    save: '创建发布工单',
    saved: '已写入发布队列',
    channels: ['官网主站', '文档中心', '运营后台', '移动 H5', '开放 API'],
    tags: ['主题变量', '表单校验', '浮层定位', '无障碍', '图标库', '国际化'],
  },
  en: {
    heading: 'New release ticket',
    sub: 'Fieldnote · 390px drawer check',
    channel: 'Target channel',
    scopes: 'Affected scopes',
    scopesHolder: 'Pick multiple modules',
    date: 'Scheduled date',
    notify: 'Notify team on approval',
    save: 'Create release ticket',
    saved: 'Added to release queue',
    channels: [
      'Marketing site',
      'Docs portal',
      'Ops console',
      'Mobile web',
      'Public API',
    ],
    tags: ['Tokens', 'Form rules', 'Portals', 'A11y', 'Icons', 'Locales'],
  },
};

export default function HomePhoneDemo({ zh = false }: { zh?: boolean }) {
  const t = zh ? copy.zh : copy.en;
  const [seed, setSeed] = useState<string | undefined>();
  const [compact, setCompact] = useState(false);
  const [channel, setChannel] = useState<string | undefined>(t.channels[0]);
  const [scopes, setScopes] = useState<string[]>([t.tags[0], t.tags[2]]);
  const [notify, setNotify] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.source !== window.parent || event.data?.type !== 'home-phone')
        return;
      if (typeof event.data.seed === 'string') setSeed(event.data.seed);
      if (typeof event.data.compact === 'boolean')
        setCompact(event.data.compact);
    };
    window.addEventListener('message', receive);
    window.parent.postMessage({ type: 'home-phone-ready' }, '*');
    return () => window.removeEventListener('message', receive);
  }, []);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), 1800);
    return () => window.clearTimeout(timer);
  }, [saved]);

  return (
    <TaoProvider
      locale={zh ? zhCN : undefined}
      theme={{
        compact,
        ...(seed ? { token: { colorPrimary: seed } } : {}),
      }}
    >
      <style>{`
        .hp-shell {
          display: grid;
          gap: 18px;
          align-content: start;
          min-height: 100dvh;
          margin: -24px;
          padding: 24px 20px 28px;
          box-sizing: border-box;
        }
        .hp-header {
          display: grid;
          gap: 4px;
          padding-bottom: 12px;
          border-bottom: 1px solid var(--tao-color-border-secondary);
        }
        .hp-sub {
          font-size: 12px;
          color: var(--tao-color-text-secondary);
        }
        .hp-title {
          font-size: 20px;
          font-weight: 600;
          letter-spacing: -0.02em;
          line-height: 1.25;
        }
        .hp-switch-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          min-height: 44px;
          font-size: 14px;
        }
      `}</style>
      <div className="hp-shell">
        <header className="hp-header">
          <span className="hp-sub">{t.sub}</span>
          <strong className="hp-title">{t.heading}</strong>
        </header>
        <FormField label={t.channel}>
          <Select
            value={channel}
            onChange={(value) => setChannel(value as string)}
            showSearch
            style={{ width: '100%' }}
            options={t.channels.map((value) => ({ label: value, value }))}
          />
        </FormField>
        <FormField label={t.scopes}>
          <Select
            mode="multiple"
            value={scopes}
            placeholder={t.scopesHolder}
            onChange={(value) => setScopes(value as string[])}
            style={{ width: '100%' }}
            options={t.tags.map((value) => ({ label: value, value }))}
          />
        </FormField>
        <FormField label={t.date}>
          <DatePicker allowClear style={{ width: '100%' }} />
        </FormField>
        <div className="hp-switch-row">
          <span>{t.notify}</span>
          <Switch checked={notify} onChange={setNotify} aria-label={t.notify} />
        </div>
        <Button
          size="large"
          style={{ width: '100%', marginTop: 4 }}
          onClick={() => setSaved(true)}
        >
          {saved ? t.saved : t.save}
        </Button>
      </div>
    </TaoProvider>
  );
}
