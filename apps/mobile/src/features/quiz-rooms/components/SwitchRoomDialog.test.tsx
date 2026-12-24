import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { ThemeProvider } from '@/core/theme';

import { renderUi } from '../../../../jest/render-ui';

import { SwitchRoomDialog } from './SwitchRoomDialog';

describe('SwitchRoomDialog', () => {
  it('says the phone is already in a room, and offers to stay or switch', async () => {
    await renderUi(<SwitchRoomDialog onCancel={() => undefined} onConfirm={() => undefined} visible />);
    expect(screen.getByText('غادر غرفتك الحالية؟')).toBeTruthy();
    expect(screen.getByText('لا يمكن أن تكون في غرفتين. ستغادر غرفتك الحالية.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'ابقَ' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'غادر وادخل' })).toBeTruthy();
  });

  it('calls back once for staying, and once for switching, and never both', async () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();
    await renderUi(<SwitchRoomDialog onCancel={onCancel} onConfirm={onConfirm} visible />);
    await fireEvent.press(screen.getByRole('button', { name: 'ابقَ' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'غادر وادخل' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('draws nothing while it is not visible', async () => {
    await renderUi(<SwitchRoomDialog onCancel={() => undefined} onConfirm={() => undefined} visible={false} />);
    expect(screen.queryByText('غادر غرفتك الحالية؟')).toBeNull();
  });

  it('reports once it has hidden, after it was dismissed', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    const onHidden = jest.fn();
    const view = await renderUi(<SwitchRoomDialog onCancel={() => undefined} onConfirm={() => undefined} onHidden={onHidden} visible />);
    expect(onHidden).not.toHaveBeenCalled();
    await view.rerender(
      <ThemeProvider name="light">
        <SwitchRoomDialog onCancel={() => undefined} onConfirm={() => undefined} onHidden={onHidden} visible={false} />
      </ThemeProvider>,
    );
    await waitFor(() => expect(onHidden).toHaveBeenCalledTimes(1));
  });

  it('reads the English words in LTR', async () => {
    await renderUi(<SwitchRoomDialog onCancel={() => undefined} onConfirm={() => undefined} visible />, { locale: 'en' });
    expect(screen.getByText('Leave your current room?')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Leave and join' })).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'SwitchRoomDialog.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
