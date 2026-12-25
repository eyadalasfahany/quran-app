<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Services;

use App\Domains\Quiz\Data\QuizBankRow;
use App\Domains\Quiz\Exceptions\QuizBankException;
use App\Support\QuranText\SearchTextNormalizer;

/**
 * Reads the second bank, «تحدي الإيمان» (ADR 0155), into the same picks as Dorar's. The bank writes the right answer first in
 * almost every question, so the options are put in an order drawn from the question's key: mixed, and the same on every
 * import. Texts are kept byte for byte. Left out: the reviewed ids of `excluded_file`, repeats of an earlier question, and
 * rows that cannot work (no text, not four different options, no right one).
 */
final class ImanBankReader
{
    private const int OPTIONS = 4;

    public function __construct(private readonly SearchTextNormalizer $normalizer) {}

    /**
     * @return array{picks: list<array{category: int, row: QuizBankRow}>, skipped: array<string, int>}
     *
     * @throws QuizBankException
     */
    public function read(string $path): array
    {
        $categories = $this->categoryIds();
        $levels = (array) config('quiz.iman.levels', []);
        $excluded = $this->excluded();
        $picks = [];
        $skipped = [];
        $seen = [];

        foreach ($this->questions($path) as $question) {
            $id = $question['id'] ?? null;
            $bank = $question['cat'] ?? null;
            $level = $question['lvl'] ?? null;

            if (! is_string($id) || ! is_string($bank) || ! isset($categories[$bank]) || ! is_string($level) || ! isset($levels[$level])) {
                throw new QuizBankException('The second quiz bank has a question without a known id, category or level.');
            }

            $text = $this->arabic($question['q'] ?? null);
            $answers = $this->answers($question, $id);
            $same = $this->normalizer->normalize($text ?? '');
            $reason = $excluded[$id] ?? match (true) {
                $text === null || $answers === null => 'broken row',
                isset($seen[$same]) => 'repeats an earlier question',
                default => null,
            };

            if ($reason !== null) {
                $skipped[$reason] = ($skipped[$reason] ?? 0) + 1;

                continue;
            }

            $seen[$same] = true;
            $picks[] = [
                'category' => $categories[$bank],
                'row' => new QuizBankRow(
                    key: 'iman/'.$id,
                    bank: $bank,
                    topic: $bank,
                    level: (int) $levels[$level],
                    text: $text,
                    answers: $answers ?? [],
                    link: null,
                ),
            ];
        }

        if ($picks === []) {
            throw new QuizBankException('The second quiz bank has no usable question.');
        }

        return ['picks' => $picks, 'skipped' => $skipped];
    }

    /**
     * @return list<array<string, mixed>>
     *
     * @throws QuizBankException
     */
    private function questions(string $path): array
    {
        $bytes = is_file($path) ? file_get_contents($path) : false;
        $pin = (string) config('quiz.iman.sha256');

        if (! is_string($bytes) || $pin === '' || ! hash_equals($pin, hash('sha256', $bytes))) {
            throw new QuizBankException('The second quiz bank is not readable or is not the pinned file; nothing was read.');
        }

        $decoded = json_decode($bytes, true);

        if (! is_array($decoded) || ! array_is_list($decoded)) {
            throw new QuizBankException('The second quiz bank is not a JSON list.');
        }

        return $decoded;
    }

    /**
     * @param  array<string, mixed>  $question
     * @return ?list<array{answer: string, t: int}> Null when the row does not have four different options and a right one.
     */
    private function answers(array $question, string $id): ?array
    {
        $options = is_array($question['options'] ?? null) ? array_values($question['options']) : [];
        $right = $question['ans'] ?? null;
        $answers = [];

        foreach ($options as $index => $option) {
            $text = $this->arabic($option);

            if ($text === null) {
                return null;
            }

            $answers[hash('sha256', $id.'/'.$index)] = ['answer' => $text, 't' => $index === $right ? 1 : 0];
        }

        $different = array_unique(array_map(fn (array $answer): string => trim($answer['answer']), $answers));

        if (count($different) !== self::OPTIONS || count($answers) !== self::OPTIONS || array_sum(array_column($answers, 't')) !== 1) {
            return null;
        }

        ksort($answers, SORT_STRING);

        return array_values($answers);
    }

    private function arabic(mixed $value): ?string
    {
        $text = is_array($value) ? ($value['ar'] ?? null) : null;

        return is_string($text) && trim($text) !== '' ? $text : null;
    }

    /**
     * @return array<string, int> The bank's category => our category id (its place in the config list).
     */
    private function categoryIds(): array
    {
        $ids = [];

        foreach ((array) config('quiz.iman.categories', []) as $index => $category) {
            foreach ((array) $category['banks'] as $bank) {
                $ids[(string) $bank] = $index + 1;
            }
        }

        return $ids;
    }

    /**
     * @return array<string, string> Question id => why it is left out.
     *
     * @throws QuizBankException
     */
    private function excluded(): array
    {
        $file = (string) config('quiz.iman.excluded_file');
        $reasons = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;

        if (! is_array($reasons)) {
            throw new QuizBankException('The list of left-out questions is missing or is not valid JSON.');
        }

        $excluded = [];

        foreach ($reasons as $reason => $ids) {
            foreach ((array) $ids as $id) {
                $excluded[(string) $id] = (string) $reason;
            }
        }

        return $excluded;
    }
}
