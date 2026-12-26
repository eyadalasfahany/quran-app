import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import ar from '@/core/i18n/locales/ar.json';
import { renderUi } from '../../../../jest/render-ui';

import { WorshipGuideScreen } from './WorshipGuideScreen';

jest.mock('expo-router', () => ({
  router: { back: jest.fn(), canGoBack: jest.fn(() => true), push: jest.fn(), replace: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

describe('WorshipGuideScreen', () => {
  beforeEach(() => {
    jest.mocked(router.back).mockClear();
    jest.mocked(router.replace).mockClear();
  });

  it('opens its own screen with its title, and no tab row', async () => {
    await renderUi(<WorshipGuideScreen guide="hajj" />);

    expect(screen.getByTestId('screen-worship-guide-hajj')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'كيفية الحج' })).toBeOnTheScreen();
    expect(screen.queryByTestId('worship-guide-tabs')).toBeNull();
    expect(screen.queryByTestId('prayer-guide-parts')).toBeNull();
  });

  it('starts on the first step of the guide', async () => {
    await renderUi(<WorshipGuideScreen guide="hajj" />);

    expect(screen.getByText('الخطوة ١')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'الإحرام يوم التروية' })).toBeOnTheScreen();
  });

  it('shows the umrah guide with its own title and steps', async () => {
    await renderUi(<WorshipGuideScreen guide="umrah" />);

    expect(screen.getByTestId('screen-worship-guide-umrah')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'كيفية العمرة' })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: ar.worshipGuide.umrah.steps.prepare.title })).toBeOnTheScreen();
  });

  it('moves to the next step inside the guide', async () => {
    await renderUi(<WorshipGuideScreen guide="siyam" />);

    await fireEvent.press(screen.getByRole('button', { name: 'الخطوة التالية' }));
    expect(screen.getByText('الخطوة ٢')).toBeOnTheScreen();
  });

  it('shows the steps and rulings switch on a guide with topics', async () => {
    await renderUi(<WorshipGuideScreen guide="hajj" />);

    expect(screen.getByTestId('worship-guide-parts')).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'الخطوات', selected: true })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: 'أحكام وأسئلة' })).toBeOnTheScreen();
  });

  it('has no switch on the fasting guide', async () => {
    await renderUi(<WorshipGuideScreen guide="siyam" />);

    expect(screen.queryByTestId('worship-guide-parts')).toBeNull();
  });

  it('opens the rulings part with its topics, and keeps the step when it returns', async () => {
    await renderUi(<WorshipGuideScreen guide="hajj" />);

    await fireEvent.press(screen.getByRole('button', { name: 'الخطوة التالية' }));
    expect(screen.getByText('الخطوة ٢')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('tab', { name: 'أحكام وأسئلة' }));
    expect(screen.getByTestId('worship-topic-strip')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: ar.worshipGuide.topics.before })).toBeOnTheScreen();
    expect(screen.queryByTestId('worship-step-strip')).toBeNull();
    expect(screen.queryByText('٢ من ١١')).toBeNull();

    await fireEvent.press(screen.getByRole('tab', { name: 'الخطوات' }));
    expect(screen.getByText('الخطوة ٢')).toBeOnTheScreen();
    expect(screen.getByText('٢ من ١١')).toBeOnTheScreen();
  });

  it('closes through goBackOr from the top bar', async () => {
    await renderUi(<WorshipGuideScreen guide="siyam" />);

    await fireEvent.press(screen.getByRole('button', { name: 'إغلاق' }));
    expect(router.back).toHaveBeenCalledTimes(1);
  });
});
