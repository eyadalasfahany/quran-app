<?php

declare(strict_types=1);

namespace App\Domains\Fiqh\Services;

use App\Domains\Fiqh\Data\FiqhSourceBranchData;
use App\Domains\Fiqh\Data\FiqhSourceListData;
use App\Domains\Fiqh\Enums\FiqhBranch;
use App\Integrations\FiqhAgent\FiqhAgentUnavailableException;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

/**
 * Checks the service's GET /sources body: the five branches in answer order, books for a madhhab, muftis for the
 * fatwas. A body that does not match is unavailable (503), never passed on.
 */
final class FiqhSourceListParser
{
    /**
     * @param  array<string, mixed>  $payload
     *
     * @throws FiqhAgentUnavailableException
     */
    public function parse(array $payload): FiqhSourceListData
    {
        $branches = array_column(FiqhBranch::cases(), 'value');
        $validator = Validator::make($payload, [
            'branches' => ['required', 'array', 'size:'.count($branches)],
            'branches.*.branch' => ['required', 'string', Rule::in($branches), 'distinct'],
            'branches.*.books' => ['sometimes', 'array'],
            'branches.*.books.*' => ['required', 'string'],
            'branches.*.authors' => ['sometimes', 'array'],
            'branches.*.authors.*' => ['required', 'string'],
        ]);

        if ($validator->fails()) {
            throw new FiqhAgentUnavailableException;
        }

        /** @var list<array{branch: string, books?: array<int, string>, authors?: array<int, string>}> $rows */
        $rows = array_values($validator->validated()['branches']);

        if (array_column($rows, 'branch') !== $branches) {
            throw new FiqhAgentUnavailableException;
        }

        return new FiqhSourceListData(array_map(
            static fn (array $row): FiqhSourceBranchData => new FiqhSourceBranchData(
                branch: FiqhBranch::from($row['branch']),
                books: array_values($row['books'] ?? []),
                authors: array_values($row['authors'] ?? []),
            ),
            $rows,
        ));
    }
}
