<?php

declare(strict_types=1);

namespace App\Domains\Content\Jobs;

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Services\ContentSyncService;
use App\Integrations\QuranFoundation\QuranFoundationException;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Throwable;

final class SyncQuranFoundationJob implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    /** A full QF sync can run for minutes; the worker's 60 s default would kill it (ADR 0065). */
    public int $timeout = 1800;

    /** Releases the unique lock if a run is killed (a deploy's SIGKILL), so the next day's run is not skipped. */
    public int $uniqueFor = 7200;

    public function __construct(
        public readonly ResourceGroup $group,
        public readonly string $filter,
    ) {
        $this->onQueue('sync');
    }

    public function uniqueId(): string
    {
        return $this->group->value;
    }

    public function handle(ContentSyncService $sync): void
    {
        $sync->run($this->group, $this->filter);
    }

    /**
     * Written to stderr as well as the default log, which is a file inside the container on Railway,
     * so a failed nightly run shows its reason in the deployment logs.
     */
    public function failed(?Throwable $exception): void
    {
        Log::channel('stderr')->error('Quran Foundation sync failed.', [
            'resource_group' => $this->group->value,
            'exception' => $exception === null ? null : $exception::class,
            'reason' => $exception === null ? null : Str::limit($exception->getMessage(), 500),
            'status' => $exception instanceof QuranFoundationException ? $exception->status : null,
            'type' => $exception instanceof QuranFoundationException ? $exception->type : null,
        ]);
    }
}
