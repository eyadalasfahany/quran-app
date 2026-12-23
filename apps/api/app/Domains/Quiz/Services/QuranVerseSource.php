<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Services;

use App\Domains\Quiz\Data\QuranVerse;
use App\Domains\Quiz\Exceptions\QuizBankException;
use App\Support\QuranText\SearchTextNormalizer;
use App\Support\QuranText\TanzilReader;

/**
 * The Quran text the API keeps (the Tanzil file, ADR 0014), read once for the verse linker. Only read: the text is normalised
 * for matching and never written back. A missing file gives no verses, so every link stays null.
 */
final class QuranVerseSource
{
    public function __construct(private readonly SearchTextNormalizer $normalizer) {}

    /**
     * @return list<QuranVerse>
     *
     * @throws QuizBankException
     */
    public function all(): array
    {
        $configured = config('quiz.verses_file');
        $path = is_string($configured) && $configured !== '' ? $configured : TanzilReader::path();

        if (! is_file($path)) {
            return [];
        }

        $content = file_get_contents($path);

        if (! is_string($content)) {
            throw new QuizBankException('The Tanzil text is not readable.');
        }

        $verses = [];

        foreach (explode("\n", $content) as $line) {
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }

            $parts = explode('|', $line, 3);

            if (count($parts) !== 3 || ! ctype_digit($parts[0]) || ! ctype_digit($parts[1])) {
                throw new QuizBankException('A Tanzil line does not have numeric surah and ayah numbers.');
            }

            $surah = (int) $parts[0];
            $verses[] = new QuranVerse(
                key: $surah.':'.(int) $parts[1],
                surah: $surah,
                searchText: $this->normalizer->normalize($parts[2]),
            );
        }

        return $verses;
    }
}
