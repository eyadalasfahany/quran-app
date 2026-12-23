<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Services;

use App\Domains\Hadith\Exceptions\HadithSourceFormatException;

/**
 * Dev only (plan hadith-musnad-ahmad §3.1, step 1): counts the structure of the pinned Musnad Ahmad file. It returns counts,
 * numbers and line numbers only, never text. A head is counted in every form it has (a head with a mark and a sub counts in
 * both); «plain» is a head with none of the other forms. Missing and duplicated numbers use the heads without a sub group.
 */
final class MusnadSourceMeasurer
{
    /** The last hadith number in the edition (plan §3.6). */
    public const int TOTAL_NUMBERS = 27647;

    /** The number-head form of plan §3.1 (the tolerant form measured in §0). */
    private const string HEAD_PATTERN = '/^# (?:(?<mark>\(•\)|[*•°]) )?(?:(?<dots>\. \. \/) )?(?<n>[0-9]+)(?: ?\/(?<sub>[0-9]+))?(?: ms[0-9]+)? ?-/u';

    /**
     * @return array<string, mixed>
     *
     * @throws HadithSourceFormatException when the bytes are not UTF-8
     */
    public function measure(string $bytes): array
    {
        if (! mb_check_encoding($bytes, 'UTF-8')) {
            throw new HadithSourceFormatException('The Musnad source is not valid UTF-8 (musnad_encoding).');
        }

        $lines = explode("\n", $bytes);

        if (end($lines) === '') {
            array_pop($lines);
        }

        $heads = ['total' => 0, 'plain' => 0, 'mark' => ['*' => 0, '•' => 0, '°' => 0, '(•)' => 0], 'dots' => 0, 'sub' => 0, 'ms_before_dash' => 0];
        $occurrences = [];
        $occurrencesWithoutSub = [];
        $subRows = 0;
        $nearMisses = [];
        $headings = ['single_bar' => 0, 'double_bar' => 0, 'triple_bar' => 0, 'quad_bar' => 0, 'dollar' => 0, 'other' => 0];
        $markers = ['page_v' => 0, 'ms' => 0, 'footnote' => array_fill_keys(range(1, 10), 0), 'over_10' => 0, 'zero' => 0, 'star_note' => 0, 'bracket_number' => 0, 'dot_rows' => 0];

        foreach ($lines as $index => $rawLine) {
            $lineNumber = $index + 1;
            $text = rtrim($rawLine, "\r");

            if (preg_match(self::HEAD_PATTERN, $text, $match) === 1) {
                $heads['total']++;
                $mark = $match['mark'];
                $hasDots = $match['dots'] !== '';
                $hasSub = (string) ($match['sub'] ?? '') !== '';
                $hasMs = str_contains($match[0], ' ms');
                $number = (int) $match['n'];

                if ($mark !== '') {
                    $heads['mark'][$mark]++;
                }

                if ($hasDots) {
                    $heads['dots']++;
                }

                if ($hasSub) {
                    $heads['sub']++;
                    $subRows++;
                }

                if ($hasMs) {
                    $heads['ms_before_dash']++;
                }

                if ($mark === '' && ! $hasDots && ! $hasSub && ! $hasMs) {
                    $heads['plain']++;
                }

                $occurrences[$number] = ($occurrences[$number] ?? 0) + 1;

                if (! $hasSub) {
                    $occurrencesWithoutSub[$number] = ($occurrencesWithoutSub[$number] ?? 0) + 1;
                }
            } elseif ((str_starts_with($text, '# ') || str_starts_with($text, '### ')) && preg_match('/[0-9]+ ?-/u', (string) mb_substr($text, 0, 40)) === 1) {
                $nearMisses[] = $lineNumber;
            }

            if (str_starts_with($text, '###')) {
                $headings[$this->headingKind($text)]++;
            }

            if (preg_match('/^# [. ]*\.[. ]*$/u', $text) === 1) {
                $markers['dot_rows']++;
            }

            $markers['page_v'] += (int) preg_match_all('/PageV[0-9]+P[0-9]+/u', $text);
            $markers['ms'] += (int) preg_match_all('/ms[0-9]+/u', $text);
            $markers['star_note'] += substr_count($text, '(*)');
            $markers['bracket_number'] += (int) preg_match_all('/\[[0-9]+\]/u', $text);

            if (preg_match_all('/(?<=^|\s)\(([0-9]+)\)(?=\s|$)/u', $text, $footnotes) > 0) {
                foreach ($footnotes[1] as $value) {
                    $footnoteNumber = (int) $value;

                    if ($footnoteNumber === 0) {
                        $markers['zero']++;
                    } elseif ($footnoteNumber <= 10) {
                        $markers['footnote'][$footnoteNumber]++;
                    } else {
                        $markers['over_10']++;
                    }
                }
            }
        }

        $missing = [];

        for ($number = 1; $number <= self::TOTAL_NUMBERS; $number++) {
            if (! isset($occurrences[$number])) {
                $missing[] = $number;
            }
        }

        $duplicated = [];

        foreach ($occurrencesWithoutSub as $number => $count) {
            if ($count > 1) {
                $duplicated[(string) $number] = $count;
            }
        }

        ksort($duplicated, SORT_NUMERIC);

        return [
            'lines' => count($lines),
            'heads' => $heads,
            'max_number' => $occurrences === [] ? 0 : max(array_keys($occurrences)),
            'distinct_numbers' => count($occurrences),
            'missing' => $missing,
            'duplicated' => $duplicated,
            'sub_rows' => $subRows,
            'near_misses' => $nearMisses,
            'near_miss_count' => count($nearMisses),
            'headings' => $headings,
            'markers' => $markers,
        ];
    }

    /**
     * The heading kind of a line that starts with ###.
     */
    private function headingKind(string $text): string
    {
        return match (true) {
            preg_match('/^### \|(?!\|)/u', $text) === 1 => 'single_bar',
            preg_match('/^### \|\|(?!\|)/u', $text) === 1 => 'double_bar',
            preg_match('/^### \|\|\|(?!\|)/u', $text) === 1 => 'triple_bar',
            preg_match('/^### \|\|\|\|(?!\|)/u', $text) === 1 => 'quad_bar',
            preg_match('/^### \$/u', $text) === 1 => 'dollar',
            default => 'other',
        };
    }
}
