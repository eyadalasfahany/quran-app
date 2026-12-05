<?php

declare(strict_types=1);

namespace App\Integrations\FiqhAgent;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * The service's queue is full (its own 429). The Retry-After is a fixed minute: a run takes longer than that.
 */
final class FiqhAgentBusyException extends HttpException implements ProvidesProblemCode
{
    public function __construct()
    {
        parent::__construct(429, headers: ['Retry-After' => '60']);
    }

    public function problemCode(): string
    {
        return 'fiqh_agent_busy';
    }
}
