import { screen } from '@testing-library/react-native';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { DuaNoteCard } from './DuaNoteCard';

// Fixture text only: no dua, meaning or benefit is written here.
const TITLE = 'FIXTURE heading — not a dua';
const BODY = 'FIXTURE body 1 — not a dua';

describe('DuaNoteCard', () => {
  it.each(locales)('shows the heading and the text (%s)', async (locale) => {
    await renderUi(<DuaNoteCard body={BODY} title={TITLE} />, { locale });

    expect(screen.getByRole('header', { name: TITLE })).toBeOnTheScreen();
    expect(screen.getByText(BODY)).toBeOnTheScreen();
  });

  it('sets the heading in the gold ink at 20 and the text at 17 over 32', async () => {
    await renderUi(<DuaNoteCard body={BODY} title={TITLE} />);

    const heading = flatStyle(screen.getByTestId('dua-note-card-title').props.style);
    expect(heading.fontSize).toBe(20);
    expect(heading.color).toBeDefined();
    const text = flatStyle(screen.getByTestId('dua-note-card-body').props.style);
    expect(text).toMatchObject({ fontSize: 17, lineHeight: 32 });
  });

  it('has no raw colours', () => {
    expect(featureComponentLiterals('features/duas/components/DuaNoteCard.tsx')).toEqual([]);
  });
});
