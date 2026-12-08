<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Overlay;

use App\Domains\Hadith\Exceptions\HadithDataFileException;

/**
 * The only reader of the committed Hadith data files (ADR 0076 §2, step 6b). Read-only: it never writes. A file is read only
 * when its SHA-256 matches the pin in config('hadith.data_files'), and the hash is checked before anything is parsed.
 */
final class HadithDataFiles
{
    private const string PATH_PATTERN = '~^(chapters|chapters/alignment|gaps|gaps/decisions|explanations|openiti)/[a-z0-9]+\.json$~';

    private const string PIN_PATTERN = '~^[0-9a-f]{64}$~';

    /**
     * ADR 0076 gap report, section 8.5: the closed set of unresolved reason codes.
     */
    private const array UNRESOLVED_REASONS = [
        'unknown_after_measurement',
        'neighbour_not_confirmed',
        'recheck_neighbour_failed',
        'recheck_duplicate',
        'unit_number_mismatch',
        'neighbour_not_fetchable',
        'recheck_hapi_failed',
        'hadithapi_key_missing',
        'dataset_record_missing',
        'dataset_text_markup',
        'recheck_dataset_failed',
    ];

    public function __construct(private readonly ?string $baseDirectory = null) {}

    /**
     * The folder of the committed hadith data files when no base directory is given (database/data/hadith).
     */
    public static function defaultDirectory(): string
    {
        return database_path('data/hadith');
    }

    /**
     * The verified bytes of a data file, or null when there is neither a file nor a pin.
     *
     * @throws HadithDataFileException with a code in the message: bad_path, pin_missing, file_missing, pin_malformed, sha_mismatch
     */
    public function readVerified(string $relativePath): ?string
    {
        $path = $this->absolutePath($relativePath);
        $pin = $this->pin($relativePath);
        $exists = is_file($path);

        if ($pin === null) {
            if ($exists) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] exists but has no pin (pin_missing).');
            }

            return null;
        }

        if (preg_match(self::PIN_PATTERN, $pin) !== 1) {
            throw new HadithDataFileException('Pin of data file ['.$relativePath.'] is not a lowercase SHA-256 (pin_malformed).');
        }

        if (! $exists) {
            throw new HadithDataFileException('Pinned data file ['.$relativePath.'] is missing (file_missing).');
        }

        $bytes = file_get_contents($path);

        if ($bytes === false) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] cannot be read (file_missing).');
        }

        if (! hash_equals($pin, hash('sha256', $bytes))) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] differs from its pin (sha_mismatch).');
        }

        return $bytes;
    }

    /**
     * The validated gaps file of a collection, or null when there is neither a file nor a pin (ADR 0076, step 6b.3).
     * Checks the shape and the values the file alone can decide; the edition checks are in HadithOverlayBuilder.
     *
     * @throws HadithDataFileException with a code: bad_json, unknown_key, missing_key, schema_version, collection_mismatch,
     *                                 commit_mismatch, origin_unknown, merge_invalid, fill_invalid, fill_key_invalid,
     *                                 fill_text_invalid, fill_hash_mismatch, book_invalid, reason_unknown, number_repeated
     */
    public function gaps(string $slug): ?GapFile
    {
        $relativePath = 'gaps/'.$slug.'.json';
        $bytes = $this->readVerified($relativePath);

        if ($bytes === null) {
            return null;
        }

        $data = $this->decode($bytes, $relativePath);
        $this->assertKeys($data, ['schema_version', 'collection', 'generator', 'fawazahmed0_commit', 'decisions_sha256', 'origins', 'books', 'fills', 'merges', 'unresolved'], $relativePath);

        if (($data['schema_version'] ?? null) !== 1) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] has an unsupported schema_version (schema_version).');
        }

        if (($data['collection'] ?? null) !== $slug) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] names another collection (collection_mismatch).');
        }

        if (($data['fawazahmed0_commit'] ?? null) !== config('hadith.commit')) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] is not pinned to the fawazahmed0 commit (commit_mismatch).');
        }

        $origins = $this->origins($data['origins'] ?? null, $relativePath);
        $merges = $this->merges($data['merges'] ?? null, $origins, $relativePath);
        $fills = $this->fills($data['fills'] ?? null, $origins, $slug, $relativePath);
        $books = $this->books($data['books'] ?? null, $origins, $relativePath);
        $unresolved = $this->unresolved($data['unresolved'] ?? null, $relativePath);
        $this->assertNoRepeatedNumbers($merges, $fills, $unresolved, $relativePath);

        return new GapFile(
            collection: $slug,
            origins: $origins,
            merges: $merges,
            fills: $fills,
            books: $books,
            unresolved: $unresolved,
        );
    }

    /**
     * The validated chapters file of a collection, or null when there is neither a file nor a pin (ADR 0076 §2.3, step 6b.5).
     * A key whitelist at header and chapter level: a text or statistics field is refused (unknown_key).
     *
     * @throws HadithDataFileException with a code: bad_json, unknown_key, missing_key, schema_version, collection_mismatch,
     *                                 source_invalid, partial_books_invalid, chapter_invalid, chapter_order
     */
    public function chapters(string $slug): ?ChapterFile
    {
        $relativePath = 'chapters/'.$slug.'.json';
        $bytes = $this->readVerified($relativePath);

        if ($bytes === null) {
            return null;
        }

        $data = $this->decode($bytes, $relativePath);
        $this->assertKeys($data, ['schema_version', 'collection', 'source', 'release', 'doi', 'version_id', 'source_file_sha256', 'matcher_version', 'partial_books', 'licence', 'chapters'], $relativePath);

        if (($data['schema_version'] ?? null) !== 1) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] has an unsupported schema_version (schema_version).');
        }

        if (($data['collection'] ?? null) !== $slug) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] names another collection (collection_mismatch).');
        }

        if (($data['source'] ?? null) !== 'openiti') {
            throw new HadithDataFileException('Data file ['.$relativePath.'] names a source other than openiti (source_invalid).');
        }

        $release = $data['release'] ?? null;

        if (! is_string($release) || $release === '') {
            throw new HadithDataFileException('Data file ['.$relativePath.'] has no release (source_invalid).');
        }

        if (! in_array($data['partial_books'] ?? null, ['drop', 'keep'], true)) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] has a partial_books value other than drop or keep (partial_books_invalid).');
        }

        return new ChapterFile(
            collection: $slug,
            release: $release,
            partialBooks: (string) $data['partial_books'],
            chapters: $this->chapterRecords($data['chapters'] ?? null, $relativePath),
        );
    }

    /**
     * The validated alignment of a collection's OpenITI units to fawazahmed0 numbers (ADR 0076 §5, step 6b.7), or null when the
     * file is not pinned (the matcher then keeps the unit's own number). A pinned file must verify: its hash, its collection,
     * the configured OpenITI SHA-256 and the pinned fawazahmed0 commit.
     *
     * @throws HadithDataFileException with a code: bad_json, unknown_key, missing_key, collection_mismatch, openiti_sha_mismatch,
     *                                 commit_mismatch, alignment_invalid
     */
    public function alignment(string $slug): ?ChapterAlignment
    {
        $relativePath = 'chapters/alignment/'.$slug.'.json';

        if ($this->pin($relativePath) === null) {
            return null;
        }

        $bytes = $this->readVerified($relativePath);

        if ($bytes === null) {
            return null;
        }

        $data = $this->decode($bytes, $relativePath);
        $this->assertKeys($data, ['collection', 'openiti_file', 'openiti_sha256', 'fawazahmed0_commit', 'method', 'unit_count', 'units'], $relativePath);

        if (($data['collection'] ?? null) !== $slug) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] names another collection (collection_mismatch).');
        }

        $openitiSha = config('hadith.openiti.files.'.$slug.'.sha256');

        if (! is_string($openitiSha) || ($data['openiti_sha256'] ?? null) !== $openitiSha) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] is not aligned to the configured OpenITI file (openiti_sha_mismatch).');
        }

        if (($data['fawazahmed0_commit'] ?? null) !== config('hadith.commit')) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] is not pinned to the fawazahmed0 commit (commit_mismatch).');
        }

        $unitCount = $data['unit_count'] ?? null;

        if (! is_int($unitCount) || $unitCount < 1) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] has no unit_count (alignment_invalid).');
        }

        $numberByUnit = [];

        foreach ($this->list($data['units'] ?? null, 'units', $relativePath) as $unit) {
            $index = is_array($unit) ? ($unit['unit'] ?? null) : null;
            $number = is_array($unit) ? ($unit['hadith'] ?? null) : null;

            if (! is_int($index) || $index < 0 || $index >= $unitCount || isset($numberByUnit[$index]) || ! $this->isNumberText($number)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a unit that is out of range, repeated or without a number (alignment_invalid).');
            }

            $numberByUnit[$index] = (string) $number;
        }

        return new ChapterAlignment($slug, $numberByUnit);
    }

    /**
     * The validated decisions file of a collection, or null when there is neither a file nor a pin (ADR 0076 gap decisions,
     * step 6b.6). It reads only the keys the builder needs; numbers are converted to exact strings.
     *
     * @throws HadithDataFileException with a code: bad_json, decision_number_not_exact, decision_class_unknown,
     *                                 decision_source_unknown, decisions_invalid
     */
    public function decisions(string $slug): ?GapDecisions
    {
        $relativePath = 'gaps/decisions/'.$slug.'.json';
        $bytes = $this->readVerified($relativePath);

        if ($bytes === null) {
            return null;
        }

        $data = $this->decode($bytes, $relativePath);
        $openiti = $data['openiti'] ?? null;
        $threshold = $data['containment_threshold'] ?? null;
        $entries = $data['entries'] ?? null;

        if (! is_array($openiti) || ! is_string($openiti['source'] ?? null) || ! is_string($openiti['path'] ?? null) || ! is_string($openiti['sha256'] ?? null) || ! is_float($threshold) && ! is_int($threshold) || ! is_array($entries) || ! array_is_list($entries) || ! is_string($data['fawazahmed0_commit'] ?? null)) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] lacks the header keys the builder reads (decisions_invalid).');
        }

        $decisions = [];

        foreach ($entries as $entry) {
            if (! is_array($entry)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds an entry that is not an object (decisions_invalid).');
            }

            $decisions[] = $this->decision($entry, $relativePath);
        }

        return new GapDecisions(
            collection: $slug,
            openiti: ['source' => (string) $openiti['source'], 'path' => (string) $openiti['path'], 'sha256' => (string) $openiti['sha256']],
            fawazahmed0Commit: (string) $data['fawazahmed0_commit'],
            containmentThreshold: (float) $threshold,
            entries: $decisions,
        );
    }

    /**
     * @param  array<array-key, mixed>  $entry
     *
     * @throws HadithDataFileException
     */
    private function decision(array $entry, string $relativePath): GapDecision
    {
        $class = $entry['class'] ?? null;
        $source = $entry['source'] ?? null;

        if (! in_array($class, ['fill-safe', 'merge-prev', 'merge-next', 'unknown'], true)) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] holds an entry with an unknown class (decision_class_unknown).');
        }

        if (! in_array($source, ['openiti', 'hadithapi.com', 'none'], true) && HadithDatasets::originOfSource((string) $source) === null) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] holds an entry with an unknown source (decision_source_unknown).');
        }

        $openitiPath = $entry['openiti_path'] ?? null;
        $openitiFile = is_string($openitiPath) && $openitiPath !== '' ? basename($openitiPath) : null;
        $unitKey = $openitiFile === null ? 'openiti_unit' : 'alt_openiti_unit';
        $unitNumberKey = $openitiFile === null ? 'openiti_unit_number' : 'alt_openiti_unit_number';
        $unit = $entry[$unitKey] ?? null;
        $hapi = $entry['hapi_numbers_in_record'] ?? null;

        return new GapDecision(
            hadith: $this->numberText($entry['hadith'] ?? null, $relativePath),
            runFirst: $this->optionalNumber($entry['run_first'] ?? null, $relativePath),
            runLast: $this->optionalNumber($entry['run_last'] ?? null, $relativePath),
            reason: is_string($entry['reason'] ?? null) ? $entry['reason'] : null,
            class: (string) $class,
            source: (string) $source,
            prev: $this->optionalNumber($entry['prev'] ?? null, $relativePath),
            next: $this->optionalNumber($entry['next'] ?? null, $relativePath),
            openitiUnit: is_int($unit) ? $unit : null,
            openitiUnitNumber: $this->optionalNumber($entry[$unitNumberKey] ?? null, $relativePath),
            hapiNumbersInRecord: is_int($hapi) ? $hapi : null,
            openitiFile: $openitiFile,
            hapiOffset: is_int($entry['hapi_offset'] ?? null) ? $entry['hapi_offset'] : null,
        );
    }

    /**
     * A JSON number as its exact text. A float that would print with an exponent, or that does not read back to the same
     * value, is refused (decision_number_not_exact).
     *
     * @throws HadithDataFileException
     */
    private function numberText(mixed $value, string $relativePath): string
    {
        if (is_int($value)) {
            return (string) $value;
        }

        if (is_string($value) && $value !== '') {
            return $value;
        }

        if (is_float($value)) {
            $text = (string) $value;

            if (str_contains($text, 'E') || (float) $text !== $value) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a number that is not exact (decision_number_not_exact).');
            }

            return $text;
        }

        throw new HadithDataFileException('Data file ['.$relativePath.'] holds a number that is not valid (decision_number_not_exact).');
    }

    /**
     * @throws HadithDataFileException
     */
    private function optionalNumber(mixed $value, string $relativePath): ?string
    {
        return $value === null ? null : $this->numberText($value, $relativePath);
    }

    /**
     * The pinned SHA-256 of a data file, or null when it has no pin.
     */
    public function pin(string $relativePath): ?string
    {
        $this->assertPath($relativePath);

        $pins = config('hadith.data_files', []);
        $pin = is_array($pins) ? ($pins[$relativePath] ?? null) : null;

        return is_string($pin) ? $pin : null;
    }

    /**
     * The SHA-256 of the bytes on disk, or null when the file does not exist.
     */
    public function actualSha256(string $relativePath): ?string
    {
        $path = $this->absolutePath($relativePath);

        if (! is_file($path)) {
            return null;
        }

        $bytes = file_get_contents($path);

        return $bytes === false ? null : hash('sha256', $bytes);
    }

    /**
     * @return array<array-key, mixed>
     *
     * @throws HadithDataFileException
     */
    private function decode(string $bytes, string $relativePath): array
    {
        try {
            $data = json_decode($bytes, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] is not valid JSON (bad_json).');
        }

        if (! is_array($data) || array_is_list($data)) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] must hold a JSON object (bad_json).');
        }

        return $data;
    }

    /**
     * @param  array<array-key, mixed>  $data
     * @param  list<string>  $allowed
     *
     * @throws HadithDataFileException
     */
    private function assertKeys(array $data, array $allowed, string $relativePath): void
    {
        foreach (array_keys($data) as $key) {
            if (! in_array((string) $key, $allowed, true)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] has an unknown top-level key (unknown_key).');
            }
        }

        foreach ($allowed as $key) {
            if (! array_key_exists($key, $data)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] lacks the key ['.$key.'] (missing_key).');
            }
        }
    }

    /**
     * @return list<ChapterRecord>
     *
     * @throws HadithDataFileException
     */
    private function chapterRecords(mixed $value, string $relativePath): array
    {
        $chapters = [];
        $lastOrdinalByBook = [];

        foreach ($this->list($value, 'chapters', $relativePath) as $entry) {
            if (! is_array($entry)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a chapter that is not an object (chapter_invalid).');
            }

            $this->assertKeys($entry, ['ordinal', 'book_number', 'first', 'last', 'title_ar'], $relativePath);

            $ordinal = $entry['ordinal'];
            $bookNumber = $entry['book_number'];
            $first = $entry['first'];
            $last = $entry['last'];
            $titleAr = $entry['title_ar'];

            if (! is_int($ordinal) || $ordinal < 1 || ! $this->isNumberText($bookNumber) || strlen((string) $bookNumber) > 16 || ! $this->isNumberText($first) || ! $this->isNumberText($last)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a chapter with an invalid ordinal, book or range (chapter_invalid).');
            }

            if (! is_string($titleAr) || $titleAr === '') {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a chapter with an empty title (chapter_invalid).');
            }

            if (isset($lastOrdinalByBook[$bookNumber]) && $ordinal <= $lastOrdinalByBook[$bookNumber]) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds ordinals of book ['.$bookNumber.'] that are not strictly increasing (chapter_order).');
            }

            $lastOrdinalByBook[$bookNumber] = $ordinal;
            $chapters[] = new ChapterRecord(ordinal: $ordinal, bookNumber: $bookNumber, first: $first, last: $last, titleAr: $titleAr);
        }

        return $chapters;
    }

    /**
     * @return array<string, string> origin code => source_version
     *
     * @throws HadithDataFileException
     */
    private function origins(mixed $value, string $relativePath): array
    {
        if (! is_array($value)) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] origins must be an object (origin_unknown).');
        }

        $origins = [];

        foreach ($value as $code => $origin) {
            if (! in_array((string) $code, ['openiti', 'hadithapicom', 'meeatif', 'hadithjson'], true) || ! is_array($origin) || ! is_string($origin['source_version'] ?? null) || $origin['source_version'] === '') {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds an origin that is not valid (origin_unknown).');
            }

            $origins[(string) $code] = $origin['source_version'];
        }

        return $origins;
    }

    /**
     * @param  array<string, string>  $origins
     * @return list<GapMerge>
     *
     * @throws HadithDataFileException
     */
    private function merges(mixed $value, array $origins, string $relativePath): array
    {
        $merges = [];

        foreach ($this->list($value, 'merges', $relativePath) as $merge) {
            if (! is_array($merge)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a merge that is not an object (merge_invalid).');
            }

            $number = $merge['number'] ?? null;
            $into = $merge['into'] ?? null;
            $origin = $merge['origin'] ?? null;

            if (! $this->isNumberText($number) || ! $this->isNumberText($into) || ! is_string($origin) || ! array_key_exists($origin, $origins)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a merge with a missing number, target or origin (merge_invalid).');
            }

            $merges[] = new GapMerge(number: $number, into: $into, origin: $origin);
        }

        return $merges;
    }

    /**
     * @param  array<string, string>  $origins
     * @return list<GapFill>
     *
     * @throws HadithDataFileException
     */
    private function fills(mixed $value, array $origins, string $slug, string $relativePath): array
    {
        $fills = [];

        foreach ($this->list($value, 'fills', $relativePath) as $entry) {
            $number = is_array($entry) ? ($entry['number'] ?? null) : null;
            $origin = is_array($entry) ? ($entry['origin'] ?? null) : null;

            if (! $this->isNumberText($number) || ! is_string($origin) || ! array_key_exists($origin, $origins)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a fill without a valid number or origin (fill_invalid).');
            }

            $sourceKey = $entry['source_key'] ?? null;
            $text = $entry['text_ar'] ?? null;
            $sha = $entry['source_text_sha256'] ?? null;
            $unit = $entry['unit'] ?? null;

            if (! is_string($sourceKey) || strlen($sourceKey) > 96 || $sourceKey !== $origin.':'.$slug.':'.$number) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a fill whose source_key does not follow the rule for number ['.$number.'] (fill_key_invalid).');
            }

            if (! is_string($text) || $text === '' || ! mb_check_encoding($text, 'UTF-8')) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a fill with an empty or invalid text for number ['.$number.'] (fill_text_invalid).');
            }

            if (! is_string($sha) || hash('sha256', $text) !== $sha) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a fill whose SHA-256 does not match its text for number ['.$number.'] (fill_hash_mismatch).');
            }

            if ($unit !== null && ! is_int($unit)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a fill whose unit is not an integer (fill_invalid).');
            }

            $fills[] = new GapFill(number: $number, origin: $origin, sourceKey: $sourceKey, unit: $unit, text: $text, sourceTextSha256: $sha);
        }

        return $fills;
    }

    /**
     * @param  array<string, string>  $origins
     * @return list<GapBook>
     *
     * @throws HadithDataFileException
     */
    private function books(mixed $value, array $origins, string $relativePath): array
    {
        $books = [];

        foreach ($this->list($value, 'books', $relativePath) as $entry) {
            if (! is_array($entry)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a book that is not an object (book_invalid).');
            }

            $bookNumber = $entry['book_number'] ?? null;
            $afterBook = $entry['after_book'] ?? null;
            $first = $entry['first'] ?? null;
            $last = $entry['last'] ?? null;
            $titleAr = $entry['title_ar'] ?? null;
            $origin = $entry['origin'] ?? null;
            $sourceKey = $entry['source_key'] ?? null;

            if (($bookNumber !== null && ! $this->isNumberText($bookNumber)) || ! $this->isNumberText($afterBook) || ! $this->isNumberText($first) || ! $this->isNumberText($last)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a book with an invalid number or range (book_invalid).');
            }

            if (! is_string($titleAr) || $titleAr === '' || ! is_string($origin) || ! array_key_exists($origin, $origins) || ! is_string($sourceKey) || strlen($sourceKey) > 96) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds a book with a missing title, origin or source_key (book_invalid).');
            }

            $books[] = new GapBook(bookNumber: $bookNumber, afterBook: $afterBook, first: $first, last: $last, titleAr: $titleAr, origin: $origin, sourceKey: $sourceKey);
        }

        return $books;
    }

    /**
     * @return list<GapUnresolved>
     *
     * @throws HadithDataFileException
     */
    private function unresolved(mixed $value, string $relativePath): array
    {
        $unresolved = [];

        foreach ($this->list($value, 'unresolved', $relativePath) as $entry) {
            $number = is_array($entry) ? ($entry['number'] ?? null) : null;
            $reason = is_array($entry) ? ($entry['reason'] ?? null) : null;

            if (! $this->isNumberText($number)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds an unresolved entry without a valid number (merge_invalid).');
            }

            if (! is_string($reason) || ! in_array($reason, self::UNRESOLVED_REASONS, true)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] holds an unresolved number with a reason outside the closed set (reason_unknown).');
            }

            $unresolved[] = new GapUnresolved(number: $number, reason: $reason);
        }

        return $unresolved;
    }

    /**
     * @return list<mixed>
     *
     * @throws HadithDataFileException
     */
    private function list(mixed $value, string $key, string $relativePath): array
    {
        if (! is_array($value) || ($value !== [] && ! array_is_list($value))) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] key ['.$key.'] must be a list (bad_json).');
        }

        return $value;
    }

    /**
     * @param  list<GapMerge>  $merges
     * @param  list<GapFill>  $fills
     * @param  list<GapUnresolved>  $unresolved
     *
     * @throws HadithDataFileException
     */
    private function assertNoRepeatedNumbers(array $merges, array $fills, array $unresolved, string $relativePath): void
    {
        $seen = [];
        $numbers = [
            ...array_map(static fn (GapMerge $merge): string => $merge->number, $merges),
            ...array_map(static fn (GapFill $fill): string => $fill->number, $fills),
            ...array_map(static fn (GapUnresolved $entry): string => $entry->number, $unresolved),
        ];

        foreach ($numbers as $number) {
            if (isset($seen[$number])) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] names number ['.$number.'] more than once (number_repeated).');
            }

            $seen[$number] = true;
        }
    }

    private function isNumberText(mixed $value): bool
    {
        return is_string($value) && $value !== '' && strlen($value) <= 32;
    }

    /**
     * Where a data file lives (for the dev command that writes a new one; this class still reads only).
     */
    public function pathOf(string $relativePath): string
    {
        return $this->absolutePath($relativePath);
    }

    private function absolutePath(string $relativePath): string
    {
        $this->assertPath($relativePath);

        return $this->baseDirectory !== null
            ? rtrim($this->baseDirectory, '/').'/'.$relativePath
            : database_path('data/hadith/'.$relativePath);
    }

    /**
     * @throws HadithDataFileException
     */
    private function assertPath(string $relativePath): void
    {
        if (preg_match(self::PATH_PATTERN, $relativePath) !== 1) {
            throw new HadithDataFileException('Data file path ['.$relativePath.'] is outside the allowed folders (bad_path).');
        }
    }
}
