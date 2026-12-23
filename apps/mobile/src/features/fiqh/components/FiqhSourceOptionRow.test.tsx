// One book or fatwa author in the source sheet (frame FiqhSourceFilter). Placeholder names only.
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { FiqhSourceOptionRow } from './FiqhSourceOptionRow';

describe('FiqhSourceOptionRow', () => {
  it('is a checkbox named by its book, checked when chosen', async () => {
    const view = await renderUi(<FiqhSourceOptionRow checked label="كتاب تجريبي ١" onToggle={() => undefined} />);

    expect(view.getByRole('checkbox', { name: 'كتاب تجريبي ١' })).toHaveProp('accessibilityState', { checked: true, disabled: false });
  });

  it('is unchecked when it is left out', async () => {
    const view = await renderUi(<FiqhSourceOptionRow checked={false} label="كتاب تجريبي ١" onToggle={() => undefined} />);

    expect(view.getByRole('checkbox', { name: 'كتاب تجريبي ١' })).toHaveProp('accessibilityState', { checked: false, disabled: false });
  });

  it('calls onToggle when pressed', async () => {
    const onToggle = jest.fn();
    const view = await renderUi(<FiqhSourceOptionRow checked label="كتاب تجريبي ١" onToggle={onToggle} />);

    fireEvent.press(view.getByRole('checkbox', { name: 'كتاب تجريبي ١' }));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('cannot be pressed while disabled', async () => {
    const onToggle = jest.fn();
    const view = await renderUi(<FiqhSourceOptionRow checked disabled label="كتاب تجريبي ١" onToggle={onToggle} />);

    const row = view.getByRole('checkbox', { name: 'كتاب تجريبي ١' });
    expect(row).toHaveProp('accessibilityState', { checked: true, disabled: true });
    fireEvent.press(row);

    expect(onToggle).not.toHaveBeenCalled();
  });

  it('shows the name exactly as given', async () => {
    const name = 'كتاب تجريبي — ٣/١٢٤ ً';
    const view = await renderUi(<FiqhSourceOptionRow checked label={name} onToggle={() => undefined} />, { locale: 'en' });

    expect(view.getByText(name)).toBeOnTheScreen();
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhSourceOptionRow.tsx')).toEqual([]);
  });
});
