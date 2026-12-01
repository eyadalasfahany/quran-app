<?php

declare(strict_types=1);

namespace App\Domains\Duas\Sources;

use App\Domains\Duas\Exceptions\DuasSourceException;

/**
 * Reads the hisn rows of a local sunnah.com `HadithTable` mysqldump (.sql or .sql.gz) in PHP, without a database and without
 * the Sunnah.com API (ADR 0105 step 3). Text is unescaped byte for byte and never trimmed or normalised.
 */
final class SunnahHisnExtractor
{
    private const string COLLECTION = 'hisn';

    private const string SOURCE = 'sunnah.com HadithTable, collection hisn';

    private const string INSERT_HEAD = 'INSERT INTO `HadithTable` VALUES';

    private const string DUMP_COMPLETED_PREFIX = '-- Dump completed on ';

    /**
     * The dump's column order (CREATE TABLE `HadithTable`).
     */
    private const array COLUMNS = [
        'collection', 'bookNumber', 'babID', 'englishBabNumber', 'arabicBabNumber', 'hadithNumber', 'ourHadithNumber',
        'arabicURN', 'arabicBabName', 'arabicText', 'arabicgrade1', 'englishURN', 'englishBabName', 'englishText',
        'englishgrade1', 'last_updated', 'xrefs',
    ];

    /**
     * @return array{source: string, dump_completed: string, rows: list<array{hadith_number: string, book_number: string, bab_id: string, arabic_bab_name: ?string, arabic_text: ?string, arabic_urn: int}>}
     *
     * @throws DuasSourceException
     */
    public function extract(string $dumpPath): array
    {
        ['dump_completed' => $dumpCompleted, 'rows' => $rows] = $this->readHisnRows($dumpPath);

        return [
            'source' => self::SOURCE,
            'dump_completed' => $dumpCompleted,
            'rows' => array_map(static fn (array $row): array => [
                'hadith_number' => (string) $row['hadithNumber'],
                'book_number' => (string) $row['bookNumber'],
                'bab_id' => (string) $row['babID'],
                'arabic_bab_name' => $row['arabicBabName'],
                'arabic_text' => $row['arabicText'],
                'arabic_urn' => (int) $row['arabicURN'],
            ], $rows),
        ];
    }

    /**
     * English translation of the whole hisn rows (ADR 0105, step 7). Only the inner content of the first
     * `<span class="translation">` of englishText is kept, exactly as received. A row whose translation holds markup
     * is listed in `excluded_markup` and gets no entry; a row without a translation span has no entry either.
     *
     * @return array{source: string, dump_completed: string, translations: array<string, string>, excluded_markup: list<string>}
     *
     * @throws DuasSourceException
     */
    public function englishTranslations(string $dumpPath): array
    {
        ['dump_completed' => $dumpCompleted, 'rows' => $rows] = $this->readHisnRows($dumpPath);

        $translations = [];
        $excluded = [];

        foreach ($rows as $row) {
            $number = (string) $row['hadithNumber'];
            $inner = $this->translationInner(is_string($row['englishText']) ? $row['englishText'] : null);

            if ($inner === null) {
                continue;
            }

            if (str_contains($inner, '<')) {
                $excluded[] = $number;

                continue;
            }

            $translations[$number] = $inner;
        }

        return [
            'source' => self::SOURCE.' (English)',
            'dump_completed' => $dumpCompleted,
            'translations' => $translations,
            'excluded_markup' => $excluded,
        ];
    }

    /**
     * The inner content of the first `<span class="translation">`, found by a balanced scan so nested spans stay whole.
     */
    private function translationInner(?string $text): ?string
    {
        if ($text === null || preg_match('/<span\s+class="translation"\s*>/', $text, $matches, PREG_OFFSET_CAPTURE) !== 1) {
            return null;
        }

        $start = $matches[0][1] + strlen($matches[0][0]);
        $depth = 1;
        $position = $start;

        while (preg_match('/<span\b|<\/span>/', $text, $tag, PREG_OFFSET_CAPTURE, $position) === 1) {
            $position = $tag[0][1] + strlen($tag[0][0]);

            if ($tag[0][0] === '</span>') {
                $depth--;

                if ($depth === 0) {
                    return substr($text, $start, $tag[0][1] - $start);
                }

                continue;
            }

            $depth++;
        }

        return null;
    }

    /**
     * Reads the hisn rows of a dump (gzip or plain), in arabicURN order, with every column.
     *
     * @return array{dump_completed: string, rows: list<array<string, mixed>>}
     *
     * @throws DuasSourceException
     */
    private function readHisnRows(string $dumpPath): array
    {
        $handle = @fopen('compress.zlib://'.$dumpPath, 'rb');

        if ($handle === false) {
            throw new DuasSourceException('The dump could not be opened.');
        }

        $rows = [];
        $dumpCompleted = null;
        $inInsert = false;

        try {
            while (($line = fgets($handle)) !== false) {
                if (str_starts_with($line, self::DUMP_COMPLETED_PREFIX)) {
                    $dumpCompleted = rtrim(substr($line, strlen(self::DUMP_COMPLETED_PREFIX)));

                    continue;
                }

                if (str_starts_with($line, self::INSERT_HEAD)) {
                    $inInsert = true;
                    $line = substr($line, strlen(self::INSERT_HEAD));
                } elseif (! $inInsert) {
                    continue;
                }

                foreach ($this->tuples($line) as $values) {
                    if (count($values) !== count(self::COLUMNS)) {
                        throw new DuasSourceException('A row has '.count($values).' values; expected '.count(self::COLUMNS).'.');
                    }

                    $row = array_combine(self::COLUMNS, $values);

                    if ($row['collection'] === self::COLLECTION) {
                        $rows[] = $row;
                    }
                }

                if (str_ends_with(rtrim($line), ';')) {
                    $inInsert = false;
                }
            }
        } finally {
            fclose($handle);
        }

        if ($dumpCompleted === null) {
            throw new DuasSourceException('The dump has no "Dump completed" line; it may be truncated.');
        }

        if ($rows === []) {
            throw new DuasSourceException('The dump has no hisn rows.');
        }

        usort($rows, static fn (array $a, array $b): int => (int) $a['arabicURN'] <=> (int) $b['arabicURN']);

        return ['dump_completed' => $dumpCompleted, 'rows' => $rows];
    }

    /**
     * Stable key order and unescaped UTF-8, so the same dump always gives the same bytes.
     *
     * @param  array{source: string, dump_completed: string, rows: list<array<string, mixed>>}  $extract
     *
     * @throws \JsonException
     */
    public function encode(array $extract): string
    {
        return json_encode($extract, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR)."\n";
    }

    /**
     * Parses every `(...)` tuple of one dump line into its values; strings are unescaped, NULL becomes null.
     *
     * @return list<list<string|null>>
     *
     * @throws DuasSourceException
     */
    private function tuples(string $line): array
    {
        $tuples = [];
        $length = strlen($line);
        $pos = 0;

        while ($pos < $length) {
            $char = $line[$pos];

            if ($char === '(') {
                [$values, $pos] = $this->tuple($line, $pos + 1);
                $tuples[] = $values;

                continue;
            }

            if ($char === ',' || $char === ';' || $char === ' ' || $char === "\n" || $char === "\r") {
                $pos++;

                continue;
            }

            throw new DuasSourceException('Unexpected character in an INSERT statement; the dump format changed.');
        }

        return $tuples;
    }

    /**
     * @return array{0: list<string|null>, 1: int}
     *
     * @throws DuasSourceException
     */
    private function tuple(string $line, int $pos): array
    {
        $values = [];

        while (true) {
            if (($line[$pos] ?? '') === "'") {
                [$value, $pos] = $this->quoted($line, $pos + 1);
            } else {
                $end = strcspn($line, ',)', $pos);
                $token = substr($line, $pos, $end);
                $pos += $end;

                if ($token === 'NULL') {
                    $value = null;
                } elseif (preg_match('/^-?\d+(\.\d+)?$/', $token) === 1) {
                    $value = $token;
                } else {
                    throw new DuasSourceException('A value is neither a string, NULL nor a number.');
                }
            }

            $values[] = $value;
            $next = $line[$pos] ?? '';

            if ($next === ')') {
                return [$values, $pos + 1];
            }

            if ($next !== ',') {
                throw new DuasSourceException('A row is not closed; the dump is truncated or changed.');
            }

            $pos++;
        }
    }

    /**
     * MySQL string escapes, applied byte for byte. `\%` and `\_` keep their backslash, as MySQL does.
     *
     * @return array{0: string, 1: int}
     *
     * @throws DuasSourceException
     */
    private function quoted(string $line, int $pos): array
    {
        $out = '';
        $length = strlen($line);

        while ($pos < $length) {
            $chunk = strcspn($line, "\\'", $pos);
            $out .= substr($line, $pos, $chunk);
            $pos += $chunk;

            if ($pos >= $length) {
                break;
            }

            if ($line[$pos] === "'") {
                if (($line[$pos + 1] ?? '') === "'") {
                    $out .= "'";
                    $pos += 2;

                    continue;
                }

                return [$out, $pos + 1];
            }

            $escaped = $line[$pos + 1] ?? '';

            if ($escaped === '') {
                break;
            }

            $out .= match ($escaped) {
                '0' => "\0",
                'b' => "\x08",
                'n' => "\n",
                'r' => "\r",
                't' => "\t",
                'Z' => "\x1a",
                '%' => '\\%',
                '_' => '\\_',
                default => $escaped,
            };
            $pos += 2;
        }

        throw new DuasSourceException('A string in the dump is not terminated.');
    }
}
