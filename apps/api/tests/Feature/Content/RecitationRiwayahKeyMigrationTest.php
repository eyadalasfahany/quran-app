<?php

declare(strict_types=1);

use App\Domains\Content\Models\ContentSource;
use App\Domains\Content\Models\Recitation;
use App\Domains\Content\Models\Resource;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/*
| ADR 0124 decision 11: recitations.riwayah_key is nullable with default hafs. No RefreshDatabase: DDL commits on MySQL, so
| the test drops the column and restores it through the migration's own up() (as AzkarWordRangeMigrationTest does). Rows
| the tests create are deleted afterwards, because the test database is not rebuilt between runs.
*/

beforeEach(function (): void {
    $this->artisan('migrate')->assertSuccessful();
});

function riwayahKeyMigration(): object
{
    return require glob(database_path('migrations/*_add_riwayah_key_to_recitations_table.php'))[0];
}

/**
 * @return object{Field: string, Type: string, Null: string, Default: string|null}|null
 */
function riwayahKeyColumn(): ?object
{
    return collect(DB::select('SHOW COLUMNS FROM `recitations` WHERE Field = ?', ['riwayah_key']))->first();
}

/**
 * Removes a fixture resource (its recitation cascades) and the factory's content source.
 */
function riwayahKeyCleanUp(Resource $resource): void
{
    $sourceId = $resource->source_id;
    $resource->delete();
    ContentSource::query()->whereKey($sourceId)->delete();
}

it('adds riwayah_key as a nullable varchar with default hafs', function (): void {
    $column = riwayahKeyColumn();

    expect(Schema::hasColumn('recitations', 'riwayah_key'))->toBeTrue()
        ->and($column->Null)->toBe('YES')
        ->and($column->Default)->toBe('hafs')
        ->and($column->Type)->toBe('varchar(16)');
});

it('reads hafs for a recitation created without the column in its attributes', function (): void {
    $recitation = Recitation::factory()->create();
    $resource = $recitation->resource;

    try {
        expect($recitation->fresh()->riwayah_key)->toBe('hafs');
    } finally {
        riwayahKeyCleanUp($resource);
    }
});

it('sets hafs on the recitations that existed before the column, when the migration adds it', function (): void {
    $resource = Resource::factory()->create();

    try {
        DB::table('recitations')->insert(['resource_id' => $resource->id, 'qirat' => 'Hafs', 'has_word_segments' => false]);

        Schema::table('recitations', function (Blueprint $table): void {
            $table->dropColumn('riwayah_key');
        });

        riwayahKeyMigration()->up();

        expect(DB::table('recitations')->where('resource_id', $resource->id)->value('riwayah_key'))->toBe('hafs');
    } finally {
        riwayahKeyCleanUp($resource);
    }
});
