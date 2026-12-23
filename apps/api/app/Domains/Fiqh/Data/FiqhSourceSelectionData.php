<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Data;

use App\Domains\Fiqh\Enums\FiqhBranch;
use Spatie\LaravelData\Data;

/**
 * What the asker unticked in the source sheet (ADR 0114, decision 3). Everything is selected by default, so the sheet
 * sends what is left out: a book or mufti added to the library later is then searched without the app knowing of it.
 */
final class FiqhSourceSelectionData extends Data
{
    /**
     * @param  list<FiqhBranch>|null  $branches  the branches still searched; null for every branch
     * @param  list<string>  $excludedBooks  book titles left out, exactly as GET /fiqh/sources lists them
     * @param  list<string>  $excludedAuthors  fatwa muftis left out, exactly as GET /fiqh/sources lists them
     */
    public function __construct(
        public readonly ?array $branches = null,
        public readonly array $excludedBooks = [],
        public readonly array $excludedAuthors = [],
    ) {}

    public function isEverything(): bool
    {
        return ($this->branches === null || count($this->branches) === count(FiqhBranch::cases()))
            && $this->excludedBooks === []
            && $this->excludedAuthors === [];
    }

    /**
     * The body the fiqh service reads (`sources` on POST /ask).
     *
     * @return array{branches?: list<string>, excluded_books: list<string>, excluded_authors: list<string>}
     */
    public function toServiceBody(): array
    {
        $body = ['excluded_books' => $this->excludedBooks, 'excluded_authors' => $this->excludedAuthors];

        if ($this->branches !== null) {
            $body['branches'] = array_map(static fn (FiqhBranch $branch): string => $branch->value, $this->branches);
        }

        return $body;
    }
}
