import {
  type CanvasHTMLAttributes,
  type CSSProperties,
  forwardRef,
  type HTMLAttributes,
  type ReactNode,
  type SVGAttributes,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { enUS } from '../../provider/locale';
import { useTaoInternalConfig } from '../../provider/tao-provider';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import { Button } from '../button/button';
import { Spinner } from '../spinner/spinner';
import { type ErrorCorrectionLevel, encodeQr } from './qrcodegen';
import './qr-code.css';

export interface QRProps {
  /** Value to encode; an array encodes each string as its own segment. */
  value: string | string[];
  /** Raise the error correction level when it does not grow the symbol. @default true */
  boostLevel?: boolean;
  /** Rendered size in pixels. @default 128 */
  size?: number;
  /** Error correction level. @default 'L' */
  level?: ErrorCorrectionLevel;
  bgColor?: string;
  fgColor?: string;
  style?: CSSProperties;
  /** @deprecated Use `marginSize` instead. */
  includeMargin?: boolean;
  /** Quiet-zone width in modules. @default 0 */
  marginSize?: number;
  imageSettings?: {
    src: string;
    height: number;
    width: number;
    /** Clear the modules covered by the image. */
    excavate: boolean;
    x?: number;
    y?: number;
    opacity?: number;
    crossOrigin?: 'anonymous' | 'use-credentials' | '' | undefined;
  };
  title?: string;
  /** Minimum symbol version (1-40). @default 1 */
  minVersion?: number;
}
export type ImageSettings = QRProps['imageSettings'];
export type QRPropsCanvas = QRProps & CanvasHTMLAttributes<HTMLCanvasElement>;
export type QRPropsSvg = QRProps & SVGAttributes<SVGSVGElement>;
export type QRStatus = 'active' | 'expired' | 'loading' | 'scanned';
export type QRCodeSemanticPart = 'root' | 'cover';
export interface StatusRenderInfo {
  status: Exclude<QRStatus, 'active'>;
  locale: { expired: string; refresh: string; scanned: string };
  onRefresh?: () => void;
}
type SemanticValue<Value> = Value | ((info: { props: QRCodeProps }) => Value);
export interface QRCodeProps
  extends Omit<
      QRProps,
      'fgColor' | 'imageSettings' | 'includeMargin' | 'level' | 'minVersion'
    >,
    HTMLAttributes<HTMLDivElement> {
  type?: 'canvas' | 'svg';
  rootClassName?: string;
  prefixCls?: string;
  icon?: string;
  iconSize?: number | { width: number; height: number };
  bordered?: boolean;
  errorLevel?: 'L' | 'M' | 'Q' | 'H';
  status?: QRStatus;
  onRefresh?: () => void;
  statusRender?: (info: StatusRenderInfo) => ReactNode;
  classNames?: SemanticValue<SemanticClassNames<QRCodeSemanticPart>>;
  styles?: SemanticValue<SemanticStyles<QRCodeSemanticPart>>;
}
export interface QRCodeRef {
  nativeElement: HTMLDivElement;
}

type QrRenderProps = Required<
  Pick<QRProps, 'size' | 'level' | 'fgColor' | 'bgColor'>
> &
  Pick<
    QRProps,
    'value' | 'marginSize' | 'boostLevel' | 'title' | 'imageSettings'
  > & {
    'aria-label'?: string;
    'aria-labelledby'?: string;
    'aria-describedby'?: string;
  };

type Modules = boolean[][];

// Path and image geometry follow qrcode.react (ISC, see THIRD_PARTY_NOTICES.md)
// so the output matches the previous rc engine module for module.
/** One SVG path of horizontal dark runs per row. */
function modulesToPath(modules: Modules, margin: number): string {
  const ops: string[] = [];
  modules.forEach((row, y) => {
    let start: number | null = null;
    row.forEach((cell, x) => {
      if (!cell && start !== null) {
        ops.push(
          `M${start + margin} ${y + margin}h${x - start}v1H${start + margin}z`,
        );
        start = null;
        return;
      }
      if (x === row.length - 1) {
        if (!cell) return;
        if (start === null)
          ops.push(`M${x + margin},${y + margin} h1v1H${x + margin}z`);
        else
          ops.push(
            `M${start + margin},${y + margin} h${x + 1 - start}v1H${start + margin}z`,
          );
        return;
      }
      if (cell && start === null) start = x;
    });
  });
  return ops.join('');
}

function useQrModel({
  value,
  level,
  boostLevel,
  marginSize,
  size,
  imageSettings,
}: QrRenderProps) {
  const valueKey = JSON.stringify(value);
  // biome-ignore lint/correctness/useExhaustiveDependencies: valueKey tracks array contents
  const modules = useMemo(
    () => encodeQr(Array.isArray(value) ? value : [value], level, boostLevel),
    [valueKey, level, boostLevel],
  );
  const margin = marginSize == null ? 0 : Math.max(Math.floor(marginSize), 0);
  const count = modules.length;
  const numCells = count + margin * 2;
  let image: {
    x: number;
    y: number;
    w: number;
    h: number;
    opacity: number;
    excavated: Modules;
  } | null = null;
  if (imageSettings) {
    const scale = numCells / size;
    const fallback = Math.floor(size * 0.1);
    const w = (imageSettings.width || fallback) * scale;
    const h = (imageSettings.height || fallback) * scale;
    const x =
      imageSettings.x == null ? count / 2 - w / 2 : imageSettings.x * scale;
    const y =
      imageSettings.y == null ? count / 2 - h / 2 : imageSettings.y * scale;
    let excavated = modules;
    if (imageSettings.excavate) {
      const left = Math.floor(x);
      const top = Math.floor(y);
      const right = left + Math.ceil(w + x - left);
      const bottom = top + Math.ceil(h + y - top);
      excavated = modules.map((row, rowIndex) =>
        rowIndex < top || rowIndex >= bottom
          ? row
          : row.map((cell, col) => cell && (col < left || col >= right)),
      );
    }
    image = { x, y, w, h, opacity: imageSettings.opacity ?? 1, excavated };
  }
  return { modules, margin, numCells, image };
}

function QrSvg(props: QrRenderProps) {
  const {
    value: _value,
    size,
    level: _level,
    fgColor,
    bgColor,
    marginSize: _marginSize,
    boostLevel: _boostLevel,
    title,
    imageSettings,
    'aria-label': ariaLabel,
    ...rest
  } = props;
  const { modules, margin, numCells, image } = useQrModel(props);
  return (
    <svg
      {...rest}
      role="img"
      aria-label={ariaLabel}
      width={size}
      height={size}
      viewBox={`0 0 ${numCells} ${numCells}`}
    >
      {title ? <title>{title}</title> : null}
      <path
        fill={bgColor}
        d={`M0,0 h${numCells}v${numCells}H0z`}
        shapeRendering="crispEdges"
      />
      <path
        fill={fgColor}
        d={modulesToPath(image ? image.excavated : modules, margin)}
        shapeRendering="crispEdges"
      />
      {image && imageSettings ? (
        <image
          href={imageSettings.src}
          width={image.w}
          height={image.h}
          x={image.x + margin}
          y={image.y + margin}
          preserveAspectRatio="none"
          opacity={image.opacity}
          crossOrigin={imageSettings.crossOrigin}
        />
      ) : null}
    </svg>
  );
}

function QrCanvas(props: QrRenderProps) {
  const {
    value: _value,
    size,
    level: _level,
    fgColor,
    bgColor,
    marginSize: _marginSize,
    boostLevel: _boostLevel,
    imageSettings,
    ...rest
  } = props;
  const { modules, margin, numCells, image } = useQrModel(props);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [loaded, setLoaded] = useState<HTMLImageElement | null>(null);
  const src = imageSettings?.src;
  const crossOrigin = imageSettings?.crossOrigin;
  useEffect(() => {
    setLoaded(null);
    if (!src) return;
    const img = new Image();
    if (crossOrigin !== undefined) img.crossOrigin = crossOrigin;
    img.onload = () => {
      if (img.naturalWidth && img.naturalHeight) setLoaded(img);
    };
    img.src = src;
    return () => {
      img.onload = null;
    };
  }, [src, crossOrigin]);
  useEffect(() => {
    const node = canvas.current;
    const ctx = node?.getContext('2d');
    if (!node || !ctx) return;
    const drawImage = image && loaded;
    const cells = drawImage ? image.excavated : modules;
    const ratio = window.devicePixelRatio || 1;
    node.width = node.height = size * ratio;
    const scale = (size / numCells) * ratio;
    ctx.scale(scale, scale);
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, numCells, numCells);
    ctx.fillStyle = fgColor;
    if (typeof Path2D === 'function') {
      ctx.fill(new Path2D(modulesToPath(cells, margin)));
    } else {
      cells.forEach((row, y) => {
        row.forEach((cell, x) => {
          if (cell) ctx.fillRect(x + margin, y + margin, 1, 1);
        });
      });
    }
    if (drawImage) {
      ctx.globalAlpha = image.opacity;
      ctx.drawImage(
        loaded,
        image.x + margin,
        image.y + margin,
        image.w,
        image.h,
      );
    }
  });
  return (
    <canvas
      {...rest}
      ref={canvas}
      role="img"
      width={size}
      height={size}
      style={{ width: size, height: size }}
    />
  );
}

export const QRCode = forwardRef<QRCodeRef, QRCodeProps>(
  function QRCode(props, ref) {
    const {
      value,
      type = 'canvas',
      size = 160,
      icon,
      iconSize = 40,
      bordered = true,
      errorLevel = 'M',
      status = 'active',
      onRefresh,
      statusRender,
      color,
      bgColor = 'transparent',
      marginSize,
      boostLevel,
      title,
      className,
      rootClassName,
      prefixCls,
      classNames,
      styles,
      style,
      'aria-label': ariaLabel,
      'aria-labelledby': ariaLabelledBy,
      'aria-describedby': ariaDescribedBy,
      ...rest
    } = props;
    const config = useTaoInternalConfig();
    const root = useRef<HTMLDivElement>(null);
    const [themeColor, setThemeColor] = useState('#000000');
    useImperativeHandle<QRCodeRef | null, QRCodeRef | null>(ref, () =>
      root.current ? { nativeElement: root.current } : null,
    );
    useLayoutEffect(() => {
      if (root.current) setThemeColor(getComputedStyle(root.current).color);
    });
    const mergedProps = {
      ...props,
      type,
      size,
      bordered,
      errorLevel,
      status,
      bgColor,
    };
    const names =
      typeof classNames === 'function'
        ? classNames({ props: mergedProps })
        : classNames;
    const semanticStyles =
      typeof styles === 'function' ? styles({ props: mergedProps }) : styles;
    const locale = config.locale.qrCode ?? enUS.qrCode!;
    if (!value) return null;
    const qrProps: QrRenderProps = {
      value,
      size,
      level: errorLevel,
      fgColor: color ?? themeColor,
      bgColor,
      marginSize,
      boostLevel,
      title,
      imageSettings: icon
        ? {
            src: icon,
            height: typeof iconSize === 'number' ? iconSize : iconSize.height,
            width: typeof iconSize === 'number' ? iconSize : iconSize.width,
            excavate: true,
            crossOrigin: 'anonymous',
          }
        : undefined,
      'aria-label': ariaLabel ?? title ?? 'QR Code',
      'aria-labelledby': ariaLabelledBy,
      'aria-describedby': ariaDescribedBy,
    };
    return (
      <div
        {...rest}
        ref={root}
        data-tao-qr-code=""
        data-bordered={bordered}
        data-status={status}
        className={cx(prefixCls, names?.root, rootClassName, className)}
        style={{
          width: size,
          height: size,
          backgroundColor: bgColor,
          ...semanticStyles?.root,
          ...style,
        }}
      >
        {type === 'svg' ? <QrSvg {...qrProps} /> : <QrCanvas {...qrProps} />}
        {status !== 'active' && (
          <div
            data-tao-qr-cover=""
            role="status"
            className={names?.cover}
            style={semanticStyles?.cover}
          >
            {statusRender ? (
              statusRender({ status, locale, onRefresh })
            ) : status === 'loading' ? (
              <Spinner aria-label={config.locale.messages.loadingQrCode} />
            ) : (
              <>
                <span>
                  {status === 'expired' ? locale.expired : locale.scanned}
                </span>
                {status === 'expired' && onRefresh && (
                  <Button variant="bare" onClick={onRefresh}>
                    {locale.refresh}
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    );
  },
);
