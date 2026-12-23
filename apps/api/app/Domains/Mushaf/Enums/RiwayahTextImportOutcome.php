<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Enums;

enum RiwayahTextImportOutcome: string
{
    case Created = 'created';
    case Updated = 'updated';
    case Unchanged = 'unchanged';
}
