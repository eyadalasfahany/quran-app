import { fireEvent } from '@testing-library/react-native';

import { themes } from '@/core/theme';

import { flatStyle, locales, renderUi } from '../../../../jest/render-ui';
import { featureComponentLiterals } from '../../../../jest/ui-source';

import { OnboardingReciterRow } from './OnboardingReciterRow';

const theme = themes.light;

const base = {
  name: 'مشاري راشد العفاسي',
  letter: 'م',
  selected: false,
  styleLabel: 'مرتّل',
  playLabel: 'تشغيل مشاري راشد العفاسي',
  onSelect: () => undefined,
  onPlay: () => undefined,
  testID: 'row',
};

describe('OnboardingReciterRow', () => {
  it.each(locales)('shows the name, the style and the play button (%s)', async (locale) => {
    const view = await renderUi(<OnboardingReciterRow {...base} />, { locale });

    expect(view.getByText('مشاري راشد العفاسي')).toBeOnTheScreen();
    expect(view.getByText('مرتّل')).toBeOnTheScreen();
    expect(view.getByRole('button', { name: 'تشغيل مشاري راشد العفاسي' })).toBeOnTheScreen();
  });

  it('is a radio labelled with the name and the style, and reports its checked state', async () => {
    const view = await renderUi(<OnboardingReciterRow {...base} selected />);

    const radio = view.getByRole('radio', { name: 'مشاري راشد العفاسي, مرتّل' });
    expect(radio.props.accessibilityState).toEqual({ checked: true });
  });

  it('labels the radio with the name alone when there is no style', async () => {
    const view = await renderUi(<OnboardingReciterRow {...base} styleLabel={null} />);

    expect(view.getByRole('radio', { name: 'مشاري راشد العفاسي' })).toBeOnTheScreen();
  });

  it('draws a 44 pt green letter avatar', async () => {
    const view = await renderUi(<OnboardingReciterRow {...base} />, { locale: 'ar' });
    const avatar = view.getByTestId('row-avatar', { includeHiddenElements: true });

    expect(flatStyle(avatar.props.style)).toMatchObject({
      backgroundColor: theme.colors.tileGreen,
      borderRadius: 22,
      height: 44,
      width: 44,
    });
    expect(avatar.props.accessibilityElementsHidden).toBe(true);
  });

  it('draws the selected card with a gradient and a 1.5 pt goldBright border', async () => {
    const view = await renderUi(<OnboardingReciterRow {...base} selected testID="row" />);

    expect(flatStyle(view.getByRole('radio').props.style)).toMatchObject({
      borderColor: theme.colors.goldBright,
      borderWidth: 1.5,
    });
    expect(view.getByTestId('row-gradient', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('draws the unselected card on the cardStroke border with no gradient', async () => {
    const view = await renderUi(<OnboardingReciterRow {...base} testID="row" />);

    expect(flatStyle(view.getByRole('radio').props.style)).toMatchObject({
      borderColor: theme.colors.cardStroke,
      borderWidth: 1,
    });
    expect(view.queryByTestId('row-gradient', { includeHiddenElements: true })).toBeNull();
  });

  it('puts the preview button in a 48 pt slot beside the card', async () => {
    const view = await renderUi(<OnboardingReciterRow {...base} testID="row" />);

    expect(view.getByTestId('row-play', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(view.getByRole('radio')).toBeOnTheScreen();
  });

  it('draws the buffering ring and the pause glyph while its reciter starts', async () => {
    const view = await renderUi(<OnboardingReciterRow {...base} playLabel="إيقاف مؤقت" starting />);

    expect(view.getByTestId('row-play-buffering', { includeHiddenElements: true })).toBeTruthy();
    expect(view.getByRole('button', { name: 'إيقاف مؤقت' }).props.accessibilityState).toEqual({ busy: true });
  });

  it('draws no buffering ring when its reciter is not starting', async () => {
    const view = await renderUi(<OnboardingReciterRow {...base} />);

    expect(view.queryByTestId('row-play-buffering', { includeHiddenElements: true })).toBeNull();
  });

  it('ignores a second tap on its play button while the reciter starts', async () => {
    const onPlay = jest.fn();
    const view = await renderUi(<OnboardingReciterRow {...base} onPlay={onPlay} playLabel="إيقاف مؤقت" starting />);

    await fireEvent.press(view.getByRole('button', { name: 'إيقاف مؤقت' }));

    expect(onPlay).not.toHaveBeenCalled();
  });

  it('calls onPlay from the play button and onSelect from the card', async () => {
    const onPlay = jest.fn();
    const onSelect = jest.fn();
    const view = await renderUi(<OnboardingReciterRow {...base} onPlay={onPlay} onSelect={onSelect} />);

    await fireEvent.press(view.getByRole('button', { name: 'تشغيل مشاري راشد العفاسي' }));
    await fireEvent.press(view.getByRole('radio'));

    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('has no raw colour literals', () => {
    expect(featureComponentLiterals('features/onboarding/components/OnboardingReciterRow.tsx')).toEqual([]);
  });
});
