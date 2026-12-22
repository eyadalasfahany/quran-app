<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Repositories\Contracts;

use App\Domains\Notifications\Data\PushSubscriptionData;
use App\Domains\Notifications\Models\PushSubscription;
use Carbon\CarbonImmutable;

interface PushSubscriptionRepository
{
    public function upsertByToken(PushSubscriptionData $data, CarbonImmutable $seenAt): void;

    public function deleteByToken(string $token): void;

    /**
     * @return list<array{platform: string, locale: string, total: int}>
     */
    public function countsByPlatformAndLocale(): array;

    /**
     * @param  list<int>  $ids
     */
    public function deleteByIds(array $ids): int;

    public function maxId(): int;

    public function countUpTo(int $maxId): int;

    /**
     * @return list<int>
     */
    public function idsAfter(int $afterId, int $maxId, int $limit): array;

    /**
     * @param  list<int>  $ids
     * @return list<PushSubscription>
     */
    public function findByIds(array $ids): array;

    /**
     * Deletes the phone only if it has not been seen since the cutoff, so a phone that registered again is kept.
     */
    public function deleteIfSeenBefore(int $id, CarbonImmutable $cutoff): int;
}
