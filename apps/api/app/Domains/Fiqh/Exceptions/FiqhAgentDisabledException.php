<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Exceptions;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * The preview is off, has no service URL, or runs in production. The routes exist either way (ADR 0106).
 */
final class FiqhAgentDisabledException extends HttpException implements ProvidesProblemCode
{
    public function __construct()
    {
        parent::__construct(404);
    }

    public function problemCode(): string
    {
        return 'fiqh_agent_disabled';
    }
}
