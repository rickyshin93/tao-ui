import { expect, rs, test } from '@rstest/core';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import dayjs from 'dayjs';
import { ColorPicker } from '../../src/components/color-picker/color-picker';
import { DatePicker } from '../../src/components/date-picker/date-picker';
import { RangePicker } from '../../src/components/date-picker/range-picker';
import { Form } from '../../src/components/form';
import { Select } from '../../src/components/select/select';
import { Slider } from '../../src/components/slider/slider';
import { TimePicker } from '../../src/components/time-picker/time-picker';

test.each([
  ['DatePicker', <DatePicker key="date" mobile={false} />, 'input'],
  ['RangePicker', <RangePicker key="range" mobile={false} />, 'input'],
  [
    'Select',
    <Select key="select" options={[]} mobile={false} />,
    '[role="combobox"]',
  ],
  [
    'searchable Select',
    <Select key="search" options={[]} mobile={false} showSearch />,
    'input',
  ],
  [
    'mobile Select',
    <Select key="mobile" options={[]} mobile />,
    '[data-tao-select]',
  ],
  ['Slider', <Slider key="slider" />, '[role="slider"]'],
  [
    'ColorPicker',
    <ColorPicker key="color" />,
    '[data-tao-color-picker] button',
  ],
  ['TimePicker.RangePicker', <TimePicker.RangePicker key="times" />, 'input'],
] as const)(
  '%s validates once when leaving the field',
  async (_, child, selector) => {
    const validator = rs.fn(async () => {});
    const { container } = render(
      <Form>
        <Form.Item
          name="field"
          validateTrigger="onBlur"
          rules={[{ validator }]}
        >
          {child}
        </Form.Item>
        <button type="button">Next</button>
      </Form>,
    );
    const fields = container.querySelectorAll<HTMLElement>(selector);
    expect(fields.length).toBeGreaterThan(0);
    for (const field of fields) await act(async () => field.focus());
    expect(validator).not.toHaveBeenCalled();
    await act(async () => screen.getByText('Next').focus());
    expect(validator).toHaveBeenCalledOnce();
  },
);

test.each([DatePicker, RangePicker])(
  'focus inside the calendar stays inside the form control (%#)',
  async (Picker) => {
    const validator = rs.fn(async () => {});
    render(
      <Form>
        <Form.Item
          name="field"
          noStyle
          validateTrigger="onBlur"
          rules={[{ validator }]}
        >
          <Picker mobile={false} open />
        </Form.Item>
        <button type="button">Next</button>
      </Form>,
    );
    const input = screen.getAllByRole('combobox')[0];
    await act(async () => input.focus());
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('dialog')).toContainElement(
      document.activeElement as HTMLElement,
    );
    expect(validator).not.toHaveBeenCalled();
    await act(async () => screen.getByText('Next').focus());
    expect(validator).toHaveBeenCalledOnce();
  },
);

test('blur validation observes the newly typed date', async () => {
  const validator = rs.fn(async (_rule: unknown, _value: unknown) => {});
  render(
    <Form>
      <Form.Item name="field" validateTrigger="onBlur" rules={[{ validator }]}>
        <DatePicker mobile={false} />
      </Form.Item>
    </Form>,
  );
  const input = screen.getByRole('combobox');
  fireEvent.change(input, { target: { value: '2027-03-18' } });
  await act(async () => {
    fireEvent.blur(input);
  });
  expect(validator).toHaveBeenCalledOnce();
  expect(validator.mock.calls[0][1]).toEqual(dayjs('2027-03-18'));
});

test.each([
  ['DatePicker', <DatePicker key="date" mobile />],
  ['RangePicker', <RangePicker key="range" mobile />],
  [
    'Select',
    <Select key="select" mobile options={[{ value: 'a', label: 'A' }]} />,
  ],
] as const)(
  '%s waits for the mobile drawer to return focus before blur validation',
  async (_, child) => {
    const validator = rs.fn(async () => {});
    const { container } = render(
      <Form>
        <Form.Item
          name="field"
          validateTrigger="onBlur"
          rules={[{ validator }]}
        >
          {child}
        </Form.Item>
        <button type="button">Next</button>
      </Form>,
    );
    const trigger = container.querySelector<HTMLElement>('[data-tao-control]')!;
    act(() => trigger.focus());
    fireEvent.click(trigger);
    const drawer = await screen.findByRole('dialog');
    expect(drawer).toContainElement(document.activeElement as HTMLElement);
    expect(validator).not.toHaveBeenCalled();
    fireEvent.click(drawer.querySelector('[data-tao-drawer-close]')!);
    await waitFor(() => expect(trigger).toHaveFocus());
    await act(async () => screen.getByText('Next').focus());
    expect(validator).toHaveBeenCalledOnce();
  },
);
