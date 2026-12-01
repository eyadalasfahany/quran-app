<?php

declare(strict_types=1);

namespace App\Domains\Duas\Sources;

use App\Domains\Duas\Exceptions\DuasSourceException;
use Illuminate\Support\Facades\File;

/**
 * Reads the pinned Masnun snapshot written by MasnunSnapshotter. Files are read as stored; nothing is retyped.
 */
final class MasnunSnapshotReader
{
    /** @var array<int, array<string, mixed>> */
    private array $duas = [];

    /** @var array<int, array<string, mixed>> */
    private array $englishDuas = [];

    public function directory(): string
    {
        return rtrim((string) config('duas.masnun.storage_root'), '/').'/'.(string) config('duas.masnun.commit');
    }

    public function exists(int $id): bool
    {
        return $id > 0 && File::isFile($this->duaPath($id));
    }

    /**
     * The `arabic` field exactly as stored; '' when the source has none.
     *
     * @throws DuasSourceException
     */
    public function arabicText(int $id): string
    {
        $arabic = $this->dua($id)['arabic'] ?? '';

        return is_string($arabic) ? $arabic : '';
    }

    /**
     * The `reference` field exactly as stored; '' when the source has none.
     *
     * @throws DuasSourceException
     */
    public function reference(int $id): string
    {
        $reference = $this->dua($id)['reference'] ?? '';

        return is_string($reference) ? $reference : '';
    }

    /**
     * The English meaning: the stored `translation` field cut at the first blank line, trimmed. Anything after that blank
     * line is hadith narration and is never returned (developer rule, 1 Dec 2026). Null when there is no meaning.
     *
     * @throws DuasSourceException
     */
    public function englishMeaning(int $id): ?string
    {
        $translation = $this->englishDua($id)['translation'] ?? null;

        if (! is_string($translation)) {
            return null;
        }

        $meaning = trim(explode("\n\n", $translation, 2)[0]);

        return $meaning === '' ? null : $meaning;
    }

    /**
     * The SHA-256 of the Arabic text as UTF-8 bytes: the value the allow-list stores as source_text_sha256.
     *
     * @throws DuasSourceException
     */
    public function sourceTextSha256(int $id): string
    {
        return hash('sha256', $this->arabicText($id));
    }

    /**
     * The category file decoded as stored (`categories/ar.json`).
     *
     * @return array<mixed>
     *
     * @throws DuasSourceException
     */
    public function categories(): array
    {
        return $this->decodeFile('categories/ar.json');
    }

    /**
     * The sub-category file decoded as stored (`sub-categories/ar.json`).
     *
     * @return array<mixed>
     *
     * @throws DuasSourceException
     */
    public function subCategories(): array
    {
        return $this->decodeFile('sub-categories/ar.json');
    }

    /**
     * @return array<string, mixed>
     *
     * @throws DuasSourceException
     */
    private function dua(int $id): array
    {
        if (! isset($this->duas[$id])) {
            if (! $this->exists($id)) {
                throw new DuasSourceException('The Masnun dua ['.$id.'] is not in the pinned snapshot.');
            }

            $this->duas[$id] = $this->decodeFile('translation/ar/dua_'.$id.'.json');
        }

        return $this->duas[$id];
    }

    /**
     * @return array<string, mixed>
     *
     * @throws DuasSourceException
     */
    private function englishDua(int $id): array
    {
        if (! isset($this->englishDuas[$id])) {
            $path = 'translation/en/dua_'.$id.'.json';

            if ($id < 1 || ! File::isFile($this->directory().'/'.$path)) {
                throw new DuasSourceException('The Masnun English dua ['.$id.'] is not in the pinned snapshot.');
            }

            $this->englishDuas[$id] = $this->decodeFile($path);
        }

        return $this->englishDuas[$id];
    }

    /**
     * @return array<string, mixed>|array<mixed>
     *
     * @throws DuasSourceException
     */
    private function decodeFile(string $path): array
    {
        if (! File::isFile($this->directory().'/'.$path)) {
            throw new DuasSourceException('The Masnun file ['.$path.'] is not in the pinned snapshot.');
        }

        $bytes = File::get($this->directory().'/'.$path);

        try {
            $decoded = json_decode($bytes, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new DuasSourceException('The Masnun file ['.$path.'] is not valid JSON.');
        }

        return is_array($decoded) ? $decoded : [];
    }

    private function duaPath(int $id): string
    {
        return $this->directory().'/translation/ar/dua_'.$id.'.json';
    }
}
