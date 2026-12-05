<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Enums;

/**
 * answered: quotes were kept. nearest: no quote, pointers only. none: nothing found for this branch.
 */
enum FiqhSectionStatus: string
{
    case Answered = 'answered';
    case Nearest = 'nearest';
    case None = 'none';
}
