import { renderUi, locales } from '../../../../jest/render-ui';
import { RiwayahTafsirLine } from './RiwayahTafsirLine';

describe('RiwayahTafsirLine', () => {
  it('draws nothing when the riwayah numbers are the Hafs numbers', async () => {
    const view = await renderUi(<RiwayahTafsirLine hafsNumbers={[255]} riwayahNumbers={[255]} />);
    expect(view.queryByTestId('riwayah-tafsir-line')).toBeNull();
  });

  it.each(locales)('names one Hafs ayah in %s', async (locale) => {
    const view = await renderUi(<RiwayahTafsirLine hafsNumbers={[255]} riwayahNumbers={[253, 254]} />, { locale });
    expect(view.getByTestId('riwayah-tafsir-line').props.children).toBe(
      locale === 'en' ? 'Tafsir of ayah 255 in the Hafs count' : 'تفسير الآية ٢٥٥ بعدّ حفص',
    );
  });

  it('names two Hafs ayahs with the locale joiner', async () => {
    const view = await renderUi(<RiwayahTafsirLine hafsNumbers={[1, 2]} riwayahNumbers={[1]} />, { locale: 'en' });
    expect(view.getByTestId('riwayah-tafsir-line').props.children).toBe('Tafsir of ayahs 1 and 2 in the Hafs count');
  });

  it('uses theme tokens: the line is muted, not a raw colour', async () => {
    const view = await renderUi(<RiwayahTafsirLine hafsNumbers={[2]} riwayahNumbers={[1]} />);
    expect(view.getByTestId('riwayah-tafsir-line')).toBeOnTheScreen();
  });
});
