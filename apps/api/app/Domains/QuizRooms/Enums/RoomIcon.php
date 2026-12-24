<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Enums;

/**
 * A member's icon. The order is the order a free icon is given in (contract §2). One icon belongs to one member at a time.
 */
enum RoomIcon: string
{
    case Crescent = 'crescent';
    case Star = 'star';
    case Lantern = 'lantern';
    case Palm = 'palm';
    case Compass = 'compass';
    case Sun = 'sun';
    case Minaret = 'minaret';
    case Pen = 'pen';
    case Mountain = 'mountain';
    case Wave = 'wave';

    /**
     * @return list<self>
     */
    public static function ordered(): array
    {
        return self::cases();
    }
}
