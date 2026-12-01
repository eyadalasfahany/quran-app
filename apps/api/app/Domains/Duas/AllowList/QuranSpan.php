<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

use App\Domains\Duas\Exceptions\DuasAllowListException;

final readonly class QuranSpan
{
    public function __construct(
        public int $surah,
        public int $verseFrom,
        public int $verseTo,
        public ?int $wordFrom = null,
        public ?int $wordTo = null,
    ) {}

    /**
     * @param  array<string, mixed>  $raw
     *
     * @throws DuasAllowListException
     */
    public static function fromArray(array $raw): self
    {
        $surah = $raw['surah'] ?? null;
        $verseFrom = $raw['verse_from'] ?? null;
        $verseTo = $raw['verse_to'] ?? $verseFrom;
        $wordFrom = $raw['word_from'] ?? null;
        $wordTo = $raw['word_to'] ?? null;

        if (! is_int($surah) || ! is_int($verseFrom) || ! is_int($verseTo)) {
            throw new DuasAllowListException('A Quran span has a missing or non-integer surah or verse.');
        }

        if ((! is_int($wordFrom) && $wordFrom !== null) || (! is_int($wordTo) && $wordTo !== null)) {
            throw new DuasAllowListException('A Quran span has a non-integer word bound.');
        }

        return new self($surah, $verseFrom, $verseTo, $wordFrom, $wordTo);
    }

    public function hasWords(): bool
    {
        return $this->wordFrom !== null && $this->wordTo !== null;
    }

    public function sameAs(self $other): bool
    {
        return $this->surah === $other->surah
            && $this->verseFrom === $other->verseFrom
            && $this->verseTo === $other->verseTo
            && $this->wordFrom === $other->wordFrom
            && $this->wordTo === $other->wordTo;
    }
}
