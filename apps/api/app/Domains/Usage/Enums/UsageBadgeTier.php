<?php

declare(strict_types=1);

namespace App\Domains\Usage\Enums;

enum UsageBadgeTier: string
{
    case Bronze = 'bronze';
    case Silver = 'silver';
    case Gold = 'gold';
    case Platinum = 'platinum';
}
