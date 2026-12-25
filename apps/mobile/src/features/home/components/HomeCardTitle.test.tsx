import { Text } from 'react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { HomeCardTitle } from './HomeCardTitle';

describe('HomeCardTitle', () => {
  it.each(locales)('is a big heading with its action beside it (%s)', async (locale) => {
    const view = await renderUi(<HomeCardTitle action={<Text>edit</Text>} icon={{ ios: 'star', android: 'star' }} title="تقدّم اليوم" />, { locale });
    expect(flatStyle(view.getByRole('header', { name: 'تقدّم اليوم' }).props.style).fontSize).toBe(26);
    expect(view.getByText('edit')).toBeOnTheScreen();
  });
});
