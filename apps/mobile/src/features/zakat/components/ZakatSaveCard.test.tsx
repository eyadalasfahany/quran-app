import { act, fireEvent, screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { ZakatSaveCard } from './ZakatSaveCard';

const saved = {
  savedAt: new Date(2026, 11, 21, 12, 0, 0, 0),
  hijri: { year: 1448, month: 7, day: 2 },
};

describe('ZakatSaveCard', () => {
  it('shows the hawl-not-yet note and save button when unsaved and hawl is not complete', async () => {
    await renderUi(
      <ZakatSaveCard
        hawlComplete={false}
        onClear={jest.fn()}
        onReminderChange={jest.fn()}
        onSave={jest.fn()}
        reminderOn={false}
        saved={null}
      />,
    );
    expect(screen.getByText('ابدأ حولك من اليوم')).toBeTruthy();
    expect(
      screen.getByText(
        'إن لم يمرّ الحول بعد، احفظ تاريخ اليوم الهجري بداية لحولك، فنذكّرك عند تمامه. يُحفظ التاريخ الهجري فقط، بلا أي مبلغ.',
      ),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'احفظ اليوم بداية لحولي' })).toBeTruthy();
  });

  it('still offers save today when hawl is unanswered', async () => {
    await renderUi(
      <ZakatSaveCard
        hawlComplete={null}
        onClear={jest.fn()}
        onReminderChange={jest.fn()}
        onSave={jest.fn()}
        reminderOn={false}
        saved={null}
      />,
    );
    expect(screen.getByTestId('zakat-save-today')).toBeTruthy();
  });

  it('shows the saved date, anniversary, reminder toggle and the two actions', async () => {
    await renderUi(
      <ZakatSaveCard
        hawlComplete={false}
        onClear={jest.fn()}
        onReminderChange={jest.fn()}
        onSave={jest.fn()}
        reminderOn
        saved={saved}
      />,
    );
    expect(screen.getByText('زكاتي المحفوظة')).toBeTruthy();
    expect(screen.getByText('بداية حولك')).toBeTruthy();
    expect(screen.getByTestId('zakat-save-start')).toBeTruthy();
    expect(screen.getByText(/يتمّ حولك في/)).toBeTruthy();
    expect(screen.getByRole('switch', { name: 'ذكّرني عند تمام الحول' })).toBeTruthy();
    expect(screen.getByText('تنبيه قبل بأيام وتنبيه في اليوم نفسه، بلا أي مبلغ.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'احفظ اليوم من جديد' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'مسح التاريخ' })).toBeTruthy();
    expect(screen.getByText('احفظ اليوم من جديد').props.numberOfLines).toBe(1);
    expect(screen.getByText('مسح التاريخ').props.numberOfLines).toBe(1);
  });

  it('calls onSave from the unsaved button', async () => {
    const onSave = jest.fn();
    await renderUi(
      <ZakatSaveCard
        hawlComplete={false}
        onClear={jest.fn()}
        onReminderChange={jest.fn()}
        onSave={onSave}
        reminderOn={false}
        saved={null}
      />,
    );
    await act(async () => {
      fireEvent.press(screen.getByTestId('zakat-save-today'));
    });
    expect(onSave).toHaveBeenCalled();
  });

  it('calls onClear from the saved card', async () => {
    const onClear = jest.fn();
    await renderUi(
      <ZakatSaveCard
        hawlComplete={false}
        onClear={onClear}
        onReminderChange={jest.fn()}
        onSave={jest.fn()}
        reminderOn
        saved={saved}
      />,
    );
    await act(async () => {
      fireEvent.press(screen.getByTestId('zakat-save-clear'));
    });
    expect(onClear).toHaveBeenCalled();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(
      <ZakatSaveCard
        hawlComplete={false}
        onClear={jest.fn()}
        onReminderChange={jest.fn()}
        onSave={jest.fn()}
        reminderOn={false}
        saved={null}
      />,
      { locale },
    );
    expect(screen.getByTestId('zakat-save')).toBeTruthy();
  });
});
