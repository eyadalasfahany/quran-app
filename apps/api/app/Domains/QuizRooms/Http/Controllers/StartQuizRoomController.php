<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Resources\QuizRoomViewResource;
use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

/** The host starts a game (contract §3, §5). */
final class StartQuizRoomController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(Request $request, string $id): QuizRoomViewResource
    {
        return new QuizRoomViewResource($this->actions->start($id, (string) $request->header('Quiz-Member-Token')));
    }
}
