<?php

declare(strict_types=1);

namespace App\Domains\Mushaf\Services;

use App\Domains\Mushaf\Enums\WordBoxesStatus;
use App\Domains\Mushaf\Models\SvgMushaf;

/**
 * Whether an edition's word boxes may reach a pack (ADR 0090 decisions 4 and 6, items 16 and 17). An edition listed in
 * `mushaf.word_box_riwayat` is approved only when the build's status, its config pin and its committed file all carry the same
 * digest. Never throws: anything unexpected is false.
 */
final class WordBoxApproval
{
    public static function isApproved(SvgMushaf $mushaf): bool
    {
        $key = (string) $mushaf->key;

        if (! self::isBuildable($key) || $mushaf->word_boxes_status !== WordBoxesStatus::Approved) {
            return false;
        }

        $pinned = self::pin('approved_word_boxes', $key);
        $digest = $mushaf->word_boxes_digest;

        if (! is_string($pinned) || $pinned === '' || ! is_string($digest) || ! hash_equals($pinned, $digest)) {
            return false;
        }

        $path = resource_path(sprintf((string) config('mushaf.word_box_files.output'), $key));

        if (! is_file($path)) {
            return false;
        }

        $contents = file_get_contents($path);
        $decoded = is_string($contents) ? json_decode($contents, true) : null;

        return is_array($decoded) && is_string($decoded['digest'] ?? null) && hash_equals($pinned, $decoded['digest']);
    }

    /** The edition has a word-box build (`mushaf.word_box_riwayat`). */
    public static function isBuildable(string $key): bool
    {
        $riwayat = config('mushaf.word_box_riwayat');

        return is_array($riwayat) && array_key_exists($key, $riwayat);
    }

    /** The developer's pinned digest for the edition under `mushaf.{$setting}`, or null. */
    public static function pin(string $setting, string $key): ?string
    {
        $pinned = config('mushaf.'.$setting.'.'.$key);

        return is_string($pinned) && $pinned !== '' ? $pinned : null;
    }
}
