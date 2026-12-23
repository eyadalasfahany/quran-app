<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Records;

/**
 * One ayah of a riwayah. The text and the mark are the release's bytes: text.mark is the ayah exactly as released.
 */
final readonly class RiwayahTextVerse
{
    /**
     * @param  int  $page  the first page number when the release gives a range
     * @param  string  $hafsWords  the JSON array of the ayah map's words, as it is stored
     */
    public function __construct(
        public int $surah,
        public int $ayah,
        public string $text,
        public string $mark,
        public int $page,
        public int $juz,
        public int $hafsFirst,
        public int $hafsLast,
        public string $hafsWords,
    ) {}
}
