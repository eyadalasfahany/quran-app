<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Repositories\Contracts;

use App\Domains\Quiz\Data\QuizImportPlan;

interface QuizImportRepository
{
    public function replaceForResource(int $resourceId, QuizImportPlan $plan): void;
}
