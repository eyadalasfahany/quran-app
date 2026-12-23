<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Controllers;

use App\Domains\Fiqh\Http\Resources\FiqhSourceListResource;
use App\Domains\Fiqh\Services\FiqhQuestionService;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;

/**
 * The books and muftis the asker can untick in the source sheet (ADR 0114). The middleware answers 404 when the
 * assistant is off or not configured.
 */
final class ShowFiqhSourcesController extends Controller
{
    public function __construct(private readonly FiqhQuestionService $questions) {}

    #[Response(404, 'The assistant is off or not configured.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(429, 'Too many requests, or the service is busy.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(503, 'The service is unreachable or did not answer as expected.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    public function __invoke(): FiqhSourceListResource
    {
        return new FiqhSourceListResource($this->questions->sources());
    }
}
