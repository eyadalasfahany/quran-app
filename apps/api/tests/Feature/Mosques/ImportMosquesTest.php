<?php

declare(strict_types=1);

use App\Domains\Mosques\Models\Mosque;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    Cache::flush();
});

it('replaces the table from the extract and leaves it when the file is missing', function (): void {
    $this->artisan('mosques:import', ['path' => base_path('tests/Fixtures/mosques/nearby.json')])
        ->assertSuccessful();

    expect(Mosque::query()->count())->toBe(4)
        ->and(Mosque::query()->find('1')?->name_ar)->toBe('مسجد بلال بن رباح');

    $this->artisan('mosques:import', ['path' => base_path('tests/Fixtures/mosques/missing.json')])
        ->assertFailed();

    expect(Mosque::query()->count())->toBe(4);
});

it('runs on the first of the month on one server', function (): void {
    $event = collect(app(Schedule::class)->events())
        ->first(fn (object $event): bool => str_contains((string) $event->command, 'mosques:import'));

    expect($event)->not->toBeNull()
        ->and($event->expression)->toBe('0 3 1 * *')
        ->and($event->onOneServer)->toBeTrue();
});
