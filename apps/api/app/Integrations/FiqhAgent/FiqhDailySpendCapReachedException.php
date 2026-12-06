<?php

declare(strict_types=1);

namespace App\Integrations\FiqhAgent;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * The Python service has reached its daily model spend cap (ADR 0108).
 */
final class FiqhDailySpendCapReachedException extends HttpException implements ProvidesProblemCode
{
    public function __construct()
    {
        parent::__construct(429);
    }

    public function problemCode(): string
    {
        return 'fiqh_daily_spend_cap_reached';
    }
}
