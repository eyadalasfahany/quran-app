<?php

declare(strict_types=1);

namespace App\Domains\WordMeanings\Repositories\Contracts;

use App\Domains\WordMeanings\Data\WordMeaningsImportPlan;

interface WordMeaningsImportRepository
{
    public function replaceForResource(int $resourceId, WordMeaningsImportPlan $plan): void;
}
