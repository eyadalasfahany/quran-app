<?php

declare(strict_types=1);

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function (): void {
    config(['admin.emails' => ['a@example.com']]);
});

it('redirects a guest from /admin to the login page', function (): void {
    $this->get('/admin')->assertRedirect('/admin/login');
});

it('forbids a signed-in user whose email is not an admin', function (): void {
    $user = User::factory()->create(['email' => 'x@example.com']);

    $this->actingAs($user)->get('/admin')->assertForbidden();
});

it('sends an admin without two-step login to its setup', function (): void {
    $admin = User::factory()->create(['email' => 'a@example.com']);

    $this->actingAs($admin)->get('/admin')->assertRedirect('/admin/multi-factor-authentication/set-up');
});

it('opens the dashboard for an admin with two-step login', function (): void {
    $admin = User::factory()->create(['email' => 'A@Example.com', 'app_authentication_secret' => 'JBSWY3DPEHPK3PXP']);

    $this->actingAs($admin)->get('/admin')->assertOk();
});

it('sends noindex on the login page', function (): void {
    $this->get('/admin/login')->assertOk()->assertHeader('X-Robots-Tag', 'noindex');
});

it('builds the logo and font URLs from the forwarded scheme and host', function (): void {
    $html = $this->withHeaders([
        'X-Forwarded-Proto' => 'https',
        'X-Forwarded-Host' => 'app.taybah-app.com',
        'X-Forwarded-Port' => '443',
    ])->get('/admin/login')->assertOk()->getContent();

    expect($html)
        ->toContain('https://app.taybah-app.com/images/admin-logo.svg')
        ->toContain('https://app.taybah-app.com/images/admin-logo-dark.svg')
        ->toContain('https://app.taybah-app.com/fonts/IBMPlexSansArabic/font.css')
        ->not->toContain('http://app.taybah-app.com/');
});

it('stays English and left-to-right for an Arabic browser', function (): void {
    $this->withHeaders(['Accept-Language' => 'ar'])
        ->get('/admin/login')
        ->assertOk()
        ->assertSee('dir="ltr"', false)
        ->assertSee('lang="en"', false)
        ->assertSee('Sign in');
});
