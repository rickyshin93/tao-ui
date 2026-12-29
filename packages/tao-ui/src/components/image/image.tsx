import {
  type CSSProperties,
  createContext,
  type ImgHTMLAttributes,
  isValidElement,
  type KeyboardEvent,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
  type SyntheticEvent,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useTaoInternalConfig } from '../../provider/tao-provider';
import { formatLocalePercent } from '../../utils/intl-format';
import { useCommittedRef } from '../../utils/refs';
import { cx } from '../../utils/semantic';
import {
  COMMON_PROPS,
  type GetContainer,
  type ImageElementProps,
  type ImgInfo,
  type InternalPreviewConfig,
  type OperationIcons,
  type PopupClassNames,
  type PopupStyles,
  Preview,
  type ToolbarRenderInfoType,
} from './image-preview';
import type { TransformType } from './image-transform';
import './image.css';

interface CoverConfig {
  coverNode?: ReactNode;
  placement?: 'top' | 'bottom' | 'center';
}
interface BasePreviewConfig extends Omit<InternalPreviewConfig, 'countRender'> {
  cover?: ReactNode | CoverConfig;
  imageRender?: (
    originalNode: ReactElement,
    info: { transform: TransformType; image: ImgInfo },
  ) => ReactNode;
  actionsRender?: (
    originalNode: ReactElement,
    info: Omit<ToolbarRenderInfoType, 'current' | 'total'>,
  ) => ReactNode;
  onOpenChange?: (open: boolean) => void;
}
interface BaseGroupPreviewConfig
  extends Omit<InternalPreviewConfig, 'imageRender'> {
  current?: number;
  imageRender?: (
    originalNode: ReactElement,
    info: { transform: TransformType; current: number; image: ImgInfo },
  ) => ReactNode;
  onOpenChange?: (value: boolean, info: { current: number }) => void;
  onChange?: (current: number, prevCurrent: number) => void;
}

export type ImageSemanticPart =
  | 'root'
  | 'image'
  | 'cover'
  | 'popup.root'
  | 'popup.mask'
  | 'popup.body'
  | 'popup.footer'
  | 'popup.actions'
  | 'popup.close'
  | 'placeholder.progress.root'
  | 'placeholder.progress.content'
  | 'placeholder.progress.rail'
  | 'placeholder.progress.indicator';
export type ProgressClassNames = Partial<
  Record<'root' | 'content' | 'rail' | 'indicator', string>
>;
export type ProgressStyles = Partial<
  Record<keyof ProgressClassNames, CSSProperties>
>;
export type ImageSemanticType = {
  classNames?: Partial<Record<'root' | 'image' | 'cover', string>> & {
    popup?: PopupClassNames;
    placeholder?: { progress?: ProgressClassNames };
  };
  styles?: Partial<Record<'root' | 'image' | 'cover', CSSProperties>> & {
    popup?: PopupStyles;
    placeholder?: { progress?: ProgressStyles };
  };
};
type ImageMask =
  boolean | { enabled?: boolean; blur?: boolean; closable?: boolean };
export type DeprecatedPreviewConfig = {
  visible?: boolean;
  rootClassName?: string;
  forceRender?: boolean;
  destroyOnClose?: boolean;
  toolbarRender?: BasePreviewConfig['actionsRender'];
};
export type PreviewConfig = Omit<BasePreviewConfig, 'maskClosable'> &
  DeprecatedPreviewConfig & {
    onVisibleChange?: (visible: boolean, prevVisible: boolean) => void;
    maskClassName?: string;
    mask?: ImageMask | ReactNode;
  };
export type GroupPreviewConfig = Omit<
  BaseGroupPreviewConfig,
  'maskClosable' | 'toolbarRender'
> &
  Omit<DeprecatedPreviewConfig, 'toolbarRender'> & {
    toolbarRender?: BaseGroupPreviewConfig['actionsRender'];
    onVisibleChange?: (
      visible: boolean,
      prevVisible: boolean,
      current: number,
    ) => void;
    mask?: ImageMask;
  };
export interface ImageProgressConfig {
  percent?: number;
  render?: (progress: ReactNode, percent: number) => ReactNode;
}
export type PlaceholderType =
  ReactNode | { progress?: boolean | ImageProgressConfig };
export interface ImageProps
  extends Omit<
    ImgHTMLAttributes<HTMLImageElement>,
    'placeholder' | 'onClick' | 'onKeyDown'
  > {
  prefixCls?: string;
  previewPrefixCls?: string;
  rootClassName?: string;
  src?: string;
  fallback?: string;
  onClick?: (event: MouseEvent<HTMLDivElement>) => void;
  onError?: (event: SyntheticEvent<HTMLImageElement, Event>) => void;
  onKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  preview?: boolean | PreviewConfig;
  wrapperStyle?: CSSProperties;
  classNames?:
    | ImageSemanticType['classNames']
    | ((info: { props: ImageProps }) => ImageSemanticType['classNames']);
  styles?:
    | ImageSemanticType['styles']
    | ((info: { props: ImageProps }) => ImageSemanticType['styles']);
  placeholder?: PlaceholderType;
}
export interface PreviewGroupProps {
  previewPrefixCls?: string;
  icons?: OperationIcons;
  items?: (string | ImageElementProps)[];
  fallback?: string;
  children?: ReactNode;
  preview?: boolean | GroupPreviewConfig;
  classNames?:
    | ImageSemanticType['classNames']
    | ((info: { props: ImageProps }) => ImageSemanticType['classNames']);
  styles?:
    | ImageSemanticType['styles']
    | ((info: { props: ImageProps }) => ImageSemanticType['styles']);
}

type GroupItem = { data: ImageElementProps; canPreview: boolean };
interface GroupApi {
  disabled: boolean;
  register: (id: string, item: GroupItem) => () => void;
  open: (id: string, src: string | undefined) => void;
}
const GroupContext = createContext<GroupApi | null>(null);

/** A host div carrying the provider theme, created on first open. */
function usePreviewHost(
  getContainer: GetContainer | undefined,
  open: boolean,
  disabled: boolean,
) {
  const { tokenStyle, mode, compact } = useTaoInternalConfig();
  const [host, setHost] = useState<HTMLElement | null>(null);
  const hostRef = useRef<HTMLElement | null>(null);
  const inactive = disabled || getContainer === false;
  useLayoutEffect(() => {
    const previous = hostRef.current;
    if (inactive || (!open && !previous)) {
      if (inactive && previous) {
        previous.remove();
        hostRef.current = null;
        setHost(null);
      }
      return;
    }
    const target =
      typeof getContainer === 'function'
        ? getContainer()
        : typeof getContainer === 'string'
          ? document.querySelector(getContainer)
          : (getContainer ?? document.body);
    if (previous && previous.parentNode === target) return;
    previous?.remove();
    const next = target?.ownerDocument.createElement('div') ?? null;
    if (next) {
      next.dataset.taoImagePopup = '';
      next.dataset.taoProvider = '';
      target?.appendChild(next);
    }
    hostRef.current = next;
    setHost(next);
  });
  useLayoutEffect(() => {
    if (!host) return;
    if (mode === 'light') delete host.dataset.taoTheme;
    else host.dataset.taoTheme = mode;
    if (compact) host.dataset.taoDensity = 'compact';
    else delete host.dataset.taoDensity;
    host.removeAttribute('style');
    for (const [key, value] of Object.entries(tokenStyle ?? {}))
      host.style.setProperty(key, String(value));
  }, [host, tokenStyle, mode, compact]);
  useEffect(
    () => () => {
      hostRef.current?.remove();
      hostRef.current = null;
    },
    [],
  );
  if (disabled) return null;
  return getContainer === false ? false : host;
}

function resolveMask(mask: PreviewConfig['mask']) {
  const iterable =
    mask !== null && typeof mask === 'object' && Symbol.iterator in mask
      ? (mask as Iterable<ReactNode>)
      : undefined;
  const cover =
    typeof mask === 'string' || typeof mask === 'number' || isValidElement(mask)
      ? mask
      : iterable;
  const config =
    typeof mask === 'object' &&
    mask !== null &&
    !isValidElement(mask) &&
    !iterable
      ? (mask as Exclude<ImageMask, boolean>)
      : undefined;
  return {
    cover,
    hidden: mask === false || config?.enabled === false,
    blur: config?.blur,
    closable: config?.closable ?? true,
  };
}

function resolveSemantics<T extends ImageProps | PreviewGroupProps>(
  props: T,
  info: ImageProps,
) {
  const { classNames, styles } = props;
  return {
    classes:
      typeof classNames === 'function'
        ? classNames({ props: info })
        : classNames,
    css: typeof styles === 'function' ? styles({ props: info }) : styles,
  };
}

function popupStyles(
  css: ImageSemanticType['styles'],
  tokenStyle: CSSProperties | undefined,
  mask: ReturnType<typeof resolveMask>,
): PopupStyles {
  return {
    ...css?.popup,
    root: { ...tokenStyle, ...css?.popup?.root },
    mask: {
      ...(mask.hidden ? { background: 'transparent' } : {}),
      ...(mask.blur ? { backdropFilter: 'blur(4px)' } : {}),
      ...css?.popup?.mask,
    },
  };
}

function ImageProgress({
  props,
  progress,
  placeholder,
}: {
  props: ImageProps;
  progress?: ImageProgressConfig;
  placeholder?: ReactNode;
}) {
  const { classes, css: styles } = resolveSemantics(props, props);
  const { tokenStyle, locale } = useTaoInternalConfig();
  const cn = classes?.placeholder?.progress;
  const st = styles?.placeholder?.progress;
  const hasPercent =
    typeof progress?.percent === 'number' && Number.isFinite(progress.percent);
  const percent = hasPercent
    ? Math.max(0, Math.min(100, Math.round(progress.percent!)))
    : 0;
  const percentText = formatLocalePercent(percent / 100, locale.numberLocale);
  const progressAria = {
    'aria-labelledby': props['aria-labelledby'],
    'aria-describedby': props['aria-describedby'],
    ...(hasPercent
      ? {
          role: 'progressbar' as const,
          'aria-valuemin': 0,
          'aria-valuemax': 100,
          'aria-valuenow': percent,
          'aria-label': props['aria-label'] ?? (props.alt || percentText),
        }
      : {
          role: 'status' as const,
          'aria-label':
            props['aria-label'] ?? (props.alt || locale.messages.loading),
          'aria-busy': true,
        }),
  };
  const bar = hasPercent ? (
    <div data-tao-image-progress-rail="" className={cn?.rail} style={st?.rail}>
      <span style={{ transform: `scaleX(${percent / 100})` }} />
    </div>
  ) : null;
  return (
    <div
      data-tao-image-progress=""
      className={cx(
        classes?.root,
        cn?.root,
        props.rootClassName,
        props.className,
      )}
      style={{
        ...tokenStyle,
        width: props.width,
        height: props.height,
        ...props.wrapperStyle,
        ...styles?.root,
        ...props.style,
        ...st?.root,
      }}
      {...progressAria}
    >
      <div
        data-tao-image-progress-content=""
        className={cn?.content}
        style={st?.content}
      >
        {placeholder ??
          (progress?.render ? (
            progress.render(bar, percent)
          ) : (
            <>
              {bar}
              {hasPercent && (
                <span className={cn?.indicator} style={st?.indicator}>
                  {percentText}
                </span>
              )}
            </>
          ))}
      </div>
    </div>
  );
}

function ImageBase(props: ImageProps) {
  const { tokenStyle } = useTaoInternalConfig();
  const group = useContext(GroupContext);
  const id = useId();
  const [internalOpen, setInternalOpen] = useState(false);
  const {
    preview,
    wrapperStyle: _wrapperStyle,
    classNames: _classNames,
    styles: _styles,
    placeholder,
    prefixCls = 'tao-image',
    previewPrefixCls = 'tao-image-preview',
    rootClassName,
    className,
    style,
    width,
    height,
    src,
    alt,
    fallback,
    onClick,
    onError,
    onKeyDown,
    ...rest
  } = props;
  const { classes, css } = resolveSemantics(props, props);
  const raw = typeof preview === 'object' ? preview : {};
  const isProgressConfig =
    placeholder !== null &&
    typeof placeholder === 'object' &&
    !isValidElement(placeholder) &&
    'progress' in placeholder;
  const progress = isProgressConfig ? placeholder.progress : undefined;
  const showPlaceholder =
    !!progress ||
    (!src && (!!placeholder || placeholder === 0) && !isProgressConfig);
  const canPreview = !showPlaceholder && preview !== false && !group?.disabled;
  const controlledOpen = raw.open ?? raw.visible;
  const open = canPreview && (controlledOpen ?? internalOpen);
  const host = usePreviewHost(raw.getContainer, open, !canPreview || !!group);
  useEffect(() => {
    if (!canPreview || controlledOpen !== undefined) setInternalOpen(false);
  }, [canPreview, controlledOpen]);

  // Image status: a custom placeholder shows until load; errors swap in the fallback.
  const customPlaceholder =
    !isProgressConfig && !!placeholder && placeholder !== true;
  const [status, setStatus] = useState<'loading' | 'normal' | 'error'>(
    customPlaceholder ? 'loading' : 'normal',
  );
  const statusSrc = useRef(src);
  useEffect(() => {
    if (statusSrc.current === src) return;
    statusSrc.current = src;
    setStatus(customPlaceholder ? 'loading' : 'normal');
  }, [src, customPlaceholder]);

  const commonProps = Object.fromEntries(
    COMMON_PROPS.flatMap((key) =>
      props[key] === undefined ? [] : [[key, props[key]]],
    ),
  ) as ImageElementProps;
  const previewSrc = raw.src ?? src;
  const registerData = {
    data: { ...commonProps, src: previewSrc },
    canPreview,
  };
  const registerKey = JSON.stringify(registerData);
  const latestRegister = useRef(registerData);
  latestRegister.current = registerData;
  const register = group?.register;
  // Register on mount and refresh in place so the group keeps mount order.
  useEffect(() => register?.(id, latestRegister.current), [register, id]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: registerKey tracks the data
  useEffect(() => {
    register?.(id, latestRegister.current);
  }, [registerKey]);

  if (showPlaceholder)
    return (
      <ImageProgress
        props={props}
        progress={progress === true ? {} : progress || undefined}
        placeholder={isProgressConfig ? undefined : (placeholder as ReactNode)}
      />
    );

  const mask = resolveMask(raw.mask);
  const cover = raw.cover ?? mask.cover ?? <span aria-hidden="true">⌕</span>;
  const coverConfig =
    cover !== null &&
    typeof cover === 'object' &&
    !isValidElement(cover) &&
    !(Symbol.iterator in cover)
      ? (cover as CoverConfig)
      : undefined;
  const coverPlacement = coverConfig?.placement ?? 'center';
  const coverNode = coverConfig ? coverConfig.coverNode : (cover as ReactNode);
  const setOpen = (next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    if (raw.onOpenChange) raw.onOpenChange(next);
    else raw.onVisibleChange?.(next, !next);
  };
  const trigger = () => {
    if (group) group.open(id, previewSrc);
    else setOpen(true);
  };
  const domProps = Object.fromEntries(
    Object.entries(rest).filter(
      ([key]) => !(COMMON_PROPS as readonly string[]).includes(key),
    ),
  );
  return (
    <span data-tao-image-inline="">
      {/* biome-ignore lint/a11y/noStaticElementInteractions: role is button whenever it is interactive */}
      {/* biome-ignore lint/a11y/useAriaPropsSupportedByRole: role is button whenever it is labelled */}
      <div
        {...domProps}
        data-tao-image=""
        data-tao-status={status === 'error' ? 'error' : undefined}
        className={cx(
          prefixCls,
          rootClassName,
          classes?.root,
          status === 'error' && `${prefixCls}-error`,
        )}
        role={canPreview ? 'button' : (domProps.role as string | undefined)}
        tabIndex={
          canPreview && rest.tabIndex == null ? 0 : (rest.tabIndex as number)
        }
        aria-label={
          canPreview ? (rest['aria-label'] ?? alt) : rest['aria-label']
        }
        style={{ width, height, ...tokenStyle, ..._wrapperStyle, ...css?.root }}
        onClick={(event) => {
          if (canPreview) trigger();
          onClick?.(event);
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (!canPreview || (event.key !== 'Enter' && event.key !== ' '))
            return;
          event.preventDefault();
          trigger();
        }}
      >
        <img
          {...commonProps}
          alt={alt}
          ref={(image) => {
            if (
              status === 'loading' &&
              image?.complete &&
              (image.naturalWidth || image.naturalHeight)
            )
              setStatus('normal');
          }}
          className={cx(
            `${prefixCls}-img`,
            placeholder === true && `${prefixCls}-img-placeholder`,
            classes?.image,
            className,
          )}
          style={{ height, ...css?.image, ...style }}
          src={status === 'error' && fallback ? fallback : src}
          width={width}
          height={height}
          onLoad={() => {
            if (status !== 'error') setStatus('normal');
          }}
          onError={(event) => {
            setStatus('error');
            onError?.(event);
          }}
        />
        {status === 'loading' && (
          <div
            aria-hidden="true"
            data-tao-image-placeholder=""
            className={`${prefixCls}-placeholder`}
          >
            {placeholder as ReactNode}
          </div>
        )}
        {canPreview && cover !== false && (
          <div
            data-tao-image-cover={coverPlacement}
            className={cx(
              `${prefixCls}-cover`,
              classes?.cover,
              raw.maskClassName,
              `${prefixCls}-cover-${coverPlacement}`,
            )}
            style={{
              display: style?.display === 'none' ? 'none' : undefined,
              ...css?.cover,
            }}
          >
            {coverNode}
          </div>
        )}
      </div>
      {canPreview && !group && (
        <Preview
          open={open}
          onClose={() => setOpen(false)}
          host={host}
          prefixCls={previewPrefixCls}
          src={previewSrc}
          alt={alt}
          fallback={fallback}
          imgProps={commonProps}
          imageInfo={{ width, height }}
          config={{
            ...raw,
            rootClassName: cx(raw.rootClassName, rootClassName),
            actionsRender: (raw.actionsRender ??
              raw.toolbarRender) as InternalPreviewConfig['actionsRender'],
            imageRender:
              raw.imageRender as InternalPreviewConfig['imageRender'],
          }}
          maskClosable={mask.closable}
          classNames={classes?.popup}
          styles={popupStyles(css, tokenStyle, mask)}
        />
      )}
    </span>
  );
}

export function ImagePreviewGroup(props: PreviewGroupProps) {
  const { tokenStyle } = useTaoInternalConfig();
  const {
    preview,
    children,
    items,
    fallback,
    previewPrefixCls = 'tao-image-preview',
  } = props;
  const { classes, css } = resolveSemantics(props, props as ImageProps);
  const raw = typeof preview === 'object' ? preview : {};
  const disabled = preview === false;
  const [registered, setRegistered] = useState<Record<string, GroupItem>>({});
  const merged: ImageElementProps[] = items
    ? items.map((item) => (typeof item === 'string' ? { src: item } : item))
    : Object.values(registered).flatMap((item) =>
        item.canPreview ? [item.data] : [],
      );
  const ids = items
    ? []
    : Object.keys(registered).filter((key) => registered[key].canPreview);
  const [internalCurrent, setInternalCurrent] = useState(0);
  const lastIndex = Math.max(0, merged.length - 1);
  const current = Math.min(
    lastIndex,
    Math.max(0, raw.current ?? internalCurrent),
  );
  if (internalCurrent > lastIndex) setInternalCurrent(lastIndex);
  const [internalOpen, setInternalOpen] = useState(false);
  const controlledOpen = raw.open ?? raw.visible;
  const unavailable = disabled || merged.length === 0;
  const open = !unavailable && (controlledOpen ?? internalOpen);
  const keepIndex = useRef(false);
  const host = usePreviewHost(raw.getContainer, open, unavailable);

  useEffect(() => {
    if (unavailable || controlledOpen !== undefined) setInternalOpen(false);
  }, [unavailable, controlledOpen]);
  useEffect(() => {
    if (!open) keepIndex.current = false;
    else if (!keepIndex.current) setInternalCurrent(0);
  }, [open]);

  const setOpen = (next: boolean, index = current) => {
    if (next === open) return;
    if (controlledOpen === undefined) setInternalOpen(next);
    if (raw.onOpenChange) raw.onOpenChange(next, { current: index });
    else raw.onVisibleChange?.(next, !next, index);
  };
  const latest = useCommittedRef({ items, merged, ids, setOpen });
  const [api] = useState<Omit<GroupApi, 'disabled'>>(() => ({
    register: (id, item) => {
      // Keys are kept in mount order by stable sequence ids.
      setRegistered((previous) => ({ ...previous, [id]: item }));
      return () => setRegistered(({ [id]: _removed, ...others }) => others);
    },
    open: (id, src) => {
      const state = latest.current;
      if (!state.merged.length) return;
      const index = state.items
        ? state.merged.findIndex((item) => item.src === src)
        : state.ids.indexOf(id);
      const next = Math.max(index, 0);
      keepIndex.current = true;
      setInternalCurrent(next);
      state.setOpen(true, next);
    },
  }));
  const triggersDisabled = disabled || items?.length === 0;
  const context = useMemo(
    () => ({ ...api, disabled: triggersDisabled }),
    [api, triggersDisabled],
  );
  const { src, alt, ...imgProps } = merged[current] ?? {};
  const mask = resolveMask(raw.mask);
  return (
    <span data-tao-image-group="">
      <GroupContext.Provider value={context}>{children}</GroupContext.Provider>
      {!disabled && (
        <Preview
          open={open}
          onClose={() => setOpen(false)}
          host={host}
          prefixCls={previewPrefixCls}
          src={src}
          alt={raw.alt ?? alt}
          fallback={fallback}
          imgProps={imgProps}
          config={{
            ...raw,
            icons: { ...props.icons, ...raw.icons },
            actionsRender: raw.actionsRender ?? raw.toolbarRender,
            imageRender:
              raw.imageRender as InternalPreviewConfig['imageRender'],
          }}
          maskClosable={mask.closable}
          group={{
            current,
            count: merged.length,
            onChange: (next, prev) => {
              setInternalCurrent(next);
              raw.onChange?.(next, prev);
            },
          }}
          classNames={classes?.popup}
          styles={popupStyles(css, tokenStyle, mask)}
        />
      )}
    </span>
  );
}
export const Image = Object.assign(ImageBase, {
  PreviewGroup: ImagePreviewGroup,
});
