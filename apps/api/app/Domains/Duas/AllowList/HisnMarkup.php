<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

use App\Domains\Azkar\Services\QuranSegmenter;
use App\Domains\Duas\Exceptions\DuaTextRuleException;

/**
 * The closed markup list for hisn texts (ADR 0105 addendum 4). Instruction spans are moved out, line breaks become "\n",
 * paragraphs become a break; any other tag fails the item. v2 (1 Dec 2026): `{…}` is hisn's own Quran-quote mark and
 * becomes ﴿…﴾, so the quote is rendered from our Quran text like any other quote, never from hisn's spelling.
 */
final class HisnMarkup
{
    public const string RULE = 'hisn-markup-v2';

    /**
     * @return array{text: string, instruction: ?string}
     *
     * @throws DuaTextRuleException
     */
    public static function transform(string $raw): array
    {
        $instructions = [];

        $text = preg_replace_callback(
            '/<span class="hisn_arabic_instructions">(.*?)<\/span>/su',
            static function (array $match) use (&$instructions): string {
                $instructions[] = $match[1];

                return '';
            },
            $raw,
        );

        if ($text === null) {
            throw new DuaTextRuleException('markup_unknown');
        }

        foreach ($instructions as $instruction) {
            if (str_contains($instruction, '<')) {
                throw new DuaTextRuleException('markup_unknown');
            }
        }

        $text = preg_replace('/<br\/?>|<\/?p>/u', "\n", $text) ?? $text;

        if (str_contains($text, '<')) {
            throw new DuaTextRuleException('markup_unknown');
        }

        return [
            'text' => trim(self::braceQuotes($text), "\n"),
            'instruction' => $instructions === [] ? null : implode("\n", $instructions),
        ];
    }

    /**
     * Hisn's `{…}` Quran quotes as ﴿…﴾ quotes (closed rule; nothing else changes).
     */
    public static function braceQuotes(string $text): string
    {
        return strtr($text, ['{' => QuranSegmenter::OPEN, '}' => QuranSegmenter::CLOSE]);
    }
}
