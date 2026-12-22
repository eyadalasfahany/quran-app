<?php

declare(strict_types=1);

namespace App\Domains\Usage\Data;

use SensitiveParameter;
use Spatie\LaravelData\Data;

final class UsageReportAnswerData extends Data
{
    public function __construct(
        #[SensitiveParameter]
        public readonly ?string $pass,
    ) {}
}
