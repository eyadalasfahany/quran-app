<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Contracts\RoomSocket;
use App\Domains\QuizRooms\Repositories\Contracts\QuestionPoolRepository;
use App\Domains\QuizRooms\Support\PusherRoomSocket;
use App\Integrations\Reverb\ReverbGateway;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Log;
use Illuminate\Testing\TestResponse;
use Tests\Support\FakeQuestionPool;
use Tests\Support\FakeRoomSocket;
use Tests\Support\QuizRoomsFixture as F;
use Tests\TestCase;

/*
| Every quiz room endpoint, its error codes, token rotation, the right answer kept out of every body and event before the
| reveal, CORS, the room cap and the limits (contract §3 to §4). The clock and the whole game are in QuizRoomClockTest.
*/

const QR_API = '/api/v1/quiz/rooms';

beforeEach(function (): void {
    F::prepareRedis();
    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW));
    app()->instance(RoomSocket::class, new FakeRoomSocket);
    app()->instance(QuestionPoolRepository::class, new FakeQuestionPool);
});

afterEach(function (): void {
    CarbonImmutable::setTestNow();
});

function qrSocket(): FakeRoomSocket
{
    /** @var FakeRoomSocket $socket */
    $socket = app(RoomSocket::class);

    return $socket;
}

function qrPhone(int $number): string
{
    return sprintf('00000000-0000-4000-8000-%012d', $number);
}

/**
 * @param  array<string, mixed>  $overrides
 * @return array<string, mixed>
 */
function qrOptions(array $overrides = []): array
{
    return array_merge([
        'mode' => 'timed',
        'teams' => false,
        'seconds' => 10,
        'question_count' => 5,
        'member_limit' => 10,
        'categories' => [],
        'difficulty' => 'mixed',
    ], $overrides);
}

/**
 * @param  array<string, mixed>  $body
 */
function qrCreate(TestCase $test, array $body = [], int $number = 1): TestResponse
{
    return $test->postJson(QR_API, array_merge([
        'visibility' => 'private',
        'options' => qrOptions(),
        'phone_id' => qrPhone($number),
    ], $body));
}

function qrJoin(TestCase $test, string $code, int $number, array $body = []): TestResponse
{
    return $test->postJson(QR_API.'/join', array_merge(['code' => $code, 'phone_id' => qrPhone($number)], $body));
}

/**
 * The room's code and id from a created room response.
 *
 * @return array{id: string, code: string, token: string}
 */
function qrRoomOf(TestResponse $response): array
{
    return [
        'id' => (string) $response->json('room.id'),
        'code' => (string) $response->json('room.code'),
        'token' => (string) $response->json('token'),
    ];
}

/** The status of a problem response, and its stable code. */
function qrProblem(TestResponse $response): string
{
    return (string) $response->json('code');
}

/**
 * A private room with `$count` members (phones 1..n), all online and joined by code.
 *
 * @return array{id: string, code: string, tokens: array<int, string>}
 */
function qrRoomWith(TestCase $test, int $count, array $options = []): array
{
    $created = qrRoomOf(qrCreate($test, ['options' => qrOptions($options)], 1));
    $tokens = [1 => $created['token']];

    for ($number = 2; $number <= $count; $number++) {
        $tokens[$number] = qrRoomOf(qrJoin($test, $created['code'], $number))['token'];
    }

    return ['id' => $created['id'], 'code' => $created['code'], 'tokens' => $tokens];
}

/**
 * Every member ready, then the host starts.
 *
 * @param  array<int, string>  $tokens
 */
function qrStart(TestCase $test, string $id, array $tokens): void
{
    foreach (array_slice($tokens, 1, null, true) as $token) {
        $test->withHeader('Quiz-Member-Token', $token)->patchJson(QR_API.'/'.$id.'/me', ['ready' => true])->assertOk();
    }

    $test->withHeader('Quiz-Member-Token', $tokens[1])->postJson(QR_API.'/'.$id.'/start')->assertOk();
}

/** Scans a body or an event for the words that must never reach a player before the reveal. */
function qrAssertNoAnswerLeak(mixed $body): void
{
    $json = json_encode($body, JSON_THROW_ON_ERROR);

    expect($json)->not->toContain('right_position')
        ->and($json)->not->toContain('is_right')
        ->and($json)->not->toContain('"correct":true');
}

it('creates a private room: the creator is seat 1 with a code, a token and the room\'s first sequence', function (): void {
    $response = qrCreate($this, ['name' => 'عمر']);

    $response->assertCreated()
        ->assertHeader('Cache-Control')
        ->assertJsonPath('room.members.0.seat', 1)
        ->assertJsonPath('room.members.0.name', 'عمر')
        ->assertJsonPath('room.members.0.icon', 'crescent')
        ->assertJsonPath('room.visibility', 'private')
        ->assertJsonPath('room.seq', 1)
        ->assertJsonPath('me.seat', 1)
        ->assertJsonPath('room.server_time_ms', F::NOW);

    expect($response->json('room.code'))->toMatch('/\A\d{6}\z/')
        ->and($response->json('room.invite_key'))->toMatch('/\A[0-9a-f]{32}\z/')
        ->and($response->json('token'))->toMatch('/\A[0-9a-f]{64}\z/');
});

it('a public room has no code and never a name', function (): void {
    qrCreate($this, ['visibility' => 'public', 'name' => 'خالد'])
        ->assertCreated()
        ->assertJsonPath('room.code', null)
        ->assertJsonPath('room.members.0.name', null)
        ->assertJsonPath('room.visibility', 'public');
});

it('refuses an unknown category, a bad length and a missing phone with 422', function (): void {
    qrCreate($this, ['options' => qrOptions(['categories' => ['not-a-category']])])->assertUnprocessable();
    qrCreate($this, ['options' => qrOptions(['seconds' => 12])])->assertUnprocessable();
    qrCreate($this, ['options' => qrOptions(['member_limit' => 11])])->assertUnprocessable();
    $this->postJson(QR_API, ['visibility' => 'private', 'options' => qrOptions()])->assertUnprocessable();
});

it('preview by code shows the room without names, and a wrong code is not found', function (): void {
    $room = qrRoomOf(qrCreate($this, ['name' => 'عمر']));

    $this->postJson(QR_API.'/preview', ['code' => $room['code']])
        ->assertOk()
        ->assertJsonPath('kind', 'room')
        ->assertJsonPath('challenge', null)
        ->assertJsonPath('room.member_count', 1)
        ->assertJsonPath('room.host.icon', 'crescent')
        ->assertJsonPath('room.host.name', 'عمر')
        ->assertJsonPath('room.state', 'open');

    $this->postJson(QR_API.'/preview', ['code' => '000001'])->assertNotFound()->assertJsonPath('code', 'quiz_room_not_found');
});

it('preview by public room id works, and a private room id is not found', function (): void {
    $public = qrRoomOf(qrCreate($this, ['visibility' => 'public']));
    $private = qrRoomOf(qrCreate($this, [], 2));

    $this->postJson(QR_API.'/preview', ['room_id' => $public['id']])->assertOk()->assertJsonPath('room.visibility', 'public');
    $this->postJson(QR_API.'/preview', ['room_id' => $private['id']])->assertNotFound();
});

it('the invite key opens a private room, and after the room closes it finds nothing', function (): void {
    $response = qrCreate($this);
    $key = (string) $response->json('room.invite_key');
    $room = qrRoomOf($response);

    $this->postJson(QR_API.'/preview', ['invite_key' => $key])->assertOk()->assertJsonPath('room.id', $room['id']);

    $this->withHeader('Quiz-Member-Token', $room['token'])->deleteJson(QR_API.'/'.$room['id'])->assertNoContent();

    $this->postJson(QR_API.'/preview', ['invite_key' => $key])->assertNotFound();
    $this->postJson(QR_API.'/preview', ['code' => $room['code']])->assertNotFound();
});

it('preview needs exactly one of code, room id and invite key', function (): void {
    $this->postJson(QR_API.'/preview', [])->assertUnprocessable();
    $this->postJson(QR_API.'/preview', ['code' => '123456', 'room_id' => str_repeat('a', 26)])->assertUnprocessable();
});

it('preview refuses a phone that was removed from the room, with quiz_room_removed', function (): void {
    $room = qrRoomWith($this, 3);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->deleteJson(QR_API.'/'.$room['id'].'/members/3')->assertOk();

    $this->postJson(QR_API.'/preview', ['code' => $room['code'], 'phone_id' => qrPhone(3)])
        ->assertForbidden()
        ->assertJsonPath('code', 'quiz_room_removed');
});

it('joining by code gives the next seat and a token; a free icon is given when the asked one is taken', function (): void {
    $room = qrRoomOf(qrCreate($this));

    qrJoin($this, $room['code'], 2, ['icon' => 'crescent'])
        ->assertOk()
        ->assertJsonPath('me.seat', 2)
        ->assertJsonPath('room.members.1.icon', 'star');

    expect(qrRoomOf(qrJoin($this, $room['code'], 3))['token'])->toMatch('/\A[0-9a-f]{64}\z/');
});

it('joining by public room id works without a code', function (): void {
    $room = qrRoomOf(qrCreate($this, ['visibility' => 'public']));

    $this->postJson(QR_API.'/join', ['room_id' => $room['id'], 'phone_id' => qrPhone(2), 'name' => 'خالد'])
        ->assertOk()
        ->assertJsonPath('me.seat', 2)
        ->assertJsonPath('room.members.1.name', null);
});

it('a phone that joins again gets its seat back with a new token, and the old token stops working', function (): void {
    $room = qrRoomOf(qrCreate($this));
    $first = qrRoomOf(qrJoin($this, $room['code'], 2));

    $again = qrJoin($this, $room['code'], 2);
    $again->assertOk()->assertJsonPath('me.seat', 2);

    expect($again->json('token'))->not->toBe($first['token']);

    $this->withHeader('Quiz-Member-Token', $first['token'])->getJson(QR_API.'/'.$room['id'])
        ->assertUnauthorized()
        ->assertJsonPath('code', 'quiz_room_member_required');

    $this->withHeader('Quiz-Member-Token', (string) $again->json('token'))->getJson(QR_API.'/'.$room['id'])
        ->assertOk()
        ->assertJsonPath('me.seat', 2);
});

it('a full room refuses a new phone with quiz_room_full, and a removed phone with quiz_room_removed', function (): void {
    $room = qrRoomWith($this, 2, ['member_limit' => 2]);

    qrJoin($this, $room['code'], 3)->assertConflict()->assertJsonPath('code', 'quiz_room_full');

    $open = qrRoomWith($this, 3);
    $this->withHeader('Quiz-Member-Token', $open['tokens'][1])->deleteJson(QR_API.'/'.$open['id'].'/members/3')->assertOk();

    qrJoin($this, $open['code'], 3)->assertForbidden()->assertJsonPath('code', 'quiz_room_removed');
});

it('nobody joins while a game is being played, with quiz_room_playing', function (): void {
    $room = qrRoomWith($this, 2);
    qrStart($this, $room['id'], $room['tokens']);

    qrJoin($this, $room['code'], 5)->assertConflict()->assertJsonPath('code', 'quiz_room_playing');
});

it('a room read needs a member token: none is 401, an old one is 401, a member gets the room', function (): void {
    $room = qrRoomWith($this, 2);

    $this->getJson(QR_API.'/'.$room['id'])->assertUnauthorized()->assertJsonPath('code', 'quiz_room_member_required');

    $this->withHeader('Quiz-Member-Token', str_repeat('0', 64))->getJson(QR_API.'/'.$room['id'])
        ->assertUnauthorized();

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->getJson(QR_API.'/'.$room['id'])
        ->assertOk()
        ->assertJsonPath('me.seat', 2)
        ->assertJsonPath('me.answer_position', null)
        ->assertJsonPath('me.answer_correct', null)
        ->assertJsonPath('room.members.0.online', true)
        ->assertJsonPath('room.members.1.online', true);
});

it('an unknown room id is not found', function (): void {
    $this->withHeader('Quiz-Member-Token', str_repeat('a', 64))
        ->getJson(QR_API.'/01jfxwmissingroom000000009')
        ->assertNotFound()
        ->assertJsonPath('code', 'quiz_room_not_found');
});

it('the host changes the options, everyone else gets host_only, and a member limit below the members is 422', function (): void {
    $room = qrRoomWith($this, 3);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->patchJson(QR_API.'/'.$room['id'], ['options' => qrOptions(['seconds' => 20])])
        ->assertForbidden()
        ->assertJsonPath('code', 'quiz_room_host_only');

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->patchJson(QR_API.'/'.$room['id'], ['options' => qrOptions(['seconds' => 20])])
        ->assertOk()
        ->assertJsonPath('room.options.seconds', 20);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->patchJson(QR_API.'/'.$room['id'], ['options' => qrOptions(['member_limit' => 2])])
        ->assertUnprocessable();
});

it('a member sets the icon, the name, the team and ready; the host cannot be ready', function (): void {
    $room = qrRoomWith($this, 2, ['teams' => true, 'member_limit' => 4]);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->patchJson(QR_API.'/'.$room['id'].'/me', ['name' => '  خالد  ', 'icon' => 'palm'])
        ->assertOk()
        ->assertJsonPath('room.members.1.name', 'خالد')
        ->assertJsonPath('room.members.1.icon', 'palm');

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->patchJson(QR_API.'/'.$room['id'].'/me', ['ready' => true])
        ->assertOk()
        ->assertJsonPath('room.members.1.ready', true);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->patchJson(QR_API.'/'.$room['id'].'/me', ['ready' => true])
        ->assertConflict()
        ->assertJsonPath('code', 'quiz_room_wrong_state');
});

it('the host cannot start until everyone is ready, with quiz_room_not_ready', function (): void {
    $room = qrRoomWith($this, 3);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->postJson(QR_API.'/'.$room['id'].'/start')
        ->assertConflict()
        ->assertJsonPath('code', 'quiz_room_not_ready');
});

it('starts a game: the question has no right answer, the game number is 1, and only the host can start', function (): void {
    $room = qrRoomWith($this, 3);

    foreach (array_slice($room['tokens'], 1, null, true) as $token) {
        $this->withHeader('Quiz-Member-Token', $token)->patchJson(QR_API.'/'.$room['id'].'/me', ['ready' => true]);
    }

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->postJson(QR_API.'/'.$room['id'].'/start')
        ->assertForbidden()
        ->assertJsonPath('code', 'quiz_room_host_only');

    $started = $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->postJson(QR_API.'/'.$room['id'].'/start');

    $started->assertOk()
        ->assertJsonPath('room.status', 'question')
        ->assertJsonPath('room.game.number', 1)
        ->assertJsonPath('room.game.question_index', 0)
        ->assertJsonPath('room.game.question_count', 5)
        ->assertJsonPath('room.game.starts_at_ms', F::NOW + 3500)
        ->assertJsonPath('room.game.reveal', null)
        ->assertJsonCount(3, 'room.game.question.options');

    qrAssertNoAnswerLeak($started->json());
});

it('an answer is accepted once: the second one returns the first, and a wrong game number is closed', function (): void {
    $room = qrRoomWith($this, 2);
    qrStart($this, $room['id'], $room['tokens']);
    $this->travelTo(CarbonImmutable::createFromTimestampMs(F::NOW + 4000));

    $first = $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->postJson(QR_API.'/'.$room['id'].'/answers', ['game_number' => 1, 'question_index' => 0, 'position' => 1]);
    $first->assertOk()->assertJsonPath('accepted', true)->assertJsonPath('position', 1)->assertJsonPath('correct', null);
    qrAssertNoAnswerLeak($first->json());

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->postJson(QR_API.'/'.$room['id'].'/answers', ['game_number' => 1, 'question_index' => 0, 'position' => 0])
        ->assertOk()
        ->assertJsonPath('position', 1);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->postJson(QR_API.'/'.$room['id'].'/answers', ['game_number' => 2, 'question_index' => 0, 'position' => 0])
        ->assertConflict()
        ->assertJsonPath('code', 'quiz_answer_closed');

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->postJson(QR_API.'/'.$room['id'].'/answers', ['game_number' => 1, 'question_index' => 0, 'position' => 5])
        ->assertUnprocessable();
});

it('an answer after the time is closed, with quiz_answer_closed', function (): void {
    $room = qrRoomWith($this, 2);
    qrStart($this, $room['id'], $room['tokens']);
    $this->travelTo(CarbonImmutable::createFromTimestampMs(F::NOW + 3500 + 10000 + 501));

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->postJson(QR_API.'/'.$room['id'].'/answers', ['game_number' => 1, 'question_index' => 0, 'position' => 0])
        ->assertConflict()
        ->assertJsonPath('code', 'quiz_answer_closed');
});

it('fastest tells the answerer at once whether the answer is right; timed keeps it until the reveal', function (): void {
    $room = qrRoomWith($this, 2, ['mode' => 'fastest']);
    qrStart($this, $room['id'], $room['tokens']);
    $this->travelTo(CarbonImmutable::createFromTimestampMs(F::NOW + 4000));

    $key = (string) $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->getJson(QR_API.'/'.$room['id'])->json('room.game.question.key');
    $right = FakeQuestionPool::rightPositionOf($key);
    $wrongPosition = ($right + 1) % 3;

    $wrong = $this->withHeader('Quiz-Member-Token', $room['tokens'][2])
        ->postJson(QR_API.'/'.$room['id'].'/answers', ['game_number' => 1, 'question_index' => 0, 'position' => $wrongPosition]);

    $wrong->assertOk()->assertJsonPath('correct', false);

    $view = $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->getJson(QR_API.'/'.$room['id']);
    $view->assertJsonPath('me.answer_correct', false);
    qrAssertNoAnswerLeak($view->json());
});

it('away shows the member offline at once, a read brings them back, and it needs a member token', function (): void {
    $room = qrRoomWith($this, 2);
    $url = QR_API.'/'.$room['id'];
    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->patchJson($url.'/me', ['ready' => true])->assertOk();

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->postJson($url.'/away')->assertNoContent();

    $host = $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->getJson($url)->assertOk();
    expect($host->json('room.members.1.online'))->toBeFalse()
        ->and(qrProblem($this->withHeader('Quiz-Member-Token', $room['tokens'][1])->postJson($url.'/start')->assertStatus(409)))->toBe('quiz_room_not_ready');

    // Looking from outside the room (the card on the home) is not coming back.
    $peek = $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->getJson($url.'?peek=1')->assertOk();
    expect($peek->json('room.members.1.online'))->toBeFalse();

    $back = $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->getJson($url)->assertOk();
    expect($back->json('room.members.1.online'))->toBeTrue()
        ->and($back->json('room.members.1.ready'))->toBeTrue();
    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->postJson($url.'/start')->assertOk();

    expect(qrProblem($this->withHeader('Quiz-Member-Token', 'FIXTURE-wrong')->postJson($url.'/away')->assertStatus(401)))->toBe('quiz_room_member_required');
});

it('everyone\'s answers are refused until the game is over, so no right answer leaves early', function (): void {
    $room = qrRoomWith($this, 2);
    $url = QR_API.'/'.$room['id'].'/answers';

    expect(qrProblem($this->withHeader('Quiz-Member-Token', $room['tokens'][2])->getJson($url)->assertStatus(409)))->toBe('quiz_room_wrong_state');

    qrStart($this, $room['id'], $room['tokens']);

    $response = $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->getJson($url)->assertStatus(409);
    expect(qrProblem($response))->toBe('quiz_room_wrong_state');
    qrAssertNoAnswerLeak($response->json());
});

it('leaving ends one\'s access: 204, and the old token is then refused', function (): void {
    $room = qrRoomWith($this, 3);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][3])->postJson(QR_API.'/'.$room['id'].'/leave')->assertNoContent();

    $this->withHeader('Quiz-Member-Token', $room['tokens'][3])->getJson(QR_API.'/'.$room['id'])->assertUnauthorized();

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->getJson(QR_API.'/'.$room['id'])
        ->assertOk()
        ->assertJsonCount(2, 'room.members');
});

it('the host removes a member: the room view comes back, the member is blocked, and the host is not removable', function (): void {
    $room = qrRoomWith($this, 3);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->deleteJson(QR_API.'/'.$room['id'].'/members/3')
        ->assertOk()
        ->assertJsonCount(2, 'room.members');

    $this->withHeader('Quiz-Member-Token', $room['tokens'][3])->getJson(QR_API.'/'.$room['id'])->assertUnauthorized();

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->deleteJson(QR_API.'/'.$room['id'].'/members/1')
        ->assertConflict()
        ->assertJsonPath('code', 'quiz_room_wrong_state');
});

it('the host closes the room for everyone; the room is then gone for everyone', function (): void {
    $room = qrRoomWith($this, 2);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->deleteJson(QR_API.'/'.$room['id'])
        ->assertForbidden()
        ->assertJsonPath('code', 'quiz_room_host_only');

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->deleteJson(QR_API.'/'.$room['id'])->assertNoContent();

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->getJson(QR_API.'/'.$room['id'])->assertNotFound();
    qrJoin($this, $room['code'], 4)->assertNotFound()->assertJsonPath('code', 'quiz_room_not_found');
});

it('the public list shows only open public rooms, newest first, with icon names only', function (): void {
    qrCreate($this, ['visibility' => 'private']);
    $older = qrRoomOf(qrCreate($this, ['visibility' => 'public', 'name' => 'عمر'], 2));
    CarbonImmutable::setTestNow(CarbonImmutable::createFromTimestampMs(F::NOW + 5000));
    $newer = qrRoomOf(qrCreate($this, ['visibility' => 'public'], 3));

    $list = $this->getJson(QR_API)->assertOk();

    expect($list->json('data.0.id'))->toBe($newer['id'])
        ->and($list->json('data.1.id'))->toBe($older['id'])
        ->and($list->json('data'))->toHaveCount(2)
        ->and($list->json('data.1.host.name'))->toBeNull();
});

it('socket sign-in signs the current channel only, and refuses an old one', function (): void {
    $room = qrRoomWith($this, 2);
    $channel = 'presence-quiz-room.'.$room['id'].'.1';

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])
        ->postJson(QR_API.'/'.$room['id'].'/socket-auth', ['socket_id' => '123.456', 'channel_name' => $channel])
        ->assertOk()
        ->assertJsonPath('channel_data', '{"user_id":"2"}');

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])
        ->postJson(QR_API.'/'.$room['id'].'/socket-auth', ['socket_id' => '123.456', 'channel_name' => 'presence-quiz-room.'.$room['id'].'.0'])
        ->assertConflict();

    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])
        ->postJson(QR_API.'/'.$room['id'].'/socket-auth', ['socket_id' => 'not-a-socket', 'channel_name' => $channel])
        ->assertUnprocessable();
});

it('every change goes to the socket: the room on its channel, after a removal moved on the old one first', function (): void {
    $room = qrRoomWith($this, 3);
    $old = 'presence-quiz-room.'.$room['id'].'.1';
    qrSocket()->events = [];

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->deleteJson(QR_API.'/'.$room['id'].'/members/3')->assertOk();

    $events = qrSocket()->events;

    expect($events[0])->toMatchArray(['channel' => $old, 'event' => 'moved'])
        ->and($events[1]['event'])->toBe('room')
        ->and($events[1]['channel'])->toBe('presence-quiz-room.'.$room['id'].'.2')
        ->and($events[1]['payload']['seq'])->toBeGreaterThan(1);

    foreach ($events as $event) {
        qrAssertNoAnswerLeak($event['payload']);
    }
});

it('a failing publish never fails the request that changed the room', function (): void {
    $failing = new class extends ReverbGateway
    {
        public function __construct() {}

        public function trigger(string $channel, string $event, array $payload): void
        {
            throw new RuntimeException('FIXTURE socket is down');
        }
    };

    app()->instance(RoomSocket::class, new PusherRoomSocket($failing));
    Log::spy();

    $room = qrRoomOf(qrCreate($this));

    $this->getJson(QR_API.'/'.$room['id'])->assertUnauthorized();
    qrJoin($this, $room['code'], 2)->assertOk()->assertJsonPath('me.seat', 2);

    Log::shouldHaveReceived('warning')->with('Quiz socket: publish failed.', ['event' => 'room', 'error' => RuntimeException::class]);
});

it('the room cap refuses a new room with quiz_rooms_busy (503)', function (): void {
    config(['quiz_rooms.max_open_rooms' => 1]);

    qrCreate($this, [], 1)->assertCreated();

    qrCreate($this, [], 2)->assertStatus(503)->assertJsonPath('code', 'quiz_rooms_busy');
});

it('creating a room is limited to 20 per address in 10 minutes', function (): void {
    for ($number = 1; $number <= 20; $number++) {
        qrCreate($this, [], $number)->assertCreated();
    }

    qrCreate($this, [], 21)->assertStatus(429);
});

it('wrong codes: after 10 from one address the code tries get 429; invite keys and room ids are not counted', function (): void {
    $room = qrRoomOf(qrCreate($this));

    for ($attempt = 1; $attempt <= 10; $attempt++) {
        $this->postJson(QR_API.'/preview', ['code' => '000000'])->assertNotFound();
    }

    $this->postJson(QR_API.'/preview', ['code' => $room['code']])
        ->assertStatus(429)
        ->assertJsonPath('code', 'too_many_requests');

    // An invite key and a room id are not counted as wrong codes, so they still open the room.
    $other = qrRoomOf(qrCreate($this, ['visibility' => 'public'], 2));

    $this->postJson(QR_API.'/preview', ['invite_key' => str_repeat('0', 32)])->assertNotFound();
    $this->postJson(QR_API.'/preview', ['room_id' => $other['id']])->assertOk();
});

it('room reads are no-store and log nothing: no info line is written while a room is read', function (): void {
    Log::spy();
    $room = qrRoomWith($this, 2);

    $this->withHeader('Quiz-Member-Token', $room['tokens'][1])->getJson(QR_API.'/'.$room['id'])
        ->assertOk()
        ->assertHeader('Cache-Control', 'no-store, private');

    Log::shouldNotHaveReceived('info');
});

it('CORS: the website may preview from its two origins; other origins and other paths get no allow header', function (): void {
    $this->withHeaders([
        'Origin' => 'https://taybah-app.com',
        'Access-Control-Request-Method' => 'POST',
        'Access-Control-Request-Headers' => 'content-type',
    ])->options(QR_API.'/preview')
        ->assertHeader('Access-Control-Allow-Origin', 'https://taybah-app.com');

    $this->withHeaders([
        'Origin' => 'https://www.taybah-app.com',
        'Access-Control-Request-Method' => 'POST',
    ])->options(QR_API.'/preview')
        ->assertHeader('Access-Control-Allow-Origin', 'https://www.taybah-app.com');

    $this->withHeaders([
        'Origin' => 'https://example.com',
        'Access-Control-Request-Method' => 'POST',
    ])->options(QR_API.'/preview')
        ->assertHeaderMissing('Access-Control-Allow-Origin');

    $this->withHeaders([
        'Origin' => 'https://taybah-app.com',
        'Access-Control-Request-Method' => 'POST',
    ])->options(QR_API)
        ->assertHeaderMissing('Access-Control-Allow-Origin');
});

it('the view and join bodies carry the public Reverb key as socket_key, and never the secret or the app id', function (): void {
    config([
        'broadcasting.connections.reverb.key' => 'FIXTURE-app-key',
        'broadcasting.connections.reverb.secret' => 'FIXTURE-app-secret-value',
        'broadcasting.connections.reverb.app_id' => 'FIXTURE-app-id-value',
    ]);

    $created = qrCreate($this)->assertCreated()->assertJsonPath('socket_key', 'FIXTURE-app-key');
    $room = qrRoomOf($created);

    $joined = qrJoin($this, $room['code'], 2)->assertOk()->assertJsonPath('socket_key', 'FIXTURE-app-key');
    $view = $this->withHeader('Quiz-Member-Token', $room['token'])->getJson(QR_API.'/'.$room['id'])->assertOk()->assertJsonPath('socket_key', 'FIXTURE-app-key');

    foreach ([$created, $joined, $view] as $response) {
        expect($response->getContent())->not->toContain('FIXTURE-app-secret-value')
            ->and($response->getContent())->not->toContain('FIXTURE-app-id-value');
    }
});

it('an answer counts from 300 ms before the start, and is refused before that', function (): void {
    $room = qrRoomWith($this, 2);
    qrStart($this, $room['id'], $room['tokens']);
    $start = F::NOW + 3500;

    $this->travelTo(CarbonImmutable::createFromTimestampMs($start - 301));
    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->postJson(QR_API.'/'.$room['id'].'/answers', ['game_number' => 1, 'question_index' => 0, 'position' => 0])
        ->assertConflict()
        ->assertJsonPath('code', 'quiz_answer_closed');

    $this->travelTo(CarbonImmutable::createFromTimestampMs($start - 300));
    $this->withHeader('Quiz-Member-Token', $room['tokens'][2])->postJson(QR_API.'/'.$room['id'].'/answers', ['game_number' => 1, 'question_index' => 0, 'position' => 0])
        ->assertOk()
        ->assertJsonPath('accepted', true);
});
