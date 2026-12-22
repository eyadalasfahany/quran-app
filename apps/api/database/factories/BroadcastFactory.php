<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domains\Announcements\Enums\AnnouncementDestination;
use App\Domains\Notifications\Enums\BroadcastStatus;
use App\Domains\Notifications\Models\Broadcast;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Broadcast>
 */
class BroadcastFactory extends Factory
{
    protected $model = Broadcast::class;

    public function definition(): array
    {
        return [
            'title_ar' => 'عنوان تجريبي',
            'title_en' => 'FIXTURE title',
            'body_ar' => 'نص تجريبي ١ — ليس خبرًا',
            'body_en' => 'FIXTURE body 1 — not news',
            'destination' => AnnouncementDestination::None,
            'verse_key' => null,
            'status' => BroadcastStatus::Draft,
        ];
    }

    public function sent(): static
    {
        return $this->state(fn (): array => [
            'status' => BroadcastStatus::Sent,
            'recipients' => 100,
            'accepted' => 97,
            'failed' => 1,
            'removed' => 2,
            'sent_at' => now(),
        ]);
    }

    public function sending(): static
    {
        return $this->state(fn (): array => ['status' => BroadcastStatus::Sending, 'recipients' => 100]);
    }
}
