<?php

declare(strict_types=1);

namespace App\Domains\Duas\Sources;

use App\Domains\Duas\Exceptions\DuasSourceException;
use Illuminate\Support\Facades\File;

/**
 * Reads the pinned hisn extract (sunnah-hisn.json) as stored. Loaded on first use; text is never trimmed or normalised.
 */
final class SunnahHisnReader
{
    /** @var array<string, array<string, mixed>>|null */
    private ?array $rows = null;

    private string $dumpCompleted = '';

    /** @var array<string, string>|null */
    private ?array $english = null;

    public function __construct(private readonly ?string $path = null) {}

    public function has(string $number): bool
    {
        return isset($this->rows()[$number]);
    }

    /**
     * The `arabic_text` exactly as stored; '' when the source has none.
     *
     * @throws DuasSourceException
     */
    /**
     * The English translation of a whole hisn item (ADR 0105, step 7); null when the dump has none or it holds markup.
     */
    public function englishTranslation(string $number): ?string
    {
        $text = $this->englishRows()[$number] ?? null;

        return $text === null || $text === '' ? null : $text;
    }

    /**
     * @return array{bab_id: string, title: string}
     *
     * @throws DuasSourceException
     */
    public function chapter(string $number): array
    {
        $row = $this->rows()[$number] ?? null;

        if ($row === null) {
            throw new DuasSourceException('The hisn entry ['.$number.'] is not in the extract.');
        }

        $title = $row['arabic_bab_name'] ?? '';

        return ['bab_id' => (string) ($row['bab_id'] ?? ''), 'title' => is_string($title) ? $title : ''];
    }

    /**
     * @throws DuasSourceException
     */
    public function dumpCompleted(): string
    {
        $this->rows();

        return $this->dumpCompleted;
    }

    public function arabicText(string $number): string
    {
        $row = $this->rows()[$number] ?? null;

        if ($row === null) {
            throw new DuasSourceException('The hisn entry ['.$number.'] is not in the extract.');
        }

        $text = $row['arabic_text'] ?? '';

        return is_string($text) ? $text : '';
    }

    /**
     * @throws DuasSourceException
     */
    public function sourceTextSha256(string $number): string
    {
        return hash('sha256', $this->arabicText($number));
    }

    /**
     * @throws DuasSourceException
     */
    public function fileSha256(): string
    {
        return hash('sha256', (string) File::get($this->file()));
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

        $file = $this->file();

        try {
            $decoded = json_decode((string) File::get($file), true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new DuasSourceException('The hisn extract is not valid JSON.');
        }

        $rows = [];

        foreach (is_array($decoded) && is_array($decoded['rows'] ?? null) ? $decoded['rows'] : [] as $row) {
            if (is_array($row) && is_string($row['hadith_number'] ?? null)) {
                $rows[$row['hadith_number']] = $row;
            }
        }

        return $this->rows = $rows;
    }

    /**
     * @throws DuasSourceException
     */
    /**
     * @return array<string, string>
     *
     * @throws DuasSourceException
     */
    private function englishRows(): array
    {
        if ($this->english !== null) {
            return $this->english;
        }

        $file = (string) config('duas.sunnah_hisn_en.output');

        if (! File::isFile($file)) {
            return $this->english = [];
        }

        try {
            $decoded = json_decode((string) File::get($file), true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new DuasSourceException('The hisn English extract is not valid JSON.');
        }

        $translations = is_array($decoded) && is_array($decoded['translations'] ?? null) ? $decoded['translations'] : [];

        return $this->english = array_filter($translations, is_string(...));
    }

    private function file(): string
    {
        $file = $this->path ?? (string) config('duas.sunnah_hisn.output');

        if (! File::isFile($file)) {
            throw new DuasSourceException('The hisn extract does not exist or is not readable.');
        }

        return $file;
    }
}
