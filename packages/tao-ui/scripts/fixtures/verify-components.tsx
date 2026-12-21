import { type ComponentType, useState, version } from 'react';
import { createRoot } from 'react-dom/client';
import {
  Button,
  Select,
  Stack,
  TaoProvider,
  Textarea,
  arEG,
  enUS,
  zhCN,
} from '../../src';
import * as display from './browser/display';
import * as data from './browser/data';
import * as forms from './browser/forms';
import * as overlays from './browser/overlays';
import * as pickers from './browser/pickers';

const locales = { enUS, zhCN, arEG };
const root = createRoot(document.getElementById('app')!);

function Responsive() {
  const [committed, setCommitted] = useState('');
  const [saved, setSaved] = useState(false);
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <Stack direction={{ xs: 'vertical', sm: 'horizontal' }}>
        <Button size="small" disabled={saved} onClick={() => setSaved(true)}>
          {saved ? 'Saved' : 'Save'}
        </Button>
        <Button className="customer" size="small">
          Custom
        </Button>
        <Button size="small" icon={<span aria-hidden="true">+</span>}>
          Icon
        </Button>
        <Button size="small" loading>
          Busy
        </Button>
      </Stack>
      <Textarea allowClear showCount defaultValue="Notes" aria-label="Notes" />
      <Select
        mode="multiple"
        showSearch
        aria-label="City"
        placeholder="Choose cities"
        options={[
          { value: 'osl', label: 'Oslo' },
          { value: 'tyo', label: 'Tokyo' },
        ]}
        onChange={(value) => setCommitted(JSON.stringify(value))}
      />
      <output aria-label="Committed value">{committed}</output>
    </div>
  );
}

const scenes: Record<string, ComponentType> = {
  Select: Responsive,
  ...display,
  ...data,
  ...forms,
  ...overlays,
  ...pickers,
};
const Scene = scenes[document.body.dataset.scene!];
function renderLocale(language: keyof typeof locales) {
  root.render(
    <TaoProvider
      locale={locales[language]}
      direction={language === 'arEG' ? 'rtl' : 'ltr'}
    >
      <main data-react={version} style={{ padding: 16 }}>
        <Scene />
      </main>
    </TaoProvider>,
  );
}
Object.assign(window, { renderLocale });
renderLocale('enUS');
