import { router, useIsFocused } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshControl } from 'react-native';

import { useTheme } from '@/core/theme';
import { goBackOr } from '@/core/navigation/go-back';
import { UiText } from '@/shared/ui/UiText';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';

import { CodeField } from '../components/CodeField';
import { PublicRooms } from '../components/PublicRooms';
import { RoomActionButton } from '../components/RoomActionButton';
import { RoomErrorText } from '../components/RoomErrorText';
import { RoomHowToSheet } from '../components/RoomHowToSheet';
import { RoomPage } from '../components/RoomPage';
import { RoomTopBar } from '../components/RoomTopBar';
import { CODE_LENGTH } from '../copy/code';
import { previewForJoin } from '../data/entry';
import { inlineFailureKey } from '../data/failure-copy';
import { usePublicRooms } from '../data/hooks/usePublicRooms';
import { failureOf } from '../data/room-error';
import { useFirstTimeHowTo } from '../hooks/useFirstTimeHowTo';
import { quizRoomChallengeHref, quizRoomJoinHref } from '../routes';

/**
 * «ادخل غرفة» (frames QuizRoomFind and QuizRoomFindEmpty): the six-digit code, which goes by itself with the last digit, and the
 * public rooms that can be joined now. A room opens the join screen, where the icon is picked; a challenge's code opens the
 * challenge. A wrong code is said under the boxes and clears them.
 */
export function FindRoomScreen() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const focused = useIsFocused();
  const list = usePublicRooms(focused);
  const [code, setCode] = useState('');
  const [howTo, setHowTo] = useState(false);
  useFirstTimeHowTo(() => setHowTo(true));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (value: string) => {
    if (busy) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const found = await previewForJoin({ code: value });
      router.push(found.kind === 'challenge' ? quizRoomChallengeHref({ code: value }) : quizRoomJoinHref({ code: value }));
      setCode('');
    } catch (reason) {
      const failure = failureOf(reason) ?? 'unknown';
      if (failure === 'quiz_room_not_found' || failure === 'quiz_challenge_not_found') {
        setError(t('quizRooms.error.code'));
        setCode('');
      } else if (failure === 'too_many_requests') {
        setError(t('quizRooms.gone.tooManyTries.body'));
      } else {
        setError(t(inlineFailureKey(failure)));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <RoomPage
      header={<RoomTopBar onBack={() => goBackOr('/quiz')} onHelp={() => setHowTo(true)} testID="find-room-bar" title={t('quizRooms.find.title')} />}
      overlay={<RoomHowToSheet initialPart="join" onDismiss={() => setHowTo(false)} visible={howTo} />}
      refreshControl={<RefreshControl onRefresh={list.refresh} refreshing={false} tintColor={colors.brand} />}
      testID="find-room"
    >
      <V2GroupTitle title={t('quizRooms.find.privateTitle')} tone="gold" />
      <CodeField label={t('quizRooms.find.codeLabel')} onChangeText={setCode} onComplete={(value) => void submit(value)} testID="find-room-code" value={code} />
      {error === null ? (
        <UiText accessibilityLiveRegion="polite" style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
          {t(busy ? 'quizRooms.find.joining' : 'quizRooms.find.codeHelp')}
        </UiText>
      ) : (
        <>
          <RoomErrorText testID="find-room-error" text={error} />
          {code.length === CODE_LENGTH ? <RoomActionButton disabled={busy} label={t('quizRooms.join.retry')} onPress={() => void submit(code)} testID="find-room-retry" /> : null}
        </>
      )}
      <PublicRooms list={list} testID="find-room" />
    </RoomPage>
  );
}
