import { screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { ReaderMapMarker } from './ReaderMapMarker';

jest.mock('react-native-maps', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { __esModule: true, Marker: (props: object) => React.createElement(View, props as never) };
});

it.each(locales)('names the reader’s place and never takes a mosque’s tap, in %s', async (locale) => {
  await renderUi(<ReaderMapMarker point={{ lat: 30, lng: 31 }} testID="reader" />, { locale });

  const marker = screen.getByTestId('reader');
  expect(marker.props.accessibilityLabel).toBe(locale === 'ar' ? 'موقعك' : 'Your position');
  expect(marker.props.coordinate).toEqual({ latitude: 30, longitude: 31 });
  expect(marker.props.tappable).toBe(false);
  expect(marker.props.pointerEvents).toBe('none');
  expect(marker.props.zIndex).toBe(3);
});
