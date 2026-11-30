<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

it('creates an admin with the given password', function (): void {
    $this->artisan('taybah:admin', ['email' => 'admin@example.com'])
        ->expectsQuestion('Password', 'secret-pass-123')
        ->assertSuccessful();

    $admin = User::query()->where('email', 'admin@example.com')->firstOrFail();

    expect(Hash::check('secret-pass-123', $admin->password))->toBeTrue();
});

it('resets password and clears two-step login for an existing admin', function (): void {
    $admin = User::factory()->create([
        'email' => 'admin@example.com',
        'app_authentication_secret' => 'JBSWY3DPEHPK3PXP',
        'app_authentication_recovery_codes' => ['code-1', 'code-2'],
    ]);

    $this->artisan('taybah:admin', ['email' => 'admin@example.com'])
        ->expectsQuestion('Password', 'new-secret-pass-456')
        ->assertSuccessful();

    $admin->refresh();

    expect(Hash::check('new-secret-pass-456', $admin->password))->toBeTrue()
        ->and($admin->app_authentication_secret)->toBeNull()
        ->and($admin->app_authentication_recovery_codes)->toBeNull()
        ->and(User::query()->count())->toBe(1);
});

it('refuses a password shorter than 12 characters', function (): void {
    $this->artisan('taybah:admin', ['email' => 'admin@example.com'])
        ->expectsQuestion('Password', 'short')
        ->assertFailed();

    expect(User::query()->count())->toBe(0);
});
