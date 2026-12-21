import ar from '@/core/i18n/locales/ar.json';

import { worshipStepTitleKey } from './keys';

describe('worshipStepTitleKey', () => {
  it('builds the locale key of a step title', () => {
    expect(worshipStepTitleKey('hajj', 'ihram')).toBe('worshipGuide.hajj.steps.ihram.title');
    expect(worshipStepTitleKey('siyam', 'iftar')).toBe('worshipGuide.siyam.steps.iftar.title');
  });

  it('names a key that exists in the Arabic catalogue', () => {
    const title = worshipStepTitleKey('umrah', 'tawafRakahs');
    expect(title.split('.').reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], ar)).toEqual(
      expect.any(String),
    );
  });
});
