<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use App\Domains\QuizRooms\Data\RoomOptions;
use App\Domains\QuizRooms\Enums\RoomDifficulty;
use App\Domains\QuizRooms\Enums\RoomMode;
use Illuminate\Validation\Rule;

/**
 * The room options, validated the same way for create and for the options PATCH (contract §2, plan §2).
 */
trait ValidatesRoomOptions
{
    /**
     * @return array<string, mixed>
     */
    protected function optionRules(): array
    {
        // The categories of both banks (ADR 0155).
        $categories = array_values(array_unique([
            ...array_column((array) config('quiz.categories'), 'slug'),
            ...array_column((array) config('quiz.iman.categories'), 'slug'),
        ]));

        return [
            'options' => ['required', 'array'],
            'options.mode' => ['required', Rule::enum(RoomMode::class)],
            'options.teams' => ['required', 'boolean'],
            'options.seconds' => ['required', 'integer', Rule::in([10, 15, 20, 30])],
            'options.question_count' => ['required', 'integer', Rule::in([5, 10, 20])],
            'options.member_limit' => ['required', 'integer', 'min:2', 'max:10'],
            'options.categories' => ['present', 'array', 'list', 'distinct', 'max:15'],
            'options.categories.*' => ['string', Rule::in($categories)],
            'options.difficulty' => ['required', Rule::enum(RoomDifficulty::class)],
        ];
    }

    protected function roomOptions(): RoomOptions
    {
        /** @var array{mode: string, teams: bool, seconds: int, question_count: int, member_limit: int, categories: list<string>, difficulty: string} $options */
        $options = $this->validated('options');

        return RoomOptions::fromStorage([
            'mode' => $options['mode'],
            'teams' => $options['teams'],
            'seconds' => $options['seconds'],
            'question_count' => $options['question_count'],
            'member_limit' => $options['member_limit'],
            'categories' => $options['categories'],
            'difficulty' => $options['difficulty'],
        ]);
    }
}
