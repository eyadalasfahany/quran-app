<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\PreviewQuizRoomRequest;
use App\Domains\QuizRooms\Http\Resources\QuizRoomPreviewResponseResource;
use App\Domains\QuizRooms\Services\QuizPreviewService;
use App\Http\Controllers\Controller;

/** What the room or the challenge looks like before joining (contract §3, §6). */
final class PreviewQuizRoomController extends Controller
{
    public function __construct(private readonly QuizPreviewService $previews) {}

    public function __invoke(PreviewQuizRoomRequest $request): QuizRoomPreviewResponseResource
    {
        return new QuizRoomPreviewResponseResource($this->previews->preview($request->roomLookup(), $request->phoneId()));
    }
}
