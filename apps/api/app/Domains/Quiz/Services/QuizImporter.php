<?php

declare(strict_types=1);

namespace App\Domains\Quiz\Services;

use App\Domains\Content\Enums\ResourceGroup;
use App\Domains\Content\Enums\TextDirection;
use App\Domains\Content\Jobs\BuildContentPackJob;
use App\Domains\Content\Models\Resource;
use App\Domains\Content\Packs\PackBuilder;
use App\Domains\Content\Repositories\Contracts\ResourceRepository;
use App\Domains\Quiz\Data\ImportReport;
use App\Domains\Quiz\Data\QuizBankRow;
use App\Domains\Quiz\Data\QuizCategoryEntry;
use App\Domains\Quiz\Data\QuizImportPlan;
use App\Domains\Quiz\Data\QuizOptionEntry;
use App\Domains\Quiz\Data\QuizQuestionEntry;
use App\Domains\Quiz\Exceptions\QuizBankException;
use App\Domains\Quiz\Repositories\Contracts\QuizImportRepository;
use App\Support\QuranText\SearchTextNormalizer;
use Illuminate\Support\Facades\DB;

/**
 * Imports a quiz bank, Dorar's or the second one, from its pinned file (ADR 0140, 0155). The bank is read, the 1,000 questions are picked by code, the verse keys
 * are linked, and the rows are written in one transaction with the pack. Unchanged input is a no-op. A bank whose checksum
 * differs, or whose pick is not exactly the configured total, is refused and nothing is written.
 */
final class QuizImporter
{
    /** The config keys of the two banks: each is its own resource and pack, so either can be withdrawn alone (ADR 0155). */
    public const string DORAR = 'quiz';

    public const string IMAN = 'quiz.iman';

    public function __construct(
        private readonly QuizBankReader $reader,
        private readonly QuizBankDownloader $downloader,
        private readonly QuestionPicker $picker,
        private readonly ImanBankReader $iman,
        private readonly VerseLinker $linker,
        private readonly QuranVerseSource $verses,
        private readonly QuizImportFingerprint $fingerprints,
        private readonly ResourceRepository $resources,
        private readonly QuizImportRepository $quiz,
        private readonly PackBuilder $packs,
        private readonly SearchTextNormalizer $normalizer,
    ) {}

    public function run(
        ?string $path,
        bool $dryRun = false,
        bool $buildPacks = false,
        bool $deferPack = false,
        bool $download = false,
        string $config = self::DORAR,
    ): ImportReport {
        if ($buildPacks && $deferPack) {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'message' => 'Choose --build-packs or --defer-pack, not both.',
            ]);
        }

        try {
            $resolved = $this->resolvePath($path, $download, $config);
        } catch (QuizBankException $exception) {
            return new ImportReport(ImportReport::STATUS_INVALID, ['message' => $exception->getMessage()]);
        }

        if ($resolved === null || ! is_file($resolved)) {
            return new ImportReport(ImportReport::STATUS_NOOP, [
                'message' => 'The quiz bank is not in the source cache. Run quiz:import --download.',
                'dry_run' => $dryRun,
            ]);
        }

        try {
            $built = $this->build($resolved, $config);
        } catch (QuizBankException $exception) {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'path' => $resolved,
                'dry_run' => $dryRun,
                'message' => $exception->getMessage(),
            ]);
        }

        $plan = $built['plan'];
        $sourceCode = (string) config($config.'.source_code');
        $sourceId = $this->resources->sourceId($sourceCode);

        if ($sourceId === null) {
            return new ImportReport(ImportReport::STATUS_INVALID, [
                'message' => 'Content source ['.$sourceCode.'] is missing.',
            ]);
        }

        $sourceKey = (string) config($config.'.source_key');
        $fingerprint = $this->fingerprints->of(
            $plan->sourceSha256,
            (int) config($config.'.parser_version', 1),
            $sourceKey,
            $built['selection_sha256'],
            $built['verses_available'],
            $built['linked_verses'],
        );
        $existing = $this->resources->findBySource($sourceId, ResourceGroup::Quiz, $sourceKey);
        $summary = [
            'path' => $resolved,
            'categories' => count($plan->categories),
            'questions' => count($plan->questions),
            'options' => $plan->optionCount(),
            'linked_verses' => $built['linked_verses'],
            'verses_available' => $built['verses_available'],
            'skipped' => $built['skipped'],
            'source_sha256' => $plan->sourceSha256,
            'fingerprint' => $fingerprint,
        ];

        if ($dryRun) {
            return new ImportReport(ImportReport::STATUS_IMPORTED, $summary + [
                'dry_run' => true,
                'would_bump' => ! ($existing instanceof Resource && $existing->import_fingerprint !== null && hash_equals($existing->import_fingerprint, $fingerprint)),
            ]);
        }

        if ($existing instanceof Resource && $existing->import_fingerprint !== null && hash_equals($existing->import_fingerprint, $fingerprint)) {
            return new ImportReport(ImportReport::STATUS_UNCHANGED, $summary + [
                'resource_id' => $existing->id,
                'version' => $existing->version,
            ]);
        }

        $written = $this->write($plan, $sourceId, $sourceKey, $fingerprint, $existing, $buildPacks, $deferPack);

        return new ImportReport(ImportReport::STATUS_IMPORTED, $summary + [
            'resource_id' => $written['id'],
            'version_before' => $written['version_before'],
            'version_after' => $written['version_after'],
            'pack' => $written['pack'],
        ]);
    }

    /**
     * The bank file to read: the given path, else the verified cache copy after a download when asked, else the cache copy.
     *
     * @throws QuizBankException
     */
    private function resolvePath(?string $path, bool $download, string $config): ?string
    {
        if (is_string($path) && $path !== '') {
            return $path;
        }

        if ($download) {
            return $this->downloader->fetch($config);
        }

        $cached = $this->downloader->path($config);

        return is_file($cached) ? $cached : null;
    }

    /**
     * The plan, the selection digest and the verse counts, built in memory (nothing is written here).
     *
     * @return array{plan: QuizImportPlan, selection_sha256: string, linked_verses: int, verses_available: bool, skipped: array<string, int>}
     *
     * @throws QuizBankException
     */
    private function build(string $path, string $config): array
    {
        $result = $config === self::IMAN ? $this->iman->read($path) : $this->picker->pick($this->reader->read($path));
        $picks = $result['picks'];
        $expected = $config === self::IMAN ? count($picks) : $this->expectedTotal();
        $keys = array_map(fn (array $picked): string => $picked['row']->key, $picks);

        if (count($picks) !== $expected || count(array_unique($keys)) !== $expected) {
            throw new QuizBankException('The pick has '.count($picks).' questions and '.count(array_unique($keys)).' distinct keys; '.$expected.' are needed.');
        }

        $verses = $this->verses->all();
        $categories = [];

        foreach ((array) config($config.'.categories', []) as $index => $category) {
            if (is_array($category)) {
                $categories[] = new QuizCategoryEntry(
                    id: $index + 1,
                    slug: (string) ($category['slug'] ?? ''),
                    nameAr: (string) ($category['name_ar'] ?? ''),
                    sortOrder: (int) ($category['sort_order'] ?? $index + 1),
                );
            }
        }

        $questions = [];
        $linked = 0;

        foreach ($picks as $index => $pick) {
            $questionId = $index + 1;
            $row = $pick['row'];
            $verseKey = $this->linker->link((string) $row->text, $row->link, $verses);
            $linked += $verseKey === null ? 0 : 1;
            $questions[] = $this->questionEntry($questionId, $pick['category'], $row, $verseKey);
        }

        return [
            'plan' => new QuizImportPlan(
                sourceSha256: hash_file('sha256', $path) ?: '',
                categories: $categories,
                questions: $questions,
            ),
            'selection_sha256' => hash('sha256', json_encode($keys, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE)),
            'linked_verses' => $linked,
            'verses_available' => $verses !== [],
            'skipped' => $result['skipped'],
        ];
    }

    /**
     * @param  QuizBankRow  $row  A picked row: its text and answers are present (the picker skips the rest).
     */
    private function questionEntry(int $questionId, int $categoryId, QuizBankRow $row, ?string $verseKey): QuizQuestionEntry
    {
        $text = (string) $row->text;
        $options = [];

        foreach ($row->answers as $position => $answer) {
            $options[] = new QuizOptionEntry(
                id: ($questionId - 1) * count($row->answers) + $position + 1,
                questionId: $questionId,
                position: $position,
                text: (string) $answer['answer'],
                isRight: $answer['t'],
            );
        }

        return new QuizQuestionEntry(
            id: $questionId,
            questionKey: $row->key,
            categoryId: $categoryId,
            difficulty: $row->level,
            text: $text,
            textSearch: $this->normalizer->normalize($text),
            verseKey: $verseKey,
            options: $options,
        );
    }

    /**
     * The sum of Dorar's configured category totals (1,000 in production).
     */
    private function expectedTotal(): int
    {
        $total = 0;

        foreach ((array) config('quiz.categories', []) as $category) {
            $total += is_array($category) ? (int) ($category['total'] ?? 0) : 0;
        }

        return $total;
    }

    /**
     * @return array{id: int, version_before: int, version_after: int, pack: array<string, mixed>}
     */
    private function write(
        QuizImportPlan $plan,
        int $sourceId,
        string $sourceKey,
        string $fingerprint,
        ?Resource $existing,
        bool $buildPacks,
        bool $deferPack,
    ): array {
        return DB::transaction(function () use ($plan, $sourceId, $sourceKey, $fingerprint, $existing, $buildPacks, $deferPack): array {
            $resource = $existing ?? $this->resources->create([
                'source_id' => $sourceId,
                'group' => ResourceGroup::Quiz,
                'source_key' => $sourceKey,
                'name' => $sourceKey,
                'language_code' => 'ar',
                'direction' => TextDirection::Rtl,
                'version' => 0,
                'changes_floor_version' => 0,
                'is_active' => true,
            ]);

            $before = $resource->version;
            $resource->version = $before + 1;
            $resource->changes_floor_version = $resource->version;
            $resource->import_fingerprint = $fingerprint;
            $resource->is_active = true;
            $this->resources->save($resource);

            $this->quiz->replaceForResource($resource->id, $plan);

            $pack = ['built' => false, 'queued' => false, 'reason' => null];

            if ($buildPacks) {
                $this->packs->build($resource);
                $pack = ['built' => true, 'queued' => false, 'reason' => null];
            } elseif (! $deferPack) {
                BuildContentPackJob::dispatch($resource->id);
                $pack = ['built' => false, 'queued' => true, 'reason' => null];
            } else {
                $pack['reason'] = 'deferred';
            }

            return [
                'id' => $resource->id,
                'version_before' => $before,
                'version_after' => $resource->version,
                'pack' => $pack,
            ];
        });
    }
}
