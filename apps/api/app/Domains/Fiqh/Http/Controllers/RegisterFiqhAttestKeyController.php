<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Controllers;

use App\Domains\Fiqh\Http\Requests\RegisterFiqhAttestKeyRequest;
use App\Domains\Fiqh\Services\FiqhAttestationService;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

/**
 * Registers an iOS App Attest key over a challenge (ADR 0133). A refused attestation is the same 403 whatever failed.
 */
final class RegisterFiqhAttestKeyController extends Controller
{
    public function __construct(private readonly FiqhAttestationService $attestation) {}

    #[Response(404, 'The assistant is off or not configured.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(403, 'The attestation or challenge could not be verified (code fiqh_device_untrusted).', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(422, 'The key id, attestation or challenge is missing or invalid.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(429, 'Too many attestation requests from this address (code fiqh_agent_busy).', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    public function __invoke(RegisterFiqhAttestKeyRequest $request): HttpResponse
    {
        $this->attestation->registerKey($request->toData());

        return response()->noContent();
    }
}
