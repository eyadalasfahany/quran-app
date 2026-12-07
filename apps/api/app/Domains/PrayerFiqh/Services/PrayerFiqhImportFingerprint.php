<?php

declare(strict_types=1);

namespace App\Domains\PrayerFiqh\Services;

use App\Domains\PrayerFiqh\Data\PrayerFiqhImportPlan;

/**
 * Content fingerprint for a prayer fiqh import (ADR 0111). Identical catalogue bytes must not bump the resource version.
 */
final class PrayerFiqhImportFingerprint
{
    public function of(string $sourceSha256, PrayerFiqhImportPlan $plan): string
    {
        $payload = [
            'source_sha256' => $sourceSha256,
            'catalogue_slug' => $plan->catalogueSlug,
            'source_version' => $plan->sourceVersion,
            'topics' => $plan->topics,
            'items' => $plan->items,
            'references' => $plan->references,
        ];

        return hash('sha256', json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
}
