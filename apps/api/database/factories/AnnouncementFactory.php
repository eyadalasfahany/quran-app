<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Domains\Announcements\Models\Announcement;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Announcement>
 */
class AnnouncementFactory extends Factory
{
    protected $model = Announcement::class;

    /**
     * A draft with placeholder copy (never religious text).
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'title_ar' => 'نص تجريبي ١',
            'title_en' => 'FIXTURE announcement 1',
            'intro_ar' => null,
            'intro_en' => null,
            'image_key' => null,
            'is_published' => false,
            'starts_at' => null,
            'ends_at' => null,
        ];
    }

    /**
     * Adds $count items at positions 0, 1, 2…
     */
    public function withItems(int $count = 1): static
    {
        return $this->has(
            AnnouncementItemFactory::new()->count($count)->sequence(static fn ($sequence): array => [
                'position' => $sequence->index,
                'title_en' => 'FIXTURE item '.($sequence->index + 1),
            ]),
            'items',
        );
    }

    public function published(): static
    {
        return $this->state(fn (): array => ['is_published' => true]);
    }

    public function scheduled(): static
    {
        return $this->state(fn (): array => ['is_published' => true, 'starts_at' => now()->addDay()]);
    }

    public function expired(): static
    {
        return $this->state(fn (): array => ['is_published' => true, 'starts_at' => now()->subWeek(), 'ends_at' => now()->subDay()]);
    }
}
