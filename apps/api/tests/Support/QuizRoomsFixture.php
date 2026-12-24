<?php

declare(strict_types=1);

namespace Tests\Support;

use App\Domains\QuizRooms\Data\GameOption;
use App\Domains\QuizRooms\Data\JoinInput;
use App\Domains\QuizRooms\Data\MemberChanges;
use App\Domains\QuizRooms\Data\PoolQuestion;
use App\Domains\QuizRooms\Data\RoomChange;
use App\Domains\QuizRooms\Data\RoomOptions;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Data\RoomTimings;
use App\Domains\QuizRooms\Enums\RoomDifficulty;
use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomMode;
use App\Domains\QuizRooms\Enums\RoomStatus;
use App\Domains\QuizRooms\Enums\RoomVisibility;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Services\RoomEngine;
use App\Domains\QuizRooms\Services\RoomQuestionSelector;
use Closure;
use Illuminate\Support\Facades\Redis;

/**
 * Builders for the quiz room engine tests (contract §2 to §5). Every question and option is a marked placeholder
 * («FIXTURE»), never Quran, hadith or fiqh text.
 */
final class QuizRoomsFixture
{
    public const int NOW = 1_800_000_000_000;

    public const string ROOM_ID = '01jfxwtestroom0000000000001';

    public static function timings(): RoomTimings
    {
        return new RoomTimings(
            startLeadMs: 3500,
            answerEarlyMs: 300,
            restartLeadMs: 2000,
            graceMs: 500,
            restartAfterMs: 3000,
            revealMs: 4000,
            nextLeadMs: 700,
            presenceWindowMs: 12000,
            presencePollMs: 10000,
            hostOfflineMs: 20000,
            aloneIdleMs: 600000,
            hostIdleMs: 300000,
            lastSeenWriteMs: 5000,
            nameMaxLength: 20,
        );
    }

    public static function engine(): RoomEngine
    {
        return new RoomEngine(self::timings(), new RoomQuestionSelector);
    }

    /**
     * @param  array<string, mixed>  $overrides
     */
    public static function options(array $overrides = []): RoomOptions
    {
        return new RoomOptions(
            mode: $overrides['mode'] ?? RoomMode::Timed,
            teams: $overrides['teams'] ?? false,
            seconds: $overrides['seconds'] ?? 10,
            questionCount: $overrides['questionCount'] ?? 5,
            memberLimit: $overrides['memberLimit'] ?? 10,
            categories: $overrides['categories'] ?? [],
            difficulty: $overrides['difficulty'] ?? RoomDifficulty::Mixed,
        );
    }

    public static function phone(int $number): string
    {
        return hash('sha256', 'FIXTURE-phone-'.$number);
    }

    public static function join(int $number, ?RoomIcon $icon = null, ?string $name = null): JoinInput
    {
        return new JoinInput(
            phoneHash: self::phone($number),
            tokenHash: hash('sha256', 'FIXTURE-token-'.$number.'-'.bin2hex(random_bytes(4))),
            icon: $icon,
            name: $name,
        );
    }

    public static function create(?RoomOptions $options = null, RoomVisibility $visibility = RoomVisibility::Private, int $now = self::NOW): RoomState
    {
        return self::engine()->create(
            self::ROOM_ID,
            str_repeat('a', 32),
            $visibility === RoomVisibility::Private ? '482916' : null,
            $visibility,
            $options ?? self::options(),
            self::join(1),
            $now,
        )->state;
    }

    /**
     * A room with `$members` members (the creator and the joiners, phones 1 to n), all online.
     */
    public static function room(int $members, ?RoomOptions $options = null, RoomVisibility $visibility = RoomVisibility::Private, int $now = self::NOW): RoomState
    {
        $room = self::create($options, $visibility, $now);

        for ($number = 2; $number <= $members; $number++) {
            self::engine()->join($room, self::join($number), $now);
        }

        return $room;
    }

    /**
     * Placeholder questions: `$perLevel` for each of the three levels, in three categories.
     *
     * @return list<PoolQuestion>
     */
    public static function pool(int $perLevel = 10): array
    {
        $pool = [];

        foreach ([1, 2, 3] as $level) {
            for ($index = 1; $index <= $perLevel; $index++) {
                $pool[] = self::question($level, $index);
            }
        }

        return $pool;
    }

    public static function question(int $level, int $index, string $category = 'fixture-a'): PoolQuestion
    {
        return new PoolQuestion(
            key: sprintf('fixture-%d-%d', $level, $index),
            categorySlug: $category,
            categoryName: 'FIXTURE category',
            difficulty: $level,
            text: sprintf('FIXTURE question %d-%d', $level, $index),
            options: [
                new GameOption(0, sprintf('FIXTURE option %d-%d-0', $level, $index), $index % 3 === 0),
                new GameOption(1, sprintf('FIXTURE option %d-%d-1', $level, $index), $index % 3 === 1),
                new GameOption(2, sprintf('FIXTURE option %d-%d-2', $level, $index), $index % 3 === 2),
            ],
        );
    }

    /**
     * Every non-host member ready, then the host starts. Returns the started room.
     *
     * @param  list<PoolQuestion>|null  $pool
     */
    public static function start(RoomState $room, int $now = self::NOW, ?array $pool = null): RoomState
    {
        $engine = self::engine();

        foreach ($room->membersBySeat() as $member) {
            if ($member->seat !== $room->hostSeat) {
                $engine->updateMember($room, $member->seat, new MemberChanges(hasReady: true, ready: true), $now);
            }
        }

        $engine->start($room, $room->hostSeat, $now, $pool ?? self::pool());

        return $room;
    }

    /**
     * Plays every question to the end. `$position` picks each answer (default: the right one). Returns the time it ended.
     */
    public static function play(RoomState $room, int $now, ?Closure $position = null): int
    {
        $engine = self::engine();
        $time = $now;

        while ($room->status !== RoomStatus::Finished) {
            if ($room->status === RoomStatus::Question) {
                $game = $room->game;
                $time = max($time, $game->startsAtMs + 1000);

                foreach ($room->membersBySeat() as $member) {
                    if ($room->status !== RoomStatus::Question || $room->game->playerBySeat($member->seat) === null) {
                        continue;
                    }

                    $question = $room->game->currentQuestion();
                    $choice = $position !== null ? $position($member->seat, $question) : $question->rightPosition();
                    $engine->answer($room, $member->seat, $game->number, $game->questionIndex, $choice, $time);
                }

                if ($room->status === RoomStatus::Question) {
                    $time = $game->closesAtMs + 500;
                    $engine->advance($room, $time, null);
                }
            }

            if ($room->status === RoomStatus::Reveal) {
                $time = (int) $room->game->nextAtMs;
                $engine->advance($room, $time, null);
            }
        }

        return $time;
    }

    /**
     * Puts a finished room's results in place from given scores (seat => [score, answerMs]), then finishes it.
     *
     * @param  array<int, array{0: int, 1: int}>  $scores
     */
    public static function finishWith(RoomState $room, array $scores): RoomState
    {
        $room->status = RoomStatus::Reveal;
        $room->game->questionIndex = count($room->game->questions) - 1;
        $room->game->nextAtMs = 0;

        foreach ($room->game->players as $player) {
            if (isset($scores[$player->seat])) {
                [$player->score, $player->answerMs] = $scores[$player->seat];
            }
        }

        self::engine()->advance($room, 1, null);

        return $room;
    }

    /**
     * The problem code a rule throws, or 'none' when nothing was thrown.
     */
    public static function errorCode(Closure $action): string
    {
        try {
            $action();
        } catch (QuizRoomException $exception) {
            return $exception->problemCode();
        }

        return 'none';
    }

    public static function change(RoomChange $change): RoomState
    {
        return $change->state;
    }

    /**
     * Points the rooms at Redis database 15 with a key prefix of this test process, and removes only the keys under it, so
     * parallel test workers never empty each other's rooms.
     */
    public static function prepareRedis(): void
    {
        $prefix = 'quiz-rooms-test-'.getmypid().':';

        config(['database.redis.quiz_rooms_test' => array_merge((array) config('database.redis.default'), ['database' => '15', 'prefix' => $prefix])]);
        config(['quiz_rooms.redis_connection' => 'quiz_rooms_test']);

        Redis::purge('quiz_rooms_test');
        Redis::connection('quiz_rooms_test')->command('eval', [
            "for _, key in ipairs(redis.call('KEYS', ARGV[1])) do redis.call('DEL', key) end",
            0,
            $prefix.'*',
        ]);
    }
}
