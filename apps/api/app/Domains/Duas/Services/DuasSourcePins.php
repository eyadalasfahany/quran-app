<?php

declare(strict_types=1);

namespace App\Domains\Duas\Services;

use App\Domains\Azkar\Data\ImportIssue;
use App\Domains\Duas\Sources\MasnunSnapshotReader;

/**
 * The pins of the source files the allow-list refers to (ADR 0105). A missing pin is an error in production and a warning
 * elsewhere; a mismatch or a missing file is always an error. Issues name the config key only, never text.
 */
final class DuasSourcePins
{
    public function __construct(private readonly MasnunSnapshotReader $masnun) {}

    /**
     * @return list<ImportIssue>
     */
    public function check(): array
    {
        $issues = [];
        $missingPin = app()->isProduction() ? ImportIssue::ERROR : ImportIssue::WARNING;

        $masnunPin = config('duas.masnun.manifest_sha256');
        $manifest = $this->masnun->directory().DIRECTORY_SEPARATOR.'manifest.json';

        if (! is_string($masnunPin) || $masnunPin === '') {
            $issues[] = new ImportIssue($missingPin, 'masnun_pin_not_set', 'duas.masnun.manifest_sha256');
        } elseif (! is_file($manifest) || ! hash_equals($masnunPin, (string) hash_file('sha256', $manifest))) {
            $issues[] = new ImportIssue(ImportIssue::ERROR, 'masnun_pin_mismatch', 'duas.masnun.manifest_sha256');
        }

        $hisnPin = config('duas.sunnah_hisn.sha256');
        $hisnFile = (string) config('duas.sunnah_hisn.output');

        if (! is_string($hisnPin) || $hisnPin === '') {
            $issues[] = new ImportIssue($missingPin, 'hisn_pin_not_set', 'duas.sunnah_hisn.sha256');
        } elseif (! is_file($hisnFile) || ! hash_equals($hisnPin, (string) hash_file('sha256', $hisnFile))) {
            $issues[] = new ImportIssue(ImportIssue::ERROR, 'hisn_pin_mismatch', 'duas.sunnah_hisn.sha256');
        }

        $hadithPin = config('duas.hadith_duas.sha256');
        $hadithFile = (string) config('duas.hadith_duas.output');

        if (! is_string($hadithPin) || $hadithPin === '') {
            $issues[] = new ImportIssue($missingPin, 'hadith_duas_pin_not_set', 'duas.hadith_duas.sha256');
        } elseif (! is_file($hadithFile) || ! hash_equals($hadithPin, (string) hash_file('sha256', $hadithFile))) {
            $issues[] = new ImportIssue(ImportIssue::ERROR, 'hadith_duas_pin_mismatch', 'duas.hadith_duas.sha256');
        }

        return $issues;
    }
}
