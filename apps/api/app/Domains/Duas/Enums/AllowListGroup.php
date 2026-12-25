<?php

declare(strict_types=1);

namespace App\Domains\Duas\Enums;

enum AllowListGroup: string
{
    case Quran = 'quran';
    case Masnun = 'b';
    case Hisn = 'hisn';
    case HadeethEnc = 'hadeethenc';
    case Hadith = 'hadith';
}
