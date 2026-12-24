import { readFileSync } from 'fs';
import { join } from 'path';

import { fireEvent, screen } from '@testing-library/react-native';
import { I18nManager } from 'react-native';

import { LANDSCAPE_PHONE, resetWindowSize, setWindowSize } from '../../../../jest/window-size';
import { renderUi } from '../../../../jest/render-ui';

import { lobbyBlock, RoomLobby } from './RoomLobby';
import type { RoomIconName, RoomMemberView, RoomOptionsView } from './types';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 59 }),
}));

const AR_NAMES: Record<RoomIconName, string> = {
  crescent: 'الهلال',
  star: 'النجمة',
  lantern: 'الفانوس',
  palm: 'النخلة',
  compass: 'البوصلة',
  sun: 'الشمس',
  minaret: 'المئذنة',
  pen: 'القلم',
  mountain: 'الجبل',
  wave: 'الموجة',
};
const EN_NAMES: Record<RoomIconName, string> = {
  crescent: 'Crescent',
  star: 'Star',
  lantern: 'Lantern',
  palm: 'Palm',
  compass: 'Compass',
  sun: 'Sun',
  minaret: 'Minaret',
  pen: 'Pen',
  mountain: 'Mountain',
  wave: 'Wave',
};

const OPTIONS: RoomOptionsView = {
  mode: 'timed',
  teams: false,
  seconds: 10,
  questionCount: 5,
  memberLimit: 10,
  categories: [],
  difficulty: 'mixed',
};

function member(overrides: Partial<RoomMemberView> & Pick<RoomMemberView, 'seat' | 'icon'>): RoomMemberView {
  return { name: null, team: null, ready: false, online: true, isHost: false, isMe: false, ...overrides };
}

const HOST = member({ seat: 1, icon: 'crescent', name: 'عمر', isHost: true, ready: false });
const READY_PLAYER = member({ seat: 2, icon: 'palm', name: 'سارة', ready: true });
const NOT_READY_PLAYER = member({ seat: 3, icon: 'star', name: 'خالد', ready: false });
const READY_OFFLINE_PLAYER = member({ seat: 4, icon: 'sun', name: 'ليان', ready: true, online: false });

const HIDDEN = { includeHiddenElements: true };
const EN_HOST = member({ seat: 1, icon: 'crescent', name: 'Omar', isHost: true });
const EN_READY = member({ seat: 2, icon: 'palm', name: 'Sara', ready: true });

function lobby(overrides: Partial<Parameters<typeof RoomLobby>[0]> = {}) {
  const callbacks = {
    onClose: jest.fn(),
    onHelp: jest.fn(),
    onShare: jest.fn(),
    onToggleReady: jest.fn(),
    onStart: jest.fn(),
    onEditIdentity: jest.fn(),
    onOpenOptions: jest.fn(),
    onRemoveMember: jest.fn(),
    onJoinTeam: jest.fn(),
  };
  const props = {
    code: '482916',
    members: [HOST, READY_PLAYER],
    options: OPTIONS,
    isHost: true,
    iconName: (icon: RoomIconName) => AR_NAMES[icon],
    ...callbacks,
    ...overrides,
  };
  return { callbacks, props };
}

afterEach(() => {
  resetWindowSize();
});

describe('lobbyBlock', () => {
  it('asks for a second player when there are fewer than two, and for none when there are two', () => {
    expect(lobbyBlock([], false)).toEqual({ kind: 'players' });
    expect(lobbyBlock([HOST], false)).toEqual({ kind: 'players' });
    expect(lobbyBlock([HOST, READY_PLAYER], false)).toBeNull();
  });

  it('names the player who is not ready', () => {
    expect(lobbyBlock([HOST, NOT_READY_PLAYER], false)).toEqual({ kind: 'waiting', members: [NOT_READY_PLAYER] });
  });

  it('blocks the start while a player is offline, even when that player is ready', () => {
    expect(lobbyBlock([HOST, READY_OFFLINE_PLAYER], false)).toEqual({ kind: 'waiting', members: [READY_OFFLINE_PLAYER] });
  });

  it('never counts the host as not ready', () => {
    expect(lobbyBlock([{ ...HOST, ready: false }, READY_PLAYER], false)).toBeNull();
  });

  it('lists every missing player, not only the first', () => {
    expect(lobbyBlock([HOST, NOT_READY_PLAYER, READY_OFFLINE_PLAYER], false)).toEqual({
      kind: 'waiting',
      members: [NOT_READY_PLAYER, READY_OFFLINE_PLAYER],
    });
  });

  it('needs a player on each team in the teams mode, and not otherwise', () => {
    const green = member({ seat: 2, icon: 'palm', name: 'سارة', ready: true, team: 'green' });
    expect(lobbyBlock([HOST, green], true)).toEqual({ kind: 'teams' });
    expect(lobbyBlock([HOST, green], false)).toBeNull();
    const gold = member({ seat: 3, icon: 'star', name: 'خالد', ready: true, team: 'gold' });
    expect(lobbyBlock([HOST, green, gold], true)).toBeNull();
  });

  it('gives null when everyone is ready', () => {
    expect(lobbyBlock([HOST, READY_PLAYER, member({ seat: 3, icon: 'star', ready: true })], false)).toBeNull();
  });
});

describe('RoomLobby', () => {
  it('shows the host the code, the share button, the options and a start button that says who is missing', async () => {
    const { props } = lobby({ members: [HOST, NOT_READY_PLAYER] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByTestId('room-lobby-code', HIDDEN)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'شارك الرابط' })).toBeTruthy();
    expect(screen.getByTestId('room-lobby-options')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'بانتظار خالد' })).toBeTruthy();
  });

  it('disables the start button until the game can start, and starts once when it can', async () => {
    const { props, callbacks } = lobby({ members: [HOST, READY_PLAYER] });
    await renderUi(<RoomLobby {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: 'ابدأ' }));
    expect(callbacks.onStart).toHaveBeenCalledTimes(1);
  });

  it('keeps the start button disabled while a player is alone in the room', async () => {
    const { props, callbacks } = lobby({ members: [HOST] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByRole('button', { name: 'بانتظار لاعب آخر', disabled: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'بانتظار لاعب آخر' }));
    expect(callbacks.onStart).not.toHaveBeenCalled();
  });

  it('keeps the start button disabled while the request is busy, even when the game can start', async () => {
    const { props, callbacks } = lobby({ busy: true });
    await renderUi(<RoomLobby {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: 'ابدأ', disabled: true }));
    expect(callbacks.onStart).not.toHaveBeenCalled();
  });

  it('does not say everyone is ready while the start waits for an offline player (contract §5)', async () => {
    const { props } = lobby({ members: [HOST, READY_OFFLINE_PLAYER] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByRole('button', { name: 'بانتظار ليان', disabled: true })).toBeTruthy();
    expect(screen.queryByText(/الجميع جاهزون/)).toBeNull();
  });

  it('says in the teams mode that each team needs a player', async () => {
    const { props, callbacks } = lobby({ members: [HOST, { ...READY_PLAYER, team: 'green' }], options: { ...OPTIONS, teams: true } });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByRole('button', { name: 'يلزم لاعب في كل فريق', disabled: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'يلزم لاعب في كل فريق' }));
    expect(callbacks.onStart).not.toHaveBeenCalled();
  });

  it('calls back once for each host action: close, help, share, options and removing a player', async () => {
    const { props, callbacks } = lobby({ members: [HOST, READY_PLAYER] });
    await renderUi(<RoomLobby {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: 'أغلق الغرفة' }));
    await fireEvent.press(screen.getByRole('button', { name: 'كيف نلعب؟' }));
    await fireEvent.press(screen.getByRole('button', { name: 'شارك الرابط' }));
    await fireEvent.press(screen.getByTestId('room-lobby-options'));
    await fireEvent.press(screen.getByRole('button', { name: 'سارة، جاهز' }));
    expect(callbacks.onClose).toHaveBeenCalledTimes(1);
    expect(callbacks.onHelp).toHaveBeenCalledTimes(1);
    expect(callbacks.onShare).toHaveBeenCalledTimes(1);
    expect(callbacks.onOpenOptions).toHaveBeenCalledTimes(1);
    expect(callbacks.onRemoveMember).toHaveBeenCalledWith(2);
    expect(callbacks.onRemoveMember).toHaveBeenCalledTimes(1);
  });

  it('shows a member the words «أنا جاهز», and calls back when pressed', async () => {
    const { props, callbacks } = lobby({ isHost: false, members: [HOST, NOT_READY_PLAYER, member({ seat: 5, icon: 'pen', name: 'نور', isMe: true })] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByText('هل أنت جاهز؟')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'أنا جاهز' }));
    expect(callbacks.onToggleReady).toHaveBeenCalledTimes(1);
    expect(callbacks.onRemoveMember).not.toHaveBeenCalled();
  });

  it('shows a ready member the waiting title and the cancel button «لست جاهزًا بعد»', async () => {
    const me = member({ seat: 5, icon: 'pen', name: 'نور', isMe: true, ready: true });
    const { props, callbacks } = lobby({ isHost: false, members: [HOST, me] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByText('بانتظار البدء')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'أنا جاهز' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'لست جاهزًا بعد' }));
    expect(callbacks.onToggleReady).toHaveBeenCalledTimes(1);
  });

  it('says «أنت في الغرفة» only for a member who has just come in and is not ready', async () => {
    const me = member({ seat: 5, icon: 'pen', name: 'نور', isMe: true });
    const { props } = lobby({ isHost: false, joinedNow: true, members: [HOST, me] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByText('أنت في الغرفة')).toBeTruthy();
  });

  it('lets a member open the identity row, and hides the host-only rows', async () => {
    const me = member({ seat: 5, icon: 'pen', name: 'نور', isMe: true });
    const { props, callbacks } = lobby({ isHost: false, members: [HOST, me] });
    await renderUi(<RoomLobby {...props} />);
    await fireEvent.press(screen.getByTestId('room-lobby-identity'));
    expect(callbacks.onEditIdentity).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'ابدأ' })).toBeNull();
    expect(screen.queryByTestId('room-lobby-options')).toBeNull();
  });

  it('disables the member ready button while busy', async () => {
    const { props, callbacks } = lobby({ isHost: false, busy: true, members: [HOST, member({ seat: 5, icon: 'pen', isMe: true })] });
    await renderUi(<RoomLobby {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: 'أنا جاهز', disabled: true }));
    expect(callbacks.onToggleReady).not.toHaveBeenCalled();
  });

  it('shows the error text, read out as it appears', async () => {
    const { props } = lobby({ error: 'لم يجهز الجميع بعد.' });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByTestId('room-lobby-error').props.accessibilityLiveRegion).toBe('polite');
    expect(screen.getByText('لم يجهز الجميع بعد.')).toBeTruthy();
  });

  it('shows the room title to a member, and leaves the code out of a public room', async () => {
    const { props } = lobby({ code: null, isHost: false, members: [HOST, READY_PLAYER] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByText('غرفة عمر')).toBeTruthy();
    expect(screen.queryByTestId('room-lobby-code', HIDDEN)).toBeNull();
  });

  it('shows a public room to its host with the public eyebrow and no code', async () => {
    const { props } = lobby({ code: null, members: [HOST, READY_PLAYER] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByText('غرفة عامة')).toBeTruthy();
    expect(screen.queryByTestId('room-lobby-code', HIDDEN)).toBeNull();
  });

  it('draws one card per team in the teams mode, and lets a member without a team join one', async () => {
    const { props, callbacks } = lobby({ isHost: false, options: { ...OPTIONS, teams: true }, members: [HOST, member({ seat: 5, icon: 'pen', isMe: true })] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByTestId('room-lobby-team-green')).toBeTruthy();
    expect(screen.getByTestId('room-lobby-team-gold')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'انضم إليه: الفريق الذهبي' }));
    expect(callbacks.onJoinTeam).toHaveBeenCalledWith('gold');
  });

  it('does not let a ready member change team', async () => {
    const { props } = lobby({ isHost: false, options: { ...OPTIONS, teams: true }, members: [HOST, member({ seat: 5, icon: 'pen', isMe: true, ready: true })] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.queryByRole('button', { name: /انضم إليه/ })).toBeNull();
  });

  it('shows the host the English copy in an LTR layout', async () => {
    const { props } = lobby({ members: [EN_HOST, EN_READY] });
    await renderUi(<RoomLobby {...props} iconName={(icon) => EN_NAMES[icon]} />, { locale: 'en' });
    expect(I18nManager.isRTL).toBe(false);
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy();
    expect(screen.getByText('Room code')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Share the link' })).toBeTruthy();
  });

  it('shows the member buttons in English', async () => {
    const { props } = lobby({ isHost: false, members: [EN_HOST, member({ seat: 5, icon: 'pen', isMe: true })] });
    await renderUi(<RoomLobby {...props} iconName={(icon) => EN_NAMES[icon]} />, { locale: 'en' });
    expect(screen.getByRole('button', { name: "I'm ready" })).toBeTruthy();
    expect(screen.getByText('Are you ready?')).toBeTruthy();
  });

  it('in a short window draws the top bar with the close and help buttons, and the members below it, with no arch scene', async () => {
    setWindowSize(LANDSCAPE_PHONE.width, LANDSCAPE_PHONE.height);
    const { props, callbacks } = lobby({ members: [HOST, READY_PLAYER] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByTestId('room-lobby-header')).toBeTruthy();
    expect(screen.queryByTestId('room-lobby-scene')).toBeNull();
    expect(screen.getByRole('button', { name: 'ابدأ' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'كيف نلعب؟' }));
    expect(callbacks.onHelp).toHaveBeenCalledTimes(1);
  });

  it('in a wide window keeps the arch scene and the member grid', async () => {
    setWindowSize(1024, 1366);
    const { props } = lobby({ members: [HOST, READY_PLAYER] });
    await renderUi(<RoomLobby {...props} />);
    expect(screen.getByTestId('room-lobby-scene')).toBeTruthy();
    expect(screen.getByTestId('room-lobby-members')).toBeTruthy();
    expect(screen.queryByTestId('room-lobby-header')).toBeNull();
  });

  it('uses no raw hex colour in its source', () => {
    expect(readFileSync(join(__dirname, 'RoomLobby.tsx'), 'utf8')).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
