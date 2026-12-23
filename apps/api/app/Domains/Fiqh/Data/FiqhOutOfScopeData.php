<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use Spatie\LaravelData\Data;

/**
 * A question outside the fiqh scope: the service gives no answer, only an optional reply for the app (ADR 0108).
 */
final class FiqhOutOfScopeData extends Data
{
    public function __construct(
        public readonly ?string $reply,
    ) {}
}
