<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Enums;

/**
 * «سريع» or «مفصّل» (ADR 0114). Detailed is every madhhab's view; fast is the nearest quotes that carry evidence.
 */
enum FiqhAnswerMode: string
{
    case Fast = 'fast';
    case Detailed = 'detailed';
}
