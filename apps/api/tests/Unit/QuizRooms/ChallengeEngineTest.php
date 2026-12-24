<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Data\ChallengeState;
use App\Domains\QuizRooms\Data\GameQuestion;
use App\Domains\QuizRooms\Enums\AttemptStatus;
use App\Domains\QuizRooms\Enums\RoomAvailability;
use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Services\ChallengeEngine;
use Tests\Support\QuizRoomsFixture as F;

/*
| The «تحدَّ صديقك» rules one by one (contract §6): each player's attempt on the server's clock, the misses, the grace, the
| limit, the ranking and the preview. Pure: no Redis, no HTTP.
*/

const CH_TTL_MS = 604800000;

function chEngine(): ChallengeEngine
{
    return new ChallengeEngine(F::timings());
}

/**
 * Ten placeholder questions: levels 1 to 3 in turn, the right position of question i is i mod 3.
 *
 * @return list<GameQuestion>
 */
function chQuestions(): array
{
    $questions = [];

    for ($index = 1; $index <= 10; $index++) {
        $questions[] = F::question(($index % 3) + 1, $index)->toGameQuestion();
    }

    return $questions;
}

function chCreate(int $now = F::NOW): ChallengeState
{
    return chEngine()->create('01jfxwtestchallenge000000001', '482916', str_repeat('b', 32), chQuestions(), 10, 10, F::join(1), $now, CH_TTL_MS);
}

/**
 * Plays one player's whole attempt: `$correct` right answers, each taking `$answerMs`, starting from `$at`.
 */
function chPlay(ChallengeState $state, int $seat, int $correct, int $answerMs, int $at): void
{
    $engine = chEngine();
    $engine->next($state, $seat, $at);

    for ($index = 0; $index < 10; $index++) {
        $player = $state->playerBySeat($seat);
        $right = $state->questions[$index]->rightPosition();
        $position = $index < $correct ? $right : ($right + 1) % 3;
        $engine->answer($state, $seat, $index, $position, $player->startsAtMs + $answerMs);

        if ($index < 9) {
            $engine->next($state, $seat, $player->startsAtMs + $answerMs + 1);
        }
    }
}

it('the creator is on the first question at once, which opens 700 ms later and runs ten seconds', function (): void {
    $state = chCreate();
    $attempt = chEngine()->attempt($state, 1, F::NOW);

    expect($attempt->status)->toBe(AttemptStatus::Question)
        ->and($attempt->questionIndex)->toBe(0)
        ->and($attempt->startsAtMs)->toBe(F::NOW + 700)
        ->and($attempt->closesAtMs)->toBe(F::NOW + 10700)
        ->and($attempt->question?->key)->toBe($state->questions[0]->key)
        ->and($attempt->reveal)->toBeNull()
        ->and(count($state->questions))->toBe(10);
});

it('a joiner is ready and not started: no question and no times', function (): void {
    $state = chCreate();
    chEngine()->join($state, F::join(2), F::NOW);

    $attempt = chEngine()->attempt($state, 2, F::NOW);

    expect($attempt->status)->toBe(AttemptStatus::Ready)
        ->and($attempt->questionIndex)->toBe(0)
        ->and($attempt->startsAtMs)->toBe(0)
        ->and($attempt->closesAtMs)->toBe(0)
        ->and($attempt->question)->toBeNull();
});

it('a new phone gets the next seat, a free icon and a name cut to the name length', function (): void {
    $state = chCreate();
    $seat = chEngine()->join($state, F::join(2, null, "   \u{0639}\u{0645}\u{0631}\t\n"), F::NOW);
    $seat3 = chEngine()->join($state, F::join(3, null, str_repeat('x', 30)), F::NOW);

    expect($seat)->toBe(2)
        ->and($state->playerBySeat(2)->icon)->toBe(RoomIcon::Star)
        ->and($state->playerBySeat(2)->name)->toBe("\u{0639}\u{0645}\u{0631}")
        ->and($seat3)->toBe(3)
        ->and(mb_strlen((string) $state->playerBySeat(3)->name))->toBe(20);
});

it('a requested icon that is taken gives the next free one', function (): void {
    $state = chCreate();
    chEngine()->join($state, F::join(2, RoomIcon::Crescent), F::NOW);

    expect($state->playerBySeat(2)->icon)->toBe(RoomIcon::Star);
});

it('the same phone joins again and gets its seat back with a new token; the old token stops working', function (): void {
    $state = chCreate();
    $first = F::join(2);
    chEngine()->join($state, $first, F::NOW);

    $again = F::join(2);
    $seat = chEngine()->join($state, $again, F::NOW + 5000);

    expect($seat)->toBe(2)
        ->and(count($state->players))->toBe(2)
        ->and($state->playerByTokenHash($again->tokenHash)?->seat)->toBe(2)
        ->and($state->playerByTokenHash($first->tokenHash))->toBeNull();
});

it('the eleventh player is refused, and a phone already in a full challenge still gets its attempt back', function (): void {
    $state = chCreate();

    for ($number = 2; $number <= 10; $number++) {
        chEngine()->join($state, F::join($number), F::NOW);
    }

    expect(F::errorCode(fn () => chEngine()->join($state, F::join(11), F::NOW)))->toBe('quiz_challenge_full')
        ->and(chEngine()->preview($state)->state)->toBe(RoomAvailability::Full);

    chEngine()->join($state, F::join(4), F::NOW);

    expect(count($state->players))->toBe(10);
});

it('a repeated next returns the open question unchanged', function (): void {
    $state = chCreate();
    $engine = chEngine();

    $engine->next($state, 1, F::NOW + 100);
    $attempt = $engine->attempt($state, 1, F::NOW + 100);

    expect($state->playerBySeat(1)->started)->toBe(1)
        ->and($attempt->startsAtMs)->toBe(F::NOW + 700);
});

it('a right answer scores, counts the time from the start, and shows the reveal', function (): void {
    $state = chCreate();
    $right = $state->questions[0]->rightPosition();

    chEngine()->answer($state, 1, 0, $right, F::NOW + 700 + 1500);
    $attempt = chEngine()->attempt($state, 1, F::NOW + 2200);

    expect($attempt->status)->toBe(AttemptStatus::Reveal)
        ->and($attempt->score)->toBe(1)
        ->and($attempt->answerMs)->toBe(1500)
        ->and($attempt->reveal?->rightPosition)->toBe($right)
        ->and($attempt->reveal?->position)->toBe($right)
        ->and($attempt->reveal?->correct)->toBeTrue()
        ->and($attempt->question?->key)->toBe($state->questions[0]->key);
});

it('a wrong answer scores nothing and keeps its own time', function (): void {
    $state = chCreate();
    $wrong = ($state->questions[0]->rightPosition() + 1) % 3;

    chEngine()->answer($state, 1, 0, $wrong, F::NOW + 700 + 2000);
    $attempt = chEngine()->attempt($state, 1, F::NOW + 2700);

    expect($attempt->score)->toBe(0)
        ->and($attempt->answerMs)->toBe(2000)
        ->and($attempt->reveal?->correct)->toBeFalse();
});

it('an answer with no position is a miss with the full time', function (): void {
    $state = chCreate();

    chEngine()->answer($state, 1, 0, null, F::NOW + 1000);
    $attempt = chEngine()->attempt($state, 1, F::NOW + 1000);

    expect($attempt->answerMs)->toBe(10000)
        ->and($attempt->score)->toBe(0)
        ->and($attempt->reveal?->position)->toBeNull()
        ->and($attempt->reveal?->correct)->toBeFalse();
});

it('an answer that arrives within the grace after the close counts, with the full time', function (): void {
    $state = chCreate();
    $right = $state->questions[0]->rightPosition();

    chEngine()->answer($state, 1, 0, $right, F::NOW + 10700 + 300);
    $attempt = chEngine()->attempt($state, 1, F::NOW + 11000);

    expect($attempt->score)->toBe(1)
        ->and($attempt->answerMs)->toBe(10000)
        ->and($attempt->reveal?->correct)->toBeTrue();
});

it('an answer after the grace is refused as quiz_answer_closed', function (): void {
    $state = chCreate();

    expect(F::errorCode(fn () => chEngine()->answer($state, 1, 0, 0, F::NOW + 10700 + 501)))->toBe('quiz_answer_closed')
        ->and($state->playerBySeat(1)->answers)->toBe([]);
});

it('an answer before the question opens, beyond the early window, is refused; inside it is taken', function (): void {
    $state = chCreate();

    expect(F::errorCode(fn () => chEngine()->answer($state, 1, 0, 0, F::NOW + 399)))->toBe('quiz_answer_closed');

    chEngine()->answer($state, 1, 0, 0, F::NOW + 400);

    expect($state->playerBySeat(1)->answers[0]->answerMs)->toBe(0);
});

it('an answer to a question that is not the open one, or before any question started, is refused', function (): void {
    $state = chCreate();
    chEngine()->join($state, F::join(2), F::NOW);

    expect(F::errorCode(fn () => chEngine()->answer($state, 1, 1, 0, F::NOW + 1000)))->toBe('quiz_answer_closed')
        ->and(F::errorCode(fn () => chEngine()->answer($state, 2, 0, 0, F::NOW + 1000)))->toBe('quiz_answer_closed');
});

it('the first answer stands: a second answer to the same question changes nothing', function (): void {
    $state = chCreate();
    $right = $state->questions[0]->rightPosition();
    $wrong = ($right + 1) % 3;

    chEngine()->answer($state, 1, 0, $right, F::NOW + 1000);
    chEngine()->answer($state, 1, 0, $wrong, F::NOW + 2000);

    expect($state->playerBySeat(1)->answers)->toHaveCount(1)
        ->and($state->playerBySeat(1)->answers[0]->correct)->toBeTrue();
});

it('a question whose time passed without an answer is a miss once the grace has passed, not before', function (): void {
    $state = chCreate();
    $engine = chEngine();

    $engine->settle($state, F::NOW + 10700 + 500);
    expect($state->playerBySeat(1)->answers)->toBe([]);

    $engine->settle($state, F::NOW + 10700 + 501);
    expect($state->playerBySeat(1)->answers)->toHaveCount(1)
        ->and($state->playerBySeat(1)->answers[0]->position)->toBeNull()
        ->and($state->playerBySeat(1)->answers[0]->answerMs)->toBe(10000);
});

it('next after a timed-out question starts the next one and keeps the miss', function (): void {
    $state = chCreate();
    $now = F::NOW + 12000;

    chEngine()->next($state, 1, $now);
    $attempt = chEngine()->attempt($state, 1, $now);

    expect($state->playerBySeat(1)->started)->toBe(2)
        ->and($state->playerBySeat(1)->answers)->toHaveCount(1)
        ->and($attempt->questionIndex)->toBe(1)
        ->and($attempt->startsAtMs)->toBe($now + 700)
        ->and($attempt->status)->toBe(AttemptStatus::Question);
});

it('a player who answers all ten is finished: the last question and its reveal, the score and the total time', function (): void {
    $state = chCreate();
    chPlay($state, 1, 10, 1000, F::NOW);

    $attempt = chEngine()->attempt($state, 1, F::NOW + 99999);

    expect($attempt->status)->toBe(AttemptStatus::Finished)
        ->and($attempt->score)->toBe(10)
        ->and($attempt->answerMs)->toBe(10000)
        ->and($attempt->question?->key)->toBe($state->questions[9]->key)
        ->and($attempt->reveal?->correct)->toBeTrue();

    chEngine()->next($state, 1, F::NOW + 100000);

    expect($state->playerBySeat(1)->started)->toBe(10);
});

it('the ranking is null until the viewer has finished, then lists the finished players only, best first, ties sharing a rank', function (): void {
    $state = chCreate();
    $engine = chEngine();

    foreach ([2, 3, 4, 5] as $number) {
        $engine->join($state, F::join($number), F::NOW);
    }

    chPlay($state, 1, 10, 1000, F::NOW);
    chPlay($state, 2, 10, 2000, F::NOW);
    chPlay($state, 3, 10, 2000, F::NOW);
    chPlay($state, 5, 5, 1000, F::NOW);

    expect($engine->ranking($state, 4))->toBeNull();

    $ranking = $engine->ranking($state, 1);

    expect(array_map(static fn ($row): array => [$row->rank, $row->seat, $row->score], $ranking))
        ->toBe([[1, 1, 10], [2, 2, 10], [2, 3, 10], [4, 5, 5]]);
});

it('the preview shows the host, the counts and open, and full at the limit', function (): void {
    $state = chCreate();

    $preview = chEngine()->preview($state);

    expect($preview->hostIcon)->toBe(RoomIcon::Crescent)
        ->and($preview->playerCount)->toBe(1)
        ->and($preview->playerLimit)->toBe(10)
        ->and($preview->questionCount)->toBe(10)
        ->and($preview->seconds)->toBe(10)
        ->and($preview->state)->toBe(RoomAvailability::Open);
});
