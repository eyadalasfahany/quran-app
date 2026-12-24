<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Resources\QuizRoomGameAnswersResource;
use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

/** Everyone's answers to every question of the finished game, for a member (contract §3). */
final class ShowQuizRoomAnswersController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(Request $request, string $id): QuizRoomGameAnswersResource
    {
        return new QuizRoomGameAnswersResource($this->actions->gameAnswers($id, (string) $request->header('Quiz-Member-Token')));
    }
}
