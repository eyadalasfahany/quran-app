<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Import\Records;

/**
 * The hadiths after the displaced-opening move, with the counts of the move. `applied` is false when no phrase reached the
 * share threshold, and then `hadiths` is the input unchanged.
 */
final readonly class DisplacedOpeningResult
{
    /**
     * @param  list<OpenItiParsedHadith>  $hadiths
     */
    public function __construct(
        public array $hadiths,
        public int $moved,
        public int $emptied,
        public bool $applied,
    ) {}
}
