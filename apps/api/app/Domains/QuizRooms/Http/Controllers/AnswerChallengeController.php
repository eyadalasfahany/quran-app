<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\AnswerChallengeRequest;
use App\Domains\QuizRooms\Http\Resources\QuizChallengeAttemptResource;
use App\Domains\QuizRooms\Services\ChallengeService;
use App\Http\Controllers\Controller;

/** The caller's answer to the open question; the answer comes back with its reveal (contract §6). */
final class AnswerChallengeController extends Controller
{
    public function __construct(private readonly ChallengeService $challenges) {}

    public function __invoke(AnswerChallengeRequest $request, string $id): QuizChallengeAttemptResource
    {
        return new QuizChallengeAttemptResource($this->challenges->answer($id, $request->memberToken(), $request->questionIndex(), $request->position()));
    }
}
