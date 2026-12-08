<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Services;

use App\Domains\Hadith\Exceptions\HadithDataFileException;
use App\Domains\Hadith\Overlay\HadithDataFiles;

/**
 * Reads the committed hadith data file of one OpenITI collection (database/data/hadith/openiti/<slug>.json, plan
 * hadith-musnad-ahmad §4). The file is read only when its SHA-256 matches config('hadith.data_files') (through HadithDataFiles),
 * and the header must name the same collection and the same pinned OpenITI source file. Nothing is printed from it.
 */
final readonly class OpenItiCollectionDataFile
{
    private const int FORMAT = 1;

    public function __construct(private HadithDataFiles $files) {}

    /**
     * The pin of the collection's data file, or an empty string when none is recorded.
     */
    public function pin(string $slug): string
    {
        $pins = config('hadith.data_files', []);
        $pin = is_array($pins) ? ($pins[$this->relativePath($slug)] ?? null) : null;

        return is_string($pin) ? $pin : '';
    }

    /**
     * @return array<string, mixed> The decoded file.
     *
     * @throws HadithDataFileException with a code in the message: openiti_pin_missing, file_missing, sha_mismatch,
     *                                 openiti_json_invalid, openiti_header_mismatch
     */
    public function read(string $slug): array
    {
        $relativePath = $this->relativePath($slug);

        if ($this->pin($slug) === '') {
            throw new HadithDataFileException('Data file ['.$relativePath.'] has no pin (openiti_pin_missing).');
        }

        $bytes = $this->files->readVerified($relativePath);

        if ($bytes === null) {
            throw new HadithDataFileException('Pinned data file ['.$relativePath.'] is missing (file_missing).');
        }

        try {
            $data = json_decode($bytes, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] is not valid JSON (openiti_json_invalid).');
        }

        if (! is_array($data) || ! $this->headerMatches($data, $slug)) {
            throw new HadithDataFileException('Data file ['.$relativePath.'] names another collection or source (openiti_header_mismatch).');
        }

        foreach (['books', 'chapters', 'entries', 'missing'] as $key) {
            if (! is_array($data[$key] ?? null)) {
                throw new HadithDataFileException('Data file ['.$relativePath.'] has no ['.$key.'] list (openiti_json_invalid).');
            }
        }

        return $data;
    }

    private function relativePath(string $slug): string
    {
        return 'openiti/'.$slug.'.json';
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function headerMatches(array $data, string $slug): bool
    {
        $config = config('hadith.openiti_collections.'.$slug);
        $source = $data['source'] ?? null;

        return ($data['format'] ?? null) === self::FORMAT
            && ($data['slug'] ?? null) === $slug
            && is_array($config)
            && is_array($source)
            && ($source['sha256'] ?? null) === ($config['sha256'] ?? null)
            && ($source['path'] ?? null) === ($config['path'] ?? null);
    }
}
