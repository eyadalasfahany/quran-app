<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

use App\Domains\Duas\Exceptions\DuasAllowListException;
use App\Support\QuranText\TanzilReader;
use Illuminate\Support\Facades\File;

/**
 * Whitespace words per verse of the Tanzil simple text: the numbering the allow-list's word bounds use (ADR 0105). The
 * words are kept in memory only; they are never written, logged or printed.
 */
final class TanzilWordCounts
{
    /** @var array<int, array<int, list<string>>>|null */
    private ?array $words = null;

    public function __construct(private readonly ?string $path = null) {}

    /**
     * @throws DuasAllowListException
     */
    public function count(int $surah, int $ayah): ?int
    {
        $words = $this->words($surah, $ayah);

        return $words === null ? null : count($words);
    }

    /**
     * The Tanzil words of one verse, in order.
     *
     * @return list<string>|null
     *
     * @throws DuasAllowListException
     */
    public function words(int $surah, int $ayah): ?array
    {
        return $this->load()[$surah][$ayah] ?? null;
    }

    /**
     * @return array<int, array<int, list<string>>>
     *
     * @throws DuasAllowListException
     */
    private function load(): array
    {
        if ($this->words !== null) {
            return $this->words;
        }

        $path = $this->path ?? TanzilReader::simplePath();

        if (! File::isFile($path)) {
            throw new DuasAllowListException('The Tanzil simple text is not readable.');
        }

        $words = [];

        foreach (explode("\n", File::get($path)) as $line) {
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }

            $parts = explode('|', $line, 3);

            if (count($parts) !== 3 || ! ctype_digit($parts[0]) || ! ctype_digit($parts[1])) {
                continue;
            }

            $words[(int) $parts[0]][(int) $parts[1]] = preg_split('/\s+/u', trim($parts[2]), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        }

        return $this->words = $words;
    }
}
