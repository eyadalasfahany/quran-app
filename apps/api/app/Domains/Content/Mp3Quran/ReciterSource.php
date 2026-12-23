<?php

declare(strict_types=1);

namespace App\Domains\Content\Mp3Quran;

/**
 * The per-source values the manifest parser, file-id scheme and importer read (ADR 0061, ADR 0074 decision 5, ADR 0124).
 * `mp3quran()` holds exactly the values those classes used before the profile existed. Config values are read by the
 * key names held here, so a source's settings stay in config/quran.php.
 *
 * The hide rule (which recitations import inactive) is checked in this order:
 * - duplicates (when `duplicatesConfig` is set): a recitation listed there is hidden (reason duplicate_of_qf:N). QF's copy wins.
 * - released (when `releasedConfig` is set): every other recitation is hidden (reason held) unless its id is listed there.
 * - otherwise the held list (when `heldMoshafsConfig` is set): a listed recitation is hidden (reason held).
 * MP3Quran uses duplicates and held (no released list). Way2Quran uses released only (ADR 0074 decision 8). Itqan uses
 * duplicates and released (ADR 0124 decision 15).
 */
final readonly class ReciterSource
{
    public const int MP3QURAN_FILE_ID_BASE = 1_000_000_000;

    public const int WAY2QURAN_FILE_ID_BASE = 2_000_000_000;

    public const int ITQAN_FILE_ID_BASE = 1_500_000_000;

    public function __construct(
        public string $contentSource,
        public string $manifestSource,
        public string $keyPrefix,
        public int $fileIdBase,
        public string $manifestPathConfig,
        public ?string $duplicatesConfig,
        public ?string $heldMoshafsConfig,
        public string $riwayahConfig,
        public ?string $releasedConfig = null,
    ) {}

    public static function mp3quran(): self
    {
        return new self(
            contentSource: 'mp3quran',
            manifestSource: 'mp3quran',
            keyPrefix: 'audio/mp3quran/',
            fileIdBase: self::MP3QURAN_FILE_ID_BASE,
            manifestPathConfig: 'quran.mp3quran_manifest_path',
            duplicatesConfig: 'quran.mp3quran_duplicates',
            heldMoshafsConfig: 'quran.mp3quran_held_moshafs',
            riwayahConfig: 'quran.mp3quran_riwayat',
        );
    }

    public static function way2quran(): self
    {
        return new self(
            contentSource: 'way2quran',
            manifestSource: 'way2quran',
            keyPrefix: 'audio/way2quran/',
            fileIdBase: self::WAY2QURAN_FILE_ID_BASE,
            manifestPathConfig: 'quran.way2quran_manifest_path',
            duplicatesConfig: null,
            heldMoshafsConfig: null,
            riwayahConfig: 'quran.mp3quran_riwayat',
            releasedConfig: 'quran.way2quran_released_reciters',
        );
    }

    public static function itqan(): self
    {
        return new self(
            contentSource: 'itqan',
            manifestSource: 'itqan',
            keyPrefix: 'audio/itqan/',
            fileIdBase: self::ITQAN_FILE_ID_BASE,
            manifestPathConfig: 'quran.itqan_manifest_path',
            duplicatesConfig: 'quran.itqan_duplicates',
            heldMoshafsConfig: null,
            riwayahConfig: 'quran.itqan_riwayat',
            releasedConfig: 'quran.itqan_released_recitations',
        );
    }

    /**
     * The shipped riwayat: the manifest's riwayah text => its riwayah_key and English qirat. A list entry (the MP3Quran
     * and Way2Quran form) is Hafs only (ADR 0061 decision 10). Any other entry is skipped.
     *
     * @return array<string, array{key: string, qirat: string}>
     */
    public function riwayahMap(): array
    {
        $map = [];

        foreach ((array) config($this->riwayahConfig) as $key => $value) {
            if (is_int($key) && is_string($value)) {
                $map[$value] = ['key' => 'hafs', 'qirat' => 'Hafs'];

                continue;
            }

            $riwayahKey = is_array($value) ? ($value['key'] ?? null) : null;
            $qirat = is_array($value) ? ($value['qirat'] ?? null) : null;

            if (is_string($key) && is_string($riwayahKey) && is_string($qirat)) {
                $map[$key] = ['key' => $riwayahKey, 'qirat' => $qirat];
            }
        }

        return $map;
    }
}
