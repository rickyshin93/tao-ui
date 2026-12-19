import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useId,
  useState,
} from 'react';
import { useTaoConfig, useTaoDirection } from '../../provider/tao-context';
import { cx } from '../../utils/semantic';

export interface Tab {
  key: string;
  label: ReactNode;
  children?: ReactNode;
  disabled?: boolean;
  closable?: boolean;
  closeIcon?: ReactNode;
  forceRender?: boolean;
  destroyOnHidden?: boolean;
  destroyInactiveTabPane?: boolean;
  icon?: ReactNode;
}

export type TabBarExtraContent =
  | ReactNode
  | { left?: ReactNode; right?: ReactNode };

export type GetIndicatorSize = number | ((origin: number) => number);

export interface MoreProps {
  icon?: ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  popupRender?: (menu: ReactNode, info: unknown) => ReactNode;
}

type TabPart =
  | 'root'
  | 'item'
  | 'remove'
  | 'indicator'
  | 'body'
  | 'content'
  | 'header';

type TabClassNames = Partial<Record<TabPart, string>> & {
  popup?: { root?: string };
};
type TabStyles = Partial<Record<TabPart, CSSProperties>> & {
  popup?: { root?: CSSProperties };
};

export interface CardTabsProps {
  prefixCls?: string;
  className?: string;
  style?: CSSProperties;
  id?: string;
  activeKey?: string;
  defaultActiveKey?: string;
  onChange?: (activeKey: string) => void;
  onTabClick?: (activeKey: string, event: KeyboardEvent | MouseEvent) => void;
  tabBarExtraContent?: TabBarExtraContent;
  tabPosition?: 'top' | 'bottom' | 'left' | 'right';
  tabPlacement?: 'top' | 'bottom' | 'start' | 'end';
  tabBarGutter?: number;
  tabBarStyle?: CSSProperties;
  type?: 'line' | 'card' | 'editable-card';
  size?: 'small' | 'medium' | 'middle' | 'large';
  hideAdd?: boolean;
  centered?: boolean;
  rootClassName?: string;
  direction?: 'ltr' | 'rtl';
  animated?:
    | boolean
    | { inkBar?: boolean; tabPane?: boolean; tabPaneMotion?: object };
  indicator?: { size?: GetIndicatorSize; align?: 'start' | 'center' | 'end' };
  indicatorSize?: GetIndicatorSize;
  popupClassName?: string;
  locale?: {
    addAriaLabel?: string;
    removeAriaLabel?: string;
    dropdownAriaLabel?: string;
  };
  classNames?:
    | TabClassNames
    | ((info: { props: CardTabsProps }) => TabClassNames);
  styles?: TabStyles | ((info: { props: CardTabsProps }) => TabStyles);
  onEdit?: (
    event: MouseEvent | KeyboardEvent | string,
    action: 'add' | 'remove',
  ) => void;
  children?: ReactNode;
  items?: (Tab & { destroyInactiveTabPane?: boolean })[];
  destroyInactiveTabPane?: boolean;
  destroyOnHidden?: boolean;
  addIcon?: ReactNode;
  moreIcon?: ReactNode;
  removeIcon?: ReactNode;
  more?: MoreProps & {
    visible?: boolean;
    onVisibleChange?: (open: boolean) => void;
  };
}

function TabIcon({ type }: { type: 'add' | 'remove' | 'more' }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {type === 'add' ? (
        <path d="M12 5v14M5 12h14" />
      ) : type === 'remove' ? (
        <path d="m6 6 12 12M18 6 6 18" />
      ) : (
        <>
          <circle cx="5" cy="12" r="1" />
          <circle cx="12" cy="12" r="1" />
          <circle cx="19" cy="12" r="1" />
        </>
      )}
    </svg>
  );
}

function isExtraSplit(
  value: TabBarExtraContent,
): value is { left?: ReactNode; right?: ReactNode } {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !('$$typeof' in value) &&
    ('left' in value || 'right' in value)
  );
}

export function CardTabs(props: CardTabsProps) {
  const {
    type = 'line',
    size = 'medium',
    hideAdd,
    centered,
    rootClassName,
    classNames,
    styles,
    tabPosition,
    tabPlacement,
    tabBarExtraContent,
    tabBarStyle,
    onEdit,
    items = [],
    activeKey: controlledActiveKey,
    defaultActiveKey,
    onChange,
    onTabClick,
    destroyInactiveTabPane,
    destroyOnHidden,
    addIcon,
    removeIcon,
    prefixCls,
    className,
    style,
    direction: directionProp,
    locale,
    id,
  } = props;

  const autoId = useId();
  const baseId = id ?? autoId;
  const { messages } = useTaoConfig().locale;
  const [direction, directionRef] = useTaoDirection(directionProp);
  const [innerActiveKey, setInnerActiveKey] = useState<string>(
    () => defaultActiveKey ?? items.find((i) => !i.disabled)?.key ?? '',
  );
  const activeKey =
    controlledActiveKey !== undefined ? controlledActiveKey : innerActiveKey;

  const classes =
    typeof classNames === 'function'
      ? classNames({ props: { ...props, size, type } })
      : classNames;
  const slots =
    typeof styles === 'function'
      ? styles({ props: { ...props, size, type } })
      : styles;

  const position =
    tabPlacement === 'start'
      ? direction === 'rtl'
        ? 'right'
        : 'left'
      : tabPlacement === 'end'
        ? direction === 'rtl'
          ? 'left'
          : 'right'
        : (tabPlacement ?? tabPosition ?? 'top');

  const selectTab = (key: string, event: MouseEvent | KeyboardEvent) => {
    onTabClick?.(key, event);
    if (key !== activeKey) {
      if (controlledActiveKey === undefined) setInnerActiveKey(key);
      onChange?.(key);
    }
  };

  const handleTabKeyDown = (
    event: KeyboardEvent<HTMLDivElement>,
    index: number,
  ) => {
    const vertical = position === 'left' || position === 'right';
    const nextKey = vertical
      ? 'ArrowDown'
      : direction === 'rtl'
        ? 'ArrowLeft'
        : 'ArrowRight';
    const prevKey = vertical
      ? 'ArrowUp'
      : direction === 'rtl'
        ? 'ArrowRight'
        : 'ArrowLeft';
    const enabled = items.filter((item) => !item.disabled);
    if (enabled.length === 0) return;
    if (event.key === nextKey || event.key === prevKey) {
      event.preventDefault();
      const curIdx = enabled.findIndex((i) => i.key === items[index]?.key);
      const step = event.key === nextKey ? 1 : -1;
      const target = enabled[(curIdx + step + enabled.length) % enabled.length];
      if (target) selectTab(target.key, event);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectTab(enabled[0]!.key, event);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectTab(enabled[enabled.length - 1]!.key, event);
    }
  };

  const extraLeft = isExtraSplit(tabBarExtraContent)
    ? tabBarExtraContent.left
    : undefined;
  const extraRight = isExtraSplit(tabBarExtraContent)
    ? tabBarExtraContent.right
    : tabBarExtraContent;
  const hasPaneContent = items.some((item) => item.children !== undefined);
  const destroyInactive = destroyOnHidden ?? destroyInactiveTabPane;

  return (
    <div ref={directionRef} dir={direction} style={{ display: 'contents' }}>
      <div
        data-tao-card-tabs=""
        data-tao-tab-type={type}
        data-tao-size={size === 'middle' ? 'medium' : size}
        data-tao-centered={centered || undefined}
        className={cx(
          'tao-card-tabs',
          `tao-card-tabs-${position}`,
          direction === 'rtl' && 'tao-card-tabs-rtl',
          prefixCls,
          classes?.root,
          className,
          rootClassName,
        )}
        style={{ ...slots?.root, ...style }}
      >
        <div
          role="tablist"
          aria-orientation={
            position === 'left' || position === 'right'
              ? 'vertical'
              : 'horizontal'
          }
          className={cx('tao-card-tabs-nav', classes?.header)}
          style={{ ...slots?.header, ...tabBarStyle }}
        >
          {extraLeft != null && extraLeft !== false && (
            <div className="tao-card-tabs-extra-content">{extraLeft}</div>
          )}
          <div className="tao-card-tabs-nav-wrap">
            <div className="tao-card-tabs-nav-list">
              {items.map((item, index) => {
                const isActive = item.key === activeKey;
                const closable =
                  type === 'editable-card' && item.closable !== false;
                return (
                  <div
                    key={item.key}
                    className={cx(
                      'tao-card-tabs-tab',
                      isActive && 'tao-card-tabs-tab-active',
                      item.disabled && 'tao-card-tabs-tab-disabled',
                      classes?.item,
                    )}
                    style={slots?.item}
                  >
                    <div
                      role="tab"
                      id={`${baseId}-tab-${item.key}`}
                      aria-selected={isActive}
                      aria-disabled={item.disabled || undefined}
                      aria-controls={
                        hasPaneContent
                          ? `${baseId}-panel-${item.key}`
                          : undefined
                      }
                      tabIndex={item.disabled ? -1 : isActive ? 0 : -1}
                      className="tao-card-tabs-tab-btn"
                      onClick={(event) => {
                        if (!item.disabled) selectTab(item.key, event);
                      }}
                      onKeyDown={(event) => {
                        if (item.disabled) return;
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          selectTab(item.key, event);
                          return;
                        }
                        handleTabKeyDown(event, index);
                      }}
                    >
                      {item.icon}
                      {item.label}
                    </div>
                    {closable && (
                      <button
                        type="button"
                        aria-label={
                          locale?.removeAriaLabel ?? messages.removeTab
                        }
                        disabled={item.disabled}
                        className={cx(
                          'tao-card-tabs-tab-remove',
                          classes?.remove,
                        )}
                        style={slots?.remove}
                        onClick={(event) => {
                          event.stopPropagation();
                          onEdit?.(item.key, 'remove');
                        }}
                      >
                        {item.closeIcon ?? removeIcon ?? (
                          <TabIcon type="remove" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
              {type === 'editable-card' && !hideAdd && (
                <button
                  type="button"
                  aria-label={locale?.addAriaLabel ?? messages.addTab}
                  className="tao-card-tabs-nav-add"
                  onClick={(event) => onEdit?.(event, 'add')}
                >
                  {addIcon ?? <TabIcon type="add" />}
                </button>
              )}
            </div>
          </div>
          {extraRight != null && extraRight !== false && (
            <div className="tao-card-tabs-extra-content">{extraRight}</div>
          )}
        </div>
        {hasPaneContent && (
          <div
            className={cx('tao-card-tabs-content-holder', classes?.body)}
            style={slots?.body}
          >
            <div
              className={cx('tao-card-tabs-content', classes?.content)}
              style={slots?.content}
            >
              {items.map((item) => {
                const isActive = item.key === activeKey;
                const itemDestroy =
                  item.destroyOnHidden ??
                  item.destroyInactiveTabPane ??
                  destroyInactive;
                if (!isActive && itemDestroy && !item.forceRender) return null;
                return (
                  <div
                    key={item.key}
                    role="tabpanel"
                    id={`${baseId}-panel-${item.key}`}
                    aria-labelledby={`${baseId}-tab-${item.key}`}
                    hidden={!isActive}
                    className={cx(
                      'tao-card-tabs-tabpane',
                      isActive && 'tao-card-tabs-tabpane-active',
                    )}
                  >
                    {item.children}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
