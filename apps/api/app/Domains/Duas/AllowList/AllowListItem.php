<?php

declare(strict_types=1);

namespace App\Domains\Duas\AllowList;

use App\Domains\Duas\Enums\AllowListDecision;
use App\Domains\Duas\Enums\AllowListGroup;
use App\Domains\Duas\Exceptions\DuasAllowListException;
use ValueError;

final readonly class AllowListItem
{
    /**
     * @param  list<int>  $masnunIds
     * @param  list<AllowListRef>  $refs
     */
    public function __construct(
        public string $id,
        public AllowListGroup $group,
        public AllowListDecision $decision,
        public string $decidedBy,
        public array $masnunIds,
        public ?string $sourceFile,
        public ?string $sourceTextSha256,
        public array $refs,
        public bool $referenceHasGrade,
        public ?string $sunnahHisnNumber,
        public ?int $hadeethencId,
        public ?string $snapshot,
        public bool $wholeHadith,
        public bool $narrationApprovedWhole,
        public ?QuranSpan $quran,
        public ?QuranSpan $renderAsQuran,
        public ?Excerpt $excerpt,
        public ?string $duplicateOf,
        /** @var list<QuranSpan> Reviewed spans for the ﴿﴾ quotes, in quote order (ADR 0105); empty means the matcher resolves them. */
        public array $quoteSpans = [],
    ) {}

    /**
     * @param  array<string, mixed>  $raw
     *
     * @throws DuasAllowListException
     */
    public static function fromArray(array $raw): self
    {
        $id = $raw['id'] ?? null;

        if (! is_string($id) || $id === '') {
            throw new DuasAllowListException('An item has no id.');
        }

        try {
            $group = AllowListGroup::from((string) ($raw['group'] ?? ''));
            $decision = AllowListDecision::from((string) ($raw['decision'] ?? ''));
        } catch (ValueError) {
            throw new DuasAllowListException('The item ['.$id.'] has an unknown group or decision.');
        }

        $masnunIds = $raw['masnun_ids'] ?? [];

        if (! is_array($masnunIds) || ! array_is_list($masnunIds) || array_filter($masnunIds, is_int(...)) !== $masnunIds) {
            throw new DuasAllowListException('The item ['.$id.'] has a non-list masnun_ids.');
        }

        $refs = [];

        foreach (is_array($raw['refs'] ?? null) ? $raw['refs'] : [] as $ref) {
            if (! is_array($ref)) {
                throw new DuasAllowListException('The item ['.$id.'] has a malformed ref.');
            }

            $refs[] = new AllowListRef((string) ($ref['collection'] ?? ''), (string) ($ref['number'] ?? ''), (string) ($ref['status'] ?? ''));
        }

        $hadeethencId = $raw['hadeethenc_id'] ?? null;

        return new self(
            id: $id,
            group: $group,
            decision: $decision,
            decidedBy: is_string($raw['decided_by'] ?? null) ? $raw['decided_by'] : '',
            masnunIds: $masnunIds,
            sourceFile: is_string($raw['source_file'] ?? null) ? $raw['source_file'] : null,
            sourceTextSha256: is_string($raw['source_text_sha256'] ?? null) ? $raw['source_text_sha256'] : null,
            refs: $refs,
            referenceHasGrade: ($raw['reference_has_grade'] ?? false) === true,
            sunnahHisnNumber: is_string($raw['sunnah_hisn_number'] ?? null) ? $raw['sunnah_hisn_number'] : null,
            hadeethencId: is_int($hadeethencId) ? $hadeethencId : null,
            snapshot: is_string($raw['snapshot'] ?? null) ? $raw['snapshot'] : null,
            wholeHadith: ($raw['whole_hadith'] ?? false) === true,
            narrationApprovedWhole: ($raw['narration_approved_whole'] ?? false) === true,
            quran: is_array($raw['quran'] ?? null) ? QuranSpan::fromArray($raw['quran']) : null,
            renderAsQuran: is_array($raw['render_as_quran'] ?? null) ? QuranSpan::fromArray($raw['render_as_quran']) : null,
            excerpt: is_array($raw['excerpt'] ?? null) ? Excerpt::fromArray($raw['excerpt']) : null,
            duplicateOf: is_string($raw['duplicate_of'] ?? null) ? $raw['duplicate_of'] : null,
            quoteSpans: self::quoteSpans($raw['quote_spans'] ?? null),
        );
    }

    /**
     * @return list<QuranSpan>
     *
     * @throws DuasAllowListException
     */
    private static function quoteSpans(mixed $raw): array
    {
        if ($raw === null) {
            return [];
        }

        if (! is_array($raw) || ! array_is_list($raw)) {
            throw new DuasAllowListException('quote_spans must be a list.');
        }

        $spans = [];

        foreach ($raw as $span) {
            if (! is_array($span)) {
                throw new DuasAllowListException('A quote span must be an object.');
            }

            /** @var array<string, mixed> $span */
            $spans[] = QuranSpan::fromArray($span);
        }

        return $spans;
    }

    /**
     * The number in `source_file` (`translation/ar/dua_<n>.json`), or null.
     */
    public function masnunPrimaryId(): ?int
    {
        if ($this->sourceFile === null || preg_match('#^translation/ar/dua_(\d+)\.json$#', $this->sourceFile, $matches) !== 1) {
            return null;
        }

        return (int) $matches[1];
    }

    public function isKeep(): bool
    {
        return $this->decision === AllowListDecision::Keep;
    }
}
