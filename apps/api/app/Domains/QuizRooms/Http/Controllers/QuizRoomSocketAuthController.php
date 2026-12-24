<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\SocketAuthQuizRoomRequest;
use App\Domains\QuizRooms\Http\Resources\QuizRoomSocketAuthResource;
use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;

/** Signs the subscription to the room's current channel (contract §3). */
final class QuizRoomSocketAuthController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(SocketAuthQuizRoomRequest $request, string $id): QuizRoomSocketAuthResource
    {
        return new QuizRoomSocketAuthResource($this->actions->socketAuth(
            $id,
            (string) $request->header('Quiz-Member-Token'),
            $request->socketId(),
            $request->channelName(),
        ));
    }
}
