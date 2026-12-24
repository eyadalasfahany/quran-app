import { fireEvent, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { useExactAlarmNotice } from '../hooks/useExactAlarmNotice';

import { ExactAlarmNotice } from './ExactAlarmNotice';

jest.mock('../hooks/useExactAlarmNotice', () => ({ useExactAlarmNotice: jest.fn() }));

const NOTICE_TITLE_AR = 'قد تتأخر تنبيهات الصلاة';
const NOTICE_BODY_AR = 'اسمح لطيبة بضبط المنبّهات لتصلك في وقتها';
const DIALOG_TITLE_AR = 'اجعل الأذان في وقته';
const OPEN_AR = 'فتح الإعدادات';

describe('ExactAlarmNotice', () => {
  let grant: jest.Mock;
  let platform: { restore: () => void } | undefined;

  beforeEach(() => {
    jest.clearAllMocks();
    grant = jest.fn(() => Promise.resolve());
    jest.mocked(useExactAlarmNotice).mockReturnValue({ visible: true, grant });
    // Android reports the dialog as gone when it is hidden, so the grant runs from onHidden there.
    platform = jest.replaceProperty(Platform, 'OS', 'android');
  });

  afterEach(() => {
    platform?.restore();
    platform = undefined;
  });

  it('renders no row while hidden, so it leaves no gap', async () => {
    jest.mocked(useExactAlarmNotice).mockReturnValue({ visible: false, grant });

    const view = await renderUi(<ExactAlarmNotice />);

    expect(view.queryByTestId('salah-exact-alarm')).toBeNull();
  });

  it('shows the notice row with its title and body in Arabic', async () => {
    const view = await renderUi(<ExactAlarmNotice />);

    expect(view.getByTestId('salah-exact-alarm')).toBeOnTheScreen();
    expect(view.getByText(NOTICE_TITLE_AR)).toBeOnTheScreen();
    expect(view.getByText(NOTICE_BODY_AR)).toBeOnTheScreen();
  });

  it('shows the notice in English', async () => {
    const view = await renderUi(<ExactAlarmNotice />, { locale: 'en' });

    expect(view.getByRole('button', { name: 'Prayer alerts may arrive late' })).toBeOnTheScreen();
    expect(view.getByText('Allow Taybah to set alarms so they arrive on time')).toBeOnTheScreen();
  });

  it('opens the dialog when the notice is pressed', async () => {
    const view = await renderUi(<ExactAlarmNotice />);
    expect(view.queryByText(DIALOG_TITLE_AR)).toBeNull();

    await fireEvent.press(view.getByRole('button', { name: NOTICE_TITLE_AR }));

    await waitFor(() => expect(view.getByText(DIALOG_TITLE_AR)).toBeOnTheScreen());
    expect(view.getByTestId('exact-alarm-steps')).toBeOnTheScreen();
  });

  it('cancel only closes the dialog and never grants', async () => {
    const view = await renderUi(<ExactAlarmNotice />);
    await fireEvent.press(view.getByRole('button', { name: NOTICE_TITLE_AR }));
    await waitFor(() => expect(view.getByText(DIALOG_TITLE_AR)).toBeOnTheScreen());

    await fireEvent.press(view.getByRole('button', { name: 'إلغاء' }));

    await waitFor(() => expect(view.queryByText(DIALOG_TITLE_AR, { includeHiddenElements: true })).toBeNull());
    expect(grant).not.toHaveBeenCalled();
  });

  it('confirm closes the dialog and grants once it has gone, not while it is still closing', async () => {
    let titleWhenGranted: unknown = 'not granted yet';
    let view: ReturnType<typeof renderUi> extends Promise<infer V> ? V : never;
    grant.mockImplementation(() => {
      titleWhenGranted = view.queryByText(DIALOG_TITLE_AR, { includeHiddenElements: true });
      return Promise.resolve();
    });
    view = await renderUi(<ExactAlarmNotice />);
    await fireEvent.press(view.getByRole('button', { name: NOTICE_TITLE_AR }));
    await waitFor(() => expect(view.getByText(DIALOG_TITLE_AR)).toBeOnTheScreen());

    await fireEvent.press(view.getByRole('button', { name: OPEN_AR }));

    await waitFor(() => expect(grant).toHaveBeenCalledTimes(1));
    // The dialog had left the screen by the time the system screen was asked for.
    expect(titleWhenGranted).toBeNull();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/salah/components/ExactAlarmNotice.tsx')).toEqual([]);
  });
});
