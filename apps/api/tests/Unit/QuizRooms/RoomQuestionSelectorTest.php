<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Enums\RoomDifficulty;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Services\RoomQuestionSelector;
use Tests\Support\QuizRoomsFixture as F;

/*
| Choosing a game's questions (plan §2): the mixed split and its rounding, the fill from the nearest level, and not
| repeating what the room already played. Text is never changed, so the keys are checked, not the words.
*/

function levelsOf(array $questions): array
{
    return array_map(fn ($question) => $question->difficulty, $questions);
}

it('mixed splits 40 / 40 / 20 with exact rounding, easy first', function (int $count, array $expected): void {
    $picked = (new RoomQuestionSelector)->select(F::pool(40), F::options(['questionCount' => $count]), []);

    expect(levelsOf($picked))->toBe($expected);
})->with([
    [5, [1, 1, 2, 2, 3]],
    [10, [1, 1, 1, 1, 2, 2, 2, 2, 3, 3]],
    [20, [1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3]],
]);

it('a single difficulty asks only that level', function (RoomDifficulty $difficulty, int $level): void {
    $picked = (new RoomQuestionSelector)->select(F::pool(20), F::options(['difficulty' => $difficulty, 'questionCount' => 10]), []);

    expect(levelsOf($picked))->each->toBe($level)
        ->and($picked)->toHaveCount(10);
})->with([
    [RoomDifficulty::Easy, 1],
    [RoomDifficulty::Medium, 2],
    [RoomDifficulty::Hard, 3],
]);

it('a level short of questions is filled from the nearest level', function (): void {
    $pool = [];

    for ($i = 1; $i <= 3; $i++) {
        $pool[] = F::question(1, $i);
    }

    for ($i = 1; $i <= 10; $i++) {
        $pool[] = F::question(2, $i);
        $pool[] = F::question(3, $i);
    }

    $picked = (new RoomQuestionSelector)->select($pool, F::options(['difficulty' => RoomDifficulty::Easy, 'questionCount' => 5]), []);

    expect(levelsOf($picked))->toBe([1, 1, 1, 2, 2]);
});

it('a question played in this room is used only when no unplayed one is left', function (): void {
    $pool = F::pool(10);
    $played = array_map(fn ($question) => $question->key, array_slice(array_values(array_filter($pool, fn ($q) => $q->difficulty === 2)), 0, 4));

    $picked = (new RoomQuestionSelector)->select($pool, F::options(['difficulty' => RoomDifficulty::Medium, 'questionCount' => 6]), $played);

    expect(array_intersect($played, array_map(fn ($q) => $q->key, $picked)))->toBe([]);

    // Medium only, four of six played and nothing else in the pool: the played ones come back once the fresh two are used.
    $medium = array_values(array_filter(F::pool(10), fn ($q) => $q->difficulty === 2));
    $sixMedium = array_slice($medium, 0, 6);
    $playedSix = array_map(fn ($q) => $q->key, array_slice($sixMedium, 0, 4));
    $picked = (new RoomQuestionSelector)->select($sixMedium, F::options(['difficulty' => RoomDifficulty::Medium, 'questionCount' => 6]), $playedSix);

    expect($picked)->toHaveCount(6)
        ->and(count(array_intersect($playedSix, array_map(fn ($q) => $q->key, $picked))))->toBe(4);
});

it('the same question text and options come back exactly as the pool had them', function (): void {
    $pool = F::pool(10);
    $picked = (new RoomQuestionSelector)->select($pool, F::options(['questionCount' => 5]), []);

    $byKey = [];

    foreach ($pool as $question) {
        $byKey[$question->key] = $question;
    }

    foreach ($picked as $question) {
        expect($question->text)->toBe($byKey[$question->key]->text)
            ->and($question->options)->toBe($byKey[$question->key]->options);
    }
});

it('a pool too small for the game is refused as busy (503)', function (): void {
    $selector = new RoomQuestionSelector;

    expect(fn () => $selector->select(F::pool(1), F::options(['questionCount' => 10]), []))
        ->toThrow(QuizRoomException::class);
});
