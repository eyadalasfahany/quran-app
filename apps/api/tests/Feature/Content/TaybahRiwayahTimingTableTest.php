<?php

declare(strict_types=1);

use App\Domains\Content\Models\Recitation;
use App\Domains\Content\Models\TaybahRiwayahTiming;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

it('has the riwayah timing columns in order with their types (ADR 0124 decision 12)', function (): void {
    $columns = DB::select('SHOW COLUMNS FROM taybah_riwayah_timings');

    expect(array_column($columns, 'Field'))->toBe(['recitation_id', 'chapter_id', 'ayah', 'start_ms', 'end_ms', 'segments'])
        ->and(array_column($columns, 'Type'))->toBe(['bigint unsigned', 'tinyint unsigned', 'smallint unsigned', 'int unsigned', 'int unsigned', 'json'])
        ->and(array_column($columns, 'Null'))->toBe(['NO', 'NO', 'NO', 'NO', 'NO', 'YES']);
});

it('keys the table by recitation, chapter and ayah', function (): void {
    $primary = array_values(array_map(
        static fn (object $column): string => (string) $column->Column_name,
        array_filter(DB::select('SHOW INDEX FROM taybah_riwayah_timings'), static fn (object $index): bool => $index->Key_name === 'PRIMARY'),
    ));

    expect($primary)->toBe(['recitation_id', 'chapter_id', 'ayah']);
});

it('refuses a row whose start is not before its end', function (): void {
    $recitation = Recitation::factory()->create();

    expect(fn () => TaybahRiwayahTiming::factory()->create([
        'recitation_id' => $recitation->id,
        'start_ms' => 1000,
        'end_ms' => 1000,
    ]))->toThrow(QueryException::class);
});

it('stores ayah 0 and casts segments to an array', function (): void {
    $timing = TaybahRiwayahTiming::factory()->create([
        'ayah' => 0,
        'start_ms' => 0,
        'end_ms' => 800,
        'segments' => [[1, 0, 400], [2, 400, 800]],
    ]);

    $stored = TaybahRiwayahTiming::query()
        ->where('recitation_id', $timing->recitation_id)
        ->where('chapter_id', 1)
        ->where('ayah', 0)
        ->first();

    expect($stored)->not->toBeNull()
        ->and($stored->segments)->toBe([[1, 0, 400], [2, 400, 800]]);
});

it('deletes the riwayah rows with their recitation', function (): void {
    $timing = TaybahRiwayahTiming::factory()->create();

    Recitation::query()->whereKey($timing->recitation_id)->delete();

    expect(TaybahRiwayahTiming::query()->count())->toBe(0);
});
