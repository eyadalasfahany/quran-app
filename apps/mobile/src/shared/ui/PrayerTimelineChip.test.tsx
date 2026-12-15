import { flatStyle, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { PrayerTimelineChip } from './PrayerTimelineChip';

const light = themes.light.colors;
const hidden = { includeHiddenElements: true };

describe('PrayerTimelineChip', () => {
  it('reads the label and time as one item, with no state word when later', async () => {
    const view = await renderUi(
      <PrayerTimelineChip label="العصر" prayer="asr" state="later" testID="chip" time="٣:٤٥" />,
    );

    expect(view.getByText('العصر')).toBeOnTheScreen();
    expect(view.getByText('٣:٤٥')).toBeOnTheScreen();
    expect(view.getByLabelText('العصر ٣:٤٥')).toBeOnTheScreen();
  });

  it('adds «، القادمة» for the next prayer', async () => {
    const view = await renderUi(<PrayerTimelineChip label="المغرب" prayer="maghrib" state="next" time="٦:١٠" />);

    expect(view.getByLabelText('المغرب ٦:١٠، القادمة')).toBeOnTheScreen();
  });

  it('adds «، انقضت» for a prayer that has passed', async () => {
    const view = await renderUi(<PrayerTimelineChip label="الفجر" prayer="fajr" state="done" time="٤:٥٠" />);

    expect(view.getByLabelText('الفجر ٤:٥٠، انقضت')).toBeOnTheScreen();
  });

  it('fills the done chip gold', async () => {
    const view = await renderUi(
      <PrayerTimelineChip label="الفجر" prayer="fajr" state="done" testID="chip" time="٤:٥٠" />,
    );

    expect(flatStyle(view.getByTestId('chip-chip', hidden).props.style)).toMatchObject({
      backgroundColor: light.heroAccent,
      borderColor: light.heroAccent,
      borderWidth: 1,
    });
  });

  it('fills the next chip white with a 2 pt gold border', async () => {
    const view = await renderUi(
      <PrayerTimelineChip label="المغرب" prayer="maghrib" state="next" testID="chip" time="٦:١٠" />,
    );

    expect(flatStyle(view.getByTestId('chip-chip', hidden).props.style)).toMatchObject({
      backgroundColor: light.heroInk,
      borderColor: light.heroAccent,
      borderWidth: 2,
    });
  });

  it('draws the later chip with a white 10% fill and a white 30% border as overlays, not a raw alpha', async () => {
    const view = await renderUi(
      <PrayerTimelineChip label="العشاء" prayer="isha" state="later" testID="chip" time="٩:٠٠" />,
    );

    expect(flatStyle(view.getByTestId('chip-fill', hidden).props.style)).toMatchObject({
      backgroundColor: light.heroInk,
      opacity: 0.1,
    });
    expect(flatStyle(view.getByTestId('chip-border', hidden).props.style)).toMatchObject({
      borderColor: light.heroInk,
      opacity: 0.3,
    });
    expect(flatStyle(view.getByTestId('chip-chip', hidden).props.style).backgroundColor).toBeUndefined();
  });

  it('colours the next label in heroAccent', async () => {
    const view = await renderUi(<PrayerTimelineChip label="الظهر" prayer="dhuhr" state="next" time="١٢:٠٠" />);

    expect(flatStyle(view.getByText('الظهر').props.style).color).toBe(light.heroAccent);
  });

  it.each([
    ['ar', 'Asr 3:45، القادمة'],
    ['en', 'Asr 3:45, next'],
  ] as const)('renders under %s with the label «%s»', async (locale, name) => {
    const view = await renderUi(<PrayerTimelineChip label="Asr" prayer="asr" state="next" time="3:45" />, { locale });

    expect(view.getByLabelText(name)).toBeOnTheScreen();
  });

  it('shares the row up to 70 pt, so five chips fit a narrow hero', async () => {
    const view = await renderUi(<PrayerTimelineChip label="العشاء" prayer="isha" state="later" testID="chip" time="٧:٠٠" />);

    expect(flatStyle(view.getByTestId('chip').props.style)).toMatchObject({ flex: 1, maxWidth: 70 });
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('PrayerTimelineChip.tsx')).toEqual([]);
  });
});
