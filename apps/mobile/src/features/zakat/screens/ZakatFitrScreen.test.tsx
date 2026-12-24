import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { renderUi } from '../../../../jest/render-ui';
import { storage, storageKeys } from '@/core/storage/mmkv';

import { ZakatFitrScreen } from './ZakatFitrScreen';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() }, useFocusEffect: jest.fn(), useIsFocused: () => true }));

const metrics = { frame: { height: 844, width: 390, x: 0, y: 0 }, insets: { bottom: 34, left: 0, right: 0, top: 59 } };

function renderScreen(locale?: 'ar' | 'en') {
  return renderUi(
    <SafeAreaProvider initialMetrics={metrics}>
      <ZakatFitrScreen />
    </SafeAreaProvider>,
    locale ? { locale } : undefined,
  );
}

async function pickMadhhab(label: string) {
  await act(async () => {
    fireEvent.press(screen.getByRole('tab', { name: label }));
  });
}

describe('ZakatFitrScreen', () => {
  beforeEach(() => {
    storage.remove(storageKeys.zakat.madhhab);
    storage.remove(storageKeys.zakat.currency);
    jest.mocked(router.push).mockClear();
  });

  it('asks for a madhhab first, with only the picker and the caption', async () => {
    await renderScreen();

    expect(screen.getByTestId('zakat-fitr-screen')).toBeTruthy();
    expect(screen.getByText('اختر مذهبك أولًا ليظهر المقدار، فالمذاهب تختلف فيه وفي إخراج القيمة نقودًا.')).toBeTruthy();
    expect(screen.queryByTestId('zakat-fitr-notice')).toBeNull();
    expect(screen.queryByTestId('zakat-fitr-summary')).toBeNull();
  });

  it('shows the cards in order once a madhhab is picked, and remembers it', async () => {
    await renderScreen();
    await pickMadhhab('حنفي');

    expect(screen.getByTestId('zakat-fitr-notice')).toBeTruthy();
    expect(screen.getByTestId('zakat-fitr-people')).toBeTruthy();
    expect(screen.getByTestId('zakat-fitr-food')).toBeTruthy();
    expect(screen.getByTestId('zakat-fitr-value')).toBeTruthy();
    expect(screen.getByTestId('zakat-fitr-when')).toBeTruthy();
    expect(screen.getByTestId('zakat-fitr-summary')).toBeTruthy();
    expect(storage.getString(storageKeys.zakat.madhhab)).toBe('hanafi');
  });

  it('shows no value card for Shafi\'i, which does not allow money', async () => {
    await renderScreen();
    await pickMadhhab('شافعي');

    expect(screen.queryByTestId('zakat-fitr-value')).toBeNull();
    expect(screen.getByTestId('zakat-fitr-summary')).toBeTruthy();
  });

  it('updates the total when the people count changes', async () => {
    await renderScreen();
    await pickMadhhab('حنفي');

    // At one person the per-person line and the total read the same.
    expect(screen.getAllByText('١٫٩ كغ حنطة').length).toBeGreaterThan(0);
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        fireEvent.press(screen.getByRole('button', { name: 'زيادة عدد الأفراد' }));
      });
    }

    expect(screen.getByText('٧٫٦ كغ حنطة')).toBeTruthy();
  });

  it('adds the money total for Dar al-Ifta once a value is typed', async () => {
    await renderScreen();
    await pickMadhhab('الإفتاء المصرية');
    await act(async () => {
      fireEvent.changeText(screen.getByTestId('zakat-fitr-value-input'), '50');
    });

    expect(screen.getByText('٥٠ ج.م')).toBeTruthy();
  });

  it('opens the currency sheet from the value card', async () => {
    await renderScreen();
    await pickMadhhab('حنفي');
    await act(async () => {
      fireEvent.press(screen.getByTestId('zakat-currency'));
    });

    expect(router.push).toHaveBeenCalledWith('/zakat-currency');
  });

  it('reads in English with the English title', async () => {
    await renderScreen('en');

    expect(screen.getByText('Zakat al-Fitr')).toBeTruthy();
  });
});
