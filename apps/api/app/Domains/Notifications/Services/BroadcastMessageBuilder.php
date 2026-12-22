<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Services;

use App\Domains\Notifications\Enums\PushLocale;
use App\Domains\Notifications\Models\Broadcast;

final class BroadcastMessageBuilder
{
    /**
     * @return array<string, mixed>
     */
    public function build(Broadcast $broadcast, PushLocale $locale, string $token): array
    {
        $data = ['type' => 'news', 'destination' => $broadcast->destination->value];

        if ($broadcast->destination->needsVerse() && $broadcast->verse_key !== null) {
            $data['verse_key'] = $broadcast->verse_key;
        }

        $arabic = $locale === PushLocale::Arabic;

        return [
            'to' => $token,
            'title' => $arabic ? $broadcast->title_ar : $broadcast->title_en,
            'body' => $arabic ? $broadcast->body_ar : $broadcast->body_en,
            'sound' => 'default',
            'channelId' => 'news',
            'data' => $data,
        ];
    }
}
