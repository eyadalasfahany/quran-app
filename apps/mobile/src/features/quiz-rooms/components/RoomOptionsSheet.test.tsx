import { readFileSync } from 'fs';
import { join } from 'path';

import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomOptionsSheet } from './RoomOptionsSheet';
import type { RoomCategoryView, RoomOptionsView } from './types';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0, top: 47 }),
}));

const HIDDEN = { includeHiddenElements: true } as const;

const VALUE: RoomOptionsView = {
  mode: 'timed',
  teams: false,
  seconds: 10,
  questionCount: 5,
  memberLimit: 6,
  categories: [],
  difficulty: 'mixed',
};

const CATEGORIES: RoomCategoryView[] = [
  { slug: 'fixture-a', name: 'فئة تجريبية أ' },
  { slug: 'fixture-b', name: 'فئة تجريبية ب' },
];

/** Lets the sheet's slide run to its end, as the device does. */
async function settle() {
  await act(async () => {
    jest.advanceTimersByTime(3000);
  });
}

function sheet(overrides: Partial<Parameters<typeof RoomOptionsSheet>[0]> = {}) {
  const onDone = jest.fn();
  const onClose = jest.fn();
  const props = { value: VALUE, minMembers: 1, categories: CATEGORIES, onDone, onClose, ...overrides };
  return { props, onDone, onClose };
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('RoomOptionsSheet', () => {
  it('shows every option of the room, with the room\u0027s current values', async () => {
    const { props } = sheet();
    await renderUi(<RoomOptionsSheet {...props} />);
    expect(screen.getByTestId('room-options-sheet-title', HIDDEN)).toHaveTextContent('خيارات اللعب');
    expect(screen.getByLabelText('طريقة اللعب', HIDDEN)).toBeTruthy();
    expect(screen.getByLabelText('ثواني كل سؤال', HIDDEN)).toBeTruthy();
    expect(screen.getByTestId('room-options-sheet-form-members', HIDDEN)).toBeTruthy();
    expect(screen.queryByLabelText('من يدخل الغرفة', HIDDEN)).toBeNull();
  });

  it('keeps a change as a draft and sends it once, on «تم», after the sheet has closed', async () => {
    const { props, onDone } = sheet();
    await renderUi(<RoomOptionsSheet {...props} />);
    await fireEvent.press(screen.getByRole('radio', { name: /الأسرع/ }));
    await fireEvent.press(screen.getByText('٣٠'));
    expect(onDone).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('room-options-sheet-done'));
    expect(onDone).not.toHaveBeenCalled();
    await settle();

    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith({ ...VALUE, mode: 'fastest', seconds: 30 });
  });

  it('sends the room unchanged when nothing was changed', async () => {
    const { props, onDone } = sheet();
    await renderUi(<RoomOptionsSheet {...props} />);
    await fireEvent.press(screen.getByTestId('room-options-sheet-done'));
    await settle();
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledWith(VALUE);
  });

  it('will not let the member limit go under the players already inside', async () => {
    const { props, onDone } = sheet({ value: { ...VALUE, memberLimit: 3 }, minMembers: 3 });
    await renderUi(<RoomOptionsSheet {...props} />);
    expect(screen.getByRole('button', { name: 'أقل', disabled: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'أقل', disabled: true }));
    await fireEvent.press(screen.getByTestId('room-options-sheet-done'));
    await settle();
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ memberLimit: 3 }));
  });

  it('opens the categories page from its row, and «تم» there only goes back to the options', async () => {
    const { props, onDone } = sheet();
    await renderUi(<RoomOptionsSheet {...props} />);
    await fireEvent.press(screen.getByTestId('room-options-sheet-form-categories'));
    expect(screen.getByTestId('room-options-sheet-title', HIDDEN)).toHaveTextContent('الأقسام');
    await fireEvent.press(screen.getByTestId('room-options-sheet-done'));
    await settle();
    expect(onDone).not.toHaveBeenCalled();
    expect(screen.getByTestId('room-options-sheet-form', HIDDEN)).toBeTruthy();
  });

  it('keeps a category switched on its page in the draft that «تم» sends', async () => {
    const { props, onDone } = sheet();
    await renderUi(<RoomOptionsSheet {...props} />);
    await fireEvent.press(screen.getByTestId('room-options-sheet-form-categories'));
    // Every category is on at first, so switching one off leaves the other as the choice.
    await fireEvent(screen.getByTestId('room-options-sheet-categories-fixture-a', HIDDEN), 'valueChange', false);
    await fireEvent.press(screen.getByTestId('room-options-sheet-done'));
    expect(screen.getByTestId('room-options-sheet-form')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('room-options-sheet-done'));
    await settle();
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ categories: ['fixture-b'] }));
  });

  it('hides the categories row when the phone has no categories yet', async () => {
    const { props } = sheet({ categories: [] });
    await renderUi(<RoomOptionsSheet {...props} />);
    expect(screen.queryByTestId('room-options-sheet-form-categories', HIDDEN)).toBeNull();
  });

  it('opens straight on the difficulty page when it is asked to, and sends the chosen difficulty on «تم»', async () => {
    const { props, onDone } = sheet({ page: 'difficulty' });
    await renderUi(<RoomOptionsSheet {...props} />);
    expect(screen.getByTestId('room-options-sheet-title', HIDDEN)).toHaveTextContent('الصعوبة');
    await fireEvent.press(screen.getByRole('radio', { name: /صعب/ }));
    await fireEvent.press(screen.getByTestId('room-options-sheet-done'));
    await settle();
    expect(onDone).toHaveBeenCalledWith(expect.objectContaining({ difficulty: 'hard' }));
  });

  it('reads the English words and lays out LTR', async () => {
    const { props } = sheet();
    await renderUi(<RoomOptionsSheet {...props} />, { locale: 'en' });
    expect(screen.getByTestId('room-options-sheet-title', HIDDEN)).toHaveTextContent('Game options');
    expect(screen.getByRole('button', { name: 'Done', hidden: true })).toBeTruthy();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomOptionsSheet.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
