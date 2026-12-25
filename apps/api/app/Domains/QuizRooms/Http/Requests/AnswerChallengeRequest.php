<?php

declare(strict_types=1);

namespace App\Domains\QuizRooms\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/** A challenge answer: the question index (0 to 9) and the position, null when time ran out (contract §6). */
final class AnswerChallengeRequest extends FormRequest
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
            'question_index' => ['required', 'integer', 'min:0', 'max:9'],
            'position' => ['present', 'nullable', 'integer', 'min:0', 'max:3'],
        ];
    }

    public function questionIndex(): int
    {
        return (int) $this->validated('question_index');
    }

    public function position(): ?int
    {
        $position = $this->validated('position');

        return is_int($position) ? $position : null;
    }

    public function memberToken(): string
    {
        return (string) $this->header('Quiz-Member-Token');
    }
}
