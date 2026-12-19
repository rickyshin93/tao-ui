import dayjs from 'dayjs';
import { useState } from 'react';
import * as ui from '../../../src';

const date = dayjs('2026-11-04T09:15:00');

export function AutoComplete() {
  return (
    <ui.AutoComplete options={[{ value: 'ada@example.com', label: 'Ada' }]} />
  );
}

export function Calendar() {
  const [value, setValue] = useState(date);
  return (
    <>
      <ui.Calendar
        value={value}
        onChange={setValue}
        validRange={[date, date.add(1, 'month')]}
      />
      <output>{value.format('YYYY-MM-DD')}</output>
    </>
  );
}

const regions = [
  { value: 'asia', label: 'Asia', children: [{ value: 'jp', label: 'Japan' }] },
];

export function Cascader() {
  const [value, setValue] = useState('');
  return (
    <>
      <ui.Cascader
        options={regions}
        onChange={(values) => setValue(values.join('/'))}
      />
      <output>{value}</output>
    </>
  );
}

export function CascaderPanel() {
  const [value, setValue] = useState('');
  return (
    <>
      <ui.CascaderPanel
        options={regions}
        onChange={(values) => setValue(values.join('/'))}
      />
      <output>{value}</output>
    </>
  );
}

export function ColorPicker() {
  const [color, setColor] = useState('');
  return (
    <>
      <ui.ColorPicker
        defaultValue="#1677ff"
        presets={[{ label: 'Brand', colors: ['#ff0000'] }]}
        onChange={(value) => setColor(value.toHexString())}
      />
      <output>{color}</output>
    </>
  );
}

export function DatePicker() {
  const [value, setValue] = useState('');
  return (
    <>
      <ui.DatePicker
        defaultValue={date}
        format="YYYY-MM-DD"
        onChange={(_, formatted) => setValue(formatted)}
      />
      <output>{value}</output>
    </>
  );
}

export function RangePicker() {
  const [value, setValue] = useState('');
  return (
    <>
      <ui.RangePicker
        defaultValue={[date, date.add(4, 'day')]}
        format="YYYY-MM-DD"
        onChange={(_, values) => setValue(values.join('/'))}
      />
      <output>{value}</output>
    </>
  );
}

export function TimePicker() {
  const [value, setValue] = useState('');
  return (
    <>
      <ui.TimePicker
        defaultValue={date}
        format="HH:mm"
        onChange={(_, formatted) => setValue(formatted ?? '')}
      />
      <output>{value}</output>
    </>
  );
}

export function TimeRangePicker() {
  const [value, setValue] = useState('');
  return (
    <>
      <ui.TimeRangePicker
        defaultValue={[date, date.add(4, 'hour')]}
        format="HH:mm"
        onChange={(_, values) => setValue(values.join('/'))}
      />
      <output>{value}</output>
    </>
  );
}

export function Mentions() {
  return (
    <ui.Mentions
      options={[
        { label: 'Alice', value: 'alice' },
        { label: 'Alex', value: 'alex' },
      ]}
    />
  );
}

export function TreeSelect() {
  const [value, setValue] = useState('');
  return (
    <>
      <ui.TreeSelect
        treeDefaultExpandAll
        treeData={[
          {
            value: 'team',
            title: 'Team',
            children: [{ value: 'ada', title: 'Ada' }],
          },
        ]}
        onChange={(selected) => setValue(String(selected))}
      />
      <output>{value}</output>
    </>
  );
}
