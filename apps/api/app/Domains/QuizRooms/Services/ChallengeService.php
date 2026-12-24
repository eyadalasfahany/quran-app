<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Services;

use App\Domains\QuizRooms\Contracts\RoomClock;
use App\Domains\QuizRooms\Data\ChallengeState;
use App\Domains\QuizRooms\Data\ChallengeView;
use App\Domains\QuizRooms\Data\GameQuestion;
use App\Domains\QuizRooms\Data\JoinInput;
use App\Domains\QuizRooms\Data\PoolQuestion;
use App\Domains\QuizRooms\Data\RoomLookup;
use App\Domains\QuizRooms\Data\RoomOptions;
use App\Domains\QuizRooms\Enums\InsertOutcome;
use App\Domains\QuizRooms\Enums\QuizTargetKind;
use App\Domains\QuizRooms\Enums\RoomDifficulty;
use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomMode;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Repositories\Contracts\ChallengeRepository;
use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;
use App\Domains\QuizRooms\Support\RoomTokens;
use Closure;
use Illuminate\Support\Str;

/**
 * «تحدَّ صديقك» (contract §6): creating, joining and each player's own attempt. Every request first checks the member
 * token, runs one engine rule on a fresh copy of the challenge, settles every attempt on the server's clock, and writes
 * the result as one compare-and-set.
 */
final class ChallengeService
{
    public function __construct(
        private readonly ChallengeRepository $challenges,
        private readonly ChallengeEngine $engine,
        private readonly RoomClock $clock,
        private readonly QuestionPoolRepository $pool,
        private readonly RoomQuestionSelector $selector,
        private readonly QuizTargets $targets,
        private readonly int $maxOpen,
        private readonly int $ttlMs,
        private readonly int $questionCount,
        private readonly int $seconds,
        private readonly int $playerLimit,
        private readonly int $codeAttempts,
    ) {}

    /**
     * A new challenge; its creator starts at once (contract §6, POST quiz/challenges).
     */
    public function create(?RoomIcon $icon, ?string $name, string $phoneId): ChallengeView
    {
        $now = $this->clock->nowMs();
        $token = RoomTokens::newToken();
        $id = strtolower((string) Str::ulid());
        $inviteKey = RoomTokens::newInviteKey();
        $creator = new JoinInput(RoomTokens::hash('phone:'.$phoneId), RoomTokens::hash($token), $icon, $name);
        $questions = $this->questions();

        for ($attempt = 1; $attempt <= $this->codeAttempts; $attempt++) {
            $state = $this->engine->create($id, RoomTokens::newCode(), $inviteKey, $questions, $this->seconds, $this->playerLimit, $creator, $now, $this->ttlMs);
            $outcome = $this->challenges->insert($state, $this->maxOpen);

            if ($outcome === InsertOutcome::Created) {
                return $this->view($state, 1, $token, $now);
            }

            if ($outcome === InsertOutcome::Busy) {
                throw QuizRoomException::busy();
            }
        }

        throw QuizRoomException::busy();
    }

    /**
     * Joins by code or invite key (contract §6). A phone already in the challenge gets its attempt back with a new token.
     */
    public function join(RoomLookup $lookup, ?RoomIcon $icon, ?string $name, string $phoneId): ChallengeView
    {
        $id = $this->challengeIdOf($lookup);
        $now = $this->clock->nowMs();
        $token = RoomTokens::newToken();
        $input = new JoinInput(RoomTokens::hash('phone:'.$phoneId), RoomTokens::hash($token), $icon, $name);
        $seat = 0;

        $state = $this->challenges->mutate($id, function (ChallengeState $state) use ($input, $now, &$seat): void {
            $seat = $this->engine->join($state, $input, $now);
            $this->engine->settle($state, $now);
        }) ?? throw QuizRoomException::challengeNotFound();

        return $this->view($state, $seat, $token, $now);
    }

    public function show(string $id, string $token): ChallengeView
    {
        return $this->act($id, $token, function (ChallengeState $state, int $seat, int $now): void {});
    }

    public function next(string $id, string $token): ChallengeView
    {
        return $this->act($id, $token, function (ChallengeState $state, int $seat, int $now): void {
            $this->engine->next($state, $seat, $now);
        });
    }

    public function answer(string $id, string $token, int $questionIndex, ?int $position): ChallengeView
    {
        return $this->act($id, $token, function (ChallengeState $state, int $seat, int $now) use ($questionIndex, $position): void {
            $this->engine->answer($state, $seat, $questionIndex, $position, $now);
        });
    }

    /**
     * The challenge a lookup names by code or invite key. A room's code is not a challenge: it is not found here.
     */
    private function challengeIdOf(RoomLookup $lookup): string
    {
        $target = $lookup->code !== null
            ? $this->targets->forCode($lookup->code, $lookup->ip)
            : $this->targets->forInviteKey((string) $lookup->inviteKey);

        if ($target === null || $target->kind !== QuizTargetKind::Challenge) {
            throw QuizRoomException::challengeNotFound();
        }

        return $target->id;
    }

    /**
     * Runs one member request as one change: the caller's seat from the token, the operation, then every attempt settled.
     *
     * @param  Closure(ChallengeState, int, int): void  $operation
     */
    private function act(string $id, string $token, Closure $operation): ChallengeView
    {
        $now = $this->clock->nowMs();
        $seat = 0;

        $state = $this->challenges->mutate($id, function (ChallengeState $state) use ($token, $now, $operation, &$seat): void {
            $seat = $this->seatOf($state, $token);
            $operation($state, $seat, $now);
            $this->engine->settle($state, $now);
        }) ?? throw QuizRoomException::challengeNotFound();

        return $this->view($state, $seat, null, $now);
    }

    private function seatOf(ChallengeState $state, string $token): int
    {
        $player = $state->playerByTokenHash(RoomTokens::hash($token));

        if ($player === null) {
            throw QuizRoomException::memberRequired();
        }

        return $player->seat;
    }

    /**
     * The questions of a challenge: chosen once, now, by the mixed difficulty rule (contract §6).
     *
     * @return list<GameQuestion>
     */
    private function questions(): array
    {
        $options = new RoomOptions(RoomMode::Timed, false, $this->seconds, $this->questionCount, $this->playerLimit, [], RoomDifficulty::Mixed);
        $pool = $this->pool->forCategories([]);

        return array_map(
            static fn (PoolQuestion $question): GameQuestion => $question->toGameQuestion(),
            $this->selector->select($pool, $options, []),
        );
    }

    private function view(ChallengeState $state, int $seat, ?string $token, int $now): ChallengeView
    {
        return new ChallengeView(
            token: $token,
            nowMs: $now,
            challenge: $state,
            attempt: $this->engine->attempt($state, $seat, $now),
            ranking: $this->engine->ranking($state, $seat),
        );
    }
}
