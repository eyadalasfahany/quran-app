<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithBroadcasting;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;

/**
 * One test message for the quiz rooms socket (ADR 0150, step R1). Sent right away, on the public channel
 * quiz-socket-test, through the reverb connection. It carries no personal data and no quiz content.
 */
final class SocketTestMessage implements ShouldBroadcastNow
{
    use Dispatchable;
    use InteractsWithBroadcasting;

    public const CHANNEL = 'quiz-socket-test';

    public const EVENT = 'socket.test';

    public function __construct(
        public readonly int $n,
        public readonly int $count,
        public readonly int $sentAtMs,
    ) {
        $this->broadcastVia('reverb');
    }

    /** @return array<int, Channel> */
    public function broadcastOn(): array
    {
        return [new Channel(self::CHANNEL)];
    }

    public function broadcastAs(): string
    {
        return self::EVENT;
    }

    /** @return array{n: int, count: int, sent_at_ms: int} */
    public function broadcastWith(): array
    {
        return [
            'n' => $this->n,
            'count' => $this->count,
            'sent_at_ms' => $this->sentAtMs,
        ];
    }
}
