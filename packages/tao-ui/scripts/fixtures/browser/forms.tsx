import { useState } from 'react';
import * as ui from '../../../src';

export function Form() {
  const [result, setResult] = useState('');
  return (
    <ui.Form onFinish={(values) => setResult(JSON.stringify(values))}>
      <ui.FormLayout>
        <ui.FormSection title="Account">
          <ui.Form.Item
            name="name"
            label="Name"
            rules={[{ required: true, message: 'Name required' }]}
          >
            <ui.Input />
          </ui.Form.Item>
          <ui.FormField label="Reference" htmlFor="reference">
            <ui.Input id="reference" />
          </ui.FormField>
        </ui.FormSection>
        <ui.FormActions>
          <ui.Button type="submit">Register</ui.Button>
        </ui.FormActions>
      </ui.FormLayout>
      <output>{result}</output>
    </ui.Form>
  );
}

export function Checkbox() {
  const [value, setValue] = useState<string[]>([]);
  return (
    <>
      <ui.CheckboxGroup onChange={setValue} value={value}>
        <ui.Checkbox value="a">Apple</ui.Checkbox>
        <ui.Checkbox value="b">Berry</ui.Checkbox>
        <ui.Checkbox disabled value="c">
          Cherry
        </ui.Checkbox>
      </ui.CheckboxGroup>
      <output>{value.join()}</output>
    </>
  );
}

export function Radio() {
  const [value, setValue] = useState('a');
  return (
    <>
      <ui.RadioGroup name="plan" onChange={setValue} value={value}>
        <ui.Radio value="a">Basic</ui.Radio>
        <ui.Radio disabled value="b">
          Beta
        </ui.Radio>
        <ui.Radio value="c">Pro</ui.Radio>
      </ui.RadioGroup>
      <output>{value}</output>
    </>
  );
}

export function HeadlessInputNumber() {
  const [value, setValue] = useState('');
  const options = { value, onChange: setValue, thousandsSeparator: ',' };
  const { inputProps } = ui.useNumberInput(options);
  return (
    <>
      <ui.HeadlessInputNumber aria-label="Headless" {...options} />
      <ui.NumberInput aria-label="Alias" {...options} />
      <input aria-label="Hook" {...inputProps} />
      <output>{value}</output>
    </>
  );
}

export function InputNumber() {
  const [value, setValue] = useState('');
  return (
    <>
      <ui.InputNumber
        aria-label="Price"
        prefix="$"
        value={value}
        onChange={setValue}
        thousandsSeparator=","
      />
      <output>{value}</output>
    </>
  );
}

export function Rate() {
  return <ui.Rate defaultValue={2} />;
}

export function Segmented() {
  return (
    <ui.Segmented
      options={[
        'Day',
        { label: 'Week', value: 'week', disabled: true },
        'Month',
      ]}
    />
  );
}

export function Slider() {
  return <ui.Slider defaultValue={10} max={20} step={5} />;
}

export function Switch() {
  return <ui.Switch aria-label="Notifications" />;
}

export function Tag() {
  const [visible, setVisible] = useState(true);
  const [checked, setChecked] = useState(false);
  return (
    <>
      <ui.CheckableTag checked={checked} onChange={setChecked}>
        Pinned
      </ui.CheckableTag>
      {visible && <ui.Tag onClose={() => setVisible(false)}>Draft</ui.Tag>}
    </>
  );
}

export function Upload() {
  const [status, setStatus] = useState('');
  return (
    <>
      <ui.Upload
        customRequest={({ onSuccess }) => onSuccess?.({})}
        onChange={({ file }) => setStatus(file.status ?? '')}
      >
        <ui.Button>Attach</ui.Button>
      </ui.Upload>
      <output>{status}</output>
    </>
  );
}
