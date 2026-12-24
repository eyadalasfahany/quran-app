<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Services;

use App\Domains\QuizRooms\Data\GameAnswer;
use App\Domains\QuizRooms\Data\GameOption;
use App\Domains\QuizRooms\Data\GamePlayer;
use App\Domains\QuizRooms\Data\GameQuestion;
use App\Domains\QuizRooms\Data\GameReveal;
use App\Domains\QuizRooms\Data\JoinInput;
use App\Domains\QuizRooms\Data\MemberChanges;
use App\Domains\QuizRooms\Data\PoolQuestion;
use App\Domains\QuizRooms\Data\RankRow;
use App\Domains\QuizRooms\Data\RevealRow;
use App\Domains\QuizRooms\Data\RoomChange;
use App\Domains\QuizRooms\Data\RoomGame;
use App\Domains\QuizRooms\Data\RoomMember;
use App\Domains\QuizRooms\Data\RoomNotice;
use App\Domains\QuizRooms\Data\RoomOptions;
use App\Domains\QuizRooms\Data\RoomResults;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Data\RoomTimings;
use App\Domains\QuizRooms\Data\TeamScore;
use App\Domains\QuizRooms\Data\TeamScores;
use App\Domains\QuizRooms\Enums\CloseReason;
use App\Domains\QuizRooms\Enums\RoomEvent;
use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomMode;
use App\Domains\QuizRooms\Enums\RoomStatus;
use App\Domains\QuizRooms\Enums\RoomTeam;
use App\Domains\QuizRooms\Enums\RoomVisibility;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Support\FreeIcon;
use App\Domains\QuizRooms\Support\PlayerName;
use Closure;

/**
 * The quiz room rules (contract §2 to §5, plan §2). Pure: no I/O and no clock. The caller passes the room, the time and
 * the input, and gets a RoomChange back. The room passed in is changed in place, so the caller must pass a copy it read
 * for this attempt. A failed rule throws QuizRoomException and nothing is written.
 *
 * `visible` on a RoomChange means the room view changed: the seq rises and the room event is due. Presence and last-seen
 * times change without a seq rise unless someone's online state flipped.
 */
final class RoomEngine
{
    public function __construct(
        private readonly RoomTimings $timings,
        private readonly RoomQuestionSelector $selector,
    ) {}

    /**
     * A new room with its creator in seat 1 (contract §3, POST quiz/rooms). The caller supplies the id, the invite key
     * and the code (null in a public room).
     */
    public function create(string $id, string $inviteKey, ?string $code, RoomVisibility $visibility, RoomOptions $options, JoinInput $creator, int $now): RoomChange
    {
        $room = new RoomState(
            id: $id,
            seq: 0,
            visibility: $visibility,
            code: $visibility === RoomVisibility::Public ? null : $code,
            inviteKey: $inviteKey,
            channelNumber: 1,
            status: RoomStatus::Lobby,
            options: $options,
            hostSeat: 1,
            creatorSeat: 1,
            nextSeat: 1,
            gamesPlayed: 0,
            createdAtMs: $now,
            hostActionAtMs: $now,
            aloneSinceMs: null,
            presenceCheckedAtMs: $now,
            members: [],
            removedPhoneHashes: [],
            playedKeys: [],
            game: null,
            results: null,
        );

        $this->addMember($room, $creator, $now);

        return $this->settle($room, true);
    }

    /**
     * Join by code, link or public id (contract §3). A phone already in the room gets its seat back with a new token.
     */
    public function join(RoomState $room, JoinInput $input, int $now): RoomChange
    {
        $existing = $room->memberByPhoneHash($input->phoneHash);

        if ($existing !== null) {
            $existing->tokenHash = $input->tokenHash;
            $visible = $this->markSeen($existing, $now);
            $this->updateAlone($room, $now);

            return $this->settle($room, $visible, seat: $existing->seat);
        }

        if ($room->isMemberRemoved($input->phoneHash)) {
            throw QuizRoomException::removed();
        }

        if ($room->status === RoomStatus::Question || $room->status === RoomStatus::Reveal) {
            throw QuizRoomException::playing();
        }

        if (count($room->members) >= $room->options->memberLimit) {
            throw QuizRoomException::full();
        }

        $member = $this->addMember($room, $input, $now);

        return $this->settle($room, true, seat: $member->seat);
    }

    /**
     * The creator changes the options in the lobby or after a game (contract §3). A real change clears every ready; in
     * finished it moves the room back to the lobby first.
     */
    public function updateOptions(RoomState $room, int $actorSeat, RoomOptions $options, int $now): RoomChange
    {
        $this->requireHost($room, $actorSeat);
        $this->requireLobbyOrFinished($room);

        if ($options->equals($room->options)) {
            return $this->settle($room, false);
        }

        if ($options->memberLimit < count($room->members)) {
            throw QuizRoomException::memberLimitBelowMembers();
        }

        if ($room->status === RoomStatus::Finished) {
            $this->clearGame($room);
        }

        $turnedOn = $options->teams && ! $room->options->teams;
        $room->options = $options;

        if (! $options->teams) {
            foreach ($room->members as $member) {
                $member->team = null;
            }
        } elseif ($turnedOn) {
            $this->assignTeamsBySeat($room);
        }

        foreach ($room->members as $member) {
            $member->ready = false;
        }

        $room->hostActionAtMs = $now;

        return $this->settle($room, true);
    }

    /**
     * A member changes their own icon, name, team or ready (contract §3, PATCH me).
     */
    public function updateMember(RoomState $room, int $seat, MemberChanges $changes, int $now): RoomChange
    {
        $member = $this->memberOrFail($room, $seat);
        $this->requireLobbyOrFinished($room);

        if ($changes->hasReady && ($room->status !== RoomStatus::Lobby || $seat === $room->hostSeat)) {
            throw QuizRoomException::wrongState();
        }

        $visible = false;

        if ($changes->hasTeam && $changes->team !== null && $member->team !== $changes->team) {
            if (! $room->options->teams || $member->ready) {
                throw QuizRoomException::wrongState();
            }

            if ($this->teamCount($room, $changes->team) >= $room->options->teamCapacity()) {
                throw QuizRoomException::full();
            }

            $member->team = $changes->team;
            $visible = true;
        }

        if ($changes->hasIcon && $changes->icon !== null && $changes->icon !== $member->icon) {
            $icon = $this->isIconTaken($room, $changes->icon, $seat) ? $this->firstFreeIcon($room, $seat) : $changes->icon;

            if ($icon !== $member->icon) {
                $member->icon = $icon;
                $member->ready = false;
                $visible = true;
            }
        }

        if ($changes->hasName) {
            $name = $room->visibility === RoomVisibility::Public ? null : $this->normalizeName($changes->name);

            if ($name !== $member->name) {
                $member->name = $name;
                $member->ready = false;
                $visible = true;
            }
        }

        if ($changes->hasReady && $changes->ready !== $member->ready) {
            $member->ready = $changes->ready;
            $visible = true;
        }

        return $this->settle($room, $visible);
    }

    /**
     * The creator starts a game (contract §5, step 1). `pool` is every question the categories allow, read by the caller.
     *
     * @param  list<PoolQuestion>  $pool
     */
    public function start(RoomState $room, int $actorSeat, int $now, array $pool): RoomChange
    {
        $this->requireHost($room, $actorSeat);

        if ($room->status !== RoomStatus::Lobby) {
            throw QuizRoomException::wrongState();
        }

        $this->assertReadyToStart($room);

        $questions = array_map(
            static fn (PoolQuestion $question): GameQuestion => $question->toGameQuestion(),
            $this->selector->select($pool, $room->options, $room->playedKeys),
        );

        $room->gamesPlayed++;
        $limitMs = $room->options->seconds * 1000;
        $startsAt = $now + $this->timings->startLeadMs;

        $players = [];

        foreach ($room->membersBySeat() as $member) {
            $players[] = new GamePlayer($member->seat, $member->icon, $member->name, $member->team, 0, 0);
            $member->ready = false;
        }

        $room->game = new RoomGame(
            number: $room->gamesPlayed,
            questionIndex: 0,
            limitMs: $limitMs,
            startsAtMs: $startsAt,
            closesAtMs: $startsAt + $limitMs,
            nextAtMs: null,
            questions: $questions,
            players: $players,
            answers: [],
            reveal: null,
        );

        foreach ($questions as $question) {
            $room->playedKeys[] = $question->key;
        }

        $room->status = RoomStatus::Question;
        $room->results = null;
        $room->hostActionAtMs = $now;

        return $this->settle($room, true);
    }

    /**
     * An answer to the current question (contract §3). The first answer of a seat stands; a second one returns it.
     */
    public function answer(RoomState $room, int $seat, int $gameNumber, int $questionIndex, int $position, int $now): RoomChange
    {
        $game = $room->game;

        if ($game === null || $room->status !== RoomStatus::Question) {
            throw QuizRoomException::answerClosed();
        }

        if ($game->number !== $gameNumber || $game->questionIndex !== $questionIndex) {
            throw QuizRoomException::answerClosed();
        }

        if ($game->playerBySeat($seat) === null) {
            throw QuizRoomException::wrongState();
        }

        $existing = $game->answerBySeat($seat);

        if ($existing !== null) {
            return $this->settle($room, false, seat: $seat, position: $existing->position, correct: $this->answerCorrect($room, $seat));
        }

        // An answer counts from a little before the start, so small clock differences do not refuse a tap (answer_ms is 0 then).
        if ($now < $game->startsAtMs - $this->timings->answerEarlyMs || $now > $game->closesAtMs + $this->timings->graceMs) {
            throw QuizRoomException::answerClosed();
        }

        $option = $this->optionAt($game, $position);
        $answerMs = min(max($now - $game->startsAtMs, 0), $game->limitMs);
        $game->answers[] = new GameAnswer($seat, $position, $answerMs, $option->isRight);

        $fastestWon = $room->options->mode === RoomMode::Fastest && $option->isRight;

        if ($fastestWon || $this->everyOnlinePlayerAnswered($room)) {
            $this->closeQuestion($room, $now);

            return $this->settle($room, true, seat: $seat, position: $position, correct: $this->answerCorrect($room, $seat));
        }

        $notices = [new RoomNotice(RoomEvent::Answered, $room->channel(), $game->number, $game->questionIndex, $this->answeredSeats($game))];

        return $this->settle($room, true, $notices, seat: $seat, position: $position, correct: $this->answerCorrect($room, $seat));
    }

    /**
     * What a member may see of their own answer: in fastest at once; in timed only after the reveal (contract §1, §3).
     */
    public function answerCorrect(RoomState $room, int $seat): ?bool
    {
        $answer = $room->game?->answerBySeat($seat);

        if ($answer === null) {
            return null;
        }

        if ($room->options->mode === RoomMode::Timed && $room->status === RoomStatus::Question) {
            return null;
        }

        return $answer->correct;
    }

    /**
     * The host starts again from the finished room, with the same code (contract §3).
     */
    public function rematch(RoomState $room, int $actorSeat, int $now): RoomChange
    {
        $this->requireHost($room, $actorSeat);

        if ($room->status !== RoomStatus::Finished) {
            throw QuizRoomException::wrongState();
        }

        $this->clearGame($room);
        $room->hostActionAtMs = $now;

        return $this->settle($room, true);
    }

    /**
     * A member leaves, in any status. The last member leaving closes the room (contract §3, §4).
     */
    public function leave(RoomState $room, int $seat, int $now): RoomChange
    {
        $member = $this->memberOrFail($room, $seat);
        $oldChannel = $room->channel();

        $this->removeMember($room, $member);

        if ($room->members === []) {
            return $this->closeRoom($room, CloseReason::Empty);
        }

        if ($seat === $room->hostSeat) {
            $next = $this->lowestOnlineOrAny($room);
            $room->hostSeat = $next->seat;
            $room->hostActionAtMs = $now;

            // A stand-in host leaving does not take the role from the creator, who gets it back on returning.
            if ($seat === $room->creatorSeat) {
                $room->creatorSeat = $next->seat;
            }
        }

        $this->renewPresence($room, $now);
        $this->updateAlone($room, $now);
        $this->closeIfEveryoneAnswered($room, $now);

        return $this->settle($room, true, [new RoomNotice(RoomEvent::Moved, $oldChannel)]);
    }

    /**
     * The host removes a member in the lobby or after a game. The phone is blocked from this room (contract §3).
     */
    public function remove(RoomState $room, int $actorSeat, int $targetSeat, int $now): RoomChange
    {
        $this->requireHost($room, $actorSeat);

        if ($targetSeat === $actorSeat) {
            throw QuizRoomException::wrongState();
        }

        $this->requireLobbyOrFinished($room);
        $member = $this->memberOrFail($room, $targetSeat);
        $oldChannel = $room->channel();

        $room->removedPhoneHashes[] = $member->phoneHash;
        $this->removeMember($room, $member);
        $room->hostActionAtMs = $now;
        $this->renewPresence($room, $now);
        $this->updateAlone($room, $now);

        return $this->settle($room, true, [new RoomNotice(RoomEvent::Moved, $oldChannel)]);
    }

    /**
     * The host closes the room (contract §3, DELETE quiz/rooms/{id}).
     */
    public function close(RoomState $room, int $actorSeat): RoomChange
    {
        $this->requireHost($room, $actorSeat);

        return $this->closeRoom($room, CloseReason::Host);
    }

    /**
     * An authenticated request by a member: they are online now. `isRead` is a GET; anything else by the host counts as
     * the host doing something (the public room idle rule).
     */
    public function touch(RoomState $room, int $seat, bool $isRead, int $now): RoomChange
    {
        return $this->settle($room, $this->refreshMember($room, $seat, $isRead, $now));
    }

    /**
     * One authenticated member request: marks the seat online and runs `$operation` as one change, so the seq rises once.
     * The operation's own visible change, or the seat's online flip, raises it.
     *
     * @param  Closure(RoomState): RoomChange  $operation
     */
    public function act(RoomState $room, int $seat, bool $isRead, int $now, Closure $operation): RoomChange
    {
        $refreshed = $this->refreshMember($room, $seat, $isRead, $now);
        $change = $operation($room);

        if ($refreshed && ! $change->visible && $change->closed === null) {
            $room->seq++;
        }

        // The seat came back online: the whole room must go out, and it already lists who answered.
        if ($refreshed) {
            $change->notices = array_values(array_filter($change->notices, static fn (RoomNotice $notice): bool => $notice->event !== RoomEvent::Answered));
        }

        $change->visible = $change->visible || $refreshed;

        return $change;
    }

    /**
     * A change that touches nothing visible (a read, or a socket sign-in).
     */
    public function noChange(RoomState $room): RoomChange
    {
        return $this->settle($room, false);
    }

    /**
     * A phone says that its app went to the background (developer, 24 Dec 2026): in the lobby and after a game the member is
     * shown offline at once, so nobody starts without them. During a game nothing changes: a glance at a message must not cost
     * a question, and the presence poll still finds a phone that is gone.
     */
    public function away(RoomState $room, int $seat, int $now): RoomChange
    {
        $member = $this->memberOrFail($room, $seat);

        if ($room->status !== RoomStatus::Lobby && $room->status !== RoomStatus::Finished) {
            return $this->settle($room, false);
        }

        $member->away = true;
        $visible = $member->online;

        if ($visible) {
            $member->online = false;
            $member->offlineSinceMs = $now;
            $this->updateAlone($room, $now);
        }

        return $this->settle($room, $visible);
    }

    private function refreshMember(RoomState $room, int $seat, bool $isRead, int $now): bool
    {
        $member = $this->memberOrFail($room, $seat);

        if (! $isRead && $seat === $room->hostSeat) {
            $room->hostActionAtMs = $now;
        }

        $visible = $this->markSeen($member, $now);
        $this->updateAlone($room, $now);

        return $visible;
    }

    /**
     * Who is online, from Reverb's list of present seats. Null means Reverb could not be asked: nothing changes.
     *
     * @param  list<int>|null  $presentSeats
     */
    public function setPresence(RoomState $room, ?array $presentSeats, int $now): RoomChange
    {
        if ($presentSeats === null) {
            return $this->settle($room, false);
        }

        $visible = $this->applyPresence($room, $presentSeats, $now);
        $this->updateAlone($room, $now);

        return $this->settle($room, $visible);
    }

    /**
     * The clock's step for one room at `now` (contract §5, plan §3). Idempotent: a second call with the same time changes
     * nothing that matters.
     *
     * @param  list<int>|null  $presentSeats
     * @param  bool  $presenceAsked  Whether Reverb was asked now (`presenceDue`). An unanswered question counts too: the
     *                               next one is a poll later.
     */
    public function advance(RoomState $room, int $now, ?array $presentSeats, bool $presenceAsked = true): RoomChange
    {
        $visible = false;

        if ($presentSeats !== null) {
            $visible = $this->applyPresence($room, $presentSeats, $now);
        }

        if ($presenceAsked) {
            $room->presenceCheckedAtMs = $now;
        }

        $this->updateAlone($room, $now);

        if ($this->isIdle($room, $now)) {
            return $this->closeRoom($room, CloseReason::Idle);
        }

        if ($this->resolveHost($room, $now)) {
            $visible = true;
        }

        if ($room->status === RoomStatus::Question && $room->game !== null) {
            $game = $room->game;

            if ($now > $game->closesAtMs + $this->timings->graceMs + $this->timings->restartAfterMs) {
                $this->restartQuestion($room, $now);
                $visible = true;
            } elseif ($now >= $game->closesAtMs + $this->timings->graceMs || $this->everyOnlinePlayerAnswered($room)) {
                $this->closeQuestion($room, $now);
                $visible = true;
            }
        } elseif ($room->status === RoomStatus::Reveal && $room->game?->nextAtMs !== null && $now >= $room->game->nextAtMs) {
            $this->nextQuestionOrFinish($room, $now);
            $visible = true;
        }

        return $this->settle($room, $visible);
    }

    /**
     * Whether it is time to ask Reverb who is here. Asked only then, so a question's close never waits for the socket.
     */
    public function presenceDue(RoomState $room, int $now): bool
    {
        return $now >= $room->presenceCheckedAtMs + $this->timings->presencePollMs;
    }

    /**
     * The next time the clock must look at this room (contract §5, plan §3): the presence poll, the question close, the
     * reveal's end, an idle limit, or the host's 20 seconds. Never in the past, so the clock cannot spin on a room.
     */
    public function nextDueAt(RoomState $room, int $now): int
    {
        $due = [$room->presenceCheckedAtMs + $this->timings->presencePollMs];

        if ($room->game !== null && $room->status === RoomStatus::Question) {
            $due[] = $room->game->closesAtMs + $this->timings->graceMs;
        }

        if ($room->game?->nextAtMs !== null && $room->status === RoomStatus::Reveal) {
            $due[] = $room->game->nextAtMs;
        }

        if ($room->aloneSinceMs !== null) {
            $due[] = $room->aloneSinceMs + $this->timings->aloneIdleMs;
        }

        if ($room->visibility === RoomVisibility::Public && $room->status === RoomStatus::Lobby && $room->onlineCount() >= 2) {
            $due[] = $room->hostActionAtMs + $this->timings->hostIdleMs;
        }

        $host = $room->memberBySeat($room->hostSeat);

        if ($host !== null && ! $host->online && $host->offlineSinceMs !== null && $room->status !== RoomStatus::Question && $room->onlineCount() > 0) {
            $due[] = $host->offlineSinceMs + $this->timings->hostOfflineMs;
        }

        return max(min($due), $now + 1);
    }

    /**
     * @param  list<RoomNotice>  $notices
     */
    private function settle(RoomState $room, bool $visible, array $notices = [], ?int $seat = null, ?int $position = null, ?bool $correct = null): RoomChange
    {
        if ($visible) {
            $room->seq++;
        }

        return new RoomChange($room, $visible, $notices, null, $seat, $position, $correct);
    }

    private function closeRoom(RoomState $room, CloseReason $reason): RoomChange
    {
        return new RoomChange(
            $room,
            false,
            [new RoomNotice(RoomEvent::Closed, $room->channel(), reason: $reason)],
            $reason,
        );
    }

    private function addMember(RoomState $room, JoinInput $input, int $now): RoomMember
    {
        $seat = $room->nextSeat;
        $room->nextSeat++;

        $member = new RoomMember(
            seat: $seat,
            icon: $this->pickIcon($room, $input->icon),
            name: $room->visibility === RoomVisibility::Public ? null : $this->normalizeName($input->name),
            team: $room->options->teams ? $this->smallerTeam($room) : null,
            ready: false,
            online: true,
            lastSeenMs: $now,
            offlineSinceMs: null,
            phoneHash: $input->phoneHash,
            tokenHash: $input->tokenHash,
        );

        $room->members[] = $member;
        $this->updateAlone($room, $now);

        return $member;
    }

    private function removeMember(RoomState $room, RoomMember $member): void
    {
        $room->members = array_values(array_filter($room->members, static fn (RoomMember $other): bool => $other !== $member));
        $room->channelNumber++;
    }

    /**
     * The room just moved to a new channel, which is empty until the phones follow. Everyone online counts as seen now, so
     * a presence check in between does not show them offline, clear their ready or close a question early.
     */
    private function renewPresence(RoomState $room, int $now): void
    {
        foreach ($room->onlineMembers() as $member) {
            $member->lastSeenMs = $now;
        }
    }

    private function memberOrFail(RoomState $room, int $seat): RoomMember
    {
        return $room->memberBySeat($seat) ?? throw QuizRoomException::notFound();
    }

    private function requireHost(RoomState $room, int $seat): void
    {
        if ($room->hostSeat !== $seat) {
            throw QuizRoomException::hostOnly();
        }
    }

    private function requireLobbyOrFinished(RoomState $room): void
    {
        if ($room->status !== RoomStatus::Lobby && $room->status !== RoomStatus::Finished) {
            throw QuizRoomException::wrongState();
        }
    }

    private function assertReadyToStart(RoomState $room): void
    {
        if (count($room->members) < 2) {
            throw QuizRoomException::notReady();
        }

        foreach ($room->members as $member) {
            if ($member->seat !== $room->hostSeat && (! $member->ready || ! $member->online)) {
                throw QuizRoomException::notReady();
            }
        }

        if ($room->options->teams && ($this->teamCount($room, RoomTeam::Green) === 0 || $this->teamCount($room, RoomTeam::Gold) === 0)) {
            throw QuizRoomException::notReady();
        }
    }

    /**
     * Marks a member seen now. Returns whether their online state flipped (a visible change).
     */
    private function markSeen(RoomMember $member, int $now): bool
    {
        $flipped = ! $member->online;

        if ($flipped || $now - $member->lastSeenMs >= $this->timings->lastSeenWriteMs) {
            $member->lastSeenMs = $now;
        }

        $member->away = false;

        if ($flipped) {
            $member->online = true;
            $member->offlineSinceMs = null;
        }

        return $flipped;
    }

    /**
     * @param  list<int>  $presentSeats
     */
    private function applyPresence(RoomState $room, array $presentSeats, int $now): bool
    {
        $visible = false;

        foreach ($room->members as $member) {
            // A phone that said it is away stays away until its next request: its socket may still be closing.
            $present = ! $member->away && in_array($member->seat, $presentSeats, true);

            // Being on the socket is being seen, so a socket restart or a short drop does not show the member offline.
            if ($present) {
                $member->lastSeenMs = $now;
            }

            $online = $present
                || (! $member->away && $now - $member->lastSeenMs <= $this->timings->presenceWindowMs);

            if ($online === $member->online) {
                continue;
            }

            $visible = true;
            $member->online = $online;

            if ($online) {
                $member->offlineSinceMs = null;

                continue;
            }

            // Ready is kept: the game cannot start without them anyway, and they need not press it again on their return.
            $member->offlineSinceMs = $now;
        }

        return $visible;
    }

    /**
     * The room is alone when at most one member is online; the time it began is kept (plan §2, idle).
     */
    private function updateAlone(RoomState $room, int $now): void
    {
        if ($room->onlineCount() <= 1) {
            $room->aloneSinceMs ??= $now;

            return;
        }

        $room->aloneSinceMs = null;
    }

    private function isIdle(RoomState $room, int $now): bool
    {
        if ($room->aloneSinceMs !== null && $now - $room->aloneSinceMs >= $this->timings->aloneIdleMs) {
            return true;
        }

        return $room->visibility === RoomVisibility::Public
            && $room->status === RoomStatus::Lobby
            && $room->onlineCount() >= 2
            && $now - $room->hostActionAtMs >= $this->timings->hostIdleMs;
    }

    /**
     * The creator is host whenever online; otherwise the host stays while online, or for 20 seconds after going offline;
     * then the lowest-seat online member. Never during a question (plan §2).
     */
    private function resolveHost(RoomState $room, int $now): bool
    {
        if ($room->status === RoomStatus::Question) {
            return false;
        }

        $creator = $room->memberBySeat($room->creatorSeat);
        $host = $room->memberBySeat($room->hostSeat);
        $target = null;

        if ($creator !== null && $creator->online) {
            $target = $creator->seat;
        } elseif ($host !== null && ($host->online || ($host->offlineSinceMs !== null && $now - $host->offlineSinceMs < $this->timings->hostOfflineMs))) {
            $target = null;
        } else {
            $online = $room->onlineMembers();
            $target = $online === [] ? null : $this->lowestSeat($online)->seat;
        }

        if ($target === null || $target === $room->hostSeat) {
            return false;
        }

        $room->hostSeat = $target;
        $room->hostActionAtMs = $now;

        return true;
    }

    private function restartQuestion(RoomState $room, int $now): void
    {
        $game = $room->game;

        if ($game === null) {
            return;
        }

        $game->answers = [];
        $game->startsAtMs = $now + $this->timings->restartLeadMs;
        $game->closesAtMs = $game->startsAtMs + $game->limitMs;
    }

    private function closeIfEveryoneAnswered(RoomState $room, int $now): void
    {
        if ($room->status === RoomStatus::Question && $room->game !== null && $this->everyOnlinePlayerAnswered($room)) {
            $this->closeQuestion($room, $now);
        }
    }

    /**
     * True when at least one online player is in the game and every online player has answered.
     */
    private function everyOnlinePlayerAnswered(RoomState $room): bool
    {
        $game = $room->game;

        if ($game === null || $room->status !== RoomStatus::Question) {
            return false;
        }

        $waiting = 0;

        foreach ($room->onlineMembers() as $member) {
            if ($game->playerBySeat($member->seat) === null) {
                continue;
            }

            $waiting++;

            if ($game->answerBySeat($member->seat) === null) {
                return false;
            }
        }

        return $waiting > 0;
    }

    /**
     * Scores the question, builds its reveal and moves to the reveal. Scores are added only here (plan §2).
     */
    private function closeQuestion(RoomState $room, int $now): void
    {
        $game = $room->game;

        if ($game === null) {
            return;
        }

        $question = $game->currentQuestion();
        $firstRight = null;

        foreach ($game->answers as $answer) {
            if ($answer->correct) {
                $firstRight = $answer->seat;
                break;
            }
        }

        $rows = [];

        foreach ($game->players as $player) {
            $answer = $game->answerBySeat($player->seat);
            $scored = $room->options->mode === RoomMode::Timed
                ? $answer !== null && $answer->correct
                : $firstRight === $player->seat;

            if ($scored) {
                $player->score++;
            }

            $player->answerMs += $answer === null ? $game->limitMs : $answer->answerMs;

            $rows[] = new RevealRow(
                seat: $player->seat,
                position: $answer?->position,
                correct: $answer !== null && $answer->correct,
                scored: $scored,
                answerMs: $answer?->answerMs,
            );
        }

        $game->reveal = new GameReveal($question?->rightPosition() ?? -1, $rows);
        $game->history[$game->questionIndex] = $game->reveal;
        $game->nextAtMs = $now + $this->timings->revealMs;
        $room->status = RoomStatus::Reveal;
    }

    private function nextQuestionOrFinish(RoomState $room, int $now): void
    {
        $game = $room->game;

        if ($game === null) {
            return;
        }

        if ($game->questionIndex + 1 < count($game->questions)) {
            $game->questionIndex++;
            $game->answers = [];
            $game->reveal = null;
            $game->nextAtMs = null;
            $game->startsAtMs = $now + $this->timings->nextLeadMs;
            $game->closesAtMs = $game->startsAtMs + $game->limitMs;
            $room->status = RoomStatus::Question;

            return;
        }

        $game->nextAtMs = null;
        $room->status = RoomStatus::Finished;
        $room->results = $this->results($room);
    }

    private function clearGame(RoomState $room): void
    {
        $room->game = null;
        $room->results = null;
        $room->status = RoomStatus::Lobby;

        foreach ($room->members as $member) {
            $member->ready = false;
        }
    }

    /**
     * The ranking and the winner (contract §2, plan §2). Ties share a rank. Teams: timed compares the team's right answers
     * per player (exactly, by cross multiplying), fastest compares points; a tie goes to the lower average answer time.
     */
    private function results(RoomState $room): RoomResults
    {
        $game = $room->game;

        if ($game === null) {
            return new RoomResults([], [], null, null);
        }

        $players = $game->players;
        $rows = [];

        foreach ($players as $player) {
            $rank = 1;

            foreach ($players as $other) {
                if ($other->score > $player->score || ($other->score === $player->score && $other->answerMs < $player->answerMs)) {
                    $rank++;
                }
            }

            $rows[] = new RankRow($rank, $player->seat, $player->icon, $player->name, $player->team, $player->score, $player->answerMs);
        }

        usort($rows, static fn (RankRow $a, RankRow $b): int => [$a->rank, $a->seat] <=> [$b->rank, $b->seat]);

        if (! $room->options->teams) {
            $top = $rows === [] ? 0 : $rows[0]->score;
            $winners = $top > 0 ? array_values(array_map(static fn (RankRow $row): int => $row->seat, array_filter($rows, static fn (RankRow $row): bool => $row->rank === 1))) : [];

            return new RoomResults($rows, $winners, null, null);
        }

        return $this->teamResults($room, $rows);
    }

    /**
     * @param  list<RankRow>  $rows
     */
    private function teamResults(RoomState $room, array $rows): RoomResults
    {
        $game = $room->game;
        $timed = $room->options->mode === RoomMode::Timed;
        $players = $game === null ? [] : $game->players;
        $questions = max($game === null ? 0 : count($game->questions), 1);

        $green = $this->teamTotals($players, RoomTeam::Green, $questions, $timed);
        $gold = $this->teamTotals($players, RoomTeam::Gold, $questions, $timed);

        // Compare a/b with c/d as a*d against c*b: no rounding in the decision.
        $primary = $timed
            ? $green['points'] * $gold['count'] <=> $gold['points'] * $green['count']
            : $green['points'] <=> $gold['points'];
        $secondary = $green['answerMs'] * $gold['count'] <=> $gold['answerMs'] * $green['count'];

        $winner = null;

        if ($primary > 0 || ($primary === 0 && $secondary < 0)) {
            $winner = RoomTeam::Green;
        } elseif ($primary < 0 || $secondary > 0) {
            $winner = RoomTeam::Gold;
        }

        $winnerPoints = $winner === RoomTeam::Gold ? $gold['points'] : $green['points'];

        if ($winner === null || $winnerPoints <= 0) {
            $winner = null;
            $winners = [];
        } else {
            $winners = array_values(array_map(
                static fn (GamePlayer $player): int => $player->seat,
                array_filter($players, static fn (GamePlayer $player): bool => $player->team === $winner),
            ));
        }

        return new RoomResults(
            $rows,
            $winners,
            $winner,
            new TeamScores(
                new TeamScore($green['points'], $green['percent']),
                new TeamScore($gold['points'], $gold['percent']),
            ),
        );
    }

    /**
     * @param  list<GamePlayer>  $players
     * @return array{points: int, percent: int, count: int, answerMs: int}
     */
    private function teamTotals(array $players, RoomTeam $team, int $questions, bool $timed): array
    {
        $members = array_values(array_filter($players, static fn (GamePlayer $player): bool => $player->team === $team));
        $count = count($members);
        $points = array_sum(array_map(static fn (GamePlayer $player): int => $player->score, $members));
        $answerMs = array_sum(array_map(static fn (GamePlayer $player): int => $player->answerMs, $members));

        $percent = $count === 0
            ? 0
            : (int) round($timed ? 100 * $points / ($count * $questions) : 100 * $points / $questions);

        return ['points' => $points, 'percent' => $percent, 'count' => max($count, 1), 'answerMs' => $answerMs];
    }

    /**
     * @return list<int>
     */
    private function answeredSeats(RoomGame $game): array
    {
        $seats = array_map(static fn (GameAnswer $answer): int => $answer->seat, $game->answers);
        sort($seats);

        return $seats;
    }

    private function optionAt(RoomGame $game, int $position): GameOption
    {
        $question = $game->currentQuestion();

        foreach ($question === null ? [] : $question->options as $option) {
            if ($option->position === $position) {
                return $option;
            }
        }

        throw QuizRoomException::wrongState();
    }

    private function pickIcon(RoomState $room, ?RoomIcon $requested): RoomIcon
    {
        return FreeIcon::pick(array_map(static fn (RoomMember $member): RoomIcon => $member->icon, $room->members), $requested);
    }

    private function firstFreeIcon(RoomState $room, ?int $exceptSeat): RoomIcon
    {
        foreach (RoomIcon::ordered() as $icon) {
            if (! $this->isIconTaken($room, $icon, $exceptSeat)) {
                return $icon;
            }
        }

        throw QuizRoomException::full();
    }

    private function isIconTaken(RoomState $room, RoomIcon $icon, ?int $exceptSeat): bool
    {
        foreach ($room->members as $member) {
            if ($member->icon === $icon && $member->seat !== $exceptSeat) {
                return true;
            }
        }

        return false;
    }

    private function teamCount(RoomState $room, RoomTeam $team): int
    {
        return count(array_filter($room->members, static fn (RoomMember $member): bool => $member->team === $team));
    }

    private function smallerTeam(RoomState $room): RoomTeam
    {
        return $this->teamCount($room, RoomTeam::Green) <= $this->teamCount($room, RoomTeam::Gold) ? RoomTeam::Green : RoomTeam::Gold;
    }

    /**
     * Turning teams on: everyone by seat, alternately, green first (plan §2).
     */
    private function assignTeamsBySeat(RoomState $room): void
    {
        foreach ($room->membersBySeat() as $index => $ordered) {
            $ordered->team = $index % 2 === 0 ? RoomTeam::Green : RoomTeam::Gold;
        }
    }

    /**
     * @param  list<RoomMember>  $members
     */
    private function lowestSeat(array $members): RoomMember
    {
        usort($members, static fn (RoomMember $a, RoomMember $b): int => $a->seat <=> $b->seat);

        return $members[0];
    }

    private function lowestOnlineOrAny(RoomState $room): RoomMember
    {
        $online = $room->onlineMembers();

        return $online === [] ? $this->lowestSeat($room->members) : $this->lowestSeat($online);
    }

    /**
     * Strips control characters, collapses whitespace, trims, and keeps at most the name length in characters (plan §2).
     */
    private function normalizeName(?string $name): ?string
    {
        return PlayerName::normalize($name, $this->timings->nameMaxLength);
    }
}
