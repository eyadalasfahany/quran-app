<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\CloseReason;
use App\Domains\QuizRooms\Enums\RoomEvent;
use Spatie\LaravelData\Data;

/** A socket message the engine asks for. The publisher sends it after the write succeeded (contract §4). */
final class RoomNotice extends Data
{
    /**
     * @param  list<int>  $seats
     */
    public function __construct(
        public RoomEvent $event,
        public string $channel,
        public ?int $gameNumber = null,
        public ?int $questionIndex = null,
        public array $seats = [],
        public ?CloseReason $reason = null,
    ) {}
}
