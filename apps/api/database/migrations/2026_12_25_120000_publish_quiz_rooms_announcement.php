<?php

declare(strict_types=1);

use App\Domains\Announcements\Enums\AnnouncementDestination;
use App\Domains\Announcements\Models\Announcement;
use App\Domains\Announcements\Services\AnnouncementImageStore;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * The «What's new» for the quiz rooms (developer, 25 Dec 2026, ADR 0152). It starts on 26 December, once most phones have the
 * update; the announcement before it stays live until then, and nothing is unpublished. Everything here can be edited in the
 * admin panel. A database with no announcements (a new install, the tests) stays without one.
 */
return new class extends Migration
{
    public function up(): void
    {
        if (Announcement::query()->doesntExist()) {
            return;
        }

        $imageKey = $this->storeImage();

        DB::transaction(function () use ($imageKey): void {
            $announcement = Announcement::query()->create([
                'title_ar' => 'العب مع أهلك وأصحابك',
                'title_en' => 'Play with family and friends',
                'intro_ar' => '«اختبر معلوماتك» صار جماعيًا: أنشئ غرفة، شارك الرابط، وتنافسوا مباشرة، كلٌّ من هاتفه.',
                'intro_en' => 'The quiz is now a group game: create a room, share the link and compete live, each on your own phone.',
                'image_key' => $imageKey,
                'is_published' => true,
                'starts_at' => '2026-12-26 09:00:00',
            ]);

            $announcement->items()->createMany([
                [
                    'position' => 1,
                    'title_ar' => 'أنشئ غرفة',
                    'title_en' => 'Create a room',
                    'body_ar' => 'حتى ١٠ أشخاص، خاصة برمز أو عامة للجميع',
                    'body_en' => 'Up to 10 people, private with a code or open to all',
                    'destination' => AnnouncementDestination::Quiz,
                ],
                [
                    'position' => 2,
                    'title_ar' => 'اختر طريقة اللعب',
                    'title_en' => 'Choose how to play',
                    'body_ar' => 'ضد الوقت أو الأسرع، فردي أو فريقان',
                    'body_en' => 'Beat the clock or be the fastest, solo or in two teams',
                    'destination' => AnnouncementDestination::Quiz,
                ],
                [
                    'position' => 3,
                    'title_ar' => 'شاهد إجابات الجميع',
                    'title_en' => 'See everyone’s answers',
                    'body_ar' => 'بعد كل سؤال، ثم الترتيب وتهنئة الفائز',
                    'body_en' => 'After each question, then the ranking and the winner',
                    'destination' => AnnouncementDestination::Quiz,
                ],
                [
                    'position' => 4,
                    'title_ar' => 'تحدَّ صديقك',
                    'title_en' => 'Challenge a friend',
                    'body_ar' => 'يلعب أسئلتك نفسها في أي وقت',
                    'body_en' => 'They play your same questions, any time',
                    'destination' => AnnouncementDestination::Quiz,
                ],
            ]);
        });
    }

    public function down(): void
    {
        // Content the developer may have edited since: it is unpublished or deleted in the admin panel, not here.
    }

    /** Null when the image host is unreachable: the popup shows its icon, and a deploy never fails for a picture. */
    private function storeImage(): ?string
    {
        try {
            return app(AnnouncementImageStore::class)->store(new SplFileInfo(database_path('data/announcements/quiz-rooms.webp')));
        } catch (Throwable $exception) {
            report($exception);

            return null;
        }
    }
};
