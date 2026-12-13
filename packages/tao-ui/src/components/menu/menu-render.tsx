import {
  type ComponentType,
  type ReactNode,
  useCallback,
  useId,
  useMemo,
  useState,
} from 'react';
import type { TaoSize } from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-portal-scope';
import type { TaoDirection } from '../../provider/tao-provider';
import { isReactRenderable } from '../../utils/rc-compat';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import './menu.css';

// ---- Public menu types (single source for Dropdown + ContextMenu) ----

export type MenuSemanticPart =
  | 'root'
  | 'content'
  | 'item'
  | 'itemIcon'
  | 'itemLabel'
  | 'itemExtra'
  | 'divider'
  | 'groupLabel'
  | 'subTrigger'
  | 'subContent';

export interface MenuItemType {
  key: string;
  label: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
  /** Right-aligned extra content, e.g. a keyboard shortcut. */
  extra?: ReactNode;
  onClick?: (info: { key: string }) => void;
  /** Nested submenu. */
  children?: MenuItemType[];
}

export interface MenuDividerType {
  type: 'divider';
}

export interface MenuGroupType {
  type: 'group';
  key?: string;
  label?: ReactNode;
  children: MenuItemType[];
}

export type MenuItem = MenuItemType | MenuDividerType | MenuGroupType;

/** Internal marker for composed menu items whose label is the action element. */
export const menuItemAsChild = Symbol('menuItemAsChild');

export interface MenuProps {
  items: MenuItem[];
  onClick?: (info: { key: string }) => void;
  /** Render items as checkbox/radio entries. */
  selectable?: boolean;
  /** Multi-select (checkbox) when selectable. Otherwise single (radio). */
  multiple?: boolean;
  selectedKeys?: string[];
  defaultSelectedKeys?: string[];
  onSelect?: (info: { key: string; selectedKeys: string[] }) => void;
}

/**
 * Radix `react-dropdown-menu` and `react-context-menu` expose parallel
 * sub-components with identical names. We render an antd-style `items` array
 * against whichever set is passed in, so Dropdown and ContextMenu share one
 * renderer.
 */
// biome-ignore lint/suspicious/noExplicitAny: radix primitive props vary per namespace
type AnyComp = ComponentType<any>;

export interface MenuPrimitives {
  Item: AnyComp;
  CheckboxItem: AnyComp;
  RadioGroup: AnyComp;
  RadioItem: AnyComp;
  Label: AnyComp;
  Separator: AnyComp;
  Group: AnyComp;
  Sub: AnyComp;
  SubTrigger: AnyComp;
  SubContent: AnyComp;
  Portal: AnyComp;
  ItemIndicator: AnyComp;
}

export interface RenderCtx {
  P: MenuPrimitives;
  size?: TaoSize;
  direction?: TaoDirection;
  classNames?: SemanticClassNames<MenuSemanticPart>;
  styles?: SemanticStyles<MenuSemanticPart>;
  /** Fire item.onClick + menu.onClick for a plain action item. */
  onAction: (item: MenuItemType) => void;
  /** Multi-select: current keys + toggler. */
  selectedKeys: string[];
  selectedKeySet?: ReadonlySet<string>;
  multiple: boolean;
  selectable: boolean;
  onToggle: (key: string) => void;
  onRadioChange: (key: string) => void;
}

// ---- Icons ----

function ChevronRightIcon() {
  return (
    <svg
      data-tao-menu-sub-icon=""
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function DotIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="12" cy="12" r="4" />
    </svg>
  );
}

// ---- Item body (icon + label + extra) ----

function ItemBody({
  icon,
  label,
  extra,
  ctx,
}: {
  icon?: ReactNode;
  label: ReactNode;
  extra?: ReactNode;
  ctx: RenderCtx;
}) {
  return (
    <>
      {isReactRenderable(icon) && icon !== true && (
        <span
          data-tao-menu-item-icon=""
          className={cx(ctx.classNames?.itemIcon)}
          style={ctx.styles?.itemIcon}
        >
          {icon}
        </span>
      )}
      <span
        data-tao-menu-item-label=""
        className={cx(ctx.classNames?.itemLabel)}
        style={ctx.styles?.itemLabel}
      >
        {label}
      </span>
      {isReactRenderable(extra) && extra !== true && (
        <span
          data-tao-menu-item-extra=""
          className={cx(ctx.classNames?.itemExtra)}
          style={ctx.styles?.itemExtra}
        >
          {extra}
        </span>
      )}
    </>
  );
}

// ---- Recursive renderer ----

function MenuGroup({ item, ctx }: { item: MenuGroupType; ctx: RenderCtx }) {
  const { P } = ctx;
  const labelId = useId();
  return (
    <P.Group
      data-tao-menu-group=""
      aria-labelledby={item.label != null ? labelId : undefined}
    >
      {item.label != null && (
        <P.Label
          id={labelId}
          data-tao-menu-group-label=""
          className={cx(ctx.classNames?.groupLabel)}
          style={ctx.styles?.groupLabel}
        >
          {item.label}
        </P.Label>
      )}
      {renderMenuItems(item.children, ctx)}
    </P.Group>
  );
}

export function renderMenuItems(items: MenuItem[], ctx: RenderCtx): ReactNode {
  const { P } = ctx;

  return items.map((item, index) => {
    // Divider
    if ('type' in item && item.type === 'divider') {
      return (
        <P.Separator
          // biome-ignore lint/suspicious/noArrayIndexKey: dividers have no stable id
          key={`divider-${index}`}
          data-tao-menu-divider=""
          className={cx(ctx.classNames?.divider)}
          style={ctx.styles?.divider}
        />
      );
    }

    // Group
    if ('type' in item && item.type === 'group') {
      return (
        <MenuGroup key={item.key ?? `group-${index}`} item={item} ctx={ctx} />
      );
    }

    const textValue =
      typeof item.label === 'string' || typeof item.label === 'number'
        ? String(item.label).trim()
        : undefined;

    // Submenu
    if (item.children && item.children.length > 0) {
      return (
        <P.Sub key={item.key}>
          <P.SubTrigger
            disabled={item.disabled}
            textValue={textValue}
            data-tao-menu-item=""
            data-tao-menu-sub-trigger=""
            data-tao-danger={item.danger || undefined}
            className={cx(ctx.classNames?.item, ctx.classNames?.subTrigger)}
            style={{ ...ctx.styles?.item, ...ctx.styles?.subTrigger }}
          >
            <ItemBody
              icon={item.icon}
              label={item.label}
              extra={item.extra}
              ctx={ctx}
            />
            <ChevronRightIcon />
          </P.SubTrigger>
          <P.Portal>
            <TaoPortalScope asChild direction={ctx.direction}>
              <P.SubContent
                data-tao-menu-content=""
                data-tao-menu-sub-content=""
                data-tao-size={ctx.size}
                className={cx(ctx.classNames?.subContent)}
                style={ctx.styles?.subContent}
                sideOffset={2}
                alignOffset={-4}
              >
                {ctx.selectable && !ctx.multiple ? (
                  <P.RadioGroup
                    value={ctx.selectedKeys[0]}
                    onValueChange={ctx.onRadioChange}
                  >
                    {renderMenuItems(item.children, ctx)}
                  </P.RadioGroup>
                ) : (
                  renderMenuItems(item.children, ctx)
                )}
              </P.SubContent>
            </TaoPortalScope>
          </P.Portal>
        </P.Sub>
      );
    }

    // Selectable leaf: checkbox (multiple) or radio (single)
    if (ctx.selectable) {
      if (ctx.multiple) {
        return (
          <P.CheckboxItem
            key={item.key}
            disabled={item.disabled}
            textValue={textValue}
            checked={
              ctx.selectedKeySet
                ? ctx.selectedKeySet.has(item.key)
                : ctx.selectedKeys.includes(item.key)
            }
            // Keep the menu open so several items can be checked in one visit.
            onSelect={(event: Event) => event.preventDefault()}
            onCheckedChange={() => {
              ctx.onToggle(item.key);
              ctx.onAction(item);
            }}
            data-tao-menu-item=""
            data-tao-menu-selectable=""
            data-tao-danger={item.danger || undefined}
            className={cx(ctx.classNames?.item)}
            style={ctx.styles?.item}
          >
            <span data-tao-menu-item-indicator="">
              <P.ItemIndicator>
                <CheckIcon />
              </P.ItemIndicator>
            </span>
            <ItemBody
              icon={item.icon}
              label={item.label}
              extra={item.extra}
              ctx={ctx}
            />
          </P.CheckboxItem>
        );
      }
      // single → RadioItem (wrapped in a RadioGroup at the content root)
      return (
        <P.RadioItem
          key={item.key}
          value={item.key}
          disabled={item.disabled}
          textValue={textValue}
          onSelect={() => ctx.onAction(item)}
          data-tao-menu-item=""
          data-tao-menu-selectable=""
          data-tao-danger={item.danger || undefined}
          className={cx(ctx.classNames?.item)}
          style={ctx.styles?.item}
        >
          <span data-tao-menu-item-indicator="">
            <P.ItemIndicator>
              <DotIcon />
            </P.ItemIndicator>
          </span>
          <ItemBody
            icon={item.icon}
            label={item.label}
            extra={item.extra}
            ctx={ctx}
          />
        </P.RadioItem>
      );
    }

    // Plain action item
    const asChild = menuItemAsChild in item;
    return (
      <P.Item
        key={item.key}
        asChild={asChild}
        disabled={item.disabled}
        textValue={textValue}
        onSelect={() => ctx.onAction(item)}
        data-tao-menu-item=""
        data-tao-danger={item.danger || undefined}
        className={cx(ctx.classNames?.item)}
        style={ctx.styles?.item}
      >
        {asChild ? (
          item.label
        ) : (
          <ItemBody
            icon={item.icon}
            label={item.label}
            extra={item.extra}
            ctx={ctx}
          />
        )}
      </P.Item>
    );
  });
}

// ---- Shared controller hook ----

/**
 * Encapsulates a menu's selection state (controlled / uncontrolled), the
 * item-click dispatch (`item.onClick` → `menu.onClick`), and rendering of the
 * item tree (wrapping in a RadioGroup for single-select). Shared by Dropdown
 * and ContextMenu.
 */
export function useMenuController(
  menu: MenuProps,
  P: MenuPrimitives,
  semantic: {
    size?: TaoSize;
    direction?: TaoDirection;
    classNames?: SemanticClassNames<MenuSemanticPart>;
    styles?: SemanticStyles<MenuSemanticPart>;
  },
) {
  const selectable = !!menu.selectable;
  const multiple = !!menu.multiple;
  const isSelControlled = 'selectedKeys' in menu;
  const [selInternal, setSelInternal] = useState<string[]>(
    menu.defaultSelectedKeys ?? [],
  );
  const selectedKeys = isSelControlled
    ? (menu.selectedKeys ?? [])
    : selInternal;
  const selectedKeySet = useMemo(() => new Set(selectedKeys), [selectedKeys]);

  const commitSel = useCallback(
    (next: string[], changedKey: string) => {
      if (!isSelControlled) setSelInternal(next);
      menu.onSelect?.({ key: changedKey, selectedKeys: [...next] });
    },
    [isSelControlled, menu],
  );
  const toggleKey = useCallback(
    (key: string) => {
      const next = selectedKeys.includes(key)
        ? selectedKeys.filter((k) => k !== key)
        : [...selectedKeys, key];
      commitSel(next, key);
    },
    [selectedKeys, commitSel],
  );
  const radioChange = useCallback(
    (key: string) => commitSel([key], key),
    [commitSel],
  );

  const onAction = useCallback(
    (item: MenuItemType) => {
      item.onClick?.({ key: item.key });
      menu.onClick?.({ key: item.key });
    },
    [menu],
  );

  const ctx: RenderCtx = {
    P,
    size: semantic.size,
    direction: semantic.direction,
    classNames: semantic.classNames,
    styles: semantic.styles,
    onAction,
    selectedKeys,
    selectedKeySet,
    multiple,
    selectable,
    onToggle: toggleKey,
    onRadioChange: radioChange,
  };

  const body = renderMenuItems(menu.items, ctx);
  const content =
    selectable && !multiple ? (
      <P.RadioGroup value={selectedKeys[0]} onValueChange={radioChange}>
        {body}
      </P.RadioGroup>
    ) : (
      body
    );
  return { content, selectedKeys, commitSelection: commitSel };
}
