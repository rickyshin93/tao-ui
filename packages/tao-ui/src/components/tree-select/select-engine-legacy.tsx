import type { CSSProperties, ReactNode, Ref } from 'react';
import { TaoPortalScope } from '../../provider/tao-provider';
import { CloseIcon } from '../select/select-icons';

// Temporary bridge for rc-based TreeSelect/Cascader; removed once both are native.
export function legacySelectAllowClear(
  allowClear: boolean | { clearIcon?: ReactNode } | undefined,
  clearIcon: ReactNode,
  label: string,
) {
  if (!allowClear) return false;
  return {
    clearIcon: clearIcon ?? <CloseIcon />,
    label,
    ...(typeof allowClear === 'object' ? allowClear : {}),
  };
}

export function SelectEnginePopup({
  direction,
  children,
  tree,
  treeLine,
  size,
  style,
  contentRef,
}: {
  direction?: 'ltr' | 'rtl';
  children: ReactNode;
  tree?: boolean;
  treeLine?: boolean;
  size: string;
  style?: CSSProperties;
  contentRef?: Ref<HTMLDivElement>;
}) {
  return (
    <TaoPortalScope asChild direction={direction}>
      <div
        ref={contentRef}
        data-tao-select-engine-popup=""
        data-tao-size={size}
        data-tao-tree={tree ? '' : undefined}
        data-tao-show-line={treeLine || undefined}
        data-tao-selectable={tree || undefined}
        data-tao-block={tree || undefined}
        style={style}
      >
        {children}
      </div>
    </TaoPortalScope>
  );
}
