import { fireEvent, screen } from '@testing-library/react-native';

import { featureComponentLiterals } from '../../../../jest/ui-source';
import { flatStyle, renderUi } from '../../../../jest/render-ui';
import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { DuaFullHadithRow } from './DuaFullHadithRow';

const LABEL = 'FIXTURE full hadith label 1';

describe('DuaFullHadithRow', () => {
  it('renders the label as a link', async () => {
    await renderUi(<DuaFullHadithRow label={LABEL} onPress={jest.fn()} />);
    expect(screen.getByTestId('dua-full-hadith-row')).toBeOnTheScreen();
    expect(screen.getByRole('link', { name: LABEL })).toBeOnTheScreen();
    expect(screen.getByText(LABEL)).toBeOnTheScreen();
  });

  it('calls onPress when pressed', async () => {
    const onPress = jest.fn();
    await renderUi(<DuaFullHadithRow label={LABEL} onPress={onPress} />);
    fireEvent.press(screen.getByRole('link', { name: LABEL }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps a 44 pt minimum target', async () => {
    await renderUi(<DuaFullHadithRow label={LABEL} onPress={jest.fn()} />);
    const style = flatStyle(screen.getByRole('link', { name: LABEL }).props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
  });

  it('renders the label in English layout', async () => {
    await renderUi(<DuaFullHadithRow label={LABEL} onPress={jest.fn()} />, { locale: 'en' });
    expect(screen.getByRole('link', { name: LABEL })).toBeOnTheScreen();
  });

  it('uses theme tokens rather than raw colours and no fixture text', () => {
    expect(rawColorLiteralsInFeature('src/features/duas/components/DuaFullHadithRow.tsx')).toEqual([]);
    expect(featureComponentLiterals('features/duas/components/DuaFullHadithRow.tsx')).toEqual([]);
  });
});
