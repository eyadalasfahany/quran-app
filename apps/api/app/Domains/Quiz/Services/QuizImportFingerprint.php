<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Services;

/**
 * Import fingerprint (ADR 0140): the bank's bytes, the parser version, the picked keys and whether verses were available with
 * how many were linked. Identical input must not bump the resource version; a later run with verses re-imports.
 */
final class QuizImportFingerprint
{
    public function of(
        string $sourceSha256,
        int $parserVersion,
        string $sourceKey,
        string $selectionSha256,
        bool $versesAvailable,
        int $linkedVerses,
    ): string {
        $payload = [
            'source_sha256' => $sourceSha256,
            'parser_version' => $parserVersion,
            'source_key' => $sourceKey,
            'selection_sha256' => $selectionSha256,
            'verses_available' => $versesAvailable,
            'linked_verses' => $linkedVerses,
        ];

        return hash('sha256', json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
}
