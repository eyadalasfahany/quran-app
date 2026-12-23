import { destinations, FIQH_ICON, tabDestinations } from './destinations';

const byName = (name: string) => {
  const found = destinations.find((d) => d.name === name);
  if (found === undefined) {
    throw new Error(`no destination ${name}`);
  }
  return found;
};

describe('tabDestinations', () => {
  it('lists the five tabs in the tab bar order, with القائمة last (ADR 0032)', () => {
    expect(tabDestinations.map((d) => d.name)).toEqual(['(home)', '(mushaf)', '(my-quran)', '(listen)', '(menu)']);
  });

  it('puts مصحفي in the middle of the five tabs', () => {
    expect(tabDestinations).toHaveLength(5);
    const myQuran = byName('(my-quran)');
    expect(tabDestinations.indexOf(myQuran)).toBe(2);
    expect(myQuran.symbol).toBe('person.crop.circle');
    expect(myQuran.androidIcon).toBe('account_circle');
  });

  it('has the menu tab last, with the four-square grid icon, its label and route', () => {
    const menuTab = byName('(menu)');
    expect(tabDestinations.indexOf(menuTab)).toBe(4);
    expect(menuTab.label).toBe('tabs.menu');
    expect(menuTab.symbol).toBe('square.grid.2x2');
    expect(menuTab.selectedSymbol).toBe('square.grid.2x2.fill');
    expect(menuTab.androidIcon).toBe('grid_view');
    expect(menuTab.testID).toBe('menu');
    expect(menuTab.href).toBe('/(main)/(menu)');
  });

  it('no longer lists الصلاة as a tab', () => {
    expect(tabDestinations.map((d) => d.name)).not.toContain('(salah)');
  });
});

describe('destinations', () => {
  it('keeps the Salah route as a destination the menu can open, at /salah', () => {
    expect(byName('(salah)')).toMatchObject({
      href: '/salah',
      label: 'tabs.salah',
      symbol: 'moon.stars',
      androidIcon: 'mosque',
    });
  });

  it('gives every destination a filled symbol for its selected state (ADR 0141)', () => {
    expect(Object.fromEntries(destinations.map((d) => [d.name, d.selectedSymbol]))).toEqual({
      '(home)': 'house.fill',
      '(mushaf)': 'book.fill',
      '(my-quran)': 'person.crop.circle.fill',
      '(listen)': 'headphones',
      '(salah)': 'moon.stars.fill',
      '(menu)': 'square.grid.2x2.fill',
    });
  });

  it('has the AI circle icon shared by the bar and the unavailable screen: sparkles, filled on Android', () => {
    expect(FIQH_ICON).toEqual({ ios: 'sparkles', android: 'auto_awesome', androidFilled: true });
  });

  it('contains every tab and the Salah route, and nothing else', () => {
    expect(destinations.map((d) => d.name).sort()).toEqual(
      ['(home)', '(listen)', '(menu)', '(mushaf)', '(my-quran)', '(salah)'].sort(),
    );
  });
});

describe('destinations consistency', () => {
  it('every tab is a known destination', () => {
    const hrefs = new Set<string>(destinations.map((d) => String(d.href)));
    for (const destination of tabDestinations) {
      expect(hrefs.has(String(destination.href))).toBe(true);
    }
  });
});
