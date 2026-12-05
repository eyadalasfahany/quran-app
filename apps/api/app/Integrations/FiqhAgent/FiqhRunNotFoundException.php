<?php

declare(strict_types=1);

namespace App\Integrations\FiqhAgent;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * The service has no run with this id (unknown, or older than its one-hour keep).
 */
final class FiqhRunNotFoundException extends HttpException implements ProvidesProblemCode
{
    public function __construct()
    {
        parent::__construct(404);
    }

    public function problemCode(): string
    {
        return 'fiqh_run_not_found';
    }
}
