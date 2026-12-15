import { renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { TafsirStorageRow } from './TafsirStorageRow';

describe('TafsirStorageRow', () => {
  it('shows Arabic name and pack size', async () => {
    const view = await renderUi(
      <TafsirStorageRow nameAr="FIXTURE tafsir label" packSizeBytes={2 * 1024 * 1024} resourceId={42} testID="tafsir" />,
    );
    expect(view.getByText('FIXTURE tafsir label')).toBeOnTheScreen();
    expect(view.getByText('٢ م.ب')).toBeOnTheScreen();
  });

  it('names a tafsir with no name as the reader does, never by its bare id', async () => {
    const view = await renderUi(
      <TafsirStorageRow nameAr={null} packSizeBytes={1024} resourceId={99} testID="tafsir" />,
    );
    expect(view.getByText('تفسير 99')).toBeOnTheScreen();
    expect(view.queryByText('99')).toBeNull();
  });

  it('shows an English tafsir by its English name, and the other language’s name when one is missing', async () => {
    const view = await renderUi(
      <TafsirStorageRow languageCode="en" name="Ibn Kathir (Abridged)" nameAr={null} packSizeBytes={1024} resourceId={169} />,
    );
    expect(view.getByText('Ibn Kathir (Abridged)')).toBeOnTheScreen();

    const english = await renderUi(
      <TafsirStorageRow languageCode="ar" name={null} nameAr="تفسير الطبري" packSizeBytes={1024} resourceId={15} />,
      { locale: 'en' },
    );
    expect(english.getByText('تفسير الطبري')).toBeOnTheScreen();
  });

  it.each(['ar', 'en'] as const)('renders under %s', async (locale) => {
    const view = await renderUi(
      <TafsirStorageRow nameAr="FIXTURE tafsir label" packSizeBytes={1024} resourceId={1} testID="tafsir" />,
      { locale },
    );
    expect(view.getByTestId('tafsir')).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours in source', () => {
    expect(rawColorLiteralsInFeature('src/features/downloads/components/TafsirStorageRow.tsx')).toEqual([]);
  });
});
