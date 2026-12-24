import { useEffect, useState, type ReactNode } from 'react';
import { Keyboard, Modal, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useTheme } from '@/core/theme';
import { useModalHidden } from '@/shared/ui/useModalHidden';

import { SheetGrabberButton } from './SheetGrabberButton';
import { SheetHost } from './SheetHost';
import { SheetScrollView } from './SheetScrollView';
import { useSheet } from './sheet-context';

/** What a sheet's content can ask of the sheet it sits in. */
export type ModalSheetControls = {
  /** Slides the sheet down; `onClose` runs once it has left. */
  close: () => void;
  /** Slides the sheet down, then runs `action` in place of `onClose`: a choice that also closes the sheet. */
  closeThen: (action: () => void) => void;
  /** Lifts the sheet to its full height, for content that has just grown. */
  expand: () => void;
};

type Slot = ReactNode | ((sheet: ModalSheetControls) => ReactNode);

/** Holds one action between the card, which sets it, and the modal or host around it, which runs it. */
type ActionSlot = { set: (action: (() => void) | null) => void; take: () => (() => void) | null; run: () => void };

function createActionSlot(): ActionSlot {
  let held: (() => void) | null = null;
  return {
    run: () => held?.(),
    set: (action) => {
      held = action;
    },
    take: () => {
      const action = held;
      held = null;
      return action;
    },
  };
}

type SheetSurfaceProps = {
  /** Turning it off slides the sheet away. */
  visible?: boolean;
  /** The person closed the sheet. Runs once it has slid away. */
  onClose: () => void;
  header?: Slot;
  footer?: Slot;
  children: Slot;
  /** The space between blocks. */
  gap?: number;
  initialDetent?: 'mid' | 'full';
  /** The share of the window the sheet shows when it opens. Omitted, half (SheetHost). */
  openRatio?: number;
  /** The sheet's name for a screen reader, when its header does not say it. */
  label?: string;
  /** False for content that sets its own side padding. */
  padded?: boolean;
  /** False for content that brings its own SheetScrollView. */
  scroll?: boolean;
  surface?: 'surface' | 'surfacePage' | 'surfaceRaised';
  testID: string;
};

/**
 * The sheet itself, without a modal (ADR 0139): the reader's SheetHost and its card. It opens at half the window (`openRatio` for more), drags up
 * to full, and slides down to close. `header` and `footer` stay in view at both heights; `children` scroll between them
 * once the sheet is full. A field that brings up the keyboard lifts the sheet to full. Used directly only where a modal
 * cannot be: the player is itself a native modal, and iOS will not present a second one from it.
 */
export function SheetSurface({
  visible = true,
  onClose,
  onLeft,
  requestClose,
  afterHidden,
  initialDetent,
  openRatio,
  testID,
  ...card
}: SheetSurfaceProps & {
  /** The sheet has slid away, however it was closed. Runs after `onClose`. */
  onLeft?: () => void;
  /** Filled with the sheet's own close, for the modal's back button. */
  requestClose?: ActionSlot;
  /** Holds the choice or `onClose` for the modal to run once it has gone. Omitted, it runs when the slide ends. */
  afterHidden?: ActionSlot;
}) {
  const [afterClose] = useState(createActionSlot);
  const closed = () => {
    const action = afterClose.take() ?? (visible ? onClose : null);
    if (afterHidden === undefined) {
      action?.();
    } else {
      afterHidden.set(action);
    }
    onLeft?.();
  };

  return (
    <SheetHost initialDetent={initialDetent} onClosed={closed} openRatio={openRatio} testID={testID}>
      <SheetCard {...card} afterClose={afterClose} requestClose={requestClose} testID={testID} visible={visible} />
    </SheetHost>
  );
}

/**
 * The sheet for everything that is opened from a screen rather than a route (ADR 0139): `SheetSurface` in a transparent
 * modal, so it covers the tab bar. Every sheet in the app is this one or a route in a SheetHost.
 */
export function ModalSheet({
  visible,
  onHidden,
  onShow,
  ...surface
}: SheetSurfaceProps & {
  visible: boolean;
  /** The modal has left the screen, however it was closed: another modal can open now. */
  onHidden?: () => void;
  onShow?: () => void;
}) {
  // The showing on screen, or null. It outlives `visible` while the sheet slides away. Shown again during that slide, it
  // is a new showing with its own sheet, and the end of the old slide no longer closes it.
  const [showing, setShowing] = useState<number | null>(visible ? 0 : null);
  const [shownCount, setShownCount] = useState(0);
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setShownCount(shownCount + 1);
      setShowing(shownCount + 1);
    }
  }
  // A choice may push a screen, and `onClose` may unmount this: on iOS either one, done before the modal has gone, can
  // leave an invisible layer that takes every touch. So both wait for it.
  const [afterHidden] = useState(createActionSlot);
  const onDismiss = useModalHidden(showing !== null, () => {
    afterHidden.take()?.();
    onHidden?.();
  });
  const [requestClose] = useState(createActionSlot);

  return (
    <Modal
      animationType="none"
      onDismiss={onDismiss}
      onRequestClose={() => requestClose.run()}
      onShow={onShow}
      statusBarTranslucent
      supportedOrientations={MODAL_ORIENTATIONS}
      testID={`${surface.testID}-modal`}
      transparent
      visible={showing !== null}
    >
      {showing === null ? null : (
        <SheetSurface
          {...surface}
          afterHidden={afterHidden}
          key={showing}
          onLeft={() => setShowing((current) => (current === showing ? null : current))}
          requestClose={requestClose}
          visible={visible}
        />
      )}
    </Modal>
  );
}

/**
 * The same card for a sheet that is a route: the route's own SheetHost holds it, and leaves the route once it has slid
 * away. Its buttons close it through `useSheet()`.
 */
export function RouteSheetCard(props: Pick<SheetSurfaceProps, 'gap' | 'label' | 'testID'> & { children: ReactNode; footer?: ReactNode }) {
  const [afterClose] = useState(createActionSlot);
  return <SheetCard {...props} afterClose={afterClose} visible />;
}

/** The card. Inside the host, so it can close and lift the sheet. */
function SheetCard({
  afterClose,
  requestClose,
  visible,
  header,
  footer,
  children,
  gap,
  label,
  padded = true,
  scroll = true,
  surface = 'surfaceRaised',
  testID,
}: Omit<SheetSurfaceProps, 'initialDetent' | 'onClose' | 'openRatio' | 'visible'> & {
  afterClose: ActionSlot;
  requestClose?: ActionSlot;
  visible: boolean;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sheet = useSheet();
  const close = sheet?.close;
  const expand = sheet?.expand;

  useEffect(() => {
    requestClose?.set(() => close?.());
  }, [close, requestClose]);

  useEffect(() => {
    if (!visible) {
      close?.();
    }
  }, [close, visible]);

  useEffect(() => {
    const subscription = Keyboard.addListener('keyboardDidShow', () => expand?.());
    return () => subscription.remove();
  }, [expand]);

  const controls: ModalSheetControls = {
    close: () => close?.(),
    closeThen: (action) => {
      afterClose.set(action);
      close?.();
    },
    expand: () => expand?.(),
  };
  const fill = (slot: Slot) => (typeof slot === 'function' ? slot(controls) : slot);

  const space = gap ?? theme.space[3];
  const sides: ViewStyle = { gap: space, paddingHorizontal: padded ? theme.space[5] : 0 };
  const bottom = insets.bottom + theme.space[4];

  return (
    <View
      accessibilityLabel={label}
      accessibilityViewIsModal
      role="dialog"
      style={{
        backgroundColor: theme.colors[surface],
        borderTopLeftRadius: theme.radius.xl,
        borderTopRightRadius: theme.radius.xl,
        boxShadow: theme.shadows.glass,
        flex: 1,
        overflow: 'hidden',
      }}
      testID={`${testID}-card`}
    >
      <SheetGrabberButton
        barStyle={{ backgroundColor: theme.colors.lineStrong, width: theme.size.grabberWidthCompact }}
        style={{ paddingBottom: scroll ? theme.space[2] : 0, paddingTop: 6 }}
        testID={testID}
      />
      {header === undefined ? null : <View style={[sides, { paddingBottom: space }]}>{fill(header)}</View>}
      {scroll ? (
        <SheetScrollView
          contentContainerStyle={[sides, { paddingBottom: footer === undefined ? bottom : space }]}
          style={{ flex: 1 }}
          testID={`${testID}-body`}
        >
          {fill(children)}
        </SheetScrollView>
      ) : (
        fill(children)
      )}
      {footer === undefined ? null : (
        <View style={[sides, { paddingBottom: bottom, paddingTop: theme.space[2] }]} testID={`${testID}-footer`}>
          {fill(footer)}
        </View>
      )}
    </View>
  );
}
