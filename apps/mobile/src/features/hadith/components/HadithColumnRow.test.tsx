import { Text } from 'react-native';
import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { physicalSides } from '../../../../jest/hadith-ui-fixtures';
import { themes } from '@/core/theme';

import { HadithColumnRow } from './HadithColumnRow';

describe('HadithColumnRow', () => {
  it.each(locales)('renders its child in %s', async (locale) => {
    await renderUi(
      <HadithColumnRow>
        <Text>[نص الصف]</Text>
      </HadithColumnRow>,
      { locale },
    );
    expect(screen.getByText('[نص الصف]')).toBeOnTheScreen();
  });

  it('caps the column at the content width and keeps the gutter', async () => {
    await renderUi(
      <HadithColumnRow>
        <Text>[صف]</Text>
      </HadithColumnRow>,
    );
    const column = flatStyle(screen.getByTestId('hadith-column-row-column').props.style);
    expect(column).toMatchObject({ alignSelf: 'center', maxWidth: 720, paddingHorizontal: themes.light.size.gutterHome });
  });

  it('uses start and end, never left and right', async () => {
    await renderUi(<HadithColumnRow>{null}</HadithColumnRow>);
    expect(physicalSides(flatStyle(screen.getByTestId('hadith-column-row').props.style))).toEqual([]);
  });

  it('has no raw colour literal', () => {
    expect(rawColorLiteralsInFeature('src/features/hadith/components/HadithColumnRow.tsx')).toEqual([]);
  });
});
