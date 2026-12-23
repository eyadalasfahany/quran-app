<?php

declare(strict_types=1);

use App\Domains\Announcements\Enums\AnnouncementDestination;
use App\Domains\Announcements\Models\Announcement;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * One «What's new» for the fiqh assistant, the quiz and the badges, in place of the fiqh-only one (developer, 23 Dec 2026,
 * ADR 0140). The older ones are unpublished, not deleted, and everything here can be edited in the admin panel. A database with
 * no announcements (a new install, the tests) stays without one.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Announcement::query()->doesntExist()) {
            return;
        }

        DB::transaction(function (): void {
            Announcement::query()->where('is_published', true)->update(['is_published' => false]);

            $announcement = Announcement::query()->create([
                'title_ar' => 'جديد في طيبة',
                'title_en' => 'New in Taybah',
                'intro_ar' => null,
                'intro_en' => null,
                'is_published' => true,
            ]);

            $announcement->items()->createMany([
                [
                    'position' => 1,
                    'title_ar' => 'اسأل في الفقه',
                    'title_en' => 'Ask about fiqh',
                    'body_ar' => 'نعرض لك نصوص كتب المذاهب الأربعة والفتاوى كما وردت مع مصادرها، وليست فتوى لحالتك.',
                    'body_en' => 'Passages from the four schools’ books and fatwas, quoted with sources. Not a fatwa for your case.',
                    'destination' => AnnouncementDestination::Fiqh,
                ],
                [
                    'position' => 2,
                    'title_ar' => 'اختبر معلوماتك',
                    'title_en' => 'Test your knowledge',
                    'body_ar' => 'ألف سؤال من السهل إلى الصعب، ومستوى يرتفع مع أوسمتك.',
                    'body_en' => 'A thousand questions in Arabic, from easy to hard, and a level that rises with your medals.',
                    'destination' => AnnouncementDestination::Quiz,
                ],
                [
                    'position' => 3,
                    'title_ar' => 'الأوسمة والمواظبة',
                    'title_en' => 'Badges and streaks',
                    'body_ar' => 'أوسمة للقرآن والأذكار والحديث والسيرة، ومواظبة تكبر بصفحة كل يوم.',
                    'body_en' => 'Badges for the Quran, Azkar, Hadith and Seerah, and a streak that grows with one page a day.',
                    'destination' => AnnouncementDestination::Rewards,
                ],
            ]);
        });
    }

    public function down(): void
    {
        // Content the developer may have edited since: it is unpublished or deleted in the admin panel, not here.
    }
};
