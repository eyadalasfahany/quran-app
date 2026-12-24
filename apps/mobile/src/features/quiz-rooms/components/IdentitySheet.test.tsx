import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { IdentitySheet } from './IdentitySheet';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

const ITEMS = [
  { icon: 'crescent' as const, label: 'الهلال' },
  { icon: 'star' as const, label: 'النجمة' },
];

function props(overrides: Partial<Parameters<typeof IdentitySheet>[0]> = {}) {
  return {
    visible: true,
    title: 'أيقونتك واسمك',
    items: ITEMS,
    icon: null,
    name: '',
    iconLabel: 'أيقونتك',
    nameLabel: 'اسمك (اختياري)',
    namePlaceholder: 'الهلال',
    nameHelper: 'يراه من في الغرفة فقط',
    doneLabel: 'تم',
    onIconChange: jest.fn(),
    onNameChange: jest.fn(),
    onDone: jest.fn(),
    onClose: jest.fn(),
    ...overrides,
  };
}

describe('IdentitySheet', () => {
  it('needs an icon before «تم» works', async () => {
    const onDone = jest.fn();
    await renderUi(<IdentitySheet {...props({ onDone })} />);
    fireEvent.press(screen.getByRole('button', { name: 'تم' }));
    expect(onDone).not.toHaveBeenCalled();
  });

  it('passes the picked icon and the typed name', async () => {
    const onIconChange = jest.fn();
    const onNameChange = jest.fn();
    await renderUi(<IdentitySheet {...props({ onIconChange, onNameChange, icon: 'star', name: 'سارة' })} />);
    fireEvent.press(screen.getByRole('radio', { name: 'الهلال' }));
    expect(onIconChange).toHaveBeenCalledWith('crescent');
    expect(onNameChange).not.toHaveBeenCalled();
  });

  it('calls done once, after the sheet has gone, so it may open a dialog or a screen', async () => {
    jest.useFakeTimers();
    const onClose = jest.fn();
    const onDone = jest.fn(() => expect(screen.queryByTestId('identity-sheet-modal', { includeHiddenElements: true })).toBeNull());
    await renderUi(<IdentitySheet {...props({ onClose, onDone, icon: 'star' })} />);
    await fireEvent.press(screen.getByTestId('identity-sheet-done'));
    expect(onDone).not.toHaveBeenCalled();
    await act(async () => {
      jest.advanceTimersByTime(3_000);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('is disabled while busy', async () => {
    await renderUi(<IdentitySheet {...props({ busy: true, icon: 'star' })} />);
    expect(screen.getByTestId('identity-sheet-done')).toBeDisabled();
  });

  it('reads in English too', async () => {
    await renderUi(<IdentitySheet {...props({ icon: 'star', doneLabel: 'Done', title: 'Your icon and name' })} />, { locale: 'en' });
    expect(screen.getByText('Done')).toBeTruthy();
  });
});
