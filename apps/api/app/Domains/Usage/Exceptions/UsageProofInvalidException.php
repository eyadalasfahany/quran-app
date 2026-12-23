<?php

declare(strict_types=1);

namespace App\Domains\Usage\Exceptions;

use App\Support\ProblemDetails\ProvidesProblemCode;
use Symfony\Component\HttpKernel\Exception\HttpException;

/**
 * The proof is in none of the accepted forms, or its form does not match the platform. The proof is never echoed.
 */
final class UsageProofInvalidException extends HttpException implements ProvidesProblemCode
{
    public function __construct()
    {
        parent::__construct(422);
    }

    public function problemCode(): string
    {
        return 'usage_proof_invalid';
    }
}
