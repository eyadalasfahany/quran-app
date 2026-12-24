<?php

declare(strict_types=1);

namespace App\Domains\Content\Services;

use App\Domains\Content\Exceptions\TafsirImportException;
use App\Support\QuranText\ChapterVerseCounts;
use InvalidArgumentException;
use JsonException;

/**
 * Reads a committed tafsir file (ADR 0144) into passages. The author's words are never changed: the only edits are the
 * book's `removed_pattern` marks, and paragraphs become `<p>`. Consecutive ayahs with the same text are one passage.
 */
final class TafsirFileReader
{
    /**
     * @param  list<string>  $misplaced  verse keys stored without a passage
     * @return list<array{first_verse_id: int, last_verse_id: int, first_verse_key: string, last_verse_key: string, text: string}>
     */
    public function passages(string $path, string $sha256, array $misplaced = []): array
    {
        if (! is_file($path) || ! hash_equals($sha256, (string) hash_file('sha256', $path))) {
            throw new TafsirImportException('The file is missing or does not match its SHA-256: '.basename($path));
        }

        $passages = [];
        $previousId = 0;

        // Not gzfile(): it cuts a line at 8 KB.
        foreach (file('compress.zlib://'.$path) ?: [] as $index => $line) {
            [$surah, $ayah, $text] = $this->record($line, $index + 1);

            try {
                $verseId = ChapterVerseCounts::verseId($surah, $ayah);
            } catch (InvalidArgumentException $exception) {
                throw new TafsirImportException('Line '.($index + 1).': '.$exception->getMessage(), previous: $exception);
            }

            if ($verseId <= $previousId) {
                throw new TafsirImportException('Line '.($index + 1).': the ayahs are not in order.');
            }

            $previousId = $verseId;
            $key = $surah.':'.$ayah;

            if (in_array($key, $misplaced, true)) {
                continue;
            }

            $last = array_key_last($passages);

            // The first ayah of a surah never joins the surah before it.
            if ($last !== null && $ayah > 1 && $passages[$last]['last_verse_id'] === $verseId - 1 && $passages[$last]['text'] === $text) {
                $passages[$last]['last_verse_id'] = $verseId;
                $passages[$last]['last_verse_key'] = $key;

                continue;
            }

            $passages[] = [
                'first_verse_id' => $verseId,
                'last_verse_id' => $verseId,
                'first_verse_key' => $key,
                'last_verse_key' => $key,
                'text' => $text,
            ];
        }

        if ($passages === []) {
            throw new TafsirImportException('The file has no passage: '.basename($path));
        }

        return $passages;
    }

    public function html(string $text, ?string $removedPattern): string
    {
        if ($removedPattern !== null) {
            $text = preg_replace($removedPattern, '', $text) ?? throw new TafsirImportException('The removed pattern is invalid.');
        }

        $html = '';

        foreach (explode("\n\n", $text) as $paragraph) {
            // A paragraph that held only a removed mark leaves nothing to show.
            if (trim($paragraph) !== '') {
                $html .= '<p>'.str_replace("\n", '<br>', htmlspecialchars($paragraph, ENT_NOQUOTES)).'</p>';
            }
        }

        return $html;
    }

    /**
     * @return array{int, int, string}
     */
    private function record(string $line, int $number): array
    {
        try {
            $record = json_decode($line, true, flags: JSON_THROW_ON_ERROR);
        } catch (JsonException $exception) {
            throw new TafsirImportException('Line '.$number.' is not JSON.', previous: $exception);
        }

        $surah = is_array($record) ? ($record['surah'] ?? null) : null;
        $ayah = is_array($record) ? ($record['ayah'] ?? null) : null;
        $text = is_array($record) ? ($record['text'] ?? null) : null;

        if (! is_int($surah) || ! is_int($ayah) || ! is_string($text) || trim($text) === '') {
            throw new TafsirImportException('Line '.$number.' has no surah, ayah or text.');
        }

        return [$surah, $ayah, $text];
    }
}
