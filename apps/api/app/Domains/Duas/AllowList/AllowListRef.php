<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

final readonly class AllowListRef
{
    public function __construct(
        public string $collection,
        public string $number,
        public string $status,
    ) {}
}
