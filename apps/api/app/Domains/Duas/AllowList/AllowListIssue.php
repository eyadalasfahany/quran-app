<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

final readonly class AllowListIssue
{
    public const string ERROR = 'error';

    public const string WARNING = 'warning';

    public function __construct(
        public string $severity,
        public string $code,
        public ?string $id,
    ) {}
}
