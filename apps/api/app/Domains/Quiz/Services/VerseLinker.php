<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Services;

use App\Domains\Quiz\Data\QuranVerse;
use App\Support\QuranText\SearchTextNormalizer;

/**
 * Fills a question's verse key, or returns null when unsure (ADR 0140). A quoted fragment is the text inside {…} or ﴿…﴾ with at
 * least two words. It is searched as whole words in each ayah. A fragment counts only when exactly one ayah of the Quran holds
 * it, or, when several do and the question's source link is dorar.net/tafseer/<surah>, exactly one ayah of that surah does.
 * Every counted fragment must agree on one ayah; otherwise the answer is null. The rule is generic and never looks at a question.
 *
 * The bank often quotes in everyday spelling and the Quran text is Uthmani, so both sides are compared without alef and hamza
 * letters. That can only make more ayahs match, so it can hide a link but never choose between two ayahs. Stored text is untouched.
 */
final class VerseLinker
{
    private const string FRAGMENT = '/\{([^{}]*)\}|\x{FD3F}([^\x{FD3E}]*)\x{FD3E}/u';

    private const string LINK_SURAH = '#^https?://(?:www\.)?dorar\.net/tafseer/(\d{1,3})(?:[/?\#]|$)#';

    /** @var array<string, string> Each ayah's search text in the compared form, built once. */
    private array $compared = [];

    public function __construct(private readonly SearchTextNormalizer $normalizer) {}

    /**
     * @param  list<QuranVerse>  $verses  Loaded once by the caller; an empty list links nothing.
     */
    public function link(string $text, ?string $link, array $verses): ?string
    {
        if ($verses === []) {
            return null;
        }

        $surah = $this->linkedSurah($link);
        $agreed = null;

        foreach ($this->fragments($text) as $fragment) {
            $hits = array_values(array_filter(
                $verses,
                fn (QuranVerse $verse): bool => str_contains($this->compared[$verse->searchText] ??= ' '.$this->comparable($verse->searchText).' ', ' '.$fragment.' '),
            ));

            if ($hits === []) {
                continue;
            }

            $one = $this->uniqueVerse($hits, $surah);

            if ($one === null) {
                continue;
            }

            if ($agreed !== null && $agreed !== $one) {
                return null;
            }

            $agreed = $one;
        }

        return $agreed;
    }

    /**
     * @return list<string> Normalised fragments of at least two words.
     */
    private function fragments(string $text): array
    {
        preg_match_all(self::FRAGMENT, $text, $matches, PREG_SET_ORDER);

        $fragments = [];

        foreach ($matches as $match) {
            $inner = ($match[1] ?? '') !== '' ? $match[1] : ($match[2] ?? '');
            $normalised = $this->normalizer->normalize($inner);

            if (count(array_filter(explode(' ', $normalised), fn (string $word): bool => $word !== '')) >= 2) {
                $fragments[] = $this->comparable($normalised);
            }
        }

        return $fragments;
    }

    private function comparable(string $normalised): string
    {
        $letters = str_replace(['ا', 'أ', 'إ', 'آ', 'ٱ', 'ء'], '', str_replace(['ؤ', 'ئ', 'ى'], ['و', 'ي', 'ي'], $normalised));

        return trim((string) preg_replace('/\s+/u', ' ', $letters));
    }

    private function linkedSurah(?string $link): ?int
    {
        if ($link === null || preg_match(self::LINK_SURAH, $link, $match) !== 1) {
            return null;
        }

        return (int) $match[1];
    }

    /**
     * @param  list<QuranVerse>  $hits  Every ayah that holds the fragment.
     */
    private function uniqueVerse(array $hits, ?int $surah): ?string
    {
        if (count($hits) === 1) {
            return $hits[0]->key;
        }

        if ($surah === null) {
            return null;
        }

        $inSurah = array_values(array_filter($hits, fn (QuranVerse $verse): bool => $verse->surah === $surah));

        return count($inSurah) === 1 ? $inSurah[0]->key : null;
    }
}
