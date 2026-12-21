<?php

declare(strict_types=1);

use App\Domains\Content\Enums\PermissionStatus;
use App\Domains\Content\Models\ContentSource;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

function itqanSourceMigration(): object
{
    return require glob(database_path('migrations/*_insert_itqan_content_source.php'))[0];
}

it('seeds the itqan content source row after migrate', function (): void {
    $source = ContentSource::query()->where('code', 'itqan')->sole();

    expect($source->name)->toBe('Itqan (Fanar) recitations')
        ->and($source->licence_url)->toBe('https://creativecommons.org/licenses/by-nc-nd/4.0/')
        ->and($source->permission_status)->toBe(PermissionStatus::Granted)
        ->and($source->attribution_ar)->not->toBe('')
        ->and($source->attribution_en)->not->toBe('')
        ->and($source->notes)->toContain('ADR 0124');
});

it('leaves one row when up() runs twice', function (): void {
    itqanSourceMigration()->up();
    itqanSourceMigration()->up();

    expect(DB::table('content_sources')->where('code', 'itqan')->count())->toBe(1);
});

it('converges a pre-existing local row to the migration values and keeps created_at', function (): void {
    $createdAt = '2026-01-01 00:00:00';
    DB::table('content_sources')->where('code', 'itqan')->update([
        'notes' => 'LOCAL PILOT',
        'attribution_en' => 'pilot wording',
        'permission_status' => 'pending',
        'created_at' => $createdAt,
    ]);

    itqanSourceMigration()->up();

    $row = DB::table('content_sources')->where('code', 'itqan')->first();

    expect($row->notes)->not->toBe('LOCAL PILOT')
        ->and($row->attribution_en)->toBe('Itqan (Fanar), cms.itqan.dev (CC BY-NC-ND 4.0)')
        ->and($row->permission_status)->toBe('granted')
        ->and(substr((string) $row->created_at, 0, 19))->toBe($createdAt);
});
