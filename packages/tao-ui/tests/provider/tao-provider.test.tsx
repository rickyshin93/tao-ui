import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@rstest/core';
import { render, screen, waitFor } from '@testing-library/react';
import { type CSSProperties, createRef, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  TaoPortalScope,
  TaoProvider,
  useTaoConfig,
  useTaoToken,
} from '../../src/provider/tao-provider';

test('renders children', () => {
  render(<TaoProvider>hello</TaoProvider>);
  expect(screen.getByText('hello')).toBeTruthy();
});

test('a slotted TaoPortalScope attaches the portal ref to the child element', () => {
  const ref = createRef<HTMLElement>();
  const scopeProps = { ref, asChild: true };
  render(
    <TaoPortalScope {...scopeProps}>
      <section>Scoped panel</section>
    </TaoPortalScope>,
  );
  expect(ref.current).toBe(screen.getByText('Scoped panel'));
});

test('a wrapping TaoPortalScope attaches the portal ref to its wrapper', () => {
  const ref = createRef<HTMLElement>();
  const scopeProps = { ref };
  render(<TaoPortalScope {...scopeProps}>Scoped panel</TaoPortalScope>);
  expect(ref.current).toBe(screen.getByText('Scoped panel'));
});

test('a provider mounted in a shadow root tracks the host direction', async () => {
  const host = document.createElement('div');
  host.style.direction = 'rtl';
  const shadow = host.attachShadow({ mode: 'open' });
  document.body.append(host);
  const { unmount } = render(
    createPortal(
      <TaoProvider>
        <TaoPortalScope asChild>
          <span data-test-direction="">Popup</span>
        </TaoPortalScope>
      </TaoProvider>,
      shadow,
    ),
  );

  try {
    const scoped = shadow.querySelector('[data-test-direction]');
    expect(scoped).toHaveAttribute('dir', 'rtl');
    host.style.direction = 'ltr';
    await waitFor(() => expect(scoped).toHaveAttribute('dir', 'ltr'));
  } finally {
    unmount();
    host.remove();
  }
});

test('theme.token.colorPrimary sets --tao-color-primary CSS variable', () => {
  render(
    <TaoProvider theme={{ token: { colorPrimary: 'oklch(0.5 0.2 260)' } }}>
      <span data-testid="child">x</span>
    </TaoProvider>,
  );
  const provider = screen.getByTestId('child').parentElement!;
  expect(provider.style.getPropertyValue('--tao-color-primary')).toBe(
    'oklch(0.5 0.2 260)',
  );
});

/**
 * Extract the SET of custom-property names DECLARED (not merely referenced)
 * inside a given CSS rule body. A declaration is a line whose first non-
 * whitespace token matches `--name:`; a `var(--name)` reference doesn't
 * count.
 */
function declaredCustomProps(cssBody: string): Set<string> {
  const out = new Set<string>();
  for (const rawLine of cssBody.split('\n')) {
    const m = rawLine.match(/^\s*(--[\w-]+)\s*:/);
    if (m) out.add(m[1]);
  }
  return out;
}

// Seeds must live at :root ONLY — re-declaring a seed at [data-tao-provider]
// would reset every un-overridden provider back to defaults, silently killing
// the nested "child inherits parent's overrides" contract.
// (Exception: the [data-tao-theme="dark"] scope — it IS the override mechanism.)
test('seed tokens are declared at :root only, not at [data-tao-provider]', () => {
  const css = readFileSync('src/theme/theme.css', 'utf8');
  const SEEDS = [
    '--tao-color-primary',
    '--tao-color-success',
    '--tao-color-warning',
    '--tao-color-error',
    '--tao-color-bg-base',
    '--tao-color-text-base',
    '--tao-radius',
    '--tao-font-size',
    '--tao-control-height',
    '--tao-size-unit',
    '--tao-line-width',
    '--tao-ring-width',
    '--tao-font-family',
    '--tao-motion-unit',
  ];
  const providerBlockMatch = css.match(
    /:root,\s*\n\s*\[data-tao-provider\],\s*\n\s*\[data-tao-theme\]\s*\{([\s\S]*?)^\s*\}/m,
  );
  expect(providerBlockMatch).toBeTruthy();
  const declared = declaredCustomProps(providerBlockMatch![1]);
  for (const seed of SEEDS) {
    expect(declared.has(seed)).toBe(false);
  }
});

// Regression for the "derived tokens frozen at :root" bug: overriding
// --tao-color-primary on a middle provider must re-derive --tao-primary at
// that scope, otherwise Button/Tag/Input never respond to theme.token.
// happy-dom doesn't compute var()/color-mix() — the actual cascade is
// verified end-to-end in a headless-Chrome smoke below.  Here we assert
// the CSS shape that MAKES the cascade possible.
test('derived tokens are declared under [data-tao-provider] (cascade shape)', () => {
  const css = readFileSync('src/theme/theme.css', 'utf8');
  const providerBlockMatch = css.match(
    /:root,\s*\n\s*\[data-tao-provider\],\s*\n\s*\[data-tao-theme\]\s*\{([\s\S]*?)^\s*\}/m,
  );
  expect(providerBlockMatch).toBeTruthy();
  const declared = declaredCustomProps(providerBlockMatch![1]);
  const DERIVED_MUST_INCLUDE = [
    '--tao-primary',
    '--tao-primary-hover',
    '--tao-primary-bg',
    '--tao-primary-fg',
    '--tao-error',
    '--tao-success',
    '--tao-warning',
    '--tao-color-text',
    '--tao-color-fill',
    '--tao-color-border',
    '--tao-radius-md',
    '--tao-control-outline',
  ];
  for (const key of DERIVED_MUST_INCLUDE) {
    expect(declared.has(key)).toBe(true);
  }
});

test('theme.token.borderRadius sets --tao-radius CSS variable', () => {
  render(
    <TaoProvider theme={{ token: { borderRadius: 8 } }}>
      <span data-testid="child">x</span>
    </TaoProvider>,
  );
  const provider = screen.getByTestId('child').parentElement!;
  expect(provider.style.getPropertyValue('--tao-radius')).toBe('8px');
});

test('every declared theme seed changes its CSS variable', () => {
  render(
    <TaoProvider
      theme={{
        token: {
          fontSize: 16,
          sizeStep: 5,
          motionUnit: 0.2,
          zIndexBase: 10,
          zIndexPopupBase: 2000,
        },
      }}
    >
      <span data-testid="child">x</span>
    </TaoProvider>,
  );

  const provider = screen.getByTestId('child').parentElement!;
  expect(provider.style.getPropertyValue('--tao-font-size')).toBe('16px');
  expect(provider.style.getPropertyValue('--tao-size-step')).toBe('5');
  expect(provider.style.getPropertyValue('--tao-motion-unit')).toBe('0.2s');
  expect(provider.style.getPropertyValue('--tao-z-index-base')).toBe('10');
  expect(provider.style.getPropertyValue('--tao-z-index-popup-base')).toBe(
    '2000',
  );
});

test('theme.token.motion=false disables motion for the provider scope', () => {
  render(
    <TaoProvider theme={{ token: { motion: false, motionUnit: 0.2 } }}>
      <span data-testid="child">x</span>
    </TaoProvider>,
  );

  const provider = screen.getByTestId('child').parentElement!;
  expect(provider.style.getPropertyValue('--tao-motion-unit')).toBe('0s');
});

test('size prop is accessible via useTaoConfig', () => {
  function ShowSize() {
    const { size } = useTaoConfig();
    return <span data-testid="size">{size}</span>;
  }
  render(
    <TaoProvider size="small">
      <ShowSize />
    </TaoProvider>,
  );
  expect(screen.getByTestId('size').textContent).toBe('small');
});

test('disabled prop is accessible via useTaoConfig', () => {
  function ShowDisabled() {
    const { disabled } = useTaoConfig();
    return <span data-testid="d">{String(disabled)}</span>;
  }
  render(
    <TaoProvider disabled>
      <ShowDisabled />
    </TaoProvider>,
  );
  expect(screen.getByTestId('d').textContent).toBe('true');
});

test('variant prop is accessible via useTaoConfig', () => {
  function ShowVariant() {
    const { variant } = useTaoConfig();
    return <span data-testid="v">{variant}</span>;
  }
  render(
    <TaoProvider variant="filled">
      <ShowVariant />
    </TaoProvider>,
  );
  expect(screen.getByTestId('v').textContent).toBe('filled');
});

test('useTaoConfig does not expose portal implementation state', () => {
  let config: object = {};
  function Probe() {
    config = useTaoConfig();
    return null;
  }
  render(
    <TaoProvider>
      <Probe />
    </TaoProvider>,
  );
  expect('tokenStyle' in config).toBe(false);
});

test('nested provider: child overrides parent size', () => {
  function ShowSize() {
    const { size } = useTaoConfig();
    return <span data-testid="size">{size}</span>;
  }
  render(
    <TaoProvider size="large">
      <TaoProvider size="small">
        <ShowSize />
      </TaoProvider>
    </TaoProvider>,
  );
  expect(screen.getByTestId('size').textContent).toBe('small');
});

test('nested provider: child inherits parent when not specified', () => {
  function ShowSize() {
    const { size } = useTaoConfig();
    return <span data-testid="size">{size}</span>;
  }
  render(
    <TaoProvider size="large">
      <TaoProvider disabled>
        <ShowSize />
      </TaoProvider>
    </TaoProvider>,
  );
  expect(screen.getByTestId('size').textContent).toBe('large');
});

test('nested provider with inherit=false resets parent theme seeds', () => {
  render(
    <TaoProvider
      theme={{ mode: 'dark', token: { colorPrimary: 'red', fontSize: 18 } }}
    >
      <TaoProvider theme={{ inherit: false }}>
        <span data-testid="child">x</span>
      </TaoProvider>
    </TaoProvider>,
  );

  const childProvider = screen.getByTestId('child').parentElement!;
  expect(childProvider.style.getPropertyValue('--tao-color-primary')).toBe(
    'oklch(0.205 0.01 70)',
  );
  expect(childProvider.style.getPropertyValue('--tao-font-size')).toBe('14px');
  expect(childProvider.style.getPropertyValue('--tao-border-text-weight')).toBe(
    '12%',
  );
});

test('an isolated dark compact provider lets its CSS algorithms supply defaults', () => {
  render(
    <TaoProvider theme={{ token: { colorPrimary: 'red', controlHeight: 50 } }}>
      <TaoProvider theme={{ inherit: false, mode: 'dark', compact: true }}>
        <span data-testid="local">Local</span>
        <TaoPortalScope asChild>
          <span data-testid="portal">Portal</span>
        </TaoPortalScope>
      </TaoProvider>
    </TaoProvider>,
  );
  for (const scope of [
    screen.getByTestId('local').parentElement!,
    screen.getByTestId('portal'),
  ]) {
    expect(scope).toHaveAttribute('data-tao-theme', 'dark');
    expect(scope).toHaveAttribute('data-tao-density', 'compact');
    expect(scope.style.getPropertyValue('--tao-color-primary')).toBe('');
    expect(scope.style.getPropertyValue('--tao-color-bg-base')).toBe('');
    expect(scope.style.getPropertyValue('--tao-control-height')).toBe('');
  }
});

test('dark and compact scopes inherit custom values that their CSS redeclares', () => {
  const tree = (colorPrimary: string, controlHeight: number) => (
    <TaoProvider
      theme={{
        mode: 'dark',
        compact: true,
        token: { colorPrimary, controlHeight },
      }}
    >
      <TaoProvider>
        <span data-testid="local">Local</span>
        <TaoPortalScope asChild>
          <span data-testid="portal">Portal</span>
        </TaoPortalScope>
      </TaoProvider>
    </TaoProvider>
  );
  const { rerender } = render(tree('red', 25));
  const local = screen.getByTestId('local').parentElement!;
  const portal = screen.getByTestId('portal');
  expect(local.style.getPropertyValue('--tao-color-primary')).toBe('red');
  expect(local.style.getPropertyValue('--tao-control-height')).toBe('25px');
  rerender(tree('blue', 26));
  expect(local.style.getPropertyValue('--tao-color-primary')).toBe('blue');
  expect(local.style.getPropertyValue('--tao-control-height')).toBe('26px');
  expect(portal.style.getPropertyValue('--tao-color-primary')).toBe('blue');
  expect(portal.style.getPropertyValue('--tao-control-height')).toBe('26px');
});

test('entering dark and compact mode inside a light isolation does not replay light defaults into a portal', () => {
  render(
    <TaoProvider theme={{ inherit: false }}>
      <TaoProvider theme={{ mode: 'dark', compact: true }}>
        {createPortal(
          <TaoPortalScope asChild>
            <span data-testid="portal">Portal</span>
          </TaoPortalScope>,
          document.body,
        )}
      </TaoProvider>
    </TaoProvider>,
  );
  const portal = screen.getByTestId('portal');
  expect(portal.style.getPropertyValue('--tao-color-primary')).toBe('');
  expect(portal.style.getPropertyValue('--tao-control-height')).toBe('');
});

test('theme isolation clears inherited component overrides without clearing its own', () => {
  render(
    <TaoProvider
      theme={{ components: { Button: { borderRadius: 2, fontWeight: 500 } } }}
    >
      <TaoProvider
        theme={{ inherit: false, components: { Button: { fontWeight: 600 } } }}
      >
        <span data-testid="child">Child</span>
      </TaoProvider>
    </TaoProvider>,
  );
  const scope = screen.getByTestId('child').parentElement!;
  expect(scope.style.getPropertyValue('--tao-button-border-radius')).toBe(
    'initial',
  );
  expect(scope.style.getPropertyValue('--tao-button-font-weight')).toBe('600');
});

test('a noncompact provider resets its control height inside a compact scope', () => {
  render(
    <TaoProvider theme={{ compact: true }}>
      <TaoProvider theme={{ compact: false }}>
        <span data-testid="child">Child</span>
      </TaoProvider>
    </TaoProvider>,
  );
  expect(
    screen
      .getByTestId('child')
      .parentElement!.style.getPropertyValue('--tao-control-height'),
  ).toBe('32px');
});

test('undefined locale fields keep inherited text and formatter callbacks', () => {
  function Probe() {
    const { locale } = useTaoConfig();
    return (
      <span data-testid="locale">
        {locale.done}|{locale.messages.loading}|{locale.remove?.('Item')}
      </span>
    );
  }
  render(
    <TaoProvider
      locale={{
        done: 'Commit',
        remove: (label) => `Delete ${label}`,
        messages: { loading: 'Pending' },
      }}
    >
      <TaoProvider
        locale={{
          done: undefined,
          remove: undefined,
          messages: { loading: undefined },
        }}
      >
        <Probe />
      </TaoProvider>
    </TaoProvider>,
  );
  expect(screen.getByTestId('locale')).toHaveTextContent(
    'Commit|Pending|Delete Item',
  );
});

// Bug A regression: Provider must not collapse children into one grid/flex item.
// Without display:contents, both spans would land in the same grid cell.
test('provider wrapper is layout-transparent (display: contents)', () => {
  render(
    <TaoProvider theme={{ token: { colorPrimary: 'red' } }}>
      <span data-testid="a">A</span>
    </TaoProvider>,
  );
  const provider = screen.getByTestId('a').parentElement!;
  expect(provider.getAttribute('data-tao-provider')).toBe('');
  expect(provider.style.display).toBe('contents');
});

test('portal scope wrapper is layout-transparent (display: contents)', () => {
  render(
    <TaoProvider theme={{ token: { colorPrimary: 'red' } }}>
      <TaoPortalScope>
        <span data-testid="portal-child">A</span>
      </TaoPortalScope>
    </TaoProvider>,
  );
  const portalScope = screen.getByTestId('portal-child').parentElement!;
  expect(portalScope.getAttribute('data-tao-provider')).toBe('');
  expect(portalScope.style.display).toBe('contents');
  expect(portalScope.style.getPropertyValue('--tao-color-primary')).toBe('red');
});

// asChild: merge tokens onto the immediate child (no wrapper div). Used inside
// non-Presence-gated portals (Select) to avoid ghost <div data-tao-provider>
// in the body for every mounted-but-closed instance.
test('portal scope asChild merges tokens onto child (no wrapper)', () => {
  render(
    <TaoProvider theme={{ token: { colorPrimary: 'red' } }}>
      <TaoPortalScope asChild>
        <span data-testid="portal-child">A</span>
      </TaoPortalScope>
    </TaoProvider>,
  );
  const child = screen.getByTestId('portal-child');
  expect(child.tagName).toBe('SPAN');
  expect(child.getAttribute('data-tao-provider')).toBe('');
  expect(child.style.getPropertyValue('--tao-color-primary')).toBe('red');
  // no extra wrapper: parent is the TaoProvider div, not another portal scope
  expect(child.parentElement!.getAttribute('data-tao-provider')).toBe('');
  expect(child.parentElement!.style.display).toBe('contents');
});

test('portal scope asChild preserves child style (child wins on conflict)', () => {
  render(
    <TaoProvider theme={{ token: { colorPrimary: 'red' } }}>
      <TaoPortalScope asChild>
        <span
          data-testid="portal-child"
          style={
            { color: 'blue', '--tao-color-primary': 'green' } as CSSProperties
          }
        >
          A
        </span>
      </TaoPortalScope>
    </TaoProvider>,
  );
  const child = screen.getByTestId('portal-child');
  // child's own style wins; slot's token vars still flow through for unset keys
  expect(child.style.color).toBe('blue');
  expect(child.style.getPropertyValue('--tao-color-primary')).toBe('green');
});

// Bug C regression: inline `theme={{token:{...}}}` is a fresh object each
// render — the provider must debounce by value so `useTaoConfig()` consumers
// don't rerender on every parent render.
test('theme.token value-equality: same values → stable context value', () => {
  const renderLog: object[] = [];
  function Probe() {
    const cfg = useTaoConfig();
    const seenRef = useRef<object | null>(null);
    useEffect(() => {
      if (seenRef.current !== cfg) {
        seenRef.current = cfg;
        renderLog.push(cfg);
      }
    });
    return null;
  }

  function App({ tick }: { tick: number }) {
    // Fresh object literal every render — the memo must collapse it by value.
    return (
      <TaoProvider theme={{ token: { colorPrimary: 'oklch(0.5 0.2 260)' } }}>
        <Probe />
        <span data-testid="tick">{tick}</span>
      </TaoProvider>
    );
  }

  const { rerender } = render(<App tick={0} />);
  rerender(<App tick={1} />);
  rerender(<App tick={2} />);

  // Only the initial context should be recorded; later renders keep the same reference.
  expect(renderLog.length).toBe(1);
});

// ---- Dark mode ----

test('theme.mode="dark" sets data-tao-theme on the provider element', () => {
  render(
    <TaoProvider theme={{ mode: 'dark' }}>
      <span data-testid="child">x</span>
    </TaoProvider>,
  );
  const provider = screen.getByTestId('child').parentElement!;
  expect(provider.getAttribute('data-tao-theme')).toBe('dark');
});

test('default mode is light: no data-tao-theme attribute', () => {
  render(
    <TaoProvider>
      <span data-testid="child">x</span>
    </TaoProvider>,
  );
  const provider = screen.getByTestId('child').parentElement!;
  expect(provider.hasAttribute('data-tao-theme')).toBe(false);
});

test('nested provider inherits parent dark mode', () => {
  function ShowMode() {
    const { mode } = useTaoConfig();
    return <span data-testid="m">{mode}</span>;
  }
  render(
    <TaoProvider theme={{ mode: 'dark' }}>
      <TaoProvider size="small">
        <ShowMode />
      </TaoProvider>
    </TaoProvider>,
  );
  expect(screen.getByTestId('m').textContent).toBe('dark');
});

test('an explicit light scope resets dark seeds but preserves overrides', () => {
  const { container } = render(
    <TaoProvider theme={{ mode: 'dark', token: { colorPrimary: 'orange' } }}>
      <TaoProvider theme={{ mode: 'light' }}>
        <span>Light content</span>
        <TaoPortalScope>
          <span>Light popup</span>
        </TaoPortalScope>
      </TaoProvider>
    </TaoProvider>,
  );
  const scope = screen.getByText('Light content').parentElement!;
  const popup = screen.getByText('Light popup').parentElement!;
  expect(container.firstElementChild).toHaveAttribute('data-tao-theme', 'dark');
  for (const element of [scope, popup]) {
    expect(element.style.getPropertyValue('--tao-color-bg-surface')).toBe(
      'oklch(1 0 0)',
    );
    expect(element.style.getPropertyValue('--tao-color-primary')).toBe(
      'orange',
    );
  }
});

test('an explicit light provider sets light seeds inside a CSS dark scope', () => {
  render(
    <div data-tao-theme="dark">
      <TaoProvider theme={{ mode: 'light' }}>
        <span>Light content</span>
      </TaoProvider>
    </div>,
  );

  const scope = screen.getByText('Light content').parentElement!;
  expect(scope.style.getPropertyValue('--tao-color-bg-surface')).toBe(
    'oklch(1 0 0)',
  );
});

// Portaled layers (Modal/Drawer/Select dropdown) render outside the provider
// subtree — TaoPortalScope must re-apply data-tao-theme so the dark CSS scope
// reaches the popup.
test('portal scope re-applies dark theme', () => {
  render(
    <TaoProvider theme={{ mode: 'dark' }}>
      <TaoPortalScope>
        <span data-testid="portal-child">A</span>
      </TaoPortalScope>
    </TaoProvider>,
  );
  const portalScope = screen.getByTestId('portal-child').parentElement!;
  expect(portalScope.getAttribute('data-tao-theme')).toBe('dark');
});

test('portal scope asChild re-applies dark theme without wrapper', () => {
  render(
    <TaoProvider theme={{ mode: 'dark' }}>
      <TaoPortalScope asChild>
        <span data-testid="portal-child">A</span>
      </TaoPortalScope>
    </TaoProvider>,
  );
  expect(
    screen.getByTestId('portal-child').getAttribute('data-tao-theme'),
  ).toBe('dark');
});

// Guard the CSS shape that makes dark mode work: the dark scope overrides
// seeds and the few derived tokens whose direction flips.
test('dark theme scope declares the flipped seeds + derived overrides', () => {
  const css = readFileSync('src/theme/theme.css', 'utf8');
  const darkBlockMatch = css.match(
    /\[data-tao-theme="dark"\]\s*\{([\s\S]*?)^\s*\}/m,
  );
  expect(darkBlockMatch).toBeTruthy();
  const declared = declaredCustomProps(darkBlockMatch![1]);
  const DARK_MUST_DECLARE = [
    // reversed neutral axis
    '--tao-color-bg-base',
    '--tao-color-text-base',
    '--tao-color-bg-surface',
    // near-black primary is invisible on dark bg → flips to near-white
    '--tao-color-primary',
    // hover/active direction differs for a light primary on dark bg
    '--tao-primary-hover',
    '--tao-primary-active',
    // half-transparent black shadows are invisible on dark bg
    '--tao-box-shadow',
    // dim mask deepens on dark UI
    '--tao-color-bg-mask',
  ];
  for (const key of DARK_MUST_DECLARE) {
    expect(declared.has(key)).toBe(true);
  }
});

// bg-surface MUST be a seed (declared at :root, overridable per scope):
// if bg-container/elevated were hardcoded constants in the derived block,
// a provider nested inside dark scope would reset surfaces back to white.
test('bg-surface seed is declared at :root, container/elevated derive from it', () => {
  const css = readFileSync('src/theme/theme.css', 'utf8');
  const rootBlockMatch = css.match(/^\s*:root\s*\{([\s\S]*?)^\s*\}/m);
  expect(rootBlockMatch).toBeTruthy();
  const rootDeclared = declaredCustomProps(rootBlockMatch![1]);
  expect(rootDeclared.has('--tao-color-bg-surface')).toBe(true);

  const providerBlockMatch = css.match(
    /:root,\s*\n\s*\[data-tao-provider\],\s*\n\s*\[data-tao-theme\]\s*\{([\s\S]*?)^\s*\}/m,
  );
  const body = providerBlockMatch![1];
  expect(body).toContain(
    '--tao-color-bg-container: var(--tao-color-bg-surface)',
  );
  expect(body).not.toMatch(/--tao-color-bg-container:\s*oklch\(1/);
});

// Token-escape regression: component CSS must consume derived tokens, never
// hardcode color literals — a hardcoded #fafafa or oklch(0 0 0 / 0.05) breaks
// the "re-derive everything from seeds" contract that dark mode relies on.
// Allowed: literal values inside a component's own --tao-<comp>-* token default
// is still discouraged; keep this list at zero.
test('component CSS files contain no hardcoded color escapes', () => {
  const componentsDir = 'src/components';
  const COLOR_LITERAL =
    /#[0-9a-fA-F]{3,8}\b|oklch\(|[^-]\brgba?\(|[^-]\bhsla?\(/;
  const offenders: string[] = [];
  for (const entry of readdirSync(componentsDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = join(componentsDir, entry.name);
    for (const file of readdirSync(dir)) {
      if (!file.endsWith('.css')) continue;
      const path = join(dir, file);
      const css = readFileSync(path, 'utf8');
      css.split('\n').forEach((line, i) => {
        if (COLOR_LITERAL.test(line))
          offenders.push(`${path}:${i + 1}: ${line.trim()}`);
      });
    }
  }
  expect(offenders).toEqual([]);
});

// ---- Component tokens ----

test('theme.components serializes to kebab-case component CSS variables', () => {
  render(
    <TaoProvider
      theme={{
        components: {
          Button: { borderRadius: 9999, fontWeight: 600, paddingInlineSM: 10 },
          FormField: { labelColor: 'oklch(0.5 0.1 260)' },
        },
      }}
    >
      <span data-testid="child">x</span>
    </TaoProvider>,
  );
  const provider = screen.getByTestId('child').parentElement!;
  expect(provider.style.getPropertyValue('--tao-button-border-radius')).toBe(
    '9999px',
  );
  // fontWeight is unitless
  expect(provider.style.getPropertyValue('--tao-button-font-weight')).toBe(
    '600',
  );
  expect(
    provider.style.getPropertyValue('--tao-button-padding-inline-sm'),
  ).toBe('10px');
  expect(provider.style.getPropertyValue('--tao-form-field-label-color')).toBe(
    'oklch(0.5 0.1 260)',
  );
});

test('component tokens cascade to nested providers and merge with their own', () => {
  render(
    <TaoProvider theme={{ components: { Button: { borderRadius: 2 } } }}>
      <TaoProvider theme={{ components: { Button: { fontWeight: 500 } } }}>
        <span data-testid="child">x</span>
      </TaoProvider>
    </TaoProvider>,
  );
  const inner = screen.getByTestId('child').parentElement!;
  // inner provider only declares its own override…
  expect(inner.style.getPropertyValue('--tao-button-font-weight')).toBe('500');
  // …while the parent's override still applies through DOM inheritance
  expect(inner.style.getPropertyValue('--tao-button-border-radius')).toBe('');
});

// ---- Compact density ----

test('theme.compact outputs data-tao-density="compact"', () => {
  render(
    <TaoProvider theme={{ compact: true }}>
      <span data-testid="child">x</span>
    </TaoProvider>,
  );
  expect(screen.getByTestId('child').parentElement!.dataset.taoDensity).toBe(
    'compact',
  );
});

test('compact cascades to nested providers by default', () => {
  render(
    <TaoProvider theme={{ compact: true }}>
      <TaoProvider>
        <span data-testid="child">x</span>
      </TaoProvider>
    </TaoProvider>,
  );
  expect(screen.getByTestId('child').parentElement!.dataset.taoDensity).toBe(
    'compact',
  );
});

test('TaoPortalScope re-applies the density attribute for portaled layers', () => {
  function Probe() {
    return <TaoPortalScope>portal</TaoPortalScope>;
  }
  const { container } = render(
    <TaoProvider theme={{ compact: true }}>
      <Probe />
    </TaoProvider>,
  );
  const scope = Array.from(container.querySelectorAll('[data-tao-provider]'))
    .map((el) => el as HTMLElement)
    .find((el) => el.textContent === 'portal')!;
  expect(scope.dataset.taoDensity).toBe('compact');
});

// ---- useTaoToken ----

test('useTaoToken exposes var() references for all design tokens', () => {
  let captured: Record<string, string> | undefined;
  function Probe() {
    const { token } = useTaoToken();
    captured = token;
    return null;
  }
  render(<Probe />);
  expect(captured).toBeTruthy();
  expect(captured!['--tao-color-primary']).toBe('var(--tao-color-primary)');
  expect(captured!['--tao-radius-lg']).toBe('var(--tao-radius-lg)');
  expect(Object.keys(captured!).length).toBeGreaterThan(100);
});

test('undefined validation message overrides preserve inherited templates at every level', () => {
  function Probe() {
    const { locale } = useTaoConfig();
    return (
      <span>
        {[
          locale.form?.required,
          locale.form?.string?.min,
          locale.form?.string?.max,
        ].join('|')}
      </span>
    );
  }
  render(
    <TaoProvider
      locale={{
        form: {
          required: 'Required',
          string: { min: 'Too short', max: 'Too long' },
        },
      }}
    >
      <TaoProvider
        locale={{
          form: {
            required: undefined,
            string: { min: undefined, max: 'Long override' },
          },
        }}
      >
        <Probe />
      </TaoProvider>
    </TaoProvider>,
  );
  expect(
    screen.getByText('Required|Too short|Long override'),
  ).toBeInTheDocument();
});

test('a nested provider can restore motion after an ancestor disables it', () => {
  render(
    <TaoProvider theme={{ token: { motion: false } }}>
      <TaoProvider theme={{ token: { motion: true } }}>
        <TaoPortalScope asChild>
          <span data-testid="motion-scope">Motion</span>
        </TaoPortalScope>
      </TaoProvider>
    </TaoProvider>,
  );
  const scope = screen.getByTestId('motion-scope');
  expect(scope.style.getPropertyValue('--tao-motion-unit')).toBe('0.1s');
  expect(scope.parentElement!.style.getPropertyValue('--tao-motion-unit')).toBe(
    '0.1s',
  );
});
