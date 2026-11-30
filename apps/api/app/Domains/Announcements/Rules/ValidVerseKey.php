<?php

declare(strict_types=1);

namespace App\Domains\Announcements\Rules;

use App\Support\QuranText\ChapterVerseCounts;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * A `surah:ayah` key that exists: surah 1–114 and ayah within that surah's count (ADR 0103).
 */
final class ValidVerseKey implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! is_string($value) || preg_match('/^(\d{1,3}):(\d{1,3})$/', $value, $matches) !== 1) {
            $fail('Use the form surah:ayah, for example 2:255.');

            return;
        }

        $surah = (int) $matches[1];
        $ayah = (int) $matches[2];

        if ($surah < 1 || $surah > ChapterVerseCounts::CHAPTERS) {
            $fail('The surah must be between 1 and '.ChapterVerseCounts::CHAPTERS.'.');

            return;
        }

        $count = ChapterVerseCounts::forChapter($surah);

        if ($ayah < 1 || $ayah > $count) {
            $fail("Surah {$surah} has ayahs 1 to {$count}.");
        }
    }
}
