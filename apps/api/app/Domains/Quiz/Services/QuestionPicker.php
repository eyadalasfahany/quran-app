<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Services;

use App\Domains\Quiz\Data\QuizBankRow;
use App\Domains\Quiz\Exceptions\QuizBankException;

/**
 * The port of the picker that ran before the database existed (ADR 0140). It takes questions evenly from each category's
 * topics and levels, in turns over the topics, and skips only rows that cannot work in the app. It is not a content review.
 *
 * Rules, all from the port: a row is broken when its question or an option is empty, when it does not have three options with
 * one right answer, or when two options repeat (compared without vowel marks and with runs of whitespace collapsed); an exact
 * duplicate of an earlier good row (same question and same options) is skipped too. `need` is the category total times the
 * level's share, divided down. Only the stored text is kept exactly as the bank has it.
 */
final class QuestionPicker
{
    /** Harakat, tatweel and the dagger alef are removed for comparison only. */
    private const string MARKS = '/[\x{064B}-\x{0652}\x{0670}\x{0640}]/u';

    /**
     * Whitespace as Python's `\s` reads it in the original picker: ASCII whitespace, the C0 separators and the Unicode spaces.
     */
    private const string SPACES = '/[\t\n\x0B\f\r \x{1C}-\x{1F}\x{85}\x{A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}]+/u';

    /**
     * @param  list<QuizBankRow>  $rows  The bank in its own order.
     * @return array{picks: list<array{category: int, row: QuizBankRow}>, skipped: array<string, int>}
     *
     * @throws QuizBankException when a level has fewer questions than it needs
     */
    public function pick(array $rows): array
    {
        $skipped = [];
        $good = [];
        $seen = [];

        foreach ($rows as $row) {
            $reason = $this->broken($row);
            $same = $this->sameKey($row);

            if ($reason === null && isset($seen[$same])) {
                $reason = 'exact duplicate';
            }

            if ($reason !== null) {
                $skipped[$reason] = ($skipped[$reason] ?? 0) + 1;

                continue;
            }

            $seen[$same] = true;
            $good[] = $row;
        }

        $picks = [];

        foreach ($this->categories() as $index => $category) {
            $mine = array_values(array_filter($good, fn (QuizBankRow $row): bool => $this->inCategory($row, $category)));

            foreach ($this->levelShares() as $level => $percent) {
                $byTopic = [];

                foreach ($mine as $row) {
                    if ($row->level === $level) {
                        $byTopic[$row->topic][] = $row;
                    }
                }

                $turns = $this->turns(array_values($byTopic));
                $need = intdiv($category['total'] * $percent, 100);

                if (count($turns) < $need) {
                    throw new QuizBankException($category['slug'].': level '.$level.' has '.count($turns).' questions, '.$need.' needed.');
                }

                foreach (array_slice($turns, 0, $need) as $row) {
                    $picks[] = ['category' => $index + 1, 'row' => $row];
                }
            }
        }

        return ['picks' => $picks, 'skipped' => $skipped];
    }

    /**
     * @return list<array{slug: string, total: int, bank: ?string, sections: ?list<string>}>
     */
    private function categories(): array
    {
        $categories = [];

        foreach ((array) config('quiz.categories', []) as $category) {
            if (is_array($category)) {
                $categories[] = [
                    'slug' => (string) ($category['slug'] ?? ''),
                    'total' => (int) ($category['total'] ?? 0),
                    'bank' => is_string($category['bank'] ?? null) ? $category['bank'] : null,
                    'sections' => is_array($category['sections'] ?? null) ? array_values(array_map('strval', $category['sections'])) : null,
                ];
            }
        }

        return $categories;
    }

    /**
     * @return array<int, int> level => percent
     */
    private function levelShares(): array
    {
        $shares = [];

        foreach ((array) config('quiz.level_shares', []) as $level => $percent) {
            $shares[(int) $level] = (int) $percent;
        }

        return $shares;
    }

    /**
     * @param  array{slug: string, total: int, bank: ?string, sections: ?list<string>}  $category
     */
    private function inCategory(QuizBankRow $row, array $category): bool
    {
        if ($category['sections'] === null) {
            return $row->bank === $category['bank'];
        }

        return in_array($row->topic, $category['sections'], true);
    }

    /**
     * One from each topic in turn, so no topic fills a category.
     *
     * @param  list<list<QuizBankRow>>  $lists
     * @return list<QuizBankRow>
     */
    private function turns(array $lists): array
    {
        $longest = $lists === [] ? 0 : max(array_map('count', $lists));
        $turns = [];

        for ($turn = 0; $turn < $longest; $turn++) {
            foreach ($lists as $list) {
                if (array_key_exists($turn, $list)) {
                    $turns[] = $list[$turn];
                }
            }
        }

        return $turns;
    }

    private function broken(QuizBankRow $row): ?string
    {
        $answers = array_map(fn (array $answer): string => $this->plain($answer['answer'] ?? ''), $row->answers);

        if ($this->plain($row->text ?? '') === '' || in_array('', $answers, true)) {
            return 'empty field';
        }

        if (count($row->answers) !== 3 || array_sum(array_map(fn (array $answer): int => $answer['t'], $row->answers)) !== 1) {
            return 'not three options with one right answer';
        }

        if (count(array_unique($answers)) !== count($answers)) {
            return 'repeated option';
        }

        return null;
    }

    private function sameKey(QuizBankRow $row): string
    {
        $answers = array_map(fn (array $answer): string => $this->plain($answer['answer'] ?? ''), $row->answers);
        sort($answers, SORT_STRING);

        return json_encode([$this->plain($row->text ?? ''), $answers], JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
    }

    /**
     * Text without vowel marks, with runs of whitespace as one space and no edge space. For comparison only; never stored.
     */
    private function plain(string $text): string
    {
        $unmarked = preg_replace(self::MARKS, '', $text);
        $collapsed = preg_replace(self::SPACES, ' ', (string) $unmarked);

        return trim((string) $collapsed, ' ');
    }
}
