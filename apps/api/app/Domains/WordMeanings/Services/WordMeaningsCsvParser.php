<?php

declare(strict_types=1);

namespace App\Domains\WordMeanings\Services;

use App\Domains\WordMeanings\Data\WordMeaningEntry;
use App\Domains\WordMeanings\Data\WordMeaningsImportIssue;
use App\Domains\WordMeanings\Data\WordMeaningsImportPlan;
use App\Support\QuranText\ChapterVerseCounts;
use InvalidArgumentException;

/**
 * Reads the Itqan word meanings CSV (ADR 0123) with PHP's own CSV reader, so multi-line quoted cells work.
 *
 * Each `text` line is `﴿WORD﴾: MEANING`. It is split only at the leading ﴿ and the first ﴾: frame; WORD and MEANING
 * are exact substrings, and the split is proven by rebuilding the line byte for byte. Each `words` line is one range:
 * `N`, `N-M` (this ayah), `N:M-K` (another ayah of the same surah), `N:M - N:K` (across two ayahs).
 *
 * When word counts are given, every position must lie inside its ayah and a range must not end before it starts.
 * Without counts (the parser-only check) only the structure is checked.
 */
final class WordMeaningsCsvParser
{
    private const string FRAME_OPEN = "\u{FD3F}";

    private const string FRAME_CLOSE = "\u{FD3E}: ";

    /** @var list<string> */
    private const array HEADER = ['surah', 'ayah', 'text', 'words'];

    /**
     * @param  array<int, int>|null  $wordCountByVerseId  Global verse id => number of words in that ayah.
     * @return array{plan: WordMeaningsImportPlan|null, issues: list<WordMeaningsImportIssue>}
     */
    public function parse(string $path, ?array $wordCountByVerseId): array
    {
        $issues = [];

        if (! is_file($path)) {
            return ['plan' => null, 'issues' => [$this->error('file_missing', $path)]];
        }

        $sourceSha256 = hash_file('sha256', $path);

        if ($sourceSha256 === false) {
            return ['plan' => null, 'issues' => [$this->error('file_unreadable', $path)]];
        }

        $handle = fopen($path, 'rb');

        if ($handle === false) {
            return ['plan' => null, 'issues' => [$this->error('file_unreadable', $path)]];
        }

        $header = fgetcsv($handle, null, ',', '"', '');

        if ($header !== self::HEADER) {
            fclose($handle);

            return ['plan' => null, 'issues' => [$this->error('header', 'header')]];
        }

        $entries = [];
        $ordinalByVerseId = [];
        $record = 1;

        while (($row = fgetcsv($handle, null, ',', '"', '')) !== false) {
            $record++;

            if ($row === [null]) {
                continue;
            }

            if (count($row) !== count(self::HEADER)) {
                $issues[] = $this->error('row_columns', 'row '.$record);

                continue;
            }

            [$surahCell, $ayahCell, $text, $words] = $row;
            $rowPath = 'row '.$record;

            if (! is_string($surahCell) || ! is_string($ayahCell) || ! is_string($text) || ! is_string($words)) {
                $issues[] = $this->error('row_columns', $rowPath);

                continue;
            }

            if ($text === '' && $words === '') {
                continue;
            }

            if (! ctype_digit($surahCell) || ! ctype_digit($ayahCell)) {
                $issues[] = $this->error('row_key', $rowPath);

                continue;
            }

            $surah = (int) $surahCell;
            $ayah = (int) $ayahCell;

            try {
                $verseId = ChapterVerseCounts::verseId($surah, $ayah);
            } catch (InvalidArgumentException) {
                $issues[] = $this->error('row_key', $rowPath);

                continue;
            }

            $textLines = $text === '' ? [] : explode("\n", $text);
            $rangeLines = $words === '' ? [] : explode("\n", $words);

            if (count($textLines) !== count($rangeLines)) {
                $issues[] = $this->error('line_count', $rowPath);

                continue;
            }

            foreach ($textLines as $index => $line) {
                $linePath = $rowPath.', text line '.($index + 1);
                $frame = $this->frame($line);

                if ($frame === null) {
                    $issues[] = $this->error('frame', $linePath);

                    continue;
                }

                $range = $this->range(trim($rangeLines[$index]), $surah, $ayah);

                if ($range === null) {
                    $issues[] = $this->error('range_format', $linePath);

                    continue;
                }

                $rangeIssues = $this->checkRange($surah, $range, $wordCountByVerseId, $linePath);

                if ($rangeIssues !== []) {
                    array_push($issues, ...$rangeIssues);

                    continue;
                }

                $ordinalByVerseId[$verseId] = ($ordinalByVerseId[$verseId] ?? 0) + 1;

                $entries[] = new WordMeaningEntry(
                    id: count($entries) + 1,
                    verseId: $verseId,
                    ordinal: $ordinalByVerseId[$verseId],
                    firstVerseId: ChapterVerseCounts::verseId($surah, $range['start_ayah']),
                    firstPosition: $range['start_position'],
                    lastVerseId: ChapterVerseCounts::verseId($surah, $range['end_ayah']),
                    lastPosition: $range['end_position'],
                    word: $frame['word'],
                    meaning: $frame['meaning'],
                );
            }
        }

        fclose($handle);

        if ($issues !== []) {
            return ['plan' => null, 'issues' => $issues];
        }

        return [
            'plan' => new WordMeaningsImportPlan(sourceSha256: $sourceSha256, entries: $entries),
            'issues' => [],
        ];
    }

    /**
     * @return array{word: string, meaning: string}|null
     */
    public function frame(string $line): ?array
    {
        $openLength = strlen(self::FRAME_OPEN);

        if (! str_starts_with($line, self::FRAME_OPEN)) {
            return null;
        }

        $rest = substr($line, $openLength);
        $closeAt = strpos($rest, self::FRAME_CLOSE);

        if ($closeAt === false || $closeAt === 0) {
            return null;
        }

        $word = substr($rest, 0, $closeAt);
        $meaning = substr($rest, $closeAt + strlen(self::FRAME_CLOSE));

        if ($meaning === '' || self::FRAME_OPEN.$word.self::FRAME_CLOSE.$meaning !== $line) {
            return null;
        }

        return ['word' => $word, 'meaning' => $meaning];
    }

    /**
     * @return array{start_ayah: int, start_position: int, end_ayah: int, end_position: int}|null
     */
    public function range(string $range, int $surah, int $rowAyah): ?array
    {
        if (preg_match('/^(\d+):(\d+)\s*-\s*(\d+):(\d+)$/', $range, $m) === 1) {
            return [
                'start_ayah' => (int) $m[1],
                'start_position' => (int) $m[2],
                'end_ayah' => (int) $m[3],
                'end_position' => (int) $m[4],
            ];
        }

        if (preg_match('/^(\d+):(\d+)(?:-(\d+))?$/', $range, $m) === 1) {
            return [
                'start_ayah' => (int) $m[1],
                'start_position' => (int) $m[2],
                'end_ayah' => (int) $m[1],
                'end_position' => (int) ($m[3] ?? $m[2]),
            ];
        }

        if (preg_match('/^(\d+)(?:-(\d+))?$/', $range, $m) === 1) {
            return [
                'start_ayah' => $rowAyah,
                'start_position' => (int) $m[1],
                'end_ayah' => $rowAyah,
                'end_position' => (int) ($m[2] ?? $m[1]),
            ];
        }

        return null;
    }

    /**
     * @param  array{start_ayah: int, start_position: int, end_ayah: int, end_position: int}  $range
     * @param  array<int, int>|null  $wordCountByVerseId
     * @return list<WordMeaningsImportIssue>
     */
    private function checkRange(int $surah, array $range, ?array $wordCountByVerseId, string $linePath): array
    {
        try {
            $startVerseId = ChapterVerseCounts::verseId($surah, $range['start_ayah']);
            $endVerseId = ChapterVerseCounts::verseId($surah, $range['end_ayah']);
        } catch (InvalidArgumentException) {
            return [$this->error('range_ayah', $linePath)];
        }

        if ([$range['start_ayah'], $range['start_position']] > [$range['end_ayah'], $range['end_position']]) {
            return [$this->error('range_order', $linePath)];
        }

        if ($wordCountByVerseId === null) {
            return [];
        }

        foreach ([[$startVerseId, $range['start_position']], [$endVerseId, $range['end_position']]] as [$verseId, $position]) {
            $count = $wordCountByVerseId[$verseId] ?? null;

            if ($count === null) {
                return [$this->error('word_layouts_missing', $linePath)];
            }

            if ($position < 1 || $position > $count) {
                return [$this->error('position_out_of_range', $linePath)];
            }
        }

        return [];
    }

    private function error(string $code, string $path): WordMeaningsImportIssue
    {
        return new WordMeaningsImportIssue(WordMeaningsImportIssue::ERROR, $code, $path);
    }
}
