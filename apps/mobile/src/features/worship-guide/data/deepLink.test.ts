import { worshipInitial } from './deepLink';
import { parseWorshipStepIndex, parseWorshipQuestionId, questionDestination, WORSHIP_GUIDES } from './guides';
import { WORSHIP_STEPS, type GuideTab } from './steps';
import { WORSHIP_TOPICS } from './topics';

describe('worshipInitial', () => {
  it('opens on the step a link names, and at the start with no or a bad step', () => {
    // The step param is a step id (as in the guide index's hrefs), not an index.
    const second = WORSHIP_STEPS.umrah[1]?.id as string;
    expect(worshipInitial('umrah', second, undefined)).toEqual({ part: 'steps', step: 1 });
    expect(worshipInitial('umrah', 'no-such-step', undefined)).toEqual({});
    expect(worshipInitial('umrah', undefined, undefined)).toEqual({});
  });

  it('opens a question on the step that has it, with the question open', () => {
    const guide: GuideTab = 'umrah';
    // A question that is a ruling opens «الأحكام» instead, so pick one whose destination is a step.
    const found = WORSHIP_STEPS[guide]
      .map((item, step) => ({ step, question: item.questions?.find((id) => questionDestination(guide, id)?.part === 'steps') }))
      .find((entry) => entry.question !== undefined);
    expect(found?.question).toBeDefined();
    expect(worshipInitial(guide, undefined, found?.question)).toEqual({
      part: 'steps',
      step: found?.step,
      question: found?.question,
    });
  });

  it('opens a question that is a ruling on «الأحكام» at its topic', () => {
    const guide: GuideTab = 'hajj';
    const topicIndex = WORSHIP_TOPICS[guide].findIndex((topic) => topic.questions.length > 0);
    const question = WORSHIP_TOPICS[guide][topicIndex]?.questions[0];
    expect(question).toBeDefined();
    const destination = questionDestination(guide, question as never);
    expect(destination).not.toBeNull();
    expect(worshipInitial(guide, undefined, question)).toMatchObject({ question });
  });

  it('ignores a bad question and falls back to the step', () => {
    const third = WORSHIP_STEPS.umrah[2]?.id as string;
    expect(worshipInitial('umrah', third, 'no-such-question')).toEqual({ part: 'steps', step: 2 });
  });

  it('uses the parsers the routes already use', () => {
    expect(parseWorshipStepIndex('umrah', WORSHIP_STEPS.umrah[0]?.id)).toBe(0);
    expect(parseWorshipQuestionId('no-such-question')).toBeNull();
    expect(WORSHIP_GUIDES).toContain('umrah');
  });
});
