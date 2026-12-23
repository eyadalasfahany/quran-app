<?php

declare(strict_types=1);

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Enums\ServedResourceGroup;
use App\Domains\Content\Packs\PackSchema;
use App\Domains\Content\Packs\PackTable;

it('declares the three quiz tables with their columns in contract order', function (): void {
    $tables = PackSchema::tablesFor(ResourceGroup::Quiz);

    expect(array_map(fn (PackTable $table): string => $table->name, $tables))->toBe([
        'quiz_categories',
        'quiz_questions',
        'quiz_options',
    ])
        ->and(array_map(fn ($column): string => $column->name, $tables[0]->columns))->toBe(['resource_id', 'id', 'slug', 'name_ar', 'sort_order'])
        ->and(array_map(fn ($column): string => $column->name, $tables[1]->columns))->toBe([
            'resource_id',
            'id',
            'question_key',
            'category_id',
            'difficulty',
            'text',
            'text_search',
            'verse_key',
            'explanation',
            'explanation_source',
        ])
        ->and(array_map(fn ($column): string => $column->name, $tables[2]->columns))->toBe([
            'resource_id',
            'id',
            'question_id',
            'position',
            'text',
            'is_right',
        ]);
});

it('keys every quiz table by resource and id', function (): void {
    $tables = PackSchema::tablesFor(ResourceGroup::Quiz);

    foreach ($tables as $table) {
        expect($table->primaryKey)->toBe(['resource_id', 'id'])
            ->and($table->orderBy)->toBe(['id']);
    }
});

it('serves the quiz group under its own value (ADR 0140)', function (): void {
    expect(ServedResourceGroup::fromResourceGroup(ResourceGroup::Quiz))->toBe(ServedResourceGroup::Quiz)
        ->and(ServedResourceGroup::Quiz->value)->toBe('quiz');
});
