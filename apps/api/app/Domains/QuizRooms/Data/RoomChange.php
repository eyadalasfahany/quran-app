<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\CloseReason;
use Spatie\LaravelData\Data;

/**
 * What an engine call decided. `visible` means the room view changed, so the seq rose and a room event is due. `closed`
 * means the room is deleted. `seat`, `position` and `correct` answer the caller (join, answer).
 */
final class RoomChange extends Data
{
    /**
     * @param  list<RoomNotice>  $notices
     */
    public function __construct(
        public RoomState $state,
        public bool $visible,
        public array $notices = [],
        public ?CloseReason $closed = null,
        public ?int $seat = null,
        public ?int $position = null,
        public ?bool $correct = null,
    ) {}
}
