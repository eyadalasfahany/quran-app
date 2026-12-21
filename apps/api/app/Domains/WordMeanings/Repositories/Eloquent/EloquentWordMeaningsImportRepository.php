<?php

declare(strict_types=1);

namespace App\Domains\WordMeanings\Repositories\Eloquent;

use App\Domains\Content\Models\WordMeaning;
use App\Domains\WordMeanings\Data\WordMeaningsImportPlan;
use App\Domains\WordMeanings\Repositories\Contracts\WordMeaningsImportRepository;

final class EloquentWordMeaningsImportRepository implements WordMeaningsImportRepository
{
    private const int CHUNK = 500;

    public function replaceForResource(int $resourceId, WordMeaningsImportPlan $plan): void
    {
        WordMeaning::query()->where('resource_id', $resourceId)->delete();

        $rows = [];

        foreach ($plan->entries as $entry) {
            $rows[] = [
                'resource_id' => $resourceId,
                'id' => $entry->id,
                'verse_id' => $entry->verseId,
                'ordinal' => $entry->ordinal,
                'first_verse_id' => $entry->firstVerseId,
                'first_position' => $entry->firstPosition,
                'last_verse_id' => $entry->lastVerseId,
                'last_position' => $entry->lastPosition,
                'word' => $entry->word,
                'meaning' => $entry->meaning,
            ];
        }

        foreach (array_chunk($rows, self::CHUNK) as $chunk) {
            WordMeaning::query()->insert($chunk);
        }
    }
}
