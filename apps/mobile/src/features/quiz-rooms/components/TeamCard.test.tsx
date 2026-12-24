import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { TeamCard } from './TeamCard';
import type { MemberGridLabels } from './MemberGrid';

const LABELS: MemberGridLabels = { ready: 'جاهز', notReady: 'لم يجهز', host: 'المنشئ', offline: 'غير متصل', removeHint: 'إخراج' };

describe('TeamCard', () => {
  it('names the team and tags the reader’s own team', async () => {
    await renderUi(
      <TeamCard iconName={() => 'الهلال'} joinLabel="انضم إليه" labels={LABELS} members={[]} mine mineLabel="فريقك" places={5} team="green" testID="team" title="الفريق الأخضر" />,
    );
    expect(screen.getByText('الفريق الأخضر')).toBeTruthy();
    expect(screen.getByTestId('team-mine')).toBeTruthy();
    expect(screen.queryByTestId('team-join')).toBeNull();
  });

  it('offers to join the other team, and calls back', async () => {
    const onJoin = jest.fn();
    await renderUi(
      <TeamCard iconName={() => 'الهلال'} joinLabel="انضم إليه" labels={LABELS} members={[]} mine={false} mineLabel="فريقك" onJoin={onJoin} places={5} team="gold" testID="team" title="الفريق الذهبي" />,
    );
    fireEvent.press(screen.getByTestId('team-join'));
    expect(onJoin).toHaveBeenCalledTimes(1);
  });
});
