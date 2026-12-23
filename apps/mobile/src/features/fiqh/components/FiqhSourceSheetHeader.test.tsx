// The source sheet's title row: «إعادة الضبط», the title and «تم» (frame FiqhSourceFilter).
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { FiqhSourceSheetHeader } from './FiqhSourceSheetHeader';

describe('FiqhSourceSheetHeader', () => {
  it('shows the title as a header with the reset and done buttons', async () => {
    const view = await renderUi(
      <FiqhSourceSheetHeader doneLabel="تم" onDone={() => undefined} onReset={() => undefined} resetLabel="إعادة الضبط" title="المصادر" />,
    );

    expect(view.getByRole('header', { name: 'المصادر' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'إعادة الضبط' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'تم' })).toBeOnTheScreen();
  });

  it('calls onReset and onDone when those buttons are pressed', async () => {
    const onReset = jest.fn();
    const onDone = jest.fn();
    const view = await renderUi(
      <FiqhSourceSheetHeader doneLabel="تم" onDone={onDone} onReset={onReset} resetLabel="إعادة الضبط" title="المصادر" />,
    );

    fireEvent.press(view.getByRole('button', { name: 'إعادة الضبط' }));
    fireEvent.press(view.getByRole('button', { name: 'تم' }));

    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhSourceSheetHeader.tsx')).toEqual([]);
  });
});
