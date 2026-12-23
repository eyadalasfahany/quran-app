import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { PrayerFiqhTopicDetail } from './PrayerFiqhTopicDetail';

const topic = {
  slug: 'fixture-topic-1',
  title: 'FIXTURE topic title',
  summary: 'FIXTURE summary',
  items: [
    {
      slug: 'fixture-item-1',
      kind: 'note',
      position: 1,
      title: null,
      body: 'FIXTURE body text 1 — not a ruling',
      references: [],
      children: [],
    },
  ],
};

describe('PrayerFiqhTopicDetail', () => {
  it('shows the topic header and returns to the list', async () => {
    const onBack = jest.fn();
    await renderUi(<PrayerFiqhTopicDetail onBack={onBack} topic={topic} />);
    expect(screen.getByRole('header', { name: 'FIXTURE topic title' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'العودة إلى الموضوعات' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerFiqhTopicDetail.tsx')).toEqual([]);
  });
});