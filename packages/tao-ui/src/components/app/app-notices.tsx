/* biome-ignore-all lint/a11y/noStaticElementInteractions: notification cards accept optional onClick while preserving status/alert ARIA roles */
/* biome-ignore-all lint/a11y/useKeyWithClickEvents: notification cards are not focusable buttons unless caller renders actions */
import {
  type CSSProperties,
  type Key,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useTaoConfig, useTaoInternalConfig } from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-portal-scope';
import { useIsomorphicLayoutEffect as useLayoutEffect } from '../../utils/rc-compat';
import { useCommittedRef } from '../../utils/refs';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { Spinner } from '../spinner/spinner';
import { StatusIcon } from '../status-icon/status-icon';
import type {
  AppMessageArgs,
  AppMessageConfig,
  AppMessageInstance,
  AppMessageType,
  AppNoticeType,
  AppNotificationArgs,
  AppNotificationConfig,
  AppNotificationInstance,
  AppNotificationPlacement,
  AppNotificationSemanticPart,
} from './app-types';

export function resolveAppSemantic<T, P>(
  value: T | ((info: { props: P }) => T) | undefined,
  props: P,
): T | undefined {
  return typeof value === 'function'
    ? (value as (info: { props: P }) => T)({ props })
    : value;
}

const slots: AppNotificationSemanticPart[] = [
  'list',
  'listContent',
  'root',
  'wrapper',
  'icon',
  'title',
  'description',
  'actions',
  'section',
  'close',
  'progress',
];

function noticeClasses(
  ...sources: (SemanticClassNames<AppNotificationSemanticPart> | undefined)[]
) {
  return Object.fromEntries(
    slots.map((part) => [
      part,
      cx(`tao-app-notice-${part}`, ...sources.map((source) => source?.[part])),
    ]),
  ) as Record<AppNotificationSemanticPart, string>;
}

function noticeStyles(
  ...sources: (SemanticStyles<AppNotificationSemanticPart> | undefined)[]
) {
  return Object.fromEntries(
    slots.map((part) => [
      part,
      Object.assign({}, ...sources.map((source) => source?.[part])),
    ]),
  ) as Record<AppNotificationSemanticPart, CSSProperties>;
}

function iconFor(type?: AppNoticeType, icon?: ReactNode) {
  if (icon !== undefined) return icon;
  if (!type) return undefined;
  return (
    <span data-tao-notice-status={type}>
      {type === 'loading' ? (
        <Spinner size="small" />
      ) : (
        <StatusIcon type={type} />
      )}
    </span>
  );
}

interface NoticeClosable {
  closeIcon?: ReactNode;
  disabled?: boolean;
  'aria-label'?: string;
}

interface NoticeEntry {
  key: Key;
  placement: AppNotificationPlacement;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
  duration: number | false | null;
  pauseOnHover: boolean;
  showProgress?: boolean;
  role: 'alert' | 'status';
  closable: boolean | NoticeClosable;
  className?: string;
  style?: CSSProperties;
  classNames: Record<AppNotificationSemanticPart, string>;
  styles: Record<AppNotificationSemanticPart, CSSProperties>;
  props?: Record<string, unknown>;
  onClose?: () => void;
  onClick?: (event: MouseEvent<HTMLDivElement>) => void;
  version: number;
}

function NoticeCard({
  entry,
  index,
  onDismiss,
  closeLabel,
  prefixCls,
}: {
  entry: NoticeEntry;
  index: number;
  onDismiss: (key: Key) => void;
  closeLabel: string;
  prefixCls: string;
}) {
  const [hovered, setHovered] = useState(false);
  const [percent, setPercent] = useState(0);
  const remainingRef = useRef<number>(
    typeof entry.duration === 'number' && entry.duration > 0
      ? entry.duration * 1000
      : 0,
  );
  const onDismissRef = useCommittedRef(onDismiss);

  useEffect(() => {
    if (entry.version < 0) return;
    remainingRef.current =
      typeof entry.duration === 'number' && entry.duration > 0
        ? entry.duration * 1000
        : 0;
    setPercent(0);
  }, [entry.duration, entry.version]);

  useEffect(() => {
    if (
      entry.version < 0 ||
      typeof entry.duration !== 'number' ||
      entry.duration <= 0 ||
      (entry.pauseOnHover && hovered)
    ) {
      return;
    }
    const start = Date.now();
    const wait = Math.max(0, remainingRef.current);
    const timer = setTimeout(() => {
      onDismissRef.current(entry.key);
    }, wait);
    const totalMs = entry.duration * 1000;
    const interval = entry.showProgress
      ? setInterval(() => {
          const elapsed = totalMs - Math.max(0, wait - (Date.now() - start));
          setPercent(Math.min(100, Math.round((elapsed / totalMs) * 100)));
        }, 100)
      : undefined;
    return () => {
      clearTimeout(timer);
      if (interval) clearInterval(interval);
      remainingRef.current = Math.max(0, wait - (Date.now() - start));
    };
  }, [
    entry.duration,
    entry.key,
    entry.pauseOnHover,
    entry.showProgress,
    entry.version,
    hovered,
    onDismissRef,
  ]);

  const closableObj =
    typeof entry.closable === 'object' ? entry.closable : undefined;
  const showClose = entry.closable !== false;

  return (
    <div
      {...entry.props}
      role={entry.role}
      className={cx(
        `${prefixCls}-notice`,
        entry.classNames.root,
        entry.className,
        typeof entry.props?.className === 'string'
          ? entry.props.className
          : undefined,
      )}
      style={
        {
          '--notification-index': index,
          '--notification-y': `${index * 64}px`,
          ...entry.styles.root,
          ...entry.style,
          ...(typeof entry.props?.style === 'object' && entry.props.style
            ? (entry.props.style as CSSProperties)
            : {}),
        } as CSSProperties
      }
      onClick={entry.onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className={entry.classNames.wrapper} style={entry.styles.wrapper}>
        {entry.icon != null && (
          <div className={entry.classNames.icon} style={entry.styles.icon}>
            {entry.icon}
          </div>
        )}
        <div className={entry.classNames.section} style={entry.styles.section}>
          {entry.title != null && (
            <div className={entry.classNames.title} style={entry.styles.title}>
              {entry.title}
            </div>
          )}
          {entry.description != null && (
            <div
              className={entry.classNames.description}
              style={entry.styles.description}
            >
              {entry.description}
            </div>
          )}
          {entry.actions != null && (
            <div
              className={entry.classNames.actions}
              style={entry.styles.actions}
            >
              {entry.actions}
            </div>
          )}
        </div>
      </div>
      {showClose && (
        <button
          type="button"
          disabled={closableObj?.disabled}
          aria-label={closableObj?.['aria-label'] ?? closeLabel}
          className={entry.classNames.close}
          style={entry.styles.close}
          onClick={(event) => {
            event.stopPropagation();
            if (!closableObj?.disabled) onDismiss(entry.key);
          }}
        >
          {closableObj?.closeIcon ?? '×'}
        </button>
      )}
      {entry.showProgress &&
        typeof entry.duration === 'number' &&
        entry.duration > 0 && (
          <progress
            className={entry.classNames.progress}
            style={entry.styles.progress}
            max={100}
            value={percent}
          />
        )}
    </div>
  );
}

interface NoticeOpenInput {
  key: Key;
  placement: AppNotificationPlacement;
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
  duration: number | false | null;
  pauseOnHover: boolean;
  showProgress?: boolean;
  role: 'alert' | 'status';
  closable: boolean | NoticeClosable;
  className?: string;
  style?: CSSProperties;
  classNames: Record<AppNotificationSemanticPart, string>;
  styles: Record<AppNotificationSemanticPart, CSSProperties>;
  props?: Record<string, unknown>;
  onClose?: () => void;
  onClick?: (event: MouseEvent<HTMLDivElement>) => void;
}

function closeAll<T>(entries: T[], close: (entry: T) => void) {
  const failures: unknown[] = [];
  for (const entry of entries) {
    try {
      close(entry);
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length === 1) throw failures[0];
  if (failures.length > 1)
    throw new AggregateError(failures, 'Message cleanup failed');
}

function useNoticeHolder(
  kind: 'message' | 'notification',
  config: AppMessageConfig | AppNotificationConfig,
) {
  const { tokenStyle, locale } = useTaoInternalConfig();
  const notificationConfig = config as AppNotificationConfig;
  const prefixCls = config.prefixCls ?? `tao-app-${kind}`;
  const [entries, setEntries] = useState<NoticeEntry[]>([]);
  const entriesRef = useRef<NoticeEntry[]>([]);
  entriesRef.current = entries;
  const latestConfig = useCommittedRef(config);
  const versionRef = useRef(0);

  const api = useMemo(() => {
    const close = (key: Key) => {
      const target = entriesRef.current.find((item) => item.key === key);
      if (!target) return;
      const next = entriesRef.current.filter((item) => item.key !== key);
      entriesRef.current = next;
      setEntries(next);
      target.onClose?.();
    };

    const destroy = () => {
      const existing = [...entriesRef.current];
      entriesRef.current = [];
      setEntries([]);
      closeAll(existing, (item) => item.onClose?.());
    };

    const open = (input: NoticeOpenInput) => {
      const nextVersion = ++versionRef.current;
      const entry: NoticeEntry = { ...input, version: nextVersion };
      const idx = entriesRef.current.findIndex(
        (item) => item.key === input.key,
      );
      let next: NoticeEntry[];
      if (idx >= 0) {
        next = [...entriesRef.current];
        next[idx] = entry;
      } else {
        next = [...entriesRef.current, entry];
      }
      const maxCount = latestConfig.current.maxCount ?? 0;
      const evicted: NoticeEntry[] = [];
      while (maxCount > 0 && next.length > maxCount) {
        const removed = next.shift();
        if (removed) evicted.push(removed);
      }
      entriesRef.current = next;
      setEntries(next);
      if (evicted.length) closeAll(evicted, (item) => item.onClose?.());
    };

    return { open, close, destroy };
  }, [latestConfig]);

  const grouped = useMemo(() => {
    const map = new Map<AppNotificationPlacement, NoticeEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.placement);
      if (list) list.push(entry);
      else map.set(entry.placement, [entry]);
    }
    return map;
  }, [entries]);

  const container =
    typeof document !== 'undefined'
      ? (config.getContainer?.() ?? document.body)
      : null;

  const listClasses = noticeClasses(
    resolveAppSemantic(
      notificationConfig.classNames,
      config as AppNotificationArgs,
    ),
  );
  const listStyles = resolveAppSemantic(
    notificationConfig.styles,
    config as AppNotificationArgs,
  );

  const holder =
    container && grouped.size > 0
      ? createPortal(
          [...grouped.entries()].map(([placement, items]) => (
            <TaoPortalScope key={placement}>
              <div
                data-tao-app-notices={kind}
                data-tao-placement={placement}
                dir={
                  config.rtl === undefined
                    ? undefined
                    : config.rtl
                      ? 'rtl'
                      : 'ltr'
                }
                style={{
                  ...tokenStyle,
                  top: placement.startsWith('top')
                    ? (config.top ?? 24)
                    : undefined,
                  bottom: placement.startsWith('bottom')
                    ? (notificationConfig.bottom ?? 24)
                    : undefined,
                }}
              >
                <div
                  className={cx(`${prefixCls}-list`, listClasses.list)}
                  style={listStyles?.list}
                >
                  <div
                    className={cx(
                      `${prefixCls}-list-content`,
                      listClasses.listContent,
                    )}
                    style={listStyles?.listContent}
                  >
                    {items.map((entry, idx) => (
                      <NoticeCard
                        key={entry.key}
                        entry={entry}
                        index={idx}
                        prefixCls={prefixCls}
                        closeLabel={locale.close}
                        onDismiss={api.close}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </TaoPortalScope>
          )),
          container,
        )
      : null;

  return [api, holder] as const;
}

type Life = { onClose?: () => void; resolve: (() => void)[] };

function messageResult(promise: Promise<boolean>, close: () => void) {
  return Object.assign(close, {
    // biome-ignore lint/suspicious/noThenProperty: Ant Design message instances are intentionally callable thenables.
    then: promise.then.bind(promise),
  });
}

function explicitNoticeKey(key: Key) {
  return `tao-app-explicit:${typeof key}:${key}`;
}

export function useAppMessages(config: AppMessageConfig = {}) {
  const [notices, holder] = useNoticeHolder('message', config);
  const active = useRef(new Map<Key, Life>());
  const sequence = useRef(0);
  const disposed = useRef(false);
  const latest = useCommittedRef(config);
  useLayoutEffect(() => {
    disposed.current = false;
    return () => {
      disposed.current = true;
      for (const life of active.current.values())
        for (const resolve of life.resolve) resolve();
      active.current.clear();
    };
  }, []);
  const api = useMemo<AppMessageInstance>(() => {
    const finish = (key: Key, life: Life) => {
      if (active.current.get(key) !== life) return;
      active.current.delete(key);
      try {
        life.onClose?.();
      } finally {
        for (const resolve of life.resolve) resolve();
      }
    };
    const close = (key: Key, life = active.current.get(key)) => {
      if (!life || active.current.get(key) !== life) return;
      notices.close(key);
      finish(key, life);
    };
    const open = (args: AppMessageArgs): AppMessageType => {
      if (disposed.current)
        return messageResult(Promise.resolve(true), () => {});
      const defaults = latest.current;
      const key =
        args.key == null
          ? `tao-app-message-${sequence.current++}`
          : explicitNoticeKey(args.key);
      const merged = { ...defaults, ...args };
      const classNames = noticeClasses(
        resolveAppSemantic(defaults.classNames, merged),
        resolveAppSemantic(args.classNames, merged),
      );
      const styles = noticeStyles(
        resolveAppSemantic(defaults.styles, merged),
        resolveAppSemantic(args.styles, merged),
      );
      const life: Life = active.current.get(key) ?? { resolve: [] };
      life.onClose = args.onClose;
      const promise = new Promise<boolean>((resolve) =>
        life.resolve.push(() => resolve(true)),
      );
      active.current.set(key, life);
      notices.open({
        key,
        title: args.content,
        duration: args.duration ?? defaults.duration ?? 3,
        pauseOnHover: args.pauseOnHover ?? defaults.pauseOnHover ?? true,
        role: 'status',
        closable: false,
        placement: 'top',
        icon: iconFor(args.type, args.icon),
        className: args.className,
        style: args.style,
        classNames,
        styles,
        onClick: args.onClick,
        onClose: () => finish(key, life),
      });
      const maxCount = defaults.maxCount ?? 0;
      while (maxCount > 0 && active.current.size > maxCount) {
        close(active.current.keys().next().value!);
      }
      return messageResult(promise, () => close(key, life));
    };
    const typed =
      (type: AppNoticeType): AppMessageInstance['info'] =>
      (content, duration, onClose) => {
        const args =
          content && typeof content === 'object' && 'content' in content
            ? content
            : { content };
        return open({
          ...args,
          type,
          ...(typeof duration === 'number' ? { duration } : {}),
          ...(typeof duration === 'function'
            ? { onClose: duration }
            : onClose
              ? { onClose }
              : {}),
        });
      };
    return {
      open,
      info: typed('info'),
      success: typed('success'),
      warning: typed('warning'),
      error: typed('error'),
      loading: typed('loading'),
      destroy: (key) => {
        if (key !== undefined) {
          close(explicitNoticeKey(key));
          return;
        }
        closeAll([...active.current], ([k, life]) => close(k, life));
      },
    };
  }, [latest, notices]);
  return [api, holder] as const;
}

export function useAppNotifications(config: AppNotificationConfig = {}) {
  const { locale } = useTaoConfig();
  const closeLabel = useCommittedRef(locale.close);
  const [notices, holder] = useNoticeHolder('notification', config);
  const latest = useCommittedRef(config);
  const sequence = useRef(0);
  const api = useMemo<AppNotificationInstance>(() => {
    const open = (args: AppNotificationArgs) => {
      const defaults = latest.current;
      const merged = { ...defaults, ...args };
      const closeIcon =
        args.closeIcon === undefined
          ? defaults.closeIcon === undefined
            ? '×'
            : defaults.closeIcon
          : args.closeIcon;
      const closable: boolean | NoticeClosable =
        args.closable === false ||
        args.closable === null ||
        closeIcon === false ||
        closeIcon === null
          ? false
          : {
              closeIcon,
              'aria-label': closeLabel.current,
              ...(typeof args.closable === 'object' ? args.closable : {}),
            };
      const classNames = noticeClasses(
        resolveAppSemantic(defaults.classNames, merged),
        resolveAppSemantic(args.classNames, merged),
      );
      const styles = noticeStyles(
        resolveAppSemantic(defaults.styles, merged),
        resolveAppSemantic(args.styles, merged),
      );
      const key =
        args.key == null
          ? `tao-app-notification-${sequence.current++}`
          : explicitNoticeKey(args.key);
      notices.open({
        key,
        title: args.title ?? args.message,
        description: args.description,
        actions: args.actions ?? args.btn,
        placement: args.placement ?? defaults.placement ?? 'topRight',
        duration: args.duration ?? defaults.duration ?? 4.5,
        pauseOnHover: args.pauseOnHover ?? defaults.pauseOnHover ?? true,
        showProgress: args.showProgress ?? defaults.showProgress,
        role: args.role ?? 'alert',
        icon: iconFor(args.type, args.icon),
        className: args.className,
        style: args.style,
        classNames,
        styles,
        closable,
        props: args.props,
        onClick: args.onClick,
        onClose: args.onClose,
      });
    };
    return {
      open,
      success: (args) => open({ ...args, type: 'success' }),
      info: (args) => open({ ...args, type: 'info' }),
      error: (args) => open({ ...args, type: 'error' }),
      warning: (args) => open({ ...args, type: 'warning' }),
      destroy: (key) =>
        key === undefined
          ? notices.destroy()
          : notices.close(explicitNoticeKey(key)),
    };
  }, [closeLabel, latest, notices]);
  return [api, holder] as const;
}
