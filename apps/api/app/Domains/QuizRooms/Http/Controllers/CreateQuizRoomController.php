<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\CreateQuizRoomRequest;
use App\Domains\QuizRooms\Http\Resources\QuizRoomJoinedResource;
use App\Domains\QuizRooms\Services\QuizRoomService;
use App\Http\Controllers\Controller;
use Dedoc\Scramble\Attributes\Response;
use Illuminate\Http\JsonResponse;

/** Creates a room; the creator is in seat 1 and gets the token (contract §3). */
final class CreateQuizRoomController extends Controller
{
    public function __construct(private readonly QuizRoomService $rooms) {}

    #[Response(201)]
    public function __invoke(CreateQuizRoomRequest $request): JsonResponse
    {
        $view = $this->rooms->create($request->visibility(), $request->options(), $request->icon(), $request->roomName(), $request->phoneId());

        return (new QuizRoomJoinedResource($view))->response()->setStatusCode(201);
    }
}
