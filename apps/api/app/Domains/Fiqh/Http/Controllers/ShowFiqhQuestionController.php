<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Controllers;

use App\Domains\Fiqh\Http\Resources\FiqhRunResource;
use App\Domains\Fiqh\Services\FiqhQuestionService;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;

/**
 * Reads one run: its status, the progress so far and, once done, the answer (ADR 0106).
 */
final class ShowFiqhQuestionController extends Controller
{
    public function __construct(private readonly FiqhQuestionService $questions) {}

    #[Response(404, 'The assistant is off, or no run has this id.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(503, 'The service is unreachable or did not answer as expected.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    public function __invoke(string $id): FiqhRunResource
    {
        return new FiqhRunResource($this->questions->status($id));
    }
}
