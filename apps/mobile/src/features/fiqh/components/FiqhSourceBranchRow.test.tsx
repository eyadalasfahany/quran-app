// One madhhab or the fatwas in the source sheet (frame FiqhSourceFilter). Placeholder names only.
import { fireEvent } from '@testing-library/react-native';

import { rawColorLiteralsInFeature } from '../../../../jest/feature-ui-source';
import { renderUi } from '../../../../jest/render-ui';

import { FiqhSourceBranchRow } from './FiqhSourceBranchRow';

describe('FiqhSourceBranchRow', () => {
  it('shows its title, its status line and a switch named by the title', async () => {
    const view = await renderUi(
      <FiqhSourceBranchRow on onToggle={() => undefined} subtitle="٢ كتب من ٣" title="نص تجريبي" />,
    );

    expect(view.getByText('نص تجريبي')).toBeOnTheScreen();
    expect(view.getByText('٢ كتب من ٣')).toBeOnTheScreen();
    expect(view.getByRole('switch', { name: 'نص تجريبي' })).toHaveProp('accessibilityState', { checked: true, disabled: false });
  });

  it('reports the new value when the switch changes', async () => {
    const onToggle = jest.fn();
    const view = await renderUi(<FiqhSourceBranchRow on onToggle={onToggle} title="نص تجريبي" />);

    fireEvent(view.getByRole('switch', { name: 'نص تجريبي' }), 'valueChange', false);

    expect(onToggle).toHaveBeenCalledWith(false);
  });

  it('disables the switch of the last branch that is on', async () => {
    const onToggle = jest.fn();
    const view = await renderUi(<FiqhSourceBranchRow locked lockedHint="يبقى مصدر واحد على الأقل مختارًا" on onToggle={onToggle} title="نص تجريبي" />);

    const toggle = view.getByRole('switch', { name: 'نص تجريبي' });
    expect(toggle).toHaveProp('accessibilityState', { checked: true, disabled: true });
    expect(toggle).toHaveProp('accessibilityHint', 'يبقى مصدر واحد على الأقل مختارًا');
  });

  it('opens its list from the pick line only when there is a pick line', async () => {
    const onTogglePick = jest.fn();
    const view = await renderUi(
      <FiqhSourceBranchRow on onToggle={() => undefined} onTogglePick={onTogglePick} pickLabel="اضغط لاختيار الكتب" title="نص تجريبي" />,
    );

    fireEvent.press(view.getByRole('button', { name: 'اضغط لاختيار الكتب' }));
    expect(onTogglePick).toHaveBeenCalledTimes(1);
  });

  it('shows its children only while expanded', async () => {
    const collapsed = await renderUi(
      <FiqhSourceBranchRow on onToggle={() => undefined} title="نص تجريبي">
        <FiqhSourceBranchRow on onToggle={() => undefined} title="طفل تجريبي" />
      </FiqhSourceBranchRow>,
    );
    expect(collapsed.queryByText('طفل تجريبي')).toBeNull();

    const open = await renderUi(
      <FiqhSourceBranchRow expanded on onToggle={() => undefined} title="نص تجريبي">
        <FiqhSourceBranchRow on onToggle={() => undefined} title="طفل تجريبي" />
      </FiqhSourceBranchRow>,
    );
    expect(open.getByText('طفل تجريبي')).toBeOnTheScreen();
  });

  it('reads in English', async () => {
    const view = await renderUi(<FiqhSourceBranchRow on={false} onToggle={() => undefined} subtitle="Not searched" title="Shafi'i" />, {
      locale: 'en',
    });

    expect(view.getByText('Not searched')).toBeOnTheScreen();
    expect(view.getByRole('switch', { name: "Shafi'i" })).toHaveProp('accessibilityState', { checked: false, disabled: false });
  });

  it('uses theme tokens, with no raw colour literals', () => {
    expect(rawColorLiteralsInFeature('src/features/fiqh/components/FiqhSourceBranchRow.tsx')).toEqual([]);
  });
});
