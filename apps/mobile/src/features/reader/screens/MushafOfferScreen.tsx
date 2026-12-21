import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { openContentDb } from '@/core/db/content/open';
import { formatNumber, type Locale } from '@/core/i18n';
import { useSvgMushafPack, type SvgMushafKey } from '@/core/mushaf-pack';
import { listReciters } from '@/features/audio/data/reciters';
import { joinStatusLine, reciterDisplayName } from '@/features/audio/reciter-list';

import { ERROR_KEY } from '../components/MushafDownloadCard';
import { MushafOfferDownloading } from '../components/MushafOfferDownloading';
import { MushafOfferSheet } from '../components/MushafOfferSheet';
import { offerableRiwayah } from '../mushaf-offer/offer-rule';
import { useMushafOfferStore } from '../mushaf-offer/offer-store';

const BYTES_PER_MEGABYTE = 1_000_000;
type ShortKey = 'warsh' | 'qalun' | 'shubah';

/**
 * The mushaf offer sheet (frames MushafOffer, MushafOfferDownloading). Accept downloads the riwayah's pack through the
 * pack hook (which waits for Wi-Fi when set). Decline, or closing it before a download, records the decline for the session.
 */
export function MushafOfferScreen() {
  const params = useLocalSearchParams<{ riwayah?: string; reciter?: string }>();
  const { t, i18n } = useTranslation();
  const locale: Locale = i18n.language === 'en' ? 'en' : 'ar';
  const key: SvgMushafKey | null = offerableRiwayah(params.riwayah);
  const pack = useSvgMushafPack(key ?? 'hafs');
  const decline = useMushafOfferStore((state) => state.decline);

  const reciterName = useMemo(() => {
    const resourceId = Number(params.reciter);
    try {
      const reciter = listReciters(openContentDb().executor).find((row) => row.resourceId === resourceId);
      return reciter === undefined ? null : reciterDisplayName(reciter, locale, '');
    } catch {
      return null;
    }
  }, [params.reciter, locale]);

  // Closing the sheet (scrim, drag, back) before a download declines it, as the decline button does.
  const statusRef = useRef(pack.status);
  useEffect(() => {
    statusRef.current = pack.status;
  });
  useEffect(
    () => () => {
      if (key !== null && (statusRef.current === 'absent' || statusRef.current === 'cancelled' || statusRef.current === 'failed')) {
        decline(key);
      }
    },
    [key, decline],
  );

  useEffect(() => {
    if (key === null) {
      router.back();
    }
  }, [key]);
  useEffect(() => {
    if (key !== null && pack.status === 'installed') {
      router.back();
    }
  }, [key, pack.status]);

  if (key === null) {
    return null;
  }

  const riwayahName = t(`reader.mushafs.${key}.name`);
  const shortName = t(`reader.mushafOffer.short.${key as ShortKey}`);
  const mb = (bytes: number) => t('reader.mushafOffer.sizeMb', { mb: formatNumber(Math.round(bytes / BYTES_PER_MEGABYTE), locale) });
  const subtitle = joinStatusLine([reciterName, riwayahName]) ?? '';
  const downloading = pack.status === 'downloading' || pack.status === 'verifying' || pack.status === 'waiting_wifi';
  const total = pack.sizeBytes ?? 0;
  const done = Math.round(pack.progress * total);
  const downloadingLine = t('reader.mushafOffer.downloadingOf', { done: mb(done), total: mb(total) });
  const errorLabel = pack.status === 'failed' && pack.error !== null ? t(ERROR_KEY[pack.error]) : null;

  if (downloading) {
    const waiting = pack.status === 'waiting_wifi';
    return (
      <MushafOfferDownloading
        body={t('reader.mushafOffer.bodyDownloading')}
        downloadWithDataLabel={waiting ? t('reader.mushafDownload.downloadWithData') : undefined}
        onDownloadWithData={waiting ? () => void pack.download({ allowCellular: true }) : undefined}
        onStop={pack.cancel}
        packName={t('reader.mushafOffer.packName', { name: riwayahName })}
        progress={pack.progress}
        statusLabel={downloadingLine}
        stopLabel={t('reader.mushafOffer.stop')}
        subtitle={subtitle}
        testID="mushaf-offer-downloading"
        title={t('reader.mushafOffer.titleDownloading')}
        waitingWifiLabel={waiting ? t('reader.mushafDownload.waitingWifi') : null}
      />
    );
  }

  const rows = [
    { label: t('reader.mushafOffer.rowRiwayah'), value: riwayahName },
    ...(pack.sizeBytes === null ? [] : [{ label: t('reader.mushafOffer.rowSize'), value: mb(pack.sizeBytes) }]),
  ];
  return (
    <MushafOfferSheet
      acceptLabel={pack.status === 'failed' ? t('reader.mushafDownload.retry') : t('reader.mushafOffer.accept')}
      body={t('reader.mushafOffer.body', { name: riwayahName })}
      declineLabel={t('reader.mushafOffer.decline')}
      errorLabel={errorLabel}
      onAccept={() => {
        useMushafOfferStore.getState().clearDeclined(key);
        void pack.download();
      }}
      onDecline={() => {
        decline(key);
        router.back();
      }}
      rows={rows}
      subtitle={subtitle}
      testID="mushaf-offer"
      title={t('reader.mushafOffer.title', { riwayah: shortName })}
    />
  );
}
