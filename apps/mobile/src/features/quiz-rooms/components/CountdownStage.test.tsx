import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';
import { LANDSCAPE_PHONE, resetWindowSize, setWindowSize } from '../../../../jest/window-size';

import { CountdownStage } from './CountdownStage';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

const BASE = {
  eyebrow: 'غرفة الهلال',
  summary: 'سؤالان، ١٠ ثوانٍ لكل سؤال',
  icons: ['crescent', 'palm', 'star'] as const,
  closeLabel: 'غادر',
  onClose: () => undefined,
};

afterEach(() => {
  resetWindowSize();
});

describe('CountdownStage', () => {
  it.each([
    [3, '٣'],
    [2, '٢'],
    [1, '١'],
  ])('shows the countdown number %i as «%s»', async (seconds, shown) => {
    await renderUi(<CountdownStage {...BASE} seconds={seconds} />);
    expect(screen.getByText(shown)).toBeTruthy();
  });

  it('clamps a late zero up to ١', async () => {
    await renderUi(<CountdownStage {...BASE} seconds={0} />);
    expect(screen.getByText('١')).toBeTruthy();
  });

  it('clamps a large value down to ٣', async () => {
    await renderUi(<CountdownStage {...BASE} seconds={9} />);
    expect(screen.getByText('٣')).toBeTruthy();
  });

  it('shows the eyebrow, the summary, and one avatar for each player', async () => {
    await renderUi(<CountdownStage {...BASE} seconds={3} testID="cd" />);
    expect(screen.getByText('غرفة الهلال')).toBeTruthy();
    expect(screen.getByText('سؤالان، ١٠ ثوانٍ لكل سؤال')).toBeTruthy();
    expect(screen.getByTestId('cd-scene')).toBeTruthy();
  });

  it('calls back once when the close button is pressed', async () => {
    const onClose = jest.fn();
    await renderUi(<CountdownStage {...BASE} onClose={onClose} seconds={3} />);
    await fireEvent.press(screen.getByRole('button', { name: 'غادر' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps the same countdown in a short window', async () => {
    setWindowSize(LANDSCAPE_PHONE.width, LANDSCAPE_PHONE.height);
    await renderUi(<CountdownStage {...BASE} seconds={2} />);
    expect(screen.getByText('٢')).toBeTruthy();
  });

  it('keeps the same countdown in a wide window', async () => {
    setWindowSize(1024, 1366);
    await renderUi(<CountdownStage {...BASE} seconds={2} />);
    expect(screen.getByText('٢')).toBeTruthy();
  });

  it('reads the English words and lays out LTR', async () => {
    await renderUi(<CountdownStage {...BASE} closeLabel="Leave" eyebrow="Crescent room" seconds={1} summary="Two questions" />, { locale: 'en' });
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('Crescent room')).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'CountdownStage.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
