<?php

declare(strict_types=1);

namespace App\Domains\Hadith\Console;

use App\Domains\Hadith\Exceptions\HadithSourceFormatException;
use App\Domains\Hadith\Import\Records\OpenItiParsedCollection;
use App\Domains\Hadith\Overlay\HadithDataFiles;
use App\Domains\Hadith\Services\OpenItiCollectionParser;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;

/**
 * Dev only (plan hadith-musnad-ahmad §4, ADR 0112): parses a pinned OpenITI collection named in config
 * hadith.openiti_collections and writes its hadith data file and a counts-only report. Refused in production before any
 * file is read.
 */
final class BuildOpenItiCollectionCommand extends Command
{
    private const string LICENCE = 'CC BY-NC-SA 4.0';

    private const string CHANGES = 'Formatting markers, page markers, milestone markers and footnote numbers removed; editor\'s comment blocks left out.';

    private const int LIST_LIMIT = 50;

    private const int DEFAULT_FOOTNOTE_MAX = 10;

    protected $signature = 'hadith:build-openiti
        {slug* : Config keys under hadith.openiti_collections, e.g. ahmad}
        {--openiti-dir= : Folder that holds the pinned OpenITI files (default config hadith.openiti.dir under storage/)}
        {--data-dir= : Folder for the data files (tests only; default database/data/hadith/openiti)}';

    protected $description = 'Dev only: build the hadith data file and the counts-only report for a pinned OpenITI collection.';

    public function handle(OpenItiCollectionParser $parser): int
    {
        if (app()->isProduction()) {
            $this->error('hadith:build-openiti is a developer tool and is disabled in production.');

            return self::FAILURE;
        }

        $openitiDir = $this->option('openiti-dir');
        $openitiDir = is_string($openitiDir) && $openitiDir !== '' ? $openitiDir : storage_path((string) config('hadith.openiti.dir'));
        $dataDir = $this->option('data-dir');
        $dataDir = is_string($dataDir) && $dataDir !== '' ? $dataDir : HadithDataFiles::defaultDirectory().'/openiti';

        $status = self::SUCCESS;

        /** @var list<string> $slugs */
        $slugs = $this->argument('slug');

        foreach ($slugs as $slug) {
            if (! $this->buildSlug($slug, $parser, $openitiDir, $dataDir)) {
                $status = self::FAILURE;
            }
        }

        return $status;
    }

    private function buildSlug(string $slug, OpenItiCollectionParser $parser, string $openitiDir, string $dataDir): bool
    {
        $config = config('hadith.openiti_collections.'.$slug);

        if (! is_array($config) || ! is_string($config['path'] ?? null) || ! is_string($config['sha256'] ?? null)) {
            $this->error('Config [hadith.openiti_collections.'.$slug.'] has no path and sha256 (openiti_collection_unknown).');

            return false;
        }

        if (! is_string($config['unit'] ?? null) || $config['unit'] === '') {
            $this->error('Config [hadith.openiti_collections.'.$slug.'] has no unit pattern (openiti_unit_missing).');

            return false;
        }

        $path = $openitiDir.'/'.$config['path'];
        $bytes = is_file($path) ? file_get_contents($path) : false;

        if ($bytes === false) {
            $this->error($slug.': the file is missing at the given folder (openiti_file_missing).');

            return false;
        }

        $sourceSha256 = hash('sha256', $bytes);

        if (! hash_equals($config['sha256'], $sourceSha256)) {
            $this->error($slug.': the file differs from its pin (openiti_sha_mismatch); nothing was written.');

            return false;
        }

        try {
            $parsed = $parser->parse($bytes, $config);
        } catch (HadithSourceFormatException $exception) {
            $this->error($exception->getMessage());

            return false;
        }

        $data = $this->dataFile($slug, $config, $sourceSha256, $parsed);
        $json = $this->encodeDataFile($data);

        File::ensureDirectoryExists($dataDir);
        $dataPath = $dataDir.'/'.$slug.'.json';
        File::put($dataPath, $json);

        $reportDirectory = storage_path('app/hadith/proposals/openiti');
        $reportPath = $reportDirectory.'/'.$slug.'.report.json';
        File::ensureDirectoryExists($reportDirectory);
        File::put($reportPath, $this->encode($this->report($slug, $config, $sourceSha256, $parsed, $json)));

        $this->line(sprintf(
            '%s: entries %d; books %d; chapters %d; missing %d; duplicates %d; order breaks %d; other headings %d; footnotes removed %d; data file %s (%d bytes); report %s.',
            $slug,
            count($parsed->hadiths),
            count($parsed->books),
            count($parsed->chapters),
            count($parsed->missing),
            count($parsed->duplicates),
            $parsed->orderBreaks,
            count($parsed->otherHeadingLines),
            array_sum($parsed->footnotesRemoved),
            $dataPath,
            strlen($json),
            $reportPath,
        ));

        return true;
    }

    /**
     * @param  array<string, mixed>  $config
     * @return array<string, mixed>
     */
    private function dataFile(string $slug, array $config, string $sourceSha256, OpenItiParsedCollection $parsed): array
    {
        $changes = self::CHANGES;

        if ($parsed->displacedOpeningsMoved > 0) {
            $changes .= " A hadith's opening words that the source puts before its number were moved to that hadith.";
        }

        return [
            'format' => 1,
            'slug' => $slug,
            'title_ar' => (string) ($config['title_ar'] ?? ''),
            'author_ar' => (string) ($config['author_ar'] ?? ''),
            'edition' => (string) ($config['edition'] ?? ''),
            'source' => [
                'release' => config('hadith.openiti.release'),
                'doi' => config('hadith.openiti.doi'),
                'path' => $config['path'],
                'sha256' => $sourceSha256,
            ],
            'licence' => self::LICENCE,
            'changes' => $changes,
            'books' => array_map(
                static fn ($book): array => ['key' => $book->key, 'title_ar' => $book->titleAr, 'position' => $book->position],
                $parsed->books,
            ),
            'chapters' => array_map(
                static fn ($chapter): array => ['key' => $chapter->key, 'book_key' => $chapter->bookKey, 'title_ar' => $chapter->titleAr, 'position' => $chapter->position],
                $parsed->chapters,
            ),
            'entries' => array_map(
                static fn ($hadith): array => [
                    'hadith_number' => $hadith->hadithNumber,
                    'occurrence' => $hadith->occurrence,
                    'number_first' => $hadith->numberFirst,
                    'number_last' => $hadith->numberLast,
                    'mark' => $hadith->mark,
                    'book_key' => $hadith->bookKey,
                    'chapter_key' => $hadith->chapterKey,
                    'position' => $hadith->position,
                    'source_line' => $hadith->sourceLine,
                    'text_ar' => $hadith->textAr,
                    'footnotes' => array_map(static fn ($marker): array => [$marker->number, $marker->offset], $hadith->footnotes),
                ],
                $parsed->hadiths,
            ),
            'missing' => $parsed->missing,
        ];
    }

    /**
     * One entry per line keeps the file reviewable; the header and the tail stay ordinary JSON.
     *
     * @param  array<string, mixed>  $data
     */
    private function encodeDataFile(array $data): string
    {
        /** @var list<array<string, mixed>> $entries */
        $entries = $data['entries'];
        $missing = $data['missing'];
        unset($data['entries'], $data['missing']);

        $head = substr(rtrim($this->encode($data), "\n"), 0, -1);
        $lines = array_map(fn (array $entry): string => $this->encodeCompact($entry), $entries);

        return $head.',"entries":['."\n".implode(",\n", $lines)."\n],\"missing\":".$this->encodeCompact($missing)."}\n";
    }

    /**
     * @param  array<string, mixed>  $config
     * @return array<string, mixed>
     */
    private function report(string $slug, array $config, string $sourceSha256, OpenItiParsedCollection $parsed, string $json): array
    {
        $footnoteMax = is_int($config['footnote_max'] ?? null) ? $config['footnote_max'] : self::DEFAULT_FOOTNOTE_MAX;
        $footnotes = [];

        for ($number = 1; $number <= $footnoteMax; $number++) {
            $footnotes[(string) $number] = $parsed->footnotesRemoved[$number] ?? 0;
        }

        return [
            'slug' => $slug,
            'source_sha256' => $sourceSha256,
            'generated_at' => now()->toIso8601String(),
            'entries' => count($parsed->hadiths),
            'books' => count($parsed->books),
            'chapters' => count($parsed->chapters),
            'implicit_book' => $parsed->implicitBook,
            'preface_lines' => $parsed->prefaceLines,
            'empty_text' => $parsed->emptyText,
            'displaced_openings_moved' => $parsed->displacedOpeningsMoved,
            'displaced_openings_emptied' => $parsed->displacedOpeningsEmptied,
            'missing' => ['count' => count($parsed->missing), 'numbers' => $parsed->missing],
            'duplicates' => [
                'count' => count($parsed->duplicates),
                'first' => $this->topCounts($parsed->duplicates),
            ],
            'order_breaks' => $parsed->orderBreaks,
            'other_headings' => ['count' => count($parsed->otherHeadingLines), 'first' => array_slice($parsed->otherHeadingLines, 0, self::LIST_LIMIT)],
            'excluded_blocks' => $parsed->excludedBlocks,
            'footnotes_removed' => $footnotes,
            'footnote_sequence_breaks' => ['count' => count($parsed->footnoteSequenceBreaks), 'first' => array_slice($parsed->footnoteSequenceBreaks, 0, self::LIST_LIMIT)],
            'space_collapses' => $parsed->spaceCollapses,
            'lead_in_lines' => $parsed->leadInLines,
            'lead_in_hadiths' => $parsed->leadInHadiths,
            'trailing_lines' => $parsed->trailingLines,
            'title_continuations' => $parsed->titleContinuations,
            'html_tags_removed' => $parsed->htmlTagsRemoved,
            'numbered_chapter_titles' => ['count' => $parsed->numberedChapterTitles, 'first' => array_slice($parsed->numberedChapterNumbers, 0, self::LIST_LIMIT)],
            'unprefixed_lines' => $parsed->unprefixedLines,
            'data_file_sha256' => hash('sha256', $json),
            'data_file_bytes' => strlen($json),
        ];
    }

    /**
     * The first entries of a number => count map.
     *
     * @param  array<int, int>  $map
     * @return array<int, int>
     */
    private function topCounts(array $map): array
    {
        return array_slice($map, 0, self::LIST_LIMIT, true);
    }

    /**
     * @param  array<mixed>  $value
     */
    private function encode(array $value): string
    {
        return json_encode($value, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n";
    }

    /**
     * @param  array<mixed>  $value
     */
    private function encodeCompact(array $value): string
    {
        return json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }
}
