<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** A member leaves the room (contract §3). */
final class LeaveQuizRoomController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(Request $request, string $id): Response
    {
        $this->actions->leave($id, (string) $request->header('Quiz-Member-Token'));

        return response()->noContent();
    }
}
