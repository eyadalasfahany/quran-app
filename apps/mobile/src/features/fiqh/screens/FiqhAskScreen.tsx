// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { ContentColumn, useTabContentBottom } from '@/core/layout';
import { isFiqhPreviewEnabled } from '@/core/dev/fiqh-preview';
import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Screen, ScreenHeader, UiText } from '@/shared/ui';

import type { FiqhProgressEvent, FiqhQuote, FiqhSection } from '../api/fiqh-api';
import { FiqhAskButton } from '../components/FiqhAskButton';
import { FiqhChatSection } from '../components/FiqhChatSection';
import { FiqhChatSummary } from '../components/FiqhChatSummary';
import { FiqhCitationSheet } from '../components/FiqhCitationSheet';
import { FiqhDevBanner } from '../components/FiqhDevBanner';
import { FiqhDevNote } from '../components/FiqhDevNote';
import { FiqhErrorState } from '../components/FiqhErrorState';
import { FiqhNotice } from '../components/FiqhNotice';
import { FiqhProgressList } from '../components/FiqhProgressList';
import { FiqhQuestionBubble } from '../components/FiqhQuestionBubble';
import { FiqhQuestionEcho } from '../components/FiqhQuestionEcho';
import { FiqhQuestionField } from '../components/FiqhQuestionField';
import { FiqhSearchedRow } from '../components/FiqhSearchedRow';
import { FiqhSummaryStatus } from '../components/FiqhSummaryStatus';
import { QUESTION_MAX, useFiqhQuestion } from '../hooks/useFiqhQuestion';

const BLOCK_GAP = 18;
// Between the branches of the answer (frame FiqhChatAnswer: 14).
const BLOCK_GAP_SECTIONS = 14;

type Branch = FiqhSection['branch'];

/** The stage of the last progress event: the summary's stage line reads it (judge or summarise). */
function lastStage(progress: FiqhProgressEvent[]): FiqhProgressEvent['stage'] | null {
  return progress[progress.length - 1]?.stage ?? null;
}

/**
 * The fiqh preview as the app's tab (ADR 0106). One screen with states: the field, the progress while a run is in flight,
 * the answer as a chat, or the error. Nothing is pushed, so the tab has no back button. Renders nothing outside a
 * development build.
 *
 * The answer (docs/plans/fiqh-two-part-answer.md, «The answer as a chat»): the question, «searched N sections», then the
 * automatic summary above the passages once the judge has passed it (or its pending line, or the dropped note), then the
 * branches. Branches reveal one after another; a branch already shown does not animate again. Reduce Motion shows all.
 */
export function FiqhAskScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const bottom = useTabContentBottom();
  const reduceMotion = useReducedMotion() ?? false;
  const fiqh = useFiqhQuestion();
  // Branches whose reveal has finished, for the run they belong to. A new run has a new id, so the list starts empty.
  const [revealed, setRevealed] = useState<{ runId: string | null; branches: Branch[] }>({ runId: null, branches: [] });
  // The quote whose passage the citation sheet shows; null when the sheet is closed.
  const [openQuote, setOpenQuote] = useState<FiqhQuote | null>(null);

  const { state } = fiqh;
  const runId = state.run?.id ?? null;
  const answer = state.run?.answer ?? null;
  const revealedBranches = revealed.runId === runId ? revealed.branches : [];

  const markRevealed = useCallback(
    (branch: Branch) => {
      setRevealed((previous) => {
        const base = previous.runId === runId ? previous.branches : [];
        return base.includes(branch) ? { runId, branches: base } : { runId, branches: [...base, branch] };
      });
    },
    [runId],
  );

  if (!isFiqhPreviewEnabled()) {
    return null;
  }

  const counter = t('fiqh.field.counter', {
    count: formatNumber(fiqh.text.trim().length, locale),
    max: formatNumber(QUESTION_MAX, locale),
  });
  const chat = (state.phase === 'answering' || state.phase === 'done') && answer !== null;
  const sections = answer?.sections ?? [];
  // Reduce Motion: every branch in place. Otherwise the branches already shown, plus the next one, which reveals now.
  const visibleSections = reduceMotion ? sections : sections.slice(0, revealedBranches.length + 1);

  return (
    <Screen testID="fiqh-screen">
      <FiqhDevBanner />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ContentColumn>
          <ScreenHeader title={t('fiqh.title')} />
          <ScrollView
            contentContainerStyle={{ gap: BLOCK_GAP, paddingBottom: bottom + theme.space[4] }}
            keyboardShouldPersistTaps="handled"
            maintainVisibleContentPosition={{ minIndexForVisible: 0 }}
            showsVerticalScrollIndicator={false}
            style={{ flex: 1 }}
          >
            {state.phase === 'idle' ? (
              <>
                <UiText tone="muted" variant="subhead" style={{ lineHeight: 22 }}>
                  {t('fiqh.intro')}
                </UiText>
                <FiqhQuestionField
                  counter={counter}
                  label={t('fiqh.field.label')}
                  onChangeText={fiqh.setText}
                  placeholder={t('fiqh.field.placeholder')}
                  value={fiqh.text}
                />
                <FiqhAskButton disabled={!fiqh.canAsk} kind="ask" onPress={() => void fiqh.ask()} />
                <UiText tone="muted" variant="caption" style={{ lineHeight: 19 }}>
                  {t('fiqh.footer')}
                </UiText>
              </>
            ) : null}

            {state.phase === 'asking' || state.phase === 'polling' ? (
              <>
                <FiqhQuestionEcho label={t('fiqh.field.label')} question={state.question} />
                <FiqhProgressList events={state.run?.progress ?? []} />
                <FiqhAskButton kind="busy" onPress={() => undefined} />
              </>
            ) : null}

            {state.phase === 'error' && state.error !== null ? (
              <>
                <FiqhQuestionEcho label={t('fiqh.field.label')} question={state.question} />
                <FiqhErrorState kind={state.error} onRetry={() => void fiqh.ask()} />
              </>
            ) : null}

            {chat && answer !== null ? (
              <>
                <FiqhQuestionBubble question={state.question} />
                <FiqhSearchedRow count={sections.length} />
                {state.phase === 'answering' ? (
                  <FiqhSummaryStatus outcome="pending" stage={lastStage(state.run?.progress ?? [])} />
                ) : null}
                {state.phase === 'done' && state.summaryOutcome === 'shown' && answer.summary !== null ? (
                  <FiqhChatSummary onCite={(number) => setOpenQuote(findQuote(sections, number))} summary={answer.summary} />
                ) : null}
                {state.phase === 'done' && state.summaryOutcome === 'dropped' ? (
                  <FiqhSummaryStatus outcome="dropped" stage={null} />
                ) : null}
                <View style={{ gap: BLOCK_GAP_SECTIONS }}>
                  {visibleSections.map((section, index) => (
                    <FiqhChatSection
                      key={section.branch}
                      onOpen={setOpenQuote}
                      onRevealed={() => markRevealed(section.branch)}
                      reveal={!reduceMotion && index === revealedBranches.length}
                      section={section}
                    />
                  ))}
                </View>
                <FiqhNotice />
                {state.phase === 'done' ? (
                  <>
                    <FiqhDevNote
                      lines={[
                        ...(state.summaryOutcome === 'unknown' ? [t('fiqh.dev.summaryUnknown')] : []),
                        t('fiqh.dev.run', {
                          requests: formatNumber(answer.api_requests, locale),
                          seconds: formatNumber(answer.elapsed_seconds, locale),
                        }),
                      ]}
                    />
                    <FiqhAskButton kind="new" onPress={fiqh.reset} />
                  </>
                ) : null}
              </>
            ) : null}
          </ScrollView>
        </ContentColumn>
      </KeyboardAvoidingView>
      <FiqhCitationSheet onClose={() => setOpenQuote(null)} quote={openQuote} />
    </Screen>
  );
}

/** The quote with this citation number, in any branch (numbers run across the whole answer). */
function findQuote(sections: FiqhSection[], number: number): FiqhQuote | null {
  for (const section of sections) {
    const found = section.quotes.find((quote) => quote.number === number);
    if (found !== undefined) {
      return found;
    }
  }
  return null;
}
