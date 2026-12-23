<?php

declare(strict_types=1);

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Jobs\PruneContentChangesJob;
use App\Domains\Content\Jobs\SyncQuranFoundationJob;
use App\Domains\Notifications\Models\PushSubscription;
use App\Domains\Sync\Console\RefreshStoreVersionsCommand;
use App\Domains\Usage\Models\UsageReportReceipt;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

$groups = config('quran.sync.groups');

if (is_array($groups)) {
    foreach ($groups as $group => $filter) {
        if (! is_string($group) || ! is_string($filter)) {
            continue;
        }

        $resourceGroup = ResourceGroup::tryFrom($group);

        if ($resourceGroup === null) {
            continue;
        }

        Schedule::job(new SyncQuranFoundationJob($resourceGroup, $filter))
            ->dailyAt('02:00')
            ->timezone('UTC')
            ->onOneServer();
    }
}

Schedule::job(new PruneContentChangesJob)
    ->daily()
    ->timezone('UTC')
    ->onOneServer();

Schedule::command(RefreshStoreVersionsCommand::class)
    ->everyFifteenMinutes()
    ->withoutOverlapping()
    ->onOneServer();

Schedule::command('model:prune', ['--model' => [PushSubscription::class]])
    ->daily()
    ->timezone('UTC')
    ->onOneServer();

Schedule::command('model:prune', ['--model' => [UsageReportReceipt::class]])
    ->daily()
    ->timezone('UTC')
    ->onOneServer();
