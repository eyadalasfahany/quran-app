<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

use App\Domains\Duas\Exceptions\DuasAllowListException;

/**
 * An excerpt of a source text: code-point segments [from, to), exactly as the allow-list stores them.
 */
final readonly class Excerpt
{
    /**
     * @param  list<array{0: int, 1: int}>  $segments
     */
    public function __construct(
        public array $segments,
        public ?string $joiner,
        public string $sha256,
        public string $edgeTrim,
    ) {}

    /**
     * Accepts the hisn shape (`char_from`, `char_to`) and the HadeethEnc shape (`segments`). Both become one value.
     *
     * @param  array<string, mixed>  $raw
     *
     * @throws DuasAllowListException
     */
    public static function fromArray(array $raw): self
    {
        $sha256 = $raw['excerpt_sha256'] ?? null;
        $edgeTrim = $raw['edge_trim'] ?? null;

        if (! is_string($sha256) || ! is_string($edgeTrim)) {
            throw new DuasAllowListException('An excerpt has no excerpt_sha256 or edge_trim.');
        }

        if (array_key_exists('char_from', $raw) && array_key_exists('char_to', $raw)) {
            $from = $raw['char_from'];
            $to = $raw['char_to'];

            if (! is_int($from) || ! is_int($to)) {
                throw new DuasAllowListException('An excerpt has a non-integer char bound.');
            }

            return new self([[$from, $to]], null, $sha256, $edgeTrim);
        }

        if (is_array($raw['segments'] ?? null)) {
            $segments = [];

            foreach ($raw['segments'] as $segment) {
                if (! is_array($segment) || ! is_int($segment['char_from'] ?? null) || ! is_int($segment['char_to'] ?? null)) {
                    throw new DuasAllowListException('An excerpt segment has a non-integer bound.');
                }

                $segments[] = [$segment['char_from'], $segment['char_to']];
            }

            $joiner = $raw['joiner'] ?? null;

            if ($joiner !== null && ! is_string($joiner)) {
                throw new DuasAllowListException('An excerpt joiner is neither null nor a string.');
            }

            return new self($segments, $joiner, $sha256, $edgeTrim);
        }

        throw new DuasAllowListException('An excerpt has an unknown shape.');
    }
}
