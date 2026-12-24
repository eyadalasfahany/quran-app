import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { formatNumber, useLocale } from '@/core/i18n';
import { useIsShortWindow, useWindowClass } from '@/core/layout';
import { useTheme } from '@/core/theme';
import { SceneHeader } from '@/shared/ui/SceneHeader';
import { UiText } from '@/shared/ui/UiText';
import { V2Card } from '@/shared/ui/V2Card';
import { V2GroupTitle } from '@/shared/ui/V2GroupTitle';
import { V2ListGroup } from '@/shared/ui/V2ListGroup';

import { memberDisplayName } from '../copy/member-name';
import { optionsLine } from '../copy/options-line';
import { waitingLine } from '../copy/waiting-line';
import { MemberGrid, type MemberGridLabels } from './MemberGrid';
import { RoomActionButton } from './RoomActionButton';
import { RoomCodeDigits } from './RoomCodeDigits';
import { RoomErrorText } from './RoomErrorText';
import { RoomHelpButton } from './RoomHelpButton';
import { RoomPage } from './RoomPage';
import { RoomScene } from './RoomScene';
import { RoomSummaryRow } from './RoomSummaryRow';
import { ShareLinkButton } from './ShareLinkButton';
import { TeamCard } from './TeamCard';
import type { RoomIconName, RoomMemberView, RoomOptionsView, RoomTeamName } from './types';

const TEAMS = ['green', 'gold'] as const;
const SOLO_COLUMNS = 5;
const WIDE_COLUMNS = 10;

/** What still keeps the host from starting, or null when the game can start. The server decides again on «ابدأ». */
export type LobbyBlock = { kind: 'players' } | { kind: 'teams' } | { kind: 'waiting'; members: RoomMemberView[] };

/** The host is never asked to be ready. A member who is offline is waited for, like one who is not ready (contract §5). */
export function lobbyBlock(members: readonly RoomMemberView[], teams: boolean): LobbyBlock | null {
  if (members.length < 2) {
    return { kind: 'players' };
  }
  const waiting = members.filter((member) => !member.isHost && !(member.ready && member.online));
  if (waiting.length > 0) {
    return { kind: 'waiting', members: waiting };
  }
  if (teams && !TEAMS.every((team) => members.some((member) => member.team === team))) {
    return { kind: 'teams' };
  }
  return null;
}

/**
 * The lobby (frames QuizRoomLobby, Teams, Public, Member, MemberSolo, MemberReady, Invited, Expanded, Landscape). The host sees
 * the code, the share button, the options and the start button, which says who is missing. The others see if they are ready,
 * who starts, their own name and icon, and «أنا جاهز». The members are one card, or a card for each team.
 */
export function RoomLobby({
  code,
  members,
  options,
  isHost,
  joinedNow = false,
  iconName,
  busy = false,
  error,
  overlay,
  onClose,
  onHelp,
  onShare,
  onToggleReady,
  onStart,
  onEditIdentity,
  onOpenOptions,
  onRemoveMember,
  onJoinTeam,
  testID = 'room-lobby',
}: {
  /** Null in a public room. */
  code: string | null;
  members: readonly RoomMemberView[];
  options: RoomOptionsView;
  isHost: boolean;
  /** Just came in by a link: the arch says «أنت في الغرفة». */
  joinedNow?: boolean;
  iconName: (icon: RoomIconName) => string;
  /** A request is on its way: the main button waits. */
  busy?: boolean;
  /** Why the last request failed, in words. */
  error?: string;
  overlay?: ReactNode;
  onClose: () => void;
  onHelp: () => void;
  onShare: () => void;
  onToggleReady: () => void;
  onStart: () => void;
  onEditIdentity: () => void;
  onOpenOptions: () => void;
  onRemoveMember: (seat: number) => void;
  onJoinTeam: (team: RoomTeamName) => void;
  testID?: string;
}) {
  const { t } = useTranslation();
  const locale = useLocale();
  const { colors } = useTheme();
  const short = useIsShortWindow();
  const expanded = useWindowClass() === 'expanded' && !short;

  const nameOf = (member: RoomMemberView) => memberDisplayName(member.name, iconName(member.icon));
  const me = members.find((member) => member.isMe);
  const host = members.find((member) => member.isHost);
  const hostName = host === undefined ? '' : nameOf(host);
  const roomTitle = t('quizRooms.room.title', { name: hostName });
  const summary = optionsLine(options, t, locale);
  const block = lobbyBlock(members, options.teams);
  const readyCount = members.filter((member) => !member.isHost && member.ready && member.online).length;
  const allReady = members.length > 1 && members.every((member) => member.isHost || (member.ready && member.online));
  const counts = { n: formatNumber(members.length, locale), limit: formatNumber(options.memberLimit, locale) };
  const membersLine =
    members.length < 2
      ? t('quizRooms.room.membersAlone', counts)
      : t('quizRooms.room.members', {
          ...counts,
          ready: allReady ? t('quizRooms.room.allReady') : t('quizRooms.room.ready', { count: readyCount, number: formatNumber(readyCount, locale) }),
        });

  const labels: MemberGridLabels = {
    ready: t('quizRooms.member.ready'),
    notReady: t('quizRooms.member.notReady'),
    host: t('quizRooms.member.host'),
    offline: t('quizRooms.member.offline'),
    removeHint: t('quizRooms.member.removeHint'),
  };
  const onMemberPress = isHost ? onRemoveMember : undefined;

  const startLabel =
    block === null
      ? t('quizRooms.actions.start')
      : block.kind === 'players'
        ? t('quizRooms.room.waitPlayers')
        : block.kind === 'teams'
          ? t('quizRooms.room.waitTeams')
          : (waitingLine(block.members.map(nameOf), t, locale) ?? '');

  const memberCards = options.teams ? (
    TEAMS.map((team) => (
      <TeamCard
        iconName={iconName}
        joinLabel={t('quizRooms.team.join')}
        key={team}
        labels={labels}
        members={members.filter((member) => member.team === team)}
        mine={me?.team === team}
        mineLabel={t('quizRooms.team.mine')}
        onJoin={me?.ready ? undefined : () => onJoinTeam(team)}
        onMemberPress={onMemberPress}
        places={Math.ceil(options.memberLimit / 2)}
        team={team}
        testID={`${testID}-team-${team}`}
        title={t(`quizRooms.team.${team}`)}
      />
    ))
  ) : (
    <V2Card testID={`${testID}-members-card`}>
      <MemberGrid
        columns={expanded ? WIDE_COLUMNS : SOLO_COLUMNS}
        iconName={iconName}
        labels={labels}
        members={members}
        onMemberPress={onMemberPress}
        places={options.memberLimit}
        testID={`${testID}-members`}
      />
    </V2Card>
  );

  const rows = isHost ? (
    <>
      <V2ListGroup>
        <RoomSummaryRow onPress={onOpenOptions} summary={summary} testID={`${testID}-options`} title={t('quizRooms.room.optionsTitle')} />
      </V2ListGroup>
      {members.length > 1 ? (
        <UiText align="center" style={{ color: colors.inkMuted, fontSize: 13 }} testID={`${testID}-remove-tip`} variant="caption">
          {t('quizRooms.room.removeTip')}
        </UiText>
      ) : null}
    </>
  ) : (
    <V2ListGroup>
      <RoomSummaryRow
        onPress={onEditIdentity}
        summary={me === undefined ? '' : t('quizRooms.identity.shownAs', { name: nameOf(me) })}
        testID={`${testID}-identity`}
        title={t('quizRooms.identity.change')}
      />
    </V2ListGroup>
  );

  const action = (
    <>
      {error === undefined ? null : <RoomErrorText testID={`${testID}-error`} text={error} />}
      {isHost ? (
        <RoomActionButton disabled={block !== null || busy} label={startLabel} onPress={onStart} testID={`${testID}-start`} />
      ) : me?.ready ? (
        <RoomActionButton disabled={busy} label={t('quizRooms.actions.notReady')} onPress={onToggleReady} testID={`${testID}-ready`} tone="plain" />
      ) : (
        <RoomActionButton disabled={busy} label={t('quizRooms.actions.ready')} onPress={onToggleReady} testID={`${testID}-ready`} />
      )}
    </>
  );

  const closeLabel = isHost ? t('quizRooms.actions.closeRoom') : t('quizRooms.actions.leave');
  const share = <ShareLinkButton label={t('quizRooms.share.label')} onPress={onShare} testID={`${testID}-share`} />;
  const scene = isHost
    ? {
        eyebrow: t(code === null ? 'quizRooms.room.publicEyebrow' : 'quizRooms.room.codeEyebrow'),
        title: code === null ? roomTitle : <RoomCodeDigits code={code} testID={`${testID}-code`} />,
        note: t(code === null ? 'quizRooms.room.publicNote' : 'quizRooms.room.codeNote'),
        detail: undefined,
        action: share,
      }
    : {
        eyebrow: roomTitle,
        title: t(joinedNow && !me?.ready ? 'quizRooms.room.joined' : me?.ready ? 'quizRooms.room.waitingStart' : 'quizRooms.room.askReady'),
        note: summary,
        detail: t('quizRooms.room.hostStarts', { name: hostName }),
        action: undefined,
      };

  if (short) {
    return (
      <RoomPage
        header={
          <SceneHeader
            centered
            leading="close"
            leadingLabel={closeLabel}
            onLeading={onClose}
            subtitle={membersLine}
            testID={`${testID}-header`}
            title={isHost ? t('quizRooms.room.lobbyTitle') : roomTitle}
            trailing={<RoomHelpButton onPress={onHelp} testID={`${testID}-help`} />}
          />
        }
        overlay={overlay}
        testID={testID}
      >
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1, gap: 12 }}>
            <V2Card style={{ alignItems: 'center', gap: 6 }}>
              <UiText align="center" style={{ color: colors.goldInk, fontSize: 13 }} variant="caption" weight={500}>
                {scene.eyebrow}
              </UiText>
              {typeof scene.title === 'string' ? (
                <UiText align="center" style={{ fontSize: 26, lineHeight: 39 }} variant="displayMd">
                  {scene.title}
                </UiText>
              ) : (
                scene.title
              )}
              <UiText align="center" style={{ color: colors.inkMuted, fontSize: 13 }} variant="caption">
                {scene.note}
              </UiText>
              {scene.action ? <View>{scene.action}</View> : null}
            </V2Card>
            {rows}
          </View>
          <View style={{ flex: 1, gap: 12 }}>
            {memberCards}
            {action}
          </View>
        </View>
      </RoomPage>
    );
  }

  return (
    <RoomPage
      footer={action}
      overlay={overlay}
      scene={
        <RoomScene
          action={scene.action}
          closeLabel={closeLabel}
          detail={scene.detail}
          eyebrow={scene.eyebrow}
          note={scene.note}
          onClose={onClose}
          onHelp={onHelp}
          testID={`${testID}-scene`}
          title={scene.title}
          top={isHost ? 176 : 190}
        />
      }
      testID={testID}
    >
      {options.teams && !isHost ? null : <V2GroupTitle testID={`${testID}-count`} title={membersLine} tone="gold" />}
      {memberCards}
      {rows}
    </RoomPage>
  );
}
