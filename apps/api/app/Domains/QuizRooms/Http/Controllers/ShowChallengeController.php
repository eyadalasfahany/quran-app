<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Resources\QuizChallengeAttemptResource;
use App\Domains\QuizRooms\Services\ChallengeService;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

/** The caller's attempt now: after a reconnect, or to see a closed question (contract §6). */
final class ShowChallengeController extends Controller
{
    public function __construct(private readonly ChallengeService $challenges) {}

    public function __invoke(Request $request, string $id): QuizChallengeAttemptResource
    {
        return new QuizChallengeAttemptResource($this->challenges->show($id, (string) $request->header('Quiz-Member-Token')));
    }
}
