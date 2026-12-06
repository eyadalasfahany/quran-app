<?php

declare(strict_types=1);

namespace App\Support\ProblemDetails;

/**
 * An exception whose problem-details code is set by the exception itself, not derived from its HTTP status.
 * Used where one status needs its own stable code (for example, the fiqh preview's 429 and 503).
 */
interface ProvidesProblemCode
{
    /**
     * The stable machine code, also the key of the title in lang/{ar,en}/problems.php.
     */
    public function problemCode(): string;
}
