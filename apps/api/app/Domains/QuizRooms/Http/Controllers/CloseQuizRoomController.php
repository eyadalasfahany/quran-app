<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Services\QuizRoomActions;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

/** The host closes the room for everyone (contract §3, §4). */
final class CloseQuizRoomController extends Controller
{
    public function __construct(private readonly QuizRoomActions $actions) {}

    public function __invoke(Request $request, string $id): Response
    {
        $this->actions->close($id, (string) $request->header('Quiz-Member-Token'));

        return response()->noContent();
    }
}
