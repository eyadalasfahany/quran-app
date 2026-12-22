<?php

declare(strict_types=1);

namespace App\Domains\Usage\Http\Controllers;

use App\Domains\Usage\Http\Requests\StoreUsageDailyReportRequest;
use App\Domains\Usage\Http\Resources\UsageReportAnswerResource;
use App\Domains\Usage\Services\UsageReportService;
use App\Http\Controllers\Controller;
use Carbon\CarbonImmutable;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\Resources\Json\JsonResource;

final class StoreUsageDailyReportController extends Controller
{
    public function __construct(private readonly UsageReportService $reports) {}

    #[Response(422, 'A field is not valid, or the proof is in no accepted form.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(429, 'Too many reports from this address.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(503, 'Usage reports are unavailable right now.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    public function __invoke(StoreUsageDailyReportRequest $request): JsonResource
    {
        return new UsageReportAnswerResource($this->reports->record($request->toData(), CarbonImmutable::now()));
    }
}
