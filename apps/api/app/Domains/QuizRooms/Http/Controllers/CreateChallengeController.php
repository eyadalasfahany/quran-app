<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\CreateChallengeRequest;
use App\Domains\QuizRooms\Http\Resources\QuizChallengeAttemptResource;
use App\Domains\QuizRooms\Services\ChallengeService;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\JsonResponse;

/** Creates a challenge; the creator is the host and is already on the first question (contract §6). */
final class CreateChallengeController extends Controller
{
    public function __construct(private readonly ChallengeService $challenges) {}

    #[Response(201)]
    public function __invoke(CreateChallengeRequest $request): JsonResponse
    {
        $view = $this->challenges->create($request->icon(), $request->challengeName(), $request->phoneId());

        return (new QuizChallengeAttemptResource($view))->response()->setStatusCode(201);
    }
}
