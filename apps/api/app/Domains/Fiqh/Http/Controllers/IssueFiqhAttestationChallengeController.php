<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Controllers;

use App\Domains\Fiqh\Services\FiqhAttestationService;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\JsonResponse;

/**
 * Issues the one-time challenge an iOS App Attest key is made over (ADR 0133). The middleware answers 404 when the
 * assistant is off.
 */
final class IssueFiqhAttestationChallengeController extends Controller
{
    public function __construct(private readonly FiqhAttestationService $attestation) {}

    #[Response(404, 'The assistant is off or not configured.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(429, 'Too many attestation requests from this address (code fiqh_agent_busy).', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    public function __invoke(): JsonResponse
    {
        return response()->json(['challenge' => $this->attestation->issueChallenge()], 201);
    }
}
