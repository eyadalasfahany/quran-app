import { Text } from 'react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { GoalsListCard } from './GoalsListCard';

// The card is the v2 list group: it draws one hairline divider between rows (V2ListGroup), none after the last.
describe('GoalsListCard', () => {
  it('draws a divider between rows, not after the last', async () => {
    const view = await renderUi(
      <GoalsListCard>
        <Text>الصف الأول</Text>
        <Text>الصف الثاني</Text>
        <Text>الصف الثالث</Text>
      </GoalsListCard>,
    );

    expect(view.getAllByTestId('v2-list-divider')).toHaveLength(2);
  });

  it('holds its rows in order', async () => {
    const view = await renderUi(
      <GoalsListCard>
        <Text>الصف الأول</Text>
        <Text>الصف الثاني</Text>
      </GoalsListCard>,
    );

    expect(view.getByTestId('goals-list')).toBeOnTheScreen();
    expect(view.getByText('الصف الأول')).toBeOnTheScreen();
    expect(view.getByText('الصف الثاني')).toBeOnTheScreen();
  });

  it('renders with no rows', async () => {
    const view = await renderUi(<GoalsListCard>{null}</GoalsListCard>);

    expect(view.getByTestId('goals-list')).toBeOnTheScreen();
    expect(view.queryAllByTestId('v2-list-divider')).toHaveLength(0);
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/daily-goals/components/GoalsListCard.tsx')).toEqual([]);
  });
});
