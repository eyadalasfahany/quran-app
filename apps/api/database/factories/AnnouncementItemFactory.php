<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domains\Announcements\Enums\AnnouncementDestination;
use App\Domains\Announcements\Models\AnnouncementItem;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<AnnouncementItem>
 */
class AnnouncementItemFactory extends Factory
{
    protected $model = AnnouncementItem::class;

    /**
     * Placeholder copy only (never religious text).
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'position' => 0,
            'title_ar' => 'عنصر تجريبي',
            'title_en' => 'FIXTURE item',
            'body_ar' => 'سطر تجريبي',
            'body_en' => 'FIXTURE item line',
            'destination' => AnnouncementDestination::Seerah,
            'verse_key' => null,
        ];
    }
}
