<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** The member's app went to the background: they are shown offline at once in the lobby and after a game (contract §3). */
final class AwayQuizRoomController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(Request $request, string $id): Response
    {
        $this->actions->away($id, (string) $request->header('Quiz-Member-Token'));

        return response()->noContent();
    }
}
