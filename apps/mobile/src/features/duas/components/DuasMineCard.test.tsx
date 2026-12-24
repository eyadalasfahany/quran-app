import { screen } from '@testing-library/react-native';

import { press } from '../../../../jest/azkar-ui-fixtures';
import { renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';
import { DuasMineCard } from './DuasMineCard';

describe('DuasMineCard', () => {
  it('renders the green card with its title, count caption and calls onPress', async () => {
    const onPress = jest.fn();
    await renderUi(<DuasMineCard count={3} onPress={onPress} />);

    expect(screen.getByText('أدعيتي')).toBeOnTheScreen();
    expect(screen.getByText(/٣ أدعية · على جهازك فقط/)).toBeOnTheScreen();
    await press(screen.getByTestId('duas-mine-card'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('keeps its spoken label: the eyebrow, the title and the caption', async () => {
    await renderUi(<DuasMineCard count={3} onPress={jest.fn()} />);

    expect(screen.getByRole('button', { name: 'من كتابتك، أدعيتي, ٣ أدعية · على جهازك فقط' })).toBeOnTheScreen();
  });

  it('shows the zero count line with no action word', async () => {
    await renderUi(<DuasMineCard count={0} onPress={jest.fn()} />);

    expect(screen.getByText('لا أدعية · على جهازك فقط')).toBeOnTheScreen();
    expect(screen.queryByText('إضافة')).toBeNull();
  });

  it('renders in English', async () => {
    await renderUi(<DuasMineCard count={2} onPress={jest.fn()} />, { locale: 'en' });

    expect(screen.getByText('My duas')).toBeOnTheScreen();
    expect(screen.getByText(/2 duas · On this device only/)).toBeOnTheScreen();
  });

  it('uses i18n only', () => {
    expect(featureComponentLiterals('features/duas/components/DuasMineCard.tsx')).toEqual([]);
  });
});
