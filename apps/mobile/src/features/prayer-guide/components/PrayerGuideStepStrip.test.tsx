import { fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { GUIDE_STEPS } from '../data/steps';
import { PrayerGuideStepStrip } from './PrayerGuideStepStrip';

// The tablist is a container, which RNTL's role query skips (it is not an accessibility element): check its props.
const strip = () => screen.getByTestId('prayer-guide-step-strip');

function SelectableStrip() {
  const [index, setIndex] = useState(0);
  return <PrayerGuideStepStrip index={index} onSelect={setIndex} part="salah" />;
}

describe('PrayerGuideStepStrip', () => {
  it('draws a chip for every step of the part, in Arabic', async () => {
    await renderUi(<PrayerGuideStepStrip index={0} onSelect={jest.fn()} part="salah" />);

    expect(screen.getAllByRole('tab')).toHaveLength(GUIDE_STEPS.salah.length);
    expect(screen.getByRole('tab', { name: '٥ الركوع' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '١٧ سنن القراءة' })).toBeOnTheScreen();
  });

  it('marks the current step as selected', async () => {
    await renderUi(<PrayerGuideStepStrip index={4} onSelect={jest.fn()} part="salah" />);

    expect(screen.getByRole('tab', { name: '٥ الركوع', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '١ تكبيرة الإحرام', selected: false })).toBeOnTheScreen();
  });

  it('calls onSelect with the index of the pressed chip', async () => {
    const onSelect = jest.fn();
    await renderUi(<PrayerGuideStepStrip index={0} onSelect={onSelect} part="salah" />);

    await fireEvent.press(screen.getByRole('tab', { name: '١٧ سنن القراءة' }));
    expect(onSelect).toHaveBeenCalledWith(GUIDE_STEPS.salah.length - 1);
  });

  it('labels the strip and its chips in English', async () => {
    const onSelect = jest.fn();
    await renderUi(<PrayerGuideStepStrip index={4} onSelect={onSelect} part="salah" />, { locale: 'en' });

    expect(strip()).toHaveProp('accessibilityRole', 'tablist');
    expect(strip()).toHaveProp('accessibilityLabel', 'Prayer steps');
    expect(screen.getByRole('tab', { name: '5 Bowing (ruku)', selected: true })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('tab', { name: '6 Rising from ruku' }));
    expect(onSelect).toHaveBeenCalledWith(5);
  });

  it('is a tablist in Arabic', async () => {
    await renderUi(<PrayerGuideStepStrip index={0} onSelect={jest.fn()} part="wudu" />);

    expect(strip()).toHaveProp('accessibilityRole', 'tablist');
    expect(strip()).toHaveProp('accessibilityLabel', 'خطوات الوضوء');
  });

  it('uses the given accessibility label instead of the part\'s', async () => {
    await renderUi(<PrayerGuideStepStrip index={0} label="FIXTURE steps" onSelect={jest.fn()} part="salah" />);

    expect(strip()).toHaveProp('accessibilityLabel', 'FIXTURE steps');
  });

  it('shows the given items instead of the built-in steps (أحكام topics)', async () => {
    const onSelect = jest.fn();
    const items = [
      { key: 'fixture-a', title: 'FIXTURE topic A' },
      { key: 'fixture-b', title: 'FIXTURE topic B' },
    ];
    await renderUi(<PrayerGuideStepStrip index={0} items={items} onSelect={onSelect} part="fiqh" />);

    expect(screen.getAllByRole('tab')).toHaveLength(2);
    await fireEvent.press(screen.getByRole('tab', { name: '٢ FIXTURE topic B' }));
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('draws and reads no numbers when not numbered (النوافل)', async () => {
    await renderUi(<PrayerGuideStepStrip index={0} numbered={false} onSelect={jest.fn()} part="nafl" />);

    expect(screen.getByRole('tab', { name: 'صلاة الاستخارة', selected: true })).toBeOnTheScreen();
    expect(screen.queryByText('١')).toBeNull();
  });

  it('fills the row, so iOS keeps a short strip (النوافل) at the right in Arabic', async () => {
    await renderUi(<PrayerGuideStepStrip index={0} onSelect={jest.fn()} part="nafl" />);

    expect(StyleSheet.flatten(screen.getByTestId('prayer-guide-step-strip-scroll').props.contentContainerStyle)).toMatchObject({ flexGrow: 1 });
  });

  it('shows the selected chip on first layout without a glide, then glides to the next one', async () => {
    // The jest preset gives every ScrollView one shared scrollTo mock on its prototype.
    const { scrollTo } = ScrollView.prototype as unknown as { scrollTo: jest.Mock };
    scrollTo.mockClear();
    await renderUi(<SelectableStrip />);
    const layout = (id: string, x: number, width: number) =>
      fireEvent(screen.getByTestId(`prayer-guide-step-strip-${id}`), 'layout', { nativeEvent: { layout: { x, width } } });

    // In Arabic the first chip is at the right end of the content.
    await layout('0', 1500, 120);
    await layout('1', 1380, 100);
    expect(scrollTo).not.toHaveBeenCalled();
    await layout('scroll', 0, 400);
    expect(scrollTo).toHaveBeenLastCalledWith({ animated: false, x: 1360 });

    await fireEvent.press(screen.getByTestId('prayer-guide-step-strip-1'));
    expect(scrollTo).toHaveBeenLastCalledWith({ animated: true, x: 1230 });
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerGuideStepStrip.tsx')).toEqual([]);
  });
});
