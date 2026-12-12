import { FocusScope } from '@radix-ui/react-focus-scope';
import {
  type CSSProperties,
  type MouseEventHandler,
  type ReactNode,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useTaoInternalConfig } from '../../provider/tao-context';
import { TaoPortalScope } from '../../provider/tao-portal-scope';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { Button } from '../button/button';
import { CloseIcon } from '../select/select-icons';
import './tour.css';

export type TourSemanticPart =
  | 'root'
  | 'cover'
  | 'close'
  | 'mask'
  | 'section'
  | 'footer'
  | 'actions'
  | 'indicator'
  | 'indicators'
  | 'header'
  | 'title'
  | 'description';

export type TourSemanticType = {
  classNames?: SemanticClassNames<TourSemanticPart>;
  styles?: SemanticStyles<TourSemanticPart>;
};

export interface TourLocale {
  Next: string;
  Previous: string;
  Finish: string;
}

export type TourPlacement =
  | 'center'
  | 'left'
  | 'leftTop'
  | 'leftBottom'
  | 'right'
  | 'rightTop'
  | 'rightBottom'
  | 'top'
  | 'topLeft'
  | 'topRight'
  | 'bottom'
  | 'bottomLeft'
  | 'bottomRight';

type TourButtonProps = {
  children?: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  className?: string;
  style?: CSSProperties;
};

type TourClosable =
  | boolean
  | ({
      closeIcon?: ReactNode;
      'aria-label'?: string;
    } & Record<string, unknown>);

type TourMask =
  | boolean
  | {
      style?: CSSProperties;
      color?: string;
    };

export interface TourStepProps {
  target?: (() => HTMLElement | null) | HTMLElement | null;
  title: ReactNode;
  description?: ReactNode;
  cover?: ReactNode;
  arrow?: boolean | { pointAtCenter?: boolean };
  placement?: TourPlacement;
  mask?: TourMask;
  type?: 'default' | 'primary';
  closable?: TourClosable;
  closeIcon?: ReactNode;
  nextButtonProps?: TourButtonProps;
  prevButtonProps?: TourButtonProps;
  scrollIntoViewOptions?: boolean | ScrollIntoViewOptions;
  className?: string;
  style?: CSSProperties;
  classNames?: TourSemanticType['classNames'];
  styles?: TourSemanticType['styles'];
  onClose?: () => void;
  onFinish?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
  total?: number;
}

export interface TourProps {
  steps?: TourStepProps[];
  open?: boolean;
  defaultOpen?: boolean;
  current?: number;
  defaultCurrent?: number;
  onChange?: (current: number) => void;
  onClose?: (current: number) => void;
  onFinish?: () => void;
  placement?: TourPlacement;
  arrow?: boolean | { pointAtCenter?: boolean };
  mask?: TourMask;
  type?: 'default' | 'primary';
  closable?: TourClosable;
  closeIcon?: ReactNode;
  disabledInteraction?: boolean;
  keyboard?: boolean;
  zIndex?: number;
  gap?: { offset?: number | [number, number]; radius?: number };
  scrollIntoViewOptions?: boolean | ScrollIntoViewOptions;
  getPopupContainer?: () => HTMLElement;
  prefixCls?: string;
  rootClassName?: string;
  className?: string;
  style?: CSSProperties;
  indicatorsRender?: (current: number, total: number) => ReactNode;
  actionsRender?: (
    originNode: ReactNode,
    info: { current: number; total: number },
  ) => ReactNode;
  classNames?:
    | TourSemanticType['classNames']
    | ((info: { props: TourProps }) => TourSemanticType['classNames']);
  styles?:
    | TourSemanticType['styles']
    | ((info: { props: TourProps }) => TourSemanticType['styles']);
}

function resolveTarget(target: TourStepProps['target']): HTMLElement | null {
  if (!target) return null;
  return typeof target === 'function' ? target() : target;
}

function computePopupPosition(
  rect: DOMRect | null,
  placement: TourPlacement,
  width: number,
  height: number,
  arrow: TourProps['arrow'],
): { popup: CSSProperties; arrow?: CSSProperties } {
  if (!rect || placement === 'center') {
    return {
      popup: {
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
      },
    };
  }

  const gap = 12;
  const space = {
    top: rect.top - height,
    bottom: window.innerHeight - rect.bottom - height,
    left: rect.left - width,
    right: window.innerWidth - rect.right - width,
  };
  const opposite = {
    top: 'bottom',
    bottom: 'top',
    left: 'right',
    right: 'left',
  } as const;
  const preferred = placement.split(/[A-Z]/)[0] as keyof typeof space;
  const sides = [
    preferred,
    opposite[preferred],
    'bottom',
    'top',
    'right',
    'left',
  ] as const;
  const side =
    sides.find((key) => space[key] >= gap * 2) ??
    sides.reduce((best, key) => (space[key] > space[best] ? key : best));
  const vertical = side === 'top' || side === 'bottom';
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const alignX = placement.endsWith('Left')
    ? rect.left
    : placement.endsWith('Right')
      ? rect.right - width
      : cx - width / 2;
  const alignY = placement.endsWith('Top')
    ? rect.top
    : placement.endsWith('Bottom')
      ? rect.bottom - height
      : cy - height / 2;
  const fit = (value: number, limit: number) =>
    Math.max(gap, Math.min(value, limit - gap));
  const left = fit(
    vertical
      ? alignX
      : side === 'left'
        ? rect.left - width - gap
        : rect.right + gap,
    window.innerWidth - width,
  );
  const top = fit(
    !vertical
      ? alignY
      : side === 'top'
        ? rect.top - height - gap
        : rect.bottom + gap,
    window.innerHeight - height,
  );
  return {
    popup: { position: 'fixed', top, left },
    arrow: arrow
      ? {
          left: vertical ? fit(cx - left, width) : side === 'left' ? width : 0,
          top: vertical ? (side === 'top' ? height : 0) : fit(cy - top, height),
        }
      : undefined,
  };
}

function TourPanel({
  step,
  current,
  total,
  type,
  globalClosable,
  globalCloseIcon,
  indicatorsRender,
  actionsRender,
  classes,
  styles,
  modal,
  onPrev,
  onNext,
  onFinish,
  onClose,
}: {
  step: TourStepProps;
  current: number;
  total: number;
  type: TourProps['type'];
  globalClosable: TourClosable;
  globalCloseIcon?: ReactNode;
  indicatorsRender: TourProps['indicatorsRender'];
  actionsRender: TourProps['actionsRender'];
  classes: TourSemanticType['classNames'];
  styles: TourSemanticType['styles'];
  modal: boolean;
  onPrev: () => void;
  onNext: () => void;
  onFinish: () => void;
  onClose: () => void;
}) {
  const { locale } = useTaoInternalConfig();
  const titleId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const { title, description, cover, nextButtonProps, prevButtonProps } = step;
  const closable = step.closable ?? globalClosable;
  const cn = { ...classes, ...step.classNames };
  const st = { ...styles, ...step.styles };
  const primary = (step.type ?? type) === 'primary';
  const last = current >= total - 1;
  const closeProps = closable && typeof closable === 'object' ? closable : {};
  const { closeIcon, ...closeAttrs } = closeProps;

  const actions = (
    <>
      {current > 0 && (
        <Button
          size="small"
          variant={primary ? 'ghost' : 'secondary'}
          {...prevButtonProps}
          onClick={(event) => {
            prevButtonProps?.onClick?.(event);
            if (event.defaultPrevented) return;
            step.onPrev?.();
            onPrev();
          }}
        >
          {prevButtonProps?.children ?? locale.previous}
        </Button>
      )}
      <Button
        size="small"
        variant={primary ? 'secondary' : 'primary'}
        {...nextButtonProps}
        onClick={(event) => {
          nextButtonProps?.onClick?.(event);
          if (event.defaultPrevented) return;
          if (last) {
            step.onFinish?.();
            onFinish();
          } else {
            step.onNext?.();
            onNext();
          }
        }}
      >
        {nextButtonProps?.children ?? (last ? locale.done : locale.next)}
      </Button>
    </>
  );

  return (
    <TaoPortalScope asChild>
      <FocusScope
        asChild
        trapped={modal}
        loop={modal}
        onMountAutoFocus={(event) => {
          event.preventDefault();
          panelRef.current?.focus();
        }}
      >
        <div
          ref={panelRef}
          data-tao-tour=""
          data-type={primary ? 'primary' : 'default'}
          role="dialog"
          aria-modal={modal || undefined}
          aria-labelledby={title != null ? titleId : undefined}
          aria-describedby={description != null ? descriptionId : undefined}
          tabIndex={-1}
          className={cn.root}
          style={st.root}
        >
          <div
            data-tao-tour-section=""
            className={cn.section}
            style={st.section}
          >
            {closable && (
              <button
                type="button"
                data-tao-tour-close=""
                aria-label={
                  (closeAttrs['aria-label'] as string | undefined) ??
                  locale.close
                }
                {...closeAttrs}
                className={cn.close}
                style={st.close}
                onClick={() => {
                  step.onClose?.();
                  onClose();
                }}
              >
                {closeIcon ?? step.closeIcon ?? globalCloseIcon ?? (
                  <CloseIcon />
                )}
              </button>
            )}
            {cover != null && (
              <div data-tao-tour-cover="" className={cn.cover} style={st.cover}>
                {cover}
              </div>
            )}
            {title != null && (
              <div
                data-tao-tour-header=""
                className={cn.header}
                style={st.header}
              >
                <div
                  id={titleId}
                  data-tao-tour-title=""
                  className={cn.title}
                  style={st.title}
                >
                  {title}
                </div>
              </div>
            )}
            {description != null && (
              <div
                id={descriptionId}
                data-tao-tour-description=""
                className={cn.description}
                style={st.description}
              >
                {description}
              </div>
            )}
            <div
              data-tao-tour-footer=""
              className={cn.footer}
              style={st.footer}
            >
              {total > 1 && (
                <div
                  data-tao-tour-indicators=""
                  className={cn.indicators}
                  style={st.indicators}
                >
                  {indicatorsRender
                    ? indicatorsRender(current, total)
                    : Array.from({ length: total }, (_, index) => index).map(
                        (stepIndex) => (
                          <span
                            key={stepIndex}
                            data-tao-tour-indicator=""
                            data-active={stepIndex === current || undefined}
                            className={cn.indicator}
                            style={st.indicator}
                          />
                        ),
                      )}
                </div>
              )}
              <div
                data-tao-tour-actions=""
                className={cn.actions}
                style={st.actions}
              >
                {actionsRender
                  ? actionsRender(actions, { current, total })
                  : actions}
              </div>
            </div>
          </div>
        </div>
      </FocusScope>
    </TaoPortalScope>
  );
}

export function Tour(props: TourProps) {
  const { tokenStyle } = useTaoInternalConfig();
  const {
    steps = [],
    type,
    indicatorsRender,
    actionsRender,
    classNames,
    styles,
    className,
    style,
    prefixCls = 'tao-tour',
    rootClassName,
    keyboard = true,
    zIndex,
    open,
    defaultOpen = false,
    current: controlledCurrent,
    defaultCurrent = 0,
    onChange,
    onClose,
    onFinish,
    placement: globalPlacement = 'bottom',
    mask: globalMask = true,
    closable = true,
    closeIcon,
    disabledInteraction,
    scrollIntoViewOptions = true,
    getPopupContainer,
  } = props;

  const [innerOpen, setInnerOpen] = useState(defaultOpen);
  const isOpen = open !== undefined ? open : innerOpen;
  const [innerCurrent, setInnerCurrent] = useState(defaultCurrent);
  const current =
    controlledCurrent !== undefined ? controlledCurrent : innerCurrent;
  const safeCurrent = Math.min(
    Math.max(0, current),
    Math.max(0, steps.length - 1),
  );
  const step = steps[safeCurrent];

  const popupRef = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [{ targetRect, width, height }, setGeometry] = useState<{
    targetRect: DOMRect | null;
    width: number;
    height: number;
  }>({ targetRect: null, width: 0, height: 0 });
  const maskId = useId();

  useLayoutEffect(() => {
    const next = isOpen && step ? resolveTarget(step.target) : null;
    if (target !== next) setTarget(next);
  });

  useLayoutEffect(() => {
    const popup = popupRef.current;
    if (
      !popup ||
      !isOpen ||
      !step ||
      !target ||
      target !== resolveTarget(step.target)
    ) {
      setGeometry((previous) =>
        previous.targetRect
          ? { targetRect: null, width: 0, height: 0 }
          : previous,
      );
      return;
    }
    const rect = target.getBoundingClientRect();
    const offscreen =
      rect.bottom < 0 ||
      rect.top > window.innerHeight ||
      rect.right < 0 ||
      rect.left > window.innerWidth;
    const scrollOpt =
      step.scrollIntoViewOptions !== undefined
        ? step.scrollIntoViewOptions
        : scrollIntoViewOptions;
    if (
      offscreen &&
      scrollOpt !== false &&
      typeof target.scrollIntoView === 'function'
    ) {
      if (typeof scrollOpt === 'object') target.scrollIntoView(scrollOpt);
      else target.scrollIntoView({ block: 'center', inline: 'nearest' });
    }
    const measure = () => {
      const { width, height } = popup.getBoundingClientRect();
      setGeometry({
        targetRect: target.getBoundingClientRect(),
        width,
        height,
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(target);
    observer.observe(popup);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [target, isOpen, step, scrollIntoViewOptions]);

  const dismiss = () => {
    if (open === undefined) setInnerOpen(false);
    onClose?.(safeCurrent);
  };

  const goTo = (next: number) => {
    if (controlledCurrent === undefined) setInnerCurrent(next);
    onChange?.(next);
  };

  useEffect(() => {
    if (!isOpen || !keyboard || !step) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229)
        return;
      if (event.key === 'Escape' || event.keyCode === 27) {
        step.onClose?.();
        dismiss();
        return;
      }
      if (
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        (event.target instanceof HTMLElement &&
          (event.target.isContentEditable ||
            event.target.closest(
              'input,textarea,select,[role="slider"],[role="combobox"]',
            )))
      )
        return;
      if (
        (event.key === 'ArrowRight' || event.keyCode === 39) &&
        safeCurrent < steps.length - 1
      ) {
        step.onNext?.();
        goTo(safeCurrent + 1);
      } else if (
        (event.key === 'ArrowLeft' || event.keyCode === 37) &&
        safeCurrent > 0
      ) {
        step.onPrev?.();
        goTo(safeCurrent - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  if (!isOpen || !step || typeof document === 'undefined') return null;

  const cn =
    typeof classNames === 'function' ? classNames({ props }) : classNames;
  const st = typeof styles === 'function' ? styles({ props }) : styles;
  const layer =
    zIndex ??
    'calc(var(--tao-z-index-base) + var(--tao-z-index-popup-base) + 170)';
  const stepMask = step.mask ?? globalMask;
  const masked = stepMask !== false;
  const maskObj = typeof stepMask === 'object' ? stepMask : undefined;
  const placement = step.placement ?? globalPlacement;
  const offset = props.gap?.offset ?? 6;
  const [dx, dy] = Array.isArray(offset) ? offset : [offset, offset];
  const position = computePopupPosition(
    targetRect,
    placement,
    width,
    height,
    step.arrow ?? props.arrow,
  );
  const host = getPopupContainer?.() ?? document.body;

  return createPortal(
    <>
      {masked && (
        <div
          className={cx(`${prefixCls}-mask`, 'tao-tour-mask-layer', cn?.mask)}
          style={{
            position: 'fixed',
            inset: 0,
            pointerEvents: disabledInteraction || !targetRect ? 'auto' : 'none',
            ...tokenStyle,
            zIndex: layer,
            ...maskObj?.style,
            ...st?.mask,
          }}
        >
          <svg
            aria-hidden="true"
            style={{ width: '100%', height: '100%', display: 'block' }}
          >
            <defs>
              <mask id={maskId}>
                <rect x="0" y="0" width="100%" height="100%" fill="white" />
                {targetRect && (
                  <rect
                    x={targetRect.left - dx}
                    y={targetRect.top - dy}
                    width={targetRect.width + 2 * dx}
                    height={targetRect.height + 2 * dy}
                    rx={props.gap?.radius ?? 6}
                    fill="black"
                  />
                )}
              </mask>
            </defs>
            <rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill={maskObj?.color ?? 'rgba(0, 0, 0, 0.45)'}
              mask={`url(#${maskId})`}
            />
          </svg>
        </div>
      )}
      <div
        ref={popupRef}
        data-tao-tour-popup=""
        className={cx(prefixCls, rootClassName, className, step.className)}
        style={{
          ...tokenStyle,
          ...position.popup,
          zIndex: layer,
          width: 360,
          maxWidth: 'calc(100vw - 24px)',
          ...style,
          ...step.style,
        }}
      >
        {position.arrow && (
          <div
            aria-hidden="true"
            className={`${prefixCls}-arrow`}
            style={position.arrow}
          />
        )}
        <TourPanel
          step={step}
          current={safeCurrent}
          total={steps.length}
          type={type}
          globalClosable={closable}
          globalCloseIcon={closeIcon}
          indicatorsRender={indicatorsRender}
          actionsRender={actionsRender}
          classes={cn}
          styles={st}
          modal={masked && (!!disabledInteraction || !targetRect)}
          onPrev={() => {
            if (safeCurrent > 0) goTo(safeCurrent - 1);
          }}
          onNext={() => {
            if (safeCurrent < steps.length - 1) goTo(safeCurrent + 1);
          }}
          onFinish={() => {
            onFinish?.();
            dismiss();
          }}
          onClose={dismiss}
        />
      </div>
    </>,
    host,
  );
}
