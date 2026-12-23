<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Services;

/**
 * The «unchanged» fingerprint of one OpenITI collection (plan hadith-musnad-ahmad §4): the mapping version, the release, the
 * pinned data file, the position, the attribution and the titles. Any of them changing bumps the version, so an unchanged
 * rerun writes nothing. It reads no file.
 */
final readonly class OpenItiImportFingerprint
{
    public function __construct(
        private OpenItiCollectionPlanner $planner,
        private OpenItiCollectionDataFile $dataFile,
    ) {}

    public function of(string $slug): string
    {
        $settings = $this->planner->settings($slug);
        $position = array_search($slug, HadithCollectionSlugs::all(), true);

        $inputs = [
            'mapper' => OpenItiCollectionPlanner::VERSION,
            'release' => (string) config('hadith.openiti.release'),
            'data_file_sha256' => $this->dataFile->pin($slug),
            'position' => is_int($position) ? $position + 1 : null,
            'attribution_ar' => $this->planner->attributionAr($slug),
            'attribution_en' => $this->planner->attributionEn($slug),
            'settings' => $settings,
        ];

        return hash('sha256', json_encode($inputs, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    }
}
