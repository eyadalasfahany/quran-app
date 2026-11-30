<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Models;

use Carbon\CarbonImmutable;
use Database\Factories\AnnouncementFactory;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A «What's new» release note written in the admin panel (ADR 0103, Revision 1): a title, an optional intro and image, and
 * 1–6 ordered items. UI copy by the developer, never religious text. published_at is set the first time is_published turns
 * on and never reset.
 *
 * @property int $id
 * @property string $title_ar
 * @property string $title_en
 * @property string|null $intro_ar
 * @property string|null $intro_en
 * @property string|null $image_key
 * @property bool $is_published
 * @property CarbonImmutable|null $published_at
 * @property CarbonImmutable|null $starts_at
 * @property CarbonImmutable|null $ends_at
 * @property CarbonImmutable $created_at
 * @property CarbonImmutable $updated_at
 * @property-read Collection<int, AnnouncementItem> $items
 */
final class Announcement extends Model
{
    /** @use HasFactory<AnnouncementFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'title_ar',
        'title_en',
        'intro_ar',
        'intro_en',
        'image_key',
        'is_published',
        'starts_at',
        'ends_at',
    ];

    protected static function booted(): void
    {
        self::saving(static function (Announcement $announcement): void {
            if ($announcement->is_published && $announcement->published_at === null) {
                $announcement->published_at = CarbonImmutable::now();
            }
        });
    }

    /**
     * @return HasMany<AnnouncementItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(AnnouncementItem::class)->orderBy('position');
    }

    protected static function newFactory(): AnnouncementFactory
    {
        return AnnouncementFactory::new();
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'is_published' => 'boolean',
            'published_at' => 'immutable_datetime',
            'starts_at' => 'immutable_datetime',
            'ends_at' => 'immutable_datetime',
            'created_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
        ];
    }
}
