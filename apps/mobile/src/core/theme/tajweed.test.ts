import { tajweedColorNames, tajweedColors } from '@quran/design-tokens';

import { themes } from './theme';

describe('tajweed colours in the theme', () => {
  it('lists the eight rule colours in the stored order', () => {
    expect(tajweedColorNames).toEqual(['darkred', 'red', 'orange', 'gold', 'green', 'lightblue', 'darkblue', 'grey']);
  });

  it('reaches every theme through useTheme', () => {
    expect(themes.light.tajweed).toEqual(tajweedColors.light);
    expect(themes.sepia.tajweed).toEqual(tajweedColors.sepia);
    expect(themes.dark.tajweed).toEqual(tajweedColors.dark);
  });

  it('uses the light values for light and sepia, and the dark values in dark', () => {
    expect(themes.light.tajweed).toMatchObject({ darkred: '#B50000', grey: '#A5A5A5', red: '#F40000' });
    expect(themes.sepia.tajweed).toEqual(themes.light.tajweed);
    expect(themes.dark.tajweed).toMatchObject({ darkred: '#E30000', lightblue: '#00DEFF', red: '#FF5E8E' });
  });
});
