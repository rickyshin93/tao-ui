import * as Dialog from '@radix-ui/react-dialog';
import {
  type CSSProperties,
  type ImgHTMLAttributes,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useTaoInternalConfig } from '../../provider/tao-provider';
import { useCommittedRef } from '../../utils/refs';
import { cx } from '../../utils/semantic';
import { ImageControlIcon } from './image-icons';
import {
  initialTransform,
  reboundTransform,
  type TransformAction,
  type TransformType,
  zoomTransform,
} from './image-transform';

export const COMMON_PROPS = [
  'crossOrigin',
  'decoding',
  'draggable',
  'loading',
  'referrerPolicy',
  'sizes',
  'srcSet',
  'useMap',
  'alt',
  'fetchPriority',
] as const;
export type ImageElementProps = Pick<
  ImgHTMLAttributes<HTMLImageElement>,
  'src' | (typeof COMMON_PROPS)[number]
>;
export type GetContainer = string | HTMLElement | (() => HTMLElement) | false;
export interface ImgInfo {
  url: string;
  alt: string;
  width: string | number;
  height: string | number;
}
export interface OperationIcons {
  rotateLeft?: ReactNode;
  rotateRight?: ReactNode;
  zoomIn?: ReactNode;
  zoomOut?: ReactNode;
  close?: ReactNode;
  prev?: ReactNode;
  next?: ReactNode;
  /** @deprecated Please use `prev` instead */
  left?: ReactNode;
  /** @deprecated Please use `next` instead */
  right?: ReactNode;
  flipX?: ReactNode;
  flipY?: ReactNode;
}
export interface PreviewActions {
  onActive: (offset: number) => void;
  onFlipY: () => void;
  onFlipX: () => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onClose: () => void;
  onReset: () => void;
}
export type ToolbarRenderInfoType = {
  icons: {
    prevIcon?: ReactNode;
    nextIcon?: ReactNode;
    flipYIcon: ReactNode;
    flipXIcon: ReactNode;
    rotateLeftIcon: ReactNode;
    rotateRightIcon: ReactNode;
    zoomOutIcon: ReactNode;
    zoomInIcon: ReactNode;
  };
  actions: PreviewActions;
  transform: TransformType;
  current: number;
  total: number;
  image: ImgInfo;
};
export type PreviewSemanticName =
  | 'root'
  | 'mask'
  | 'body'
  | 'close'
  | 'footer'
  | 'actions';
export interface InternalPreviewConfig {
  /** Better to use `classNames.root` instead */
  rootClassName?: string;
  src?: string;
  alt?: string;
  scaleStep?: number;
  minScale?: number;
  maxScale?: number;
  /** Whether to enable mouse wheel zoom. Default is true. */
  wheel?: boolean;
  motionName?: string;
  open?: boolean;
  getContainer?: GetContainer;
  zIndex?: number;
  maskClosable?: boolean;
  afterOpenChange?: (open: boolean) => void;
  /** Whether to trap focus within the preview when open. Default is true. */
  focusTrap?: boolean;
  movable?: boolean;
  icons?: OperationIcons;
  closeIcon?: ReactNode;
  onTransform?: (info: {
    transform: TransformType;
    action: TransformAction;
  }) => void;
  countRender?: (current: number, total: number) => ReactNode;
  imageRender?: (
    originalNode: ReactElement,
    info: { transform: TransformType; current?: number; image: ImgInfo },
  ) => ReactNode;
  actionsRender?: (
    originalNode: ReactElement,
    info: ToolbarRenderInfoType,
  ) => ReactNode;
}
export type PopupClassNames = Partial<Record<PreviewSemanticName, string>>;
export type PopupStyles = Partial<Record<PreviewSemanticName, CSSProperties>>;
export function useTransform(
  minScale: number,
  maxScale: number,
  onTransform: InternalPreviewConfig['onTransform'],
) {
  const [transform, setTransform] = useState(initialTransform);
  const latest = useRef(initialTransform);
  const update = (patch: Partial<TransformType>, action: TransformAction) => {
    const next = { ...latest.current, ...patch };
    latest.current = next;
    setTransform(next);
    onTransform?.({ transform: { ...next }, action });
  };
  const reset = (action: TransformAction) => {
    const changed = (
      Object.keys(initialTransform) as (keyof TransformType)[]
    ).some((key) => latest.current[key] !== initialTransform[key]);
    if (changed) update(initialTransform, action);
  };
  const zoom = (
    ratio: number,
    action: TransformAction,
    image: HTMLImageElement | null,
    point?: { x: number; y: number },
    touch = false,
  ) => {
    const current = latest.current;
    const rect = image?.getBoundingClientRect();
    // Untransformed image center: the visual center minus the pan offset.
    const origin = {
      x: (rect ? rect.left + rect.width / 2 : 0) - current.x,
      y: (rect ? rect.top + rect.height / 2 : 0) - current.y,
    };
    const next = zoomTransform(
      current,
      ratio,
      minScale,
      maxScale,
      origin,
      point,
      touch,
    );
    const fits =
      (image?.offsetWidth ?? 0) <= document.documentElement.clientWidth &&
      (image?.offsetHeight ?? 0) <=
        (window.innerHeight || document.documentElement.clientHeight);
    if (ratio < 1 && next.scale === 1 && fits) {
      next.x = 0;
      next.y = 0;
    }
    update(next, action);
  };
  return { transform, latest, update, reset, zoom };
}

export interface PreviewProps {
  open: boolean;
  onClose: () => void;
  host: HTMLElement | false | null;
  prefixCls: string;
  src?: string;
  alt?: string;
  fallback?: string;
  imgProps?: ImageElementProps;
  imageInfo?: { width?: string | number; height?: string | number };
  config: InternalPreviewConfig;
  maskClosable: boolean;
  group?: {
    current: number;
    count: number;
    onChange: (next: number, prev: number) => void;
  };
  classNames?: PopupClassNames;
  styles?: PopupStyles;
}

export function Preview({
  open,
  onClose,
  host,
  prefixCls,
  src,
  alt,
  fallback,
  imgProps,
  imageInfo,
  config,
  maskClosable,
  group,
  classNames = {},
  styles = {},
}: PreviewProps) {
  const { locale } = useTaoInternalConfig();
  const {
    scaleStep = 0.5,
    minScale = 1,
    maxScale = 50,
    wheel = true,
    movable = true,
    focusTrap = true,
    closeIcon,
    zIndex,
    rootClassName,
    afterOpenChange,
    countRender,
    imageRender,
    actionsRender,
  } = config;
  const current = group?.current ?? 0;
  const count = group?.count ?? 1;
  const showSwitch = !!group && count > 1;
  const imageRef = useRef<HTMLImageElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragStart = useRef({ x: 0, y: 0, transformX: 0, transformY: 0 });
  const [moving, setMoving] = useState(false);
  const [instant, setInstant] = useState(false);
  const [failed, setFailed] = useState(false);
  const { transform, latest, update, reset, zoom } = useTransform(
    minScale,
    maxScale,
    config.onTransform,
  );
  const { rotate, scale } = transform;

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new source retries
  useEffect(() => setFailed(false), [src]);
  const previous = useRef({ current, src });
  const resetRef = useCommittedRef(reset);
  useLayoutEffect(() => {
    const prev = previous.current;
    previous.current = { current, src };
    const changed = current !== prev.current || src !== prev.src;
    if (!open || !movable || changed) {
      pointers.current.clear();
      setMoving(false);
    }
    if (!open) resetRef.current('close');
    else if (changed) {
      setInstant(true);
      resetRef.current(
        current === prev.current
          ? 'reset'
          : current < prev.current
            ? 'prev'
            : 'next',
      );
    }
  }, [open, movable, current, src, resetRef]);
  useEffect(() => {
    if (instant) setInstant(false);
  }, [instant]);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open === wasOpen.current) return;
    wasOpen.current = open;
    afterOpenChange?.(open);
  }, [open, afterOpenChange]);

  const onActive = (offset: number) => {
    const next = current + offset;
    if (!group || next < 0 || next > count - 1) return;
    group.onChange(next, current);
  };

  const actions: PreviewActions = {
    onActive,
    onFlipY: () => update({ flipY: !latest.current.flipY }, 'flipY'),
    onFlipX: () => update({ flipX: !latest.current.flipX }, 'flipX'),
    onRotateLeft: () =>
      update({ rotate: latest.current.rotate - 90 }, 'rotateLeft'),
    onRotateRight: () =>
      update({ rotate: latest.current.rotate + 90 }, 'rotateRight'),
    onZoomOut: () => zoom(1 / (1 + scaleStep), 'zoomOut', imageRef.current),
    onZoomIn: () => zoom(1 + scaleStep, 'zoomIn', imageRef.current),
    onClose,
    onReset: () => reset('reset'),
  };

  const finishGesture = () => {
    const image = imageRef.current;
    const { scale: s, rotate: r, x, y } = latest.current;
    if (s < minScale) {
      update({ x: 0, y: 0, scale: minScale }, 'touchZoom');
      return;
    }
    if (
      !image ||
      (x === dragStart.current.transformX && y === dragStart.current.transformY)
    )
      return;
    const rect = image.getBoundingClientRect();
    const width = image.offsetWidth * s;
    const height = image.offsetHeight * s;
    const sideways = r % 180 !== 0;
    const fix = reboundTransform(
      sideways ? height : width,
      sideways ? width : height,
      rect.left,
      rect.top,
      document.documentElement.clientWidth,
      window.innerHeight || document.documentElement.clientHeight,
    );
    update(fix, 'dragRebound');
  };
  const pointerHandlers = {
    onPointerDown(event: PointerEvent<HTMLImageElement>) {
      if (!open || !movable || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      event.currentTarget.setPointerCapture?.(event.pointerId);
      pointers.current.set(event.pointerId, {
        x: event.clientX,
        y: event.clientY,
      });
      const { x, y } = latest.current;
      dragStart.current = {
        x: event.clientX - x,
        y: event.clientY - y,
        transformX: x,
        transformY: y,
      };
      setMoving(true);
    },
    onPointerMove(event: PointerEvent<HTMLImageElement>) {
      const previous = pointers.current.get(event.pointerId);
      if (!open || !previous) return;
      const point = { x: event.clientX, y: event.clientY };
      const other = [...pointers.current].find(
        ([id]) => id !== event.pointerId,
      )?.[1];
      if (other) {
        const before = Math.hypot(previous.x - other.x, previous.y - other.y);
        const after = Math.hypot(point.x - other.x, point.y - other.y);
        pointers.current.set(event.pointerId, point);
        if (before > 0)
          zoom(
            after / before,
            'touchZoom',
            imageRef.current,
            { x: (point.x + other.x) / 2, y: (point.y + other.y) / 2 },
            true,
          );
        return;
      }
      pointers.current.set(event.pointerId, point);
      update(
        { x: point.x - dragStart.current.x, y: point.y - dragStart.current.y },
        'move',
      );
    },
    onPointerUp(event: PointerEvent<HTMLImageElement>) {
      if (!pointers.current.delete(event.pointerId)) return;
      const [rest] = [...pointers.current.values()];
      if (rest) {
        const { x, y } = latest.current;
        dragStart.current = {
          x: rest.x - x,
          y: rest.y - y,
          transformX: x,
          transformY: y,
        };
        return;
      }
      setMoving(false);
      if (open) finishGesture();
    },
  };

  const imageInfoValue: ImgInfo = {
    url: src ?? '',
    alt: alt ?? '',
    width: imageInfo?.width ?? '',
    height: imageInfo?.height ?? '',
  };
  const imageNode = (
    <img
      {...imgProps}
      ref={imageRef}
      data-tao-image-preview-img=""
      className={`${prefixCls}-img`}
      alt={alt}
      src={failed && fallback ? fallback : src}
      onError={() => setFailed(true)}
      style={{
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0) scale3d(${transform.flipX ? '-' : ''}${scale}, ${transform.flipY ? '-' : ''}${scale}, 1) rotate(${rotate}deg)`,
        transitionDuration: instant || moving ? '0s' : undefined,
      }}
      onWheel={(event) => {
        if (!open || !wheel || event.deltaY === 0) return;
        const ratio = 1 + Math.min(Math.abs(event.deltaY / 100), 1) * scaleStep;
        zoom(event.deltaY > 0 ? 1 / ratio : ratio, 'wheel', imageRef.current, {
          x: event.clientX,
          y: event.clientY,
        });
      }}
      onDoubleClick={(event) => {
        if (!open) return;
        if (latest.current.scale !== 1)
          update({ x: 0, y: 0, scale: 1 }, 'doubleClick');
        else
          zoom(1 + scaleStep, 'doubleClick', imageRef.current, {
            x: event.clientX,
            y: event.clientY,
          });
      }}
      {...pointerHandlers}
      onPointerCancel={pointerHandlers.onPointerUp}
      onLostPointerCapture={pointerHandlers.onPointerUp}
    />
  );

  const icons: OperationIcons = {
    close: <ImageControlIcon name="close" label={locale.close} />,
    prev: <ImageControlIcon name="prev" label={locale.previous} />,
    next: <ImageControlIcon name="next" label={locale.next} />,
    rotateLeft: <ImageControlIcon name="rotateLeft" />,
    rotateRight: <ImageControlIcon name="rotateRight" />,
    zoomIn: <ImageControlIcon name="zoomIn" />,
    zoomOut: <ImageControlIcon name="zoomOut" />,
    flipX: <ImageControlIcon name="flipX" />,
    flipY: <ImageControlIcon name="flipY" />,
    ...config.icons,
  };
  const action = (
    type: string,
    label: string,
    icon: ReactNode,
    onClick: () => void,
    disabled = false,
  ) => (
    <button
      type="button"
      key={type}
      data-tao-image-preview-action={type}
      className={cx(
        `${prefixCls}-actions-action`,
        `${prefixCls}-actions-action-${type}`,
        disabled && `${prefixCls}-actions-action-disabled`,
      )}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
    >
      {icon}
    </button>
  );
  const { messages } = locale;
  const toolbarIcons = {
    prevIcon: showSwitch
      ? action(
          'prev',
          locale.previous,
          icons.prev ?? icons.left,
          () => onActive(-1),
          current === 0,
        )
      : undefined,
    nextIcon: showSwitch
      ? action(
          'next',
          locale.next,
          icons.next ?? icons.right,
          () => onActive(1),
          current === count - 1,
        )
      : undefined,
    flipYIcon: action('flipY', messages.flipY, icons.flipY, actions.onFlipY),
    flipXIcon: action('flipX', messages.flipX, icons.flipX, actions.onFlipX),
    rotateLeftIcon: action(
      'rotateLeft',
      messages.rotateLeft,
      icons.rotateLeft,
      actions.onRotateLeft,
    ),
    rotateRightIcon: action(
      'rotateRight',
      messages.rotateRight,
      icons.rotateRight,
      actions.onRotateRight,
    ),
    zoomOutIcon: action(
      'zoomOut',
      messages.zoomOut,
      icons.zoomOut,
      actions.onZoomOut,
      scale <= minScale,
    ),
    zoomInIcon: action(
      'zoomIn',
      messages.zoomIn,
      icons.zoomIn,
      actions.onZoomIn,
      scale === maxScale,
    ),
  };
  const actionsNode = (
    <div
      data-tao-image-preview-actions=""
      className={cx(`${prefixCls}-actions`, classNames.actions)}
      style={styles.actions}
    >
      {toolbarIcons.flipYIcon}
      {toolbarIcons.flipXIcon}
      {toolbarIcons.rotateLeftIcon}
      {toolbarIcons.rotateRightIcon}
      {toolbarIcons.zoomOutIcon}
      {toolbarIcons.zoomInIcon}
    </div>
  );
  const switchButton = (direction: 'prev' | 'next') => {
    const disabled =
      direction === 'prev' ? current === 0 : current === count - 1;
    return (
      <button
        type="button"
        data-tao-image-preview-switch={direction}
        className={cx(
          `${prefixCls}-switch`,
          `${prefixCls}-switch-${direction}`,
          disabled && `${prefixCls}-switch-disabled`,
        )}
        onClick={() => onActive(direction === 'prev' ? -1 : 1)}
        disabled={disabled}
      >
        {direction === 'prev'
          ? (icons.prev ?? icons.left)
          : (icons.next ?? icons.right)}
      </button>
    );
  };

  const maskProps = {
    'data-tao-image-preview-mask': '',
    className: cx(`${prefixCls}-mask`, classNames.mask),
    style: styles.mask,
    onClick: maskClosable ? onClose : undefined,
  };
  const content = (
    <Dialog.Content
      ref={contentRef}
      data-tao-image-preview=""
      data-tao-movable={movable || undefined}
      data-tao-moving={moving || undefined}
      className={cx(
        prefixCls,
        rootClassName,
        classNames.root,
        movable && `${prefixCls}-movable`,
        moving && `${prefixCls}-moving`,
      )}
      style={{ ...styles.root, ...(zIndex ? { zIndex } : {}) }}
      aria-modal={true}
      aria-label={alt}
      aria-labelledby={undefined}
      aria-describedby={undefined}
      onKeyDown={(event) => {
        if (
          !open ||
          !showSwitch ||
          event.defaultPrevented ||
          event.altKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.shiftKey ||
          event.nativeEvent.isComposing
        )
          return;
        if (
          (event.target as Element).closest(
            'input, textarea, select, [contenteditable], [role="slider"]',
          )
        )
          return;
        if (event.key === 'ArrowLeft') onActive(-1);
        else if (event.key === 'ArrowRight') onActive(1);
      }}
      onOpenAutoFocus={(event) => {
        restoreFocus.current = document.activeElement as HTMLElement | null;
        event.preventDefault();
        contentRef.current?.focus();
      }}
      onCloseAutoFocus={(event) => {
        event.preventDefault();
        restoreFocus.current?.focus();
        restoreFocus.current = null;
      }}
      onPointerDownOutside={(event) => event.preventDefault()}
      onInteractOutside={(event) => event.preventDefault()}
    >
      <Dialog.Title style={{ display: 'none' }} />
      {/* The modal Overlay owns Radix's scroll lock; it stays mounted while the
          preview fades out. Non-modal previews use a plain mask. */}
      {focusTrap ? (
        <Dialog.Overlay forceMount {...maskProps} />
      ) : (
        <div {...maskProps} />
      )}
      <div
        data-tao-image-preview-body=""
        className={cx(`${prefixCls}-body`, classNames.body)}
        style={styles.body}
      >
        {imageRender
          ? imageRender(imageNode, {
              transform: { ...transform },
              image: imageInfoValue,
              ...(group ? { current } : {}),
            })
          : imageNode}
      </div>
      {closeIcon !== false && closeIcon !== null && (
        <button
          type="button"
          data-tao-image-preview-close=""
          className={cx(`${prefixCls}-close`, classNames.close)}
          style={styles.close}
          onClick={onClose}
        >
          {closeIcon === true || closeIcon === undefined
            ? icons.close
            : closeIcon}
        </button>
      )}
      {showSwitch && (
        <>
          {switchButton('prev')}
          {switchButton('next')}
        </>
      )}
      <div
        data-tao-image-preview-footer=""
        className={cx(`${prefixCls}-footer`, classNames.footer)}
        style={styles.footer}
      >
        {group && count >= 1 && (
          <div
            data-tao-image-preview-progress=""
            className={`${prefixCls}-progress`}
          >
            {countRender ? (
              countRender(current + 1, count)
            ) : (
              <bdi>{`${current + 1} / ${count}`}</bdi>
            )}
          </div>
        )}
        {actionsRender
          ? actionsRender(actionsNode, {
              icons: toolbarIcons,
              actions,
              transform: { ...transform },
              current,
              total: count,
              image: imageInfoValue,
            })
          : actionsNode}
      </div>
    </Dialog.Content>
  );
  return (
    <Dialog.Root
      open={open && host !== null}
      modal={focusTrap}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      {host === false ? (
        content
      ) : host ? (
        <Dialog.Portal container={host}>{content}</Dialog.Portal>
      ) : null}
    </Dialog.Root>
  );
}
