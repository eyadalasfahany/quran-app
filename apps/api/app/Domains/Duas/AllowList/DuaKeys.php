<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

/**
 * The dua_key of every item (ADR 0105). Unique across the table. A single whole verse keeps the old `quran:<s>:<v>` form.
 */
final class DuaKeys
{
    public static function quran(QuranSpan $span): string
    {
        $key = 'quran:'.$span->surah.':'.$span->verseFrom;

        if ($span->verseTo > $span->verseFrom) {
            $key .= '-'.$span->verseTo;
        }

        if ($span->hasWords()) {
            $key .= ':w'.$span->wordFrom.'-'.$span->wordTo;
        }

        return $key;
    }

    public static function masnun(int $primaryId): string
    {
        return 'masnun:'.$primaryId;
    }

    public static function hisn(string $number): string
    {
        return 'sunnah-hisn:'.$number;
    }

    public static function hadeethenc(int $id): string
    {
        return 'hadeethenc:'.$id;
    }

    public static function hadith(string $collection, string $number): string
    {
        return 'hadith:'.$collection.':'.$number;
    }
}
