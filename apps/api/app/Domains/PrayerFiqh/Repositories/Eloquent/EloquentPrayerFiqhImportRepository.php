<?php

declare(strict_types=1);

namespace App\Domains\PrayerFiqh\Repositories\Eloquent;

use App\Domains\Content\Models\PrayerFiqhItem;
use App\Domains\Content\Models\PrayerFiqhReference;
use App\Domains\Content\Models\PrayerFiqhTopic;
use App\Domains\PrayerFiqh\Data\PrayerFiqhImportPlan;
use App\Domains\PrayerFiqh\Repositories\Contracts\PrayerFiqhImportRepository;
use Illuminate\Database\Eloquent\Model;

final class EloquentPrayerFiqhImportRepository implements PrayerFiqhImportRepository
{
    public function replaceForResource(int $resourceId, PrayerFiqhImportPlan $plan): void
    {
        $this->delete(PrayerFiqhReference::class, $resourceId);
        $this->delete(PrayerFiqhItem::class, $resourceId);
        $this->delete(PrayerFiqhTopic::class, $resourceId);

        $topicIdBySlug = [];
        $topicRows = [];

        foreach ($plan->topics as $topic) {
            $topicId = $topic['position'];
            $topicIdBySlug[$topic['slug']] = $topicId;
            $topicRows[] = [
                'resource_id' => $resourceId,
                'id' => $topicId,
                'slug' => $topic['slug'],
                'position' => $topic['position'],
                'title_ar' => $topic['title_ar'],
                'title_en' => $topic['title_en'],
                'summary_ar' => $topic['summary_ar'],
                'summary_en' => $topic['summary_en'],
            ];
        }

        foreach (array_chunk($topicRows, 100) as $chunk) {
            PrayerFiqhTopic::query()->insert($chunk);
        }

        $itemsByTopic = [];

        foreach ($plan->items as $item) {
            $itemsByTopic[$item['topic_slug']][] = $item;
        }

        $itemIdBySlug = [];
        $nextItemId = 1;
        $itemRows = [];

        foreach ($plan->topics as $topic) {
            $topicItems = $itemsByTopic[$topic['slug']] ?? [];
            $pending = $topicItems;

            while ($pending !== []) {
                $progress = false;

                foreach ($pending as $index => $item) {
                    $parentSlug = $item['parent_slug'];

                    if ($parentSlug !== null && ! isset($itemIdBySlug[$parentSlug])) {
                        continue;
                    }

                    $itemId = $nextItemId;
                    $nextItemId++;
                    $itemIdBySlug[$item['slug']] = $itemId;

                    $itemRows[] = [
                        'resource_id' => $resourceId,
                        'id' => $itemId,
                        'topic_id' => $topicIdBySlug[$item['topic_slug']],
                        'slug' => $item['slug'],
                        'position' => $item['position'],
                        'kind' => $item['kind'],
                        'parent_item_id' => $parentSlug !== null ? $itemIdBySlug[$parentSlug] : null,
                        'title_ar' => $item['title_ar'],
                        'title_en' => $item['title_en'],
                        'body_ar' => $item['body_ar'],
                        'body_en' => $item['body_en'],
                    ];

                    unset($pending[$index]);
                    $progress = true;
                }

                if (! $progress) {
                    break;
                }

                $pending = array_values($pending);
            }
        }

        foreach (array_chunk($itemRows, 100) as $chunk) {
            PrayerFiqhItem::query()->insert($chunk);
        }

        $referenceRows = [];
        $nextReferenceId = 1;

        foreach ($plan->references as $reference) {
            $itemId = $itemIdBySlug[$reference['item_slug']] ?? null;

            if ($itemId === null) {
                continue;
            }

            $referenceRows[] = [
                'resource_id' => $resourceId,
                'id' => $nextReferenceId,
                'item_id' => $itemId,
                'position' => $reference['position'],
                'label_ar' => $reference['label_ar'],
                'label_en' => $reference['label_en'],
                'quote_ar' => $reference['quote_ar'],
                'quote_en' => $reference['quote_en'],
            ];
            $nextReferenceId++;
        }

        foreach (array_chunk($referenceRows, 100) as $chunk) {
            PrayerFiqhReference::query()->insert($chunk);
        }
    }

    /**
     * @param  class-string<Model>  $model
     */
    private function delete(string $model, int $resourceId): void
    {
        $model::query()->where('resource_id', $resourceId)->delete();
    }
}
