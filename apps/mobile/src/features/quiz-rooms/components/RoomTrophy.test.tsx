import { readFileSync } from 'fs';
import { join } from 'path';

import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomTrophy } from './RoomTrophy';

const HIDDEN = { includeHiddenElements: true } as const;

describe('RoomTrophy', () => {
  it('is an image with the label the screen gives it', async () => {
    await renderUi(<RoomTrophy height={92} label="كأس المركز الأول" />);
    expect(screen.getByRole('image', { name: 'كأس المركز الأول' })).toBeTruthy();
  });

  it('shows the winner\u0027s icon at its foot when there is one', async () => {
    await renderUi(<RoomTrophy height={104} icon="crescent" label="كأس" testID="trophy" />);
    expect(screen.getByTestId('trophy-icon', HIDDEN)).toBeTruthy();
  });

  it('is the trophy alone, with no icon, for a tie or a team', async () => {
    await renderUi(<RoomTrophy height={92} label="كأس" testID="trophy" />);
    expect(screen.queryByTestId('trophy-icon', HIDDEN)).toBeNull();
  });

  it('labels the trophy in English, in LTR', async () => {
    await renderUi(<RoomTrophy height={92} label="First place trophy" />, { locale: 'en' });
    expect(screen.getByRole('image', { name: 'First place trophy' })).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomTrophy.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
