import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { CountdownNumber } from './CountdownNumber';

describe('CountdownNumber', () => {
  it('shows the count in Arabic numerals and is a polite live text', async () => {
    await renderUi(<CountdownNumber testID="count" value={3} />);
    const node = screen.getByTestId('count');
    expect(node.props.children).toBe('٣');
    expect(node.props.accessibilityLiveRegion).toBe('polite');
  });

  it('shows Western numerals in English', async () => {
    await renderUi(<CountdownNumber testID="count" value={2} />, { locale: 'en' });
    expect(screen.getByTestId('count').props.children).toBe('2');
  });
});
