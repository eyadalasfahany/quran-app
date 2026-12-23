<?php

declare(strict_types=1);

namespace App\Domains\Usage\Services;

use App\Domains\Usage\Data\UsageBadgeDefinitionData;
use App\Domains\Usage\Enums\UsageBadgeTier;

/**
 * The badge ids the server counts (ADR 0137). Read once from resources/usage/badges.json, which the app generates. An id
 * that is not in the list is ignored, never refused, so an older server and a newer app still work together. A broken
 * entry is skipped; a duplicate id keeps its first entry.
 */
final class UsageBadgeCatalog
{
    private const int MAX_ID_LENGTH = 64;

    /** @var array<string, UsageBadgeDefinitionData>|null */
    private ?array $badges = null;

    public function find(string $id): ?UsageBadgeDefinitionData
    {
        return $this->loaded()[$id] ?? null;
    }

    /**
     * @return list<UsageBadgeDefinitionData>
     */
    public function all(): array
    {
        return array_values($this->loaded());
    }

    /**
     * @return array<string, UsageBadgeDefinitionData>
     */
    private function loaded(): array
    {
        if ($this->badges !== null) {
            return $this->badges;
        }

        $path = resource_path('usage/badges.json');
        $decoded = is_readable($path) ? json_decode((string) file_get_contents($path), true) : null;
        $badges = [];

        foreach (is_array($decoded) ? $decoded : [] as $entry) {
            if (! is_array($entry)) {
                continue;
            }

            $id = $entry['id'] ?? null;
            $tierName = $entry['tier'] ?? null;
            $tier = UsageBadgeTier::tryFrom(is_string($tierName) ? $tierName : '');
            $ar = $entry['ar'] ?? null;
            $en = $entry['en'] ?? null;

            if (! is_string($id) || $id === '' || strlen($id) > self::MAX_ID_LENGTH || $tier === null || ! is_string($ar) || ! is_string($en)) {
                continue;
            }

            if (isset($badges[$id])) {
                continue;
            }

            $badges[$id] = new UsageBadgeDefinitionData(id: $id, tier: $tier, ar: $ar, en: $en);
        }

        return $this->badges = $badges;
    }
}
