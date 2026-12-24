<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Resources\QuizRoomViewResource;
use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

/** The host removes a member, who is blocked from this room (contract §3). */
final class RemoveQuizRoomMemberController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(Request $request, string $id, int $seat): QuizRoomViewResource
    {
        return new QuizRoomViewResource($this->actions->removeMember($id, (string) $request->header('Quiz-Member-Token'), $seat));
    }
}
