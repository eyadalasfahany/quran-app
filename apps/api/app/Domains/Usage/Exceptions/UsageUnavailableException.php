<?php

declare(strict_types=1);

namespace App\Domains\Usage\Exceptions;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * The server has no pepper, so no report can be keyed or passed. Nothing is counted.
 */
final class UsageUnavailableException extends HttpException implements ProvidesProblemCode
{
    public function __construct()
    {
        parent::__construct(503);
    }

    public function problemCode(): string
    {
        return 'usage_unavailable';
    }
}
