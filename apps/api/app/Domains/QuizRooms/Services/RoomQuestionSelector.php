<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Services;

use App\Domains\QuizRooms\Data\PoolQuestion;
use App\Domains\QuizRooms\Data\RoomOptions;
use App\Domains\QuizRooms\Enums\RoomDifficulty;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use Illuminate\Support\Arr;

/**
 * Chooses a game's questions (plan §2). Mixed is 40% easy, 40% medium and 20% hard, in that order, with the rounding
 * making the total exact. A level short of questions is filled from the nearest level. A question played in this room
 * is used only when no unplayed one is left. Pure: the pool is passed in.
 */
final class RoomQuestionSelector
{
    private const int EASY = 1;

    private const int MEDIUM = 2;

    private const int HARD = 3;

    private const int MIXED_EASY_PERCENT = 40;

    private const int MIXED_MEDIUM_PERCENT = 40;

    /**
     * @param  list<PoolQuestion>  $pool
     * @param  list<string>  $played  The keys already played in this room.
     * @return list<PoolQuestion>
     *
     * @throws QuizRoomException (busy) when the pool cannot make the game
     */
    public function select(array $pool, RoomOptions $options, array $played): array
    {
        $targets = $this->targets($options->difficulty, $options->questionCount);
        $fresh = $this->byLevel($pool, $played, false);
        $used = $this->byLevel($pool, $played, true);

        $blocks = [];

        foreach ($targets as $level => $need) {
            $block = [];

            foreach ($this->nearestOrder($level) as $other) {
                $this->take($fresh, $other, $need, $block);
            }

            foreach ($this->nearestOrder($level) as $other) {
                $this->take($used, $other, $need, $block);
            }

            if (count($block) < $need) {
                throw QuizRoomException::busy();
            }

            $blocks[] = $block;
        }

        return array_merge(...$blocks);
    }

    /**
     * @return array<int, int> level => how many
     */
    private function targets(RoomDifficulty $difficulty, int $count): array
    {
        return match ($difficulty) {
            RoomDifficulty::Easy => [self::EASY => $count],
            RoomDifficulty::Medium => [self::MEDIUM => $count],
            RoomDifficulty::Hard => [self::HARD => $count],
            RoomDifficulty::Mixed => $this->mixedTargets($count),
        };
    }

    /**
     * Rounded half up for easy and medium; hard takes what is left, so the total is exact.
     *
     * @return array<int, int>
     */
    private function mixedTargets(int $count): array
    {
        $easy = intdiv($count * self::MIXED_EASY_PERCENT + 50, 100);
        $medium = intdiv($count * self::MIXED_MEDIUM_PERCENT + 50, 100);

        return [self::EASY => $easy, self::MEDIUM => $medium, self::HARD => $count - $easy - $medium];
    }

    /**
     * The questions of one kind (played or not), by level, shuffled.
     *
     * @param  list<PoolQuestion>  $pool
     * @param  list<string>  $played
     * @return array<int, list<PoolQuestion>>
     */
    private function byLevel(array $pool, array $played, bool $wasPlayed): array
    {
        $levels = [self::EASY => [], self::MEDIUM => [], self::HARD => []];

        foreach ($pool as $question) {
            if (in_array($question->key, $played, true) === $wasPlayed) {
                $levels[$question->difficulty][] = $question;
            }
        }

        foreach ($levels as $level => $list) {
            $levels[$level] = array_values(Arr::shuffle($list));
        }

        return $levels;
    }

    /**
     * The level itself, then the others by distance (the lower level first on a tie).
     *
     * @return list<int>
     */
    private function nearestOrder(int $level): array
    {
        $levels = [self::EASY, self::MEDIUM, self::HARD];
        usort($levels, static fn (int $a, int $b): int => [abs($a - $level), $a] <=> [abs($b - $level), $b]);

        return $levels;
    }

    /**
     * @param  array<int, list<PoolQuestion>>  $groups
     * @param  list<PoolQuestion>  $block
     */
    private function take(array &$groups, int $level, int $need, array &$block): void
    {
        while (count($block) < $need && isset($groups[$level]) && $groups[$level] !== []) {
            $block[] = array_shift($groups[$level]);
        }
    }
}
