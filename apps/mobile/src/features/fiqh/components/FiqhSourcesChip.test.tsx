// The header chip for the sources (frame FiqhFilteredEmpty, ADR 0114). Branch names are the API's codes only.
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';
import type { FiqhSourceSelection } from '../api/fiqh-api';

import { FiqhSourcesChip } from './FiqhSourcesChip';

describe('FiqhSourcesChip', () => {
  it('shows «كل المصادر» when every source is chosen (null)', async () => {
    const view = await renderUi(<FiqhSourcesChip onPress={() => undefined} sources={null} />);

    expect(view.getByText('كل المصادر')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'المصادر: كل المصادر' })).toBeOnTheScreen();
  });

  it('shows «كل المصادر» for a selection that leaves nothing out', async () => {
    const view = await renderUi(
      <FiqhSourcesChip onPress={() => undefined} sources={{ branches: ['hanafi', 'maliki', 'shafii', 'hanbali', 'fatwas'] }} />,
    );

    expect(view.getByText('كل المصادر')).toBeOnTheScreen();
  });

  it.each<[FiqhSourceSelection, string]>([
    [{ branches: ['hanafi', 'fatwas'] }, 'مصدران مختاران'],
    [{ branches: ['hanbali'] }, 'مصدر واحد مختار'],
    [{ branches: ['hanafi', 'maliki', 'shafii'] }, '٣ مصادر مختارة'],
    [{ branches: ['hanafi', 'maliki', 'shafii', 'hanbali'] }, '٤ مصادر مختارة'],
    [{ excluded_books: ['كتاب تجريبي ١'] }, '٥ مصادر مختارة'],
  ])('counts the chosen branches for %j as «%s»', async (sources, label) => {
    const view = await renderUi(<FiqhSourcesChip onPress={() => undefined} sources={sources} />);

    expect(view.getByText(label)).toBeOnTheScreen();
  });

  it('names the count in its accessibility label', async () => {
    const view = await renderUi(<FiqhSourcesChip onPress={() => undefined} sources={{ branches: ['hanafi', 'fatwas'] }} />);

    expect(view.getByRole('button', { name: 'المصادر: مصدران مختاران' })).toBeOnTheScreen();
  });

  it('opens the sources sheet when pressed', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<FiqhSourcesChip onPress={onPress} sources={null} testID="sources-chip" />);

    fireEvent.press(view.getByTestId('sources-chip'));

    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reads in English, singular for one and plural otherwise', async () => {
    const one = await renderUi(<FiqhSourcesChip onPress={() => undefined} sources={{ branches: ['hanbali'] }} />, { locale: 'en' });
    expect(one.getByText('One source chosen')).toBeOnTheScreen();

    const view = await renderUi(<FiqhSourcesChip onPress={() => undefined} sources={{ branches: ['hanafi', 'fatwas'] }} />, {
      locale: 'en',
    });

    expect(view.getByText('2 sources chosen')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'Sources: 2 sources chosen' })).toBeOnTheScreen();
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhSourcesChip.tsx')).toEqual([]);
  });
});
