<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Sources;

use App\Domains\Mushaf\Exceptions\RiwayahTextException;
use App\Domains\Mushaf\Records\RiwayahTextEdition;
use App\Domains\Mushaf\Records\RiwayahTextVerse;

/**
 * Reads and verifies the committed riwayah text inputs (ADR 0100): manifest.json, the text file, the font file and ayah-map.json.
 * Nothing is fetched at runtime. Every file is checked before its content is used: the text and the font against the manifest
 * (SHA-256 and size), the counts against the manifest and the ayah map, and every aya_text against its split text and mark.
 */
final class RiwayahTextSource
{
    /** The mark at the end of an ayah: an optional no-break space, then a Uthmani mark (U+FC00-U+FDFF) or Arabic-Indic digits. */
    private const string MARK_PATTERN = '/^(.*?)(\x{00A0}?[\x{FC00}-\x{FDFF}]|\x{00A0}[\x{0660}-\x{0669}]+)$/us';

    /**
     * @throws RiwayahTextException when the riwayah is not in the manifest or any input fails its check
     */
    public function load(string $key): RiwayahTextEdition
    {
        $directory = $this->directory();
        $manifest = $this->decode($this->read($directory.'/manifest.json'), 'manifest.json');
        $entry = $this->arrayField($this->arrayField($manifest, 'riwayat', 'manifest.json'), $key, 'manifest.json riwayat');

        $textBytes = $this->verifiedFile($directory, $this->arrayField($entry, 'text', $key), $key.' text');
        $fontBytes = $this->verifiedFile($directory, $this->arrayField($entry, 'font', $key), $key.' font');
        $ayahs = $this->intField($entry, 'ayahs', $key);

        $mapBytes = $this->read($directory.'/ayah-map.json');
        $map = $this->arrayField($this->decode($mapBytes, 'ayah-map.json'), $key, 'ayah-map.json');
        $rows = $this->decode($textBytes, $key.' text');

        if (count($rows) !== $ayahs) {
            throw new RiwayahTextException(sprintf('%s: the text has %d ayahs, the manifest says %d.', $key, count($rows), $ayahs));
        }

        $verses = $this->verses($key, $rows, $map);

        if (count($verses) !== $ayahs) {
            throw new RiwayahTextException(sprintf('%s: the ayah map has %d ayahs, the manifest says %d.', $key, count($verses), $ayahs));
        }

        return new RiwayahTextEdition(
            key: $key,
            ayahCount: $ayahs,
            textSha256: $this->stringField($this->arrayField($entry, 'text', $key), 'sha256', $key),
            fontSha256: $this->stringField($this->arrayField($entry, 'font', $key), 'sha256', $key),
            mapSha256: hash('sha256', $mapBytes),
            fontBytes: $fontBytes,
            verses: $verses,
        );
    }

    private function directory(): string
    {
        $path = config('riwayah-text.path');

        return is_string($path) && $path !== '' ? $path : resource_path('riwayah-text');
    }

    /**
     * @param  array<array-key, mixed>  $rows
     * @param  array<array-key, mixed>  $map  the key's ayah map: surah number => [[hafsFirst, hafsLast, words], ...]
     * @return list<RiwayahTextVerse>
     */
    private function verses(string $key, array $rows, array $map): array
    {
        $verses = [];
        $seen = [];
        $mapped = [];

        foreach ($rows as $row) {
            if (! is_array($row)) {
                throw new RiwayahTextException($key.': a text row is not an object.');
            }

            $surah = $this->intField($row, 'sura_no', $key);
            $ayah = $this->intField($row, 'aya_no', $key);
            $position = $surah.':'.$ayah;

            if (isset($seen[$position])) {
                throw new RiwayahTextException(sprintf('%s: ayah %s appears twice.', $key, $position));
            }

            $seen[$position] = true;
            $mapped[(string) $surah] = ($mapped[(string) $surah] ?? 0) + 1;

            [$text, $mark] = $this->splitAyah($key, $position, $this->stringField($row, 'aya_text', $key));
            [$hafsFirst, $hafsLast, $hafsWords] = $this->mapEntry($key, $map, $surah, $ayah);

            $verses[] = new RiwayahTextVerse(
                surah: $surah,
                ayah: $ayah,
                text: $text,
                mark: $mark,
                page: $this->page($row['page'] ?? null, $key, $position),
                juz: $this->intField($row, 'jozz', $key),
                hafsFirst: $hafsFirst,
                hafsLast: $hafsLast,
                hafsWords: json_encode($hafsWords, JSON_THROW_ON_ERROR),
            );
        }

        foreach ($map as $surah => $entries) {
            if (! is_array($entries) || ($mapped[(string) $surah] ?? 0) !== count($entries)) {
                throw new RiwayahTextException(sprintf('%s: surah %s has a different ayah count in the text and the map.', $key, (string) $surah));
            }
        }

        usort($verses, fn (RiwayahTextVerse $a, RiwayahTextVerse $b): int => [$a->surah, $a->ayah] <=> [$b->surah, $b->ayah]);

        return $verses;
    }

    /**
     * @return array{0: string, 1: string} the text and the mark, which together are the ayah exactly as released
     */
    private function splitAyah(string $key, string $position, string $aya): array
    {
        if (preg_match(self::MARK_PATTERN, $aya, $matches) !== 1) {
            throw new RiwayahTextException(sprintf('%s: ayah %s has no ayah mark.', $key, $position));
        }

        $text = $matches[1];
        $mark = $matches[2];

        if ($text.$mark !== $aya) {
            throw new RiwayahTextException(sprintf('%s: ayah %s does not split into text and mark exactly.', $key, $position));
        }

        return [$text, $mark];
    }

    /**
     * @param  array<array-key, mixed>  $map
     * @return array{0: int, 1: int, 2: list<int>}
     */
    private function mapEntry(string $key, array $map, int $surah, int $ayah): array
    {
        $entries = $map[(string) $surah] ?? null;
        $entry = is_array($entries) ? ($entries[$ayah - 1] ?? null) : null;

        if (! is_array($entry) || count($entry) !== 3 || ! is_int($entry[0] ?? null) || ! is_int($entry[1] ?? null) || ! is_array($entry[2] ?? null)) {
            throw new RiwayahTextException(sprintf('%s: ayah %d:%d has no valid ayah map entry.', $key, $surah, $ayah));
        }

        $words = [];

        foreach ($entry[2] as $word) {
            if (! is_int($word)) {
                throw new RiwayahTextException(sprintf('%s: ayah %d:%d has a word that is not a number.', $key, $surah, $ayah));
            }

            $words[] = $word;
        }

        return [$entry[0], $entry[1], $words];
    }

    /**
     * The first page number; the release gives a range ("a-b") for some ayahs.
     */
    private function page(mixed $raw, string $key, string $position): int
    {
        if (is_int($raw)) {
            return $raw;
        }

        if (is_string($raw) && preg_match('/^(\d+)(?:-\d+)?$/', $raw, $matches) === 1) {
            return (int) $matches[1];
        }

        throw new RiwayahTextException(sprintf('%s: ayah %s has a page that is not a number or a range.', $key, $position));
    }

    /**
     * Reads a manifest entry's file and checks its size and SHA-256 against the manifest.
     *
     * @param  array<array-key, mixed>  $entry  {file, bytes, sha256}
     */
    private function verifiedFile(string $directory, array $entry, string $label): string
    {
        $file = $this->stringField($entry, 'file', $label);
        $bytes = $this->read($directory.'/'.$file);

        if (strlen($bytes) !== $this->intField($entry, 'bytes', $label) || ! hash_equals($this->stringField($entry, 'sha256', $label), hash('sha256', $bytes))) {
            throw new RiwayahTextException(sprintf('%s does not match the manifest (size or SHA-256 differs).', $label));
        }

        return $bytes;
    }

    private function read(string $path): string
    {
        $bytes = is_file($path) ? file_get_contents($path) : false;

        if ($bytes === false) {
            throw new RiwayahTextException('A riwayah text file is missing: '.basename($path));
        }

        return $bytes;
    }

    /**
     * @return array<array-key, mixed>
     */
    private function decode(string $bytes, string $label): array
    {
        try {
            $decoded = json_decode($bytes, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw new RiwayahTextException($label.' is not valid JSON.');
        }

        if (! is_array($decoded)) {
            throw new RiwayahTextException($label.' is not a JSON array or object.');
        }

        return $decoded;
    }

    /**
     * @param  array<array-key, mixed>  $data
     * @return array<array-key, mixed>
     */
    private function arrayField(array $data, string|int $field, string $label): array
    {
        $value = $data[$field] ?? null;

        if (! is_array($value)) {
            throw new RiwayahTextException(sprintf('%s: the field [%s] is missing.', $label, (string) $field));
        }

        return $value;
    }

    /**
     * @param  array<array-key, mixed>  $data
     */
    private function stringField(array $data, string $field, string $label): string
    {
        $value = $data[$field] ?? null;

        if (! is_string($value)) {
            throw new RiwayahTextException(sprintf('%s: the field [%s] is missing.', $label, $field));
        }

        return $value;
    }

    /**
     * @param  array<array-key, mixed>  $data
     */
    private function intField(array $data, string $field, string $label): int
    {
        $value = $data[$field] ?? null;

        if (! is_int($value)) {
            throw new RiwayahTextException(sprintf('%s: the field [%s] is not a number.', $label, $field));
        }

        return $value;
    }
}
