<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\JoinQuizRoomRequest;
use App\Domains\QuizRooms\Http\Resources\QuizRoomJoinedResource;
use App\Domains\QuizRooms\Services\QuizRoomService;
use App\Http\Controllers\Controller;

/** Joins by code, public room id or invite key; the answer carries the token (contract §3). */
final class JoinQuizRoomController extends Controller
{
    public function __construct(private readonly QuizRoomService $rooms) {}

    public function __invoke(JoinQuizRoomRequest $request): QuizRoomJoinedResource
    {
        return new QuizRoomJoinedResource($this->rooms->join($request->roomLookup(), $request->icon(), $request->roomName(), $request->phoneId()));
    }
}
