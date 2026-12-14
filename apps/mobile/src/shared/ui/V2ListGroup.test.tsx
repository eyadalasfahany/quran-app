import { Text } from 'react-native';

import { locales, renderUi } from '../../../jest/render-ui';
import { rawColorLiterals } from '../../../jest/ui-source';
import { themes } from '@/core/theme';

import { V2ListGroup } from './V2ListGroup';

const theme = themes.light;

describe('V2ListGroup', () => {
  it('renders the group surface with a 1 pt cardStroke and radius 24', async () => {
    const view = await renderUi(
      <V2ListGroup testID="group">
        <Text>صف</Text>
      </V2ListGroup>,
    );

    expect(view.getByText('صف')).toBeOnTheScreen();
    expect(view.getByTestId('group').props.style).toMatchObject({
      backgroundColor: theme.colors.surfaceRaised,
      borderColor: theme.colors.cardStroke,
      borderRadius: 24,
      borderWidth: 1,
    });
  });

  it('puts a hairline divider between rows, and none before the first or after the last', async () => {
    const view = await renderUi(
      <V2ListGroup>
        <Text>أ</Text>
        <Text>ب</Text>
        <Text>ج</Text>
      </V2ListGroup>,
    );

    expect(view.getAllByTestId('v2-list-divider')).toHaveLength(2);
    expect(view.getByText('أ')).toBeOnTheScreen();
    expect(view.getByText('ج')).toBeOnTheScreen();
  });

  it('draws no divider for a single row', async () => {
    const view = await renderUi(
      <V2ListGroup>
        <Text>وحيد</Text>
      </V2ListGroup>,
    );

    expect(view.queryByTestId('v2-list-divider')).toBeNull();
  });

  it.each(locales)('renders under %s', async (locale) => {
    const view = await renderUi(
      <V2ListGroup testID="group">
        <Text>One</Text>
        <Text>Two</Text>
      </V2ListGroup>,
      { locale },
    );

    expect(view.getByTestId('group')).toBeOnTheScreen();
    expect(view.getAllByTestId('v2-list-divider')).toHaveLength(1);
  });

  it('has no raw colour literals', () => {
    expect(rawColorLiterals('V2ListGroup.tsx')).toEqual([]);
  });
});
