<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Records;

use App\Domains\Content\Packs\PackBuildException;

/**
 * The committed tajweed piece map of one riwayah (ADR 0121 Part B): which letter pieces of each page are drawn in which colour.
 * Numbers and digests only, never Quran text. The file is written by apps/mobile/scripts/build-tajweed-mushaf-map.py.
 *
 * @phpstan-type PieceRow array{0: int, 1: int}
 * @phpstan-type PageEntry array{sha256: string, pieces: list<PieceRow>}
 */
final readonly class TajweedOverlayMap
{
    public const string STATUS_PENDING = 'pending_review';

    public const string STATUS_APPROVED = 'approved';

    /**
     * @param  list<string>  $colours
     * @param  array<int, PageEntry>  $pages  keyed by page number, 1 to the page count
     */
    public function __construct(
        public string $status,
        public string $lettersVersion,
        public string $lettersUrl,
        public array $colours,
        public array $pages,
        public string $digest,
    ) {}

    /**
     * @throws PackBuildException when the map is missing, not valid JSON, or does not have the committed shape
     */
    public static function fromFile(string $path): self
    {
        if (! is_file($path)) {
            throw new PackBuildException('The tajweed map is missing: '.basename($path).'.');
        }

        $bytes = (string) file_get_contents($path);

        try {
            $decoded = json_decode($bytes, true, 512, JSON_THROW_ON_ERROR);
        } catch (\JsonException $exception) {
            throw new PackBuildException('The tajweed map is not valid JSON.', previous: $exception);
        }

        if (! is_array($decoded)) {
            throw new PackBuildException('The tajweed map has no object at its top level.');
        }

        $status = $decoded['status'] ?? null;
        $letters = $decoded['letters'] ?? null;
        $colours = $decoded['colours'] ?? null;
        $pages = $decoded['pages'] ?? null;

        if (! in_array($status, [self::STATUS_PENDING, self::STATUS_APPROVED], true)) {
            throw new PackBuildException('The tajweed map has an unknown status.');
        }

        if (! is_array($letters) || ! is_string($letters['version'] ?? null) || ! is_string($letters['url'] ?? null)
            || preg_match('/^[A-Za-z0-9._-]+$/', $letters['version']) !== 1 || ! str_contains($letters['url'], '{page:03d}')) {
            throw new PackBuildException('The tajweed map has no usable letter page source.');
        }

        if (! is_array($colours) || $colours === [] || ! array_is_list($colours)) {
            throw new PackBuildException('The tajweed map has no colour list.');
        }

        foreach ($colours as $colour) {
            if (! is_string($colour)) {
                throw new PackBuildException('The tajweed map has a colour that is not a name.');
            }
        }

        if (! is_array($pages) || $pages === []) {
            throw new PackBuildException('The tajweed map has no pages.');
        }

        $entries = [];

        foreach ($pages as $page => $entry) {
            if (! is_int($page) || ! is_array($entry) || ! is_string($entry['sha256'] ?? null) || ! is_array($entry['pieces'] ?? null)) {
                throw new PackBuildException('The tajweed map has a page without its digest or pieces.');
            }

            $pieces = [];

            foreach ($entry['pieces'] as $piece) {
                if (! is_array($piece) || count($piece) !== 2 || ! is_int($piece[0]) || ! is_int($piece[1])
                    || $piece[0] < 0 || $piece[1] < 0 || $piece[1] >= count($colours)) {
                    throw new PackBuildException(sprintf('The tajweed map page %d has a piece that is not [index, colour].', $page));
                }

                $pieces[] = [$piece[0], $piece[1]];
            }

            $entries[$page] = ['sha256' => $entry['sha256'], 'pieces' => $pieces];
        }

        return new self(
            status: $status,
            lettersVersion: $letters['version'],
            lettersUrl: $letters['url'],
            colours: $colours,
            pages: $entries,
            digest: hash('sha256', $bytes),
        );
    }

    /**
     * @return list<PieceRow>
     *
     * @throws PackBuildException
     */
    public function pieces(int $page): array
    {
        return $this->entry($page)['pieces'];
    }

    /**
     * @throws PackBuildException
     */
    public function sha256(int $page): string
    {
        return $this->entry($page)['sha256'];
    }

    /**
     * The letter page's URL for one page number.
     */
    public function url(int $page): string
    {
        return str_replace('{page:03d}', sprintf('%03d', $page), $this->lettersUrl);
    }

    /**
     * @return PageEntry
     *
     * @throws PackBuildException
     */
    private function entry(int $page): array
    {
        if (! array_key_exists($page, $this->pages)) {
            throw new PackBuildException(sprintf('The tajweed map has no page %d.', $page));
        }

        return $this->pages[$page];
    }
}
