<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Requests;

use App\Domains\Fiqh\Data\AskFiqhQuestionData;
use App\Domains\Fiqh\Data\FiqhDeviceAttestationData;
use App\Domains\Fiqh\Exceptions\FiqhDeviceAttestationRequiredException;
use Closure;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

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
            'history' => ['sometimes', 'nullable', 'array', 'max:3'],
            'history.*' => ['array'],
            'history.*.question' => ['required', 'string', $this->historyQuestionLength(...)],
            'all_sections' => ['sometimes', 'boolean'],
            'attestation' => ['required', 'array'],
            'attestation.platform' => ['required', 'string', Rule::in(['ios', 'android'])],
            'attestation.assertion' => ['required', 'string', 'max:8192'],
        ];
    }

    /**
     * The length is measured on the trimmed text; the text itself is not changed (ADR 0106).
     */
    public function toData(): AskFiqhQuestionData
    {
        $validated = $this->validated();

        /** @var array{platform: string, assertion: string} $attestation */
        $attestation = $validated['attestation'];

        /** @var list<array{question: string}> $history */
        $history = $validated['history'] ?? [];

        return new AskFiqhQuestionData(
            question: (string) $validated['question'],
            attestation: new FiqhDeviceAttestationData(
                platform: $attestation['platform'],
                assertion: $attestation['assertion'],
            ),
            history: array_map(
                static fn (array $item): string => (string) $item['question'],
                $history,
            ),
            allSections: (bool) ($validated['all_sections'] ?? false),
        );
    }

    protected function failedValidation(Validator $validator): void
    {
        if (! $this->has('attestation')) {
            throw new FiqhDeviceAttestationRequiredException;
        }

        parent::failedValidation($validator);
    }

    private function questionLength(string $attribute, mixed $value, Closure $fail): void
    {
        $this->assertTrimmedLength($value, self::MIN_LENGTH, 'validation.fiqh_question_length', $fail);
    }

    /**
     * An earlier question may be shorter than a new one, down to one character.
     */
    private function historyQuestionLength(string $attribute, mixed $value, Closure $fail): void
    {
        $this->assertTrimmedLength($value, 1, 'validation.fiqh_history_length', $fail);
    }

    private function assertTrimmedLength(mixed $value, int $minLength, string $message, Closure $fail): void
    {
        // The string rule reports a non-text value; this rule only measures text.
        if (! is_string($value)) {
            return;
        }

        $length = mb_strlen(trim($value));

        if ($length < $minLength || $length > self::MAX_LENGTH) {
            $fail(__($message));
        }
    }
}
