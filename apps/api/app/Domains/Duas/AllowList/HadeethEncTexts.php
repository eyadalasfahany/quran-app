<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

use App\Domains\Duas\Exceptions\DuasSourceException;
use Illuminate\Support\Facades\File;
use JsonException;

/**
 * Reads the `hadeeth` field of the HadeethEnc snapshot files in one directory, as stored. No manifest or pin check here.
 */
final class HadeethEncTexts
{
    public function __construct(private readonly string $directory) {}

    public function exists(): bool
    {
        return is_dir($this->directory);
    }

    public function has(int $id): bool
    {
        return File::isFile($this->path($id));
    }

    /**
     * @throws DuasSourceException
     */
    public function hadeeth(int $id): string
    {
        if (! $this->has($id)) {
            throw new DuasSourceException('The HadeethEnc record ['.$id.'] is not in the snapshot.');
        }

        $bytes = (string) File::get($this->path($id));
        $body = str_starts_with($bytes, "\xEF\xBB\xBF") ? substr($bytes, 3) : $bytes;

        try {
            $record = json_decode($body, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw new DuasSourceException('The HadeethEnc record ['.$id.'] is not valid JSON.');
        }

        $hadeeth = is_array($record) ? ($record['hadeeth'] ?? null) : null;

        if (! is_string($hadeeth)) {
            throw new DuasSourceException('The HadeethEnc record ['.$id.'] has no hadeeth field.');
        }

        return $hadeeth;
    }

    /**
     * @throws DuasSourceException
     */
    public function sha256(int $id): string
    {
        return hash('sha256', $this->hadeeth($id));
    }

    private function path(int $id): string
    {
        return rtrim($this->directory, '/').'/hadith-'.$id.'.json';
    }
}
