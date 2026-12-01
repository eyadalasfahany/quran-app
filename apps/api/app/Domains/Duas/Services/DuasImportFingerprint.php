<?php

declare(strict_types=1);

namespace App\Domains\Duas\Services;

use App\Domains\Duas\Data\DuasImportPlan;

final class DuasImportFingerprint
{
    /**
     * The allow-list keys are added only when an allow-list hash is given, so the old path keeps its fingerprints.
     */
    public function of(DuasImportPlan $plan, string $snapshotManifestSha = '', string $allowListSha = ''): string
    {
        $payload = [
            'snapshot_manifest_sha256' => $snapshotManifestSha,
            'items' => $plan->items,
            'quran_spans' => $plan->quranSpans,
            'groups' => $plan->groups,
            'hadith' => array_map(
                static fn (array $row): array => array_diff_key($row, ['imported_at' => true]),
                $plan->hadith,
            ),
            'links' => $plan->links,
            'collection_refs' => $plan->collectionRefs,
            'collection_books' => $plan->collectionBooks,
        ];

        $payload['topics'] = config('duas_topics', []);
        $payload['topic_links'] = $plan->topicLinks;

        if ($allowListSha !== '') {
            $payload['allow_list_sha256'] = $allowListSha;
            $payload['grade_pattern'] = config('duas.reference.grade_pattern');
            $payload['sourced_texts'] = array_map(
                static fn (array $row): array => array_diff_key($row, ['imported_at' => true]),
                $plan->sourcedTexts,
            );
            $payload['sourced_segments'] = $plan->sourcedSegments;
            $payload['key_aliases'] = $plan->keyAliases;
        }

        return hash('sha256', json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
}
