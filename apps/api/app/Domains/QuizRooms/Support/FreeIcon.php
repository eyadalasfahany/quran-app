<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Support;

use App\Domains\QuizRooms\Enums\RoomIcon;
use App\Domains\QuizRooms\Exceptions\QuizRoomException;

/** The icon a member gets: the one asked for when it is free, else the first free one in order (contract §2). */
final class FreeIcon
{
    /**
     * @param  list<RoomIcon>  $taken
     *
     * @throws QuizRoomException (full) when every icon is taken
     */
    public static function pick(array $taken, ?RoomIcon $requested): RoomIcon
    {
        if ($requested !== null && ! in_array($requested, $taken, true)) {
            return $requested;
        }

        foreach (RoomIcon::ordered() as $icon) {
            if (! in_array($icon, $taken, true)) {
                return $icon;
            }
        }

        throw QuizRoomException::full();
    }
}
