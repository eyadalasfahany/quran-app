import type { WorshipInitial } from '../screens/WorshipGuideScreen';

import { parseWorshipQuestionId, parseWorshipStepIndex, questionDestination } from './guides';
import type { GuideTab } from './steps';

/**
 * Where `/worship-guide/<guide>` opens (ADR 0159 §4). A question opens «الأحكام» or the step that has it, with the question open;
 * otherwise a step opens on its step. A bad value is ignored, so the guide opens at its start.
 */
export function worshipInitial(
  guide: GuideTab,
  step: string | string[] | undefined,
  question: string | string[] | undefined,
): WorshipInitial {
  const questionId = parseWorshipQuestionId(question);
  if (questionId !== null) {
    const destination = questionDestination(guide, questionId);
    if (destination !== null) {
      return destination.part === 'rulings'
        ? { part: 'rulings', topic: destination.topic, question: questionId }
        : { part: 'steps', step: destination.step, question: questionId };
    }
  }
  const stepIndex = parseWorshipStepIndex(guide, step);
  return stepIndex === null ? {} : { part: 'steps', step: stepIndex };
}
