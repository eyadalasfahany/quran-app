<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Models;

use App\Domains\Announcements\Enums\AnnouncementDestination;
use App\Domains\Notifications\Enums\BroadcastStatus;
use Carbon\CarbonImmutable;
use Database\Factories\BroadcastFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * @property int $id
 * @property string $title_ar
 * @property string $title_en
 * @property string $body_ar
 * @property string $body_en
 * @property AnnouncementDestination $destination
 * @property string|null $verse_key
 * @property BroadcastStatus $status
 * @property int $recipients
 * @property int $accepted
 * @property int $failed
 * @property int $removed
 * @property CarbonImmutable|null $sent_at
 * @property CarbonImmutable|null $created_at
 * @property CarbonImmutable|null $updated_at
 */
final class Broadcast extends Model
{
    /** @use HasFactory<BroadcastFactory> */
    use HasFactory;

    protected $fillable = [
        'title_ar',
        'title_en',
        'body_ar',
        'body_en',
        'destination',
        'verse_key',
    ];

    protected static function newFactory(): BroadcastFactory
    {
        return BroadcastFactory::new();
    }

    protected function casts(): array
    {
        return [
            'destination' => AnnouncementDestination::class,
            'status' => BroadcastStatus::class,
            'recipients' => 'integer',
            'accepted' => 'integer',
            'failed' => 'integer',
            'removed' => 'integer',
            'sent_at' => 'immutable_datetime',
            'created_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
        ];
    }
}
