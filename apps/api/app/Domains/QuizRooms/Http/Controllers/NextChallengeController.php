<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Resources\QuizChallengeAttemptResource;
use App\Domains\QuizRooms\Services\ChallengeService;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

/** Starts the caller's next question; a repeated call returns the open one unchanged (contract §6). */
final class NextChallengeController extends Controller
{
    public function __construct(private readonly ChallengeService $challenges) {}

    public function __invoke(Request $request, string $id): QuizChallengeAttemptResource
    {
        return new QuizChallengeAttemptResource($this->challenges->next($id, (string) $request->header('Quiz-Member-Token')));
    }
}
