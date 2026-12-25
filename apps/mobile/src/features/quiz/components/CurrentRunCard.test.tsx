import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { CurrentRunCard } from './CurrentRunCard';

describe('CurrentRunCard', () => {
  it('shows the question, the streak and the best result', async () => {
    const view = await renderUi(<CurrentRunCard category="كل الأقسام" onPickCategory={() => undefined} best={23} number={7} onPress={() => undefined} start={false} streak={6} />);
    expect(view.getByText('السؤال ٧')).toBeTruthy();
    expect(view.getByText('٦ إجابات صحيحة متتالية')).toBeTruthy();
    expect(view.getByText('٢٣')).toBeTruthy();
  });

  it('reads «ابدأ» at question 1 before any answer', async () => {
    const view = await renderUi(<CurrentRunCard category="كل الأقسام" onPickCategory={() => undefined} best={0} number={1} onPress={() => undefined} start streak={0} />);
    expect(view.getByRole('button', { name: 'ابدأ' })).toBeTruthy();
  });

  it('reads «متابعة» once the climb is under way', async () => {
    const view = await renderUi(<CurrentRunCard category="كل الأقسام" onPickCategory={() => undefined} best={0} number={3} onPress={() => undefined} start={false} streak={2} />);
    expect(view.getByRole('button', { name: 'متابعة' })).toBeTruthy();
  });

  it('calls onPress from the button', async () => {
    const onPress = jest.fn();
    const view = await renderUi(<CurrentRunCard category="كل الأقسام" onPickCategory={() => undefined} best={0} number={2} onPress={onPress} start={false} streak={1} />);
    fireEvent.press(view.getByRole('button', { name: 'متابعة' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('speaks a one-answer streak in words', async () => {
    await renderUi(<CurrentRunCard category="كل الأقسام" onPickCategory={() => undefined} best={1} number={2} onPress={() => undefined} start={false} streak={1} />);
    expect(screen.getByText('إجابة صحيحة متتالية واحدة')).toBeTruthy();
  });

  it('says the category and opens the choice from it', async () => {
    const onPickCategory = jest.fn();
    await renderUi(<CurrentRunCard best={0} category="السيرة" number={1} onPickCategory={onPickCategory} onPress={() => undefined} start streak={0} />);
    fireEvent.press(screen.getByRole('button', { name: 'القسم، السيرة' }));
    expect(onPickCategory).toHaveBeenCalledTimes(1);
  });
});
