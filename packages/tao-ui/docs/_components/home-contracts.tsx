import {
  Button,
  CheckableTag,
  enUS,
  Input,
  Segmented,
  Select,
  Slider,
  Switch,
  TaoProvider,
  zhCN,
} from '@rockshin/tao-ui';
import { useLang } from '@rspress/core/runtime';
import { motion } from 'motion/react';
import { useState } from 'react';
import { CopyButton } from './copy-button';
import { homeSeeds } from './home-seeds';

const derivedSteps = [
  ['--tao-primary', 'primary'],
  ['--tao-primary-hover', 'hover'],
  ['--tao-primary-active', 'active'],
  ['--tao-primary-bg', 'bg'],
  ['--tao-primary-border', 'border'],
] as const;

export function HomeTokenSpectrum({
  seedIndex,
  onSeedChange,
  radius,
  onRadiusChange,
  stageDark,
  onStageDarkChange,
}: {
  seedIndex: number;
  onSeedChange: (index: number) => void;
  radius: number;
  onRadiusChange: (radius: number) => void;
  stageDark: boolean;
  onStageDarkChange: (dark: boolean) => void;
}) {
  const zh = useLang() === 'zh';
  const [sampleTags, setSampleTags] = useState(['oklch', 'css']);
  const [sampleSwitch, setSampleSwitch] = useState(true);
  const [sampleRange, setSampleRange] = useState('mid');

  const seed = homeSeeds[seedIndex];
  const activeColor = stageDark ? seed.dark : seed.light;

  const snippet = `<TaoProvider
  theme={{
    mode: '${stageDark ? 'dark' : 'light'}',
    token: {
      colorPrimary: '${activeColor}',
      borderRadius: ${radius},
    },
  }}
>`;

  return (
    <section className="tao-section" aria-labelledby="tao-spectrum-title">
      <div className="tao-section-header">
        <h2 id="tao-spectrum-title">
          {zh
            ? '一颗种子，纯 CSS 原生派生全套色阶。'
            : 'One seed. Native CSS derivation, zero runtime.'}
        </h2>
        <p>
          {zh
            ? '无需维护冗长色板或 CSS-in-JS 运行时。只给一个 colorPrimary 与 borderRadius，悬停、按下、浅底、描边与焦点环由浏览器通过 OKLCH / color-mix(in oklab) 自动算齐，暗色模式同步翻转。'
            : 'No hand-tuned color tables or CSS-in-JS runtime. Pass one colorPrimary and borderRadius; hover, active, surface tint, border, and focus ring derive natively via OKLCH and color-mix(in oklab).'}
        </p>
      </div>

      <TaoProvider
        locale={zh ? zhCN : enUS}
        theme={{
          mode: stageDark ? 'dark' : 'light',
          token: { colorPrimary: activeColor, borderRadius: radius },
        }}
      >
        <div className="tao-spectrum" data-dark={stageDark || undefined}>
          <div className="tao-spectrum-config">
            <div className="tao-spectrum-row">
              <span className="tao-spectrum-label">
                {zh ? '种子色 colorPrimary' : 'Seed colorPrimary'}
              </span>
              <div
                className="tao-spectrum-swatches"
                role="radiogroup"
                aria-label={zh ? '选择种子色' : 'Pick seed color'}
              >
                {homeSeeds.map((item, index) => (
                  <button
                    key={item.id}
                    type="button"
                    className="tao-spectrum-seed-btn"
                    data-active={index === seedIndex || undefined}
                    aria-pressed={index === seedIndex}
                    onClick={() => onSeedChange(index)}
                  >
                    <i
                      style={{
                        background: stageDark ? item.dark : item.light,
                      }}
                    />
                    <span>{zh ? item.zh : item.en}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="tao-spectrum-row tao-spectrum-row--split">
              <div className="tao-spectrum-control">
                <div className="tao-spectrum-control-head">
                  <span id="tao-spec-radius" className="tao-spectrum-label">
                    {zh ? '圆角 borderRadius' : 'Radius borderRadius'}
                  </span>
                  <output className="tao-wb-mono">{`${radius}px`}</output>
                </div>
                <Slider
                  min={0}
                  max={12}
                  value={radius}
                  onChange={onRadiusChange}
                  tooltip={{ open: false }}
                  ariaLabelledByForHandle="tao-spec-radius"
                />
              </div>

              <div className="tao-spectrum-control">
                <span className="tao-spectrum-label">
                  {zh ? '模式 mode' : 'Mode'}
                </span>
                <Segmented
                  aria-label={zh ? '模式' : 'Mode'}
                  value={stageDark ? 'dark' : 'light'}
                  onChange={(value) => onStageDarkChange(value === 'dark')}
                  options={[
                    { label: zh ? '浅色' : 'Light', value: 'light' },
                    { label: zh ? '深色' : 'Dark', value: 'dark' },
                  ]}
                />
              </div>
            </div>

            <div className="tao-spectrum-code">
              <pre>
                <code>{snippet}</code>
              </pre>
              <CopyButton text={snippet} label={zh ? '复制' : 'Copy'} />
            </div>
          </div>

          <div className="tao-spectrum-output">
            <ul
              className="tao-ramp"
              aria-label={zh ? '派生色阶' : 'Derived ramp'}
            >
              {derivedSteps.map(([cssVar, label]) => (
                <li key={cssVar} className="tao-ramp-cell">
                  <span
                    className="tao-ramp-swatch"
                    style={{ background: `var(${cssVar})` }}
                  />
                  <span className="tao-ramp-name">{label}</span>
                  <code>{cssVar.replace('--tao-', '')}</code>
                </li>
              ))}
            </ul>

            <div className="tao-spectrum-live">
              <div className="tao-spectrum-sample">
                <Button>{zh ? '主操作' : 'Primary'}</Button>
                <Button variant="secondary">
                  {zh ? '次操作' : 'Secondary'}
                </Button>
                <Button variant="ghost">{zh ? '幽灵' : 'Ghost'}</Button>
              </div>
              <div className="tao-spectrum-sample">
                <Input
                  aria-label={zh ? '域名示例' : 'Domain sample'}
                  prefix="https://"
                  defaultValue="tao-ui.dev"
                  style={{ width: 210 }}
                />
                <Select
                  aria-label={zh ? '层叠模式' : 'Cascade layer'}
                  defaultValue="components"
                  style={{ width: 192 }}
                  options={[
                    { label: '@layer base', value: 'base' },
                    { label: '@layer components', value: 'components' },
                  ]}
                />
              </div>
              <div className="tao-spectrum-sample">
                <Switch
                  checked={sampleSwitch}
                  onChange={setSampleSwitch}
                  aria-label={zh ? '纯 CSS 派生' : 'Pure CSS derivation'}
                />
                <Segmented
                  aria-label={zh ? '尺寸示例' : 'Size sample'}
                  value={sampleRange}
                  onChange={(value) => setSampleRange(String(value))}
                  options={[
                    { label: zh ? '小' : 'S', value: 'sm' },
                    { label: zh ? '中' : 'M', value: 'mid' },
                    { label: zh ? '大' : 'L', value: 'lg' },
                  ]}
                />
                {(['oklch', 'css', 'a11y'] as const).map((tag) => (
                  <CheckableTag
                    key={tag}
                    checked={sampleTags.includes(tag)}
                    onChange={(on) =>
                      setSampleTags(
                        on
                          ? [...sampleTags, tag]
                          : sampleTags.filter((t) => t !== tag),
                      )
                    }
                  >
                    {tag}
                  </CheckableTag>
                ))}
              </div>
            </div>
          </div>
        </div>
      </TaoProvider>
    </section>
  );
}

type SubjectId = 'input' | 'select';
type ContractTab = 'ts' | 'manifest' | 'llms';

interface PartDef {
  id: string;
  zh: string;
  en: string;
}

const subjectParts: Record<SubjectId, PartDef[]> = {
  input: [
    {
      id: 'root',
      zh: '外层容器：边框、圆角、状态与焦点环。',
      en: 'Outer wrapper: border, radius, status, and focus ring.',
    },
    {
      id: 'prefix',
      zh: '前缀槽：图标、协议或单位标识。',
      en: 'Prefix slot: leading icon, protocol, or unit.',
    },
    {
      id: 'input',
      zh: '原生 input 节点：输入文字、光标与选区。',
      en: 'Native input element: value, caret, and selection.',
    },
    {
      id: 'suffix',
      zh: '后缀槽：清除、字符计数或状态图标。',
      en: 'Suffix slot: clear button, counter, or status.',
    },
  ],
  select: [
    {
      id: 'root',
      zh: '触发器容器：尺寸、边框与响应式状态。',
      en: 'Trigger container: height, border, and responsive state.',
    },
    {
      id: 'prefix',
      zh: '前置标签：上下文图标或字段前缀。',
      en: 'Leading slot: context icon or label prefix.',
    },
    {
      id: 'placeholder',
      zh: '占位文本：未选值时的可读提示。',
      en: 'Placeholder node: readable hint before selection.',
    },
    {
      id: 'suffix',
      zh: '右侧箭头与清除操作槽位。',
      en: 'Trailing chevron and clear affordance.',
    },
  ],
};

export function HomeAgentContract({
  seedColor,
  dark,
  radius,
}: {
  seedColor: string;
  dark: boolean;
  radius: number;
}) {
  const zh = useLang() === 'zh';
  const [subject, setSubject] = useState<SubjectId>('input');
  const [activePart, setActivePart] = useState<string>('prefix');
  const [tab, setTab] = useState<ContractTab>('ts');

  const parts = subjectParts[subject];
  const currentPart = parts.some((p) => p.id === activePart)
    ? activePart
    : parts[0].id;

  const mark = (id: string) =>
    currentPart === id ? 'tao-contract-highlight' : undefined;

  const manifestSnippet =
    subject === 'input'
      ? `{
  "name": "input",
  "displayName": "Input",
  "category": "Data Entry",
  "exports": ["Input"],
  "semanticParts": [
    "root", "input", "prefix", "suffix", "clear", "count"
  ],
  "importPath": "@rockshin/tao-ui/input"
}`
      : `{
  "name": "select",
  "displayName": "Select",
  "category": "Data Entry",
  "exports": ["Select"],
  "semanticParts": [
    "root", "prefix", "suffix", "placeholder", "popup", "option"
  ],
  "importPath": "@rockshin/tao-ui/select"
}`;

  const llmsSnippet =
    subject === 'input'
      ? `### Input
Import: import { Input } from '@rockshin/tao-ui/input'
Semantic parts: root | input | prefix | suffix | clear | count
Customization: classNames / styles (type InputSemanticPart)
Docs: /components/input.md · Meta: getComponentDoc('input')`
      : `### Select
Import: import { Select } from '@rockshin/tao-ui/select'
Semantic parts: root | prefix | suffix | placeholder | popup | option
Mobile (<576px): switches to bottom drawer automatically
Docs: /components/select.md · Meta: getComponentDoc('select')`;

  return (
    <section className="tao-section" aria-labelledby="tao-contract-title">
      <div className="tao-section-header">
        <h2 id="tao-contract-title">
          {zh
            ? '人类与 AI Agent，读同一份语义契约。'
            : 'One semantic contract for humans and AI agents.'}
        </h2>
        <p>
          {zh
            ? '每个组件都以类型化的 classNames / styles 暴露稳定语义部件，不靠猜测内部类名打补丁。同一份真值源同步生成 component-manifest.json、agent-manifest.json 与 llms.txt，让编码 Agent 零幻觉组合界面。'
            : 'Every component exposes typed semantic parts via classNames and styles instead of fragile internal selectors. The same source generates component-manifest.json, agent-manifest.json, and llms.txt.'}
        </p>
      </div>

      <div className="tao-contract-grid">
        <div className="tao-contract-left">
          <div className="tao-contract-bar">
            <fieldset
              className="tao-wb-pill-group"
              aria-label={zh ? '选择解剖组件' : 'Choose component to inspect'}
            >
              <button
                type="button"
                aria-pressed={subject === 'input'}
                onClick={() => {
                  setSubject('input');
                  setActivePart('prefix');
                }}
              >
                Input
              </button>
              <button
                type="button"
                aria-pressed={subject === 'select'}
                onClick={() => {
                  setSubject('select');
                  setActivePart('root');
                }}
              >
                Select
              </button>
            </fieldset>
            <span className="tao-wb-mono">
              {subject === 'input' ? 'InputSemanticPart' : 'SelectSemanticPart'}
            </span>
          </div>

          <TaoProvider
            locale={zh ? zhCN : enUS}
            size="large"
            theme={{
              mode: dark ? 'dark' : 'light',
              token: { colorPrimary: seedColor, borderRadius: radius },
            }}
          >
            <div className="tao-contract-stage">
              {subject === 'input' ? (
                <Input
                  aria-label={zh ? '契约示例输入框' : 'Contract sample input'}
                  prefix="https://"
                  suffix=".dev"
                  defaultValue="tao-ui"
                  classNames={{
                    root: mark('root'),
                    prefix: mark('prefix'),
                    input: mark('input'),
                    suffix: mark('suffix'),
                  }}
                  style={{ width: '100%', maxWidth: 380 }}
                />
              ) : (
                <Select
                  aria-label={zh ? '契约示例选择器' : 'Contract sample select'}
                  prefix="env:"
                  placeholder={zh ? '选择目标环境' : 'Choose environment'}
                  classNames={{
                    root: mark('root'),
                    prefix: mark('prefix'),
                    placeholder: mark('placeholder'),
                    suffix: mark('suffix'),
                  }}
                  style={{ width: '100%', maxWidth: 380 }}
                  options={[
                    { label: 'Production', value: 'prod' },
                    { label: 'Staging', value: 'staging' },
                    { label: 'Preview', value: 'preview' },
                  ]}
                />
              )}
            </div>
          </TaoProvider>

          <div className="tao-contract-parts">
            {parts.map((item) => {
              const active = currentPart === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="tao-contract-part"
                  aria-pressed={active}
                  onClick={() => setActivePart(item.id)}
                  onMouseEnter={() => setActivePart(item.id)}
                  onFocus={() => setActivePart(item.id)}
                >
                  {active ? (
                    <motion.span
                      layoutId="tao-contract-part-active"
                      className="tao-contract-part-bg"
                      transition={{
                        type: 'spring',
                        stiffness: 460,
                        damping: 36,
                      }}
                    />
                  ) : null}
                  <code>{item.id}</code>
                  <span>{zh ? item.zh : item.en}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="tao-contract-right">
          <div className="tao-contract-tabs" role="tablist">
            {(
              [
                ['ts', 'TypeScript'],
                ['manifest', 'component-manifest.json'],
                ['llms', 'llms.txt'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className="tao-contract-tab"
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="tao-contract-code-body">
            {tab === 'ts' ? (
              <pre className="tao-contract-pre">
                <code>
                  <span>
                    {subject === 'input'
                      ? "import { Input } from '@rockshin/tao-ui/input';"
                      : "import { Select } from '@rockshin/tao-ui/select';"}
                  </span>
                  <span> </span>
                  <span>{subject === 'input' ? '<Input' : '<Select'}</span>
                  <span>
                    {subject === 'input'
                      ? '  prefix="https://"'
                      : '  prefix="env:"'}
                  </span>
                  <span>{'  classNames={{'}</span>
                  {parts.map((item) => (
                    <span
                      key={item.id}
                      data-active={currentPart === item.id || undefined}
                    >
                      {`    ${item.id}: 'slot-${item.id}',`}
                    </span>
                  ))}
                  <span>{'  }}'}</span>
                  <span>{'/>'}</span>
                </code>
              </pre>
            ) : (
              <pre className="tao-contract-pre">
                <code>
                  {tab === 'manifest' ? manifestSnippet : llmsSnippet}
                </code>
              </pre>
            )}
          </div>

          <div className="tao-contract-foot">
            <span>
              {zh
                ? '包内直出 @rockshin/tao-ui/meta，无需运行 UI 即可读取契约。'
                : 'Ships @rockshin/tao-ui/meta so tools read contracts without loading UI code.'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
