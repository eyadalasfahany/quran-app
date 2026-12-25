// The two-option mode menu (frame FiqhModePicker, ADR 0114). The descriptions are the frame's own copy.
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { FiqhModeMenu, menuPlacement } from './FiqhModeMenu';

const ANCHOR = { x: 250, y: 100, width: 80, height: 36 };

describe('menuPlacement', () => {
  it('opens below the chip, aligned with its start edge: the right edge in Arabic', () => {
    expect(menuPlacement(ANCHOR, 390, true, 8)).toEqual({ top: 144, width: 290, start: 60 });
  });

  it('aligns with the left edge in English', () => {
    expect(menuPlacement({ ...ANCHOR, x: 20 }, 390, false, 8)).toEqual({ top: 144, width: 290, start: 20 });
  });

  it('moves in to stay inside the window, never closer than 16 pt to an edge', () => {
    expect(menuPlacement({ ...ANCHOR, x: 300 }, 390, false, 8)).toMatchObject({ start: 84 });
    expect(menuPlacement({ ...ANCHOR, x: 382, width: 4 }, 390, true, 8)).toMatchObject({ start: 16 });
  });

  it('narrows to the window on a small one', () => {
    expect(menuPlacement(ANCHOR, 300, true, 8)).toMatchObject({ width: 268, start: 16 });
  });
});

describe('FiqhModeMenu', () => {
  it('is labelled «طريقة الإجابة» and has a radio for each mode and its description', async () => {
    const view = await renderUi(<FiqhModeMenu anchor={ANCHOR} mode="detailed" onDismiss={() => undefined} onSelect={() => undefined} />);

    expect(view.getByLabelText('طريقة الإجابة')).toBeOnTheScreen();
    expect(
      view.getByRole('radio', {
        name: 'سريع, أقرب النصوص التي فيها دليل من القرآن أو السنة، مع ملخص قصير',
      }),
    ).toBeOnTheScreen();
    expect(
      view.getByRole('radio', { name: 'مفصّل, المذاهب الأربعة والفتاوى، كلٌّ في قسمه. يستغرق وقتًا أطول' }),
    ).toBeOnTheScreen();
  });

  it('checks only the current mode', async () => {
    const view = await renderUi(<FiqhModeMenu anchor={ANCHOR} mode="fast" onDismiss={() => undefined} onSelect={() => undefined} testID="menu" />);

    expect(view.getByTestId('menu-fast')).toHaveProp('accessibilityState', { checked: true });
    expect(view.getByTestId('menu-detailed')).toHaveProp('accessibilityState', { checked: false });
  });

  it('reports the chosen mode', async () => {
    const onSelect = jest.fn();
    const view = await renderUi(<FiqhModeMenu anchor={ANCHOR} mode="detailed" onDismiss={() => undefined} onSelect={onSelect} testID="menu" />);

    fireEvent.press(view.getByTestId('menu-fast'));

    expect(onSelect).toHaveBeenCalledWith('fast');
  });

  it('dismisses without a change when the scrim is tapped', async () => {
    const onDismiss = jest.fn();
    const onSelect = jest.fn();
    const view = await renderUi(<FiqhModeMenu anchor={ANCHOR} mode="detailed" onDismiss={onDismiss} onSelect={onSelect} testID="menu" />);

    fireEvent.press(view.getByTestId('menu-scrim'));

    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('reads in English', async () => {
    const view = await renderUi(<FiqhModeMenu anchor={ANCHOR} mode="detailed" onDismiss={() => undefined} onSelect={() => undefined} />, {
      locale: 'en',
    });

    expect(view.getByLabelText('Answer mode')).toBeOnTheScreen();
    expect(view.getByRole('radio', { name: 'Detailed, The four madhhabs and the fatwas, each in its own section. Takes longer' })).toBeOnTheScreen();
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhModeMenu.tsx')).toEqual([]);
  });
});
