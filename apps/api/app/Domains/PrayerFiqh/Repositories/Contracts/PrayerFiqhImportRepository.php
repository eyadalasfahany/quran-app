<?php

declare(strict_types=1);

namespace App\Domains\PrayerFiqh\Repositories\Contracts;

use App\Domains\PrayerFiqh\Data\PrayerFiqhImportPlan;

interface PrayerFiqhImportRepository
{
    public function replaceForResource(int $resourceId, PrayerFiqhImportPlan $plan): void;
}
