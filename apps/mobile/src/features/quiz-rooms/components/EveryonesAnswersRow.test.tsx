import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { EveryonesAnswersRow } from './EveryonesAnswersRow';

describe('EveryonesAnswersRow', () => {
  it('is one button that opens the answers', async () => {
    const onPress = jest.fn();
    await renderUi(<EveryonesAnswersRow onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'إجابات الجميع، ماذا أجاب كل لاعب في كل سؤال' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('reads English', async () => {
    await renderUi(<EveryonesAnswersRow onPress={() => undefined} />, { locale: 'en' });
    expect(screen.getByRole('button', { name: /^Everyone's answers/ })).toBeTruthy();
  });
});
