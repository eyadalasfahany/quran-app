import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomHowToSheet } from './RoomHowToSheet';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

describe('RoomHowToSheet', () => {
  it('opens on the part it is given, with its three parts to switch between', async () => {
    await renderUi(<RoomHowToSheet initialPart="create" onDismiss={() => undefined} visible />);
    expect(screen.getByText('كيف نلعب؟', { includeHiddenElements: true, exact: false })).toBeTruthy();
    expect(screen.getByText('إنشاء غرفة')).toBeTruthy();
    expect(screen.getByText('الدخول')).toBeTruthy();
    expect(screen.getByText('اللعب')).toBeTruthy();
  });

  it('switches to the joining part and shows its rows', async () => {
    await renderUi(<RoomHowToSheet initialPart="create" onDismiss={() => undefined} visible />);
    await fireEvent.press(screen.getByRole('tab', { name: 'الدخول' }));
    expect(await screen.findByText('برابط')).toBeTruthy();
    expect(screen.getByText('برمز')).toBeTruthy();
  });

  it('switches to the playing part and says the rules', async () => {
    await renderUi(<RoomHowToSheet initialPart="create" onDismiss={() => undefined} visible />);
    await fireEvent.press(screen.getByRole('tab', { name: 'اللعب' }));
    expect(await screen.findByText('مكانك محفوظ')).toBeTruthy();
  });
});
