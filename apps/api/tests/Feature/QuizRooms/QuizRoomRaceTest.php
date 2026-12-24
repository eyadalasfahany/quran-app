<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Contracts\RoomSocket;
use App\Domains\QuizRooms\Data\RoomChange;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;
use App\Domains\QuizRooms\Repositories\Contracts\RoomRepository;
use Carbon\CarbonImmutable;
use Tests\Support\FakeQuestionPool;
use Tests\Support\FakeRoomSocket;
use Tests\Support\QuizRoomsFixture as F;
use Tests\Support\RacingRoomRepository;

/*
| Two answers at the same moment (contract §4): the first write loses its compare-and-set and retries on the state the
| other left, so exactly one of two first answers scores in fastest mode. Also the leak check across the whole game's events.
*/

const QR_RACE_API = '/api/v1/quiz/rooms';

beforeEach(function (): void {
    F::prepareRedis();
    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW));
    app()->instance(RoomSocket::class, new FakeRoomSocket);
    app()->instance(QuestionPoolRepository::class, new FakeQuestionPool);
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

it('of two first answers that collide, exactly one scores; the one that landed first is the one', function (): void {
    $socket = app(RoomSocket::class);
    $socket->present = range(1, 10);

    $first = $this->postJson(QR_RACE_API, [
        'visibility' => 'private',
        'options' => ['mode' => 'fastest', 'teams' => false, 'seconds' => 10, 'question_count' => 5, 'member_limit' => 10, 'categories' => [], 'difficulty' => 'mixed'],
        'phone_id' => sprintf('00000000-0000-4000-8000-%012d', 1),
    ])->assertCreated();

    $id = (string) $first->json('room.id');
    $code = (string) $first->json('room.code');
    $tokens = [1 => (string) $first->json('token')];

    for ($number = 2; $number <= 10; $number++) {
        $tokens[$number] = (string) $this->postJson(QR_RACE_API.'/join', [
            'code' => $code,
            'phone_id' => sprintf('00000000-0000-4000-8000-%012d', $number),
        ])->assertOk()->json('token');
    }

    foreach (array_slice($tokens, 1, null, true) as $token) {
        $this->withHeader('Quiz-Member-Token', $token)->patchJson(QR_RACE_API.'/'.$id.'/me', ['ready' => true])->assertOk();
    }
    $this->withHeader('Quiz-Member-Token', $tokens[1])->postJson(QR_RACE_API.'/'.$id.'/start')->assertOk();

    $view = $this->withHeader('Quiz-Member-Token', $tokens[1])->getJson(QR_RACE_API.'/'.$id)->assertOk();
    $right = FakeQuestionPool::rightPositionOf((string) $view->json('room.game.question.key'));

    // Seat 3 is the competitor: its write lands while seat 2's write is still between read and compare-and-set.
    $racing = new RacingRoomRepository(app(RoomRepository::class));
    app()->instance(RoomRepository::class, $racing);

    $engine = F::engine();
    $now = F::NOW + 4000;

    // Seat 3's correct answer lands between seat 2's read and compare-and-set. In fastest mode the first correct answer
    // closes the question, so seat 2's retry sees the reveal and is refused (quiz_answer_closed).
    $racing->race = function (RoomRepository $inner) use ($engine, $id, $right, $now): void {
        $inner->mutate(
            $id,
            fn (RoomState $state): RoomChange => $engine->answer($state, 3, 1, 0, $right, $now),
            fn (RoomState $state): int => $engine->nextDueAt($state, $now),
        );
    };

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs($now));

    $this->withHeader('Quiz-Member-Token', $tokens[2])
        ->postJson(QR_RACE_API.'/'.$id.'/answers', ['game_number' => 1, 'question_index' => 0, 'position' => $right])
        ->assertConflict()
        ->assertJsonPath('code', 'quiz_answer_closed');

    expect($racing->races)->toBe(1);

    for ($number = 4; $number <= 10; $number++) {
        $this->withHeader('Quiz-Member-Token', $tokens[$number])
            ->postJson(QR_RACE_API.'/'.$id.'/answers', ['game_number' => 1, 'question_index' => 0, 'position' => $right])
            ->assertConflict()
            ->assertJsonPath('code', 'quiz_answer_closed');
    }

    // Read at the moment of the race: the reveal lasts four seconds, and the clock would move on after it.
    $reveal = $this->withHeader('Quiz-Member-Token', $tokens[1])->getJson(QR_RACE_API.'/'.$id)->assertOk();
    $scored = collect($reveal->json('room.game.reveal.answers'))->where('scored', true)->pluck('seat')->values()->all();

    expect($reveal->json('room.status'))->toBe('reveal')
        ->and($scored)->toBe([3]);
});

it('before the reveal, no socket event carries the right position: every event of the game is searched', function (): void {
    $socket = app(RoomSocket::class);
    $socket->present = [1, 2];

    $created = $this->postJson(QR_RACE_API, [
        'visibility' => 'private',
        'options' => ['mode' => 'timed', 'teams' => false, 'seconds' => 10, 'question_count' => 5, 'member_limit' => 10, 'categories' => [], 'difficulty' => 'mixed'],
        'phone_id' => sprintf('00000000-0000-4000-8000-%012d', 1),
    ])->assertCreated();

    $id = (string) $created->json('room.id');
    $tokens = [1 => (string) $created->json('token')];
    $tokens[2] = (string) $this->postJson(QR_RACE_API.'/join', ['code' => $created->json('room.code'), 'phone_id' => sprintf('00000000-0000-4000-8000-%012d', 2)])->json('token');

    foreach ($tokens as $token) {
        $this->withHeader('Quiz-Member-Token', $token)->patchJson(QR_RACE_API.'/'.$id.'/me', ['ready' => true]);
    }
    $this->withHeader('Quiz-Member-Token', $tokens[1])->postJson(QR_RACE_API.'/'.$id.'/start')->assertOk();

    $now = F::NOW;
    $revealSeen = false;

    for ($step = 0; $step < 400; $step++) {
        $view = $this->withHeader('Quiz-Member-Token', $tokens[2])->getJson(QR_RACE_API.'/'.$id)->assertOk();

        if (in_array($view->json('room.status'), ['reveal', 'finished'], true)) {
            $revealSeen = true;
            break;
        }

        $this->withHeader('Quiz-Member-Token', $tokens[2])->postJson(QR_RACE_API.'/'.$id.'/answers', ['game_number' => 1, 'question_index' => 0, 'position' => 0]);

        $now += 500;
        CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs($now));
        $this->artisan('quiz:run-rooms', ['--once' => true])->assertSuccessful();
    }

    expect($revealSeen)->toBeTrue();

    $beforeReveal = array_filter($socket->events, static fn (array $event): bool => ! str_contains((string) json_encode($event['payload']), '"reveal":{'));

    expect($beforeReveal)->not->toBeEmpty();

    foreach ($beforeReveal as $event) {
        expect((string) json_encode($event['payload']))->not->toContain('right_position');
    }

    expect((string) json_encode($socket->events))->toContain('right_position');
});
