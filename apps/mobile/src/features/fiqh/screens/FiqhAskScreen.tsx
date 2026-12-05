// Dev preview, design pending approval (ADR 0106, frames in screens/frames/fiqh).
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';

import { ContentColumn, useTabContentBottom } from '@/core/layout';
import { isFiqhPreviewEnabled } from '@/core/dev/fiqh-preview';
import { formatNumber, useLocale } from '@/core/i18n';
import { useTheme } from '@/core/theme';
import { Screen, ScreenHeader, UiText } from '@/shared/ui';

import { FiqhAskButton } from '../components/FiqhAskButton';
import { FiqhDevBanner } from '../components/FiqhDevBanner';
import { FiqhDevNote } from '../components/FiqhDevNote';
import { FiqhErrorState } from '../components/FiqhErrorState';
import { FiqhNotice } from '../components/FiqhNotice';
import { FiqhProgressList } from '../components/FiqhProgressList';
import { FiqhQuestionEcho } from '../components/FiqhQuestionEcho';
import { FiqhQuestionField } from '../components/FiqhQuestionField';
import { FiqhSectionCard } from '../components/FiqhSectionCard';
import { FiqhSummaryBlock } from '../components/FiqhSummaryBlock';
import { QUESTION_MAX, useFiqhQuestion } from '../hooks/useFiqhQuestion';

const BLOCK_GAP = 18;

/**
 * The fiqh preview as the app's tab (ADR 0106). One screen with states: the field, the progress while a run is in flight,
 * the answer, or the error. Nothing is pushed, so the tab has no back button. Renders nothing outside a development build.
 */
export function FiqhAskScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const locale = useLocale();
  const bottom = useTabContentBottom();
  const fiqh = useFiqhQuestion();

  if (!isFiqhPreviewEnabled()) {
    return null;
  }

  const { state } = fiqh;
  const answer = state.run?.answer ?? null;
  const counter = t('fiqh.field.counter', {
    count: formatNumber(fiqh.text.trim().length, locale),
    max: formatNumber(QUESTION_MAX, locale),
  });

  return (
    <Screen testID="fiqh-screen">
      <FiqhDevBanner />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ContentColumn>
          <ScreenHeader title={t('fiqh.title')} />
          <ScrollView
            contentContainerStyle={{ gap: BLOCK_GAP, paddingBottom: bottom + theme.space[4] }}
            keyboardShouldPersistTaps="handled"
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

            {state.phase === 'done' && answer !== null ? (
              <>
                <FiqhSummaryBlock summary={answer.summary} />
                {answer.sections.map((section) => (
                  <FiqhSectionCard key={section.branch} section={section} />
                ))}
                <FiqhNotice />
                <FiqhDevNote
                  lines={[
                    ...(answer.summary_dropped ? [t('fiqh.dev.summaryDropped')] : []),
                    t('fiqh.dev.run', {
                      requests: formatNumber(answer.api_requests, locale),
                      seconds: formatNumber(answer.elapsed_seconds, locale),
                    }),
                  ]}
                />
                <FiqhAskButton kind="new" onPress={fiqh.reset} />
              </>
            ) : null}
          </ScrollView>
        </ContentColumn>
      </KeyboardAvoidingView>
    </Screen>
  );
}
