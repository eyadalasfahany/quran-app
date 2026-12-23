import { tabDestinations } from './destinations';
import { NATIVE_ASK_AI_ICONS, NATIVE_TAB_ICONS } from './native-tab-icons';

describe('NATIVE_TAB_ICONS', () => {
  it('has an outline and a filled image for every tab in the bar', () => {
    for (const tab of tabDestinations) {
      const icon = NATIVE_TAB_ICONS[tab.name as keyof typeof NATIVE_TAB_ICONS];

      expect(icon).toBeDefined();
      expect(icon.default).toBeDefined();
      expect(icon.selected).toBeDefined();
    }
  });

  it('has no image for the Salah route, which has no tab item', () => {
    expect(Object.keys(NATIVE_TAB_ICONS).sort()).toEqual(
      tabDestinations.map((tab) => tab.name).sort(),
    );
  });

  it('gives each tab its own images, not one shared image for both states', () => {
    for (const icon of Object.values(NATIVE_TAB_ICONS)) {
      expect(icon.selected).not.toBe(icon.default);
    }
  });

});

describe('NATIVE_ASK_AI_ICONS', () => {
  it.each(['ar', 'en'] as const)('has a light and a dark labelled image in %s', (locale) => {
    expect(NATIVE_ASK_AI_ICONS[locale].light).toBeDefined();
    expect(NATIVE_ASK_AI_ICONS[locale].dark).toBeDefined();
  });
});
