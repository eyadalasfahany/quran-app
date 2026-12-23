<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Services;

use App\Domains\Quiz\Data\QuizBankRow;
use App\Domains\Quiz\Exceptions\QuizBankException;

/**
 * Reads the pinned bank file (ADR 0140): checks its SHA-256 first, then decodes every question in bank order. Nothing is
 * trimmed or normalised here; the strings are exactly the file's.
 */
final class QuizBankReader
{
    /**
     * @return list<QuizBankRow>
     *
     * @throws QuizBankException
     */
    public function read(string $path): array
    {
        $bytes = is_file($path) ? file_get_contents($path) : false;

        if (! is_string($bytes)) {
            throw new QuizBankException('The quiz bank is not readable at the given path.');
        }

        $pin = (string) config('quiz.sha256');
        $found = hash('sha256', $bytes);

        if ($pin === '' || ! hash_equals($pin, $found)) {
            throw new QuizBankException('The quiz bank sha256 '.$found.' is not the pinned '.$pin.'; nothing was read.');
        }

        try {
            $decoded = json_decode($bytes, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new QuizBankException('The quiz bank is not valid JSON.');
        }

        if (! is_array($decoded) || ! is_array($decoded['mainCategories'] ?? null)) {
            throw new QuizBankException('The quiz bank has no mainCategories list.');
        }

        $rows = [];

        foreach ($decoded['mainCategories'] as $category) {
            $bank = $this->string($category['englishName'] ?? null);

            foreach ($this->list($category['topics'] ?? null) as $topic) {
                $slug = $this->string($topic['slug'] ?? null);

                foreach ($this->levels($topic['levelsData'] ?? null) as $level => $questions) {
                    foreach ($questions as $question) {
                        $id = $question['id'] ?? null;

                        if (! is_int($id) && ! is_string($id)) {
                            throw new QuizBankException('A question in the quiz bank has no id.');
                        }

                        $rows[] = new QuizBankRow(
                            key: $slug.'/'.$level.'/'.$id,
                            bank: $bank,
                            topic: $slug,
                            level: $level,
                            text: is_string($question['q'] ?? null) ? $question['q'] : null,
                            answers: $this->answers($question['answers'] ?? null),
                            link: is_string($question['link'] ?? null) ? $question['link'] : null,
                        );
                    }
                }
            }
        }

        return $rows;
    }

    private function string(mixed $value): string
    {
        if (! is_string($value)) {
            throw new QuizBankException('The quiz bank has a category or topic without a name.');
        }

        return $value;
    }

    /**
     * @return list<mixed>
     */
    private function list(mixed $value): array
    {
        if (! is_array($value) || ! array_is_list($value)) {
            throw new QuizBankException('The quiz bank has a topics list that is not a list.');
        }

        return $value;
    }

    /**
     * Level number => questions, in bank order. A level name is `level` followed by digits.
     *
     * @return array<int, list<array<string, mixed>>>
     */
    private function levels(mixed $value): array
    {
        if (! is_array($value)) {
            throw new QuizBankException('The quiz bank has a topic without levelsData.');
        }

        $levels = [];

        foreach ($value as $name => $questions) {
            $digits = preg_replace('/^level/', '', (string) $name);

            if (! is_string($digits) || ! ctype_digit($digits) || ! is_array($questions) || ! array_is_list($questions)) {
                throw new QuizBankException('The quiz bank has a level that is not a numbered list of questions.');
            }

            $levels[(int) $digits] = $questions;
        }

        return $levels;
    }

    /**
     * @return list<array{answer: ?string, t: int}>
     */
    private function answers(mixed $value): array
    {
        if (! is_array($value)) {
            return [];
        }

        $answers = [];

        foreach ($value as $answer) {
            $answers[] = [
                'answer' => is_array($answer) && is_string($answer['answer'] ?? null) ? $answer['answer'] : null,
                't' => is_array($answer) && is_numeric($answer['t'] ?? null) ? (int) $answer['t'] : 0,
            ];
        }

        return $answers;
    }
}
