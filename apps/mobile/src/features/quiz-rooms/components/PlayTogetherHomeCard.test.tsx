import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { PlayTogetherHomeCard } from './PlayTogetherHomeCard';

describe('PlayTogetherHomeCard', () => {
  it('has a heading and its two ways in', async () => {
    const onCreate = jest.fn();
    const onJoin = jest.fn();
    await renderUi(<PlayTogetherHomeCard onCreate={onCreate} onJoin={onJoin} />);
    expect(screen.getByRole('header', { name: 'العب مع الآخرين' })).toBeTruthy();
    expect(screen.getByText('غرفة لك ولمن تحب')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'أنشئ غرفة' }));
    await fireEvent.press(screen.getByRole('button', { name: 'ادخل غرفة' }));
    expect(onCreate).toHaveBeenCalledTimes(1);
    expect(onJoin).toHaveBeenCalledTimes(1);
  });

  it.each(['light', 'sepia', 'dark'] as const)('draws in %s, in English', async (theme) => {
    await renderUi(<PlayTogetherHomeCard onCreate={() => undefined} onJoin={() => undefined} />, { locale: 'en', theme });
    expect(screen.getByRole('button', { name: 'Create a room' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Join a room' })).toBeTruthy();
  });
});
