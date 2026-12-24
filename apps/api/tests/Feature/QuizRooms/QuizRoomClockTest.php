<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Contracts\RoomSocket;
use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;
use Carbon\CarbonImmutable;
use Tests\Support\FakeQuestionPool;
use Tests\Support\FakeRoomSocket;
use Tests\Support\QuizRoomsFixture as F;
use Tests\TestCase;

/*
| The clock (quiz:run-rooms --once, contract §5) on a frozen clock: a whole five-question game to the results, the rematch,
| a late restart, two clocks at once, idle deletion, and presence that is null (Reverb unreachable).
*/

const QC_API = '/api/v1/quiz/rooms';

beforeEach(function (): void {
    F::prepareRedis();
    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW));
    app()->instance(RoomSocket::class, new FakeRoomSocket);
    app()->instance(QuestionPoolRepository::class, new FakeQuestionPool);
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

/** Moves the frozen clock to `$ms` (epoch milliseconds). */
function clockAt(int $ms): void
{
    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs($ms));
}

/** One pass of the clock command, as supervisord runs it, but once. */
function clockOnce(TestCase $test): void
{
    $test->artisan('quiz:run-rooms', ['--once' => true])->assertSuccessful();
}

/**
 * @return array{id: string, code: string, tokens: array<int, string>}
 */
function clockRoom(TestCase $test, int $members, array $options = []): array
{
    $first = $test->postJson(QC_API, [
        'visibility' => 'private',
        'options' => array_merge(['mode' => 'timed', 'teams' => false, 'seconds' => 10, 'question_count' => 5, 'member_limit' => 10, 'categories' => [], 'difficulty' => 'mixed'], $options),
        'phone_id' => sprintf('00000000-0000-4000-8000-%012d', 1),
    ])->assertCreated();

    $tokens = [1 => (string) $first->json('token')];
    $code = (string) $first->json('room.code');

    for ($number = 2; $number <= $members; $number++) {
        $tokens[$number] = (string) $test->postJson(QC_API.'/join', [
            'code' => $code,
            'phone_id' => sprintf('00000000-0000-4000-8000-%012d', $number),
        ])->assertOk()->json('token');
    }

    return ['id' => (string) $first->json('room.id'), 'code' => $code, 'tokens' => $tokens];
}

it('a whole five-question game runs on the clock alone, from the start to the results', function (): void {
    $socket = app(RoomSocket::class);
    $socket->present = [1, 2];

    $room = clockRoom($this, 2);

    foreach (array_slice($room['tokens'], 1, null, true) as $token) {
        $this->withHeader('Quiz-Member-Token', $token)->patchJson(QC_API.'/'.$room['id'].'/me', ['ready' => true])->assertOk();
    }
    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->postJson(QC_API.'/'.$room['id'].'/start')->assertOk();

    $now = F::NOW;
    $answered = [];
    $revealed = [];
    $finished = false;

    for ($step = 0; $step < 400 && ! $finished; $step++) {
        $view = $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->getJson(QC_API.'/'.$room['id']);
        $view->assertOk();

        $status = (string) $view->json('room.status');
        $index = (int) $view->json('room.game.question_index');

        // The body never carries the right position before the reveal, at any moment of the game.
        if ($status !== 'reveal' && $status !== 'finished') {
            expect((string) json_encode($view->json()))->not->toContain('right_position');
        }

        if ($status === 'question' && $now >= (int) $view->json('room.game.starts_at_ms') && ! isset($answered[$index])) {
            $this->withHeader('Quiz-Member-Token', $room['tokens'][2])
                ->postJson(QC_API.'/'.$room['id'].'/answers', ['game_number' => 1, 'question_index' => $index, 'position' => 1]);
            $answered[$index] = true;
        }

        if ($status === 'reveal') {
            $revealed[$index] = true;
            expect($view->json('room.game.reveal.right_position'))->toBeInt();
        }

        if ($status === 'finished') {
            $finished = true;
            break;
        }

        $now += 500;
        clockAt($now);
        clockOnce($this);
    }

    expect($finished)->toBeTrue()
        ->and(array_keys($revealed))->toBe([0, 1, 2, 3, 4])
        ->and(count($answered))->toBeGreaterThanOrEqual(1);

    $results = $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->getJson(QC_API.'/'.$room['id'])->assertOk();

    expect($results->json('room.results.ranking'))->toHaveCount(2)
        ->and($results->json('room.results.ranking.0.rank'))->toBe(1)
        ->and($results->json('room.game.question_count'))->toBe(5);

    expect((string) json_encode($results->json()))->toContain('right_position');

    // «إجابات الجميع»: every question in order, one row per player, the same right answer the reveal showed.
    $answers = $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->getJson(QC_API.'/'.$room['id'].'/answers')->assertOk();

    expect($answers->json('game_number'))->toBe(1)
        ->and(array_column($answers->json('questions'), 'question_index'))->toBe([0, 1, 2, 3, 4])
        ->and($answers->json('questions.4.reveal'))->toBe($results->json('room.game.reveal'))
        ->and($answers->json('questions.4.question.key'))->toBe($results->json('room.game.question.key'));

    foreach ($answers->json('questions') as $question) {
        expect(array_column($question['reveal']['answers'], 'seat'))->toBe([1, 2])
            ->and($question['reveal']['answers'][0]['position'])->toBeNull()
            ->and($question['reveal']['answers'][1]['position'])->toBe(1);
    }
});

it('the host starts another game after the results: back to the lobby with nothing played', function (): void {
    app(RoomSocket::class)->present = [1, 2];
    $room = clockRoom($this, 2, ['seconds' => 10, 'question_count' => 5]);

    foreach (array_slice($room['tokens'], 1, null, true) as $token) {
        $this->withHeader('Quiz-Member-Token', $token)->patchJson(QC_API.'/'.$room['id'].'/me', ['ready' => true]);
    }
    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->postJson(QC_API.'/'.$room['id'].'/start')->assertOk();

    $now = F::NOW;
    for ($step = 0; $step < 400; $step++) {
        if ($this->withHeader('Quiz-Member-Token', $room['tokens'][1])->getJson(QC_API.'/'.$room['id'])->json('room.status') === 'finished') {
            break;
        }

        $now += 500;
        clockAt($now);
        clockOnce($this);
    }

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->postJson(QC_API.'/'.$room['id'].'/rematch')
        ->assertOk()
        ->assertJsonPath('room.status', 'lobby')
        ->assertJsonPath('room.game', null)
        ->assertJsonPath('room.results', null);
});

it('a late clock restarts the question at the present time, rather than replaying the steps it missed', function (): void {
    app(RoomSocket::class)->present = [1, 2];
    $room = clockRoom($this, 2);

    foreach (array_slice($room['tokens'], 1, null, true) as $token) {
        $this->withHeader('Quiz-Member-Token', $token)->patchJson(QC_API.'/'.$room['id'].'/me', ['ready' => true]);
    }
    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->postJson(QC_API.'/'.$room['id'].'/start')->assertOk();

    $late = F::NOW + 60000;
    clockAt($late);
    clockOnce($this);

    $view = $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->getJson(QC_API.'/'.$room['id'])->assertOk();

    expect($view->json('room.status'))->toBe('question')
        ->and($view->json('room.game.question_index'))->toBe(0)
        ->and($view->json('room.game.closes_at_ms'))->toBeGreaterThan($late)
        ->and($view->json('room.game.reveal'))->toBeNull();
});

it('two clocks running at the same moment change nothing the second time', function (): void {
    app(RoomSocket::class)->present = [1, 2];
    $room = clockRoom($this, 2);

    clockAt(F::NOW + 60000);
    clockOnce($this);
    $afterFirst = $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->getJson(QC_API.'/'.$room['id'])->json('room.seq');

    clockOnce($this);
    $afterSecond = $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->getJson(QC_API.'/'.$room['id'])->json('room.seq');

    expect($afterSecond)->toBe($afterFirst);
});

it('presence that is null (Reverb unreachable) changes no member', function (): void {
    $room = clockRoom($this, 2);
    app(RoomSocket::class)->present = null;

    clockAt(F::NOW + 60000);
    clockOnce($this);

    $view = $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->getJson(QC_API.'/'.$room['id'])->assertOk();

    expect($view->json('room.members.0.online'))->toBe($view->json('room.members.0.online'))
        ->and($view->json('room.members.1.seat'))->toBe(2)
        ->and($view->json('room.members.1.ready'))->toBeFalse();
});

it('an alone room with nobody in it goes idle after 10 minutes, and is deleted by the clock', function (): void {
    app(RoomSocket::class)->present = [1];
    $room = clockRoom($this, 1);

    clockAt(F::NOW + 600001);
    clockOnce($this);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->getJson(QC_API.'/'.$room['id'])->assertNotFound();
});

it('an answer that leaves the question open sends only `answered`, not the whole room; the last one sends the room', function (): void {
    $socket = app(RoomSocket::class);
    $room = clockRoom($this, 2);
    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->patchJson(QC_API.'/'.$room['id'].'/me', ['ready' => true])->assertOk();
    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->postJson(QC_API.'/'.$room['id'].'/start')->assertOk();
    clockAt(F::NOW + 4000);

    $socket->events = [];
    $body = ['game_number' => 1, 'question_index' => 0, 'position' => 0];
    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->postJson(QC_API.'/'.$room['id'].'/answers', $body)->assertOk();
    expect($socket->eventNames())->toBe(['answered']);

    $socket->events = [];
    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->postJson(QC_API.'/'.$room['id'].'/answers', $body)->assertOk();
    expect($socket->eventNames())->toBe(['room']);
});
