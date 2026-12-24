<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use Spatie\LaravelData\Data;

/** Every time the rules use, in milliseconds. Built from config/quiz_rooms.php (contract §5, plan §3). */
final class RoomTimings extends Data
{
    public function __construct(
        public int $startLeadMs,
        public int $answerEarlyMs,
        public int $restartLeadMs,
        public int $graceMs,
        public int $restartAfterMs,
        public int $revealMs,
        public int $nextLeadMs,
        public int $presenceWindowMs,
        public int $presencePollMs,
        public int $hostOfflineMs,
        public int $aloneIdleMs,
        public int $hostIdleMs,
        public int $lastSeenWriteMs,
        public int $nameMaxLength,
    ) {}
}
