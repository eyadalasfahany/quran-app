<?php

declare(strict_types=1);

namespace App\Domains\Duas\Services;

use App\Domains\Azkar\Services\QuranWordRunFinder;
use App\Domains\Duas\AllowList\QuranSpan;
use App\Domains\Duas\AllowList\TanzilWordCounts;
use App\Domains\Duas\Exceptions\DuaTextRuleException;
use App\Support\QuranText\QuranWordMap;

/**
 * Converts a reviewed span's Tanzil word numbers to the app's word positions (ADR 0093, ADR 0105 «Quran word numbers»).
 *
 * The exact Tanzil words of the range are located with the finder. Only one run inside the same surah and verses is
 * accepted; anything else is refused, so an unconverted number is never stored. A run that covers whole verses is stored
 * without word bounds.
 */
final class AllowListWordConverter
{
    public function __construct(
        private readonly TanzilWordCounts $tanzil,
        private readonly QuranWordRunFinder $finder,
        private readonly QuranWordMap $words,
    ) {}

    /**
     * @throws DuaTextRuleException word_range_unmapped
     */
    public function convert(QuranSpan $span): QuranSpan
    {
        if ($span->wordFrom === null || $span->wordTo === null) {
            return $span;
        }

        $runs = array_values(array_filter(
            $this->finder->find($this->tanzilRangeText($span, $span->wordFrom, $span->wordTo)),
            static fn (array $run): bool => $run['surah'] === $span->surah
                && $run['verse_from'] === $span->verseFrom
                && $run['verse_to'] === $span->verseTo,
        ));

        if (count($runs) !== 1) {
            throw new DuaTextRuleException('word_range_unmapped');
        }

        $run = $runs[0];

        if ($run['word_from'] === 1 && $run['word_to'] === $this->words->wordCount($span->surah, $run['verse_to'])) {
            return new QuranSpan($span->surah, $span->verseFrom, $span->verseTo);
        }

        return new QuranSpan($span->surah, $span->verseFrom, $span->verseTo, $run['word_from'], $run['word_to']);
    }

    /**
     * The exact Tanzil words from the start word of verse_from to the end word of verse_to, joined by spaces.
     *
     * @throws DuaTextRuleException word_range_unmapped
     */
    /**
     * The number of leading basmala words Tanzil puts in this verse (0 when none).
     *
     * @param  list<string>  $verseWords
     */
    private function basmalaPrefix(int $surah, int $ayah, array $verseWords): int
    {
        if ($ayah !== 1 || $surah === 1 || $surah === 9) {
            return 0;
        }

        $basmala = $this->tanzil->words(1, 1);

        if ($basmala === null || count($verseWords) <= count($basmala)) {
            return 0;
        }

        return array_slice($verseWords, 0, count($basmala)) === $basmala ? count($basmala) : 0;
    }

    private function tanzilRangeText(QuranSpan $span, int $wordFrom, int $wordTo): string
    {
        $parts = [];

        for ($ayah = $span->verseFrom; $ayah <= $span->verseTo; $ayah++) {
            $verseWords = $this->tanzil->words($span->surah, $ayah);

            if ($verseWords === null) {
                throw new DuaTextRuleException('word_range_unmapped');
            }

            $from = $ayah === $span->verseFrom ? $wordFrom : 1;
            $to = $ayah === $span->verseTo ? $wordTo : count($verseWords);

            // Tanzil prefixes the basmala to verse 1 of every surah but 1 and 9; the app's words do not. Drop it and shift.
            $basmala = $this->basmalaPrefix($span->surah, $ayah, $verseWords);

            if ($basmala > 0) {
                $verseWords = array_slice($verseWords, $basmala);
                $from = max($from - $basmala, 1);
                $to -= $ayah === $span->verseTo ? $basmala : 0;

                if ($ayah !== $span->verseTo) {
                    $to = count($verseWords);
                }
            }

            if ($from < 1 || $to > count($verseWords) || $from > $to) {
                throw new DuaTextRuleException('word_range_unmapped');
            }

            array_push($parts, ...array_slice($verseWords, $from - 1, $to - $from + 1));
        }

        return implode(' ', $parts);
    }
}
