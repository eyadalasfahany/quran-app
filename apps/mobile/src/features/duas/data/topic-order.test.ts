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

  it('lists the istikhara and prayer-of-need topics right after the prayer topic (ADR 0154)', () => {
    const at = DUA_TOPIC_ORDER.indexOf('prayer');
    expect(DUA_TOPIC_ORDER.slice(at, at + 3)).toEqual(['prayer', 'istikhara', 'hajah']);
  });

  it('has a label for the istikhara and prayer-of-need topics in both interface languages', () => {
    expect(ar.azkar.categories.istikhara).toBe('الاستخارة');
    expect(en.azkar.categories.istikhara).toBe('Istikhara');
    expect(ar.azkar.categories.hajah).toBe('صلاة الحاجة');
    expect(en.azkar.categories.hajah).toBe('The prayer of need');
  });
});
