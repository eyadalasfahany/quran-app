<?php

declare(strict_types=1);

namespace App\Domains\Duas\Enums;

enum AllowListDecision: string
{
    case Keep = 'keep';
    case Drop = 'drop';
    case Duplicate = 'duplicate';
    case Trim = 'trim';
}
