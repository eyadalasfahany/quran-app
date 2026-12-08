<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Plan hadith-musnad-ahmad (ADR 0112): nine whole collections (Musnad Ahmad and eight more) have their text from OpenITI, in
 * addition to the book and chapter titles and the filled hadith texts the row already names (2026_11_07_110006). The notes list the nine Zenodo paths
 * (no text). A new migration, so the 2026_11_07 migration is not edited. down() restores the previous values.
 */
return new class extends Migration
{
    private const string CODE = 'openiti';

    private const string ATTRIBUTION_AR = 'عناوين الكتب والأبواب وبعض نصوص الأحاديث ونصوص تسعة مجاميع: مشروع OpenITI (الإصدار 2023.1.8)، بترخيص CC BY-NC-SA 4.0';

    private const string ATTRIBUTION_EN = 'Book and chapter titles, some hadith texts and the texts of nine collections: OpenITI (release 2023.1.8), CC BY-NC-SA 4.0';

    private const string NOTES_ADDITION = ' Nine whole collections are read from the same release (ADR 0112, plan hadith-musnad-ahmad): Musnad Ahmad (0241IbnHanbal.Musnad), Musnad al-Tayalisi (0204AbuDawudTayalisi.Musnad), Musannaf Abd al-Razzaq (0211CabdRazzaqSancani.Musannaf), Musnad al-Humaydi (0219IbnZubayrHumaydi.Musnad), Musannaf Ibn Abi Shayba (0235IbnAbiShayba.Musannaf), Sunan al-Darimi (0255CabdAllahDarimi.Sunan), Sharh Ma\'ani al-Athar (0321Tahawi.SharhMacaniAthar), Sunan al-Daraqutni (0385Daraqutni.Sunan), Sunan al-Kubra of al-Bayhaqi (0458Bayhaqi.SunanKubra). Each file is pinned by SHA-256 in config hadith.openiti_collections.';

    private const string ATTRIBUTION_AR_BEFORE = 'عناوين الكتب والأبواب وبعض نصوص الأحاديث: مشروع OpenITI (الإصدار 2023.1.8)، بترخيص CC BY-NC-SA 4.0';

    private const string ATTRIBUTION_EN_BEFORE = 'Book and chapter titles and some hadith texts: OpenITI (release 2023.1.8), CC BY-NC-SA 4.0';

    public function up(): void
    {
        $row = DB::table('content_sources')->where('code', self::CODE)->first(['notes']);

        if ($row === null) {
            return;
        }

        DB::table('content_sources')->where('code', self::CODE)->update([
            'attribution_ar' => self::ATTRIBUTION_AR,
            'attribution_en' => self::ATTRIBUTION_EN,
            'notes' => (string) $row->notes.self::NOTES_ADDITION,
            'updated_at' => now(),
        ]);
    }

    public function down(): void
    {
        $row = DB::table('content_sources')->where('code', self::CODE)->first(['notes']);

        if ($row === null) {
            return;
        }

        DB::table('content_sources')->where('code', self::CODE)->update([
            'attribution_ar' => self::ATTRIBUTION_AR_BEFORE,
            'attribution_en' => self::ATTRIBUTION_EN_BEFORE,
            'notes' => str_replace(self::NOTES_ADDITION, '', (string) $row->notes),
            'updated_at' => now(),
        ]);
    }
};
