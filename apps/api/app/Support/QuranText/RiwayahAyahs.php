<?php

declare(strict_types=1);

namespace App\Support\QuranText;

use InvalidArgumentException;
use JsonException;

/**
 * The ayah and word counts of each riwayah, numbers only, from the committed file (step 12, ADR 0124). A riwayah's own
 * numbering can differ from Hafs: the file's first ayah is 0 for Warsh and Qalun chapter 1 (the unnumbered basmala).
 */
final class RiwayahAyahs
{
    /** @var array<string, array{riwayat: array<string, array<int, array{first: int, words: list<int>}>>}> */
    private static array $documents = [];

    public static function supports(string $riwayahKey): bool
    {
        return isset(self::load()['riwayat'][$riwayahKey]);
    }

    /**
     * @return list<int> 0 to n when the surah's first ayah is 0, else 1 to n
     */
    public static function ayahsFor(string $riwayahKey, int $chapter): array
    {
        $entry = self::entry($riwayahKey, $chapter);
        $count = count($entry['words']);

        return $count === 0 ? [] : range($entry['first'], $entry['first'] + $count - 1);
    }

    public static function wordCount(string $riwayahKey, int $chapter, int $ayah): int
    {
        $entry = self::entry($riwayahKey, $chapter);
        $index = $ayah - $entry['first'];

        if (! isset($entry['words'][$index])) {
            throw new InvalidArgumentException("Ayah [{$ayah}] is not in riwayah [{$riwayahKey}] chapter [{$chapter}].");
        }

        return $entry['words'][$index];
    }

    /**
     * The numbered ayahs of the surah; ayah 0 is not counted.
     */
    public static function chapterCount(string $riwayahKey, int $chapter): int
    {
        $entry = self::entry($riwayahKey, $chapter);

        return count($entry['words']) - ($entry['first'] === 0 ? 1 : 0);
    }

    /**
     * The numbered ayahs of the whole riwayah.
     */
    public static function total(string $riwayahKey): int
    {
        $total = 0;

        foreach (array_keys(self::load()['riwayat'][$riwayahKey] ?? []) as $chapter) {
            $total += self::chapterCount($riwayahKey, $chapter);
        }

        return $total;
    }

    /**
     * @return array{first: int, words: list<int>}
     */
    private static function entry(string $riwayahKey, int $chapter): array
    {
        $surahs = self::load()['riwayat'][$riwayahKey] ?? null;

        if ($surahs === null) {
            throw new InvalidArgumentException("Riwayah [{$riwayahKey}] has no ayah counts.");
        }

        if (! isset($surahs[$chapter])) {
            throw new InvalidArgumentException("Chapter [{$chapter}] is not in riwayah [{$riwayahKey}].");
        }

        return $surahs[$chapter];
    }

    /**
     * @return array{riwayat: array<string, array<int, array{first: int, words: list<int>}>>}
     */
    private static function load(): array
    {
        $path = resource_path((string) config('quran.recitation_timings.riwayah_ayahs'));
        $commit = (string) config('mushaf.quran_text.commit');
        $cacheKey = $path.'|'.$commit;

        if (isset(self::$documents[$cacheKey])) {
            return self::$documents[$cacheKey];
        }

        $bytes = is_file($path) ? file_get_contents($path) : false;

        if ($bytes === false) {
            throw new InvalidArgumentException("The riwayah ayah counts file [{$path}] is missing.");
        }

        try {
            $document = json_decode($bytes, true, 512, JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            throw new InvalidArgumentException("The riwayah ayah counts file [{$path}] is not valid JSON.", previous: $exception);
        }

        if (! is_array($document) || ($document['commit'] ?? null) !== $commit || ! is_array($document['riwayat'] ?? null)) {
            throw new InvalidArgumentException("The riwayah ayah counts file [{$path}] does not match the quran text commit.");
        }

        self::$documents[$cacheKey] = ['riwayat' => $document['riwayat']];

        return self::$documents[$cacheKey];
    }
}
