import * as RadixPopover from '@radix-ui/react-popover';
import {
  type AriaAttributes,
  type ComponentPropsWithoutRef,
  type CSSProperties,
  type FocusEvent,
  forwardRef,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
} from 'react';
import { useTaoDirection } from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-provider';
import { asTriggerChild, useControlledOpen } from '../../utils/overlay';
import { useCommittedRef } from '../../utils/refs';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import './popover.css';

export type PopoverSemanticPart =
  | 'root'
  | 'container'
  | 'title'
  | 'content'
  | 'arrow';

export type PopoverTrigger = 'hover' | 'focus' | 'click' | 'contextMenu';

export type PopoverPlacement =
  | 'top'
  | 'topLeft'
  | 'topRight'
  | 'bottom'
  | 'bottomLeft'
  | 'bottomRight'
  | 'left'
  | 'leftTop'
  | 'leftBottom'
  | 'right'
  | 'rightTop'
  | 'rightBottom';

type PopoverRender = ReactNode | (() => ReactNode);

function hasFocusWithin(element: HTMLElement | null) {
  if (!element) return false;
  const root = element.getRootNode();
  const activeElement =
    'activeElement' in root
      ? (root as Document | ShadowRoot).activeElement
      : element.ownerDocument.activeElement;
  return element.contains(activeElement);
}

export interface PopoverProps
  extends Pick<
    AriaAttributes,
    'aria-label' | 'aria-labelledby' | 'aria-describedby'
  > {
  direction?: 'ltr' | 'rtl';
  /** Header content of the popup. */
  title?: PopoverRender;
  /** Body content of the popup. */
  content?: PopoverRender;
  /** How the popup opens. Defaults to `'hover'`. */
  trigger?: PopoverTrigger | PopoverTrigger[];
  /** Popup position relative to the trigger. Defaults to `'top'`. */
  placement?: PopoverPlacement;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Hover delay in seconds before opening. Defaults to `0.1`. */
  mouseEnterDelay?: number;
  /** Hover delay in seconds before closing. Defaults to `0.1`. */
  mouseLeaveDelay?: number;
  /** Show a pointing arrow on the popup. Defaults to `true`. */
  arrow?: boolean | { pointAtCenter?: boolean };
  /** Unmount the popup content while closed. Defaults to `false`. */
  destroyOnHidden?: boolean;
  /** @deprecated Use `destroyOnHidden` instead. */
  destroyTooltipOnHide?: boolean;
  /** Merged onto the popup root. */
  className?: string;
  style?: CSSProperties;
  classNames?: SemanticClassNames<PopoverSemanticPart>;
  styles?: SemanticStyles<PopoverSemanticPart>;
  /** Exactly one trigger element. */
  children: ReactNode;
}

const placements: Record<
  PopoverPlacement,
  Pick<RadixPopover.PopoverContentProps, 'side' | 'align'>
> = {
  top: { side: 'top', align: 'center' },
  topLeft: { side: 'top', align: 'start' },
  topRight: { side: 'top', align: 'end' },
  bottom: { side: 'bottom', align: 'center' },
  bottomLeft: { side: 'bottom', align: 'start' },
  bottomRight: { side: 'bottom', align: 'end' },
  left: { side: 'left', align: 'center' },
  leftTop: { side: 'left', align: 'start' },
  leftBottom: { side: 'left', align: 'end' },
  right: { side: 'right', align: 'center' },
  rightTop: { side: 'right', align: 'start' },
  rightBottom: { side: 'right', align: 'end' },
};

function getRenderNode(node: PopoverRender | undefined) {
  return typeof node === 'function' ? node() : node;
}

function isRenderable(node: ReactNode) {
  return node != null && typeof node !== 'boolean' && node !== '';
}

const PopoverSurface = forwardRef<
  HTMLDivElement,
  ComponentPropsWithoutRef<'div'> & {
    'data-tao-keep-alive'?: boolean;
    'data-state'?: 'open' | 'closed';
  }
>(function PopoverSurface(props, ref) {
  // Keep the content mounted without registering a hidden Radix interaction layer.
  const retainedHidden =
    props['data-tao-keep-alive'] && props['data-state'] === 'closed';
  return <div {...props} ref={retainedHidden ? null : ref} />;
});

export function Popover({
  direction: directionProp,
  title,
  content,
  trigger = 'hover',
  placement = 'top',
  open,
  defaultOpen,
  onOpenChange,
  mouseEnterDelay = 0.1,
  mouseLeaveDelay = 0.1,
  arrow = true,
  destroyOnHidden,
  destroyTooltipOnHide,
  className,
  style,
  classNames,
  styles,
  children,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  'aria-describedby': ariaDescribedBy,
}: PopoverProps) {
  const [direction, directionRef] = useTaoDirection(directionProp, 'self');
  const titleId = useId();
  const triggers = useMemo(
    () => new Set(Array.isArray(trigger) ? trigger : [trigger]),
    [trigger],
  );
  const hoverMode = triggers.has('hover');
  const focusMode = triggers.has('focus');
  const clickMode = triggers.has('click');
  const contextMenuMode = triggers.has('contextMenu');
  const shouldDestroy = destroyOnHidden ?? destroyTooltipOnHide ?? false;
  const placementProps = placements[placement];
  const TriggerPrimitive = clickMode
    ? RadixPopover.Trigger
    : RadixPopover.Anchor;
  const titleNode = getRenderNode(title);
  const contentNode = getRenderNode(content);
  const hasPopup = isRenderable(titleNode) || isRenderable(contentNode);

  const [realOpen, setOpen] = useControlledOpen({
    open,
    defaultOpen: hasPopup && defaultOpen,
    onOpenChange,
    canOpen: hasPopup,
  });
  const hoverState = useCommittedRef({ setOpen, focusMode });

  const openTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  const popupRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);
  const restoringFocus = useRef(false);
  const restoreAfterEscape = useRef(false);
  const setTriggerRef = useCallback(
    (node: HTMLElement | null) => {
      triggerRef.current = node;
      directionRef(node);
    },
    [directionRef],
  );
  const containsTrigger = (target: EventTarget | null) =>
    target instanceof Node && !!triggerRef.current?.contains(target);
  const containsFocusTarget = useCallback(
    (target: EventTarget | null) =>
      target instanceof Node &&
      (triggerRef.current?.contains(target) ||
        popupRef.current?.contains(target)),
    [],
  );

  const cancelTimers = useCallback(() => {
    clearTimeout(openTimer.current);
    clearTimeout(closeTimer.current);
  }, []);
  const changeOpen = useCallback(
    (next: boolean) => {
      cancelTimers();
      setOpen(next);
    },
    [cancelTimers, setOpen],
  );
  const hoverEnabled = hasPopup && hoverMode;
  useEffect(() => {
    if (hoverEnabled) return cancelTimers;
  }, [cancelTimers, hoverEnabled]);
  useEffect(() => {
    if (realOpen) clearTimeout(openTimer.current);
    else clearTimeout(closeTimer.current);
  }, [realOpen]);
  useEffect(() => {
    if (!hasPopup && realOpen && open == null) changeOpen(false);
  }, [changeOpen, hasPopup, open, realOpen]);

  const scheduleOpen = useCallback(() => {
    cancelTimers();
    if (realOpen) return;
    if (mouseEnterDelay <= 0) {
      setOpen(true);
      return;
    }
    openTimer.current = setTimeout(
      () => hoverState.current.setOpen(true),
      mouseEnterDelay * 1000,
    );
  }, [cancelTimers, hoverState, mouseEnterDelay, realOpen, setOpen]);

  const scheduleClose = useCallback(() => {
    cancelTimers();
    if (!realOpen) return;
    const close = () => {
      const { focusMode, setOpen } = hoverState.current;
      if (
        !focusMode ||
        (!hasFocusWithin(triggerRef.current) &&
          !hasFocusWithin(popupRef.current))
      )
        setOpen(false);
    };
    if (mouseLeaveDelay <= 0) {
      close();
      return;
    }
    closeTimer.current = setTimeout(close, mouseLeaveDelay * 1000);
  }, [cancelTimers, hoverState, mouseLeaveDelay, realOpen]);

  const handleBlur = useCallback(
    (event: FocusEvent<HTMLElement>) => {
      if (!containsFocusTarget(event.relatedTarget)) {
        restoreAfterEscape.current = false;
        changeOpen(false);
      }
    },
    [changeOpen, containsFocusTarget],
  );

  const hoverProps =
    hasPopup && hoverMode
      ? {
          onPointerEnter: scheduleOpen,
          onPointerLeave: scheduleClose,
        }
      : undefined;
  const triggerProps = hasPopup
    ? {
        ...hoverProps,
        onFocus: focusMode
          ? () => {
              if (!restoringFocus.current) changeOpen(true);
            }
          : undefined,
        onBlur: focusMode ? handleBlur : undefined,
        onContextMenu: contextMenuMode
          ? (event: MouseEvent<HTMLElement>) => {
              if (event.defaultPrevented) return;
              event.preventDefault();
              changeOpen(true);
            }
          : undefined,
      }
    : undefined;

  return (
    <RadixPopover.Root open={hasPopup && realOpen} onOpenChange={changeOpen}>
      <TriggerPrimitive asChild ref={setTriggerRef} {...triggerProps}>
        {asTriggerChild(children)}
      </TriggerPrimitive>
      {hasPopup && (
        <RadixPopover.Portal forceMount={shouldDestroy ? undefined : true}>
          <TaoPortalScope asChild direction={direction}>
            <RadixPopover.Content
              asChild
              ref={popupRef}
              aria-label={ariaLabel}
              aria-labelledby={
                ariaLabelledBy ??
                (!ariaLabel && isRenderable(titleNode) ? titleId : undefined)
              }
              aria-describedby={ariaDescribedBy}
              data-tao-popover=""
              data-tao-placement={placement}
              data-tao-keep-alive={!shouldDestroy || undefined}
              className={cx(classNames?.root, className)}
              style={{ ...styles?.root, ...style }}
              {...placementProps}
              align={
                direction === 'rtl' &&
                (placementProps.side === 'top' ||
                  placementProps.side === 'bottom') &&
                placementProps.align !== 'center'
                  ? placementProps.align === 'start'
                    ? 'end'
                    : 'start'
                  : placementProps.align
              }
              sideOffset={4}
              forceMount={shouldDestroy ? undefined : true}
              onOpenAutoFocus={(event) => event.preventDefault()}
              onEscapeKeyDown={() => {
                restoreAfterEscape.current =
                  focusMode &&
                  !!popupRef.current?.contains(document.activeElement);
              }}
              onCloseAutoFocus={(event) => {
                const focusedRetainedContent =
                  !shouldDestroy &&
                  event.currentTarget instanceof HTMLElement &&
                  event.currentTarget.contains(document.activeElement);
                if (restoreAfterEscape.current || focusedRetainedContent) {
                  restoreAfterEscape.current = false;
                  event.preventDefault();
                  restoringFocus.current = true;
                  triggerRef.current?.focus();
                  restoringFocus.current = false;
                }
              }}
              onFocusCapture={focusMode ? cancelTimers : undefined}
              onBlurCapture={focusMode ? handleBlur : undefined}
              onInteractOutside={(event) => {
                // Radix only exempts Popover.Trigger; hover/focus use an Anchor.
                if (containsTrigger(event.target)) event.preventDefault();
              }}
              onFocusOutside={(event) => {
                // Focus mode owns the close request in handleBlur.
                if (focusMode) event.preventDefault();
              }}
              {...hoverProps}
            >
              <PopoverSurface>
                <div
                  data-tao-popover-container=""
                  className={cx(classNames?.container)}
                  style={styles?.container}
                >
                  {isRenderable(titleNode) && (
                    <div
                      data-tao-popover-title=""
                      id={titleId}
                      className={cx(classNames?.title)}
                      style={styles?.title}
                    >
                      {titleNode}
                    </div>
                  )}
                  {isRenderable(contentNode) && (
                    <div
                      data-tao-popover-content=""
                      className={cx(classNames?.content)}
                      style={styles?.content}
                    >
                      {contentNode}
                    </div>
                  )}
                </div>
                {arrow !== false && (
                  <RadixPopover.Arrow asChild>
                    <span
                      data-tao-popover-arrow=""
                      className={cx(classNames?.arrow)}
                      style={styles?.arrow}
                    />
                  </RadixPopover.Arrow>
                )}
              </PopoverSurface>
            </RadixPopover.Content>
          </TaoPortalScope>
        </RadixPopover.Portal>
      )}
    </RadixPopover.Root>
  );
}
