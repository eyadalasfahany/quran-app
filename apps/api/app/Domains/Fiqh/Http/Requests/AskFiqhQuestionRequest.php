<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Http\Requests;

use App\Domains\Fiqh\Data\AskFiqhQuestionData;
use App\Domains\Fiqh\Data\FiqhDeviceAttestationData;
use App\Domains\Fiqh\Data\FiqhSourceSelectionData;
use App\Domains\Fiqh\Enums\FiqhAnswerMode;
use App\Domains\Fiqh\Enums\FiqhBranch;
use App\Domains\Fiqh\Exceptions\FiqhDeviceAttestationRequiredException;
use Closure;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class AskFiqhQuestionRequest extends FormRequest
{
    public const int MIN_LENGTH = 3;

    public const int MAX_LENGTH = 500;

    /** A sanity cap on one request (the service's MAX_EXCLUDED), far above the library's books and muftis. */
    public const int MAX_EXCLUDED = 500;

    public const int MAX_SOURCE_NAME_LENGTH = 300;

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
            'mode' => ['sometimes', Rule::enum(FiqhAnswerMode::class)],
            'sources' => ['sometimes', 'array:branches,excluded_books,excluded_authors'],
            'sources.branches' => ['sometimes', 'array', 'min:1', 'max:'.count(FiqhBranch::cases())],
            'sources.branches.*' => ['filled', 'string', Rule::enum(FiqhBranch::class), 'distinct'],
            'sources.excluded_books' => ['sometimes', 'array', 'max:'.self::MAX_EXCLUDED],
            'sources.excluded_books.*' => $this->sourceNameRules(),
            'sources.excluded_authors' => ['sometimes', 'array', 'max:'.self::MAX_EXCLUDED],
            'sources.excluded_authors.*' => $this->sourceNameRules(),
            'attestation' => ['required', 'array'],
            'attestation.platform' => ['required', 'string', Rule::in(['ios', 'android'])],
            'attestation.assertion' => ['required', 'string', 'max:16384'],
            'push_token' => ['sometimes', 'string', 'max:220', 'regex:/^ExponentPushToken\[[A-Za-z0-9_-]{1,200}\]\z/'],
            'locale' => ['required_with:push_token', 'string', Rule::in(['ar', 'en'])],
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
            mode: FiqhAnswerMode::from((string) ($validated['mode'] ?? FiqhAnswerMode::Detailed->value)),
            sources: $this->sources($validated['sources'] ?? null),
            pushToken: isset($validated['push_token']) ? (string) $validated['push_token'] : null,
            locale: isset($validated['locale']) ? (string) $validated['locale'] : null,
        );
    }

    /**
     * The selection, or null when the sheet left everything ticked: the service then searches as before.
     */
    private function sources(mixed $sources): ?FiqhSourceSelectionData
    {
        if (! is_array($sources)) {
            return null;
        }

        /** @var array<int, string>|null $branches */
        $branches = $sources['branches'] ?? null;
        /** @var array<int, string> $books */
        $books = $sources['excluded_books'] ?? [];
        /** @var array<int, string> $authors */
        $authors = $sources['excluded_authors'] ?? [];

        $selection = new FiqhSourceSelectionData(
            branches: $branches === null ? null : array_values(array_map(
                static fn (string $branch): FiqhBranch => FiqhBranch::from($branch),
                $branches,
            )),
            excludedBooks: array_values(array_unique($books)),
            excludedAuthors: array_values(array_unique($authors)),
        );

        return $selection->isEverything() ? null : $selection;
    }

    /**
     * A name is sent exactly as the source list gave it; one with no visible letter is refused.
     *
     * @return list<string>
     */
    private function sourceNameRules(): array
    {
        return ['filled', 'string', 'max:'.self::MAX_SOURCE_NAME_LENGTH, 'regex:/\S/u'];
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
