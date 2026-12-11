import { ArrowRightIcon } from '@rockshin/tao-icons';
import { useDark, useFrontmatter, useLang } from '@rspress/core/runtime';
import { Link } from '@rspress/core/theme';
import { type CSSProperties, useEffect, useState } from 'react';
import { version } from '../../package.json';
import { CopyButton } from './copy-button';
import { HomeAgentContract, HomeTokenSpectrum } from './home-contracts';
import { HomeComponentIndex, HomeEcosystem } from './home-ecosystem';
import { homeSeeds } from './home-seeds';
import { HomeWorkbench } from './home-workbench';

type PkgManager = 'bun' | 'npm' | 'pnpm';

const installCommands: Record<PkgManager, string> = {
  bun: 'bun add @rockshin/tao-ui',
  npm: 'npm install @rockshin/tao-ui',
  pnpm: 'pnpm add @rockshin/tao-ui',
};

export function HomePage() {
  const zh = useLang() === 'zh';
  const dark = useDark();
  const { frontmatter } = useFrontmatter();
  const hero = frontmatter.hero!;
  if (!hero.text) {
    throw new Error('The home page requires hero.text in its frontmatter.');
  }
  const prefix = zh ? '/zh' : '';

  const [seedIndex, setSeedIndex] = useState(0);
  const [radius, setRadius] = useState(6);
  const [compact, setCompact] = useState(false);
  const [stageDark, setStageDark] = useState(dark);
  const [pm, setPm] = useState<PkgManager>('bun');

  useEffect(() => {
    setStageDark(dark);
  }, [dark]);

  const seed = homeSeeds[seedIndex];
  const pageSeed = dark ? seed.dark : seed.light;

  return (
    <main
      className="tao-home"
      style={{ '--home-seed': pageSeed } as CSSProperties}
    >
      <section className="tao-hero" aria-labelledby="tao-home-title">
        <div className="tao-hero-head">
          <h1 id="tao-home-title">
            {hero.text.split('\n').map((line, index) => (
              <span
                key={line}
                className={
                  index === 1
                    ? 'tao-hero-line tao-hero-line--sub'
                    : 'tao-hero-line'
                }
              >
                {line}
              </span>
            ))}
          </h1>

          <div className="tao-hero-aside">
            <p className="tao-hero-tagline">{hero.tagline}</p>

            <div className="tao-hero-controls">
              <div className="tao-home-actions">
                {hero.actions?.map((action) => (
                  <Link
                    key={action.link}
                    href={action.link}
                    className={`tao-home-btn tao-home-btn--${action.theme}`}
                  >
                    <span>{action.text}</span>
                    <ArrowRightIcon size={15} />
                  </Link>
                ))}
              </div>

              <div className="tao-install-bar">
                <fieldset
                  className="tao-pm-tabs"
                  aria-label={zh ? '包管理器' : 'Package manager'}
                >
                  {(['bun', 'npm', 'pnpm'] as const).map((item) => (
                    <button
                      key={item}
                      type="button"
                      aria-pressed={pm === item}
                      onClick={() => setPm(item)}
                    >
                      {item}
                    </button>
                  ))}
                </fieldset>
                <code>{installCommands[pm]}</code>
                <CopyButton
                  text={installCommands[pm]}
                  label={zh ? '复制' : 'Copy'}
                />
              </div>
            </div>
          </div>
        </div>

        <HomeWorkbench
          seedIndex={seedIndex}
          onSeedChange={setSeedIndex}
          stageDark={stageDark}
          onStageDarkChange={setStageDark}
          compact={compact}
          onCompactChange={setCompact}
          radius={radius}
        />

        <dl
          className="tao-hero-facts"
          aria-label={zh ? '核心规格' : 'Core specifications'}
        >
          <div>
            <dt>{zh ? '当前版本' : 'Release'}</dt>
            <dd>{`v${version}`}</dd>
          </div>
          <div>
            <dt>React</dt>
            <dd>18.2+ &amp; 19</dd>
          </div>
          <div>
            <dt>{zh ? '组件与图标' : 'Surface'}</dt>
            <dd>
              {zh ? '75 组件 · 2,126 图标' : '75 components · 2,126 icons'}
            </dd>
          </div>
          <div>
            <dt>{zh ? '底层依赖' : 'Architecture'}</dt>
            <dd>
              {zh
                ? '零 @rc-component · 纯 CSS 派生'
                : 'Zero @rc-component · pure CSS'}
            </dd>
          </div>
        </dl>
      </section>

      <HomeTokenSpectrum
        seedIndex={seedIndex}
        onSeedChange={setSeedIndex}
        radius={radius}
        onRadiusChange={setRadius}
        stageDark={stageDark}
        onStageDarkChange={setStageDark}
      />

      <HomeAgentContract seedColor={pageSeed} dark={dark} radius={radius} />

      <HomeEcosystem seedColor={pageSeed} dark={dark} />

      <HomeComponentIndex />

      <section className="tao-close" aria-labelledby="tao-close-title">
        <div className="tao-close-inner">
          <div className="tao-close-copy">
            <h2 id="tao-close-title">
              {zh
                ? '克制起步，从容扩展。'
                : 'Start restrained. Scale with order.'}
            </h2>
            <p>
              {zh
                ? 'MIT 开源许可。引入一个组件只带走它自己的样式与公共主题，随时与团队和编程 Agent 协作落地。'
                : 'MIT licensed. Import one component and pay only for its styles and shared theme — built for teams and coding agents.'}
            </p>
          </div>

          <div className="tao-close-panel">
            <div className="tao-install-bar tao-install-bar--close">
              <code>{installCommands[pm]}</code>
              <CopyButton
                text={installCommands[pm]}
                label={zh ? '复制' : 'Copy'}
              />
            </div>
            <div className="tao-home-actions">
              <Link
                href={`${prefix}/guide/getting-started`}
                className="tao-home-btn tao-home-btn--brand"
              >
                <span>{zh ? '阅读快速开始' : 'Read quick start'}</span>
                <ArrowRightIcon size={15} />
              </Link>
              <Link
                href={`${prefix}/guide/agents`}
                className="tao-home-btn tao-home-btn--alt"
              >
                <span>{zh ? 'AI Agent 接入指南' : 'AI agent guide'}</span>
                <ArrowRightIcon size={15} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
