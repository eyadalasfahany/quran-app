<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Data\MemberChanges;
use App\Domains\QuizRooms\Data\RoomOptions;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Enums\RoomMode;
use App\Domains\QuizRooms\Enums\RoomStatus;
use App\Domains\QuizRooms\Enums\RoomTeam;
use App\Domains\QuizRooms\Enums\RoomVisibility;
use Tests\Support\QuizRoomsFixture as F;

/*
| The game: start, the question clock, answers, scores, reveals, the ranking and winners, the late-clock restart,
| the rematch and the idempotent clock (contract §2, §5; plan §2).
*/

function gameWithRight(int $members, RoomOptions $options, int $now = F::NOW): RoomState
{
    return F::start(F::room($members, $options, RoomVisibility::Private, $now), $now);
}

it('starts at question 0, starts_at now + 3.5 s, closes after the question time, with the players of the start', function (): void {
    $room = gameWithRight(3, F::options(['seconds' => 15, 'questionCount' => 5]));

    expect($room->status)->toBe(RoomStatus::Question)
        ->and($room->game->number)->toBe(1)
        ->and($room->game->questionIndex)->toBe(0)
        ->and($room->game->startsAtMs)->toBe(F::NOW + 3500)
        ->and($room->game->closesAtMs)->toBe(F::NOW + 3500 + 15000)
        ->and($room->game->players)->toHaveCount(3)
        ->and($room->game->questions)->toHaveCount(5)
        ->and(count($room->playedKeys))->toBe(5);
});

it('keeps the right position in the room document and never in the public view fields', function (): void {
    $room = gameWithRight(2, F::options());
    $question = $room->game->questions[0];

    expect($question->rightPosition())->toBeInt()->toBeGreaterThanOrEqual(0)->toBeLessThanOrEqual(2)
        ->and($room->game->reveal)->toBeNull();
});

it('an answer counts from 300 ms before the start to the close plus the grace, with the time clamped', function (): void {
    $room = gameWithRight(2, F::options());
    $game = $room->game;
    $engine = F::engine();

    expect(F::errorCode(fn () => $engine->answer($room, 1, 1, 0, 0, $game->startsAtMs - 301)))->toBe('quiz_answer_closed');

    $engine->answer($room, 1, 1, 0, 0, $game->startsAtMs - 300);
    expect($game->answerBySeat(1)->answerMs)->toBe(0);

    $engine->answer($room, 2, 1, 0, 0, $game->startsAtMs + 2310);
    expect($game->answerBySeat(2)->answerMs)->toBe(2310);

    $late = gameWithRight(2, F::options());
    expect(F::errorCode(fn () => F::engine()->answer($late, 1, 1, 0, 0, $late->game->closesAtMs + 501)))->toBe('quiz_answer_closed');
});

it('clamps an answer time to the question length', function (): void {
    $room = gameWithRight(3, F::options(['seconds' => 10]));
    $game = $room->game;

    F::engine()->answer($room, 1, 1, 0, 0, $game->closesAtMs + 500);

    expect($game->answerBySeat(1)->answerMs)->toBe(10000);
});

it('a second answer by the same seat returns the first, unchanged', function (): void {
    $room = gameWithRight(3, F::options());
    $right = $room->game->currentQuestion()->rightPosition();
    $wrong = ($right + 1) % 3;

    F::engine()->answer($room, 1, 1, 0, $right, F::NOW + 4000);
    $again = F::engine()->answer($room, 1, 1, 0, $wrong, F::NOW + 4500);

    expect($again->position)->toBe($right)
        ->and($again->visible)->toBeFalse()
        ->and($room->game->answers)->toHaveCount(1);
});

it('an answer for another game or question is refused', function (): void {
    $room = gameWithRight(3, F::options());

    expect(F::errorCode(fn () => F::engine()->answer($room, 1, 2, 0, 0, F::NOW + 4000)))->toBe('quiz_answer_closed')
        ->and(F::errorCode(fn () => F::engine()->answer($room, 1, 1, 1, 0, F::NOW + 4000)))->toBe('quiz_answer_closed');
});

it('a seat that is not a player is refused', function (): void {
    // Nobody joins a game in progress, so a non-player is set up by taking seat 3 out of the game's player list.
    $room = gameWithRight(3, F::options());
    $room->game->players = array_values(array_filter($room->game->players, fn ($player) => $player->seat !== 3));

    expect(F::errorCode(fn () => F::engine()->answer($room, 3, 1, 0, 0, F::NOW + 4000)))->toBe('quiz_room_wrong_state');
});

it('timed scores every right answer only at the close, and the answer shows correct only after the reveal', function (): void {
    $room = gameWithRight(3, F::options(['mode' => RoomMode::Timed]));
    $right = $room->game->currentQuestion()->rightPosition();
    $wrong = ($right + 1) % 3;

    $first = F::engine()->answer($room, 1, 1, 0, $right, F::NOW + 4000);
    F::engine()->answer($room, 2, 1, 0, $wrong, F::NOW + 4000);

    expect($first->correct)->toBeNull()
        ->and(F::engine()->answerCorrect($room, 1))->toBeNull()
        ->and($room->game->playerBySeat(1)->score)->toBe(0);

    F::engine()->advance($room, $room->game->closesAtMs + 500, null);

    expect($room->status)->toBe(RoomStatus::Reveal)
        ->and($room->game->playerBySeat(1)->score)->toBe(1)
        ->and($room->game->playerBySeat(2)->score)->toBe(0)
        ->and($room->game->playerBySeat(3)->score)->toBe(0)
        ->and(F::engine()->answerCorrect($room, 1))->toBeTrue()
        ->and(F::engine()->answerCorrect($room, 2))->toBeFalse()
        ->and(F::engine()->answerCorrect($room, 3))->toBeNull();
});

it('the question closes at once when every online player has answered', function (): void {
    $room = gameWithRight(2, F::options());
    $right = $room->game->currentQuestion()->rightPosition();

    F::engine()->answer($room, 1, 1, 0, $right, F::NOW + 4000);
    expect($room->status)->toBe(RoomStatus::Question);

    $change = F::engine()->answer($room, 2, 1, 0, $right, F::NOW + 4100);

    expect($room->status)->toBe(RoomStatus::Reveal)
        ->and($change->visible)->toBeTrue()
        ->and($room->game->reveal->rows)->toHaveCount(2);
});

it('an offline player does not hold the question open; with nobody online it waits for the time', function (): void {
    $room = gameWithRight(3, F::options());
    $right = $room->game->currentQuestion()->rightPosition();

    // Seat 3's last request was at NOW: by 20 s it is outside the 15 s window and Reverb does not list it.
    F::engine()->setPresence($room, [1, 2], F::NOW + 20000);
    F::engine()->answer($room, 1, 1, 0, $right, F::NOW + 4000);
    F::engine()->answer($room, 2, 1, 0, $right, F::NOW + 4000);

    expect($room->status)->toBe(RoomStatus::Reveal);
});

it('fastest: the first right answer scores, closes the question at once, and a wrong one is locked out', function (): void {
    $room = gameWithRight(3, F::options(['mode' => RoomMode::Fastest]));
    $right = $room->game->currentQuestion()->rightPosition();
    $wrong = ($right + 1) % 3;

    $late = F::engine()->answer($room, 3, 1, 0, $wrong, F::NOW + 4000);
    expect($late->correct)->toBeFalse()
        ->and($room->status)->toBe(RoomStatus::Question);

    $winner = F::engine()->answer($room, 1, 1, 0, $right, F::NOW + 4500);

    expect($room->status)->toBe(RoomStatus::Reveal)
        ->and($winner->correct)->toBeTrue()
        ->and($room->game->playerBySeat(1)->score)->toBe(1)
        ->and($room->game->playerBySeat(3)->score)->toBe(0)
        ->and(array_map(fn ($row) => $row->scored, $room->game->reveal->rows))->toBe([true, false, false]);

    expect(F::errorCode(fn () => F::engine()->answer($room, 2, 1, 0, $right, F::NOW + 4600)))->toBe('quiz_answer_closed');
});

it('fastest: a player who answers wrong first is still in time for the right one, and only the first right answer scores', function (): void {
    $room = gameWithRight(3, F::options(['mode' => RoomMode::Fastest]));
    $right = $room->game->currentQuestion()->rightPosition();
    $wrong = ($right + 1) % 3;

    F::engine()->answer($room, 2, 1, 0, $wrong, F::NOW + 4000);
    F::engine()->answer($room, 1, 1, 0, $right, F::NOW + 4100);

    expect($room->game->playerBySeat(1)->score)->toBe(1)
        ->and($room->game->playerBySeat(2)->score)->toBe(0);
});

it('the clock closes the question at the close plus the grace and adds the full time to anyone unanswered', function (): void {
    $room = gameWithRight(2, F::options(['seconds' => 10]));
    $right = $room->game->currentQuestion()->rightPosition();
    F::engine()->answer($room, 1, 1, 0, $right, F::NOW + 4000);

    F::engine()->advance($room, $room->game->closesAtMs + 499, null);
    expect($room->status)->toBe(RoomStatus::Question);

    F::engine()->advance($room, $room->game->closesAtMs + 500, null);

    expect($room->status)->toBe(RoomStatus::Reveal)
        ->and($room->game->playerBySeat(1)->answerMs)->toBe(500)
        ->and($room->game->playerBySeat(2)->answerMs)->toBe(10000);
});

it('the reveal names the right position and gives a row for every player, with null for no answer', function (): void {
    $room = gameWithRight(2, F::options());
    $right = $room->game->currentQuestion()->rightPosition();
    F::engine()->answer($room, 1, 1, 0, $right, F::NOW + 4000);
    F::engine()->advance($room, $room->game->closesAtMs + 500, null);

    $reveal = $room->game->reveal;

    expect($reveal->rightPosition)->toBe($right)
        ->and($reveal->rows)->toHaveCount(2)
        ->and($reveal->rows[0]->position)->toBe($right)
        ->and($reveal->rows[0]->correct)->toBeTrue()
        ->and($reveal->rows[1]->position)->toBeNull()
        ->and($reveal->rows[1]->answerMs)->toBeNull()
        ->and($reveal->rows[1]->correct)->toBeFalse();
});

it('the next question starts 700 ms after the reveal and the reveal clears', function (): void {
    $room = gameWithRight(2, F::options());
    F::engine()->advance($room, $room->game->closesAtMs + 500, null);

    $reveal = $room->game->nextAtMs;
    expect($reveal)->toBe($room->game->closesAtMs + 500 + 4000);

    F::engine()->advance($room, $reveal, null);

    expect($room->status)->toBe(RoomStatus::Question)
        ->and($room->game->questionIndex)->toBe(1)
        ->and($room->game->startsAtMs)->toBe($reveal + 700)
        ->and($room->game->answers)->toBe([])
        ->and($room->game->reveal)->toBeNull();
});

it('a whole game of five questions ends in finished with results, and the scores sum to the answers', function (): void {
    $room = gameWithRight(3, F::options(['questionCount' => 5]));
    F::play($room, F::NOW);

    expect($room->status)->toBe(RoomStatus::Finished)
        ->and($room->game->questionIndex)->toBe(4)
        ->and($room->results)->not->toBeNull()
        ->and($room->results->winnerSeats)->toBe([1, 2, 3])
        ->and($room->results->ranking[0]->score)->toBe(5)
        ->and(F::engine()->answerCorrect($room, 1))->toBeTrue();
});

it('a clock that runs twice on the same time changes nothing the second time', function (): void {
    $room = gameWithRight(2, F::options());
    F::engine()->advance($room, $room->game->closesAtMs + 500, null);
    $once = json_encode($room->toStorage());

    F::engine()->advance($room, $room->game->closesAtMs + 500, null);

    expect(json_encode($room->toStorage()))->toBe($once);
});

it('a late clock restarts the open question: answers dropped, start in 2 s', function (): void {
    $room = gameWithRight(2, F::options(['seconds' => 10]));
    $right = $room->game->currentQuestion()->rightPosition();
    F::engine()->answer($room, 1, 1, 0, $right, F::NOW + 4000);
    $late = $room->game->closesAtMs + 500 + 3000 + 1;

    F::engine()->advance($room, $late, null);

    expect($room->status)->toBe(RoomStatus::Question)
        ->and($room->game->answers)->toBe([])
        ->and($room->game->startsAtMs)->toBe($late + 2000)
        ->and($room->game->closesAtMs)->toBe($late + 2000 + 10000)
        ->and($room->game->playerBySeat(1)->score)->toBe(0);
});

it('a late clock within the restart window still closes the question at once', function (): void {
    $room = gameWithRight(2, F::options());
    F::engine()->advance($room, $room->game->closesAtMs + 500 + 3000, null);

    expect($room->status)->toBe(RoomStatus::Reveal);
});

it('a player who leaves mid-game keeps their row in the ranking and no longer counts for everyone answered', function (): void {
    $room = gameWithRight(3, F::options(['questionCount' => 5]));
    $right = $room->game->currentQuestion()->rightPosition();
    F::engine()->answer($room, 1, 1, 0, $right, F::NOW + 4000);
    F::engine()->leave($room, 3, F::NOW + 4100);
    F::engine()->answer($room, 2, 1, 0, $right, F::NOW + 4200);

    expect($room->status)->toBe(RoomStatus::Reveal)
        ->and($room->game->playerBySeat(3))->not->toBeNull()
        ->and($room->game->reveal->rows)->toHaveCount(3);
});

it('ranks by score, then the lower total answer time, and ties share a rank', function (): void {
    $room = F::start(F::room(4, F::options(['questionCount' => 5])));

    F::finishWith($room, [1 => [5, 9000], 2 => [3, 4000], 3 => [3, 4000], 4 => [3, 7000]]);

    $ranking = $room->results->ranking;

    expect(array_map(fn ($row) => [$row->seat, $row->rank], $ranking))
        ->toBe([[1, 1], [2, 2], [3, 2], [4, 4]])
        ->and($room->results->winnerSeats)->toBe([1]);
});

it('nobody with a point means no winner', function (): void {
    $room = F::finishWith(F::start(F::room(2)), [1 => [0, 0], 2 => [0, 0]]);

    expect($room->results->winnerSeats)->toBe([])
        ->and($room->results->winningTeam)->toBeNull();
});

it('a team game: timed compares right answers per player exactly, and the winning team wins its players', function (): void {
    $room = F::start(F::room(4, F::options(['teams' => true, 'memberLimit' => 4, 'questionCount' => 5])));
    // Seats 1 and 3 are green, 2 and 4 gold. Green 4 right over 2 players, gold 3 right over 2 players: green wins.
    F::finishWith($room, [1 => [2, 8000], 3 => [2, 8000], 2 => [2, 9000], 4 => [1, 9000]]);

    expect($room->results->winningTeam)->toBe(RoomTeam::Green)
        ->and($room->results->winnerSeats)->toBe([1, 3])
        ->and($room->results->teamScores->green->points)->toBe(4)
        ->and($room->results->teamScores->green->percent)->toBe(40)
        ->and($room->results->teamScores->gold->percent)->toBe(30);
});

it('a team game with a tie on the share goes to the lower average answer time, and a full tie has no winner', function (): void {
    $tied = F::start(F::room(4, F::options(['teams' => true, 'memberLimit' => 4, 'questionCount' => 5])));
    F::finishWith($tied, [1 => [2, 8000], 3 => [2, 8000], 2 => [2, 9000], 4 => [2, 9000]]);

    expect($tied->results->winningTeam)->toBe(RoomTeam::Green);

    $even = F::start(F::room(4, F::options(['teams' => true, 'memberLimit' => 4, 'questionCount' => 5])));
    F::finishWith($even, [1 => [2, 8000], 3 => [2, 8000], 2 => [2, 8000], 4 => [2, 8000]]);

    expect($even->results->winningTeam)->toBeNull()
        ->and($even->results->winnerSeats)->toBe([]);
});

it('a team game in fastest compares points, then the average time', function (): void {
    $room = F::start(F::room(4, F::options(['teams' => true, 'memberLimit' => 4, 'mode' => RoomMode::Fastest, 'questionCount' => 5])));
    F::finishWith($room, [1 => [3, 5000], 3 => [0, 0], 2 => [1, 9000], 4 => [1, 9000]]);

    expect($room->results->winningTeam)->toBe(RoomTeam::Green)
        ->and($room->results->teamScores->green->points)->toBe(3);
});

it('the rematch returns to the lobby, clears the game and the ready, and keeps the room', function (): void {
    $room = F::finishWith(F::start(F::room(2)), [1 => [1, 0], 2 => [0, 0]]);

    F::engine()->rematch($room, 1, F::NOW + 999999);

    expect($room->status)->toBe(RoomStatus::Lobby)
        ->and($room->game)->toBeNull()
        ->and($room->results)->toBeNull()
        ->and($room->gamesPlayed)->toBe(1)
        ->and($room->members)->toHaveCount(2);

    expect(F::errorCode(fn () => F::engine()->rematch($room, 1, F::NOW)))->toBe('quiz_room_wrong_state');
});

it('a second game takes questions not yet played in this room', function (): void {
    $room = F::finishWith(F::start(F::room(2, F::options(['questionCount' => 5]))), [1 => [1, 0], 2 => [0, 0]]);
    $firstKeys = $room->playedKeys;

    F::engine()->rematch($room, 1, F::NOW);
    F::engine()->updateMember($room, 2, new MemberChanges(hasReady: true, ready: true), F::NOW);
    F::engine()->start($room, 1, F::NOW, F::pool());

    expect($room->game->number)->toBe(2)
        ->and(array_intersect($firstKeys, array_map(fn ($q) => $q->key, $room->game->questions)))->toBe([]);
});
