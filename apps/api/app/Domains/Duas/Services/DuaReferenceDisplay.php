<?php

declare(strict_types=1);

namespace App\Domains\Duas\Services;

/**
 * Removes the grade sentences from a Masnun reference for display (ADR 0105, decision 3). Only a sentence that matches the
 * closed pattern in config duas.reference.grade_pattern is removed; anything else stays exactly as received.
 */
final class DuaReferenceDisplay
{
    /**
     * The reference without its grade sentences; the text is returned as received when no sentence matches, and null when
     * nothing would be left. Matching uses a trimmed copy of each sentence; the output keeps the source bytes.
     */
    public static function display(string $reference, string $pattern): ?string
    {
        if ($reference === '') {
            return null;
        }

        $parts = preg_split('/(\.\s+|\R+|،\s*)/u', $reference, -1, PREG_SPLIT_DELIM_CAPTURE);

        // A split failure withholds the reference rather than show a grade that may not have been removed.
        if ($parts === false) {
            return null;
        }
        $sentences = [];

        foreach ($parts as $index => $part) {
            if ($index % 2 === 0) {
                $sentences[] = ['text' => $part, 'separator' => $parts[$index + 1] ?? '', 'grade' => preg_match($pattern, trim($part)) === 1];
            }
        }

        $kept = array_values(array_filter($sentences, static fn (array $sentence): bool => ! $sentence['grade']));

        if (count($kept) === count($sentences)) {
            return $reference;
        }

        if ($kept === []) {
            return null;
        }

        $output = '';
        $last = count($kept) - 1;

        foreach ($kept as $position => $sentence) {
            $output .= $sentence['text'].($position === $last ? '' : $sentence['separator']);
        }

        return $output;
    }
}
