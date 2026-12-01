import ar from '@/core/i18n/locales/ar.json';
import en from '@/core/i18n/locales/en.json';

import { DUA_TOPIC_ORDER } from './topic-order';

describe('DUA_TOPIC_ORDER', () => {
  it('lists the Eid topic right after the evening topic (ADR 0105)', () => {
    expect(DUA_TOPIC_ORDER.slice(-3)).toEqual(['morning-topic', 'evening-topic', 'eid']);
  });

  it('has a label for the Eid topic in both interface languages', () => {
    expect(ar.azkar.categories.eid).toBe('العيد');
    expect(en.azkar.categories.eid).toBe('Eid');
  });
});
