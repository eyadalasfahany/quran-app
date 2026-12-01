<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

use App\Domains\Duas\Exceptions\DuasAllowListException;

/**
 * Cuts excerpts out of source text by Unicode code point, end exclusive. Never trims, normalises or re-encodes.
 */
final class ExcerptCutter
{
    /**
     * @return list<string>
     *
     * @throws DuasAllowListException
     */
    public static function runs(string $sourceText, Excerpt $excerpt): array
    {
        $length = mb_strlen($sourceText, 'UTF-8');
        $previousEnd = 0;
        $runs = [];

        if ($excerpt->segments === []) {
            throw new DuasAllowListException('An excerpt has no segments.');
        }

        foreach ($excerpt->segments as [$from, $to]) {
            if ($from < 0 || $from >= $to || $to > $length) {
                throw new DuasAllowListException('An excerpt segment is empty or outside the source text.');
            }

            if ($from < $previousEnd) {
                throw new DuasAllowListException('An excerpt segment overlaps or is out of order.');
            }

            $runs[] = mb_substr($sourceText, $from, $to - $from, 'UTF-8');
            $previousEnd = $to;
        }

        return $runs;
    }

    /**
     * @param  list<string>  $runs
     */
    public static function hash(array $runs): string
    {
        return hash('sha256', implode("\0", $runs));
    }

    /**
     * @param  list<string>  $runs
     */
    public static function text(array $runs, ?string $joiner): string
    {
        return implode($joiner ?? '', $runs);
    }

    /**
     * @throws DuasAllowListException
     */
    public static function cut(string $sourceText, Excerpt $excerpt): string
    {
        return self::text(self::runs($sourceText, $excerpt), $excerpt->joiner);
    }

    /**
     * @throws DuasAllowListException
     */
    public static function matches(string $sourceText, Excerpt $excerpt): bool
    {
        return hash_equals($excerpt->sha256, self::hash(self::runs($sourceText, $excerpt)));
    }
}
