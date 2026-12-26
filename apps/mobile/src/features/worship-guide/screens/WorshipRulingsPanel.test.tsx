import { fireEvent, screen } from '@testing-library/react-native';

import ar from '@/core/i18n/locales/ar.json';
import { renderUi } from '../../../../jest/render-ui';

import { WorshipRulingsPanel } from './WorshipRulingsPanel';

// Fixture passages and pages only; the topics are real ids, so their titles come from the locale files.
jest.mock('../data/questionTexts', () => ({
  QUESTION_TEXTS: {
    perfume: {
      page: { title: 'FIXTURE page title 1', url: 'https://binbaz.org.sa/fatwas/fixture-1' },
      passages: [{ arabic: 'FIXTURE passage 1 — not a ruling' }],
    },
    soap: {
      page: { title: 'FIXTURE page title 2', url: 'https://binbaz.org.sa/fatwas/fixture-2' },
      passages: [{ arabic: 'FIXTURE passage 2 — not a ruling' }],
    },
  },
}));

jest.mock('../data/topics', () => ({
  WORSHIP_TOPICS: {
    hajj: [
      { id: 'before', questions: ['perfume'] },
      { id: 'miqat', questions: ['soap'] },
    ],
    umrah: [],
    siyam: [],
  },
}));

jest.mock('react-native-safe-area-context', () => {
  const actual = jest.requireActual<typeof import('react-native-safe-area-context')>('react-native-safe-area-context');
  return { ...actual, useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }) };
});

describe('WorshipRulingsPanel', () => {
  it('shows the topic strip, then the first topic and its questions', async () => {
    await renderUi(<WorshipRulingsPanel tab="hajj" />);

    expect(screen.getByTestId('worship-topic-strip')).toHaveProp('accessibilityLabel', 'موضوعات الأحكام والأسئلة');
    expect(screen.getByRole('tab', { name: ar.worshipGuide.topics.before })).toBeOnTheScreen();
    expect(screen.getByRole('tab', { name: ar.worshipGuide.topics.miqat })).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: ar.worshipGuide.topics.before })).toBeOnTheScreen();
    expect(screen.getByTestId('worship-topic-questions-perfume')).toBeOnTheScreen();
    expect(screen.queryByTestId('worship-topic-questions-soap')).toBeNull();
  });

  it('shows no step number on a topic heading', async () => {
    await renderUi(<WorshipRulingsPanel tab="hajj" />);

    expect(screen.queryByText('الخطوة ١')).toBeNull();
  });

  it('switches to another topic from the strip', async () => {
    await renderUi(<WorshipRulingsPanel tab="hajj" />);

    await fireEvent.press(screen.getByRole('tab', { name: ar.worshipGuide.topics.miqat }));
    expect(screen.getByRole('header', { name: ar.worshipGuide.topics.miqat })).toBeOnTheScreen();
    expect(screen.getByTestId('worship-topic-questions-soap')).toBeOnTheScreen();
    expect(screen.queryByTestId('worship-topic-questions-perfume')).toBeNull();
  });

  it('shows the topic title in English', async () => {
    await renderUi(<WorshipRulingsPanel tab="hajj" />, { locale: 'en' });

    expect(screen.getByRole('header', { name: 'Before you travel' })).toBeOnTheScreen();
  });

  it('shows nothing for a guide with no topics', async () => {
    await renderUi(<WorshipRulingsPanel tab="siyam" />);

    expect(screen.queryByTestId('worship-topic-strip')).toBeNull();
    expect(screen.queryByTestId('worship-rulings-scroll')).toBeNull();
  });
});
