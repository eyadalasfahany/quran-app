<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

use App\Domains\QuizRooms\Exceptions\QuizRoomException;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Limits wrong codes (contract §3, plan §3): after a few wrong codes from one address, and after many wrong codes from
 * everyone, code tries get 429. Invite keys and room ids are not counted.
 */
final class RoomCodeAttempts
{
    public function __construct(
        private readonly int $perAddress,
        private readonly int $everyone,
        private readonly int $windowSeconds,
    ) {}

    /**
     * @throws QuizRoomException (429) when a code try is not allowed now
     */
    public function assertAllowed(string $ip): void
    {
        if (RateLimiter::tooManyAttempts($this->addressKey($ip), $this->perAddress)
            || RateLimiter::tooManyAttempts($this->everyoneKey(), $this->everyone)) {
            throw QuizRoomException::tooManyCodes();
        }
    }

    public function recordWrong(string $ip): void
    {
        RateLimiter::hit($this->addressKey($ip), $this->windowSeconds);
        RateLimiter::hit($this->everyoneKey(), $this->windowSeconds);
    }

    private function addressKey(string $ip): string
    {
        return 'quiz-rooms:wrong-code:ip:'.$ip;
    }

    private function everyoneKey(): string
    {
        return 'quiz-rooms:wrong-code:all';
    }
}
