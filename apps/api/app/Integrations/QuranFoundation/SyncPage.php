<?php

declare(strict_types=1);

namespace App\Integrations\QuranFoundation;

final readonly class SyncPage
{
    /**
     * @param  string|null  $nextSyncToken  Null on every page but the last.
     * @param  list<Mutation>  $mutations
     */
    public function __construct(
        public int $syncUntilSequence,
        public bool $hasMore,
        public ?string $nextPageUrl,
        public ?string $nextSyncToken,
        public array $mutations,
    ) {}
}
