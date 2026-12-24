<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\PreviewQuizRoomRequest;
use App\Domains\QuizRooms\Http\Resources\QuizRoomPreviewResponseResource;
use App\Domains\QuizRooms\Services\QuizRoomService;
use App\Http\Controllers\Controller;

/** What the room looks like before joining (contract §3). */
final class PreviewQuizRoomController extends Controller
{
    public function __construct(private readonly QuizRoomService $rooms) {}

    public function __invoke(PreviewQuizRoomRequest $request): QuizRoomPreviewResponseResource
    {
        return new QuizRoomPreviewResponseResource($this->rooms->preview($request->roomLookup(), $request->phoneId()));
    }
}
