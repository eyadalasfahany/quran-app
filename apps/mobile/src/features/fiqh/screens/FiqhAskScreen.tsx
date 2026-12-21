// Production fiqh tab (ADR 0107), frames in screens/frames/fiqh.
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type ScrollViewInstance,
  View,
} from 'react-native';

import { ContentColumn, useKeyboardVisible, useTabContentBottom } from '@/core/layout';
import { useTheme } from '@/core/theme';
import { ConfirmDialog, IconButton, Screen, ScreenHeader } from '@/shared/ui';

import type { FiqhQuote } from '../api/fiqh-api';
import { FiqhCitationSheet } from '../components/FiqhCitationSheet';
import { FiqhChatFullNotice } from '../components/FiqhChatFullNotice';
import { FiqhComposer } from '../components/FiqhComposer';
import { FiqhModeChip } from '../components/FiqhModeChip';
import { FiqhModeMenu, type FiqhMenuAnchor } from '../components/FiqhModeMenu';
import { measureAnchor } from '../utils/measureAnchor';
import { FiqhScrollDownButton } from '../components/FiqhScrollDownButton';
import { FiqhEmptyChat } from '../components/FiqhEmptyChat';
import { FiqhSourceSheet } from '../components/FiqhSourceSheet';
import { FiqhSourcesChip } from '../components/FiqhSourcesChip';
import { FiqhTurn } from '../components/FiqhTurn';
import { useFiqhChat } from '../hooks/useFiqhChat';
import { useFiqhSourceList } from '../hooks/useFiqhSourceList';

const BLOCK_GAP = 18;

const NEW_CHAT_ICON = { ios: 'square.and.pencil', android: 'edit_square' } as const;

// how close (pt) to the end still counts as «at the end» for following new content
const FOLLOW_SLACK = 80;

/**
 * The fiqh tab as one chat screen (ADR 0107). States: empty chat (no turns), or ScrollView of past turns + live turn.
 * No back button (tab, not routed). Header: «اسأل في الفقه» + trailing «محادثة جديدة» button (shown when turns exist).
 *
 * The answer (docs/plans/fiqh-two-part-answer.md, «The answer as a chat»): the question, «searched N sections», then the
 * automatic summary above the passages once the judge has passed it (or its pending line, or the dropped note), then the
 * branches. Branches reveal one after another; a branch already shown does not animate again. Reduce Motion shows all.
 * Past turns render fully; the live turn animates reveal only on its first display.
 */
export function FiqhAskScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const bottom = useTabContentBottom();
  const keyboardVisible = useKeyboardVisible();
  const fiqhChat = useFiqhChat();

  // Citation sheet state
  const [openQuote, setOpenQuote] = useState<FiqhQuote | null>(null);
  const [openNearest, setOpenNearest] = useState(false); // the open passage is a nearest place, not an answer

  // New chat confirmation dialog
  const [confirmNewChat, setConfirmNewChat] = useState(false);

  // Answer mode menu and source sheet (ADR 0114); the source list is fetched the first time the sheet opens.
  // The mode chip's place in the window when the menu was opened; null while the menu is closed.
  const [menuAnchor, setMenuAnchor] = useState<FiqhMenuAnchor | null>(null);
  const modeChipRef = useRef<ComponentRef<typeof View>>(null);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const sourceList = useFiqhSourceList();

  // Scroll ref for scrollToEnd when turns list changes
  const scrollRef = useRef<ScrollViewInstance>(null);
  const followRef = useRef(true); // true while the reader is at (or near) the bottom
  const [below, setBelow] = useState(false); // more of the chat below the screen: the scroll-down button shows
  const prevTurnCountRef = useRef(0);

  const {
    turns,
    liveTurnId,
    text,
    setText,
    canSend,
    busy,
    limited,
    chatFull,
    send,
    askFollowUp,
    searchAll,
    showDetailed,
    retry,
    newChat,
    mode,
    sources,
    setMode,
    setSources,
  } = fiqhChat;
  // «ابحث في كل المذاهب» is offered on the newest turn only, and only when a new question can be sent.
  const canSearchAll = !busy && !limited && !chatFull;

  useEffect(() => {
    if (turns.length > prevTurnCountRef.current) {
      followRef.current = true; // a new question always brings the chat to its end
      scrollRef.current?.scrollToEnd({ animated: true });
    }
    prevTurnCountRef.current = turns.length;
  }, [turns.length]);

  // Placeholder changes based on state
  const placeholder =
    turns.length === 0
      ? t('fiqh.composer.placeholder')
      : t('fiqh.composer.placeholderFollowUp');
  const composerPlaceholder = limited
    ? t('fiqh.composer.placeholderLimited')
    : chatFull
      ? t('fiqh.composer.placeholderChatFull')
      : placeholder;

  // Show new chat button only when at least one turn exists
  const showNewChatButton = turns.length > 0;

  return (
    <>
      <Screen testID="fiqh-screen">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          <ContentColumn>
            {/* Header with optional trailing button */}
            <ScreenHeader
              title={t('fiqh.title')}
              trailing={
                showNewChatButton ? (
                  <IconButton
                    icon={NEW_CHAT_ICON}
                    label={t('fiqh.newChat.button')}
                    onPress={() => setConfirmNewChat(true)}
                    variant="raised"
                  />
                ) : undefined
              }
            />

            {/* The answer mode and the sources, under the title (frame FiqhModePicker, ADR 0114) */}
            <View style={{ alignItems: 'flex-start', flexDirection: 'row', gap: theme.space[2] }} testID="fiqh-header-chips">
              <View collapsable={false} ref={modeChipRef} testID="fiqh-mode-chip-anchor">
                <FiqhModeChip
                  mode={mode}
                  onPress={() => measureAnchor(modeChipRef.current, setMenuAnchor)}
                />
              </View>
              <FiqhSourcesChip
                onPress={() => {
                  void sourceList.ensureLoaded();
                  setSourcesOpen(true);
                }}
                sources={sources}
              />
            </View>

            {/* Main content: empty state or turns list (flex 1 to fill space) */}
            <View style={{ flex: 1 }}>
              {turns.length === 0 ? (
                <FiqhEmptyChat />
              ) : (
                <ScrollView
                  contentContainerStyle={{
                    gap: BLOCK_GAP,
                    paddingBottom: theme.space[2],
                  }}
                  keyboardShouldPersistTaps="handled"
                  onContentSizeChange={() => {
                    // follow the newest content (each step, then the answer) unless the reader scrolled up to read
                    if (followRef.current) {
                      scrollRef.current?.scrollToEnd({ animated: true });
                    }
                  }}
                  // Only the reader's own drag stops the following (the chat's own animated scroll must not):
                  // it stops when a drag starts, and starts again when the drag or its fling ends near the end.
                  onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
                    const more = contentSize.height - (contentOffset.y + layoutMeasurement.height) > FOLLOW_SLACK;
                    if (more !== below) {
                      setBelow(more);
                    }
                  }}
                  onMomentumScrollEnd={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
                    followRef.current =
                      contentSize.height - (contentOffset.y + layoutMeasurement.height) < FOLLOW_SLACK;
                  }}
                  onScrollBeginDrag={() => {
                    followRef.current = false;
                  }}
                  onScrollEndDrag={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
                    followRef.current =
                      contentSize.height - (contentOffset.y + layoutMeasurement.height) < FOLLOW_SLACK;
                  }}
                  ref={scrollRef}
                  scrollEventThrottle={16}
                  showsVerticalScrollIndicator={false}
                  style={{ flex: 1 }}
                >
                  {turns.map((turn, index) => {
                    const newest = index === turns.length - 1;
                    return (
                      <FiqhTurn
                        key={turn.id}
                        onAskFollowUp={
                          newest
                            ? (question) => {
                                void askFollowUp(question);
                              }
                            : undefined
                        }
                        onCitationOpen={(quote, nearest) => {
                          setOpenNearest(nearest === true);
                          setOpenQuote(quote);
                        }}
                        onRetry={() => {
                          void retry();
                        }}
                        onSearchAll={
                          newest
                            ? () => {
                                void searchAll(turn.question);
                              }
                            : undefined
                        }
                        onShowDetailed={() => {
                          void showDetailed(turn.question);
                        }}
                        reveal={turn.id === liveTurnId}
                        searchAllDisabled={!canSearchAll}
                        turn={turn}
                      />
                    );
                  })}
                  {chatFull ? <FiqhChatFullNotice onNewChat={() => setConfirmNewChat(true)} /> : null}
                </ScrollView>
              )}
              {turns.length > 0 && below ? (
                <View pointerEvents="box-none" style={{ bottom: theme.space[2], left: 0, position: 'absolute', right: 0 }}>
                  <FiqhScrollDownButton
                    onPress={() => {
                      followRef.current = true;
                      setBelow(false);
                      scrollRef.current?.scrollToEnd({ animated: true });
                    }}
                  />
                </View>
              ) : null}
            </View>

            {/* Composer in normal flow at the bottom */}
            <View
              style={{
                // the field and button run edge to edge with the tab bar below (16 pt in), not the 24 pt text column
                // (developer, 6 Dec 2026)
                marginHorizontal: theme.space[4] - theme.space[6],
                paddingBottom: keyboardVisible ? theme.space[2] : bottom + theme.space[3],
                paddingTop: theme.space[2],
              }}
            >
              <FiqhComposer
                canSend={canSend}
                disabled={limited || chatFull || busy}
                limited={limited}
                onChangeText={setText}
                onSend={() => {
                  // Fire and forget: the send's promise lasts until the whole run ends, and the composer's
                  // onSend is `() => void`, so the press itself never waits on the run.
                  void send();
                }}
                placeholder={composerPlaceholder}
                value={text}
              />
            </View>
          </ContentColumn>
        </KeyboardAvoidingView>
      </Screen>

      {/* Citation sheet modal */}
      <FiqhCitationSheet nearest={openNearest} onClose={() => setOpenQuote(null)} quote={openQuote} />

      {/* Answer mode menu, and the source sheet (saved when it closes) */}
      {menuAnchor !== null ? (
        <FiqhModeMenu
          anchor={menuAnchor}
          mode={mode}
          onDismiss={() => setMenuAnchor(null)}
          onSelect={(next) => {
            setMenuAnchor(null);
            void setMode(next);
          }}
        />
      ) : null}
      {sourcesOpen ? (
        <FiqhSourceSheet
          list={sourceList.list}
          onDone={(next) => {
            setSourcesOpen(false);
            void setSources(next);
          }}
          sources={sources}
        />
      ) : null}

      {/* New chat confirmation dialog */}
      <ConfirmDialog
        cancelLabel={t('fiqh.newChat.cancel')}
        confirmLabel={t('fiqh.newChat.confirm')}
        destructive
        message={t('fiqh.newChat.body')}
        onCancel={() => setConfirmNewChat(false)}
        onConfirm={() => {
          setConfirmNewChat(false);
          void newChat();
        }}
        title={t('fiqh.newChat.title')}
        visible={confirmNewChat}
      />
    </>
  );
}
