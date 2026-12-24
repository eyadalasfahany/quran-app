<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Support\IdleSocketPolicy;

/*
| The decision on idle sockets (plan R1b), without Reverb: a room member is never closed, others after 30 s, and the test
| channel after 300 s.
*/

it('closes an idle connection that subscribed to no channel after 30 seconds', function (): void {
    expect(IdleSocketPolicy::shouldClose(31.0, [], 30, 300))->toBeTrue()
        ->and(IdleSocketPolicy::shouldClose(30.0, [], 30, 300))->toBeFalse();
});

it('never closes a connection subscribed to a quiz room, however old it is', function (): void {
    expect(IdleSocketPolicy::shouldClose(10000.0, ['presence-quiz-room.01jfxwtestroom0000000000001.1'], 30, 300))->toBeFalse()
        ->and(IdleSocketPolicy::shouldClose(10000.0, ['public', 'presence-quiz-room.x.2'], 30, 300))->toBeFalse();
});

it('gives the test channel five minutes, and only that channel', function (): void {
    expect(IdleSocketPolicy::shouldClose(299.0, ['quiz-socket-test'], 30, 300))->toBeFalse()
        ->and(IdleSocketPolicy::shouldClose(301.0, ['quiz-socket-test'], 30, 300))->toBeTrue()
        ->and(IdleSocketPolicy::shouldClose(31.0, ['some-other-channel'], 30, 300))->toBeTrue();
});

it('a connection on the test channel and a room channel is kept, since a room member is never closed', function (): void {
    expect(IdleSocketPolicy::shouldClose(10000.0, ['quiz-socket-test', 'presence-quiz-room.x.1'], 30, 300))->toBeFalse();
});
