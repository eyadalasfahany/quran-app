<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Controllers;

use App\Domains\Fiqh\Http\Requests\AskFiqhQuestionRequest;
use App\Domains\Fiqh\Services\FiqhQuestionService;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\JsonResponse;

/**
 * Starts a run of the fiqh assistant (ADR 0107). The middleware answers 404 when the assistant is off or not configured.
 */
final class StartFiqhQuestionController extends Controller
{
    public function __construct(private readonly FiqhQuestionService $questions) {}

    #[Response(404, 'The assistant is off or not configured.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(403, 'Device attestation could not be verified (code fiqh_device_untrusted).', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(422, 'The question or device attestation is missing or invalid.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(429, 'Too many requests: per-minute limit, daily device question limit (fiqh_device_limit_reached), or daily spend cap (fiqh_daily_spend_cap_reached).', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(503, 'The service is unreachable or did not answer as expected.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    public function __invoke(AskFiqhQuestionRequest $request): JsonResponse
    {
        $id = $this->questions->ask($request->toData());

        return response()->json(['id' => $id, 'status' => 'queued'], 202);
    }
}
