import { type ReactNode, useEffect, useState } from 'react';
import { useTaoConfig } from '../../provider/tao-context';
import type { TaoSize } from '../../provider/tao-provider';
import { useControlledOpen } from '../../utils/overlay';
import { Button, type ButtonProps } from '../button/button';
import { ContextMenu } from '../context-menu/context-menu';
import { DropdownCore, type DropdownProps } from './dropdown-core';

export type {
  DropdownPlacement,
  DropdownProps,
  DropdownSemanticPart,
  DropdownTrigger,
  MenuDividerType,
  MenuGroupType,
  MenuItem,
  MenuItemType,
  MenuProps,
} from './dropdown-core';

export interface DropdownButtonProps extends Omit<DropdownProps, 'children'> {
  /** Main button content. */
  children?: ReactNode;
  /** Main button click handler. */
  onClick?: () => void;
  /** Icon for the trigger button. Defaults to an ellipsis. */
  icon?: ReactNode;
  variant?: ButtonProps['variant'];
  size?: TaoSize;
}

function EllipsisIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="5" cy="12" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="19" cy="12" r="1.6" />
    </svg>
  );
}

function DropdownContextWrapper(props: DropdownProps) {
  const {
    menu,
    children,
    open,
    defaultOpen,
    onOpenChange,
    size: sizeProp,
    disabled,
    className,
    style,
    classNames,
    styles,
  } = props;
  const { disabled: ctxDisabled } = useTaoConfig();
  const resolvedDisabled = disabled ?? ctxDisabled;
  const [realOpen, setOpen] = useControlledOpen({
    open,
    defaultOpen: !resolvedDisabled && defaultOpen,
    onOpenChange,
    canOpen: !resolvedDisabled,
  });
  useEffect(() => {
    if (resolvedDisabled && realOpen && open == null) setOpen(false);
  }, [open, realOpen, resolvedDisabled, setOpen]);

  return (
    <ContextMenu
      direction={props.direction}
      menu={menu}
      open={realOpen && !resolvedDisabled}
      onOpenChange={setOpen}
      size={sizeProp}
      disabled={disabled}
      className={className}
      style={style}
      classNames={classNames}
      styles={styles}
    >
      {children}
    </ContextMenu>
  );
}

export function Dropdown(props: DropdownProps) {
  const { menu } = props;
  const isSelControlled = 'selectedKeys' in menu;
  const [innerSelectedKeys, setInnerSelectedKeys] = useState<string[]>(() => [
    ...(menu.defaultSelectedKeys ?? []),
  ]);
  const syncedMenu = isSelControlled
    ? menu
    : {
        ...menu,
        selectedKeys: innerSelectedKeys,
        onSelect: (info: { key: string; selectedKeys: string[] }) => {
          setInnerSelectedKeys([...info.selectedKeys]);
          menu.onSelect?.({
            key: info.key,
            selectedKeys: [...info.selectedKeys],
          });
        },
      };

  if (props.trigger?.includes('contextMenu')) {
    return <DropdownContextWrapper {...props} menu={syncedMenu} />;
  }
  return <DropdownCore {...props} menu={syncedMenu} />;
}

function DropdownButton({
  children,
  onClick,
  icon,
  variant = 'secondary',
  size,
  disabled,
  menu,
  ...dropdownRest
}: DropdownButtonProps) {
  const { size: ctxSize, locale } = useTaoConfig();
  const resolvedSize = size ?? ctxSize;
  return (
    <span data-tao-dropdown-button-group="">
      <Button
        variant={variant}
        size={resolvedSize}
        disabled={disabled}
        onClick={onClick}
        data-tao-dropdown-button-main=""
      >
        {children}
      </Button>
      <Dropdown
        menu={menu}
        size={resolvedSize}
        disabled={disabled}
        {...dropdownRest}
      >
        <Button
          variant={variant}
          size={resolvedSize}
          disabled={disabled}
          aria-label={locale.messages.more}
          data-tao-dropdown-button-trigger=""
        >
          {icon ?? <EllipsisIcon />}
        </Button>
      </Dropdown>
    </span>
  );
}

Dropdown.Button = DropdownButton;
