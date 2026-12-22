<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Repositories\Eloquent;

use App\Domains\Notifications\Data\PushSubscriptionData;
use App\Domains\Notifications\Models\PushSubscription;
use App\Domains\Notifications\Repositories\Contracts\PushSubscriptionRepository;
use App\Support\Repositories\EloquentRepository;
use Carbon\CarbonImmutable;

/**
 * @extends EloquentRepository<PushSubscription>
 */
final class EloquentPushSubscriptionRepository extends EloquentRepository implements PushSubscriptionRepository
{
    protected function model(): string
    {
        return PushSubscription::class;
    }

    public function upsertByToken(PushSubscriptionData $data, CarbonImmutable $seenAt): void
    {
        $this->query()->upsert(
            [[
                'token' => $data->token,
                'platform' => $data->platform->value,
                'locale' => $data->locale->value,
                'last_seen_at' => $seenAt,
            ]],
            ['token'],
            ['platform', 'locale', 'last_seen_at'],
        );
    }

    public function deleteByToken(string $token): void
    {
        $this->query()->where('token', $token)->delete();
    }

    /**
     * @return list<array{platform: string, locale: string, total: int}>
     */
    public function countsByPlatformAndLocale(): array
    {
        $rows = $this->query()
            ->toBase()
            ->selectRaw('platform, locale, COUNT(*) AS total')
            ->groupBy('platform', 'locale')
            ->get()
            ->map(static fn (object $row): array => [
                'platform' => (string) $row->platform,
                'locale' => (string) $row->locale,
                'total' => (int) $row->total,
            ])
            ->all();

        return array_values($rows);
    }

    /**
     * @param  list<int>  $ids
     */
    public function deleteByIds(array $ids): int
    {
        return $this->query()->whereIn('id', $ids)->delete();
    }

    public function maxId(): int
    {
        return (int) $this->query()->max('id');
    }

    public function countUpTo(int $maxId): int
    {
        return $this->query()->where('id', '<=', $maxId)->count();
    }

    public function idsAfter(int $afterId, int $maxId, int $limit): array
    {
        $ids = $this->query()
            ->where('id', '>', $afterId)
            ->where('id', '<=', $maxId)
            ->orderBy('id')
            ->limit($limit)
            ->pluck('id')
            ->all();

        return array_values(array_map(static fn (mixed $id): int => (int) $id, $ids));
    }

    public function findByIds(array $ids): array
    {
        return array_values($this->query()->whereIn('id', $ids)->orderBy('id')->get()->all());
    }

    public function deleteIfSeenBefore(int $id, CarbonImmutable $cutoff): int
    {
        return $this->query()->whereKey($id)->where('last_seen_at', '<=', $cutoff)->delete();
    }
}
