/* biome-ignore-all lint/a11y/noStaticElementInteractions: carousel root listens to hover to pause autoplay */
import {
  Children,
  type CSSProperties,
  cloneElement,
  forwardRef,
  type MouseEventHandler,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  useTaoDirection,
  useTaoInternalConfig,
} from '../../provider/tao-context';
import { mergeRefs, useCommittedRef } from '../../utils/refs';
import {
  cx,
  type SemanticClassNames,
  type SemanticStyles,
} from '../../utils/semantic';
import './carousel.css';

export interface CustomArrowProps {
  className?: string;
  style?: CSSProperties;
  onClick?: MouseEventHandler<HTMLElement>;
  currentSlide?: number;
  slideCount?: number;
}

export interface CarouselResponsiveObject {
  breakpoint: number;
  settings: 'unslick' | CarouselSettings;
}

export interface CarouselSettings {
  arrows?: boolean;
  prevArrow?: ReactElement<CustomArrowProps>;
  nextArrow?: ReactElement<CustomArrowProps>;
  autoplay?: boolean;
  autoplaySpeed?: number;
  beforeChange?: (currentSlide: number, nextSlide: number) => void;
  afterChange?: (currentSlide: number) => void;
  className?: string;
  customPaging?: (index: number) => ReactElement;
  appendDots?: (dots: ReactNode) => ReactElement;
  dots?: boolean;
  draggable?: boolean;
  easing?: string;
  fade?: boolean;
  infinite?: boolean;
  initialSlide?: number;
  pauseOnHover?: boolean;
  pauseOnFocus?: boolean;
  pauseOnDotsHover?: boolean;
  responsive?: CarouselResponsiveObject[];
  rows?: number;
  rtl?: boolean;
  slidesPerRow?: number;
  slidesToScroll?: number;
  slidesToShow?: number;
  speed?: number;
  swipe?: boolean;
  swipeToSlide?: boolean;
  touchMove?: boolean;
  vertical?: boolean;
  waitForAnimate?: boolean;
  adaptiveHeight?: boolean;
  accessibility?: boolean;
  centerMode?: boolean;
  focusOnSelect?: boolean;
  variableWidth?: boolean;
}

function useResponsiveSettings(responsive: CarouselSettings['responsive']) {
  const [settings, setSettings] = useState<
    CarouselSettings | 'unslick' | null | undefined
  >(responsive?.length ? null : undefined);
  useEffect(() => {
    if (!responsive?.length) {
      setSettings(undefined);
      return;
    }
    const queries = [...responsive]
      .sort((a, b) => a.breakpoint - b.breakpoint)
      .map(({ breakpoint, settings: s }) => ({
        media: window.matchMedia(`(max-width: ${breakpoint}px)`),
        settings: s,
      }));
    const update = () =>
      setSettings(queries.find(({ media }) => media.matches)?.settings);
    update();
    for (const { media } of queries) media.addEventListener('change', update);
    return () => {
      for (const { media } of queries)
        media.removeEventListener('change', update);
    };
  }, [responsive]);
  return settings;
}

export type CarouselEffect = 'scrollx' | 'fade';
export type DotPlacement = 'top' | 'bottom' | 'start' | 'end';
export type CarouselSemanticPart = 'root' | 'dots';

export interface CarouselProps
  extends Omit<CarouselSettings, 'dots' | 'autoplay'> {
  effect?: CarouselEffect;
  style?: CSSProperties;
  prefixCls?: string;
  rootClassName?: string;
  id?: string;
  slickGoTo?: number;
  dotPosition?: DotPlacement | 'left' | 'right';
  dotPlacement?: DotPlacement;
  children?: ReactNode;
  dots?: boolean | { className?: string };
  autoplay?: boolean | { dotDuration?: boolean };
  classNames?: SemanticClassNames<CarouselSemanticPart>;
  styles?: SemanticStyles<CarouselSemanticPart>;
}

export interface CarouselInnerSlider {
  autoPlay: (playType?: 'update' | 'leave' | 'blur') => void;
  state: { currentSlide: number; slideCount: number };
}

export interface CarouselRef {
  nativeElement: HTMLDivElement;
  goTo: (slide: number, dontAnimate?: boolean) => void;
  next: () => void;
  prev: () => void;
  autoPlay: (playType?: 'update' | 'leave' | 'blur') => void;
  innerSlider: CarouselInnerSlider | undefined;
}

const defaultPaging = (index: number) => (
  <button type="button">{index + 1}</button>
);

function navigationProps(
  element: ReactElement,
  navigate: () => void,
  disabled = false,
) {
  const props = element.props as Pick<CustomArrowProps, 'onClick'> & {
    type?: string;
  };
  const onClick: MouseEventHandler<HTMLElement> = (event) => {
    props.onClick?.(event);
    if (!disabled && !event.defaultPrevented) navigate();
  };
  return {
    onClick,
    ...(element.type === 'button' && !props.type && { type: 'button' }),
    ...(element.type === 'button' && disabled && { disabled: true }),
  };
}

function Arrow({
  currentSlide: _current,
  slideCount: _count,
  ...props
}: CustomArrowProps & { 'aria-label': string }) {
  return (
    <button
      type="button"
      disabled={props.className?.split(' ').includes('slick-disabled')}
      {...props}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
      >
        <path
          d={
            props.className?.includes('slick-prev')
              ? 'm14 5-7 7 7 7'
              : 'm10 5 7 7-7 7'
          }
        />
      </svg>
    </button>
  );
}

export const Carousel = forwardRef<CarouselRef, CarouselProps>(
  function Carousel(props, ref) {
    const { locale, tokenStyle } = useTaoInternalConfig();
    const { responsive, ...baseProps } = props;
    const responsiveSettings = useResponsiveSettings(responsive);
    const unslick = responsiveSettings === 'unslick';
    const {
      dots = true,
      arrows = false,
      prevArrow,
      nextArrow,
      draggable = false,
      accessibility = true,
      adaptiveHeight = false,
      focusOnSelect = false,
      waitForAnimate = false,
      swipe = true,
      touchMove = true,
      dotPosition,
      dotPlacement,
      vertical,
      rootClassName,
      className,
      style,
      id,
      autoplay = false,
      autoplaySpeed = 3000,
      initialSlide = 0,
      rtl,
      children,
      effect = 'scrollx',
      fade: fadeProp = false,
      infinite = true,
      slidesToShow = 1,
      slidesToScroll = 1,
      rows = 1,
      slidesPerRow = 1,
      speed = 500,
      easing = 'ease',
      pauseOnHover = true,
      pauseOnFocus = false,
      pauseOnDotsHover = false,
      slickGoTo,
      prefixCls,
      classNames,
      styles,
      appendDots,
      customPaging,
      beforeChange,
      afterChange,
    } = { ...baseProps, ...(unslick ? {} : responsiveSettings) };

    const placement =
      dotPlacement ??
      (dotPosition === 'left'
        ? 'start'
        : dotPosition === 'right'
          ? 'end'
          : dotPosition) ??
      'bottom';
    const isVertical =
      vertical ?? (placement === 'start' || placement === 'end');
    const [direction, directionRef] = useTaoDirection(
      rtl === undefined ? undefined : rtl ? 'rtl' : 'ltr',
    );
    const isRtl = direction === 'rtl' && !isVertical;
    const isFade = effect === 'fade' || fadeProp;

    const rootRef = useRef<HTMLDivElement>(null);
    const mergedRootRef = useMemo(
      () => mergeRefs(rootRef, directionRef),
      [directionRef],
    );

    const rawItems = useMemo(
      () =>
        Children.map(children, (child) => {
          if (typeof child === 'string' && !child.trim()) return null;
          return typeof child === 'string' || typeof child === 'number' ? (
            <span>{child}</span>
          ) : (
            child
          );
        }) ?? [],
      [children],
    );

    const itemsPerSlide = Math.max(1, rows * slidesPerRow);
    const groupedSlides = useMemo(() => {
      const groups: ReactNode[][] = [];
      for (let i = 0; i < rawItems.length; i += itemsPerSlide) {
        groups.push(rawItems.slice(i, i + itemsPerSlide));
      }
      return groups;
    }, [rawItems, itemsPerSlide]);

    const count = groupedSlides.length;
    const visibleCount = isFade
      ? 1
      : Math.max(1, Math.min(slidesToShow, count));
    const maxIndex = infinite
      ? Math.max(0, count - 1)
      : Math.max(0, count - visibleCount);
    const ready = count > 0 && !unslick && responsiveSettings !== null;

    const clampIndex = useCallback(
      (target: number) => {
        if (count <= 0) return 0;
        if (infinite) return ((target % count) + count) % count;
        return Math.min(maxIndex, Math.max(0, target));
      },
      [count, infinite, maxIndex],
    );

    const [currentSlide, setCurrentSlide] = useState(() =>
      clampIndex(slickGoTo ?? initialSlide),
    );
    if (currentSlide > maxIndex) setCurrentSlide(maxIndex);
    const [skipAnimation, setSkipAnimation] = useState(false);
    const [hover, setHover] = useState<'slider' | 'dots' | null>(null);
    const [focused, setFocused] = useState(false);
    const paused =
      (pauseOnHover && hover !== null) ||
      (pauseOnDotsHover && hover === 'dots') ||
      (pauseOnFocus && focused);
    const resume = useCallback(() => {
      setHover(null);
      setFocused(false);
    }, []);
    const currentRef = useCommittedRef(currentSlide);
    const transitioningUntil = useRef(0);
    const beforeChangeRef = useCommittedRef(beforeChange);
    const afterChangeRef = useCommittedRef(afterChange);

    const navigateTo = useCallback(
      (target: number, dontAnimate = false) => {
        if (unslick || count <= 0) return;
        const next = clampIndex(target);
        const prev = currentRef.current;
        if (next === prev) return;
        if (waitForAnimate && !dontAnimate && speed > 0) {
          const now = performance.now();
          if (now < transitioningUntil.current) return;
          transitioningUntil.current = now + speed;
        } else {
          transitioningUntil.current = 0;
        }
        beforeChangeRef.current?.(prev, next);
        currentRef.current = next;
        setSkipAnimation(dontAnimate);
        setCurrentSlide(next);
        afterChangeRef.current?.(next);
      },
      [
        clampIndex,
        count,
        unslick,
        currentRef,
        beforeChangeRef,
        afterChangeRef,
        waitForAnimate,
        speed,
      ],
    );

    const prevPos = useRef<{
      ready: boolean;
      initialSlide: number;
      slickGoTo: number | undefined;
    } | null>(null);

    useEffect(() => {
      const prev = prevPos.current;
      prevPos.current = { ready, initialSlide, slickGoTo };
      if (!ready) return;
      if (slickGoTo !== undefined) {
        if (!prev?.ready || prev.slickGoTo !== slickGoTo) {
          const next = clampIndex(slickGoTo);
          currentRef.current = next;
          setSkipAnimation(false);
          setCurrentSlide(next);
        }
      } else if (!prev?.ready || prev.initialSlide !== initialSlide) {
        const next = clampIndex(initialSlide);
        currentRef.current = next;
        setSkipAnimation(false);
        setCurrentSlide(next);
      }
    }, [clampIndex, initialSlide, ready, slickGoTo, currentRef]);

    const autoPlayEnabled = Boolean(autoplay) && ready && count > 1 && !paused;
    useEffect(() => {
      if (!autoPlayEnabled) return;
      const timer = setInterval(() => {
        navigateTo(currentRef.current + slidesToScroll);
      }, autoplaySpeed);
      return () => clearInterval(timer);
    }, [
      autoPlayEnabled,
      autoplaySpeed,
      navigateTo,
      slidesToScroll,
      currentRef,
    ]);

    const innerSlider = useMemo<CarouselInnerSlider | undefined>(() => {
      if (unslick) return undefined;
      return {
        autoPlay: resume,
        state: { currentSlide, slideCount: count },
      };
    }, [count, currentSlide, unslick, resume]);

    useImperativeHandle(
      ref,
      () => ({
        nativeElement: rootRef.current!,
        goTo: navigateTo,
        next: () => navigateTo(currentRef.current + slidesToScroll),
        prev: () => navigateTo(currentRef.current - slidesToScroll),
        autoPlay: resume,
        get innerSlider() {
          return innerSlider;
        },
      }),
      [innerSlider, navigateTo, slidesToScroll, currentRef, resume],
    );

    const dragStart = useRef<{ id: number; x: number; y: number } | null>(null);

    const isSlideVisible = (index: number) => {
      for (let offset = 0; offset < visibleCount; offset += 1) {
        const activeIdx = infinite
          ? (currentSlide + offset) % count
          : currentSlide + offset;
        if (activeIdx === index) return true;
      }
      return false;
    };

    const prevDisabled = !maxIndex || (!infinite && currentSlide <= 0);
    const nextDisabled = !maxIndex || (!infinite && currentSlide >= maxIndex);

    const renderArrow = (kind: 'prev' | 'next') => {
      if (!arrows) return null;
      const isPrev = kind === 'prev';
      const disabledArrow = isPrev ? prevDisabled : nextDisabled;
      const onClick = () => {
        if (disabledArrow) return;
        navigateTo(
          currentRef.current + (isPrev ? -slidesToScroll : slidesToScroll),
        );
      };
      const baseClass = cx(
        'slick-arrow',
        isPrev ? 'slick-prev' : 'slick-next',
        disabledArrow && 'slick-disabled',
      );
      const custom = isPrev ? prevArrow : nextArrow;
      if (custom) {
        return cloneElement(custom, {
          className: cx(baseClass, custom.props.className),
          ...navigationProps(custom, onClick, disabledArrow),
          ...(typeof custom.type !== 'string' && {
            currentSlide,
            slideCount: count,
          }),
        });
      }
      return (
        <Arrow
          className={baseClass}
          onClick={onClick}
          aria-label={isPrev ? locale.previous : locale.next}
        />
      );
    };

    const dotCount = count ? maxIndex + 1 : 0;
    const dotItems = Array.from({ length: dotCount }, (_, index) => {
      const btn = (customPaging ?? defaultPaging)(index);
      const dotKey = `dot-${index}`;
      return (
        <li
          key={dotKey}
          className={cx(index === currentSlide && 'slick-active')}
        >
          {cloneElement(
            btn,
            navigationProps(btn, () => navigateTo(index)),
          )}
        </li>
      );
    });

    const dotsClassName = cx(
      'slick-dots',
      typeof dots === 'object' && dots.className,
      classNames?.dots,
    );

    // Real slides wrap via transforms. Slick's hidden slots must not remount
    // their children, which can register fields and submit form values twice.
    const cloneSlot = infinite && !isFade && count > 1 && (
      <div
        ref={(el) => {
          el?.toggleAttribute('inert', true);
        }}
        className="slick-slide slick-cloned"
        aria-hidden="true"
        style={{ display: 'none' }}
      />
    );
    const animate = speed > 0 && !skipAnimation;
    const keyboard = accessibility && maxIndex > 0;

    return (
      <div
        ref={mergedRootRef}
        dir={direction}
        data-tao-carousel=""
        data-dot-placement={placement}
        data-vertical={isVertical || undefined}
        data-dot-duration={
          (typeof autoplay === 'object' && autoplay.dotDuration) || undefined
        }
        className={cx(prefixCls, classNames?.root, rootClassName, className)}
        id={id}
        style={
          {
            ...tokenStyle,
            '--tao-carousel-duration': `${autoplaySpeed}ms`,
            ...styles?.root,
            ...style,
          } as CSSProperties
        }
        onMouseOver={
          autoplay
            ? (event) =>
                setHover(
                  (event.target as Element).closest('.slick-dots')
                    ? 'dots'
                    : 'slider',
                )
            : undefined
        }
        onMouseLeave={() => setHover(null)}
        onFocus={() => setFocused(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setFocused(false);
        }}
      >
        {unslick ? (
          <div className="regular slider">{children}</div>
        ) : (
          <div className="slick-slider slick-initialized" dir={direction}>
            {renderArrow('prev')}
            <div
              className="slick-list"
              data-adaptive-height={adaptiveHeight || undefined}
              role={keyboard ? 'group' : undefined}
              tabIndex={keyboard ? 0 : undefined}
              onKeyDown={(event) => {
                if (
                  !keyboard ||
                  event.target !== event.currentTarget ||
                  event.defaultPrevented ||
                  event.altKey ||
                  event.ctrlKey ||
                  event.metaKey ||
                  event.shiftKey
                )
                  return;
                const next = isVertical
                  ? 'ArrowDown'
                  : isRtl
                    ? 'ArrowLeft'
                    : 'ArrowRight';
                const prev = isVertical
                  ? 'ArrowUp'
                  : isRtl
                    ? 'ArrowRight'
                    : 'ArrowLeft';
                if (event.key !== next && event.key !== prev) return;
                event.preventDefault();
                navigateTo(
                  currentRef.current +
                    (event.key === next ? slidesToScroll : -slidesToScroll),
                );
              }}
              onClick={(event) => {
                if (!focusOnSelect || event.defaultPrevented) return;
                const slide = (event.target as Element).closest<HTMLElement>(
                  '.slick-slide[data-index]',
                );
                if (slide?.closest('.slick-list') === event.currentTarget)
                  navigateTo(Number(slide.dataset.index));
              }}
              onPointerDown={(event) => {
                const touch =
                  event.pointerType === 'touch' || event.pointerType === 'pen';
                if (
                  event.button !== 0 ||
                  !(touch ? swipe && touchMove : draggable)
                )
                  return;
                dragStart.current = {
                  id: event.pointerId,
                  x: event.clientX,
                  y: event.clientY,
                };
              }}
              onPointerCancel={(event) => {
                if (dragStart.current?.id === event.pointerId)
                  dragStart.current = null;
              }}
              onPointerUp={(event) => {
                const start = dragStart.current;
                if (!start || start.id !== event.pointerId) return;
                dragStart.current = null;
                const dx = event.clientX - start.x;
                const dy = event.clientY - start.y;
                const delta = isVertical ? dy : dx;
                if (
                  Math.abs(delta) < 30 ||
                  Math.abs(delta) <= Math.abs(isVertical ? dx : dy)
                )
                  return;
                const forward = isRtl ? delta > 0 : delta < 0;
                navigateTo(
                  currentRef.current +
                    (forward ? slidesToScroll : -slidesToScroll),
                );
              }}
            >
              <div
                className="slick-track"
                style={{
                  display: isFade || isVertical ? 'grid' : 'flex',
                  gridTemplateColumns:
                    isFade || isVertical ? 'minmax(0, 1fr)' : undefined,
                  gridTemplateRows: isVertical
                    ? `repeat(${visibleCount}, 1fr)`
                    : undefined,
                  transition:
                    !isFade && animate
                      ? `transform ${speed}ms ${easing}`
                      : undefined,
                  transform: isFade
                    ? undefined
                    : isVertical
                      ? `translate3d(0, -${(currentSlide * 100) / visibleCount}%, 0)`
                      : `translate3d(${isRtl ? '' : '-'}${(currentSlide * 100) / visibleCount}%, 0, 0)`,
                }}
              >
                {cloneSlot}
                {groupedSlides.map((group, index) => {
                  const active = isSlideVisible(index);
                  const current = index === currentSlide;
                  const wrapped =
                    infinite && index + count < currentSlide + visibleCount;
                  const slideKey = `slide-${index}`;
                  return (
                    <div
                      key={slideKey}
                      ref={(el) => {
                        el?.toggleAttribute('inert', !active);
                      }}
                      data-index={index}
                      tabIndex={-1}
                      aria-hidden={active ? 'false' : 'true'}
                      className={cx(
                        'slick-slide',
                        active && 'slick-active',
                        current && 'slick-current',
                      )}
                      style={
                        isFade
                          ? {
                              gridArea: '1 / 1',
                              position: 'relative',
                              opacity: current ? 1 : 0,
                              pointerEvents: current ? 'auto' : 'none',
                              transition: animate
                                ? `opacity ${speed}ms ${easing}`
                                : undefined,
                            }
                          : isVertical
                            ? {
                                gridArea: '1 / 1',
                                transform: `translateY(${(wrapped ? index + count : index) * 100}%)`,
                              }
                            : {
                                flex: `0 0 ${100 / visibleCount}%`,
                                width: `${100 / visibleCount}%`,
                                transform: wrapped
                                  ? `translateX(${(isRtl ? -1 : 1) * count * 100}%)`
                                  : undefined,
                              }
                      }
                    >
                      <div>{group}</div>
                    </div>
                  );
                })}
                {cloneSlot}
              </div>
            </div>
            {renderArrow('next')}
            {dots &&
              dotCount > 0 &&
              (appendDots ? (
                (() => {
                  const customDots = appendDots(dotItems) as ReactElement<{
                    className?: string;
                  }>;
                  return cloneElement(customDots, {
                    className: cx(dotsClassName, customDots.props?.className),
                  });
                })()
              ) : (
                <ul className={dotsClassName} style={styles?.dots}>
                  {dotItems}
                </ul>
              ))}
          </div>
        )}
      </div>
    );
  },
);
