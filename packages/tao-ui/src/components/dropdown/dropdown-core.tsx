import * as RD from '@radix-ui/react-dropdown-menu';
import {
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import {
  type TaoSize,
  useTaoConfig,
  useTaoDirection,
} from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-provider';
import { asTriggerChild, useControlledOpen } from '../../utils/overlay';
import { useCommittedRef } from '../../utils/refs';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import {
  type MenuPrimitives,
  type MenuProps,
  type MenuSemanticPart,
  useMenuController,
} from '../menu/menu-render';
import './dropdown.css';

export type DropdownSemanticPart = MenuSemanticPart;

export type {
  MenuDividerType,
  MenuGroupType,
  MenuItem,
  MenuItemType,
  MenuProps,
} from '../menu/menu-render';

export type DropdownPlacement =
  | 'bottom'
  | 'bottomLeft'
  | 'bottomRight'
  | 'top'
  | 'topLeft'
  | 'topRight';

export type DropdownTrigger = 'click' | 'hover' | 'contextMenu';

export interface DropdownProps {
  direction?: 'ltr' | 'rtl';
  menu: MenuProps;
  /** Trigger element (a single React element). */
  children: ReactNode;
  /** How the menu opens. Defaults to `['click']`. */
  trigger?: DropdownTrigger[];
  /** Defaults to `'bottomLeft'`. Ignored for `contextMenu`. */
  placement?: DropdownPlacement;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  size?: TaoSize;
  disabled?: boolean;
  /** Show a pointing arrow on the menu. Defaults to `false`. */
  arrow?: boolean;
  /** Merged onto the floating content. */
  className?: string;
  style?: CSSProperties;
  classNames?: SemanticClassNames<DropdownSemanticPart>;
  styles?: SemanticStyles<DropdownSemanticPart>;
}

const DD: MenuPrimitives = {
  Item: RD.Item,
  CheckboxItem: RD.CheckboxItem,
  RadioGroup: RD.RadioGroup,
  RadioItem: RD.RadioItem,
  Label: RD.Label,
  Separator: RD.Separator,
  Group: RD.Group,
  Sub: RD.Sub,
  SubTrigger: RD.SubTrigger,
  SubContent: RD.SubContent,
  Portal: RD.Portal,
  ItemIndicator: RD.ItemIndicator,
};

function parsePlacement(p: DropdownPlacement): {
  side: 'top' | 'bottom';
  align: 'start' | 'center' | 'end';
} {
  const side = p.startsWith('top') ? 'top' : 'bottom';
  const align = p.endsWith('Left')
    ? 'start'
    : p.endsWith('Right')
      ? 'end'
      : 'center';
  return { side, align };
}

export function DropdownCore(props: DropdownProps) {
  const [direction, directionRef] = useTaoDirection(props.direction, 'self');
  const {
    menu,
    children,
    trigger = ['click'],
    placement,
    open,
    defaultOpen,
    onOpenChange,
    size: sizeProp,
    disabled,
    arrow = false,
    className,
    style,
    classNames,
    styles,
  } = props;

  const { size: ctxSize, disabled: ctxDisabled } = useTaoConfig();
  const size = sizeProp ?? ctxSize;
  const resolvedDisabled = disabled ?? ctxDisabled;

  const hoverMode = trigger.includes('hover');
  const clickMode = trigger.includes('click');
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const hoverEnabled = hoverMode && !resolvedDisabled;
  const [realOpen, updateOpen] = useControlledOpen({
    open,
    defaultOpen: !resolvedDisabled && defaultOpen,
    onOpenChange,
    canOpen: !resolvedDisabled,
  });
  const visible = realOpen && !resolvedDisabled;
  const latestVisible = useRef(visible);
  latestVisible.current = visible;
  useEffect(() => {
    if (hoverEnabled && realOpen) return () => clearTimeout(closeTimer.current);
  }, [hoverEnabled, realOpen]);
  const setOpen = useCallback(
    (next: boolean) => {
      clearTimeout(closeTimer.current);
      updateOpen(next);
    },
    [updateOpen],
  );
  const latestSetOpen = useCommittedRef(setOpen);
  useEffect(() => {
    if (resolvedDisabled && realOpen && open == null) setOpen(false);
  }, [open, realOpen, resolvedDisabled, setOpen]);

  const openOnHover = useCallback(
    (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      clearTimeout(closeTimer.current);
      if (!realOpen) setOpen(true);
    },
    [realOpen, setOpen],
  );
  const closeOnHover = useCallback(
    (event: PointerEvent) => {
      if (!realOpen || event.pointerType === 'touch') return;
      clearTimeout(closeTimer.current);
      closeTimer.current = setTimeout(() => latestSetOpen.current(false), 120);
    },
    [latestSetOpen, realOpen],
  );

  const { content } = useMenuController(menu, DD, {
    size,
    direction,
    classNames,
    styles,
  });
  const triggerChild = asTriggerChild(children);

  const { side, align: physicalAlign } = parsePlacement(
    placement ?? (direction === 'rtl' ? 'bottomRight' : 'bottomLeft'),
  );
  const align =
    direction === 'rtl' && physicalAlign !== 'center'
      ? physicalAlign === 'start'
        ? 'end'
        : 'start'
      : physicalAlign;
  const hoverProps = hoverEnabled
    ? { onPointerEnter: openOnHover, onPointerLeave: closeOnHover }
    : undefined;

  return (
    <RD.Root
      dir={direction}
      open={visible}
      onOpenChange={setOpen}
      modal={false}
    >
      <RD.Trigger
        ref={directionRef}
        asChild
        disabled={resolvedDisabled}
        data-tao-dropdown-trigger=""
        {...hoverProps}
        onPointerDown={(event) => {
          if (!clickMode && event.pointerType !== 'touch')
            event.preventDefault();
        }}
      >
        {triggerChild}
      </RD.Trigger>
      <RD.Portal>
        <TaoPortalScope asChild direction={direction}>
          <RD.Content
            data-tao-menu-content=""
            data-tao-dropdown=""
            data-tao-size={size}
            className={cx(classNames?.content, className)}
            style={{ ...styles?.content, ...style }}
            side={side}
            align={align}
            sideOffset={4}
            onCloseAutoFocus={(event) => {
              if (latestVisible.current) event.preventDefault();
            }}
            {...hoverProps}
          >
            {arrow && (
              <RD.Arrow asChild>
                <span data-tao-dropdown-arrow="" />
              </RD.Arrow>
            )}
            {content}
          </RD.Content>
        </TaoPortalScope>
      </RD.Portal>
    </RD.Root>
  );
}
