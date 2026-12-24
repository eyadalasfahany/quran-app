<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Services;

use App\Domains\QuizRooms\Data\ChallengeAnswer;
use App\Domains\QuizRooms\Data\ChallengeAttempt;
use App\Domains\QuizRooms\Data\ChallengePlayer;
use App\Domains\QuizRooms\Data\ChallengePreview;
use App\Domains\QuizRooms\Data\ChallengeReveal;
use App\Domains\QuizRooms\Data\ChallengeState;
use App\Domains\QuizRooms\Data\GameOption;
use App\Domains\QuizRooms\Data\GameQuestion;
use App\Domains\QuizRooms\Data\JoinInput;
use App\Domains\QuizRooms\Data\RankRow;
use App\Domains\QuizRooms\Data\RoomTimings;
use App\Domains\QuizRooms\Enums\AttemptStatus;
use App\Domains\QuizRooms\Enums\RoomAvailability;
use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Support\FreeIcon;
use App\Domains\QuizRooms\Support\PlayerName;

/**
 * The «تحدَّ صديقك» rules (contract §6). Pure: no I/O and no clock. Every rule takes the time it is asked at, changes the
 * challenge in place (a copy the repository read for this change) and throws QuizRoomException when it refuses.
 *
 * Each player runs their own attempt on the server's clock. A question is open from its start until its close plus the
 * grace; it is closed by an answer, or by the time passing without one (a miss with the full time).
 */
final class ChallengeEngine
{
    public function __construct(private readonly RoomTimings $timings) {}

    /**
     * A new challenge, its creator in seat 1 and already on the first question (contract §6).
     *
     * @param  list<GameQuestion>  $questions
     */
    public function create(string $id, string $code, string $inviteKey, array $questions, int $seconds, int $playerLimit, JoinInput $creator, int $now, int $ttlMs): ChallengeState
    {
        $state = new ChallengeState(
            id: $id,
            code: $code,
            inviteKey: $inviteKey,
            createdAtMs: $now,
            expiresAtMs: $now + $ttlMs,
            seconds: $seconds,
            playerLimit: $playerLimit,
            version: 0,
            nextSeat: 1,
            questions: $questions,
            players: [],
        );

        $seat = $this->join($state, $creator, $now);
        $this->next($state, $seat, $now);

        return $state;
    }

    /**
     * Joins a challenge. A phone already in it gets its attempt back with a new token; a new phone is refused at the limit.
     * Returns the seat.
     *
     * @throws QuizRoomException (challenge full) when the player limit is reached
     */
    public function join(ChallengeState $state, JoinInput $input, int $now): int
    {
        $existing = $state->playerByPhoneHash($input->phoneHash);

        if ($existing !== null) {
            $existing->tokenHash = $input->tokenHash;

            return $existing->seat;
        }

        if (count($state->players) >= $state->playerLimit) {
            throw QuizRoomException::challengeFull();
        }

        $seat = $state->nextSeat;
        $state->nextSeat++;

        $state->players[] = new ChallengePlayer(
            seat: $seat,
            icon: FreeIcon::pick(array_map(static fn (ChallengePlayer $player): RoomIcon => $player->icon, $state->players), $input->icon),
            name: PlayerName::normalize($input->name, $this->timings->nameMaxLength),
            phoneHash: $input->phoneHash,
            tokenHash: $input->tokenHash,
            started: 0,
            startsAtMs: 0,
            closesAtMs: 0,
            answers: [],
        );

        return $seat;
    }

    /**
     * Starts the next question of the caller's attempt. Still open: unchanged, so a repeated request returns the question
     * already started. Closed (answered or timed out): the next one starts, unless all are done.
     */
    public function next(ChallengeState $state, int $seat, int $now): void
    {
        $player = $this->playerOrFail($state, $seat);
        $this->settlePlayer($state, $player, $now);

        if ($player->started === 0) {
            $this->start($state, $player, $now);

            return;
        }

        if (count($player->answers) >= $player->started && $player->started < count($state->questions)) {
            $this->start($state, $player, $now);
        }
    }

    /**
     * An answer to the current question of the caller's attempt. A repeated answer changes nothing (the first one stands).
     * `$position` null is a miss with the full time. An answer that arrives within the grace after the close counts, as in
     * a room: it left the phone in time.
     *
     * @throws QuizRoomException (quiz_answer_closed) when the question is not the open one, or is past its grace
     */
    public function answer(ChallengeState $state, int $seat, int $index, ?int $position, int $now): void
    {
        $player = $this->playerOrFail($state, $seat);

        if ($player->started === 0 || $index !== $player->started - 1) {
            throw QuizRoomException::answerClosed();
        }

        if (count($player->answers) >= $player->started) {
            return;
        }

        if ($now < $player->startsAtMs - $this->timings->answerEarlyMs || $now > $player->closesAtMs + $this->timings->graceMs) {
            throw QuizRoomException::answerClosed();
        }

        $limitMs = $this->limitMs($state);

        if ($position === null) {
            $player->answers[] = new ChallengeAnswer(null, $limitMs, false);

            return;
        }

        $option = $this->optionAt($this->questionAt($state, $index), $position);
        $player->answers[] = new ChallengeAnswer(
            position: $position,
            answerMs: min(max($now - $player->startsAtMs, 0), $limitMs),
            correct: $option->isRight,
        );
    }

    /**
     * Closes every attempt whose open question has run out of time (a miss with the full time).
     */
    public function settle(ChallengeState $state, int $now): void
    {
        foreach ($state->players as $player) {
            $this->settlePlayer($state, $player, $now);
        }
    }

    /**
     * The caller's attempt now. The attempts must be settled first (see settle).
     */
    public function attempt(ChallengeState $state, int $seat, int $now): ChallengeAttempt
    {
        $player = $this->playerOrFail($state, $seat);
        $total = count($state->questions);

        if ($player->started === 0) {
            return new ChallengeAttempt($player->seat, AttemptStatus::Ready, 0, 0, 0, 0, 0, null, null);
        }

        $index = $player->started - 1;
        $question = $this->questionAt($state, $index);
        $closed = count($player->answers) >= $player->started;

        if (! $closed) {
            return new ChallengeAttempt($player->seat, AttemptStatus::Question, $player->score(), $player->answerMs(), $index, $player->startsAtMs, $player->closesAtMs, $question, null);
        }

        $answer = $player->answers[$index] ?? throw new \LogicException('A closed question always has its answer.');
        $reveal = new ChallengeReveal($question->rightPosition(), $answer->position, $answer->correct);

        return new ChallengeAttempt(
            seat: $player->seat,
            status: $player->started === $total ? AttemptStatus::Finished : AttemptStatus::Reveal,
            score: $player->score(),
            answerMs: $player->answerMs(),
            questionIndex: $index,
            startsAtMs: $player->startsAtMs,
            closesAtMs: $player->closesAtMs,
            question: $question,
            reveal: $reveal,
        );
    }

    /**
     * The ranking, for a viewer whose attempt is finished: every finished player, best first. Ties share a rank.
     *
     * @return list<RankRow>|null
     */
    public function ranking(ChallengeState $state, int $viewerSeat): ?array
    {
        $viewer = $this->playerOrFail($state, $viewerSeat);

        if (! $this->isFinished($state, $viewer)) {
            return null;
        }

        $finished = array_values(array_filter($state->players, fn (ChallengePlayer $player): bool => $this->isFinished($state, $player)));

        usort($finished, static fn (ChallengePlayer $a, ChallengePlayer $b): int => [-$a->score(), $a->answerMs(), $a->seat] <=> [-$b->score(), $b->answerMs(), $b->seat]);

        $rows = [];

        foreach ($finished as $index => $player) {
            $previous = $rows[$index - 1] ?? null;
            $rank = $previous !== null && $previous->score === $player->score() && $previous->answerMs === $player->answerMs()
                ? $previous->rank
                : $index + 1;

            $rows[] = new RankRow($rank, $player->seat, $player->icon, $player->name, null, $player->score(), $player->answerMs());
        }

        return $rows;
    }

    /**
     * What a stranger sees before joining (contract §6).
     */
    public function preview(ChallengeState $state): ChallengePreview
    {
        $host = $state->host();
        $count = count($state->players);

        return new ChallengePreview(
            id: $state->id,
            hostIcon: $host->icon,
            hostName: $host->name,
            playerCount: $count,
            playerLimit: $state->playerLimit,
            questionCount: count($state->questions),
            seconds: $state->seconds,
            state: $count >= $state->playerLimit ? RoomAvailability::Full : RoomAvailability::Open,
        );
    }

    private function start(ChallengeState $state, ChallengePlayer $player, int $now): void
    {
        $startsAt = $now + $this->timings->nextLeadMs;

        $player->startsAtMs = $startsAt;
        $player->closesAtMs = $startsAt + $this->limitMs($state);
        $player->started++;
    }

    /**
     * Closes the open question when its time has passed. Only the current question can be open, so one miss is enough.
     */
    private function settlePlayer(ChallengeState $state, ChallengePlayer $player, int $now): void
    {
        if ($player->started > count($player->answers) && $now > $player->closesAtMs + $this->timings->graceMs) {
            $player->answers[] = new ChallengeAnswer(null, $this->limitMs($state), false);
        }
    }

    private function isFinished(ChallengeState $state, ChallengePlayer $player): bool
    {
        return $player->started === count($state->questions) && count($player->answers) === count($state->questions);
    }

    private function playerOrFail(ChallengeState $state, int $seat): ChallengePlayer
    {
        return $state->playerBySeat($seat) ?? throw QuizRoomException::memberRequired();
    }

    private function optionAt(GameQuestion $question, int $position): GameOption
    {
        foreach ($question->options as $option) {
            if ($option->position === $position) {
                return $option;
            }
        }

        throw QuizRoomException::wrongState();
    }

    private function questionAt(ChallengeState $state, int $index): GameQuestion
    {
        return $state->questions[$index] ?? throw new \LogicException('The question index is always within the chosen questions.');
    }

    private function limitMs(ChallengeState $state): int
    {
        return $state->seconds * 1000;
    }
}
