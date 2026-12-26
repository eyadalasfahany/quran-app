import type { QuestionId } from './questionTexts';
import type { GuideTab } from './steps';

/**
 * «أحكام وأسئلة» of the Hajj and Umrah guides (ADR 0157): topics that belong to no single step, each with its questions
 * (questionTexts.ts). A topic's title is `worshipGuide.topics.<id>`. The fasting guide has none yet.
 */
export type WorshipTopicId = 'before' | 'miqat' | 'ihram' | 'women' | 'children' | 'visit';

export type WorshipTopic = { id: WorshipTopicId; questions: readonly QuestionId[] };

export const WORSHIP_TOPICS: Record<GuideTab, readonly WorshipTopic[]> = {
  hajj: [
    { id: 'before', questions: ['hajjWhenAble', 'tamattu', 'mahram', 'onBehalf'] },
    { id: 'miqat', questions: ['passedMiqat', 'byAir', 'jeddah', 'insideMiqats', 'landedWithoutIhram'] },
    {
      id: 'ihram',
      questions: [
        'prohibitions',
        'sewnClothes',
        'sandals',
        'perfume',
        'soap',
        'umbrella',
        'belt',
        'watch',
        'washIhram',
        'wetDream',
        'oneFidyah',
      ],
    },
    {
      id: 'women',
      questions: [
        'womenClothes',
        'womenFace',
        'womenCondition',
        'womenPills',
        'womenDuas',
        'womenHajjTawaf',
        'womenWada',
      ],
    },
    { id: 'children', questions: ['childIhram', 'childCarried', 'childRami'] },
    { id: 'visit', questions: ['visitSunnah', 'visitSalam', 'visitForty', 'visitWomen'] },
  ],
  umrah: [
    { id: 'before', questions: ['umrahOnce', 'umrahRamadan', 'mahram', 'onBehalf'] },
    { id: 'miqat', questions: ['passedMiqat', 'byAir', 'jeddah', 'insideMiqats', 'landedWithoutIhram'] },
    {
      id: 'ihram',
      questions: [
        'prohibitions',
        'sewnClothes',
        'sandals',
        'perfume',
        'soap',
        'umbrella',
        'belt',
        'watch',
        'washIhram',
        'wetDream',
        'oneFidyah',
      ],
    },
    { id: 'women', questions: ['womenClothes', 'womenFace', 'womenCondition', 'womenPills', 'womenDuas'] },
    { id: 'children', questions: ['childIhram', 'childCarried'] },
    { id: 'visit', questions: ['visitSunnah', 'visitSalam', 'visitForty', 'visitWomen'] },
  ],
  siyam: [],
};
