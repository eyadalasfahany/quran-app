<?php

declare(strict_types=1);

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Packs\PackSchema;
use App\Domains\Content\Packs\PackTable;

it('declares the word meanings table with its columns in contract order', function (): void {
    $tables = PackSchema::tablesFor(ResourceGroup::WordMeanings);

    expect(array_map(fn (PackTable $table): string => $table->name, $tables))->toBe(['word_meanings'])
        ->and(array_map(fn ($column): string => $column->name, $tables[0]->columns))->toBe([
            'resource_id',
            'id',
            'verse_id',
            'ordinal',
            'first_verse_id',
            'first_position',
            'last_verse_id',
            'last_position',
            'word',
            'meaning',
        ])
        ->and($tables[0]->primaryKey)->toBe(['resource_id', 'id'])
        ->and($tables[0]->orderBy)->toBe(['id']);
});
