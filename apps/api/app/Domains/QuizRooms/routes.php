<?php

declare(strict_types=1);

use App\Domains\QuizRooms\Http\Controllers\AnswerChallengeController;
use App\Domains\QuizRooms\Http\Controllers\AnswerQuizRoomController;
use App\Domains\QuizRooms\Http\Controllers\AwayQuizRoomController;
use App\Domains\QuizRooms\Http\Controllers\CloseQuizRoomController;
use App\Domains\QuizRooms\Http\Controllers\CreateChallengeController;
use App\Domains\QuizRooms\Http\Controllers\CreateQuizRoomController;
use App\Domains\QuizRooms\Http\Controllers\JoinChallengeController;
use App\Domains\QuizRooms\Http\Controllers\JoinQuizRoomController;
use App\Domains\QuizRooms\Http\Controllers\LeaveQuizRoomController;
use App\Domains\QuizRooms\Http\Controllers\ListQuizRoomsController;
use App\Domains\QuizRooms\Http\Controllers\NextChallengeController;
use App\Domains\QuizRooms\Http\Controllers\PreviewQuizRoomController;
use App\Domains\QuizRooms\Http\Controllers\QuizRoomSocketAuthController;
use App\Domains\QuizRooms\Http\Controllers\RematchQuizRoomController;
use App\Domains\QuizRooms\Http\Controllers\RemoveQuizRoomMemberController;
use App\Domains\QuizRooms\Http\Controllers\ShowChallengeController;
use App\Domains\QuizRooms\Http\Controllers\ShowQuizRoomAnswersController;
use App\Domains\QuizRooms\Http\Controllers\ShowQuizRoomController;
use App\Domains\QuizRooms\Http\Controllers\StartQuizRoomController;
use App\Domains\QuizRooms\Http\Controllers\UpdateQuizRoomMemberController;
use App\Domains\QuizRooms\Http\Controllers\UpdateQuizRoomOptionsController;
use Illuminate\Support\Facades\Route;

// Every route answers with no-store (contract §3: the member token and the room are private). Member routes share one
// limit per token; the public list, preview and join have their own (config/quiz_rooms.php).
Route::prefix('quiz/rooms')
    ->middleware('no-store')
    ->name('quiz.rooms.')
    ->group(function (): void {
        Route::get('/', ListQuizRoomsController::class)
            ->middleware('throttle:quiz-rooms-list')
            ->name('index');

        Route::post('/', CreateQuizRoomController::class)
            ->middleware('throttle:quiz-rooms-create')
            ->name('store');

        Route::post('preview', PreviewQuizRoomController::class)
            ->middleware('throttle:quiz-rooms-lookup')
            ->name('preview');

        Route::post('join', JoinQuizRoomController::class)
            ->middleware('throttle:quiz-rooms-lookup')
            ->name('join');

        Route::middleware('throttle:quiz-room-member')
            ->where(['id' => '[0-9a-z]{26}'])
            ->group(function (): void {
                Route::get('{id}', ShowQuizRoomController::class)->name('show');
                Route::patch('{id}', UpdateQuizRoomOptionsController::class)->name('options');
                Route::patch('{id}/me', UpdateQuizRoomMemberController::class)->name('me');
                Route::post('{id}/start', StartQuizRoomController::class)->name('start');
                Route::post('{id}/rematch', RematchQuizRoomController::class)->name('rematch');
                Route::post('{id}/answers', AnswerQuizRoomController::class)->name('answers');
                Route::get('{id}/answers', ShowQuizRoomAnswersController::class)->name('answers.index');
                Route::post('{id}/away', AwayQuizRoomController::class)->name('away');
                Route::post('{id}/leave', LeaveQuizRoomController::class)->name('leave');
                Route::delete('{id}/members/{seat}', RemoveQuizRoomMemberController::class)->whereNumber('seat')->name('members.remove');
                Route::delete('{id}', CloseQuizRoomController::class)->name('close');
                Route::post('{id}/socket-auth', QuizRoomSocketAuthController::class)->name('socket-auth');
            });
    });

// «تحدَّ صديقك» (contract §6): the same no-store and limits as rooms; create has its own limit.
Route::prefix('quiz/challenges')
    ->middleware('no-store')
    ->name('quiz.challenges.')
    ->group(function (): void {
        Route::post('/', CreateChallengeController::class)
            ->middleware('throttle:quiz-challenges-create')
            ->name('store');

        Route::post('join', JoinChallengeController::class)
            ->middleware('throttle:quiz-rooms-lookup')
            ->name('join');

        Route::middleware('throttle:quiz-room-member')
            ->where(['id' => '[0-9a-z]{26}'])
            ->group(function (): void {
                Route::get('{id}', ShowChallengeController::class)->name('show');
                Route::post('{id}/next', NextChallengeController::class)->name('next');
                Route::post('{id}/answers', AnswerChallengeController::class)->name('answers');
            });
    });
