import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test } from 'vitest';
import { FilterChips, Input } from './controls';
import { SegmentedTabs } from './SegmentedTabs';

test('фильтры позволяют выбрать несколько значений и снять выбор', async () => {
  function Filters() {
    const [selected, setSelected] = useState<string[]>([]);
    return (
      <FilterChips
        label="Классы"
        options={[
          { value: '9', label: '9 классов' },
          { value: '11', label: '11 классов' },
        ]}
        value={selected}
        onChange={setSelected}
      />
    );
  }

  const user = userEvent.setup();
  render(<Filters />);
  const nine = screen.getByRole('button', { name: '9 классов' });
  const eleven = screen.getByRole('button', { name: '11 классов' });
  await user.click(nine);
  await user.click(eleven);
  expect(nine).toHaveAttribute('aria-pressed', 'true');
  expect(eleven).toHaveAttribute('aria-pressed', 'true');
  await user.click(nine);
  expect(nine).toHaveAttribute('aria-pressed', 'false');
  expect(eleven).toHaveAttribute('aria-pressed', 'true');
});

test('клавиатура переключает вкладки и пропускает заблокированные', async () => {
  function Tabs() {
    const [active, setActive] = useState('budget');
    return (
      <SegmentedTabs
        label="Оплата"
        tabs={[
          { value: 'budget', label: 'Бюджет', content: 'Бюджетные места' },
          { value: 'archive', label: 'Архив', content: 'Архив', disabled: true },
          { value: 'paid', label: 'Договор', content: 'Платное обучение' },
        ]}
        value={active}
        onChange={setActive}
      />
    );
  }

  const user = userEvent.setup();
  render(<Tabs />);
  await user.tab();
  expect(screen.getByRole('tab', { name: 'Бюджет' })).toHaveFocus();
  await user.keyboard('{ArrowRight}');
  expect(screen.getByRole('tab', { name: 'Договор' })).toHaveFocus();
  expect(screen.getByRole('tabpanel', { name: 'Договор' })).toHaveTextContent('Платное обучение');
  await user.keyboard('{ArrowRight}');
  expect(screen.getByRole('tab', { name: 'Бюджет' })).toHaveFocus();
});

test('поле связывает подпись, подсказку и ошибку с элементом управления', () => {
  render(<Input label="Почта" hint="Адрес для связи" error="Введите адрес" />);
  const input = screen.getByRole('textbox', { name: 'Почта' });
  expect(input).toHaveAttribute('aria-invalid', 'true');
  expect(input).toHaveAccessibleDescription('Адрес для связи Введите адрес');
});
