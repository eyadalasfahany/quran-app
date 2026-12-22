<?php

declare(strict_types=1);

namespace App\Domains\Notifications\Enums;

enum BroadcastStatus: string
{
    case Draft = 'draft';
    case Sending = 'sending';
    case Sent = 'sent';
}
