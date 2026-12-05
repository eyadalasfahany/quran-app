<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Controllers;

use App\Domains\Fiqh\Http\Requests\AskFiqhQuestionRequest;
use App\Domains\Fiqh\Services\FiqhQuestionService;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\JsonResponse;

/**
 * Starts a run of the fiqh preview (ADR 0106). Development only: the middleware answers 404 elsewhere.
 */
final class StartFiqhQuestionController extends Controller
{
    public function __construct(private readonly FiqhQuestionService $questions) {}

    #[Response(404, 'The preview is off, not configured, or the app runs in production.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(422, 'The question is missing or its length is not 3 to 500 characters.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(429, 'The service is busy or this address has asked too many questions this minute.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(503, 'The service is unreachable or did not answer as expected.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    public function __invoke(AskFiqhQuestionRequest $request): JsonResponse
    {
        $id = $this->questions->ask($request->toData());

        return response()->json(['id' => $id, 'status' => 'queued'], 202);
    }
}
