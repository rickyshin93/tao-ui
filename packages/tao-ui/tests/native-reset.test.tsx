import { expect, rstest, test } from '@rstest/core';
import { act, fireEvent, render, screen } from '@testing-library/react';
import dayjs from 'dayjs';
import { AutoComplete } from '../src/components/auto-complete/auto-complete';
import { Cascader } from '../src/components/cascader/cascader';
import { ColorPicker } from '../src/components/color-picker/color-picker';
import { DatePicker } from '../src/components/date-picker/date-picker';
import { RangePicker } from '../src/components/date-picker/range-picker';
import { Mentions } from '../src/components/mentions/mentions';
import { Radio } from '../src/components/radio/radio';
import { Rate } from '../src/components/rate/rate';
import { Slider } from '../src/components/slider/slider';
import { Switch } from '../src/components/switch/switch';
import { TimePicker } from '../src/components/time-picker/time-picker';
import { TreeSelect } from '../src/components/tree-select/tree-select';

const start = dayjs('2026-05-06T08:15:00');
const end = dayjs('2026-05-07T17:45:00');

async function reset() {
  await act(async () => screen.getByRole<HTMLFormElement>('form').reset());
}

const pickers = {
  DatePicker: <DatePicker defaultValue={start} mobile={false} allowClear />,
  RangePicker: (
    <RangePicker defaultValue={[start, end]} mobile={false} allowClear />
  ),
  TimePicker: <TimePicker defaultValue={start} allowClear name="time" />,
  TimeRangePicker: (
    <TimePicker.RangePicker defaultValue={[start, end]} allowClear />
  ),
};

for (const [name, picker] of Object.entries(pickers)) {
  test(`${name} restores the original values after clearing and resetting`, async () => {
    render(<form aria-label="booking">{picker}</form>);
    const values = () =>
      screen
        .getAllByRole<HTMLInputElement>(
          name.startsWith('Time') ? 'textbox' : 'combobox',
        )
        .map((input) => input.value);
    const initial = values();
    expect(initial.every(Boolean)).toBe(true);
    fireEvent.click(screen.getByLabelText('Clear'));
    expect(values().every((value) => !value)).toBe(true);
    await reset();
    expect(values()).toEqual(initial);
  });
}

test.each([false, true])(
  'native reset discards unconfirmed time edits (controlled=%s)',
  async (controlled) => {
    const change = rstest.fn();
    render(
      <form aria-label="booking">
        <TimePicker
          name="time"
          {...(controlled ? { value: start } : { defaultValue: start })}
          format="HH:mm"
          preserveInvalidOnBlur
          onChange={change}
        />
      </form>,
    );
    const field = screen.getByRole<HTMLInputElement>('textbox');
    fireEvent.change(field, { target: { value: '25:60' } });
    expect(field).toHaveValue('25:60');
    await reset();
    expect(new FormData(field.form!).get('time')).toBe('08:15');
    expect(field).toHaveAttribute('aria-expanded', 'false');
    expect(change).not.toHaveBeenCalled();
  },
);

test('reset discards typed date drafts even if the committed value has not changed', async () => {
  render(
    <form aria-label="booking">
      <DatePicker value={start} mobile={false} />
      <RangePicker value={[start, end]} mobile={false} />
    </form>,
  );
  const inputs = screen.getAllByRole<HTMLInputElement>('combobox');
  const initial = inputs.map((input) => input.value);
  for (const input of inputs)
    fireEvent.change(input, { target: { value: 'invalid' } });
  await reset();
  expect(inputs.map((input) => input.value)).toEqual(initial);
});

test('Mentions restores the latest default and clears the suggestion menu without notifying changes', async () => {
  const change = rstest.fn();
  const view = (value: string) => (
    <form aria-label="comment">
      <Mentions
        name="note"
        defaultValue={value}
        options={[{ value: 'alice' }]}
        onChange={change}
      />
    </form>
  );
  const { rerender } = render(view('first'));
  const field = screen.getByRole<HTMLTextAreaElement>('textbox');
  fireEvent.change(field, { target: { value: '@a', selectionStart: 2 } });
  rerender(view('new'));
  expect(field).toHaveValue('@a');
  await reset();
  expect(new FormData(field.form!).get('note')).toBe('new');
  expect(screen.queryByRole('menu')).toBeNull();
  expect(change).toHaveBeenCalledTimes(1);
});

test('AutoComplete drops keyboard backfill and resets the query', async () => {
  render(
    <form aria-label="person">
      <AutoComplete
        defaultValue="original"
        backfill
        options={[{ value: 'alice' }]}
      />
    </form>,
  );
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: 'a' } });
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(input).toHaveValue('alice');
  await reset();
  expect(input).toHaveValue('original');
  expect(input).toHaveAttribute('aria-expanded', 'false');
});

const choices = {
  Cascader: (
    <Cascader
      options={[{ value: 'a', label: 'Alice' }]}
      defaultValue={['a']}
      allowClear
      showSearch
    />
  ),
  TreeSelect: (
    <TreeSelect
      treeData={[{ value: 'a', title: 'Alice' }]}
      defaultValue="a"
      allowClear
      showSearch
    />
  ),
};
for (const [name, control] of Object.entries(choices)) {
  test(`${name} restores the selected label and clears an open search`, async () => {
    render(<form aria-label="person">{control}</form>);
    const input = screen.getByRole('combobox');
    fireEvent.click(screen.getByLabelText('Clear'));
    expect(screen.queryByText('Alice')).toBeNull();
    fireEvent.change(input, { target: { value: 'b' } });
    await reset();
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('Alice')).toBeInTheDocument();
  });
}

test('standalone controlled radios preserve the latest value on native reset', async () => {
  const view = (first: boolean) => (
    <form aria-label="person">
      <Radio name="id" checked={first} value="alice">
        Alice
      </Radio>
      <Radio name="id" checked={!first} value="bob">
        Bob
      </Radio>
    </form>
  );
  const { rerender } = render(view(true));
  rerender(view(false));
  await reset();
  expect(screen.getByRole('radio', { name: 'Bob' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'Alice' })).not.toBeChecked();
});

test('Switch respects canceled resets and restores its default without a second change', async () => {
  const change = rstest.fn();
  const view = (cancel: boolean) => (
    <form
      aria-label="settings"
      onReset={(event) => {
        if (cancel) event.preventDefault();
      }}
    >
      <Switch defaultChecked onChange={change} />
    </form>
  );
  const { rerender } = render(view(true));
  const field = screen.getByRole('switch');
  fireEvent.click(field);
  await reset();
  expect(field).not.toBeChecked();
  rerender(view(false));
  await reset();
  expect(field).toBeChecked();
  expect(change).toHaveBeenCalledTimes(1);
});

test('Rate clears a hover preview and restores the original rating', async () => {
  render(
    <form aria-label="review">
      <Rate defaultValue={2} />
    </form>,
  );
  const stars = screen.getAllByRole('radio');
  fireEvent.click(stars[4]);
  expect(stars[4]).toBeChecked();
  fireEvent.mouseMove(stars[3]);
  await reset();
  expect(stars[1]).toBeChecked();
});

test('Slider cancels a pending keyboard change on reset', async () => {
  const complete = rstest.fn();
  render(
    <form aria-label="filter">
      <Slider range defaultValue={[10, 30]} onChangeComplete={complete} />
    </form>,
  );
  const [left, right] = screen.getAllByRole('slider');
  fireEvent.keyDown(left, { key: 'ArrowRight' });
  expect(left).toHaveAttribute('aria-valuenow', '11');
  await reset();
  fireEvent.keyUp(left, { key: 'ArrowRight' });
  expect(left).toHaveAttribute('aria-valuenow', '10');
  expect(right).toHaveAttribute('aria-valuenow', '30');
  expect(complete).not.toHaveBeenCalled();
});

test('ColorPicker restores the original color without firing onChange', async () => {
  const change = rstest.fn();
  render(
    <form aria-label="settings">
      <ColorPicker defaultValue="#112233" onChange={change} />
    </form>,
  );
  const trigger = screen.getByRole('button');
  fireEvent.click(trigger);
  const input = await screen.findByRole('textbox', { name: 'Hex color' });
  fireEvent.change(input, { target: { value: '#abcdef' } });
  expect(trigger.getAttribute('aria-label')).toContain('#abcdef');
  await reset();
  expect(trigger.getAttribute('aria-label')).toContain('#112233');
  expect(change).toHaveBeenCalledTimes(1);
});

test('a custom AutoComplete input follows its external native form owner', async () => {
  render(
    <>
      <form id="search" aria-label="search" />
      <AutoComplete defaultValue="old">
        <input name="query" form="search" />
      </AutoComplete>
    </>,
  );
  const field = screen.getByRole('combobox');
  fireEvent.change(field, { target: { value: 'edited' } });
  expect(field).toHaveValue('edited');
  await reset();
  expect(field).toHaveValue('old');
});

test('an explicitly cleared standalone radio does not keep its last checked state', async () => {
  const view = (checked?: boolean) => (
    <form aria-label="settings">
      <Radio checked={checked} defaultChecked name="flag" value="yes">
        Flag
      </Radio>
    </form>
  );
  const { rerender } = render(view(true));
  const radio = screen.getByRole('radio');
  expect(radio).toBeChecked();
  rerender(view(undefined));
  expect(radio).not.toBeChecked();
  await reset();
  expect(radio).not.toBeChecked();
});
