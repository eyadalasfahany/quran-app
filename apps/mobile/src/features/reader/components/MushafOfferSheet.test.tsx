import { readFileSync } from 'fs';
import { join } from 'path';

import { act, fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { MushafOfferSheet } from './MushafOfferSheet';

// Placeholder text only: no riwayah name or size is taken from a catalogue here.
const base = {
  acceptLabel: 'قبول تجريبي',
  body: 'نص تجريبي للجسم ١',
  declineLabel: 'رفض تجريبي',
  onAccept: jest.fn(),
  onDecline: jest.fn(),
  rows: [{ label: 'صف ١', value: 'قيمة ١' }],
  subtitle: 'عنوان فرعي تجريبي',
  title: 'عنوان تجريبي ١',
};

beforeEach(() => jest.clearAllMocks());

function sheet(overrides: Partial<React.ComponentProps<typeof MushafOfferSheet>> = {}) {
  return <MushafOfferSheet {...base} {...overrides} />;
}

describe('MushafOfferSheet', () => {
  it('renders the title as a header, the subtitle, the body and the rows', async () => {
    await renderUi(sheet());
    expect(screen.getByRole('header', { name: undefined })).toBeTruthy();
    expect(screen.getByText('عنوان تجريبي ١')).toBeTruthy();
    expect(screen.getByText('عنوان فرعي تجريبي')).toBeTruthy();
    expect(screen.getByText('نص تجريبي للجسم ١')).toBeTruthy();
    expect(screen.getByText('قيمة ١')).toBeTruthy();
  }, 15000);

  it('is a modal dialog labelled by its title', async () => {
    await renderUi(sheet());
    expect(screen.getByLabelText('عنوان تجريبي ١').props.accessibilityViewIsModal).toBe(true);
  });

  it('calls onAccept and onDecline from their buttons', async () => {
    await renderUi(sheet());
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'قبول تجريبي' }));
    });
    expect(base.onAccept).toHaveBeenCalledTimes(1);
    await act(async () => {
      fireEvent.press(screen.getByRole('button', { name: 'رفض تجريبي' }));
    });
    expect(base.onDecline).toHaveBeenCalledTimes(1);
  });

  it('shows the install failure under the body when given', async () => {
    await renderUi(sheet({ errorLabel: 'خطأ تجريبي ١' }));
    expect(screen.getByText('خطأ تجريبي ١')).toBeTruthy();
  });

  it('renders in English', async () => {
    await renderUi(sheet({ acceptLabel: 'FIXTURE accept', declineLabel: 'FIXTURE decline' }), { locale: 'en' });
    expect(screen.getByRole('button', { name: 'FIXTURE accept' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'FIXTURE decline' })).toBeTruthy();
  });

  it('takes its colours from tokens, not raw hex', () => {
    const source = readFileSync(join(__dirname, 'MushafOfferSheet.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
