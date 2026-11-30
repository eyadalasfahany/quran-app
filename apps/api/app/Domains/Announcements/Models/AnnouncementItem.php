<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Models;

use App\Domains\Announcements\Enums\AnnouncementDestination;
use Carbon\CarbonImmutable;
use Database\Factories\AnnouncementItemFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One row of a «What's new» release note (ADR 0103, Revision 1): a short title, one line and where tapping it goes.
 *
 * @property int $id
 * @property int $announcement_id
 * @property int $position
 * @property string $title_ar
 * @property string $title_en
 * @property string $body_ar
 * @property string $body_en
 * @property AnnouncementDestination $destination
 * @property string|null $verse_key
 * @property CarbonImmutable $created_at
 * @property CarbonImmutable $updated_at
 */
final class AnnouncementItem extends Model
{
    /** @use HasFactory<AnnouncementItemFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'position',
        'title_ar',
        'title_en',
        'body_ar',
        'body_en',
        'destination',
        'verse_key',
    ];

    /**
     * @return BelongsTo<Announcement, $this>
     */
    public function announcement(): BelongsTo
    {
        return $this->belongsTo(Announcement::class);
    }

    protected static function newFactory(): AnnouncementItemFactory
    {
        return AnnouncementItemFactory::new();
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'position' => 'integer',
            'destination' => AnnouncementDestination::class,
            'created_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
        ];
    }
}
