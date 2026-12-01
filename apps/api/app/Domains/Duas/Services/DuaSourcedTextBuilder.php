<?php

declare(strict_types=1);

namespace App\Domains\Duas\Services;

use App\Domains\Azkar\Exceptions\ReligiousTextIntegrityException;
use App\Domains\Azkar\Services\QuranSegmenter;
use App\Domains\Azkar\Services\QuranSpanMatcher;
use App\Domains\Duas\AllowList\HisnMarkup;
use App\Domains\Duas\AllowList\QuranSpan;
use App\Domains\Duas\Exceptions\DuaTextRuleException;

/**
 * Builds the stored text of one sourced item (ADR 0105, addendum 3 and 4). Quran quotes (﴿…﴾) never keep their text: each
 * becomes a quran segment resolved to a verse range by the Azkar matcher, and the stored texts keep an empty marker pair.
 * Hisn markup is converted by HisnMarkup first. Segments exist only for a text with a quote (plain text needs none). Any failure throws DuaTextRuleException with a code and no text.
 */
final class DuaSourcedTextBuilder
{
    public function __construct(private readonly QuranSegmenter $segmenter) {}

    /**
     * @param  list<QuranSpan>  $quoteSpans  reviewed spans in quote order; when given they replace the matcher
     * @return array{text_ar_raw: string, text_ar: string, instruction_ar: ?string, similar_quotes: int, segments: list<array<string, mixed>>}
     *
     * @throws DuaTextRuleException
     */
    public function build(string $raw, bool $hisn, ?QuranSpanMatcher $matcher, array $quoteSpans = []): array
    {
        $display = $raw;
        $instruction = null;

        if ($hisn) {
            $converted = HisnMarkup::transform($raw);
            $display = $converted['text'];
            $instruction = $converted['instruction'];
        }

        $rawScan = $this->segmenter->scan($hisn ? HisnMarkup::braceQuotes($raw) : $raw);
        $scan = $this->segmenter->scan($display);

        if (! $rawScan['balanced'] || ! $scan['balanced'] || $rawScan['spans'] !== $scan['spans']) {
            throw new DuaTextRuleException('quote_unbalanced');
        }

        $references = [];
        $similarQuotes = 0;

        if ($quoteSpans !== [] && count($quoteSpans) !== $scan['spans']) {
            throw new DuaTextRuleException('quote_spans_count');
        }

        $quoteIndex = 0;

        foreach ($scan['pieces'] as $piece) {
            if ($piece['kind'] === 'quran') {
                if ($quoteSpans !== []) {
                    $span = $quoteSpans[$quoteIndex++];
                    $references[] = [[$span->surah, $span->verseFrom, $span->verseTo, [$span->wordFrom, $span->wordTo]]];

                    continue;
                }

                [$range, $exact] = $this->resolve($piece['text'], $matcher);
                $references[] = [$range];
                $similarQuotes += $exact ? 0 : 1;
            }
        }

        try {
            $segments = $this->segmenter->segment($display, $references);
        } catch (ReligiousTextIntegrityException) {
            throw new DuaTextRuleException('quote_unbalanced');
        }

        $markers = QuranSegmenter::OPEN.QuranSegmenter::CLOSE;

        // Segments are stored only for a text that holds a quote; plain text is read from text_ar alone.
        return [
            'text_ar_raw' => $this->withoutQuotes($rawScan['pieces'], $markers),
            'text_ar' => $this->withoutQuotes($scan['pieces'], $markers),
            'instruction_ar' => $instruction,
            'similar_quotes' => $similarQuotes,
            'segments' => $references === [] ? [] : array_map(
                static fn (array $segment): array => [
                    'position' => $segment['position'],
                    'kind' => $segment['kind'],
                    'text_ar' => $segment['text_ar'],
                    'quran_surah' => $segment['quran_surah'],
                    'quran_verse_from' => $segment['quran_verse_from'],
                    'quran_verse_to' => $segment['quran_verse_to'],
                    'word_from' => $segment['word_from'],
                    'word_to' => $segment['word_to'],
                ],
                $segments,
            ),
        ];
    }

    /**
     * Whether a text holds a Quran quote at all (used to refuse quotes in hadith excerpts).
     */
    public function hasQuote(string $text): bool
    {
        return str_contains($text, QuranSegmenter::OPEN);
    }

    /**
     * One verse range for a quote, and whether it matched exactly. A similarity match (the matcher's threshold) is accepted
     * when it is the only range; the planner lists it for review. Anything else is unresolved.
     *
     * @return array{0: array{0: int, 1: int, 2: int|null}, 1: bool}
     *
     * @throws DuaTextRuleException
     */
    private function resolve(string $quote, ?QuranSpanMatcher $matcher): array
    {
        if ($matcher === null) {
            throw new DuaTextRuleException('quote_unresolved');
        }

        $match = $matcher->match($quote);

        if (! $match->isCandidate() || count($match->ranges) !== 1) {
            throw new DuaTextRuleException('quote_unresolved');
        }

        return [$match->ranges[0], str_starts_with($match->evidence, 'exact-simple')];
    }

    /**
     * @param  list<array{kind: 'text'|'quran', text: string}>  $pieces
     */
    private function withoutQuotes(array $pieces, string $markers): string
    {
        $text = '';

        foreach ($pieces as $piece) {
            $text .= $piece['kind'] === 'text' ? $piece['text'] : $markers;
        }

        return $text;
    }
}
