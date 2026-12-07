import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';

import { PrayerFiqhTopicList } from './PrayerFiqhTopicList';

describe('PrayerFiqhTopicList', () => {
  it('selects a topic slug', async () => {
    const onSelectTopic = jest.fn();
    await renderUi(
      <PrayerFiqhTopicList
        onSelectTopic={onSelectTopic}
        topics={[{ slug: 'fixture-topic-1', position: 1, title: 'FIXTURE topic', summary: null }]}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'FIXTURE topic' }));
    expect(onSelectTopic).toHaveBeenCalledWith('fixture-topic-1');
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/prayer-guide/components/PrayerFiqhTopicList.tsx')).toEqual([]);
  });
});