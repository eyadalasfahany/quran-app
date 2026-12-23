<?php

declare(strict_types=1);

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Packs\PackSchema;
use App\Domains\Content\Packs\PackTable;

it('declares the three prayer fiqh tables in contract order', function (): void {
    $tables = PackSchema::tablesFor(ResourceGroup::PrayerFiqh);

    expect(array_map(fn (PackTable $table): string => $table->name, $tables))->toBe([
        'prayer_fiqh_topics',
        'prayer_fiqh_items',
        'prayer_fiqh_references',
    ]);
});

it('keys every prayer fiqh table by resource_id first and orders it by primary key', function (PackTable $table): void {
    expect($table->columns[0]->name)->toBe('resource_id')
        ->and($table->primaryKey[0])->toBe('resource_id')
        ->and($table->orderBy)->toBe($table->primaryKey);
})->with(fn (): array => array_map(
    fn (PackTable $table): array => [$table],
    PackSchema::tablesFor(ResourceGroup::PrayerFiqh),
));
