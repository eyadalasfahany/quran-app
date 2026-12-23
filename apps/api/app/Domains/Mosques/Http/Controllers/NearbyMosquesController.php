<?php

declare(strict_types=1);

namespace App\Domains\Mosques\Http\Controllers;

use App\Domains\Mosques\Http\Requests\NearbyMosquesRequest;
use App\Domains\Mosques\Http\Resources\NearbyMosquesResource;
use App\Domains\Mosques\Services\NearbyMosques;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;

/**
 * Mosques near a point, from the extract this server hosts (ADR 0122). Public, no token.
 */
final class NearbyMosquesController extends Controller
{
    public function __construct(private readonly NearbyMosques $mosques) {}

    #[Response(422, 'The point is not a valid coordinate.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    public function __invoke(NearbyMosquesRequest $request): NearbyMosquesResource
    {
        return new NearbyMosquesResource($this->mosques->around($request->toData()));
    }
}
