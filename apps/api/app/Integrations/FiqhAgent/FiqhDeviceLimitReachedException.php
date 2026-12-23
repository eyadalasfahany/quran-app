<?php

declare(strict_types=1);

namespace App\Integrations\FiqhAgent;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * The device has reached its daily question limit on the Python service (ADR 0108).
 */
final class FiqhDeviceLimitReachedException extends HttpException implements ProvidesProblemCode
{
    public function __construct()
    {
        parent::__construct(429);
    }

    public function problemCode(): string
    {
        return 'fiqh_device_limit_reached';
    }
}
