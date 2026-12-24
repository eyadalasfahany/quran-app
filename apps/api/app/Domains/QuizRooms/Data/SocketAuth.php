<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** The signature Reverb checks for a presence subscription (contract §3). */
final class SocketAuth extends Data
{
    public function __construct(
        public string $auth,
        public string $channelData,
    ) {}
}
