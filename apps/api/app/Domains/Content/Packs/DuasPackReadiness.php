<?php

declare(strict_types=1);

namespace App\Domains\Content\Packs;

use App\Domains\Content\Enums\PermissionStatus;
use App\Domains\Content\Models\ContentSource;
use App\Domains\Duas\Models\DuaHadith;
use App\Domains\Duas\Models\DuaSourcedText;

/**
 * ADR 0044-duas task 2b: a Duas pack that lists prophetic rows is built only when HadeethEnc is granted.
 * ADR 0105 (step 6): a pack that lists sourced dua texts is built only when the source of each origin is granted.
 * A source recorded as not_required (fawazahmed0, ADR 0042) needs no grant (ADR 0154).
 */
final class DuasPackReadiness
{
    /** Source code that must be granted for each sourced origin (ADR 0105). */
    private const array SOURCE_CODE_BY_ORIGIN = [
        'masnun' => 'masnun-dua',
        'sunnah_hisn' => 'sunnahcom',
        'hadith' => 'fawazahmed0',
    ];

    public function assertReady(int $resourceId): void
    {
        if (DuaHadith::query()->where('resource_id', $resourceId)->exists()) {
            $this->assertGranted('prophetic', 'hadeethenc');
        }

        $origins = DuaSourcedText::query()
            ->where('resource_id', $resourceId)
            ->distinct()
            ->pluck('origin');

        foreach (self::SOURCE_CODE_BY_ORIGIN as $origin => $code) {
            if ($origins->contains($origin)) {
                $this->assertGranted($origin, $code);
            }
        }
    }

    private function assertGranted(string $label, string $code): void
    {
        $source = ContentSource::query()->where('code', $code)->first();

        if (! in_array($source?->permission_status, [PermissionStatus::Granted, PermissionStatus::NotRequired], true)) {
            throw new PackBuildException(
                sprintf('Duas content (%s) is present but the %s source is not granted. The pack is not built.', $label, $code),
            );
        }
    }
}
