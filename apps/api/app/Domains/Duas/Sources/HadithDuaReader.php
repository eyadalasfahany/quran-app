<?php

declare(strict_types=1);

namespace App\Domains\Duas\Sources;

use App\Domains\Duas\Exceptions\DuasSourceException;
use Illuminate\Support\Facades\File;

/**
 * Reads the pinned hadith excerpts (hadith.json, ADR 0154) as stored. Rows are keyed by allow-list item id (hd-<collection>-<number>).
 * Loaded on first use; text is never trimmed or normalised.
 */
final class HadithDuaReader
{
    /** @var array<string, array<string, mixed>>|null */
    private ?array $rows = null;

    public function __construct(private readonly ?string $path = null) {}

    public function has(string $id): bool
    {
        return isset($this->rows()[$id]);
    }

    /**
     * @throws DuasSourceException
     */
    public function arabicText(string $id): string
    {
        $text = $this->row($id)['arabic_text'] ?? '';

        return is_string($text) ? $text : '';
    }

    /**
     * @throws DuasSourceException
     */
    public function reference(string $id): string
    {
        $reference = $this->row($id)['reference'] ?? '';

        return is_string($reference) ? $reference : '';
    }

    /**
     * @throws DuasSourceException
     */
    public function sourceTextSha256(string $id): string
    {
        return hash('sha256', $this->arabicText($id));
    }

    /**
     * The commit of the pinned source the file was cut from.
     *
     * @throws DuasSourceException
     */
    public function commit(): string
    {
        $commit = $this->decoded()['commit'] ?? '';

        return is_string($commit) ? $commit : '';
    }

    /**
     * @return array<string, mixed>
     *
     * @throws DuasSourceException
     */
    private function row(string $id): array
    {
        $row = $this->rows()[$id] ?? null;

        if ($row === null) {
            throw new DuasSourceException('The hadith entry ['.$id.'] is not in the extract.');
        }

        return $row;
    }

    /**
     * @return array<string, array<string, mixed>>
     *
     * @throws DuasSourceException
     */
    private function rows(): array
    {
        if ($this->rows !== null) {
            return $this->rows;
        }

        $decoded = $this->decoded();
        $rows = [];

        foreach (is_array($decoded['rows'] ?? null) ? $decoded['rows'] : [] as $row) {
            if (is_array($row) && is_string($row['collection'] ?? null) && is_string($row['hadith_number'] ?? null)) {
                $rows['hd-'.$row['collection'].'-'.$row['hadith_number']] = $row;
            }
        }

        return $this->rows = $rows;
    }

    /**
     * @return array<string, mixed>
     *
     * @throws DuasSourceException
     */
    private function decoded(): array
    {
        $file = $this->file();

        try {
            $decoded = json_decode((string) File::get($file), true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new DuasSourceException('The hadith extract is not valid JSON.');
        }

        return is_array($decoded) ? $decoded : [];
    }

    private function file(): string
    {
        $file = $this->path ?? (string) config('duas.hadith_duas.output');

        if (! File::isFile($file)) {
            throw new DuasSourceException('The hadith extract does not exist or is not readable.');
        }

        return $file;
    }
}
