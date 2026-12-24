<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\JoinChallengeRequest;
use App\Domains\QuizRooms\Http\Resources\QuizChallengeAttemptResource;
use App\Domains\QuizRooms\Services\ChallengeService;
use App\Http\Controllers\Controller;

/** Joins a challenge by code or invite key; the answer carries the token (contract §6). */
final class JoinChallengeController extends Controller
{
    public function __construct(private readonly ChallengeService $challenges) {}

    public function __invoke(JoinChallengeRequest $request): QuizChallengeAttemptResource
    {
        return new QuizChallengeAttemptResource($this->challenges->join($request->roomLookup(), $request->icon(), $request->challengeName(), $request->phoneId()));
    }
}
