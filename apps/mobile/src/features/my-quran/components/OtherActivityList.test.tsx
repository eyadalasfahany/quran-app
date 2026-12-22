import { fireEvent } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { OtherActivityList } from './OtherActivityList';

const totals = { listenSeconds: 2760, azkarSessions: 11, tasbih: 1240, hadith: 17, duas: 5 };

describe('OtherActivityList', () => {
  it.each(locales)('lists the five other parts of the app with their totals (%s)', async (locale) => {
    const view = await renderUi(<OtherActivityList onOpen={jest.fn()} totals={totals} />, { locale });
    expect(view.getByTestId('other-activity-listen')).toBeOnTheScreen();
    expect(view.getByTestId('other-activity-azkar')).toBeOnTheScreen();
    expect(view.getByTestId('other-activity-sibha')).toBeOnTheScreen();
    expect(view.getByTestId('other-activity-hadith')).toBeOnTheScreen();
    expect(view.getByTestId('other-activity-duas')).toBeOnTheScreen();
  });

  it('shows the listening minutes and the misbaha total in Arabic digits', async () => {
    const view = await renderUi(<OtherActivityList onOpen={jest.fn()} totals={totals} />);
    expect(view.getByText('٤٦ د')).toBeOnTheScreen();
    // formatNumber does not group thousands (the app's numeral style); the frame's «١٬٢٤٠» is a noted difference.
    expect(view.getByText('١٢٤٠')).toBeOnTheScreen();
  });

  it('opens the screen of the row pressed', async () => {
    const onOpen = jest.fn();
    const view = await renderUi(<OtherActivityList onOpen={onOpen} totals={totals} />);
    fireEvent.press(view.getByTestId('other-activity-hadith'));
    expect(onOpen).toHaveBeenCalledWith('hadith');
  });

  it('shows zeros calmly when nothing was done', async () => {
    const view = await renderUi(
      <OtherActivityList onOpen={jest.fn()} totals={{ listenSeconds: 0, azkarSessions: 0, tasbih: 0, hadith: 0, duas: 0 }} />,
    );
    expect(view.getByTestId('other-activity-azkar')).toBeOnTheScreen();
  });
});
