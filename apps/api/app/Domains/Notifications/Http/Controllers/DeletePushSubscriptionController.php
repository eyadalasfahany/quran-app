<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Http\Controllers;

use App\Domains\Notifications\Http\Requests\DeletePushSubscriptionRequest;
use App\Domains\Notifications\Services\PushSubscriptionService;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\Response as HttpResponse;

final class DeletePushSubscriptionController extends Controller
{
    public function __construct(private readonly PushSubscriptionService $subscriptions) {}

    #[Response(422, 'The token is not valid.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    #[Response(429, 'Too many requests from this address.', mediaType: 'application/problem+json', type: '\App\Support\ProblemDetails\ProblemDetailsResource')]
    public function __invoke(DeletePushSubscriptionRequest $request): HttpResponse
    {
        $this->subscriptions->unregister($request->token());

        return response()->noContent();
    }
}
