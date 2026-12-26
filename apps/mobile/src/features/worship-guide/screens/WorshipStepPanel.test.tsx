import { fireEvent, screen } from '@testing-library/react-native';
import { renderUi } from '../../../../jest/render-ui';

import { WorshipStepPanel } from './WorshipStepPanel';
import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';
import { reportOncePerDay } from '@/features/rewards/recording/buffer';

// Fixture data only: placeholder words and real step ids, so the step titles come from the locale files.
jest.mock('@/features/rewards/recording/buffer', () => ({
  deferActivity: jest.fn(),
  reportActivity: jest.fn(),
  reportOncePerDay: jest.fn(),
  subscribeActivity: jest.fn(),
}));

jest.mock('../data/steps', () => ({
  WORSHIP_STEPS: {
    hajj: [
      { id: 'ihram', quote: 'fixture-quote' },
      { id: 'mina', quote: 'fixture-quote', questions: ['perfume'] },
      { id: 'arafah', quote: 'fixture-quote', texts: ['fixture-text'] },
    ],
    umrah: [
      { id: 'ihram', quote: 'fixture-quote' },
      { id: 'tawaf', quote: 'fixture-quote' },
    ],
    siyam: [{ id: 'hilal', quote: 'fixture-quote' }],
  },
}));

jest.mock('../data/sourceTexts', () => ({
  SOURCE_PAGES: {
    'fixture-page': { title: 'FIXTURE page title', url: 'https://example.invalid/fixture' },
  },
  SOURCE_QUOTES: {
    'fixture-quote': { passages: [{ arabic: 'FIXTURE quote — not a ruling' }], page: 'fixture-page' },
  },
}));

jest.mock('../data/questionTexts', () => ({
  QUESTION_TEXTS: {
    perfume: {
      page: { title: 'FIXTURE question page', url: 'https://binbaz.org.sa/fatwas/fixture' },
      passages: [{ arabic: 'FIXTURE question passage — not a ruling' }],
    },
  },
}));

jest.mock('../data/texts', () => ({
  WORSHIP_TEXTS: {
    'fixture-text': {
      arabic: 'نص تجريبي ١ — ليس ذكرًا',
      transliteration: 'FIXTURE transliteration 1',
      translation: 'FIXTURE translation 1',
      times: null,
      source: 'hisn',
      hisnNumber: null,
      duaId: null,
    },
  },
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

async function renderPanel({ index = 0 }: { index?: number } = {}) {
  const onIndexChange = jest.fn();
  const onClose = jest.fn();
  await renderUi(<WorshipStepPanel index={index} onClose={onClose} onIndexChange={onIndexChange} tab="hajj" />);
  return { onClose, onIndexChange };
}

describe('WorshipStepPanel', () => {
  it('shows the step heading, and no top bar of its own', async () => {
    await renderPanel();

    expect(screen.getByRole('header', { name: 'الإحرام يوم التروية' })).toBeOnTheScreen();
    expect(screen.getByText('الخطوة ١')).toBeOnTheScreen();
    expect(screen.queryByTestId('prayer-guide-top-bar')).toBeNull();
    expect(screen.queryByRole('button', { name: 'إغلاق' })).toBeNull();
  });

  it('names its strip from the guide', async () => {
    await renderUi(<WorshipStepPanel index={0} onClose={jest.fn()} onIndexChange={jest.fn()} tab="siyam" />);

    expect(screen.getByTestId('worship-step-strip')).toHaveProp('accessibilityLabel', 'خطوات الصيام');
  });

  it('puts the step strip above the heading, with no tab row', async () => {
    await renderPanel();

    expect(screen.getByTestId('worship-step-strip')).toBeOnTheScreen();
    expect(screen.queryByTestId('worship-guide-tabs')).toBeNull();
  });

  it('lists every step of the tab in the strip', async () => {
    await renderPanel();

    expect(screen.getByTestId('worship-step-strip')).toHaveProp('accessibilityLabel', 'خطوات الحج');
    expect(screen.getByRole('tab', { name: '١ الإحرام يوم التروية' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '٢ المبيت بمنى' })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: '٣ الوقوف بعرفة' })).toBeOnTheScreen();
  });

  it('selects a step from the strip', async () => {
    const { onIndexChange } = await renderPanel();

    await fireEvent.press(screen.getByRole('tab', { name: '٣ الوقوف بعرفة' }));
    expect(onIndexChange).toHaveBeenCalledWith(2);
  });

  it('moves to the next step, and back, through the index the caller owns', async () => {
    const { onIndexChange } = await renderPanel({ index: 1 });

    await fireEvent.press(screen.getByRole('button', { name: 'الخطوة التالية' }));
    expect(onIndexChange).toHaveBeenLastCalledWith(2);

    await fireEvent.press(screen.getByRole('button', { name: 'الخطوة السابقة' }));
    expect(onIndexChange).toHaveBeenLastCalledWith(0);
  });

  it('disables the previous control on the first step', async () => {
    await renderPanel({ index: 0 });

    expect(screen.getByRole('button', { name: 'الخطوة السابقة' }).props.accessibilityState?.disabled).toBe(true);
  });

  it('finishes on the last step and closes the guide', async () => {
    const { onClose, onIndexChange } = await renderPanel({ index: 2 });

    await fireEvent.press(screen.getByRole('button', { name: 'تم' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onIndexChange).not.toHaveBeenCalled();
  });

  it('shows the quoted passage and its page title on every step', async () => {
    await renderPanel({ index: 1 });

    expect(screen.getByTestId('worship-source-quote')).toBeOnTheScreen();
    expect(screen.getByText('FIXTURE quote — not a ruling')).toBeOnTheScreen();
    expect(screen.getByText('المصدر: ابن باز، «FIXTURE page title»، موقع الشيخ ابن باز')).toBeOnTheScreen();
  });

  it('hides the words said on a step without them', async () => {
    await renderPanel({ index: 0 });

    expect(screen.queryByText('قل')).toBeNull();
    expect(screen.queryByTestId('worship-say-0')).toBeNull();
  });

  it('shows the words said on a step that has them', async () => {
    await renderPanel({ index: 2 });

    expect(screen.getByText('قل')).toBeOnTheScreen();
    expect(screen.getByText('نص تجريبي ١ — ليس ذكرًا')).toBeOnTheScreen();
  });

  it('shows the English step title and the finish label in English', async () => {
    await renderUi(
      <WorshipStepPanel index={2} onClose={jest.fn()} onIndexChange={jest.fn()} tab="hajj" />,
      { locale: 'en' },
    );

    expect(screen.getByRole('header', { name: en.worshipGuide.hajj.steps.arafah.title })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Done' })).toBeOnTheScreen();
  });

  it('lists the questions of a step under its label', async () => {
    await renderPanel({ index: 1 });

    expect(screen.getByText('أسئلة عن هذه الخطوة')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: ar.worshipGuide.questions.perfume })).toBeOnTheScreen();
  });

  it('shows no question list on a step without questions', async () => {
    await renderPanel({ index: 2 });

    expect(screen.queryByText('أسئلة عن هذه الخطوة')).toBeNull();
    expect(screen.queryByTestId('worship-step-questions')).toBeNull();
  });

  it('opens a question of the step to its passage', async () => {
    await renderPanel({ index: 1 });

    expect(screen.queryByText('FIXTURE question passage — not a ruling')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: ar.worshipGuide.questions.perfume }));
    expect(screen.getByText('FIXTURE question passage — not a ruling')).toBeOnTheScreen();
  });
});

describe('WorshipStepPanel guide use', () => {
  beforeEach(() => {
    jest.mocked(reportOncePerDay).mockClear();
  });

  it('marks the guide once a day when its last step is reached, and not before', async () => {
    await renderPanel({ index: 0 });
    expect(reportOncePerDay).not.toHaveBeenCalledWith('guide:hajj');
    await renderPanel({ index: 2 });
    expect(reportOncePerDay).toHaveBeenCalledWith('guide:hajj');
  });
});
