import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { ReadingLogSheetHeader } from './ReadingLogSheetHeader';

describe('ReadingLogSheetHeader', () => {
  it('shows the title as a header and a cancel button', async () => {
    const view = await renderUi(
      <ReadingLogSheetHeader cancelLabel="إلغاء" onCancel={jest.fn()} title="سجّل قراءتك" />,
    );

    expect(view.getByRole('header', { name: 'سجّل قراءتك' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'إلغاء' })).toBeOnTheScreen();
  });

  it('calls onCancel when cancel is pressed', async () => {
    const onCancel = jest.fn();
    const view = await renderUi(<ReadingLogSheetHeader cancelLabel="Cancel" onCancel={onCancel} title="Log" />, {
      locale: 'en',
    });

    await fireEvent.press(view.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/reading-stats/components/ReadingLogSheetHeader.tsx')).toEqual([]);
  });

  it('shows the brand chart tile beside the title', async () => {
    const view = await renderUi(<ReadingLogSheetHeader cancelLabel="إلغاء" onCancel={jest.fn()} title="سجّل قراءتك" />);

    expect(view.getByTestId('reading-log-header-icon', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});
