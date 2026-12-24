<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Contracts\RoomSocket;
use App\Domains\QuizRooms\Data\ChallengeState;
use App\Domains\QuizRooms\Repositories\Contracts\ChallengeRepository;
use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;
use App\Domains\QuizRooms\Services\ChallengeEngine;
use Carbon\CarbonImmutable;
use Illuminate\Testing\TestResponse;
use Tests\Support\FakeQuestionPool;
use Tests\Support\FakeRoomSocket;
use Tests\Support\QuizRoomsFixture as F;
use Tests\Support\RacingChallengeRepository;
use Tests\TestCase;

/*
| Every «تحدَّ صديقك» endpoint and its errors, the leak check over whole bodies, two answers in parallel, the resume after the
| time passed, the eleventh player, the expired code, the preview of both kinds and the room join with a challenge code
| (contract §3, §6). The rules themselves are in Unit/QuizRooms/ChallengeEngineTest.php.
*/

const CH_API = '/api/v1/quiz/challenges';

const CH_ROOMS_API = '/api/v1/quiz/rooms';

const CH_WEEK_MS = 604800000;

beforeEach(function (): void {
    F::prepareRedis();
    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW));
    app()->instance(RoomSocket::class, new FakeRoomSocket);
    app()->instance(QuestionPoolRepository::class, new FakeQuestionPool);
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

function chfPhone(int $number): string
{
    return sprintf('00000000-0000-4000-8000-%012d', $number);
}

/**
 * @param  array<string, mixed>  $body
 */
function chfCreate(TestCase $test, array $body = [], int $number = 1): TestResponse
{
    return $test->postJson(CH_API, array_merge(['phone_id' => chfPhone($number)], $body));
}

function chfJoin(TestCase $test, string $key, int $number, string $field = 'code'): TestResponse
{
    return $test->postJson(CH_API.'/join', [$field => $key, 'phone_id' => chfPhone($number)]);
}

/**
 * A room's code, made by the rooms endpoint (for the cross-kind tests).
 */
function chfRoomCode(TestCase $test): string
{
    $response = $test->postJson(CH_ROOMS_API, [
        'visibility' => 'private',
        'options' => ['mode' => 'timed', 'teams' => false, 'seconds' => 10, 'question_count' => 5, 'member_limit' => 10, 'categories' => [], 'difficulty' => 'mixed'],
        'phone_id' => chfPhone(90),
    ])->assertCreated();

    return (string) $response->json('room.code');
}

/**
 * The question's right position, from the fixture's own rule (the key is what the attempt shows).
 *
 * @param  array<string, mixed>  $json
 */
function chfRightOf(array $json): int
{
    return FakeQuestionPool::rightPositionOf((string) $json['attempt']['question']['key']);
}

function chfEngine(): ChallengeEngine
{
    return new ChallengeEngine(F::timings());
}

it('creates a challenge: a six-digit code, the creator on question one at once, and no right answer sent', function (): void {
    $response = chfCreate($this)->assertCreated();

    expect((string) $response->json('challenge.code'))->toMatch('/\A\d{6}\z/')
        ->and($response->json('challenge.player_count'))->toBe(1)
        ->and($response->json('challenge.player_limit'))->toBe(10)
        ->and($response->json('challenge.question_count'))->toBe(10)
        ->and($response->json('challenge.seconds'))->toBe(10)
        ->and($response->json('challenge.expires_at_ms'))->toBe(F::NOW + CH_WEEK_MS)
        ->and($response->json('challenge.host.name'))->toBeNull()
        ->and($response->json('token'))->toMatch('/\A[0-9a-f]{64}\z/')
        ->and($response->json('server_time_ms'))->toBe(F::NOW)
        ->and($response->json('attempt.seat'))->toBe(1)
        ->and($response->json('attempt.status'))->toBe('question')
        ->and($response->json('attempt.question_index'))->toBe(0)
        ->and($response->json('attempt.starts_at_ms'))->toBe(F::NOW + 700)
        ->and($response->json('attempt.closes_at_ms'))->toBe(F::NOW + 10700)
        ->and($response->json('attempt.reveal'))->toBeNull()
        ->and($response->json('ranking'))->toBeNull()
        ->and($response->getContent())->not->toContain('is_right')
        ->and($response->getContent())->not->toContain('right_position');
});

it('a creator may give an icon and a name, which the host shows', function (): void {
    $response = chfCreate($this, ['icon' => 'star', 'name' => 'FIXTURE host'])->assertCreated();

    expect($response->json('challenge.host.icon'))->toBe('star')
        ->and($response->json('challenge.host.name'))->toBe('FIXTURE host');
});

it('a create with no phone id, or an unknown icon, is refused as a validation problem', function (): void {
    $this->postJson(CH_API, ['icon' => 'star'])->assertUnprocessable();
    chfCreate($this, ['icon' => 'no-such-icon'])->assertUnprocessable();
});

it('a challenge over its open cap answers quiz_rooms_busy (503), and a room is not counted against it', function (): void {
    config(['quiz_rooms.challenges.max_open' => 1]);

    chfCreate($this)->assertCreated();

    chfCreate($this, [], 2)->assertStatus(503)->assertJsonPath('code', 'quiz_rooms_busy');

    expect(chfRoomCode($this))->toBeString();
});

it('joins by code and by invite key, and the joiner is ready, not started', function (): void {
    $created = chfCreate($this)->assertCreated();

    $byCode = chfJoin($this, (string) $created->json('challenge.code'), 2)->assertOk();
    $byKey = chfJoin($this, (string) $created->json('challenge.invite_key'), 3, 'invite_key')->assertOk();

    expect($byCode->json('token'))->toMatch('/\A[0-9a-f]{64}\z/')
        ->and($byCode->json('attempt.seat'))->toBe(2)
        ->and($byCode->json('attempt.status'))->toBe('ready')
        ->and($byCode->json('attempt.starts_at_ms'))->toBe(0)
        ->and($byCode->json('attempt.closes_at_ms'))->toBe(0)
        ->and($byCode->json('attempt.question'))->toBeNull()
        ->and($byCode->json('challenge.player_count'))->toBe(2)
        ->and($byKey->json('challenge.player_count'))->toBe(3);
});

it('a join with an unknown code, or a room code, answers quiz_challenge_not_found', function (): void {
    $created = chfCreate($this)->assertCreated();
    $roomCode = chfRoomCode($this);

    chfJoin($this, '000000', 2)->assertNotFound()->assertJsonPath('code', 'quiz_challenge_not_found');
    chfJoin($this, $roomCode, 2)->assertNotFound()->assertJsonPath('code', 'quiz_challenge_not_found');
    chfJoin($this, str_repeat('0', 32), 2, 'invite_key')->assertNotFound()->assertJsonPath('code', 'quiz_challenge_not_found');

    expect($created->json('challenge.code'))->not->toBe($roomCode);
});

it('a join needs exactly one of code and invite key', function (): void {
    $created = chfCreate($this)->assertCreated();

    $this->postJson(CH_API.'/join', ['phone_id' => chfPhone(2)])->assertUnprocessable();
    $this->postJson(CH_API.'/join', [
        'code' => $created->json('challenge.code'),
        'invite_key' => $created->json('challenge.invite_key'),
        'phone_id' => chfPhone(2),
    ])->assertUnprocessable();
});

it('a room join with a challenge code answers quiz_room_not_found, and the room preview answers the challenge', function (): void {
    $created = chfCreate($this)->assertCreated();
    $code = (string) $created->json('challenge.code');

    $this->postJson(CH_ROOMS_API.'/join', ['code' => $code, 'phone_id' => chfPhone(2)])
        ->assertNotFound()
        ->assertJsonPath('code', 'quiz_room_not_found');

    $byCode = $this->postJson(CH_ROOMS_API.'/preview', ['code' => $code])->assertOk();
    $byKey = $this->postJson(CH_ROOMS_API.'/preview', ['invite_key' => $created->json('challenge.invite_key')])->assertOk();

    expect($byCode->json('kind'))->toBe('challenge')
        ->and($byCode->json('room'))->toBeNull()
        ->and($byCode->json('challenge.id'))->toBe($created->json('challenge.id'))
        ->and($byCode->json('challenge.host.name'))->toBeNull()
        ->and($byCode->json('challenge.player_count'))->toBe(1)
        ->and($byCode->json('challenge.player_limit'))->toBe(10)
        ->and($byCode->json('challenge.question_count'))->toBe(10)
        ->and($byCode->json('challenge.seconds'))->toBe(10)
        ->and($byCode->json('challenge.state'))->toBe('open')
        ->and($byKey->json('kind'))->toBe('challenge')
        ->and($byKey->json('challenge.id'))->toBe($created->json('challenge.id'));
});

it('a preview by a challenge id is not found, and a room preview by code is still a room', function (): void {
    $created = chfCreate($this)->assertCreated();
    $roomCode = chfRoomCode($this);

    $this->postJson(CH_ROOMS_API.'/preview', ['room_id' => $created->json('challenge.id')])
        ->assertNotFound()
        ->assertJsonPath('code', 'quiz_room_not_found');

    $this->postJson(CH_ROOMS_API.'/preview', ['code' => $roomCode])
        ->assertOk()
        ->assertJsonPath('kind', 'room')
        ->assertJsonPath('challenge', null);
});

it('a preview of an unknown code or key is quiz_room_not_found', function (): void {
    $this->postJson(CH_ROOMS_API.'/preview', ['code' => '111111'])->assertNotFound()->assertJsonPath('code', 'quiz_room_not_found');
    $this->postJson(CH_ROOMS_API.'/preview', ['invite_key' => str_repeat('c', 32)])->assertNotFound()->assertJsonPath('code', 'quiz_room_not_found');
});

it('a view needs the member token: none or a wrong one is quiz_room_member_required; the creator sees the attempt, with no token', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');

    $this->getJson(CH_API.'/'.$id)->assertUnauthorized()->assertJsonPath('code', 'quiz_room_member_required');
    $this->withHeader('Quiz-Member-Token', str_repeat('e', 64))->getJson(CH_API.'/'.$id)
        ->assertUnauthorized()->assertJsonPath('code', 'quiz_room_member_required');

    $view = $this->withHeader('Quiz-Member-Token', $token)->getJson(CH_API.'/'.$id)->assertOk();

    expect($view->json('token'))->toBeNull()
        ->and($view->json('attempt.status'))->toBe('question');
});

it('a joiner gets its attempt back with a new token; the old token stops working', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $code = (string) $created->json('challenge.code');

    $first = chfJoin($this, $code, 2)->assertOk();
    $again = chfJoin($this, $code, 2)->assertOk();

    expect($again->json('token'))->not->toBe($first->json('token'))
        ->and($again->json('challenge.player_count'))->toBe(2);

    $this->withHeader('Quiz-Member-Token', (string) $first->json('token'))->getJson(CH_API.'/'.$id)
        ->assertUnauthorized()->assertJsonPath('code', 'quiz_room_member_required');
    $this->withHeader('Quiz-Member-Token', (string) $again->json('token'))->getJson(CH_API.'/'.$id)->assertOk();
});

it('next starts the joiner’s first question at 700 ms; a repeated next returns that question with its first times', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $joined = chfJoin($this, (string) $created->json('challenge.code'), 2)->assertOk();
    $token = (string) $joined->json('token');

    $this->withHeader('Quiz-Member-Token', $token)->postJson(CH_API.'/'.$id.'/next')->assertOk()
        ->assertJsonPath('attempt.status', 'question')
        ->assertJsonPath('attempt.starts_at_ms', F::NOW + 700);

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW + 100));

    $this->withHeader('Quiz-Member-Token', $token)->postJson(CH_API.'/'.$id.'/next')->assertOk()
        ->assertJsonPath('attempt.starts_at_ms', F::NOW + 700)
        ->assertJsonPath('attempt.question_index', 0);

    $this->flushHeaders();
    $this->postJson(CH_API.'/'.$id.'/next')->assertUnauthorized();
});

it('a right answer comes back with its reveal at once; a repeated answer returns the first one unchanged', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');
    $right = chfRightOf($created->json());

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW + 1700));

    $answered = $this->withHeader('Quiz-Member-Token', $token)
        ->postJson(CH_API.'/'.$id.'/answers', ['question_index' => 0, 'position' => $right])
        ->assertOk();

    expect($answered->json('attempt.status'))->toBe('reveal')
        ->and($answered->json('attempt.score'))->toBe(1)
        ->and($answered->json('attempt.answer_ms'))->toBe(1000)
        ->and($answered->json('attempt.reveal'))->toBe(['right_position' => $right, 'position' => $right, 'correct' => true])
        ->and($answered->json('attempt.question.key'))->toBe($created->json('attempt.question.key'));

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW + 1900));

    $repeated = $this->withHeader('Quiz-Member-Token', $token)
        ->postJson(CH_API.'/'.$id.'/answers', ['question_index' => 0, 'position' => ($right + 1) % 3])
        ->assertOk();

    expect($repeated->json('attempt'))->toBe($answered->json('attempt'));
});

it('an answer to another question, or before the question is started, answers quiz_answer_closed', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');
    $joined = chfJoin($this, (string) $created->json('challenge.code'), 2)->assertOk();

    $this->withHeader('Quiz-Member-Token', $token)->postJson(CH_API.'/'.$id.'/answers', ['question_index' => 1, 'position' => 0])
        ->assertConflict()->assertJsonPath('code', 'quiz_answer_closed');

    $this->withHeader('Quiz-Member-Token', (string) $joined->json('token'))->postJson(CH_API.'/'.$id.'/answers', ['question_index' => 0, 'position' => 0])
        ->assertConflict()->assertJsonPath('code', 'quiz_answer_closed');
});

it('an answer after the grace is refused as quiz_answer_closed', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW + 10700 + 501));

    $this->withHeader('Quiz-Member-Token', $token)->postJson(CH_API.'/'.$id.'/answers', ['question_index' => 0, 'position' => 0])
        ->assertConflict()->assertJsonPath('code', 'quiz_answer_closed');
});

it('a null position is a miss with the full time and the reveal says so', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW + 10000));

    $answered = $this->withHeader('Quiz-Member-Token', $token)
        ->postJson(CH_API.'/'.$id.'/answers', ['question_index' => 0, 'position' => null])
        ->assertOk();

    expect($answered->json('attempt.answer_ms'))->toBe(10000)
        ->and($answered->json('attempt.score'))->toBe(0)
        ->and($answered->json('attempt.reveal.position'))->toBeNull()
        ->and($answered->json('attempt.reveal.correct'))->toBeFalse();
});

it('answers are validated: the index is 0 to 9, the position 0 to 2 or null, and present', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');
    $path = CH_API.'/'.$id.'/answers';

    $this->withHeader('Quiz-Member-Token', $token)->postJson($path, ['question_index' => 10, 'position' => 0])->assertUnprocessable();
    $this->withHeader('Quiz-Member-Token', $token)->postJson($path, ['question_index' => 0, 'position' => 3])->assertUnprocessable();
    $this->withHeader('Quiz-Member-Token', $token)->postJson($path, ['question_index' => 0])->assertUnprocessable();
    $this->flushHeaders();
    $this->postJson($path, ['question_index' => 0, 'position' => 0])->assertUnauthorized();
});

it('resumed after the time passed, the open question is a miss and the view shows its reveal; next then starts the next one', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW + 60000));

    $view = $this->withHeader('Quiz-Member-Token', $token)->getJson(CH_API.'/'.$id)->assertOk();

    expect($view->json('attempt.status'))->toBe('reveal')
        ->and($view->json('attempt.answer_ms'))->toBe(10000)
        ->and($view->json('attempt.reveal.position'))->toBeNull()
        ->and($view->json('attempt.reveal.correct'))->toBeFalse();

    $next = $this->withHeader('Quiz-Member-Token', $token)->postJson(CH_API.'/'.$id.'/next')->assertOk();

    expect($next->json('attempt.question_index'))->toBe(1)
        ->and($next->json('attempt.status'))->toBe('question')
        ->and($next->json('attempt.starts_at_ms'))->toBe(F::NOW + 60700);
});

it('a whole game of ten right answers finishes with the score, the total time and the ranking', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');
    $view = $created;
    $now = F::NOW;

    for ($index = 0; $index < 10; $index++) {
        if ($index > 0) {
            CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs($now));
            $view = $this->withHeader('Quiz-Member-Token', $token)->postJson(CH_API.'/'.$id.'/next')->assertOk();
        }

        $now = (int) $view->json('attempt.starts_at_ms') + 1000;
        CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs($now));
        $view = $this->withHeader('Quiz-Member-Token', $token)
            ->postJson(CH_API.'/'.$id.'/answers', ['question_index' => $index, 'position' => chfRightOf($view->json())])
            ->assertOk();
    }

    expect($view->json('attempt.status'))->toBe('finished')
        ->and($view->json('attempt.score'))->toBe(10)
        ->and($view->json('attempt.answer_ms'))->toBe(10000)
        ->and($view->json('attempt.question'))->not->toBeNull()
        ->and($view->json('ranking.0.rank'))->toBe(1)
        ->and($view->json('ranking.0.seat'))->toBe(1)
        ->and($view->json('ranking.0.score'))->toBe(10)
        ->and($view->json('ranking'))->toHaveCount(1);
});

it('the leak check: no body before a reveal holds the right answer, a question not yet started, or the other player’s attempt', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');
    $joined = chfJoin($this, (string) $created->json('challenge.code'), 2)->assertOk();
    $otherToken = (string) $joined->json('token');

    $this->withHeader('Quiz-Member-Token', $otherToken)->postJson(CH_API.'/'.$id.'/next')->assertOk();
    $otherGet = $this->withHeader('Quiz-Member-Token', $otherToken)->getJson(CH_API.'/'.$id)->assertOk();

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW + 1000));

    $answered = $this->withHeader('Quiz-Member-Token', $token)
        ->postJson(CH_API.'/'.$id.'/answers', ['question_index' => 0, 'position' => 1])
        ->assertOk();

    $creatorGet = $this->withHeader('Quiz-Member-Token', $token)->getJson(CH_API.'/'.$id)->assertOk();
    $otherAfter = $this->withHeader('Quiz-Member-Token', $otherToken)->getJson(CH_API.'/'.$id)->assertOk();

    // The other player has not answered: no reveal, still the open question.
    expect($otherAfter->json('attempt.reveal'))->toBeNull()
        ->and($otherAfter->json('attempt.status'))->toBe('question');

    // Before anyone answers, nothing carries the right answer or a question not yet started.
    foreach ([$created->getContent(), $joined->getContent(), $otherGet->getContent()] as $body) {
        expect($body)->not->toContain('is_right')
            ->and($body)->not->toContain('right_position')
            ->and(substr_count($body, 'category_slug'))->toBeLessThanOrEqual(1);
    }

    // Each body holds only its own player's token: the creator's token never reaches the joiner, and the reverse.
    foreach ([$joined->getContent(), $otherGet->getContent(), $otherAfter->getContent()] as $body) {
        expect($body)->not->toContain($token);
    }

    foreach ([$answered->getContent(), $creatorGet->getContent(), $otherAfter->getContent(), $otherGet->getContent()] as $body) {
        expect($body)->not->toContain('token_hash')
            ->and($body)->not->toContain('phone_hash')
            ->and($body)->not->toContain('is_right');
    }

    expect($answered->json('attempt.reveal.position'))->toBe(1)
        ->and($creatorGet->json('attempt.reveal.position'))->toBe(1);
});

it('two answers at the same moment both count: the first write retries on the state the other left', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');
    $joined = chfJoin($this, (string) $created->json('challenge.code'), 2)->assertOk();
    $otherToken = (string) $joined->json('token');
    $this->withHeader('Quiz-Member-Token', $otherToken)->postJson(CH_API.'/'.$id.'/next')->assertOk();

    $right = chfRightOf($created->json());
    $otherRight = FakeQuestionPool::rightPositionOf((string) $created->json('attempt.question.key'));
    $now = F::NOW + 1000;

    $racing = new RacingChallengeRepository(app(ChallengeRepository::class));
    app()->instance(ChallengeRepository::class, $racing);
    $engine = chfEngine();

    // Player two's answer lands between player one's read and its compare-and-set.
    $racing->race = function (ChallengeRepository $inner) use ($engine, $id, $otherRight, $now): void {
        $inner->mutate($id, function (ChallengeState $state) use ($engine, $otherRight, $now): void {
            $engine->answer($state, 2, 0, $otherRight, $now);
            $engine->settle($state, $now);
        });
    };

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs($now));

    $mine = $this->withHeader('Quiz-Member-Token', $token)
        ->postJson(CH_API.'/'.$id.'/answers', ['question_index' => 0, 'position' => $right])
        ->assertOk();

    expect($racing->races)->toBe(1)
        ->and($mine->json('attempt.score'))->toBe(1);

    $theirs = $this->withHeader('Quiz-Member-Token', $otherToken)->getJson(CH_API.'/'.$id)->assertOk();

    expect($theirs->json('attempt.reveal.position'))->toBe($otherRight)
        ->and($theirs->json('attempt.score'))->toBe(1);
});

it('the eleventh player is refused as quiz_challenge_full; a phone already in it still gets its attempt back', function (): void {
    $created = chfCreate($this)->assertCreated();
    $code = (string) $created->json('challenge.code');

    for ($number = 2; $number <= 10; $number++) {
        chfJoin($this, $code, $number)->assertOk();
    }

    chfJoin($this, $code, 11)->assertConflict()->assertJsonPath('code', 'quiz_challenge_full');

    $preview = $this->postJson(CH_ROOMS_API.'/preview', ['code' => $code])->assertOk();
    expect($preview->json('challenge.state'))->toBe('full');

    $back = chfJoin($this, $code, 4)->assertOk();

    expect($back->json('challenge.player_count'))->toBe(10);
});

it('a challenge is kept seven days: after that its code, its invite key and its id answer not found', function (): void {
    $created = chfCreate($this)->assertCreated();
    $id = (string) $created->json('challenge.id');
    $token = (string) $created->json('token');

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW + CH_WEEK_MS + 1));

    chfJoin($this, (string) $created->json('challenge.code'), 2)->assertNotFound()->assertJsonPath('code', 'quiz_challenge_not_found');
    chfJoin($this, (string) $created->json('challenge.invite_key'), 2, 'invite_key')->assertNotFound()->assertJsonPath('code', 'quiz_challenge_not_found');
    $this->postJson(CH_ROOMS_API.'/preview', ['code' => $created->json('challenge.code')])->assertNotFound()->assertJsonPath('code', 'quiz_room_not_found');
    $this->withHeader('Quiz-Member-Token', $token)->getJson(CH_API.'/'.$id)->assertNotFound()->assertJsonPath('code', 'quiz_challenge_not_found');
});

it('a challenge still open just before its expiry is readable', function (): void {
    $created = chfCreate($this)->assertCreated();

    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW + CH_WEEK_MS - 1000));

    $this->withHeader('Quiz-Member-Token', (string) $created->json('token'))->getJson(CH_API.'/'.$created->json('challenge.id'))->assertOk();
});
