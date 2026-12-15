import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { HomeHeroHeader } from './HomeHeroHeader';

describe('HomeHeroHeader', () => {
  it('shows the greeting as a header and the place line', async () => {
    const view = await renderUi(
      <HomeHeroHeader greeting="السلام عليكم" onSearch={() => undefined} placeLine="القاهرة · ٦ رجب" />,
    );

    expect(view.getByRole('header', { name: 'السلام عليكم' })).toBeOnTheScreen();
    expect(view.getByText('القاهرة · ٦ رجب')).toBeOnTheScreen();
  });

  it('has no place line without one', async () => {
    const view = await renderUi(<HomeHeroHeader greeting="السلام عليكم" onSearch={() => undefined} />);

    expect(view.queryByTestId('home-hero-header-place')).toBeNull();
  });

  it('opens search from the glass button', async () => {
    const onSearch = jest.fn();
    const view = await renderUi(<HomeHeroHeader greeting="Hi" onSearch={onSearch} />, { locale: 'en' });

    fireEvent.press(view.getByRole('button', { name: 'Search' }));
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it('reads in English', async () => {
    const view = await renderUi(<HomeHeroHeader greeting="Assalamu alaikum" onSearch={() => undefined} />, { locale: 'en' });

    expect(view.getByRole('header', { name: 'Assalamu alaikum' })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours', () => {
    expect(rawColorLiteralsInFeature('src/features/home/components/HomeHeroHeader.tsx')).toEqual([]);
  });
});
