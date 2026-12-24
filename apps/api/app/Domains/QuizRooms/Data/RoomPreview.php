<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Data;

use App\Domains\QuizRooms\Enums\RoomAvailability;
use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Enums\RoomStatus;
use App\Domains\QuizRooms\Enums\RoomVisibility;
use Spatie\LaravelData\Data;

/** What a stranger or a would-be member sees before joining. Names are never shown here (contract §3). */
final class RoomPreview extends Data
{
    /**
     * @param  list<string>  $takenIcons  The icon values in seat order.
     */
    public function __construct(
        public string $id,
        public RoomVisibility $visibility,
        public RoomIcon $hostIcon,
        public ?string $hostName,
        public int $memberCount,
        public int $memberLimit,
        public array $takenIcons,
        public RoomAvailability $state,
        public RoomOptions $options,
    ) {}

    public static function fromRoom(RoomState $room): self
    {
        $host = $room->memberBySeat($room->hostSeat);
        $count = count($room->members);
        $playing = $room->status === RoomStatus::Question || $room->status === RoomStatus::Reveal;

        $state = match (true) {
            $playing => RoomAvailability::Playing,
            $count >= $room->options->memberLimit => RoomAvailability::Full,
            default => RoomAvailability::Open,
        };

        return new self(
            id: $room->id,
            visibility: $room->visibility,
            hostIcon: $host === null ? RoomIcon::Crescent : $host->icon,
            hostName: $room->visibility === RoomVisibility::Public ? null : $host?->name,
            memberCount: $count,
            memberLimit: $room->options->memberLimit,
            takenIcons: array_map(static fn ($member): string => $member->icon->value, $room->membersBySeat()),
            state: $state,
            options: $room->options,
        );
    }
}
