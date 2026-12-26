import { QUESTION_TEXTS, type QuestionId } from './questionTexts';
import { WORSHIP_STEPS, type GuideTab } from './steps';
import { WORSHIP_TOPICS } from './topics';

export const WORSHIP_GUIDES = ['hajj', 'umrah', 'siyam'] as const;

/** The guide a route param names (`/worship-guide/[guide]`), or null for anything that is not one of the three. */
export function parseWorshipGuide(value: string | string[] | undefined): GuideTab | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  return WORSHIP_GUIDES.find((guide) => guide === candidate) ?? null;
}

/** The step of a guide that a route param names (`?step=<id>`), as its index, or null when the guide has no such step. */
export function parseWorshipStepIndex(guide: GuideTab, value: string | string[] | undefined): number | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (candidate === undefined) {
    return null;
  }
  const index = WORSHIP_STEPS[guide].findIndex((step) => step.id === candidate);
  return index < 0 ? null : index;
}

/** The question a route param names (`?question=<id>`), or null for anything that is not one of ours. */
export function parseWorshipQuestionId(value: string | string[] | undefined): QuestionId | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate !== undefined && Object.prototype.hasOwnProperty.call(QUESTION_TEXTS, candidate)
    ? (candidate as QuestionId)
    : null;
}

/**
 * Where a question opens (`?question=<id>`, ADR 0159 §6): in «أحكام وأسئلة» when a topic lists it, as the topic's index
 * and the question's id; otherwise on the step that lists it. Null when no guide shows the question.
 */
export function questionDestination(
  guide: GuideTab,
  question: QuestionId,
): { part: 'rulings'; topic: number } | { part: 'steps'; step: number } | null {
  const topic = WORSHIP_TOPICS[guide].findIndex((item) => item.questions.includes(question));
  if (topic >= 0) {
    return { part: 'rulings', topic };
  }
  const step = WORSHIP_STEPS[guide].findIndex((item) => item.questions?.includes(question) === true);
  return step >= 0 ? { part: 'steps', step } : null;
}
