<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Services;

use App\Domains\Hadith\Exceptions\HadithDataFileException;
use App\Domains\Hadith\Import\Records\CollectionStats;
use App\Domains\Hadith\Import\Records\HadithImportPlan;
use App\Domains\Hadith\Import\Records\MappingResult;
use App\Support\HadithText\HadithSearchTextNormalizer;
use Carbon\CarbonImmutable;

/**
 * Maps one committed OpenITI collection (its data file) to the rows the importer writes, in the shapes HadithMapper and
 * HadithChapterAssigner produce (plan hadith-musnad-ahmad §4). Text is kept byte for byte; only text_search is derived.
 *
 * Completeness (ADR 0076, 7 Nov 2026): every number the file lists as missing gets an «unavailable» placeholder row, placed
 * right after the last row of the nearest lower number in the same book and chapter. A row whose text is empty becomes a
 * placeholder too and keeps its number. So every number is either a text or a placeholder, and the collection is complete.
 */
final readonly class OpenItiCollectionPlanner
{
    /**
     * The mapping version. Changing the mapping changes the import fingerprint, so an unchanged rerun does not write.
     */
    public const string VERSION = 'openiti-planner-1';

    private const int ROW_OVERHEAD_BYTES = 150;

    public function __construct(
        private OpenItiCollectionDataFile $dataFile,
        private HadithSearchTextNormalizer $normalizer,
    ) {}

    /**
     * The validated settings of one collection from config('hadith.openiti_collections').
     *
     * @return array{title_ar: string, title_en: string, author_ar: string, author_en: string, edition: string}
     *
     * @throws HadithDataFileException when the entry is missing or incomplete
     */
    public function settings(string $slug): array
    {
        $config = config('hadith.openiti_collections.'.$slug);

        if (! is_array($config)) {
            throw new HadithDataFileException('Config [hadith.openiti_collections.'.$slug.'] is missing (openiti_config_missing).');
        }

        foreach (['title_ar', 'title_en', 'author_ar', 'author_en', 'edition'] as $key) {
            if (! is_string($config[$key] ?? null) || $config[$key] === '') {
                throw new HadithDataFileException('Config [hadith.openiti_collections.'.$slug.'] has no ['.$key.'] (openiti_config_missing).');
            }
        }

        return [
            'title_ar' => $config['title_ar'],
            'title_en' => $config['title_en'],
            'author_ar' => $config['author_ar'],
            'author_en' => $config['author_en'],
            'edition' => $config['edition'],
        ];
    }

    public function attributionAr(string $slug): string
    {
        return 'النص: مشروع OpenITI (الإصدار '.(string) config('hadith.openiti.release').'، بترخيص CC BY-NC-SA 4.0) عن طبعة '.$this->settings($slug)['edition'];
    }

    public function attributionEn(string $slug): string
    {
        return 'Text: OpenITI (release '.(string) config('hadith.openiti.release').', CC BY-NC-SA 4.0), from the edition: '.$this->settings($slug)['edition'];
    }

    /**
     * @throws HadithDataFileException with a code: openiti_pin_missing, sha_mismatch, file_missing, openiti_json_invalid,
     *                                 openiti_header_mismatch, openiti_config_missing, openiti_structure
     */
    public function plan(string $slug, int $sourceId, CarbonImmutable $now): MappingResult
    {
        $settings = $this->settings($slug);
        $data = $this->dataFile->read($slug);
        $sourceVersion = (string) config('hadith.openiti.release');
        $importedAt = $now->format('Y-m-d H:i:s.u');

        $bookNumbers = $this->bookNumbers($data['books']);
        $chapterKeys = $this->chapterKeys($data['chapters'], $bookNumbers);
        $covered = [];
        $sequence = $this->sequence($data['entries'], $data['missing'], $covered);

        $rowCountByBook = [];
        $rowCountByChapter = [];

        foreach ($sequence as $row) {
            $rowCountByBook[$row['book']] = ($rowCountByBook[$row['book']] ?? 0) + 1;

            if ($row['chapter'] !== null) {
                if (! isset($chapterKeys[$row['chapter']]) || $chapterKeys[$row['chapter']] !== $row['book']) {
                    throw new HadithDataFileException('A row names a chapter that is not in its book (openiti_structure).');
                }

                $rowCountByChapter[$row['chapter']] = ($rowCountByChapter[$row['chapter']] ?? 0) + 1;
            }
        }

        [$books, $bookIds] = $this->bookRows($data['books'], $bookNumbers, $rowCountByBook, $sourceId, $slug);
        [$chapters, $chapterIds] = $this->chapterRows($data['chapters'], $bookIds, $bookNumbers, $rowCountByChapter, $sourceId, $slug);

        $entries = [];
        $grades = [];
        $positionInBook = [];
        $rawBytes = 0;
        $unavailableNumbers = [];
        $duplicateNumbers = [];

        foreach ($sequence as $index => $row) {
            $positionInBook[$row['book']] = ($positionInBook[$row['book']] ?? 0) + 1;
            $normalized = $row['text'] === '' ? '' : $this->normalizer->normalize($row['text']);
            $unavailable = $row['unavailable'];

            if ($unavailable) {
                $unavailableNumbers[] = $row['number'];
            }

            if ($row['occurrence'] > 1) {
                $duplicateNumbers[] = $row['number'];
            }

            $entries[] = [
                'id' => $index + 1,
                'book_id' => $bookIds[$row['book']],
                'chapter_id' => $row['chapter'] === null ? null : ($chapterIds[$row['chapter']] ?? null),
                'hadith_number' => $row['number'],
                'arabic_number' => null,
                'number_first' => $row['first'],
                'number_last' => $row['last'],
                'position' => $positionInBook[$row['book']],
                'text_ar' => $row['text'],
                'text_en' => null,
                'narrator_en' => null,
                'text_search' => $normalized,
                'source_url' => null,
                'source_id' => $sourceId,
                'source_key' => ($unavailable ? 'unavailable:'.$slug.':' : 'openiti:'.$slug.':').$row['number'],
                'source_code' => $unavailable ? 'unavailable' : null,
                'source_text_sha256' => hash('sha256', $row['text']),
                'source_version' => $sourceVersion,
                'imported_at' => $importedAt,
            ];

            $rawBytes += strlen($row['text']) + strlen($normalized) + self::ROW_OVERHEAD_BYTES;
        }

        $collection = [
            'id' => 1,
            'slug' => $slug,
            'source_id' => $sourceId,
            'source_code' => 'openiti',
            'title_ar' => $settings['title_ar'],
            'title_en' => $settings['title_en'],
            'author_ar' => $settings['author_ar'],
            'author_en' => $settings['author_en'],
            'attribution_ar' => $this->attributionAr($slug),
            'attribution_en' => $this->attributionEn($slug),
            'source_url' => null,
            'total_hadith' => count($entries),
            'books_count' => count($books),
            'is_complete' => 1,
            'incomplete_count' => 0,
            'unavailable_count' => count($unavailableNumbers),
            'source_version' => $sourceVersion,
            'imported_at' => $importedAt,
        ];

        $noTextNumbers = [];

        foreach ($data['entries'] as $entry) {
            if (is_array($entry) && ($entry['text_ar'] ?? '') === '') {
                $noTextNumbers[] = $this->numberLabel($entry);
            }
        }

        $emptySectionKeys = [];

        foreach ($data['books'] as $book) {
            if (is_array($book) && is_int($book['key'] ?? null) && ! isset($bookIds[$book['key']])) {
                $emptySectionKeys[] = $bookNumbers[$book['key']];
            }
        }

        $stats = new CollectionStats(
            hadithInFile: count($data['entries']),
            imported: count($entries),
            noText: count($noTextNumbers),
            booksCreated: count($books),
            sectionsInFile: count($data['books']),
            emptySections: count($emptySectionKeys),
            estimatedRawBytes: $rawBytes,
            lastHadithNumberInFile: $this->lastNumber($data['entries']),
            coveredNumbers: $covered,
            noTextNumbers: $noTextNumbers,
            duplicateNumbers: $duplicateNumbers,
            emptySectionKeys: $emptySectionKeys,
            unavailableNumbers: $unavailableNumbers,
            complete: true,
        );

        return new MappingResult(
            plan: new HadithImportPlan($collection, $books, $chapters, $entries, $grades),
            stats: $stats,
            issues: [],
        );
    }

    /**
     * The book number of each book key: the 1-based position in file order, as a string.
     *
     * @param  array<mixed>  $books
     * @return array<int, string>
     */
    private function bookNumbers(array $books): array
    {
        $numbers = [];

        foreach ($books as $index => $book) {
            if (! is_array($book) || ! is_int($book['key'] ?? null)) {
                throw new HadithDataFileException('A book has no integer key (openiti_structure).');
            }

            $numbers[$book['key']] = (string) ($index + 1);
        }

        return $numbers;
    }

    /**
     * Chapter key => book key, for every chapter in the file.
     *
     * @param  array<mixed>  $chapters
     * @param  array<int, string>  $bookNumbers
     * @return array<int, int>
     */
    private function chapterKeys(array $chapters, array $bookNumbers): array
    {
        $keys = [];

        foreach ($chapters as $chapter) {
            if (! is_array($chapter) || ! is_int($chapter['key'] ?? null) || ! isset($bookNumbers[$chapter['book_key'] ?? -1])) {
                throw new HadithDataFileException('A chapter names no known book (openiti_structure).');
            }

            $keys[$chapter['key']] = (int) $chapter['book_key'];
        }

        return $keys;
    }

    /**
     * The rows in output order: the file's entries, each placeholder right after its anchor. Every row has the keys
     * number, main, occurrence, book, chapter, text, first, last and unavailable.
     *
     * @param  array<mixed>  $entries
     * @param  array<mixed>  $missing
     * @param  list<string>  $covered  Missing numbers that have text as sub-numbers (returned by reference).
     * @return list<array{number: string, main: int, occurrence: int, book: int, chapter: ?int, text: string, first: ?string, last: ?string, unavailable: bool}>
     *
     * @throws HadithDataFileException
     */
    private function sequence(array $entries, array $missing, array &$covered): array
    {
        $rows = [];

        foreach ($entries as $entry) {
            if (! is_array($entry)) {
                throw new HadithDataFileException('An entry is not an object (openiti_structure).');
            }

            $rows[] = $this->fileRow($entry);
        }

        if ($rows === []) {
            throw new HadithDataFileException('The data file has no entries (openiti_structure).');
        }

        $lastIndexByMain = [];

        foreach ($rows as $index => $row) {
            $lastIndexByMain[$row['main']] = $index;
        }

        $mains = array_keys($lastIndexByMain);
        sort($mains);

        $insertAfter = [];
        $leading = [];

        $labels = array_map(static fn (array $row): string => $row['number'], $rows);

        foreach ($missing as $value) {
            if (! is_int($value)) {
                throw new HadithDataFileException('A missing number is not an integer (openiti_structure).');
            }

            if (in_array((string) $value, $labels, true)) {
                throw new HadithDataFileException('A missing number is also an entry (openiti_structure).');
            }

            if (isset($lastIndexByMain[$value])) {
                // The number has text only as sub-numbers («N/1», «N/2»…): it is present, so it gets no placeholder.
                $covered[] = (string) $value;

                continue;
            }

            $lower = $this->nearestBelow($mains, $value);

            if ($lower === null) {
                $leading[] = $value;
            } else {
                $insertAfter[$lastIndexByMain[$lower]][] = $value;
            }
        }

        sort($leading);
        $sequence = [];

        foreach ($leading as $value) {
            $sequence[] = $this->placeholder($value, $rows[0]);
        }

        foreach ($rows as $index => $row) {
            $sequence[] = $row;
            $placeholders = $insertAfter[$index] ?? [];
            sort($placeholders);

            foreach ($placeholders as $value) {
                $sequence[] = $this->placeholder($value, $row);
            }
        }

        return $sequence;
    }

    /**
     * @param  array<mixed>  $entry
     * @return array{number: string, main: int, occurrence: int, book: int, chapter: ?int, text: string, first: ?string, last: ?string, unavailable: bool}
     *
     * @throws HadithDataFileException
     */
    private function fileRow(array $entry): array
    {
        $number = $entry['hadith_number'] ?? null;
        $occurrence = $entry['occurrence'] ?? null;
        $book = $entry['book_key'] ?? null;
        $text = $entry['text_ar'] ?? null;

        if (! is_string($number) || ! preg_match('/^([0-9]+)/', $number, $matches) || ! is_int($occurrence) || $occurrence < 1 || ! is_int($book) || ! is_string($text)) {
            throw new HadithDataFileException('An entry has an unexpected shape (openiti_structure).');
        }

        $chapter = $entry['chapter_key'] ?? null;

        if ($chapter !== null && ! is_int($chapter)) {
            throw new HadithDataFileException('An entry has an unexpected chapter key (openiti_structure).');
        }

        $label = $occurrence > 1 ? $number.' ('.$occurrence.')' : $number;

        return [
            'number' => $label,
            'main' => (int) $matches[1],
            'occurrence' => $occurrence,
            'book' => $book,
            'chapter' => $chapter,
            'text' => $text,
            'first' => is_scalar($entry['number_first'] ?? null) ? (string) $entry['number_first'] : null,
            'last' => is_scalar($entry['number_last'] ?? null) ? (string) $entry['number_last'] : null,
            'unavailable' => $text === '',
        ];
    }

    /**
     * @param  array{number: string, main: int, occurrence: int, book: int, chapter: ?int, text: string, first: ?string, last: ?string, unavailable: bool}  $anchor
     * @return array{number: string, main: int, occurrence: int, book: int, chapter: ?int, text: string, first: ?string, last: ?string, unavailable: bool}
     */
    private function placeholder(int $value, array $anchor): array
    {
        return [
            'number' => (string) $value,
            'main' => $value,
            'occurrence' => 1,
            'book' => $anchor['book'],
            'chapter' => $anchor['chapter'],
            'text' => '',
            'first' => null,
            'last' => null,
            'unavailable' => true,
        ];
    }

    /**
     * @param  list<int>  $sorted
     */
    private function nearestBelow(array $sorted, int $value): ?int
    {
        $low = 0;
        $high = count($sorted) - 1;
        $found = null;

        while ($low <= $high) {
            $middle = intdiv($low + $high, 2);

            if ($sorted[$middle] < $value) {
                $found = $sorted[$middle];
                $low = $middle + 1;
            } else {
                $high = $middle - 1;
            }
        }

        return $found;
    }

    /**
     * @param  array<mixed>  $books
     * @param  array<int, string>  $bookNumbers
     * @param  array<int, int>  $rowCountByBook
     * @return array{0: list<array<string, int|string|null>>, 1: array<int, int>}
     */
    private function bookRows(array $books, array $bookNumbers, array $rowCountByBook, int $sourceId, string $slug): array
    {
        $rows = [];
        $ids = [];

        foreach ($books as $book) {
            if (! is_array($book) || ! is_int($book['key'] ?? null)) {
                continue;
            }

            $key = $book['key'];
            $count = $rowCountByBook[$key] ?? 0;

            if ($count === 0) {
                continue;
            }

            $id = count($rows) + 1;
            $ids[$key] = $id;
            $number = $bookNumbers[$key];
            $rows[] = [
                'id' => $id,
                'book_number' => $number,
                'title_ar' => is_string($book['title_ar'] ?? null) ? $book['title_ar'] : null,
                'title_en' => null,
                'position' => $id,
                'hadith_count' => $count,
                'source_id' => $sourceId,
                'source_key' => 'openiti:'.$slug.':'.$number,
            ];
        }

        return [$rows, $ids];
    }

    /**
     * Chapters that hold at least one row, numbered per book in file order.
     *
     * @param  array<mixed>  $chapters
     * @param  array<int, int>  $bookIds
     * @param  array<int, string>  $bookNumbers
     * @param  array<int, int>  $rowCountByChapter
     * @return array{0: list<array<string, int|string|null>>, 1: array<int, int>}
     */
    private function chapterRows(array $chapters, array $bookIds, array $bookNumbers, array $rowCountByChapter, int $sourceId, string $slug): array
    {
        $rows = [];
        $ids = [];
        $ordinalByBook = [];

        foreach ($chapters as $chapter) {
            if (! is_array($chapter) || ! is_int($chapter['key'] ?? null)) {
                continue;
            }

            $key = $chapter['key'];
            $count = $rowCountByChapter[$key] ?? 0;

            if ($count === 0) {
                continue;
            }

            $bookKey = (int) $chapter['book_key'];
            $ordinal = ($ordinalByBook[$bookKey] ?? 0) + 1;
            $ordinalByBook[$bookKey] = $ordinal;
            $id = count($rows) + 1;
            $ids[$key] = $id;
            $rows[] = [
                'id' => $id,
                'book_id' => $bookIds[$bookKey],
                'chapter_number' => $ordinal,
                'source_chapter_key' => (string) $ordinal,
                'title_ar' => is_string($chapter['title_ar'] ?? null) ? $chapter['title_ar'] : null,
                'title_en' => null,
                'position' => $ordinal,
                'hadith_count' => $count,
                'source_id' => $sourceId,
                'source_key' => 'openiti:'.$slug.':'.$bookNumbers[$bookKey].':'.$ordinal,
            ];
        }

        return [$rows, $ids];
    }

    /**
     * @param  array<mixed>  $entry
     */
    private function numberLabel(array $entry): string
    {
        $number = (string) ($entry['hadith_number'] ?? '');
        $occurrence = (int) ($entry['occurrence'] ?? 1);

        return $occurrence > 1 ? $number.' ('.$occurrence.')' : $number;
    }

    /**
     * @param  array<mixed>  $entries
     */
    private function lastNumber(array $entries): ?string
    {
        $last = end($entries);

        return is_array($last) && is_string($last['hadith_number'] ?? null) ? $last['hadith_number'] : null;
    }
}
