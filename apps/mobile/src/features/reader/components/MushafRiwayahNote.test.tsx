import { readFileSync } from 'fs';
import { join } from 'path';

import { screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { MushafRiwayahNote } from './MushafRiwayahNote';

describe('MushafRiwayahNote', () => {
  it('renders its message', async () => {
    await renderUi(<MushafRiwayahNote message="رسالة تجريبية ١" />);
    expect(screen.getByText('رسالة تجريبية ١')).toBeTruthy();
  });

  it('is a polite live region, not an alert', async () => {
    await renderUi(<MushafRiwayahNote message="رسالة تجريبية ١" testID="note" />);
    const note = screen.getByTestId('note');
    expect(note.props.accessibilityLiveRegion).toBe('polite');
    expect(note.props.accessibilityRole).toBeUndefined();
  });

  it('renders in English', async () => {
    await renderUi(<MushafRiwayahNote message="FIXTURE note 1" />, { locale: 'en' });
    expect(screen.getByText('FIXTURE note 1')).toBeTruthy();
  });

  it('takes its colours from tokens, not raw hex', () => {
    const source = readFileSync(join(__dirname, 'MushafRiwayahNote.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
