<?php

declare(strict_types=1);

namespace App\Domains\WordMeanings\Services;

/**
 * Import fingerprint for word meanings (ADR 0123): the CSV bytes and the parser version. Identical input must not
 * bump the resource version.
 */
final class WordMeaningsImportFingerprint
{
    public function of(string $sourceSha256, int $parserVersion, string $sourceKey): string
    {
        $payload = [
            'source_sha256' => $sourceSha256,
            'parser_version' => $parserVersion,
            'source_key' => $sourceKey,
        ];

        return hash('sha256', json_encode($payload, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
}
