import { expect, rs, test } from '@rstest/core';
import { fireEvent, render, screen } from '@testing-library/react';
import { Mentions } from '../../src/components/mentions/mentions';

const options = [{ value: 'alice' }, { value: 'alex' }];

test('a prevented Enter leaves the mention text and selection unchanged', () => {
  const select = rs.fn();
  render(
    <Mentions
      options={options}
      onSelect={select}
      onKeyDown={(event) => event.preventDefault()}
    />,
  );
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '@a' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(input).toHaveValue('@a');
  expect(select).not.toHaveBeenCalled();
});

test('selecting at a caret inside a partial mention completes it only once', () => {
  render(<Mentions options={options} />);
  const input = screen.getByRole('textbox') as HTMLTextAreaElement;
  fireEvent.change(input, { target: { value: 'Hi @alic there' } });
  input.setSelectionRange(5, 5);
  fireEvent.keyUp(input, { key: 'ArrowLeft' });
  fireEvent.click(screen.getByText('alice'));
  expect(input).toHaveValue('Hi @alice there');
});

test('a mention cannot insert a value beyond the textarea maxLength', () => {
  const select = rs.fn();
  render(<Mentions options={[options[0]]} maxLength={5} onSelect={select} />);
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '@a' } });
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(input).toHaveValue('@a');
  expect(select).not.toHaveBeenCalled();
});

test('custom splits also recognize the whitespace boundaries accepted by the editor', () => {
  expect(
    Mentions.getMentions('Hi @alice, @bob,\n@alex', { split: ',' }),
  ).toEqual([
    { prefix: '@', value: 'alice' },
    { prefix: '@', value: 'bob' },
    { prefix: '@', value: 'alex' },
  ]);
});

test('Mentions exposes its active suggestion while focus stays in the textarea', () => {
  render(<Mentions options={options} />);
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '@a' } });
  expect(document.getElementById(input.getAttribute('aria-controls')!)).toBe(
    screen.getByRole('menu'),
  );
  fireEvent.keyDown(input, { key: 'ArrowDown' });
  expect(
    document.getElementById(input.getAttribute('aria-activedescendant')!),
  ).toHaveTextContent('alex');
  fireEvent.keyDown(input, { key: 'Escape' });
  expect(input).not.toHaveAttribute('aria-activedescendant');
  expect(input).not.toHaveAttribute('aria-controls');
});

test('too-long suggestions are disabled and skipped when a shorter name fits exactly', () => {
  render(<Mentions options={options} maxLength={5} />);
  const input = screen.getByRole('textbox');
  fireEvent.change(input, { target: { value: '@a' } });
  expect(screen.getByText('alice')).toHaveAttribute('aria-disabled', 'true');
  fireEvent.keyDown(input, { key: 'Enter' });
  expect(input).toHaveValue('@alex');
});
