import { AccessibilityInfo } from 'react-native';
import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { QuizVerdict } from './QuizVerdict';

describe('QuizVerdict', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('shows the title and the line under it', async () => {
    await renderUi(<QuizVerdict right subtitle="٧ إجابات صحيحة متتالية" title="أحسنت" />);
    expect(screen.getByRole('header', { name: 'أحسنت' })).toBeTruthy();
    expect(screen.getByText('٧ إجابات صحيحة متتالية')).toBeTruthy();
  });

  it('announces the verdict to screen readers when it appears', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => undefined);
    await renderUi(<QuizVerdict right={false} subtitle="وصلت إلى السؤال ٧" title="انتهت المحاولة" />);
    expect(announce).toHaveBeenCalledWith('انتهت المحاولة، وصلت إلى السؤال ٧');
  });

  it('is a single spoken line for the whole verdict', async () => {
    await renderUi(<QuizVerdict right subtitle="line" testID="verdict" title="Well done" />, { locale: 'en' });
    expect(screen.getByLabelText('Well done, line')).toBeTruthy();
  });
});
