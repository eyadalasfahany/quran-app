<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Import\Records;

/**
 * What one collection's write did: the resource and its version, and the integrity check, or the failure (a domain
 * message or a class name, never hadith text). A failed write leaves no rows behind (one transaction).
 */
final readonly class CollectionWriteResult
{
    public function __construct(
        public ?string $failure,
        public ?int $resourceId,
        public ?int $versionBefore,
        public ?int $versionAfter,
        public ?IntegrityResult $integrity,
    ) {}

    public static function failed(string $failure): self
    {
        return new self($failure, null, null, null, null);
    }
}
