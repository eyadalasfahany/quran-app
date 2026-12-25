import { fireEvent } from '@testing-library/react-native';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { MuhasabaTableChoice } from './MuhasabaTableChoice';

describe('MuhasabaTableChoice', () => {
  it('gives the table chosen', async () => {
    const onChoose = jest.fn();
    const view = await renderUi(<MuhasabaTableChoice onChoose={onChoose} />);
    await fireEvent.press(view.getByRole('button', { name: 'للرجال' }));
    await fireEvent.press(view.getByRole('button', { name: 'للنساء' }));
    expect(onChoose.mock.calls).toEqual([['men'], ['women']]);
  });

  it('takes its colours from the theme', () => {
    expect(rawColorLiteralsInFeature('src/features/muhasaba/components/MuhasabaTableChoice.tsx')).toEqual([]);
  });
});
