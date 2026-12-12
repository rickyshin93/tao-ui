import { expect, rs, test } from '@rstest/core';
import { act, render, screen } from '@testing-library/react';
import { CheckboxGroup } from '../../src/components/checkbox/checkbox';
import { Form } from '../../src/components/form';
import { Input } from '../../src/components/input/input';
import { RadioGroup } from '../../src/components/radio/radio';
import { Segmented } from '../../src/components/segmented/segmented';

test.each([
  ['OTP', <Input.OTP key="otp" length={2} />],
  ['CheckboxGroup', <CheckboxGroup key="checkbox" options={['a', 'b']} />],
  ['RadioGroup', <RadioGroup key="radio" options={['a', 'b']} />],
  ['Segmented', <Segmented key="segmented" options={['a', 'b']} />],
] as const)(
  '%s validates on leaving the field, not when switching inputs',
  async (_name, control) => {
    const validator = rs.fn(async () => {});
    const { container } = render(
      <Form>
        <Form.Item
          name="field"
          rules={[{ validator }]}
          validateTrigger="onBlur"
        >
          {control}
        </Form.Item>
        <button type="button">Next</button>
      </Form>,
    );
    const [first, second] = container.querySelectorAll('input');
    await act(async () => first.focus());
    await act(async () => second.focus());
    expect(validator).not.toHaveBeenCalled();
    await act(async () => screen.getByText('Next').focus());
    expect(validator).toHaveBeenCalledOnce();
  },
);
