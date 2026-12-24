<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Requests\UpdateQuizRoomMemberRequest;
use App\Domains\QuizRooms\Http\Resources\QuizRoomViewResource;
use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;

/** A member's own icon, name, team or ready (contract §3). */
final class UpdateQuizRoomMemberController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(UpdateQuizRoomMemberRequest $request, string $id): QuizRoomViewResource
    {
        return new QuizRoomViewResource($this->actions->updateMember($id, $request->header('Quiz-Member-Token') ?? '', $request->changes()));
    }
}
