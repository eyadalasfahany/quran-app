<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Data\RoomChange;
use App\Domains\QuizRooms\Data\RoomState;
use App\Domains\QuizRooms\Enums\CloseReason;
use App\Domains\QuizRooms\Enums\InsertOutcome;
use App\Domains\QuizRooms\Enums\RoomVisibility;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use App\Domains\QuizRooms\Repositories\Contracts\RoomRepository;
use Illuminate\Support\Facades\Redis;
use Tests\Support\QuizRoomsFixture as F;

/*
| Redis storage of rooms (plan §3): the document and its revision, the code and invite indexes, the cap, the stale-index
| healing, the compare-and-set with its retries, deletion, the deadlines and the public list. Real Redis, database 15.
*/

beforeEach(function (): void {
    F::prepareRedis();
});

function repo(): RoomRepository
{
    return app(RoomRepository::class);
}

function insertRoom(RoomState $room, int $now = F::NOW, int $max = 80): InsertOutcome
{
    return repo()->insert($room, F::engine()->nextDueAt($room, $now), $now, $max);
}

function due(RoomState $room, int $now = F::NOW): Closure
{
    return fn (RoomState $state): int => F::engine()->nextDueAt($state, $now);
}

it('stores a room and reads it back, with its code and invite indexes', function (): void {
    $room = F::create();

    expect(insertRoom($room))->toBe(InsertOutcome::Created)
        ->and(repo()->find($room->id)?->toStorage())->toBe($room->toStorage())
        ->and(repo()->findIdByCode('482916'))->toBe($room->id)
        ->and(repo()->findIdByInviteKey(str_repeat('a', 32)))->toBe($room->id);
});

it('a taken code is reported, so the caller can try another', function (): void {
    insertRoom(F::create());

    $other = F::engine()->create('01jfxwotherroom00000000002', str_repeat('b', 32), '482916', RoomVisibility::Private, F::options(), F::join(1), F::NOW)->state;

    expect(insertRoom($other))->toBe(InsertOutcome::CodeTaken)
        ->and(repo()->find('01jfxwotherroom00000000002'))->toBeNull();
});

it('the open-room cap refuses a new room with busy', function (): void {
    expect(insertRoom(F::create(), F::NOW, 1))->toBe(InsertOutcome::Created);

    $second = F::engine()->create('01jfxwsecondroom000000000003', str_repeat('c', 32), '333333', RoomVisibility::Private, F::options(), F::join(1), F::NOW)->state;

    expect(insertRoom($second, F::NOW, 1))->toBe(InsertOutcome::Busy);
});

it('a stale code index is removed the first time it is met', function (): void {
    $room = F::create();
    insertRoom($room);
    Redis::connection('quiz_rooms_test')->del('quiz:room:'.F::ROOM_ID);

    expect(repo()->findIdByCode('482916'))->toBeNull()
        ->and(Redis::connection('quiz_rooms_test')->exists('quiz:code:482916'))->toBe(0);
});

it('a write is a compare-and-set: a writer that lost the revision retries and then lands', function (): void {
    $room = F::create();
    insertRoom($room);

    $attempts = 0;

    $change = repo()->mutate(
        F::ROOM_ID,
        function (RoomState $state) use (&$attempts): RoomChange {
            $attempts++;

            if ($attempts === 1) {
                // Another writer gets in between the read and the write: the revision moves on.
                Redis::connection('quiz_rooms_test')->incr('quiz:room:'.F::ROOM_ID.':rev');
            }

            $state->seq += 10;

            return new RoomChange($state, true);
        },
        due($room),
    );

    expect($attempts)->toBe(2)
        ->and($change?->state->seq)->toBe(11)
        ->and(repo()->find(F::ROOM_ID)?->seq)->toBe(11);
});

it('gives up with busy after the retries run out', function (): void {
    insertRoom(F::create());

    expect(fn () => repo()->mutate(
        F::ROOM_ID,
        function (RoomState $state): RoomChange {
            Redis::connection('quiz_rooms_test')->incr('quiz:room:'.F::ROOM_ID.':rev');
            $state->seq++;

            return new RoomChange($state, true);
        },
        due(F::create()),
    ))->toThrow(QuizRoomException::class);
});

it('a change that changes nothing writes nothing', function (): void {
    $room = F::create();
    insertRoom($room);
    $revision = Redis::connection('quiz_rooms_test')->get('quiz:room:'.F::ROOM_ID.':rev');

    repo()->mutate(F::ROOM_ID, fn (RoomState $state): RoomChange => new RoomChange($state, false), due($room));

    expect(Redis::connection('quiz_rooms_test')->get('quiz:room:'.F::ROOM_ID.':rev'))->toBe($revision);
});

it('a mutation of a missing room returns null', function (): void {
    expect(repo()->mutate('01jfxwmissingroom00000000009', fn (RoomState $state): RoomChange => new RoomChange($state, false), due(F::create())))
        ->toBeNull();
});

it('a closing change deletes the room, its deadline and both indexes, so an old invite key finds nothing', function (): void {
    $room = F::create();
    insertRoom($room);

    $change = repo()->mutate(F::ROOM_ID, fn (RoomState $state): RoomChange => F::engine()->close($state, 1), due($room));

    expect($change?->closed)->toBe(CloseReason::Host)
        ->and(repo()->find(F::ROOM_ID))->toBeNull()
        ->and(repo()->findIdByCode('482916'))->toBeNull()
        ->and(repo()->findIdByInviteKey(str_repeat('a', 32)))->toBeNull()
        ->and(repo()->dueRoomIds(PHP_INT_MAX, 10))->toBe([]);
});

it('a code reused after its room closed opens the new room, never the old one', function (): void {
    $old = F::create();
    insertRoom($old);
    repo()->mutate(F::ROOM_ID, fn (RoomState $state): RoomChange => F::engine()->close($state, 1), due($old));

    $newId = '01jfxwnewroom00000000000004';
    $new = F::engine()->create($newId, str_repeat('d', 32), '482916', RoomVisibility::Private, F::options(), F::join(7), F::NOW)->state;
    insertRoom($new);

    expect(repo()->findIdByCode('482916'))->toBe($newId)
        ->and(repo()->findIdByInviteKey(str_repeat('a', 32)))->toBeNull();
});

it('the deadlines come earliest first, at most the limit, and only when due', function (): void {
    $first = F::create();
    insertRoom($first, F::NOW);

    $second = F::engine()->create('01jfxwsecondroom000000000005', str_repeat('e', 32), '444444', RoomVisibility::Private, F::options(), F::join(3), F::NOW)->state;
    insertRoom($second, F::NOW + 1000);

    expect(repo()->dueRoomIds(F::NOW, 10))->toBe([])
        ->and(repo()->dueRoomIds(F::NOW + 60000, 1))->toHaveCount(1);

    repo()->postpone(F::ROOM_ID, F::NOW + 500000);
    repo()->forget('01jfxwsecondroom000000000005');

    expect(repo()->dueRoomIds(F::NOW + 600000, 10))->toBe([F::ROOM_ID]);
});

it('the public list is newest first, shows only joinable public rooms in lobby or finished, and heals removed rooms', function (): void {
    $older = F::engine()->create('01jfxwolderpublic00000000006', str_repeat('f', 32), null, RoomVisibility::Public, F::options(), F::join(1), F::NOW)->state;
    insertRoom($older, F::NOW);

    $newer = F::engine()->create('01jfxwnewerpublic00000000007', str_repeat('g', 32), null, RoomVisibility::Public, F::options(), F::join(1), F::NOW + 5000)->state;
    insertRoom($newer, F::NOW + 5000);

    $private = F::create();
    insertRoom($private);

    $full = F::engine()->create('01jfxwfullpublic000000000008', str_repeat('h', 32), null, RoomVisibility::Public, F::options(['memberLimit' => 2]), F::join(1), F::NOW + 6000)->state;
    F::engine()->join($full, F::join(2), F::NOW + 6000);
    insertRoom($full, F::NOW + 6000);

    $ids = array_map(fn (RoomState $room) => $room->id, repo()->joinablePublicRooms(30));

    expect($ids)->toBe(['01jfxwnewerpublic00000000007', '01jfxwolderpublic00000000006']);

    Redis::connection('quiz_rooms_test')->del('quiz:room:01jfxwolderpublic00000000006');

    expect(array_map(fn (RoomState $room) => $room->id, repo()->joinablePublicRooms(30)))->toBe(['01jfxwnewerpublic00000000007']);
});
