import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomTopBar } from './RoomTopBar';

describe('RoomTopBar', () => {
  it('shows the title and the subtitle, and a back button', async () => {
    await renderUi(<RoomTopBar onBack={() => undefined} subtitle="٦ أرقام" title="غرفة جديدة" />);
    expect(screen.getByText('غرفة جديدة')).toBeTruthy();
    expect(screen.getByText('٦ أرقام')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'رجوع' })).toBeTruthy();
  });

  it('calls back once when the back button is pressed', async () => {
    const onBack = jest.fn();
    await renderUi(<RoomTopBar onBack={onBack} title="ادخل غرفة" />);
    await fireEvent.press(screen.getByRole('button', { name: 'رجوع' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('leaves out the help button when no help callback is given', async () => {
    await renderUi(<RoomTopBar onBack={() => undefined} title="t" />);
    expect(screen.queryByRole('button', { name: 'كيف نلعب؟' })).toBeNull();
  });

  it('shows the help button when a help callback is given, and calls back once', async () => {
    const onHelp = jest.fn();
    await renderUi(<RoomTopBar onBack={() => undefined} onHelp={onHelp} title="t" />);
    await fireEvent.press(screen.getByRole('button', { name: 'كيف نلعب؟' }));
    expect(onHelp).toHaveBeenCalledTimes(1);
  });

  it('reads the English back label in LTR', async () => {
    await renderUi(<RoomTopBar onBack={() => undefined} title="Join a room" />, { locale: 'en' });
    expect(screen.getByRole('button', { name: 'Back' })).toBeTruthy();
    expect(screen.getByText('Join a room')).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomTopBar.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
