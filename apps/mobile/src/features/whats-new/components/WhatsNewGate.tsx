import { router, type Href } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { announcementHref, announcementIcon } from '../destination';
import { useAppPopupStore } from '../store';
import { useWhatsNew } from '../use-whats-new';

import { WhatsNewDialog, type WhatsNewItem } from './WhatsNewDialog';

/**
 * Shows the newest unseen «What's new» release note once (ADR 0103, Revision 1), in the reader's language. A row with a
 * known destination opens its screen once the popup has fully hidden (iOS can't present a sheet under a closing modal);
 * a row the app can't open is plain text. «OK» only closes.
 */
export function WhatsNewGate() {
  const { i18n, t } = useTranslation();
  const { announcement, close } = useWhatsNew();
  // The last announcement stays as content while the closed popup fades out, so the card never empties on screen.
  const [content, setContent] = useState(announcement);
  if (announcement !== null && announcement !== content) {
    setContent(announcement);
  }
  const language = i18n.language === 'en' ? 'en' : 'ar';
  const items = useMemo<WhatsNewItem[]>(
    () =>
      (content?.items ?? []).map((item) => ({
        title: item.title[language],
        body: item.body[language],
        href: announcementHref(item.destination, item.verse_key),
        icon: announcementIcon(item.destination),
      })),
    [content, language],
  );
  // The route to open after the popup hides; cleared when used, so it is pushed exactly once.
  const pendingHref = useRef<Href | null>(null);

  // Tells the tab intros the dialog is up, so they wait for it (ADR 0119). Cleared once the dialog has hidden (iOS
  // silently drops a modal that opens while another is still closing), or when the gate unmounts.
  const setWhatsNewVisible = useAppPopupStore((state) => state.setWhatsNewVisible);
  const shown = announcement !== null;
  useEffect(() => {
    if (shown) {
      setWhatsNewVisible(true);
    }
  }, [shown, setWhatsNewVisible]);
  useEffect(() => () => setWhatsNewVisible(false), [setWhatsNewVisible]);

  return (
    <WhatsNewDialog
      imageUrl={content?.image_url ?? null}
      intro={content?.intro?.[language] ?? null}
      items={items}
      okLabel={t('whatsNew.ok')}
      onHidden={() => {
        setWhatsNewVisible(false);
        const next = pendingHref.current;
        pendingHref.current = null;
        if (next !== null) {
          router.push(next);
        }
      }}
      onItem={(index) => {
        pendingHref.current = items[index]?.href ?? null;
        close();
      }}
      onOk={close}
      testID="whats-new-dialog"
      title={content?.title[language] ?? ''}
      visible={announcement !== null}
    />
  );
}
