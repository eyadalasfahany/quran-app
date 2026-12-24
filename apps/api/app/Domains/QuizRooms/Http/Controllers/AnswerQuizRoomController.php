<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\AnswerQuizRoomRequest;
use App\Domains\QuizRooms\Http\Resources\QuizRoomAnswerResource;
use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;

/** A member's answer to the current question (contract §3). */
final class AnswerQuizRoomController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(AnswerQuizRoomRequest $request, string $id): QuizRoomAnswerResource
    {
        $change = $this->actions->answer(
            $id,
            (string) $request->header('Quiz-Member-Token'),
            $request->gameNumber(),
            $request->questionIndex(),
            $request->position(),
        );

        return new QuizRoomAnswerResource($change);
    }
}
