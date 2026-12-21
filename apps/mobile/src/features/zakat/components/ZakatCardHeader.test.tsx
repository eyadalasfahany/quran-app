import { screen } from '@testing-library/react-native';

import { locales, renderUi } from '../../../../jest/render-ui';

import { ZakatCardHeader } from './ZakatCardHeader';

const icon = { ios: 'banknote', android: 'payments' } as const;

describe('ZakatCardHeader', () => {
  it('shows the title and the total', async () => {
    await renderUi(<ZakatCardHeader icon={icon} title="النقد" total="٦٠٬٠٠٠ ج.م" />);
    expect(screen.getByText('النقد')).toBeTruthy();
    expect(screen.getByText('٦٠٬٠٠٠ ج.م')).toBeTruthy();
  });

  it('shows no total before a madhhab is picked', async () => {
    await renderUi(<ZakatCardHeader icon={icon} title="النقد" total={null} />);
    expect(screen.getByText('النقد')).toBeTruthy();
    expect(screen.queryByText(/ج\.م/)).toBeNull();
  });

  it.each(locales)('renders in %s', async (locale) => {
    await renderUi(<ZakatCardHeader icon={icon} title="Cash" total="1" />, { locale });
    expect(screen.getByText('Cash')).toBeTruthy();
  });
});
