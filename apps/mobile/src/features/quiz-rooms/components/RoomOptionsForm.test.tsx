import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { RoomOptionsForm, type RoomOptionsFormValue } from './RoomOptionsForm';

const VALUE: RoomOptionsFormValue = {
  visibility: 'private',
  mode: 'timed',
  teams: false,
  seconds: 10,
  questionCount: 10,
  memberLimit: 10,
  categories: [],
  difficulty: 'mixed',
};
const PICKERS = { categoriesValue: 'الكل', difficultyValue: 'متدرجة', onPickCategories: () => undefined, onPickDifficulty: () => undefined };

describe('RoomOptionsForm', () => {
  it('shows every option, and the visibility only when the room is created', async () => {
    await renderUi(<RoomOptionsForm {...PICKERS} minMembers={1} onChange={() => undefined} showVisibility testID="form" value={VALUE} />);
    expect(screen.getByLabelText('من يدخل الغرفة')).toBeTruthy();
    expect(screen.getByLabelText('طريقة اللعب')).toBeTruthy();
    expect(screen.getByTestId('form-members')).toBeTruthy();
  });

  it('hides the visibility choice in the lobby', async () => {
    await renderUi(<RoomOptionsForm {...PICKERS} minMembers={1} onChange={() => undefined} showVisibility={false} value={VALUE} />);
    expect(screen.queryByLabelText('من يدخل الغرفة')).toBeNull();
  });

  it('will not let the member limit go below the people already in the room', async () => {
    const onChange = jest.fn();
    await renderUi(<RoomOptionsForm {...PICKERS} minMembers={4} onChange={onChange} showVisibility={false} value={{ ...VALUE, memberLimit: 4 }} />);
    const less = screen.getByLabelText('أقل');
    expect(less.props.accessibilityState?.disabled ?? less.props.disabled).toBeTruthy();
    fireEvent.press(less);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('reports a changed seconds choice as a number', async () => {
    const onChange = jest.fn();
    await renderUi(<RoomOptionsForm {...PICKERS} minMembers={1} onChange={onChange} showVisibility={false} value={VALUE} />);
    fireEvent.press(screen.getByText('٣٠'));
    expect(onChange).toHaveBeenCalledWith({ seconds: 30 });
  });

  it('opens the categories and difficulty pickers from their rows', async () => {
    const onPickCategories = jest.fn();
    const onPickDifficulty = jest.fn();
    await renderUi(
      <RoomOptionsForm {...PICKERS} minMembers={1} onChange={() => undefined} onPickCategories={onPickCategories} onPickDifficulty={onPickDifficulty} showVisibility={false} value={VALUE} />,
    );
    fireEvent.press(screen.getByTestId('room-options-form-categories'));
    fireEvent.press(screen.getByTestId('room-options-form-difficulty'));
    expect(onPickCategories).toHaveBeenCalledTimes(1);
    expect(onPickDifficulty).toHaveBeenCalledTimes(1);
  });
});
