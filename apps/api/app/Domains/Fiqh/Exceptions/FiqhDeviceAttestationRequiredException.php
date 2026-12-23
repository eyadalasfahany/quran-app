<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Exceptions;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * POST /fiqh/questions was sent without an attestation object (ADR 0108).
 */
final class FiqhDeviceAttestationRequiredException extends HttpException implements ProvidesProblemCode
{
    public function __construct()
    {
        parent::__construct(422);
    }

    public function problemCode(): string
    {
        return 'fiqh_device_attestation_required';
    }
}
