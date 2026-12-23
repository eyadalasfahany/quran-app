<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Enums;

/**
 * What a link in a quote points to (ADR 0113): an ayah of the app's Quran text, or a hadith in one of the app's collections.
 */
enum FiqhQuoteLinkKind: string
{
    case Ayah = 'ayah';
    case Hadith = 'hadith';
}
