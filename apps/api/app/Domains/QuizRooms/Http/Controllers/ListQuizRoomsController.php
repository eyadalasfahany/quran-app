<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Controllers;

use App\Domains\QuizRooms\Http\Resources\QuizRoomPreviewResource;
use App\Domains\QuizRooms\Services\QuizRoomService;
use App\Http\Controllers\Controller;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

/** Public rooms that can be joined now, newest first (contract §3). */
final class ListQuizRoomsController extends Controller
{
    public function __construct(private readonly QuizRoomService $rooms) {}

    public function __invoke(): AnonymousResourceCollection
    {
        return QuizRoomPreviewResource::collection($this->rooms->publicRooms());
    }
}
