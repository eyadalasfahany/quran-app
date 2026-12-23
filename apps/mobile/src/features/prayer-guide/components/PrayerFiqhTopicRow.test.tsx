import { fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { PrayerFiqhTopicRow } from './PrayerFiqhTopicRow';

const topic = {
  slug: 'fixture-topic-1',
  position: 1,
  title: 'FIXTURE topic title',
  summary: 'FIXTURE summary',
};

describe('PrayerFiqhTopicRow', () => {
  it.each(locales)('renders title and calls onPress (%s)', async (locale) => {
    const onPress = jest.fn();
    await renderUi(<PrayerFiqhTopicRow onPress={onPress} topic={topic} />, { locale });
    await fireEvent.press(screen.getByRole('button', { name: 'FIXTURE topic title, FIXTURE summary' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerFiqhTopicRow.tsx')).toEqual([]);
  });
});