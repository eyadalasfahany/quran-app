import { act, fireEvent, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { ThemeProvider } from '@/core/theme';

import { renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { ExactAlarmDialog } from './ExactAlarmDialog';

const TITLE_AR = 'اجعل الأذان في وقته';
const STEP_1_AR = 'اضغط «فتح الإعدادات»';
const STEP_3_AR = 'ارجع إلى طيبة، وستُضبط التنبيهات تلقائيًا';

describe('ExactAlarmDialog', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows the title, the three numbered steps and both actions when visible', async () => {
    const view = await renderUi(<ExactAlarmDialog onClose={jest.fn()} onConfirm={jest.fn()} visible />);

    expect(view.getByText(TITLE_AR)).toBeOnTheScreen();
    expect(view.getByTestId('exact-alarm-steps')).toBeOnTheScreen();
    expect(view.getByText(STEP_1_AR)).toBeOnTheScreen();
    expect(view.getByText(STEP_3_AR)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'فتح الإعدادات' })).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'إلغاء' })).toBeOnTheScreen();
  });

  it('draws the alarm badge for both platforms', async () => {
    const view = await renderUi(<ExactAlarmDialog onClose={jest.fn()} onConfirm={jest.fn()} visible />);

    expect(view.getByTestId('exact-alarm-dialog-icon-glyph', { includeHiddenElements: true }).props.children.props.name).toEqual({
      ios: 'bell.badge',
      android: 'alarm',
    });
  });

  it('calls onHidden once the dialog has closed, not when it starts closing', async () => {
    // Android reports the modal as gone when `visible` turns false; iOS does it through the Modal's onDismiss.
    const platform = jest.replaceProperty(Platform, 'OS', 'android');
    const onHidden = jest.fn();
    const ui = (visible: boolean) => (
      <ExactAlarmDialog onClose={jest.fn()} onConfirm={jest.fn()} onHidden={onHidden} visible={visible} />
    );
    const view = await renderUi(ui(true), { locale: 'en' });
    expect(onHidden).not.toHaveBeenCalled();

    await act(async () => {
      view.rerender(<ThemeProvider name="light">{ui(false)}</ThemeProvider>);
    });

    await waitFor(() => expect(onHidden).toHaveBeenCalledTimes(1));
    platform.restore();
  });

  it('calls onConfirm when the Settings action is pressed', async () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    const view = await renderUi(<ExactAlarmDialog onClose={onClose} onConfirm={onConfirm} visible />);

    fireEvent.press(view.getByRole('button', { name: 'فتح الإعدادات' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('calls onClose without confirming when cancelled', async () => {
    const onConfirm = jest.fn();
    const onClose = jest.fn();
    const view = await renderUi(<ExactAlarmDialog onClose={onClose} onConfirm={onConfirm} visible />);

    fireEvent.press(view.getByRole('button', { name: 'إلغاء' }));

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('renders no dialog while closed', async () => {
    const view = await renderUi(<ExactAlarmDialog onClose={jest.fn()} onConfirm={jest.fn()} visible={false} />);

    expect(view.queryByText(TITLE_AR)).toBeNull();
  });

  it.each([
    ['ar', TITLE_AR, 'فتح الإعدادات'],
    ['en', 'Keep the adhan on time', 'Open Settings'],
  ] as const)('renders the copy in %s, with the dialog test id', async (locale, title, action) => {
    const view = await renderUi(<ExactAlarmDialog onClose={jest.fn()} onConfirm={jest.fn()} visible />, { locale });

    expect(view.getByTestId('exact-alarm-dialog')).toBeOnTheScreen();
    expect(view.getByText(title)).toBeOnTheScreen();
    expect(view.getByRole('button', { name: action })).toBeOnTheScreen();
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/salah/components/ExactAlarmDialog.tsx')).toEqual([]);
  });
});
