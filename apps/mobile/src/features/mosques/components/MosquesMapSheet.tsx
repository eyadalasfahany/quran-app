import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { MODAL_ORIENTATIONS } from '@/core/layout/modal-orientations';
import { useTheme } from '@/core/theme';
import { SheetFrame } from '@/features/reader/components/SheetFrame';
import { SheetHost } from '@/features/reader/components/SheetHost';
import { SheetScrollView } from '@/features/reader/components/SheetScrollView';
import { useSheet } from '@/features/reader/components/sheet-context';
import { BackButton, Button, ListRow, SheetHeader } from '@/shared/ui';

import { mapsAppsFor, openMapsApp, type MapsApp } from '../data/maps-links';
import type { NearbyMosque } from '../data/nearby-mosques';
import { MosqueGlyph } from './MosqueGlyph';

/**
 * The mosque sheet (frame MosquesMapSheet) in the app's sheet (ADR 0013): it slides up, drags, and slides
 * away. A mosque shows its name, distance, and a button for each maps app. No mosque shows the scrolling list.
 */
export function MosquesMapSheet({
  mosque,
  mosques,
  onClose,
  testID = 'mosques-sheet',
}: {
  /** The mosque to show. Null opens the list. */
  mosque: NearbyMosque | null;
  mosques: readonly NearbyMosque[];
  /** Runs once the sheet has slid away. */
  onClose: () => void;
  testID?: string;
}) {
  return (
    <Modal
      animationType="none"
      onRequestClose={onClose}
      supportedOrientations={MODAL_ORIENTATIONS}
      testID={`${testID}-modal`}
      transparent
      visible
    >
      <SheetHost initialDetent={mosque === null ? 'full' : 'mid'} onClosed={onClose} testID={testID}>
        <MosqueSheetBody mosque={mosque} mosques={mosques} testID={testID} />
      </SheetHost>
    </Modal>
  );
}

function MosqueSheetBody({
  mosque,
  mosques,
  testID,
}: {
  mosque: NearbyMosque | null;
  mosques: readonly NearbyMosque[];
  testID: string;
}) {
  const [picked, setPicked] = useState<NearbyMosque | null>(mosque);
  const [shownFor, setShownFor] = useState(mosque);

  // A new tapped pin replaces the picked mosque, set during render so no extra effect pass.
  if (shownFor !== mosque) {
    setShownFor(mosque);
    setPicked(mosque);
  }

  return (
    <SheetFrame grabber="compact" shape="full" testID={`${testID}-frame`}>
      {picked ? (
        <MosqueDetail fromList={mosque === null} mosque={picked} onBack={() => setPicked(null)} testID={testID} />
      ) : (
        <MosqueList mosques={mosques} onSelect={setPicked} testID={testID} />
      )}
    </SheetFrame>
  );
}

function MosqueList({
  mosques,
  onSelect,
  testID,
}: {
  mosques: readonly NearbyMosque[];
  onSelect: (mosque: NearbyMosque) => void;
  testID: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const close = useSheet()?.close;

  return (
    <View style={{ flex: 1, paddingTop: theme.space[3] }}>
      <View style={{ paddingHorizontal: theme.space[5] }}>
        <SheetHeader
          closeLabel={close ? t('mosques.map.close') : undefined}
          onClose={close}
          size="compact"
          testID={`${testID}-header`}
          title={t('mosques.map.count', { count: formatNumber(mosques.length, locale) })}
        />
      </View>
      <SheetScrollView testID={`${testID}-list`}>
        {mosques.map((item) => {
          const name = item.name ?? t('mosques.map.unnamed');
          return (
            <ListRow
              key={item.id}
              leading={<MosqueGlyph color={theme.colors.brand} size={22} testID={`${testID}-row-${item.id}-glyph`} />}
              onPress={() => onSelect(item)}
              separator="line"
              subtitle={t('mosques.map.distance', { distance: formatNumber(item.distanceM, locale) })}
              testID={`${testID}-row-${item.id}`}
              title={name}
            />
          );
        })}
      </SheetScrollView>
    </View>
  );
}

function MosqueDetail({
  fromList,
  mosque,
  onBack,
  testID,
}: {
  fromList: boolean;
  mosque: NearbyMosque;
  onBack: () => void;
  testID: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const theme = useTheme();
  const close = useSheet()?.close;
  const [apps, setApps] = useState<MapsApp[]>([]);
  const name = mosque.name ?? t('mosques.map.unnamed');

  useEffect(() => {
    let cancelled = false;
    mapsAppsFor(mosque).then((found) => {
      if (!cancelled) {
        setApps(found);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mosque]);

  return (
    <View style={{ gap: theme.space[3], paddingBottom: theme.space[8], paddingHorizontal: theme.space[5], paddingTop: theme.space[3] }}>
      <View style={{ alignItems: 'center', flexDirection: 'row', gap: theme.space[3] }}>
        {fromList ? <BackButton onPress={onBack} testID={`${testID}-back`} /> : null}
        <View style={{ flex: 1 }}>
          <SheetHeader
            closeLabel={close ? t('mosques.map.close') : undefined}
            onClose={close}
            size="compact"
            subtitle={t('mosques.map.distance', { distance: formatNumber(mosque.distanceM, locale) })}
            testID={`${testID}-header`}
            title={name}
          />
        </View>
      </View>
      {apps.map((app) => (
        <Button
          key={app}
          label={t(app === 'apple' ? 'mosques.map.openApple' : 'mosques.map.openGoogle')}
          onPress={() => openMapsApp(app, mosque)}
          stretch
          testID={`${testID}-${app}`}
          variant={app === 'apple' ? 'secondary' : 'primary'}
        />
      ))}
    </View>
  );
}
