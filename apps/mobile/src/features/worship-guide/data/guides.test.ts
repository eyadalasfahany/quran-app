import {
  parseWorshipGuide,
  parseWorshipQuestionId,
  parseWorshipStepIndex,
  questionDestination,
  WORSHIP_GUIDES,
} from './guides';

describe('worship guides', () => {
  it('lists the three guides: hajj, umrah and siyam', () => {
    expect(WORSHIP_GUIDES).toEqual(['hajj', 'umrah', 'siyam']);
  });

  it.each(['hajj', 'umrah', 'siyam'])('parses %s', (guide) => {
    expect(parseWorshipGuide(guide)).toBe(guide);
  });

  it('takes the first element of an array param', () => {
    expect(parseWorshipGuide(['umrah', 'hajj'])).toBe('umrah');
  });

  it.each([undefined, '', 'salah', 'HAJJ', ['salah'], []])('returns null for %p', (value) => {
    expect(parseWorshipGuide(value)).toBeNull();
  });
});

describe('worship guide deep links (ADR 0159 §6)', () => {
  it('finds a step by its id in the guide, and ignores another guide’s step or a bad value', () => {
    expect(parseWorshipStepIndex('umrah', 'tawaf')).toBe(3);
    expect(parseWorshipStepIndex('hajj', 'arafah')).toBe(2);
    expect(parseWorshipStepIndex('hajj', 'tawaf')).toBeNull();
    expect(parseWorshipStepIndex('umrah', ['sai', 'halq'])).toBe(5);
    expect(parseWorshipStepIndex('siyam', undefined)).toBeNull();
  });

  it('accepts a question id that the fatwa list holds, and nothing else', () => {
    expect(parseWorshipQuestionId('perfume')).toBe('perfume');
    expect(parseWorshipQuestionId('toString')).toBeNull();
    expect(parseWorshipQuestionId('not-a-question')).toBeNull();
    expect(parseWorshipQuestionId(undefined)).toBeNull();
  });

  it('opens a question in «أحكام وأسئلة» when a topic lists it, otherwise on the step that lists it', () => {
    // «perfume» is in the Umrah step «prepare» and in the «ihram» topic: the topic wins.
    expect(questionDestination('umrah', 'perfume')).toEqual({ part: 'rulings', topic: 2 });
    // «womenClothes» of the Umrah «prepare» step is in the «women» topic too; «saiHow» is only on a step.
    expect(questionDestination('umrah', 'saiHow')).toEqual({ part: 'steps', step: 5 });
    expect(questionDestination('hajj', 'saiHow')).toBeNull();
    expect(questionDestination('siyam', 'perfume')).toBeNull();
  });
});
