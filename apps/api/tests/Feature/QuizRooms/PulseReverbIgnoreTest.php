<?php

declare(strict_types=1);

use Illuminate\Cache\Events\CacheMissed;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Event;
use Laravel\Pulse\Contracts\Ingest;
use Laravel\Pulse\Contracts\Storage;
use Laravel\Pulse\Entry;
use Laravel\Pulse\Pulse;
use Laravel\Pulse\Recorders\CacheInteractions;

/*
| Quiz rooms socket (ADR 0150, review fix): Reverb's per-connection message limiter writes two cache keys for every
| socket (reverb:message:{socketId} and its :timer). Pulse must not record them. Pulse is switched off in phpunit.xml,
| so the recorder is registered here by hand, with the real ignore list from config/pulse.php, and the ingest driver is
| replaced by a recorder that keeps the entries. No database and no socket are used.
*/

/**
 * Registers the cache interactions recorder with the real config and returns the keys Pulse would store.
 *
 * @return ArrayObject<int, Entry>
 */
function pulseCacheInteractionsRecorder(): ArrayObject
{
    $ingested = new ArrayObject;

    app()->instance(Ingest::class, new class($ingested) implements Ingest
    {
        /** @param ArrayObject<int, Entry> $ingested */
        public function __construct(private ArrayObject $ingested) {}

        public function ingest(Collection $items): void
        {
            foreach ($items as $item) {
                $this->ingested->append($item);
            }
        }

        public function digest(Storage $storage): int
        {
            return 0;
        }

        public function trim(): void {}
    });

    $pulse = app(Pulse::class)->startRecording();
    $recorder = new CacheInteractions($pulse);

    Event::listen(CacheMissed::class, [$recorder, 'record']);

    return $ingested;
}

/** @return array<int, string> */
function pulseIgnoredCacheKeyPatterns(): array
{
    return config('pulse.recorders.'.CacheInteractions::class.'.ignore', []);
}

it('records nothing for the reverb message limiter keys on the array store, but still records an ordinary key', function (): void {
    $ingested = pulseCacheInteractionsRecorder();

    $store = Cache::store('array');
    $store->get('reverb:message:123.456');
    $store->get('reverb:message:123.456:timer');
    $store->get('orders:recent');

    app(Pulse::class)->ingest();

    expect(collect($ingested)->pluck('key')->all())->toBe(['orders:recent']);
});

it('ignores the reverb message limiter keys by pattern, and not other keys that only contain message', function (string $key, bool $ignored): void {
    $matches = collect(pulseIgnoredCacheKeyPatterns())
        ->contains(static fn (string $pattern): bool => preg_match($pattern, $key) === 1);

    expect($matches)->toBe($ignored);
})->with([
    'limiter key' => ['reverb:message:123.456', true],
    'limiter timer key' => ['reverb:message:123.456:timer', true],
    'unrelated message key' => ['message:1', false],
]);
