<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Resources\QuizRoomViewResource;
use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

/**
 * The whole room, for a member: after a reconnect, or when a room event is missing (contract §3, §5). With `peek` it only
 * looks (the «مكانك محفوظ» card, outside the room): the member is not marked online.
 */
final class ShowQuizRoomController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(Request $request, string $id): QuizRoomViewResource
    {
        $token = (string) $request->header('Quiz-Member-Token');

        return new QuizRoomViewResource($request->boolean('peek') ? $this->actions->peek($id, $token) : $this->actions->show($id, $token));
    }
}
