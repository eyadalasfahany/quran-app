<?php

declare(strict_types=1);

use App\Domains\Content\Enums\PermissionStatus;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Packs\DuasPackReadiness;
use Database\Factories\DuaSourcedTextFactory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

function duasV2SourcesMigration(): object
{
    return require glob(database_path('migrations/*_insert_masnun_dua_and_grant_sunnahcom_content_sources.php'))[0];
}

it('grants the masnun-dua and sunnahcom rows after migrate', function (): void {
    $masnun = ContentSource::query()->where('code', 'masnun-dua')->sole();
    $sunnah = ContentSource::query()->where('code', 'sunnahcom')->sole();

    expect($masnun->permission_status)->toBe(PermissionStatus::Granted)
        ->and($masnun->licence_url)->toBe('https://github.com/islamicapi/masnun-dua')
        ->and($masnun->notes)->toContain('1 Dec 2026')
        ->and($masnun->notes)->toContain('README')
        ->and($sunnah->permission_status)->toBe(PermissionStatus::Granted)
        ->and($sunnah->notes)->toContain('Sunnah.com terms')
        ->and($sunnah->notes)->toContain('1 Dec 2026');
});

it('stores no key or secret in either row', function (): void {
    $rows = ContentSource::query()->whereIn('code', ['masnun-dua', 'sunnahcom'])->get();

    foreach ($rows as $row) {
        // A token-like run (key, hash or secret) is never written into the provenance text.
        expect(preg_match('/[A-Za-z0-9_\-]{24,}/', (string) $row->notes))->toBe(0)
            ->and(preg_match('/[A-Za-z0-9_\-]{24,}/', (string) $row->licence_url))->toBe(0);
    }
});

it('leaves one row per code when up() runs twice', function (): void {
    duasV2SourcesMigration()->up();
    duasV2SourcesMigration()->up();

    expect(DB::table('content_sources')->where('code', 'masnun-dua')->count())->toBe(1)
        ->and(DB::table('content_sources')->where('code', 'sunnahcom')->count())->toBe(1);
});

it('inserts the sunnahcom row when it is missing, then grants it', function (): void {
    DB::table('content_sources')->where('code', 'sunnahcom')->delete();

    duasV2SourcesMigration()->up();

    $sunnah = ContentSource::query()->where('code', 'sunnahcom')->sole();
    expect($sunnah->permission_status)->toBe(PermissionStatus::Granted)
        ->and($sunnah->name)->toBe('Sunnah.com');
});

it('sets both rows back to pending on down() and keeps them', function (): void {
    duasV2SourcesMigration()->down();

    expect(ContentSource::query()->where('code', 'masnun-dua')->sole()->permission_status)->toBe(PermissionStatus::Pending)
        ->and(ContentSource::query()->where('code', 'sunnahcom')->sole()->permission_status)->toBe(PermissionStatus::Pending);

    duasV2SourcesMigration()->up();

    expect(ContentSource::query()->where('code', 'sunnahcom')->sole()->permission_status)->toBe(PermissionStatus::Granted);
});

it('passes the Duas readiness check for both sourced origins with the migrated rows', function (): void {
    $masnun = DuaSourcedTextFactory::new()->create();
    $hisn = DuaSourcedTextFactory::new()->hisn()->create();

    $readiness = app(DuasPackReadiness::class);

    expect(fn () => $readiness->assertReady($masnun->resource_id))->not->toThrow(Throwable::class)
        ->and(fn () => $readiness->assertReady($hisn->resource_id))->not->toThrow(Throwable::class);
});
