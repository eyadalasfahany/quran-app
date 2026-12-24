<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\UpdateQuizRoomOptionsRequest;
use App\Domains\QuizRooms\Http\Resources\QuizRoomViewResource;
use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;

/** The host changes the options (contract §3). */
final class UpdateQuizRoomOptionsController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(UpdateQuizRoomOptionsRequest $request, string $id): QuizRoomViewResource
    {
        return new QuizRoomViewResource($this->actions->updateOptions($id, $request->header('Quiz-Member-Token') ?? '', $request->options()));
    }
}
