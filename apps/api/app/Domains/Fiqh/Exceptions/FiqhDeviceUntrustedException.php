<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Exceptions;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * Attestation verification failed (ADR 0108). The assertion is never included in the response or logs.
 */
final class FiqhDeviceUntrustedException extends HttpException implements ProvidesProblemCode
{
    public function __construct()
    {
        parent::__construct(403);
    }

    public function problemCode(): string
    {
        return 'fiqh_device_untrusted';
    }
}
