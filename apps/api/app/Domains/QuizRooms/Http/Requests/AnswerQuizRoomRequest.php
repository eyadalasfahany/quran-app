<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class AnswerQuizRoomRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'game_number' => ['required', 'integer', 'min:1'],
            'question_index' => ['required', 'integer', 'min:0', 'max:19'],
            'position' => ['required', 'integer', 'min:0', 'max:3'],
        ];
    }

    public function gameNumber(): int
    {
        return (int) $this->validated('game_number');
    }

    public function questionIndex(): int
    {
        return (int) $this->validated('question_index');
    }

    public function position(): int
    {
        return (int) $this->validated('position');
    }
}
