<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Requests;

use App\Domains\Fiqh\Data\AskFiqhQuestionData;
use Closure;
use Illuminate\Foundation\Http\FormRequest;

final class AskFiqhQuestionRequest extends FormRequest
{
    public const int MIN_LENGTH = 3;

    public const int MAX_LENGTH = 500;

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
            'question' => ['required', 'string', $this->questionLength(...)],
        ];
    }

    /**
     * The length is measured on the trimmed text; the text itself is not changed (ADR 0106).
     */
    public function toData(): AskFiqhQuestionData
    {
        return new AskFiqhQuestionData(question: (string) $this->validated()['question']);
    }

    private function questionLength(string $attribute, mixed $value, Closure $fail): void
    {
        // The string rule reports a non-text value; this rule only measures text.
        if (! is_string($value)) {
            return;
        }

        $length = mb_strlen(trim($value));

        if ($length < self::MIN_LENGTH || $length > self::MAX_LENGTH) {
            $fail(__('validation.fiqh_question_length'));
        }
    }
}
