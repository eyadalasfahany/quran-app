<?php

declare(strict_types=1);

namespace App\Integrations\FiqhAgent;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * The service cannot be reached, rejects the key, fails, or answers with a body that does not match the contract.
 */
final class FiqhAgentUnavailableException extends HttpException implements ProvidesProblemCode
{
    public function __construct()
    {
        parent::__construct(503);
    }

    public function problemCode(): string
    {
        return 'fiqh_agent_unavailable';
    }
}
