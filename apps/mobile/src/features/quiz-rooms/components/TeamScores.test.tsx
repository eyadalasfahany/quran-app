import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { TeamScores } from './TeamScores';

describe('TeamScores', () => {
  it('shows each team’s share as a percent, named by team', async () => {
    await renderUi(<TeamScores gold={{ points: 7, percent: 70 }} green={{ points: 9, percent: 73 }} testID="scores" />);
    expect(screen.getByText('الفريق الأخضر')).toBeTruthy();
    expect(screen.getByText('٧٣٪')).toBeTruthy();
    expect(screen.getByText('٧٠٪')).toBeTruthy();
    expect(screen.getByLabelText('الفريق الذهبي، ٧٠٪')).toBeTruthy();
  });
});
