// One turn: question bubble, then by phase: progress, error card, or answer (ADR 0107).
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { FiqhChatSection } from './FiqhChatSection';
import { FiqhChatSummary } from './FiqhChatSummary';
import { FiqhErrorState } from './FiqhErrorState';
import { FiqhFastAnswer } from './FiqhFastAnswer';
import { FiqhFollowUps } from './FiqhFollowUps';
import { FiqhFilteredEmpty } from './FiqhFilteredEmpty';
import { FiqhNarrowedNote } from './FiqhNarrowedNote';
import { FiqhNarrowedStatus } from './FiqhNarrowedStatus';
import { FiqhOpeningLine } from './FiqhOpeningLine';
import { FiqhOutOfScopeReply } from './FiqhOutOfScopeReply';
import { FiqhProgressList } from './FiqhProgressList';
import { FiqhQuestionBubble } from './FiqhQuestionBubble';
import { FiqhSearchedRow } from './FiqhSearchedRow';
import { FiqhSummaryStatus } from './FiqhSummaryStatus';

import { narrowedToOf, type FiqhProgressEvent, type FiqhQuote, type FiqhSection } from '../api/fiqh-api';
import type { FiqhTurn as FiqhTurnType } from '../hooks/useFiqhChat';

const BLOCK_GAP = 18;
const BLOCK_GAP_SECTIONS = 14;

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

/** The stage of the last progress event: the summary's stage line reads it (judge or summarise). */
function lastStage(progress: FiqhProgressEvent[]): FiqhProgressEvent['stage'] | null {
  const last = progress[progress.length - 1];
  return last?.stage ?? null;
}

export function FiqhTurn({
  onAskFollowUp,
  onCitationOpen,
  onRetry,
  onSearchAll,
  onShowDetailed,
  reveal = false,
  searchAllDisabled = false,
  turn,
}: {
  /** Asks one of the follow-up offers as the next question. Given only for the newest turn (ADR 0127). */
  onAskFollowUp?: (question: string) => void;
  onCitationOpen?: (quote: FiqhQuote, nearest?: boolean) => void;
  onRetry: () => void;
  /** Asks the question again with every source. Given only for the newest turn: the note's button shows when it is given. */
  onSearchAll?: () => void;
  /** Asks the question again in detailed mode (the button under a fast answer, ADR 0114). */
  onShowDetailed?: () => void;
  /** The live turn reveals its branches one after another; a past turn shows them all. */
  reveal?: boolean;
  searchAllDisabled?: boolean;
  turn: FiqhTurnType;
}) {
  const reduceMotion = useReducedMotion() ?? false;
  const [revealed, setRevealed] = useState<string[]>([]);

  const { question, phase, run, error } = turn;
  const sections = run?.answer?.sections ?? [];
  const revealedBranches = revealed;
  // The sections still being searched, in order (ADR 0131). An answer saved before the field existed has none.
  const pending = run?.answer?.pending_sections ?? [];
  // The summary's reveal reports back here: the follow-up offers wait for it. A past turn or Reduce Motion is written at once.
  const [summaryWritten, setSummaryWritten] = useState(!reveal || reduceMotion);
  const onSummaryWritten = useCallback(() => setSummaryWritten(true), []);

  const markRevealed = useCallback(
    (branch: string) => {
      setRevealed((previous) =>
        previous.includes(branch) ? previous : [...previous, branch]
      );
    },
    []
  );

  // For the live turn: reveal = true means show branches one-by-one; Reduce Motion shows all.
  // For past turns: reveal = false means show all sections without animation.
  // The live answer's sections are all written: until then the summary (or its dropped note) waits, so it never shows
  // while quotes above it are still being written (developer, 8 Dec 2026). A past turn, or Reduce Motion, is written at once.
  const written = !reveal || reduceMotion || revealedBranches.length >= sections.length;

  // A narrowed answer searched only the sources the question named: its status row and note replace the searched row.
  const narrowed = run?.answer ? narrowedToOf(run.answer) : null;

  // A fast answer is a flat list of passages with its own summary (ADR 0114). A filtered answer whose sources had no
  // text at all says so (frame FiqhFilteredEmpty); a filtered answer with some text reads like a normal answer.
  const fast = run?.answer?.mode === 'fast';
  const filteredEmpty = run?.answer?.filtered === true && sections.length > 0 && sections.every((section) => section.status === 'none');
  // The follow-up offers under the answer (ADR 0127). An answer saved before the field existed has none.
  const offers = run?.answer?.offers ?? [];
  // The opening line shows on every answer that has sections to read, fast or detailed, but not on the filtered-empty one.
  // The detailed opening line names every source that had a text, so it waits until none is still pending (ADR 0131).
  const showOpening =
    (phase === 'answering' || phase === 'done') && !!run?.answer && !run.out_of_scope && !filteredEmpty && (fast || pending.length === 0);
  // The summary exists in a shown outcome; the follow-up offers wait for its reveal (ADR 0131).
  const summaryShown = turn.summaryOutcome === 'shown' && run?.answer?.summary != null;

  const visibleSections = reveal
    ? reduceMotion
      ? sections
      : sections.slice(0, revealedBranches.length + 1)
    : sections;

  return (
    <View style={{ gap: BLOCK_GAP }}>
      <FiqhQuestionBubble question={question} />

      {showOpening ? <FiqhOpeningLine mode={fast ? 'fast' : 'detailed'} sections={sections} /> : null}

      {/* asking or polling: show progress */}
      {phase === 'asking' || phase === 'polling' ? <FiqhProgressList events={run?.progress ?? []} /> : null}

      {/* error: show error card with retry */}
      {phase === 'done' && run?.out_of_scope ? <FiqhOutOfScopeReply reply={run.out_of_scope.reply} /> : null}

      {phase === 'error' && error ? (
        <FiqhErrorState kind={error} onRetry={onRetry} />
      ) : null}

      {/* answering or done with answer: the searched row, the sections, then the summary last (ADR 0110) */}
      {(phase === 'answering' || phase === 'done') && run?.answer && fast ? (
        <>
          <FiqhFastAnswer
            answer={run.answer}
            onCitationOpen={(quote) => {
              if (onCitationOpen) {
                onCitationOpen(quote);
              }
            }}
            onShowDetailed={() => {
              if (onShowDetailed) {
                onShowDetailed();
              }
            }}
            summary={phase === 'done' && turn.summaryOutcome === 'shown' ? run.answer.summary : null}
          />

          {phase === 'answering' ? <FiqhSummaryStatus outcome="pending" stage={lastStage(run.progress ?? [])} /> : null}

          {phase === 'done' && turn.summaryOutcome === 'dropped' ? <FiqhSummaryStatus outcome="dropped" stage={null} /> : null}

          {phase === 'done' && onAskFollowUp ? (
            <FiqhFollowUps disabled={searchAllDisabled} offers={offers} onAsk={onAskFollowUp} />
          ) : null}
        </>
      ) : null}

      {(phase === 'answering' || phase === 'done') && run?.answer && !fast && filteredEmpty ? (
        <FiqhFilteredEmpty
          branches={sections.map((section) => section.branch)}
          onSearchAll={phase === 'done' ? onSearchAll : undefined}
          searchAllDisabled={searchAllDisabled}
        />
      ) : null}

      {(phase === 'answering' || phase === 'done') && run?.answer && !fast && !filteredEmpty ? (
        <>
          {narrowed ? <FiqhNarrowedStatus branches={narrowed} /> : <FiqhSearchedRow count={sections.length + pending.length} />}

          <View style={{ gap: BLOCK_GAP_SECTIONS }}>
            {visibleSections.map((section, index) => (
              <FiqhChatSection
                key={section.branch}
                onOpen={(quote, nearest) => {
                  if (onCitationOpen) {
                    onCitationOpen(quote, nearest);
                  }
                }}
                onRevealed={() => {
                  if (reveal && !reduceMotion) {
                    markRevealed(section.branch);
                  }
                }}
                reveal={reveal && !reduceMotion && index === revealedBranches.length}
                section={section}
              />
            ))}
          </View>

          {/* Sections still being searched: the progress list under them, once the shown ones are written (ADR 0131). */}
          {phase === 'answering' && pending.length > 0 && written ? <FiqhProgressList events={run.progress ?? []} /> : null}

          {phase === 'answering' && pending.length === 0 ? (
            <FiqhSummaryStatus outcome="pending" stage={lastStage(run.progress ?? [])} />
          ) : null}

          {phase === 'done' && !written && (turn.summaryOutcome === 'shown' || turn.summaryOutcome === 'dropped') ? (
            <FiqhSummaryStatus outcome="pending" stage={lastStage(run.progress ?? [])} />
          ) : null}

          {phase === 'done' && written && turn.summaryOutcome === 'shown' && run.answer.summary !== null ? (
            <FiqhChatSummary
              onCite={(number) => {
                const quote = findQuote(sections, number);
                if (quote && onCitationOpen) {
                  onCitationOpen(quote);
                }
              }}
              onWritten={onSummaryWritten}
              reveal={reveal && !reduceMotion}
              summary={run.answer.summary}
            />
          ) : null}

          {phase === 'done' && written && turn.summaryOutcome === 'dropped' ? (
            <FiqhSummaryStatus outcome="dropped" stage={null} />
          ) : null}

          {phase === 'done' && written && narrowed ? (
            <FiqhNarrowedNote branches={narrowed} onSearchAll={onSearchAll} searchAllDisabled={searchAllDisabled} />
          ) : null}

          {phase === 'done' && written && onAskFollowUp && (!summaryShown || summaryWritten) ? (
            <FiqhFollowUps disabled={searchAllDisabled} offers={offers} onAsk={onAskFollowUp} />
          ) : null}
        </>
      ) : null}
    </View>
  );
}
