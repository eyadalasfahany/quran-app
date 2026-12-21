// The follow-up questions under an answer: each offer asks itself as the next question (ADR 0127).
import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';

import { renderUi } from '../../../../jest/render-ui';

import { FiqhFollowUps } from './FiqhFollowUps';

const OFFERS = ['FIXTURE offer question one?', 'FIXTURE offer question two?'];

describe('FiqhFollowUps', () => {
  it('renders nothing when there are no offers', async () => {
    const view = await renderUi(<FiqhFollowUps offers={[]} onAsk={jest.fn()} testID="follow-ups" />);

    expect(view.queryByTestId('follow-ups')).toBeNull();
    expect(view.queryByText('هل تريد أن تعرف أيضًا؟')).toBeNull();
  });

  it('shows the heading and each offer, exactly as given', async () => {
    await renderUi(<FiqhFollowUps offers={OFFERS} onAsk={jest.fn()} />);

    expect(screen.getByText('هل تريد أن تعرف أيضًا؟')).toBeOnTheScreen();
    expect(screen.getByText('FIXTURE offer question one?')).toBeOnTheScreen();
    expect(screen.getByText('FIXTURE offer question two?')).toBeOnTheScreen();
  });

  it('asks the offer text when an offer is pressed', async () => {
    const onAsk = jest.fn();
    await renderUi(<FiqhFollowUps offers={OFFERS} onAsk={onAsk} />);

    fireEvent.press(screen.getByRole('button', { name: 'FIXTURE offer question two?' }));

    expect(onAsk).toHaveBeenCalledTimes(1);
    expect(onAsk).toHaveBeenCalledWith('FIXTURE offer question two?');
  });

  it('gives each offer a button role, its text as the label, and the hint', async () => {
    await renderUi(<FiqhFollowUps offers={OFFERS} onAsk={jest.fn()} />);

    const button = screen.getByRole('button', { name: 'FIXTURE offer question one?' });
    expect(button).toHaveProp('accessibilityHint', 'يسأل هذا السؤال');
  });

  it('disables every offer when disabled', async () => {
    const onAsk = jest.fn();
    await renderUi(<FiqhFollowUps disabled offers={OFFERS} onAsk={onAsk} />);

    const first = screen.getByRole('button', { name: 'FIXTURE offer question one?' });
    expect(first).toBeDisabled();
    fireEvent.press(first);
    expect(onAsk).not.toHaveBeenCalled();
  });

  it('reads in English', async () => {
    await renderUi(<FiqhFollowUps offers={OFFERS} onAsk={jest.fn()} />, { locale: 'en' });

    expect(screen.getByText('Would you also like to know?')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'FIXTURE offer question one?' })).toHaveProp('accessibilityHint', 'Asks this question');
  });

  it('takes its colours from tokens, not raw hex', () => {
    const source = readFileSync(join(__dirname, 'FiqhFollowUps.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
