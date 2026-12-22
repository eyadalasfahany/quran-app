<?php

declare(strict_types=1);

use App\Domains\Notifications\Models\PushSubscription;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('prunes phones unseen for more than 180 days and keeps those seen within it', function (): void {
    $kept = PushSubscription::factory()->create(['last_seen_at' => now()->subDays(179)]);
    $pruned = PushSubscription::factory()->create(['last_seen_at' => now()->subDays(181)]);

    $this->artisan('model:prune', ['--model' => [PushSubscription::class]])->assertSuccessful();

    expect(PushSubscription::query()->whereKey($kept->id)->exists())->toBeTrue()
        ->and(PushSubscription::query()->whereKey($pruned->id)->exists())->toBeFalse();
});
